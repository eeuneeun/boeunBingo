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
import { AnalyticsService } from '../analytics/analytics.service.js'; // 추가
import { AuthService } from '../auth/auth.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { ChampionsService } from '../champions/champions.service.js';
import { config } from '../config.js';
import { numberPool, POOL_SIZE } from './bingo.logic.js';
import type { GameMode, Room, RoomVisibility } from './game.types.js';
import { RoomService } from './room.service.js';
import { markRead, pushChat } from './chat.js';
import {
  AdminBridge,
  BanService,
  SettingsService,
} from '../analytics/platform.js';

const RECONNECT_GRACE_MS = 30_000;
const LOBBY_ROOM = 'lobby:public';
const userRoom = (userId: string) => `user:${userId}`;

type Reply = Record<string, unknown> | void;

@WebSocketGateway({ cors: { origin: config.clientUrl, credentials: true } })
export class GameGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;

  private readonly leaveTimers = new Map<string, NodeJS.Timeout>();
  private readonly lastChatAt = new Map<string, number>(); // 채팅 도배 방지용
  constructor(
    private readonly rooms: RoomService,
    private readonly auth: AuthService,
    private readonly champions: ChampionsService,
    private readonly analytics: AnalyticsService,
    private readonly ban: BanService,
    private readonly settings: SettingsService,
    private readonly bridge: AdminBridge,
  ) {
    // 추가: 관리자 대시보드가 현재 방 수를 물어볼 수 있게 연결
    this.analytics.setLiveProvider(() => this.rooms.liveCounts());
    this.bridge.listRooms = () => this.rooms.listAll();
    this.bridge.closeRoom = (roomId) => {
      const room = this.rooms.forceClose(roomId);
      if (!room) return false;
      for (const p of room.players) {
        this.server
          .to(userRoom(p.id))
          .emit('room:closed', { reason: '관리자가 방을 닫았습니다.' });
      }
      this.broadcastPublicRooms();
      return true;
    };
    this.bridge.kick = (userId) => {
      const room = this.rooms.leave(userId);
      if (room) this.broadcast(room);
      this.server.to(userRoom(userId)).emit('auth:banned');
      this.server.in(userRoom(userId)).disconnectSockets(true);
      this.broadcastPublicRooms();
    };
  }

  async handleConnection(client: Socket) {
    const user = this.auth.userFromCookieHeader(
      client.handshake.headers.cookie,
    );
    if (!user) {
      client.emit('auth:error');
      client.disconnect(true);
      return;
    }
    if (this.ban.has(user.id)) {
      client.emit('auth:banned');
      client.disconnect(true);
      return;
    }
    client.data.user = user;
    this.analytics.connect(user.id, client.id); // 추가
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
    this.analytics.disconnect(user.id, client.id); // 추가

    const remaining = await this.server.in(userRoom(user.id)).fetchSockets();
    if (remaining.length > 0) return;

    const timer = setTimeout(() => {
      this.leaveTimers.delete(user.id);
      const room = this.rooms.leave(user.id);
      if (room) this.broadcast(room);
      this.broadcastPublicRooms(); // 변경: 방이 삭제된 경우에도 목록 갱신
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
      if (this.settings.maintenance) {
        throw new Error('점검 중이에요. 잠시 후 다시 시도해 주세요.');
      }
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
      this.analytics.event('room_created', user.id, {
        roomId: room.id,
        mode,
        visibility,
      }); // 추가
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
      room.chat.reads[user.id] = room.chat.seq;
      this.analytics.event('room_joined', user.id, { roomId: room.id }); // 추가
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
      const before = this.rooms.findByPlayer(user.id)?.phase; // 추가
      const room = this.rooms.ready(user.id, body?.board);
      // 추가: 게임이 시작되는 순간을 기록
      if (before !== 'playing' && room.phase === 'playing') {
        room.startedAt = Date.now();
        this.analytics.event('match_started', user.id, {
          roomId: room.id,
          mode: room.mode,
          players: room.players.length,
        });
      }
      this.broadcast(room);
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
    @MessageBody() body: { message: string },
  ) {
    return this.safe(() => {
      const user = this.userOf(client);
      const text = String(body?.message ?? '')
        .trim()
        .slice(0, 200);
      if (!text) throw new Error('메시지를 입력해주세요.');
      const room = this.rooms.findByPlayer(user.id);
      if (!room) throw new Error('방에 참가 중이 아닙니다.');

      const now = Date.now();
      if (now - (this.lastChatAt.get(user.id) ?? 0) < 500) {
        throw new Error('너무 빠르게 보내고 있어요.');
      }
      this.lastChatAt.set(user.id, now);

      const msg = pushChat(room, {
        type: 'user',
        userId: user.id,
        nickname: user.nickname,
        message: text,
      });
      this.emitToRoom(room, 'chat:message', msg);
    });
  }

  // 채팅창을 열어 둔 상태에서 "여기까지 읽었다"고 알린다
  @SubscribeMessage('chat:read')
  readChat(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { upTo: number },
  ) {
    return this.safe(() => {
      const user = this.userOf(client);
      const room = this.rooms.findByPlayer(user.id);
      if (!room) return;
      if (markRead(room, user.id, Number(body?.upTo))) {
        this.emitToRoom(room, 'chat:read', {
          userId: user.id,
          upTo: room.chat.reads[user.id],
        });
      }
    });
  }

  // 처음 열 때나 재접속했을 때 대화와 읽음 상태를 한 번에 내려준다
  @SubscribeMessage('chat:sync')
  syncChat(@ConnectedSocket() client: Socket) {
    return this.safe(() => {
      const user = this.userOf(client);
      const room = this.rooms.findByPlayer(user.id);
      if (!room) return { messages: [], reads: {} };
      return { messages: room.chat.messages, reads: room.chat.reads };
    });
  }

  @SubscribeMessage('item:use')
  useItem(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    body: {
      target?: string;
      cell?: number;
      cells?: number[];
      value?: string;
    }, // 변경: 쓰이지 않던 message 필드 삭제
  ) {
    return this.safe(() => {
      const user = this.userOf(client);
      const usedItem =
        this.rooms.findByPlayer(user.id)?.players.find((p) => p.id === user.id)
          ?.item ?? null; // 추가
      const { room, outcome } = this.rooms.useItem(user.id, {
        target: body?.target,
        cell: body?.cell,
        cells: body?.cells,
        value: body?.value,
      });
      this.analytics.event('item_used', user.id, { item: usedItem }); // 추가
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
    // 추가: 방의 모든 상태 변화가 여기를 지나므로, 끝난 판은 여기서 한 번만 저장된다.
    if (room.phase === 'finished') void this.analytics.matchFinished(room);
    for (const p of room.players) {
      this.server
        .to(userRoom(p.id))
        .emit('room:state', this.rooms.viewFor(room, p.id));
    }
  }

  private broadcastPublicRooms() {
    this.server.to(LOBBY_ROOM).emit('rooms:list', this.rooms.listPublicRooms());
  }

  /** 방 전체에 시스템 안내를 채팅창으로 보낸다. */
  private announce(room: Room, text: string) {
    const msg = pushChat(room, { type: 'system', message: text });
    this.emitToRoom(room, 'chat:message', msg);
  }

  private emitToRoom(room: Room, event: string, payload: unknown) {
    for (const p of room.players) {
      this.server.to(userRoom(p.id)).emit(event, payload);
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
