import { Injectable } from '@nestjs/common';
import {
  countLines,
  DEFAULT_SIZE,
  isValidBoard,
  MAX_PLAYERS,
  MIN_PLAYERS,
} from './bingo.logic.js';
import type {
  GameMode,
  PoolItem,
  PublicRoomSummary,
  Room,
  RoomView,
  RoomVisibility,
} from './game.types.js';
import {
  advanceTurn,
  applyItem,
  finishIfWon,
  grantFirstBingoItems,
  marksOf,
  newPlayerFields,
  resetItemState,
  type ItemParams,
} from './items.js';
import { newChat } from './chat.js';

export const MIN_SIZE = 5;
export const MAX_SIZE = 25;

/** 받은 크기를 허용 범위로 바로잡는다. 후보 수로 만들 수 있는 크기를 넘지 못한다. */
export function clampSize(raw: unknown, poolLen: number) {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n)) return MIN_SIZE;
  const maxByPool = Math.floor(Math.sqrt(poolLen));
  return Math.max(MIN_SIZE, Math.min(n, MAX_SIZE, maxByPool));
}

@Injectable()
export class RoomService {
  private readonly rooms = new Map<string, Room>();
  private readonly playerRoom = new Map<string, string>();

  create(
    playerId: string,
    nickname: string,
    mode: GameMode,
    pool: PoolItem[],
    visibility: RoomVisibility = 'private',
    size = DEFAULT_SIZE,
  ): Room {
    this.assertNotInRoom(playerId);
    const room: Room = {
      id: this.newId(),
      mode,
      pool,
      phase: 'waiting',
      players: [
        {
          id: playerId,
          nickname: this.cleanName(nickname),
          board: null,
          ready: false,
          ...newPlayerFields(),
        },
      ],
      marked: [],
      turnIndex: 0,
      winnerId: null,
      winnerIds: [],
      direction: 1,
      extraPicks: 0,
      skipIds: [],
      bans: [],
      visibility,
      chat: newChat(),
      size: clampSize(size, pool.length), // 받은 크기를 사용한다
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
      ...newPlayerFields(),
    });
    this.playerRoom.set(playerId, room.id);
    return room;
  }

  findByPlayer(playerId: string): Room | null {
    const roomId = this.playerRoom.get(playerId);
    return roomId ? (this.rooms.get(roomId) ?? null) : null;
  }

  /** 챔피언 모드에서 방장이 후보 챔피언 한 명을 다른 챔피언으로 바꾼다. 상대가 입장하기 전에만 가능. */
  replacePoolItem(playerId: string, outId: unknown, incoming: PoolItem): Room {
    const room = this.roomOf(playerId);
    if (room.mode !== 'champions')
      throw new Error('챔피언 모드에서만 후보를 바꿀 수 있습니다.');
    if (room.phase !== 'waiting') throw new Error('이미 시작된 게임입니다.');
    if (room.players[0]?.id !== playerId)
      throw new Error('방을 만든 사람만 후보를 바꿀 수 있습니다.');
    if (room.players.length > 1)
      throw new Error('상대가 입장한 뒤에는 후보를 바꿀 수 없습니다.');

    const index = room.pool.findIndex((p) => p.id === outId);
    if (index < 0) throw new Error('후보에 없는 챔피언입니다.');
    if (room.pool.some((p) => p.id === incoming.id))
      throw new Error('이미 후보에 있는 챔피언입니다.');

    room.pool[index] = incoming;
    // 후보가 바뀌었으니 확정해 둔 보드는 무효로 돌린다.
    const me = room.players[0];
    me.board = null;
    me.ready = false;
    return room;
  }

  /** 준비만 처리한다. 게임 시작은 방장이 start()로 한다. */
  ready(playerId: string, board: unknown): Room {
    const room = this.roomOf(playerId);
    if (room.phase !== 'waiting') throw new Error('이미 시작된 게임입니다.');
    if (!isValidBoard(board, new Set(room.pool.map((p) => p.id)), room.size)) {
      throw new Error('올바르지 않은 보드입니다.');
    }
    const me = room.players.find((p) => p.id === playerId)!;
    me.board = board;
    me.ready = true;
    return room;
  }

  start(playerId: string): Room {
    const room = this.roomOf(playerId);
    if (room.players[0]?.id !== playerId)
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
    resetItemState(room);
    room.turnIndex = Math.floor(Math.random() * room.players.length);
    room.startedAt = Date.now();
    return room;
  }

  pick(playerId: string, item: unknown): Room {
    const room = this.roomOf(playerId);
    if (room.phase !== 'playing') throw new Error('게임이 진행 중이 아닙니다.');
    if (room.players[room.turnIndex].id !== playerId)
      throw new Error('내 차례가 아닙니다.');
    if (typeof item !== 'string' || !room.pool.some((p) => p.id === item)) {
      throw new Error('올바르지 않은 항목입니다.');
    }
    const me = room.players[room.turnIndex];
    if (!me.board?.includes(item))
      throw new Error('내 보드에 없는 항목입니다.');
    if (room.marked.includes(item)) throw new Error('이미 선택된 항목입니다.');

    // 봉인은 칠하기 전에 확인한다 (칠한 뒤에 에러를 던지면 거절된 선택이 그대로 남는다)
    const ban = room.bans.find((b) => b.targetId === playerId);
    if (ban && ban.value === item)
      throw new Error('봉인된 항목입니다. 다른 항목을 고르세요.');

    room.marked.push(item);
    room.bans = room.bans.filter((b) => b.targetId !== playerId); // 봉인은 다음 선택 1회에만 적용
    if (!finishIfWon(room)) {
      grantFirstBingoItems(room);
      advanceTurn(room);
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
    room.skipIds = room.skipIds.filter((id) => id !== playerId);
    room.bans = room.bans.filter((b) => b.targetId !== playerId);

    if (room.players.length === 0) {
      this.rooms.delete(roomId);
      return null;
    }

    if (room.phase === 'playing') {
      if (room.players.length < MIN_PLAYERS) {
        // 한 명만 남으면 기권승
        room.phase = 'finished';
        room.winnerId = room.players[0].id;
        room.winnerIds = [room.players[0].id];
      } else {
        // 빠진 자리만큼 턴 위치를 보정한다. 나간 사람의 차례였다면 다음 사람에게 넘어간다.
        if (leaverIndex < room.turnIndex) room.turnIndex -= 1;
        if (leaverIndex === room.turnIndex) room.extraPicks = 0;
        room.turnIndex %= room.players.length;
      }
    }
    // 대기 중에는 남은 사람들의 보드와 준비 상태를 그대로 둔다.
    // (후보는 상대가 입장한 순간 고정되므로 보드가 무효가 되지 않는다.)
    return room;
  }

  listPublicRooms(): PublicRoomSummary[] {
    return Array.from(this.rooms.values())
      .filter((room) => room.visibility === 'public' && room.players.length > 0)
      .map((room) => ({
        roomId: room.id,
        hostNickname: room.players[0]?.nickname ?? '방장',
        mode: room.mode,
        playerCount: room.players.length,
        maxPlayers: MAX_PLAYERS,
        inProgress: room.phase !== 'waiting',
        size: room.size,
      }));
  }

  viewFor(room: Room, viewerId: string): RoomView {
    const me = room.players.find((p) => p.id === viewerId);
    const host = room.players[0];
    return {
      id: room.id,
      mode: room.mode,
      pool: room.pool,
      hostId: host?.id ?? null,
      canEditPool:
        room.mode === 'champions' &&
        room.phase === 'waiting' &&
        room.players.length === 1 &&
        host?.id === viewerId,
      phase: room.phase,
      marked: room.marked,
      turnPlayerId:
        room.phase === 'playing'
          ? (room.players[room.turnIndex]?.id ?? null)
          : null,
      winnerId: room.winnerId,
      winnerIds: room.winnerIds ?? [],
      myBoard: me?.board ?? null,
      myItem: me?.item ?? null,
      myGotItem: me?.gotItem ?? false,
      myShield: me?.shield ?? false,
      myWild: me?.wild ?? [],
      sealedValue:
        room.bans.find((b) => b.targetId === viewerId)?.value ?? null,
      direction: room.direction,
      extraPicks: room.extraPicks,
      size: room.size,
      maxPlayers: MAX_PLAYERS,
      players: room.players.map((p) => {
        const marks = marksOf(room, p);
        return {
          id: p.id,
          nickname: p.nickname,
          ready: p.ready,
          lines: p.board ? countLines(p.board, marks) : 0,
          marks: p.board ? p.board.map((n) => marks.has(n)) : null,
          hasItem: !!p.item,
        };
      }),
    };
  }

  useItem(playerId: string, params: ItemParams) {
    const room = this.roomOf(playerId);
    const outcome = applyItem(room, playerId, params);
    finishIfWon(room); // 와일드로 승리 조건을 채울 수 있다
    return { room, outcome };
  }

  liveCounts() {
    let playing = 0,
      waiting = 0,
      publicOpen = 0,
      players = 0;
    for (const r of this.rooms.values()) {
      players += r.players.length;
      if (r.phase === 'playing') playing++;
      else if (r.phase === 'waiting') {
        waiting++;
        if (r.visibility === 'public') publicOpen++;
      }
    }
    return { rooms: this.rooms.size, playing, waiting, publicOpen, players };
  }

  listAll() {
    return [...this.rooms.values()].map((r) => ({
      id: r.id,
      mode: r.mode,
      visibility: r.visibility,
      phase: r.phase,
      picks: r.marked.length,
      startedAt: r.startedAt ?? null,
      players: r.players.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        ready: p.ready,
      })),
    }));
  }

  forceClose(roomId: string): Room | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    for (const p of room.players) this.playerRoom.delete(p.id);
    this.rooms.delete(roomId);
    return room;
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
