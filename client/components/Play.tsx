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
  const turnPlayer = room.players.find((p) => p.id === room.turnPlayerId);
  const opponents = room.players.filter((p) => p.id !== myId); // 변경: 최대 4명

  // 변경: 승리자 목록 (서버가 winnerIds를 안 보내는 옛 버전과도 호환)
  const winnerIds: string[] =
    room.winnerIds ??
    (room.winnerId === "draw"
      ? room.players.map((p) => p.id)
      : room.winnerId
        ? [room.winnerId]
        : []);
  const winners = room.players.filter((p) => winnerIds.includes(p.id));

  const pick = async (n: number) => {
    setError(null);
    const res = await request("game:pick", { number: n });
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

  const noun = room.gameType === "champion" ? "챔피언을" : "숫자를";

  let status = myTurn
    ? `내 차례입니다. ${noun} 고르세요.`
    : `${turnPlayer?.nickname ?? "다른 플레이어"}님의 차례입니다.`;

  // 변경: 단독 승리 / 공동 승리 / 무승부(전원 동시 빙고) / 패배
  if (room.phase === "finished") {
    const everyoneWon =
      winners.length > 1 && winners.length === room.players.length;
    if (winners.length === 0) {
      status = "게임이 종료되었습니다.";
    } else if (everyoneWon) {
      status = "무승부입니다.";
    } else if (myId && winnerIds.includes(myId)) {
      status = winners.length > 1 ? "공동 승리했습니다!" : "승리했습니다!";
    } else {
      status = `패배했습니다. (승자: ${winners.map((p) => p.nickname).join(", ")})`;
    }
  }

  return (
    <div
      className="space-y-3 overflow-y-auto overflow-x-hidden pr-1"
      style={{ width: "100%", maxHeight: "calc(100vh - 220px)" }}
    >
      {/* 변경: 플레이어 전원 카드 */}
      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        {room.players.map((p) => {
          const isTurn = room.phase === "playing" && room.turnPlayerId === p.id;
          const isWinner =
            room.phase === "finished" && winnerIds.includes(p.id);
          return (
            <div
              key={p.id}
              className={[
                "rounded-lg border p-2",
                isWinner
                  ? "border-amber-400 bg-amber-50 text-amber-900"
                  : isTurn
                    ? "border-blue-500 bg-blue-50 text-blue-900"
                    : "border-gray-200 text-gray-700",
              ].join(" ")}
            >
              <span className="block truncate font-medium">
                {p.nickname}
                {p.id === myId && " (나)"}
              </span>
              <span className="block text-xs">{p.lines}줄 완성</span>
            </div>
          );
        })}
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

      {/* 변경: 상대 보드 여러 개 (숫자 없이 칠해진 칸만) */}
      {room.phase !== "waiting" && opponents.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {opponents.map(
            (opp) =>
              opp.marks && (
                <div key={opp.id}>
                  <p className="mb-1 truncate text-xs text-gray-500">
                    {opp.nickname}의 판 · {opp.lines}줄
                  </p>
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
              ),
          )}
        </div>
      )}
    </div>
  );
}
