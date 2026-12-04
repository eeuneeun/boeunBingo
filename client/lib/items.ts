import type { ItemId } from "@/store/gameStore";

export type Need =
  | "none"
  | "target"
  | "targetCell"
  | "targetValue"
  | "cells"
  | "cell";

export interface ItemMeta {
  name: string;
  desc: string;
  need: Need;
  glyph: string; // 구슬 안에 보이는 기호
  light: string; // 구슬 하이라이트 색
  base: string; // 구슬 기본 색
  dark: string; // 구슬 그림자 색
}

export const ITEMS: Record<ItemId, ItemMeta> = {
  reveal: {
    name: "투시",
    desc: "상대 칸 하나의 값을 확인해요",
    need: "targetCell",
    glyph: "◎",
    light: "#bae6fd",
    base: "#38bdf8",
    dark: "#0369a1",
  },
  scan: {
    name: "줄 스캔",
    desc: "상대가 빙고까지 몇 칸 남았는지 확인해요",
    need: "target",
    glyph: "≋",
    light: "#99f6e4",
    base: "#2dd4bf",
    dark: "#0f766e",
  },
  double: {
    name: "연속 선택",
    desc: "이번 턴에 두 번 고를 수 있어요",
    need: "none",
    glyph: "×2",
    light: "#fde68a",
    base: "#fbbf24",
    dark: "#b45309",
  },
  skip: {
    name: "턴 스킵",
    desc: "다음 사람의 차례를 건너뛰어요",
    need: "none",
    glyph: "»",
    light: "#fed7aa",
    base: "#fb923c",
    dark: "#c2410c",
  },
  reverse: {
    name: "방향 전환",
    desc: "턴 순서를 반대로 바꿔요",
    need: "none",
    glyph: "↺",
    light: "#ddd6fe",
    base: "#a78bfa",
    dark: "#6d28d9",
  },
  seal: {
    name: "봉인",
    desc: "상대가 다음에 못 고르는 항목을 정해요",
    need: "targetValue",
    glyph: "⊗",
    light: "#fecaca",
    base: "#f87171",
    dark: "#b91c1c",
  },
  shield: {
    name: "방어막",
    desc: "나를 향한 아이템을 한 번 막아요",
    need: "none",
    glyph: "◈",
    light: "#bfdbfe",
    base: "#60a5fa",
    dark: "#1d4ed8",
  },
  swap: {
    name: "자리 바꾸기",
    desc: "내 보드의 안 칠해진 두 칸을 맞바꿔요",
    need: "cells",
    glyph: "⇄",
    light: "#bbf7d0",
    base: "#4ade80",
    dark: "#15803d",
  },
  wild: {
    name: "와일드",
    desc: "2칸 이상 칠해진 줄의 칸 하나를 칠해요",
    need: "cell",
    glyph: "★",
    light: "#fbcfe8",
    base: "#f472b6",
    dark: "#be185d",
  },
};

export const ITEM_ORDER = Object.keys(ITEMS) as ItemId[];
