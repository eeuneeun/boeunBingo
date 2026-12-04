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
import type { GameMode, Room, RoomVisibility } from './game.types.js';
import { RoomService } from './room.service.js';

const RECONNECT_GRACE_MS = 30_000;
const LOBBY_ROOM = 'lobby:public';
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

    const timer = this.leaveTimers.get(user.id);
    if (timer) {
      clearTimeout(timer);
      this.leaveTimers.delete(user.id);
    }

    const room = this.rooms.findByPlayer(user.id);
    if (room) {
      this.broadcast(room);
    } else {
      // 방에 없는 상태면 공개 로비 채널에 가입시키고 현재 공개 방 목록 전송
      await client.join(LOBBY_ROOM);
      client.emit('rooms:list', this.rooms.listPublicRooms());
    }
  }

  async handleDisconnect(client: Socket) {
    const user = client.data.user as AuthUser | undefined;
    if (!user) return;

    const remaining = await this.server.in(userRoom(user.id)).fetchSockets();
    if (remaining.length > 0) return;

    const timer = setTimeout(() => {
      this.leaveTimers.delete(user.id);
      const room = this.rooms.leave(user.id);
      if (room) {
        this.broadcast(room);
        this.broadcastPublicRooms();
      }
    }, RECONNECT_GRACE_MS);
    this.leaveTimers.set(user.id, timer);
  }

  @SubscribeMessage('rooms:list')
  listPublic(@ConnectedSocket() client: Socket) {
    return this.safe(async () => {
      this.userOf(client);
      await client.join(LOBBY_ROOM);
      return { rooms: this.rooms.listPublicRooms() };
    });
  }

  @SubscribeMessage('room:create')
  create(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { mode?: string; visibility?: string },
  ) {
    return this.safe(async () => {
      const user = this.userOf(client);
      const mode: GameMode =
        body?.mode === 'champions' ? 'champions' : 'numbers';
      const visibility: RoomVisibility =
        body?.visibility === 'public' ? 'public' : 'private';

      const pool =
        mode === 'champions'
          ? await this.champions.randomPool(POOL_SIZE)
          : numberPool();

      const room = this.rooms.create(
        user.id,
        user.nickname,
        mode,
        pool,
        visibility,
      );
      await client.leave(LOBBY_ROOM);
      this.broadcast(room);
      if (visibility === 'public') this.broadcastPublicRooms();
    });
  }

  @SubscribeMessage('room:join')
  join(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomId: string },
  ) {
    return this.safe(async () => {
      const user = this.userOf(client);
      const room = this.rooms.join(body?.roomId, user.id, user.nickname);
      await client.leave(LOBBY_ROOM);
      this.broadcast(room);
      this.broadcastPublicRooms();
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
      const had = new Set(
        this.rooms
          .findByPlayer(user.id)
          ?.players.filter((p) => p.gotItem)
          .map((p) => p.id),
      );
      const room = this.rooms.pick(user.id, body?.item);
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
    return this.safe(async () => {
      const user = this.userOf(client);
      const room = this.rooms.leave(user.id);
      await client.join(LOBBY_ROOM);
      if (room) this.broadcast(room);
      this.broadcastPublicRooms();
      client.emit('rooms:list', this.rooms.listPublicRooms());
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
      return { result: outcome.result ?? null };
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

  private broadcastPublicRooms() {
    this.server.to(LOBBY_ROOM).emit('rooms:list', this.rooms.listPublicRooms());
  }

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
