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
import { AnalyticsService } from '../analytics/analytics.service.js';
import {
  AdminBridge,
  BanService,
  SettingsService,
} from '../analytics/platform.js';
import { AuthService } from '../auth/auth.service.js';
import type { AuthUser } from '../auth/auth.types.js';
import { ChampionsService } from '../champions/champions.service.js';
import { config } from '../config.js';
import { clampSize, numberPool, poolSizeFor } from './bingo.logic.js';
import { markRead, pushChat } from './chat.js';
import type { GameMode, Room, RoomVisibility } from './game.types.js';
import { RoomService } from './room.service.js';

const RECONNECT_GRACE_MS = 30_000;
const LOBBY_ROOM = 'lobby:public';
/** 챔피언 모드에서 쓸 수 있는 후보의 최대 개수. 실제 챔피언 수 이하로 두세요. */
const CHAMPION_CAPACITY = 150;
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
    // 관리자 페이지가 현재 방과 접속자를 조회하고 제어할 수 있게 연결한다.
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
      const before = this.rooms.findByPlayer(userId)?.phase;
      const room = this.rooms.leave(userId);
      if (room) {
        this.broadcast(room);
        if (before === 'playing' && room.phase === 'finished') {
          this.announceWinner(room);
        }
      }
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
    this.analytics.connect(user.id, client.id);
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
    this.analytics.disconnect(user.id, client.id);

    const remaining = await this.server.in(userRoom(user.id)).fetchSockets();
    if (remaining.length > 0) return;

    const timer = setTimeout(() => {
      this.leaveTimers.delete(user.id);
      const before = this.rooms.findByPlayer(user.id)?.phase;
      const room = this.rooms.leave(user.id);
      if (room) {
        this.broadcast(room);
        if (before === 'playing' && room.phase === 'finished') {
          this.announceWinner(room);
        }
      }
      this.broadcastPublicRooms(); // 방이 삭제된 경우에도 목록을 갱신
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
    @MessageBody() body: { mode?: string; visibility?: string; size?: number },
  ) {
    return this.safe(async () => {
      const user = this.userOf(client);
      if (this.settings.maintenance) {
        throw new Error('점검 중이에요. 잠시 후 다시 시도해 주세요.');
      }
      const mode: GameMode =
        body?.mode === 'champions' ? 'champions' : 'numbers';
      const visibility: RoomVisibility =
        body?.visibility === 'public' ? 'public' : 'private';
      // 화면에서 보낸 값을 그대로 믿지 않고 서버가 다시 제한한다
      const size = clampSize(
        body?.size,
        mode === 'champions' ? CHAMPION_CAPACITY : Infinity,
      );

      const pool =
        mode === 'champions'
          ? await this.champions.randomPool(poolSizeFor(size))
          : numberPool(size);
      if (pool.length < poolSizeFor(size)) {
        throw new Error('후보가 부족해서 이 크기로는 만들 수 없어요.');
      }

      const room = this.rooms.create(
        user.id,
        user.nickname,
        mode,
        pool,
        visibility,
        size,
      );
      this.analytics.event('room_created', user.id, {
        roomId: room.id,
        mode,
        visibility,
        size,
      });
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
      room.chat.reads[user.id] = room.chat.seq; // 입장 전 대화는 읽은 것으로 본다
      this.analytics.event('room_joined', user.id, { roomId: room.id });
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

  @SubscribeMessage('game:start')
  start(@ConnectedSocket() client: Socket) {
    return this.safe(() => {
      const user = this.userOf(client);
      const room = this.rooms.start(user.id);
      this.analytics.event('match_started', user.id, {
        roomId: room.id,
        mode: room.mode,
        players: room.players.length,
        size: room.size,
      });
      this.broadcast(room);
      this.announce(room, '게임이 시작되었습니다!');
      this.broadcastPublicRooms(); // 시작된 방은 목록에서 "진행 중"이 된다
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
      const before = this.rooms.findByPlayer(user.id)?.phase;
      const room = this.rooms.leave(user.id);
      await client.join(LOBBY_ROOM);
      if (room) {
        this.broadcast(room);
        if (before === 'playing' && room.phase === 'finished') {
          this.announceWinner(room);
        }
      }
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
    },
  ) {
    return this.safe(() => {
      const user = this.userOf(client);
      const usedItem =
        this.rooms.findByPlayer(user.id)?.players.find((p) => p.id === user.id)
          ?.item ?? null;
      const { room, outcome } = this.rooms.useItem(user.id, {
        target: body?.target,
        cell: body?.cell,
        cells: body?.cells,
        value: body?.value,
      });
      this.analytics.event('item_used', user.id, { item: usedItem });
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
    // 방의 모든 상태 변화가 여기를 지나므로, 끝난 판은 여기서 한 번만 저장된다.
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
    const names = room.players
      .filter((p) => room.winnerIds.includes(p.id))
      .map((p) => p.nickname);
    const everyone = names.length > 1 && names.length === room.players.length;
    this.announce(
      room,
      names.length === 0
        ? '게임이 종료되었습니다.'
        : everyone
          ? '무승부로 게임이 종료되었습니다.'
          : names.length > 1
            ? `${names.join(', ')}님이 공동 승리했습니다!`
            : `${names[0]}님이 승리했습니다!`,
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
