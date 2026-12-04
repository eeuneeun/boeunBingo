"use client";

import type { CSSProperties } from "react";
import { ITEMS } from "@/lib/items";
import type { ItemId } from "@/store/gameStore";

interface Props {
  item: ItemId | null; // null이면 빈 슬롯(또는 unknown이면 "?" 구슬)
  size?: number;
  active?: boolean; // 지금 사용할 수 있으면 은은하게 빛난다
  unknown?: boolean; // 종류를 모르는 상대의 아이템
}

export default function ItemOrb({
  item,
  size = 56,
  active = false,
  unknown = false,
}: Props) {
  const meta = item ? ITEMS[item] : null;
  const light = meta?.light ?? "#e5e7eb";
  const base = meta?.base ?? "#9ca3af";
  const dark = meta?.dark ?? "#4b5563";
  const filled = !!meta || unknown;

  const style = {
    width: size,
    height: size,
    fontSize: size * 0.4,
    opacity: filled ? 1 : 0.45,
    textShadow: "0 1px 2px rgba(0,0,0,0.4)",
    background: `radial-gradient(circle at 32% 28%, ${light} 0%, ${base} 55%, ${dark} 100%)`,
    boxShadow: [
      `inset -${size * 0.08}px -${size * 0.1}px ${size * 0.18}px rgba(0,0,0,0.3)`,
      `inset ${size * 0.04}px ${size * 0.04}px ${size * 0.1}px rgba(255,255,255,0.5)`,
      `0 ${size * 0.08}px ${size * 0.18}px rgba(0,0,0,0.25)`,
    ].join(", "),
    "--orb": base,
  } as CSSProperties;

  return (
    <span
      role="img"
      aria-label={meta?.name ?? (unknown ? "아이템 보유" : "빈 아이템 슬롯")}
      className={`relative inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold text-white ${
        active ? "orb-glow" : ""
      }`}
      style={style}
    >
      {/* 구슬 위쪽의 반짝임 */}
      <span
        aria-hidden
        className="pointer-events-none absolute rounded-full bg-white/80"
        style={{
          left: "20%",
          top: "13%",
          width: "30%",
          height: "19%",
          transform: "rotate(-35deg)",
          filter: "blur(1px)",
        }}
      />
      {size >= 24 && (
        <span className="relative">
          {meta ? meta.glyph : unknown ? "?" : ""}
        </span>
      )}
    </span>
  );
}
