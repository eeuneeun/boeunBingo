import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { ChampionsService } from '../champions/champions.service.js';
import { config } from '../config.js';
import { numberPool, POOL_SIZE } from './bingo.logic.js';
import type { GameMode, Room } from './game.types.js';
import { RoomService } from './room.service.js';

const RECONNECT_GRACE_MS = 30_000;
const userRoom = (userId: string) => `user:${userId}`;

type Reply = Record<string, unknown> | void;

@WebSocketGateway({ cors: { origin: config.clientUrl, credentials: true } })
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;

  private readonly leaveTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly rooms: RoomService,
    private readonly auth: AuthService,
    private readonly champions: ChampionsService,
  ) {}

  async handleConnection(client: Socket) {
    const user = this.auth.userFromCookieHeader(
      client.handshake.headers.cookie,
    );
    if (!user) {
      client.emit('auth:error');
      client.disconnect(true);
      return;
    }
    client.data.user = user;
    await client.join(userRoom(user.id));

    // 재접속: 대기 중이던 퇴장 타이머를 취소하고 현재 방 상태를 다시 내려준다.
    const timer = this.leaveTimers.get(user.id);
    if (timer) {
      clearTimeout(timer);
      this.leaveTimers.delete(user.id);
    }
    const room = this.rooms.findByPlayer(user.id);
    if (room) this.broadcast(room);
  }

  async handleDisconnect(client: Socket) {
    const user = client.data.user as AuthUser | undefined;
    if (!user) return;

    // 같은 계정의 다른 탭이 남아 있으면 그대로 둔다.
    const remaining = await this.server.in(userRoom(user.id)).fetchSockets();
    if (remaining.length > 0) return;

    const timer = setTimeout(() => {
      this.leaveTimers.delete(user.id);
      const room = this.rooms.leave(user.id);
      if (room) this.broadcast(room);
    }, RECONNECT_GRACE_MS);
    this.leaveTimers.set(user.id, timer);
  }

  @SubscribeMessage('room:create')
  create(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { mode?: string },
  ) {
    return this.safe(async () => {
      const user = this.userOf(client);
      const mode: GameMode =
        body?.mode === 'champions' ? 'champions' : 'numbers';
      const pool =
        mode === 'champions'
          ? await this.champions.randomPool(POOL_SIZE)
          : numberPool();
      this.broadcast(this.rooms.create(user.id, user.nickname, mode, pool));
    });
  }

  @SubscribeMessage('room:join')
  join(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomId: string },
  ) {
    return this.safe(() => {
      const user = this.userOf(client);
      this.broadcast(this.rooms.join(body?.roomId, user.id, user.nickname));
    });
  }

  @SubscribeMessage('room:replaceItem')
  replaceItem(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { outId: string; inId: string },
  ) {
    return this.safe(async () => {
      const user = this.userOf(client);
      const incoming = await this.champions.find(String(body?.inId ?? ''));
      if (!incoming) throw new Error('존재하지 않는 챔피언입니다.');
      this.broadcast(
        this.rooms.replacePoolItem(user.id, body?.outId, incoming),
      );
    });
  }

  @SubscribeMessage('game:ready')
  ready(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { board: string[] },
  ) {
    return this.safe(() => {
      const user = this.userOf(client);
      this.broadcast(this.rooms.ready(user.id, body?.board));
    });
  }

  @SubscribeMessage('game:pick')
  pick(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { item: string },
  ) {
    return this.safe(() => {
      const user = this.userOf(client);
      // 첫 빙고 보상을 새로 받은 사람을 알리기 위해, 선택 전에 이미 받은 사람을 기억해 둔다.
      const had = new Set(
        this.rooms
          .findByPlayer(user.id)
          ?.players.filter((p) => p.gotItem)
          .map((p) => p.id),
      );
      const room = this.rooms.pick(user.id, body?.item); // 한 번만 호출
      this.broadcast(room);
      for (const p of room.players) {
        if (p.gotItem && !had.has(p.id)) {
          this.announce(
            room,
            `${p.nickname}님이 첫 빙고 보상으로 아이템을 받았습니다!`,
          );
        }
      }
      if (room.phase === 'finished') this.announceWinner(room);
    });
  }

  @SubscribeMessage('room:leave')
  leave(@ConnectedSocket() client: Socket) {
    return this.safe(() => {
      const user = this.userOf(client);
      const room = this.rooms.leave(user.id);
      if (room) this.broadcast(room);
    });
  }

  @SubscribeMessage('chat:send')
  chat(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { message?: string },
  ) {
    return this.safe(() => {
      const user = this.userOf(client);
      const text = String(body?.message ?? '')
        .trim()
        .slice(0, 200);
      if (!text) throw new Error('메시지가 비어 있습니다.');

      const room = this.rooms.findByPlayer(user.id);
      if (!room) throw new Error('방에 입장하지 않았습니다.');

      const now = Date.now();
      const payload = {
        id: `msg-${now}-${Math.random().toString(36).slice(2, 8)}`,
        type: 'user' as const,
        userId: user.id,
        nickname: user.nickname,
        message: text,
        at: now,
      };
      for (const p of room.players) {
        this.server.to(userRoom(p.id)).emit('chat:message', payload);
      }
    });
  }

  @SubscribeMessage('item:use')
  useItem(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    body: { target?: string; cell?: number; cells?: number[]; value?: string },
  ) {
    return this.safe(() => {
      const user = this.userOf(client);
      const { room, outcome } = this.rooms.useItem(user.id, {
        target: body?.target,
        cell: body?.cell,
        cells: body?.cells,
        value: body?.value,
      });
      this.broadcast(room);
      this.announce(room, outcome.announce);
      if (room.phase === 'finished') this.announceWinner(room);
      return { result: outcome.result ?? null }; // 투시/스캔 결과는 사용한 사람의 응답으로만 간다
    });
  }

  private userOf(client: Socket): AuthUser {
    const user = client.data.user as AuthUser | undefined;
    if (!user) throw new Error('로그인이 필요합니다.');
    return user;
  }

  private broadcast(room: Room) {
    for (const p of room.players) {
      this.server
        .to(userRoom(p.id))
        .emit('room:state', this.rooms.viewFor(room, p.id));
    }
  }

  /** 방 전체에 시스템 안내를 채팅창으로 보낸다. */
  private announce(room: Room, text: string) {
    const now = Date.now();
    const payload = {
      id: `sys-${now}-${Math.random().toString(36).slice(2, 8)}`,
      type: 'system' as const,
      message: text,
      at: now,
    };
    for (const p of room.players) {
      this.server.to(userRoom(p.id)).emit('chat:message', payload);
    }
  }

  private announceWinner(room: Room) {
    const winner = room.players.find((p) => p.id === room.winnerId);
    this.announce(
      room,
      winner
        ? `${winner.nickname}님이 승리했습니다!`
        : '무승부로 게임이 종료되었습니다.',
    );
  }

  // 동기/비동기 핸들러 모두 처리하고, 에러는 { ok: false, error } 로 돌려준다.
  private async safe(fn: () => Reply | Promise<Reply>) {
    try {
      const data = (await fn()) as Record<string, unknown> | undefined;
      return { ok: true, ...(data ?? {}) };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : '알 수 없는 오류',
      };
    }
  }
}
