"use client";

import type { GameMode, PoolItem } from "@/store/gameStore";

export type CellState = "idle" | "selected" | "marked" | "last";

interface Props {
  item: PoolItem;
  mode: GameMode;
  state?: CellState;
  disabled?: boolean;
  onClick?: () => void;
}

const STATE_CLASS: Record<CellState, string> = {
  idle: "border-[#ddd5f8] bg-white text-ink",
  selected: "border-brand-purple bg-tint text-ink ring-2 ring-brand-purple",
  marked: "border-brand-purple bg-brand-purple text-white",
  last: "border-brand-purple bg-brand-purple text-white ring-2 ring-brand-pink ring-offset-2",
};

/** 숫자 모드는 숫자, 챔피언 모드는 아이콘과 이름을 보여 주는 칸. */
export default function ItemCell({
  item,
  mode,
  state = "idle",
  disabled,
  onClick,
}: Props) {
  const marked = state === "marked" || state === "last";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={item.label}
      className={`relative flex aspect-square w-full min-w-0 items-center justify-center overflow-hidden rounded-lg border text-lg font-medium transition-colors disabled:cursor-not-allowed ${STATE_CLASS[state]}`}
    >
      {mode === "champions" && item.image ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.image}
            alt={item.label}
            loading="lazy"
            draggable={false}
            className={`h-full w-full object-cover ${marked ? "opacity-40" : ""}`}
          />
          <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-0.5 text-center text-[10px] leading-4 text-white">
            {item.label}
          </span>
          {marked && (
            <span className="absolute right-1 top-0.5 text-sm font-bold text-white">
              ✓
            </span>
          )}
        </>
      ) : (
        <span>{item.label}</span>
      )}
    </button>
  );
}
