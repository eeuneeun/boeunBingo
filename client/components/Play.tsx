"use client";

import { request } from "@/lib/socket";
import { useGame } from "@/store/gameStore";
import ItemFace from "@/components/ItemFace";

export default function Play() {
  const room = useGame((s) => s.room)!;
  const myId = useGame((s) => s.myId);
  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);

  const marked = new Set(room.marked);
  const lastPicked = room.marked[room.marked.length - 1];
  const myTurn = room.phase === "playing" && room.turnPlayerId === myId;
  const me = room.players.find((p) => p.id === myId);
  const opp = room.players.find((p) => p.id !== myId);

  const pick = async (n: number) => {
    setError(null);
    const res = await request("game:pick", { number: n });
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

  const noun = room.gameType === "champion" ? "챔피언을" : "숫자를";

  let status = myTurn
    ? `내 차례입니다. ${noun} 고르세요.`
    : "상대의 차례입니다.";

  if (room.phase === "finished") {
    if (room.winnerId === "draw") status = "무승부입니다.";
    else status = room.winnerId === myId ? "승리했습니다!" : "패배했습니다.";
  }

  return (
    <div
      className="space-y-3 overflow-y-auto overflow-x-hidden pr-1"
      style={{ width: "100%", maxHeight: "calc(100vh - 220px)" }}
    >
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div
          className={`rounded-lg border p-3 ${
            myTurn
              ? "border-blue-500 bg-blue-50 text-blue-900"
              : "border-gray-200 text-gray-700"
          }`}
        >
          <span className="font-medium">{me?.nickname} (나)</span>
          <span className="font-large">{me?.lines ?? 0}줄 완성</span>
        </div>
        <div
          className={`rounded-lg border p-3 ${
            room.phase === "playing" && !myTurn
              ? "border-blue-500 bg-blue-50 text-blue-900"
              : "border-gray-200 text-gray-700"
          }`}
        >
          <span className="font-medium">{opp?.nickname ?? "상대 없음"}</span>
          <span className="font-large">{opp?.lines ?? 0}줄 완성</span>
        </div>
      </div>

      <p className="text-lg font-semibold">{status}</p>

      <style>{`
        @keyframes bingo-pop {
          0%   { transform: scale(1); }
          40%  { transform: scale(1.3); }
          100% { transform: scale(1); }
        }
        @keyframes bingo-burst {
          0%   { opacity: 0.8; transform: scale(1); }
          100% { opacity: 0;   transform: scale(1.9); }
        }
        .bingo-pop   { animation: bingo-pop 0.35s ease-out; }
        .bingo-burst { animation: bingo-burst 0.5s ease-out forwards; pointer-events: none; }
        @media (prefers-reduced-motion: reduce) {
          .bingo-pop, .bingo-burst { animation: none; }
        }
      `}</style>

      <div className="grid grid-cols-5 gap-1">
        {(room.myBoard ?? []).map((n) => {
          const isMarked = marked.has(n);
          const isLast = n === lastPicked;
          return (
            <button
              key={n}
              disabled={!myTurn || isMarked}
              onClick={() => pick(n)}
              className={[
                "relative flex aspect-square items-center justify-center rounded-lg border text-base font-medium",
                "transition-all duration-150",
                isMarked
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-gray-300 bg-white text-gray-900",
                isLast ? "bingo-pop ring-2 ring-amber-400 ring-offset-2" : "",
                // 내 차례이고 아직 안 고른 칸에서만 hover/클릭 효과
                "enabled:hover:-translate-y-0.5 enabled:hover:scale-105 enabled:hover:border-blue-400 enabled:hover:bg-blue-50 enabled:hover:shadow-md",
                "enabled:active:translate-y-0 enabled:active:scale-90",
                "disabled:cursor-not-allowed",
              ].join(" ")}
            >
              <ItemFace id={n} gameType={room.gameType} marked={isMarked} />
              {isLast && (
                <span className="bingo-burst absolute inset-0 rounded-lg border-2 border-amber-400" />
              )}
            </button>
          );
        })}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {room.phase !== "waiting" && opp?.marks && (
        <div>
          <p className="mb-1 text-xs text-gray-500">{opp.nickname}의 판</p>
          <div
            className="grid max-w-[120px] grid-cols-5 gap-0.5"
            role="img"
            aria-label={`${opp.nickname}의 판, ${opp.lines}줄 완성`}
          >
            {opp.marks.map((on, i) => (
              <div
                key={i}
                className={[
                  "aspect-square rounded-md border transition-colors duration-300",
                  on
                    ? "border-blue-600 bg-blue-600"
                    : "border-gray-300 bg-white",
                ].join(" ")}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
