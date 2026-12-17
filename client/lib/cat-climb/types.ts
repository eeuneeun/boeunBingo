export type Phase = "title" | "play" | "over";
export type StairType = "normal" | "fragile" | "spring" | "ice" | "cloud";
export type ItemType = "fish" | "shield" | "magnet" | "rocket" | "milk";
export type SkinId = "cheese" | "tuxedo" | "calico" | "cosmic";

export interface Skin {
  id: SkinId;
  name: string;
  price: number;
  colors: Record<string, string>;
}

/** 브라우저에 저장되는 정보 (기록, 보유 생선, 스킨) */
export interface SaveData {
  bestFloor: number;
  coins: number;
  unlockedSkins: SkinId[];
  selectedSkin: SkinId;
}

export interface Stair {
  index: number;
  x: number;
  y: number;
  type: StairType;
  cracked: boolean;
  crackTimer: number;
  broken: boolean;
  item: ItemType | null;
}

/** 화면 위쪽 점수판에 보여 줄 값 (바뀔 때만 React로 전달) */
export interface Hud {
  floor: number;
  coins: number;
  best: number;
  combo: number;
  fever: boolean;
  shield: boolean;
  /** 자석 남은 시간(초, 올림) */
  magnet: number;
}

export interface OverResult {
  floor: number;
  best: number;
  coins: number;
  maxCombo: number;
  /** 이번 판에서 이전 최고 기록을 넘었는지 */
  fresh: boolean;
}

/** 엔진이 화면(React)에 알려 주는 일들 */
export interface EngineEvents {
  onPhase: (p: Phase) => void;
  onHud: (h: Hud) => void;
  /** 체력 게이지는 매 프레임 바뀌므로 state가 아니라 DOM을 직접 갱신한다 */
  onStamina: (pct: number, danger: boolean, fever: boolean) => void;
  onToast: (msg: string) => void;
  onSave: (s: SaveData) => void;
  onOver: (r: OverResult) => void;
}

export interface ClimbEngine {
  start: () => void;
  toTitle: () => void;
  /** turn이 true면 방향을 바꾼 뒤 오르고, false면 그대로 오른다 */
  step: (turn: boolean) => void;
  /** 가진 스킨이면 선택, 아니면 생선으로 구매 */
  chooseSkin: (id: SkinId) => void;
  setMuted: (muted: boolean) => void;
  getPhase: () => Phase;
  destroy: () => void;
}
