"use client";

import { useChampions } from "@/lib/champions";
import type { GameType } from "@/store/gameStore";

export default function ItemFace({
  id,
  gameType,
  marked = false,
}: {
  id: number;
  gameType: GameType;
  marked?: boolean;
}) {
  const champs = useChampions(gameType === "champion");
  if (gameType === "number") return <>{id}</>;

  const info = champs?.[id];
  if (!info) return <span className="text-xs text-gray-400">…</span>;

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={info.img}
        alt={info.name}
        draggable={false}
        className="absolute inset-0 h-full w-full rounded-lg object-cover"
      />
      <span className="absolute inset-x-0 bottom-0 truncate rounded-b-lg bg-black/60 px-0.5 text-center text-[10px] leading-4 text-white">
        {info.name}
      </span>
      {marked && (
        <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-blue-600/70 text-2xl text-white">
          ✓
        </span>
      )}
    </>
  );
}
