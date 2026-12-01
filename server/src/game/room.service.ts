import { Injectable } from '@nestjs/common';
import { countLines, isValidBoard, SIZE, WIN_LINES } from './bingo.logic.js';
import { MAX_PLAYERS, MIN_PLAYERS } from './game.types.js';
import type { GameType, Room, RoomView } from './game.types.js';
import { CHAMPION_KEYS } from './champions.data.js';

@Injectable()
export class RoomService {
  private readonly rooms = new Map<string, Room>();
  private readonly playerRoom = new Map<string, string>();

  private makeItems(type: GameType): number[] {
    const count = SIZE * SIZE;
    if (type === 'number')
      return Array.from({ length: count }, (_, i) => i + 1);
    // 챔피언: 전체 key 목록에서 무작위로 25개 (Fisher-Yates)
    const pool = [...CHAMPION_KEYS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }

  create(
    playerId: string,
    nickname: string,
    gameType: GameType = 'number',
  ): Room {
    this.assertNotInRoom(playerId);
    const room: Room = {
      id: this.newId(),
      phase: 'waiting',
      players: [
        {
          id: playerId,
          nickname: this.cleanName(nickname),
          board: null,
          ready: false,
        },
      ],
      marked: [],
      turnIndex: 0,
      winnerId: null,
      winnerIds: [],
      hostId: playerId,
      gameType,
      items: this.makeItems(gameType),
    };
    this.rooms.set(room.id, room);
    this.playerRoom.set(playerId, room.id);
    return room;
  }

  join(roomId: string, playerId: string, nickname: string): Room {
    this.assertNotInRoom(playerId);
    const room = this.rooms.get(String(roomId ?? '').toUpperCase());
    if (!room) throw new Error('존재하지 않는 방입니다.');
    if (room.phase !== 'waiting') throw new Error('이미 시작된 방입니다.');
    if (room.players.length >= MAX_PLAYERS) {
      throw new Error(`방이 가득 찼습니다. (최대 ${MAX_PLAYERS}명)`);
    }
    room.players.push({
      id: playerId,
      nickname: this.cleanName(nickname),
      board: null,
      ready: false,
    });
    this.playerRoom.set(playerId, room.id);
    return room;
  }

  findByPlayer(playerId: string): Room | null {
    const roomId = this.playerRoom.get(playerId);
    return roomId ? (this.rooms.get(roomId) ?? null) : null;
  }

  // 준비만 처리한다. 시작은 방장이 start()로 한다.
  ready(playerId: string, board: unknown): Room {
    const room = this.roomOf(playerId);
    if (room.phase !== 'waiting') throw new Error('이미 시작된 게임입니다.');
    if (!isValidBoard(board, room.items))
      throw new Error('올바르지 않은 보드입니다.');
    const me = room.players.find((p) => p.id === playerId)!;
    me.board = board;
    me.ready = true;
    return room;
  }

  start(playerId: string): Room {
    const room = this.roomOf(playerId);
    if (room.hostId !== playerId)
      throw new Error('방장만 게임을 시작할 수 있습니다.');
    if (room.phase !== 'waiting') throw new Error('이미 시작된 게임입니다.');
    if (room.players.length < MIN_PLAYERS)
      throw new Error(`최소 ${MIN_PLAYERS}명이 필요합니다.`);
    if (!room.players.every((p) => p.ready))
      throw new Error('모든 플레이어가 준비해야 시작할 수 있습니다.');

    room.phase = 'playing';
    room.marked = [];
    room.winnerId = null;
    room.winnerIds = [];
    room.turnIndex = Math.floor(Math.random() * room.players.length);
    return room;
  }

  pick(playerId: string, number: unknown): Room {
    const room = this.roomOf(playerId);
    if (room.phase !== 'playing') throw new Error('게임이 진행 중이 아닙니다.');
    if (room.players[room.turnIndex].id !== playerId)
      throw new Error('내 차례가 아닙니다.');
    if (typeof number !== 'number' || !room.items.includes(number)) {
      throw new Error('올바르지 않은 항목입니다.');
    }
    if (room.marked.includes(number))
      throw new Error('이미 선택된 항목입니다.');

    room.marked.push(number);
    const marked = new Set(room.marked);
    const winners = room.players.filter(
      (p) => countLines(p.board!, marked) >= WIN_LINES,
    );

    if (winners.length > 0) {
      room.phase = 'finished';
      room.winnerIds = winners.map((p) => p.id);
      // 1명이면 단독 승리, 2명 이상 동시 달성이면 'draw'(공동 승리는 winnerIds 참고)
      room.winnerId = winners.length === 1 ? winners[0].id : 'draw';
    } else {
      room.turnIndex = (room.turnIndex + 1) % room.players.length;
    }
    return room;
  }

  leave(playerId: string): Room | null {
    const roomId = this.playerRoom.get(playerId);
    if (!roomId) return null;
    this.playerRoom.delete(playerId);
    const room = this.rooms.get(roomId);
    if (!room) return null;

    const leaverIndex = room.players.findIndex((p) => p.id === playerId);
    if (leaverIndex < 0) return room;
    room.players.splice(leaverIndex, 1);

    if (room.players.length === 0) {
      this.rooms.delete(roomId);
      return null;
    }

    // 방장이 나가면 남은 사람 중 첫 번째가 방장
    if (room.hostId === playerId) room.hostId = room.players[0].id;

    if (room.phase === 'playing') {
      if (room.players.length < MIN_PLAYERS) {
        // 1명만 남으면 기권승
        room.phase = 'finished';
        room.winnerId = room.players[0].id;
        room.winnerIds = [room.players[0].id];
      } else {
        // 배열에서 빠진 만큼 턴 위치를 보정한다.
        if (leaverIndex < room.turnIndex) room.turnIndex -= 1;
        room.turnIndex %= room.players.length;
      }
    }
    return room;
  }

  viewFor(room: Room, viewerId: string): RoomView {
    const marked = new Set(room.marked);
    const me = room.players.find((p) => p.id === viewerId);

    return {
      id: room.id,
      phase: room.phase,
      marked: room.marked,
      turnPlayerId:
        room.phase === 'playing'
          ? (room.players[room.turnIndex]?.id ?? null)
          : null,
      winnerId: room.winnerId,
      winnerIds: room.winnerIds,
      hostId: room.hostId,
      maxPlayers: MAX_PLAYERS,
      myBoard: me?.board ?? null,
      players: room.players.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        ready: p.ready,
        lines: p.board ? countLines(p.board, marked) : 0,
        marks: p.board ? p.board.map((n) => marked.has(n)) : null, // 숫자 대신 칠해진 여부만
      })),
      gameType: room.gameType,
      items: room.items,
    };
  }

  private roomOf(playerId: string): Room {
    const room = this.rooms.get(this.playerRoom.get(playerId) ?? '');
    if (!room) throw new Error('참여 중인 방이 없습니다.');
    return room;
  }

  private assertNotInRoom(playerId: string) {
    if (this.playerRoom.has(playerId))
      throw new Error('이미 방에 참여 중입니다.');
  }

  private cleanName(nickname: string): string {
    return (
      String(nickname ?? '')
        .trim()
        .slice(0, 12) || '플레이어'
    );
  }

  private newId(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 글자(O, 0, I, 1) 제외
    let id: string;
    do {
      id = Array.from(
        { length: 4 },
        () => chars[Math.floor(Math.random() * chars.length)],
      ).join('');
    } while (this.rooms.has(id));
    return id;
  }
}
