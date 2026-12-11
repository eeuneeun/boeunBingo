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
import { AuthService } from '../../auth/auth.service.js';
import type { AuthUser } from '../../auth/auth.types.js';
import { config } from '../../config.js';
import { JoinRoomDto } from './dto/join-room.dto.js';
import { SubmitSentenceDto } from './dto/submit-sentence.dto.js';
import { JudgeService } from './judge.service.js';
import { MIN_PLAYERS } from '../bingo.logic.js';

interface Player {
  id: string; // AuthUser.id
  nickname: string;
  wordCards: string[];
  endingCard: string;
}

interface StoryItem {
  author: string;
  text: string;
  usedWord: string;
}

interface StoryRoom {
  roomId: string;
  hostId: string;
  players: Player[];
  turnIndex: number;
  story: StoryItem[];
  status: 'WAITING' | 'PLAYING' | 'JUDGING' | 'FINISHED';
  winner?: { nickname: string; reason: string };
}

/** 로비에 내려주는 방 한 줄 정보 (클라이언트 RoomSummary와 동일) */
interface RoomSummary {
  roomId: string;
  hostNickname?: string;
  playerCount: number;
  maxPlayers: number;
  status: StoryRoom['status'];
}

type Reply = Record<string, unknown> | void;

const MAX_PLAYERS = 5;

const WORD_POOL = [
  '우산',
  '지하철',
  '고양이',
  '비밀번호',
  '라면',
  '우주선',
  '할머니',
  '영수증',
  '엘리베이터',
  '치킨',
];

const ENDING_POOL = [
  '결국 모두가 춤을 추게 되었다.',
  '알고 보니 이 모든 건 꿈이었다.',
  '그날 이후 아무도 그곳에 가지 않았다.',
  '마침내 잃어버린 지갑을 되찾았다.',
];

const userRoom = (userId: string) => `user:${userId}`;
const storySocketRoom = (roomId: string) => `story:${roomId}`;
/** 로비 화면에 있는 소켓들이 모이는 채널 */
const LOBBY = 'story:lobby';

@WebSocketGateway({ cors: { origin: config.clientUrl, credentials: true } })
export class StoryRelayGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly rooms = new Map<string, StoryRoom>();

  constructor(
    private readonly auth: AuthService,
    private readonly judgeService: JudgeService,
  ) {}

  async handleConnection(client: Socket) {
    const user = this.auth.userFromCookieHeader(
      client.handshake.headers.cookie,
    );
    if (!user) {
      return;
    }
    client.data.user = user;
    await client.join(userRoom(user.id));

    // 이미 참가 중인 스토리 방이 있다면 현재 상태 전송
    for (const [key, room] of this.rooms.entries()) {
      if (room.players.some((p) => p.id === user.id)) {
        this.broadcastRoomState(key, room);
        break;
      }
    }
  }

  async handleDisconnect(client: Socket) {
    const user = client.data.user as AuthUser | undefined;
    if (!user) return;

    const remaining = await this.server.in(userRoom(user.id)).fetchSockets();
    if (remaining.length > 0) return;

    this.removePlayer(user.id);
  }

  /** 로비에서 방 목록 요청. 이후 변경은 'story:roomList' 푸시로 받음 */
  @SubscribeMessage('story:listRooms')
  listRooms(@ConnectedSocket() client: Socket) {
    return this.safe(async () => {
      this.userOf(client);
      await client.join(LOBBY);
      return { rooms: this.listRoomSummaries() };
    });
  }

  /** 방 나가기 (로비로 돌아가기) */
  @SubscribeMessage('story:leaveRoom')
  leaveRoom(@ConnectedSocket() client: Socket) {
    return this.safe(async () => {
      const user = this.userOf(client);
      const leftKeys = this.removePlayer(user.id);
      for (const key of leftKeys) {
        await client.leave(key);
      }
    });
  }

  @SubscribeMessage('story:joinRoom')
  joinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: JoinRoomDto,
  ) {
    console.log('[story:joinRoom]', body);

    return this.safe(async () => {
      const user = this.userOf(client);
      const roomId = String(body?.roomId ?? '').trim();
      const nickname = String(body?.nickname ?? user.nickname ?? '').trim();

      if (!roomId) throw new Error('방 코드를 입력해주세요.');
      if (!nickname) throw new Error('닉네임을 입력해주세요.');

      const key = storySocketRoom(roomId);

      let room = this.rooms.get(key);
      if (!room) {
        room = {
          roomId,
          hostId: user.id,
          players: [],
          turnIndex: 0,
          story: [
            {
              author: '시스템',
              text: '비 오는 화요일 밤, 편의점 문이 열렸다.',
              usedWord: '',
            },
          ],
          status: 'WAITING',
        };
        this.rooms.set(key, room);
      }

      const existing = room.players.find((p) => p.id === user.id);
      if (existing) {
        existing.nickname = nickname;
      } else {
        if (room.players.length >= MAX_PLAYERS) {
          throw new Error(`최대 ${MAX_PLAYERS}명까지만 입장할 수 있습니다.`);
        }
        if (room.status !== 'WAITING') {
          throw new Error('이미 진행 중이거나 종료된 게임 방입니다.');
        }

        const shuffledWords = [...WORD_POOL].sort(() => Math.random() - 0.5);
        const randomEnding =
          ENDING_POOL[Math.floor(Math.random() * ENDING_POOL.length)];

        room.players.push({
          id: user.id,
          nickname,
          wordCards: shuffledWords.slice(0, 3),
          endingCard: randomEnding,
        });
      }

      if (!room.hostId && room.players.length > 0) {
        room.hostId = room.players[0].id;
      }

      // 검증을 모두 통과한 뒤에 소켓 룸 참가 (입장 실패 시 룸에 남지 않도록)
      await client.join(key);
      await client.join(userRoom(user.id));
      await client.leave(LOBBY);

      this.broadcastRoomState(key, room);
      this.broadcastRoomList();
    });
  }

  @SubscribeMessage('story:startGame')
  startGame(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { roomId?: string },
  ) {
    return this.safe(async () => {
      const user = this.userOf(client);
      const roomId = String(body?.roomId ?? '').trim();
      if (!roomId) {
        throw new Error('방 코드를 입력해주세요.');
      }

      const key = storySocketRoom(roomId);
      const room = this.rooms.get(key);
      if (!room) {
        throw new Error('존재하지 않는 게임 방입니다.');
      }

      if (room.hostId !== user.id) {
        throw new Error('방장만 게임을 시작할 수 있습니다.');
      }

      if (room.status !== 'WAITING') {
        throw new Error('대기 중인 방에서만 게임을 시작할 수 있습니다.');
      }

      if (room.players.length < MIN_PLAYERS) {
        throw new Error(
          `최소 인원(${MIN_PLAYERS}명)이 모여야 게임을 시작할 수 있습니다. (현재 ${room.players.length}/${MAX_PLAYERS}명)`,
        );
      }

      room.status = 'PLAYING';
      room.turnIndex = 0;
      this.broadcastRoomState(key, room);
      this.broadcastRoomList();
    });
  }

  @SubscribeMessage('story:submitSentence')
  submitSentence(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: SubmitSentenceDto,
  ) {
    return this.safe(async () => {
      const user = this.userOf(client);
      const roomId = String(body?.roomId ?? '').trim();
      if (!roomId) {
        throw new Error('방 코드를 입력해주세요.');
      }

      const key = storySocketRoom(roomId);
      const room = this.rooms.get(key);
      if (!room) {
        throw new Error('존재하지 않는 게임 방입니다.');
      }

      if (room.status !== 'PLAYING') {
        throw new Error('현재 문장을 제출할 수 있는 상태가 아닙니다.');
      }

      if (!Array.isArray(room.players) || room.players.length === 0) {
        throw new Error('방에 참여 중인 플레이어가 없습니다.');
      }

      const currentPlayer = room.players[room.turnIndex];
      if (!currentPlayer || currentPlayer.id !== user.id) {
        throw new Error('당신의 차례가 아닙니다.');
      }

      const selectedWord = String(body?.selectedWord ?? '').trim();
      const sentence = String(body?.sentence ?? '').trim();

      if (!selectedWord) {
        throw new Error('사용할 단어 카드를 선택해주세요.');
      }
      if (!currentPlayer.wordCards.includes(selectedWord)) {
        throw new Error('보유하지 않은 단어 카드입니다.');
      }
      if (!sentence) {
        throw new Error('문장을 입력해주세요.');
      }
      if (sentence.length < 8) {
        throw new Error('최소 8자 이상 작성해주세요.');
      }
      if (!sentence.includes(selectedWord)) {
        throw new Error(
          `문장에 선택한 단어("${selectedWord}")가 포함되어야 합니다.`,
        );
      }

      const advanceTurn = () => {
        room.turnIndex = (room.turnIndex + 1) % room.players.length;
      };

      const replaceUsedCard = () => {
        const idx = currentPlayer.wordCards.indexOf(selectedWord);
        if (idx !== -1) {
          currentPlayer.wordCards.splice(idx, 1);
        }
        if (WORD_POOL.length > 0) {
          const nextWord =
            WORD_POOL[Math.floor(Math.random() * WORD_POOL.length)];
          currentPlayer.wordCards.push(nextWord);
        }
      };

      const claimEnding = Boolean(body?.claimEnding);

      if (!claimEnding) {
        replaceUsedCard();
        room.story.push({
          author: currentPlayer.nickname,
          text: sentence,
          usedWord: selectedWord,
        });
        advanceTurn();
        this.broadcastRoomState(key, room);
        return;
      }

      // AI 심판 호출 임시 우회: 15자 이상이면 통과, 미만이면 실패 후 다음 턴 진행
      const passed = sentence.length >= 15;
      const reason = passed
        ? '결말 조건을 충족했습니다. (AI 심판 임시 우회)'
        : '결말 문장이 조금 짧습니다. 15자 이상으로 작성해 보세요. (AI 심판 임시 우회)';

      replaceUsedCard();
      room.story.push({
        author: currentPlayer.nickname,
        text: sentence,
        usedWord: selectedWord,
      });

      if (passed) {
        room.status = 'FINISHED';
        room.winner = {
          nickname: currentPlayer.nickname,
          reason: `[임시 판정] ${reason}`,
        };
      } else {
        room.status = 'PLAYING';
        advanceTurn();
        for (const p of room.players) {
          this.server.to(userRoom(p.id)).emit('story:judgeFailed', {
            player: currentPlayer.nickname,
            reason,
          });
        }
      }

      this.broadcastRoomState(key, room);
      if (passed) this.broadcastRoomList(); // 종료된 방은 로비에서 사라짐
    });
  }

  private userOf(client: Socket): AuthUser {
    const user = (client.data.user ??
      this.auth.userFromCookieHeader(client.handshake.headers.cookie)) as
      AuthUser | undefined;
    if (!user) throw new Error('로그인이 필요합니다.');
    client.data.user = user;
    return user;
  }

  /**
   * 유저를 참가 중인 모든 방에서 제거하고, 빈 방은 삭제한다.
   * 나갈 때(leaveRoom)와 연결이 끊길 때(disconnect) 공통으로 사용.
   * @returns 유저가 나간 방의 소켓 룸 key 목록
   */
  private removePlayer(userId: string): string[] {
    const leftKeys: string[] = [];

    for (const [key, room] of this.rooms.entries()) {
      const idx = room.players.findIndex((p) => p.id === userId);
      if (idx === -1) continue;

      const wasHost = room.hostId === userId;
      room.players.splice(idx, 1);
      leftKeys.push(key);

      if (room.players.length === 0) {
        this.rooms.delete(key);
      } else {
        if (wasHost) {
          room.hostId = room.players[0].id;
        }
        // 나간 사람이 현재 차례보다 앞이면 한 칸 당기고, 마지막 차례였다면 처음으로
        if (idx < room.turnIndex) {
          room.turnIndex -= 1;
        } else if (room.turnIndex >= room.players.length) {
          room.turnIndex = 0;
        }
        this.broadcastRoomState(key, room);
      }
    }

    if (leftKeys.length > 0) this.broadcastRoomList();
    return leftKeys;
  }

  /** 종료된 방은 제외하고 로비용 요약 목록을 만든다 */
  private listRoomSummaries(): RoomSummary[] {
    return [...this.rooms.values()]
      .filter((room) => room.status !== 'FINISHED')
      .map((room) => ({
        roomId: room.roomId,
        hostNickname: room.players.find((p) => p.id === room.hostId)?.nickname,
        playerCount: room.players.length,
        maxPlayers: MAX_PLAYERS,
        status: room.status,
      }));
  }

  /** 로비에 있는 모든 소켓에게 최신 방 목록 푸시 */
  private broadcastRoomList() {
    this.server.to(LOBBY).emit('story:roomList', this.listRoomSummaries());
  }

  private broadcastRoomState(key: string, room: StoryRoom) {
    console.log('[broadcastRoomState]', key, room);

    const currentTurnPlayerId = room.players[room.turnIndex]?.id ?? '';
    const playerList = room.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      isHost: p.id === room.hostId,
      isTurn: p.id === currentTurnPlayerId,
    }));

    for (const player of room.players) {
      console.log(
        `[${room.roomId}] ${room.status} (${room.players.length}/${MAX_PLAYERS}) | Turn: ${currentTurnPlayerId} | Players: ${playerList.map((p) => p.nickname).join(', ')}`,
      );

      this.server.to(userRoom(player.id)).emit('story:roomState', {
        roomId: room.roomId,
        hostId: room.hostId,
        minPlayers: MIN_PLAYERS,
        maxPlayers: MAX_PLAYERS,
        status: room.status,
        story: room.story,
        winner: room.winner,
        currentTurnPlayerId,
        players: playerList,
        myCards: {
          wordCards: player.wordCards,
          endingCard: player.endingCard,
        },
      });
    }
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
