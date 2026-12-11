export type StoryStatus = "WAITING" | "PLAYING" | "JUDGING" | "FINISHED";

export interface StoryItem {
  author: string;
  text: string;
  usedWord: string;
}

export interface StoryPlayer {
  id: string;
  nickname: string;
  isHost?: boolean;
  isTurn: boolean;
}

export interface StoryRoomState {
  roomId: string;
  hostId?: string;
  maxPlayers?: number;
  minPlayers?: number;
  status: StoryStatus;
  story: StoryItem[];
  winner?: { nickname: string; reason: string };
  currentTurnPlayerId: string;
  players: StoryPlayer[];
  myCards: {
    wordCards: string[];
    endingCard: string;
  };
}

export const STATUS_LABEL: Record<StoryStatus, string> = {
  WAITING: "대기 중",
  PLAYING: "진행 중",
  JUDGING: "판정 중",
  FINISHED: "종료",
};

/** 로비에 보이는 방 한 줄 정보 (서버가 내려줌) */
export interface RoomSummary {
  roomId: string;
  hostNickname?: string;
  playerCount: number;
  maxPlayers: number;
  status: StoryStatus;
}
