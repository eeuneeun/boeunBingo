export type Phase = 'waiting' | 'playing' | 'finished';
export type GameType = 'number' | 'champion';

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
  winnerId: string | null; // 'draw'면 무승부
  gameType: GameType;
  items: number[]; // 이 방에서 쓰는 25개 항목 (숫자 모드는 1~25)
}

export interface RoomView {
  id: string;
  phase: Phase;
  marked: number[];
  turnPlayerId: string | null;
  winnerId: string | null;
  myBoard: number[] | null;
  players: { id: string; nickname: string; ready: boolean; lines: number }[];
  gameType: GameType;
  items: number[];
}
