"use client";

import { useEffect, useMemo, useState } from "react";
import BoardGrid, { gridCols } from "@/components/BoardGrid";
import ItemCell from "@/components/ItemCell";
import ItemOrb from "@/components/ItemOrb";
import ItemPanel from "@/components/ItemPanel";
import ReportModal from "@/components/ReportModal";
import RiotNotice from "@/components/RiotNotice";
import { request } from "@/lib/socket";
import { useGame } from "@/store/gameStore";

const RECENT = 30; // "지금까지 고른 항목"에 보여 줄 최대 개수

export default function Play() {
  const [reportTarget, setReportTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const room = useGame((s) => s.room)!;
  const myId = useGame((s) => s.myId);
  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);

  const size = room.size ?? 5;
  const compact = size >= 9;

  const byId = useMemo(
    () => new Map(room.pool.map((p) => [p.id, p])),
    [room.pool],
  );
  const marked = new Set([...room.marked, ...(room.myWild ?? [])]);
  const lastPicked = room.marked[room.marked.length - 1];
  const myTurn = room.phase === "playing" && room.turnPlayerId === myId;
  const opponents = room.players.filter((p) => p.id !== myId);
  const turnPlayer = room.players.find((p) => p.id === room.turnPlayerId);
  const isChampions = room.mode === "champions";
  const recent = room.marked.slice(-RECENT);

  // 같은 항목이 중복으로 들어오는지 확인 (원인을 찾은 뒤에는 지워도 돼요)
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

  // 승리한 사람 전체 (서버가 winnerIds를 안 보내는 구버전도 처리)
  const winnerIds =
    room.winnerIds ??
    (room.winnerId && room.winnerId !== "draw" ? [room.winnerId] : []);

  let status = myTurn
    ? "내 차례입니다. 칸을 고르세요."
    : `${turnPlayer?.nickname ?? "상대"}님의 차례입니다.`;
  if (room.phase === "finished") {
    const everyone =
      winnerIds.length > 1 && winnerIds.length === room.players.length;
    if (winnerIds.length === 0) status = "게임이 종료되었습니다.";
    else if (everyone) status = "무승부입니다.";
    else if (myId && winnerIds.includes(myId))
      status = winnerIds.length > 1 ? "공동 승리했습니다!" : "승리했습니다!";
    else status = "패배했습니다.";
  }

  return (
    <div className="space-y-4">
      {/* 플레이어 전원 카드 */}
      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        {room.players.map((p) => {
          const isTurn = room.phase === "playing" && room.turnPlayerId === p.id;
          const isWinner =
            room.phase === "finished" && winnerIds.includes(p.id);
          return (
            <div
              key={p.id}
              className={`relative rounded-lg border p-3 ${
                isWinner
                  ? "border-brand-pink bg-brand-pink/10 text-ink"
                  : isTurn
                    ? "border-brand-purple bg-tint text-ink"
                    : "border-line bg-white text-ink"
              }`}
            >
              {p.id !== myId && (
                <button
                  type="button"
                  aria-label={`${p.nickname} 신고`}
                  onClick={() =>
                    setReportTarget({ id: p.id, name: p.nickname })
                  }
                  className="absolute right-1 top-1 px-1.5 text-muted hover:text-ink"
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
                {p.hasItem && (
                  <span className="ml-1.5 inline-block align-middle">
                    <ItemOrb item={null} unknown size={16} />
                  </span>
                )}
              </p>
            </div>
          );
        })}
      </div>

      <ItemPanel />
      {room.phase === "playing" && (
        <p className="text-xs text-muted">
          턴 방향 {room.direction === 1 ? "→" : "←"}
          {myTurn && room.extraPicks > 0 && " · 한 번 더 고를 수 있어요"}
        </p>
      )}
      <p className="text-lg font-semibold">{status}</p>

      {/* 내 보드 (11×11부터 가로 스크롤과 칸 크기 조절) */}
      <BoardGrid size={size}>
        {(room.myBoard ?? []).map((id, i) => {
          const item = byId.get(id);
          if (!item) return null;
          const isMarked = marked.has(id);
          return (
            <ItemCell
              key={`${id}-${i}`}
              item={item}
              mode={room.mode}
              compact={compact}
              state={
                isMarked ? (id === lastPicked ? "last" : "marked") : "idle"
              }
              disabled={!myTurn || isMarked}
              onClick={() => pick(id)}
            />
          );
        })}
      </BoardGrid>

      {/* 상대 보드 (숫자 없이 칠해진 칸만) */}
      {room.phase !== "waiting" && opponents.some((o) => o.marks) && (
        <section className="space-y-1">
          <h3 className="text-xs font-medium text-muted">상대 보드</h3>
          <div className="grid grid-cols-2 gap-3">
            {opponents.map(
              (opp) =>
                opp.marks && (
                  <div key={opp.id}>
                    <p className="mb-1 truncate text-xs text-muted">
                      {opp.nickname} · {opp.lines}줄
                    </p>
                    <div
                      className={`grid max-w-[160px] ${
                        size >= 11 ? "gap-px" : "gap-0.5"
                      }`}
                      style={gridCols(size)}
                      role="img"
                      aria-label={`${opp.nickname}의 판, ${opp.lines}줄 완성`}
                    >
                      {opp.marks.map((on, i) => (
                        <div
                          key={i}
                          className={[
                            "aspect-square transition-colors duration-300",
                            size >= 11 ? "rounded-[1px]" : "rounded-md border",
                            on
                              ? "border-brand-purple bg-brand-purple"
                              : size >= 11
                                ? "bg-[#e4defa]"
                                : "border-[#ddd5f8] bg-white",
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
          <h3 className="text-xs font-medium text-muted">
            지금까지 고른 항목 ({room.marked.length}/{room.pool.length})
            {room.marked.length > RECENT && ` · 최근 ${RECENT}개만 표시`}
          </h3>
          <div className="flex flex-wrap gap-1">
            {recent.map((id, i) => {
              const item = byId.get(id);
              if (!item) return null;
              return isChampions && item.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`${id}-${i}`}
                  src={item.image}
                  alt={item.label}
                  title={item.label}
                  draggable={false}
                  className="h-7 w-7 rounded border border-line object-cover"
                />
              ) : (
                <span
                  key={`${id}-${i}`}
                  className="rounded border border-line px-1.5 text-xs leading-6 text-ink"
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
