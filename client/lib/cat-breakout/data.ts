import type { BrickKind, BuffKind, ItemKind } from "./types";

/** 한 줄에 8칸. . 빈칸  n 일반  h 단단함  s 철벽  b 폭탄  g 선물 */
export const LAYOUTS: string[][] = [
  ["........", "nnnnnnnn", "nnnnnnnn", "nngnngnn", "nnnnnnnn"],
  ["...nn...", "..nnnn..", ".nnhhnn.", "nnhgghnn", "hhhhhhhh"],
  ["s.nnnn.s", "s.nhhn.s", "s.ngbn.s", "s.nhhn.s", "s.nnnn.s"],
  ["nhnhnhnh", "hnhnhnhn", "nhgbgnhn", "hnhnhnhn", "s.s.s.s."],
  ["bnnhhnnb", "nnnnnnnn", "hhgnnghh", "nnnbbnnn", "nnnnnnnn"],
  ["n......n", "nn....nn", "nnnnnnnn", "nhnnnnhn", "nnnggnnn", "nnnnnnnn", "..bnnb.."],
];

export const BRICK_COLORS = ["#FF8FB8", "#FFB86B", "#FFE27A", "#8FE3B0", "#7CCBF2", "#B79BFF", "#E6A8FF", "#FF9B9B"];
export const POINTS: Record<BrickKind, number> = { n: 10, h: 25, s: 0, b: 15, g: 20 };
export const THEMES = [
  { top: "#F4EEFF", bot: "#FFE9F3" },
  { top: "#E6FAF2", bot: "#DDF1FF" },
  { top: "#FFF1E0", bot: "#FFE0EC" },
  { top: "#E9E4FF", bot: "#D6EAFF" },
];

export const ITEM_INFO: Record<
  ItemKind,
  { name: string; desc: string; color: string; glyph: string; bad: boolean; weight: { easy: number; hard: number } }
> = {
  wide: { name: "넓은 쿠션", desc: "쿠션이 길어져요", color: "#7CCBF2", glyph: "↔", bad: false, weight: { easy: 16, hard: 14 } },
  multi: { name: "털실 분신", desc: "공이 3개로 늘어요", color: "#FFB86B", glyph: "x3", bad: false, weight: { easy: 14, hard: 12 } },
  slow: { name: "느린 공", desc: "공이 천천히 날아요", color: "#8FE3B0", glyph: "z", bad: false, weight: { easy: 12, hard: 10 } },
  sticky: { name: "끈끈이", desc: "공이 쿠션에 붙어요", color: "#E6D8FF", glyph: "S", bad: false, weight: { easy: 10, hard: 8 } },
  fire: { name: "불꽃 공", desc: "벽돌을 뚫고 지나가요", color: "#FF7B6B", glyph: "F", bad: false, weight: { easy: 10, hard: 10 } },
  heart: { name: "하트", desc: "목숨이 하나 늘어요", color: "#FF8FB8", glyph: "♥", bad: false, weight: { easy: 7, hard: 5 } },
  fish: { name: "생선", desc: "보너스 점수", color: "#FFE27A", glyph: "★", bad: false, weight: { easy: 14, hard: 12 } },
  cucumber: { name: "오이", desc: "쿠션이 짧아져요 (조심!)", color: "#5FBF6F", glyph: "!", bad: true, weight: { easy: 0, hard: 12 } },
};

export const BUFF_INFO: Record<BuffKind, { name: string; color: string }> = {
  wide: { name: "넓은 쿠션", color: "#7CCBF2" },
  narrow: { name: "오이 저주", color: "#5FBF6F" },
  slow: { name: "느린 공", color: "#8FE3B0" },
  sticky: { name: "끈끈이", color: "#E6D8FF" },
  fire: { name: "불꽃 공", color: "#FF7B6B" },
};

// 16×16 도트 고양이 (K 윤곽, L 털, W 눈빛, P 몸, R 목도리)
export const CAT_ROWS = [
  "................",
  "..KK........KK..",
  ".KLLK......KLLK.",
  ".KLLLKKKKKKLLLK.",
  "KLLLLLLLLLLLLLLK",
  "KLLLLLLLLLLLLLLK",
  "KLLWKLLLLLLWKLLK",
  "KLLKKLLLLLLKKLLK",
  "KLLLLLLRRLLLLLLK",
  "KLLLLLKLLKLLLLLK",
  "KLLLLLLKKLLLLLLK",
  ".KLLLLLLLLLLLLK.",
  "..KKKKKKKKKKKK..",
  "..KRRRRRRRRRRK..",
  "...KPPPPPPPPK...",
  "....KKKKKKKK....",
];
/** 기분이 좋을 때 눈을 ^ ^ 모양으로 (6, 7번째 줄을 바꾼다) */
export const CAT_HAPPY_EYES: [string, string] = ["KLLLKLLLLLLLKLLK", "KLLKLKLLLLLKLKLK"];
export const CAT_COLORS: Record<string, string> = {
  K: "#1A1240",
  L: "#C9B8FF",
  W: "#FFFFFF",
  P: "#6D3DF5",
  R: "#FF3D9A",
};

// 8×8 털실 공
export const BALL_ROWS = [
  "..OOOO..",
  ".OPPLPO.",
  "OPPLPPPO",
  "OPLPPLPO",
  "OPPPLPPO",
  "OPPLPPPO",
  ".OPPPPO.",
  "..OOOO..",
];
export const BALL_COLORS = { normal: { O: "#2D2A4A", P: "#FF5C9E", L: "#FFB3D1" }, fire: { O: "#7A2A12", P: "#FF7B2E", L: "#FFD23F" } };
