export type Phase = 'waiting' | 'playing' | 'finished';
export type GameMode = 'numbers' | 'champions';

/** 후보 한 개. 숫자 모드는 id/label 이 같은 숫자 문자열, 챔피언 모드는 챔피언 id/이름/아이콘 주소. */
export interface PoolItem {
  id: string;
  label: string;
  image?: string;
}

export interface Player {
  id: string;
  nickname: string;
  board: string[] | null; // 25칸, 후보 id 를 칸 순서대로
  ready: boolean;
}

export interface Room {
  id: string;
  mode: GameMode;
  pool: PoolItem[]; // 35개
  phase: Phase;
  players: Player[];
  marked: string[];
  turnIndex: number;
  winnerId: string | null; // 'draw'면 무승부
}

export interface RoomView {
  id: string;
  mode: GameMode;
  pool: PoolItem[];
  hostId: string | null;
  canEditPool: boolean;
  phase: Phase;
  marked: string[];
  turnPlayerId: string | null;
  winnerId: string | null;
  myBoard: string[] | null;
  players: { id: string; nickname: string; ready: boolean; lines: number }[];
}
