// components/PlayerList.tsx
"use client";

import { useState } from "react";
import ReportModal from "@/components/ReportModal";
import { RoomView, useGame } from "@/store/gameStore";

export default function PlayerList({
  players,
}: {
  players: RoomView["players"];
}) {
  const myId = useGame((s) => s.myId); // 스토어의 실제 필드명으로 교체
  const [target, setTarget] = useState<{ id: string; name: string } | null>(
    null,
  );

  return (
    <>
      <ul className="space-y-2">
        {players.map((p) => (
          <li key={p.id} className="flex items-center justify-between">
            <span>{p.nickname}</span>
            {p.id !== myId && (
              <button
                type="button"
                aria-label={`${p.nickname} 신고`}
                onClick={() => setTarget({ id: p.id, name: p.nickname })}
                className="px-2 text-gray-400"
              >
                ⋯
              </button>
            )}
          </li>
        ))}
      </ul>

      {target && (
        <ReportModal
          targetId={target.id}
          targetName={target.name}
          onClose={() => setTarget(null)}
        />
      )}
    </>
  );
}
