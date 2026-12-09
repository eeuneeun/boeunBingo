import { create } from "zustand";

export type GameMode = "numbers" | "champions";

/** 후보 한 개. 숫자 모드는 id/label 이 같은 숫자 문자열, 챔피언 모드는 챔피언 id/이름/아이콘 주소. */
export interface PoolItem {
  id: string;
  label: string;
  image?: string;
}

export interface RoomView {
  id: string;
  mode: GameMode;
  pool: PoolItem[];
  hostId: string | null;
  canEditPool: boolean;
  phase: "waiting" | "playing" | "finished";
  marked: string[];
  turnPlayerId: string | null;
  winnerId: string | null;
  winnerIds?: string[];
  myBoard: string[] | null;
  myItem: ItemId | null;
  myGotItem: boolean;
  myShield: boolean;
  myWild: string[];
  sealedValue: string | null;
  direction: 1 | -1;
  extraPicks: number;
  size?: number;
  maxPlayers?: number;
  players: {
    id: string;
    nickname: string;
    ready: boolean;
    lines: number;
    marks: boolean[] | null;
    hasItem: boolean;
  }[];
}

interface GameStore {
  connected: boolean;
  myId: string | null;
  room: RoomView | null;
  error: string | null;
  setConnected: (connected: boolean, myId: string | null) => void;
  setRoom: (room: RoomView | null) => void;
  setError: (error: string | null) => void;
}

export const useGame = create<GameStore>((set) => ({
  connected: false,
  myId: null,
  room: null,
  error: null,
  setConnected: (connected, myId) => set({ connected, myId }),
  setRoom: (room) => set({ room }),
  setError: (error) => set({ error }),
}));

export type ItemId =
  | "reveal"
  | "scan"
  | "double"
  | "skip"
  | "reverse"
  | "seal"
  | "shield"
  | "swap"
  | "wild";
