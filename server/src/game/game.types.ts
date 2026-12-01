export type Phase = 'waiting' | 'playing' | 'finished';
export type GameType = 'number' | 'champion';

export const MAX_PLAYERS = 5;
export const MIN_PLAYERS = 2;

export interface Player {
  id: string;
  nickname: string;
  board: number[] | null;
  ready: boolean;
}

export interface PlayerView {
  players: {
    id: string;
    nickname: string;
    ready: boolean;
    lines: number;
    marks: boolean[] | null;
  }[];
}

export interface Room {
  id: string;
  phase: Phase;
  players: Player[];
  marked: number[];
  turnIndex: number;
  // 승자가 1명이면 그 ID, 공동 승리나 전원 동시 빙고면 'draw' (기존 화면과의 호환용)
  winnerId: string | null;
  winnerIds: string[]; // 실제 승리자 전체 (비어 있으면 승자 없음)
  hostId: string;
  gameType: GameType;
  items: number[]; // 이 방에서 쓰는 25개 항목 (숫자 모드는 1~25)
}

export interface RoomView {
  id: string;
  phase: Phase;
  marked: number[];
  turnPlayerId: string | null;
  winnerId: string | null;
  winnerIds: string[];
  hostId: string;
  maxPlayers: number;
  myBoard: number[] | null;
  players: {
    id: string;
    nickname: string;
    ready: boolean;
    lines: number;
    marks: boolean[] | null; // 칠해진 칸 여부만 (숫자는 노출 안 함)
  }[];
  gameType: GameType;
  items: number[];
}
