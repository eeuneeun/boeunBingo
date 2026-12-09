"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

/** 이 크기부터는 칸을 고정 크기로 두고 가로로 스크롤한다 */
export const SCROLL_FROM = 11;
const MIN_PX = 24;
const MAX_PX = 56;
const defaultPx = (size: number) => (size >= 21 ? 32 : 40);
const clamp = (n: number) => Math.min(MAX_PX, Math.max(MIN_PX, n));

export const gridCols = (size: number, px?: number): CSSProperties => ({
  gridTemplateColumns: `repeat(${size}, ${px ? `${px}px` : "minmax(0, 1fr)"})`,
});

export default function BoardGrid({
  size,
  children,
}: {
  size: number;
  children: ReactNode;
}) {
  const big = size >= SCROLL_FROM;
  // 사용자가 조절한 값은 "어떤 크기의 보드에서 정했는지"와 함께 저장한다.
  // 보드 크기가 바뀌면 저장된 값이 맞지 않으니 자동으로 기본값으로 돌아간다.
  const [zoom, setZoom] = useState<{ size: number; px: number } | null>(null);
  const px = zoom && zoom.size === size ? zoom.px : defaultPx(size);

  if (!big) {
    return (
      <div className="grid gap-1.5" style={gridCols(size)}>
        {children}
      </div>
    );
  }

  const step = (d: number) => setZoom({ size, px: clamp(px + d) });

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-end gap-1.5 text-xs text-muted">
        <span>칸 크기</span>
        <button
          type="button"
          aria-label="칸 줄이기"
          disabled={px <= MIN_PX}
          onClick={() => step(-4)}
          className="h-8 w-8 rounded-lg border border-line bg-white disabled:opacity-40"
        >
          −
        </button>
        <button
          type="button"
          aria-label="칸 키우기"
          disabled={px >= MAX_PX}
          onClick={() => step(4)}
          className="h-8 w-8 rounded-lg border border-line bg-white disabled:opacity-40"
        >
          +
        </button>
      </div>
      <div className="slim-scroll overflow-x-auto pb-2">
        <div className="grid w-max gap-1" style={gridCols(size, px)}>
          {children}
        </div>
      </div>
    </div>
  );
}
