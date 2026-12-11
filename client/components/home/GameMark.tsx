import { useId } from "react";
import type { GameMarkId } from "@/lib/games";

const FROM: Record<GameMarkId, [string, string]> = {
  bingo: ["#2F7BFF", "#6D3DF5"],
  relay: ["#6D3DF5", "#FF3D9A"],
};

export default function GameMark({
  id,
  size = 56,
}: {
  id: GameMarkId;
  size?: number;
}) {
  const gid = `gm-${useId().replace(/:/g, "")}`;
  const [a, b] = FROM[id];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gid})`} />
      {id === "bingo" &&
        Array.from({ length: 25 }, (_, i) => {
          const r = Math.floor(i / 5);
          const c = i % 5;
          return (
            <rect
              key={i}
              x={6 + c * 11}
              y={6 + r * 11}
              width="8"
              height="8"
              rx="2"
              fill="#fff"
              fillOpacity={r === c ? 1 : 0.3}
            />
          );
        })}
      {id === "relay" && (
        <>
          <path
            d="M12 14a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H26l-8 7v-7a6 6 0 0 1-6-6z"
            fill="#fff"
          />
          <path
            d="M24 36a6 6 0 0 1 6-6h18a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-2v7l-8-7H30a6 6 0 0 1-6-6z"
            fill="#fff"
            fillOpacity=".6"
          />
        </>
      )}
    </svg>
  );
}
