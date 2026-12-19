export type Phase = "title" | "play" | "pause" | "over";
export type Mode = "easy" | "hard";
/** n 일반, h 단단한(2번), s 철벽(못 깸), b 폭탄, g 선물상자(아이템) */
export type BrickKind = "n" | "h" | "s" | "b" | "g";
export type ItemKind = "wide" | "multi" | "slow" | "sticky" | "fire" | "heart" | "fish" | "cucumber";
export type BuffKind = "wide" | "narrow" | "slow" | "sticky" | "fire";

export interface Bests {
  easy: number;
  hard: number;
}
export interface Buff {
  kind: BuffKind;
  sec: number;
}
/** 화면 위쪽 점수판 (바뀔 때만 React로 전달) */
export interface Hud {
  score: number;
  best: number;
  level: number;
  lives: number;
  maxLives: number;
  /** 콤보 배수 (1~5) */
  mult: number;
  buffs: Buff[];
}
export interface OverResult {
  mode: Mode;
  score: number;
  best: number;
  level: number;
  bricks: number;
  fresh: boolean;
}
export interface EngineEvents {
  onPhase: (p: Phase) => void;
  onHud: (h: Hud) => void;
  onBests: (b: Bests) => void;
  onOver: (r: OverResult) => void;
}
export interface BreakoutEngine {
  start: (mode: Mode) => void;
  toTitle: () => void;
  pause: () => void;
  resume: () => void;
  /** 붙어 있는 공을 쏜다 */
  launch: () => void;
  /** 쿠션 위치를 화면 가로 비율(0~1)로 지정 */
  movePaddle: (ratio: number) => void;
  setKeys: (left: boolean, right: boolean) => void;
  setMuted: (muted: boolean) => void;
  getPhase: () => Phase;
  destroy: () => void;
}
