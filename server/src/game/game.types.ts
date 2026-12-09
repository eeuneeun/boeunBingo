import type { ChatState } from './chat.js';

/** 후보 한 개. 숫자 모드는 id/label 이 같은 숫자 문자열, 챔피언 모드는 챔피언 id/이름/아이콘 주소. */
export interface PoolItem {
  id: string;
  label: string;
  image?: string;
}

export interface Player {
  id: string;
  nickname: string;
  board: string[] | null;
  ready: boolean;
  item: ItemId | null; // 보유 아이템 (최대 1개)
  gotItem: boolean; // 첫 빙고 보상을 이미 받았는지
  wild: string[]; // 와일드로 칠해진 항목
  shield: boolean; // 방어막 활성 여부
}

export interface Room {
  id: string;
  mode: GameMode;
  pool: PoolItem[];
  phase: Phase;
  players: Player[]; // players[0] 이 방장
  marked: string[];
  turnIndex: number;
  winnerId: string | null; // 단독 승리면 그 id, 동시에 빙고면 'draw'
  winnerIds: string[]; // 승리한 사람 전체
  direction: 1 | -1;
  extraPicks: number;
  skipIds: string[];
  bans: { targetId: string; value: string }[];
  visibility: RoomVisibility;
  chat: ChatState;
  size: number; // 한 변의 칸 수
  startedAt?: number; // 게임이 시작된 시각 (통계용)
  recorded?: boolean; // 통계에 이미 저장했는지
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
  winnerIds: string[];
  myBoard: string[] | null;
  myItem: ItemId | null;
  myGotItem: boolean;
  myShield: boolean;
  myWild: string[];
  sealedValue: string | null;
  direction: 1 | -1;
  extraPicks: number;
  size: number;
  maxPlayers: number;
  players: {
    id: string;
    nickname: string;
    ready: boolean;
    lines: number;
    marks: boolean[] | null;
    hasItem: boolean;
  }[];
}

export interface PublicRoomSummary {
  roomId: string;
  hostNickname: string;
  mode: GameMode;
  playerCount: number;
  maxPlayers: number;
  inProgress: boolean;
  size: number;
}

export type Phase = 'waiting' | 'playing' | 'finished';
export type GameMode = 'numbers' | 'champions';
export type RoomVisibility = 'public' | 'private';
export type ItemId =
  | 'reveal'
  | 'scan'
  | 'double'
  | 'skip'
  | 'reverse'
  | 'seal'
  | 'shield'
  | 'swap'
  | 'wild';
