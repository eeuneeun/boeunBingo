"use client";

import { useEffect, useMemo } from "react"; // 변경: useEffect 추가
import ItemCell from "@/components/ItemCell";
import ItemPanel from "@/components/ItemPanel";
import RiotNotice from "@/components/RiotNotice";
import { request } from "@/lib/socket";
import { useGame } from "@/store/gameStore";
import ItemOrb from "@/components/ItemOrb";
import { useState } from "react";
import ReportModal from "@/components/ReportModal";

export default function Play() {
  const [reportTarget, setReportTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const room = useGame((s) => s.room)!;
  const myId = useGame((s) => s.myId);
  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);

  const byId = useMemo(
    () => new Map(room.pool.map((p) => [p.id, p])),
    [room.pool],
  );
  const marked = new Set([...room.marked, ...(room.myWild ?? [])]);
  const lastPicked = room.marked[room.marked.length - 1];
  const myTurn = room.phase === "playing" && room.turnPlayerId === myId;
  const opponents = room.players.filter((p) => p.id !== myId); // 변경: 상대 전원
  const turnPlayer = room.players.find((p) => p.id === room.turnPlayerId);
  const isChampions = room.mode === "champions";

  // 추가: 같은 항목이 중복으로 들어오는지 확인 (원인을 찾은 뒤에는 지워도 돼요)
  useEffect(() => {
    const dup = (list: string[]) =>
      list.filter((id, i) => list.indexOf(id) !== i);
    const onBoard = dup(room.myBoard ?? []);
    const inMarked = dup(room.marked);
    if (onBoard.length) console.warn("내 보드에 중복 항목:", onBoard);
    if (inMarked.length) console.warn("선택 목록에 중복 항목:", inMarked);
  }, [room.myBoard, room.marked]);

  const pick = async (id: string) => {
    setError(null);
    const res = await request("game:pick", { item: id });
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

  let status = myTurn
    ? "내 차례입니다. 칸을 고르세요."
    : `${turnPlayer?.nickname ?? "상대"}님의 차례입니다.`; // 변경
  if (room.phase === "finished") {
    if (room.winnerId === "draw") status = "무승부입니다.";
    else status = room.winnerId === myId ? "승리했습니다!" : "패배했습니다.";
  }

  return (
    <div className="space-y-4">
      {/* 변경: 플레이어 전원 카드 (아이템 보유 표시는 카드 안으로) */}
      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        {room.players.map((p) => {
          const isTurn = room.phase === "playing" && room.turnPlayerId === p.id;
          return (
            <div
              key={p.id}
              className={`relative rounded-lg border p-3 ${
                isTurn
                  ? "border-blue-500 bg-blue-50 text-blue-900"
                  : "border-gray-200 text-gray-700"
              }`}
            >
              {p.id !== myId && (
                <button
                  type="button"
                  aria-label={`${p.nickname} 신고`}
                  onClick={() =>
                    setReportTarget({ id: p.id, name: p.nickname })
                  }
                  className="absolute right-1 top-1 px-1.5 text-gray-400 hover:text-gray-600"
                >
                  ⋯
                </button>
              )}
              <p className="truncate pr-5 font-medium">
                {p.nickname}
                {p.id === myId && " (나)"}
              </p>
              <p>
                {p.lines}줄 완성
                {/* 기존 ItemOrb 부분 그대로 */}
              </p>
            </div>
          );
        })}
      </div>

      <ItemPanel />
      {room.phase === "playing" && (
        <p className="text-xs text-gray-500">
          턴 방향 {room.direction === 1 ? "→" : "←"}
          {myTurn && room.extraPicks > 0 && " · 한 번 더 고를 수 있어요"}
        </p>
      )}
      <p className="text-lg font-semibold">{status}</p>

      <div className="grid grid-cols-5 gap-1.5">
        {(room.myBoard ?? []).map((id, i) => {
          const item = byId.get(id);
          if (!item) return null;
          const isMarked = marked.has(id);
          return (
            <ItemCell
              key={`${id}-${i}`} // 변경: 중복 id가 있어도 경고가 나지 않게
              item={item}
              mode={room.mode}
              state={
                isMarked ? (id === lastPicked ? "last" : "marked") : "idle"
              }
              disabled={!myTurn || isMarked}
              onClick={() => pick(id)}
            />
          );
        })}
      </div>

      {/* 추가: 상대 빙고 패널 (숫자 없이 칠해진 칸만) */}
      {room.phase !== "waiting" && opponents.some((o) => o.marks) && (
        <section className="space-y-1">
          <h3 className="text-xs font-medium text-gray-500">상대 보드</h3>
          <div className="grid grid-cols-2 gap-3">
            {opponents.map(
              (opp) =>
                opp.marks && (
                  <div key={opp.id}>
                    <p className="mb-1 truncate text-xs text-gray-500">
                      {opp.nickname} · {opp.lines}줄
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
        </section>
      )}

      {room.marked.length > 0 && (
        <section className="space-y-1">
          <h3 className="text-xs font-medium text-gray-500">
            지금까지 고른 항목 ({room.marked.length}/{room.pool.length})
          </h3>
          <div className="flex flex-wrap gap-1">
            {room.marked.map((id, i) => {
              const item = byId.get(id);
              if (!item) return null;
              return isChampions && item.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`${id}-${i}`} // 변경
                  src={item.image}
                  alt={item.label}
                  title={item.label}
                  draggable={false}
                  className="h-7 w-7 rounded border border-gray-300 object-cover"
                />
              ) : (
                <span
                  key={`${id}-${i}`} // 변경
                  className="rounded border border-gray-300 px-1.5 text-xs leading-6 text-gray-700"
                >
                  {item.label}
                </span>
              );
            })}
          </div>
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {isChampions && <RiotNotice />}
      {reportTarget && (
        <ReportModal
          targetId={reportTarget.id}
          targetName={reportTarget.name}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  );
}
