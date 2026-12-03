"use client";

import type { GameMode, PoolItem } from "@/store/gameStore";

export default function ItemFace({
  item,
  mode,
  marked = false,
}: {
  item: PoolItem;
  mode: GameMode;
  marked?: boolean;
}) {
  // 숫자 모드(또는 이미지가 없는 항목)는 글자만 보여 준다
  if (mode !== "champions" || !item.image) return <>{item.label}</>;

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.image}
        alt={item.label}
        draggable={false}
        className="absolute inset-0 h-full w-full rounded-lg object-cover"
      />
      <span className="absolute inset-x-0 bottom-0 truncate rounded-b-lg bg-black/60 px-0.5 text-center text-[10px] leading-4 text-white">
        {item.label}
      </span>
      {marked && (
        <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-blue-600/70 text-2xl text-white">
          ✓
        </span>
      )}
    </>
  );
}
