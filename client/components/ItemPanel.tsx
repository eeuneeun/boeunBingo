"use client";

import { useMemo, useState } from "react";
import BoardGrid, { gridCols } from "@/components/BoardGrid";
import ItemCell from "@/components/ItemCell";
import ItemOrb from "@/components/ItemOrb";
import { ITEM_ORDER, ITEMS, type Need } from "@/lib/items";
import { request } from "@/lib/socket";
import { useGame } from "@/store/gameStore";

interface ItemResult {
  kind?: string;
  blocked?: boolean;
  targetId?: string;
  value?: string;
  marked?: boolean;
  closest?: number;
  threat?: string[];
}

const SEARCH_FROM = 40; // 봉인 목록이 이 개수를 넘으면 검색창을 보여 준다
const SHOW_MAX = 200;

export default function ItemPanel() {
  const room = useGame((s) => s.room)!;
  const myId = useGame((s) => s.myId);
  const [open, setOpen] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [cells, setCells] = useState<number[]>([]);
  const [value, setValue] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const size = room.size ?? 5;
  const compact = size >= 9;
  const pos = (i: number) =>
    `${Math.floor(i / size) + 1}행 ${(i % size) + 1}열`;

  const byId = useMemo(
    () => new Map(room.pool.map((p) => [p.id, p])),
    [room.pool],
  );
  const myMarked = useMemo(
    () => new Set([...room.marked, ...(room.myWild ?? [])]),
    [room.marked, room.myWild],
  );

  const item = room.myItem ?? null;
  const need: Need = item ? ITEMS[item].need : "none";
  const myTurn = room.phase === "playing" && room.turnPlayerId === myId;
  const usable =
    !!item && room.phase === "playing" && (myTurn || item === "shield");
  const opponents = room.players.filter((p) => p.id !== myId);
  const targetMarks = room.players.find((p) => p.id === target)?.marks ?? null;
  const label = (id?: string) => (id ? (byId.get(id)?.label ?? id) : "");
  const nick = (id?: string) =>
    room.players.find((p) => p.id === id)?.nickname ?? "";

  // 봉인할 수 있는 항목 (아직 안 고른 것, 검색어로 거름)
  const sealable = useMemo(() => {
    const q = query.trim().toLowerCase();
    return room.pool.filter(
      (p) =>
        !room.marked.includes(p.id) &&
        (!q || p.label.toLowerCase().includes(q)),
    );
  }, [room.pool, room.marked, query]);

  const reset = () => {
    setOpen(false);
    setTarget(null);
    setCells([]);
    setValue("");
    setQuery("");
  };

  const limit = need === "cells" ? 2 : 1;
  const toggleCell = (i: number) =>
    setCells((prev) =>
      prev.includes(i)
        ? prev.filter((c) => c !== i)
        : prev.length >= limit
          ? [...prev.slice(1), i]
          : [...prev, i],
    );

  const canSubmit =
    need === "none" ||
    (need === "target" && !!target) ||
    (need === "targetCell" && !!target && cells.length === 1) ||
    (need === "targetValue" && !!target && !!value) ||
    (need === "cells" && cells.length === 2) ||
    (need === "cell" && cells.length === 1);

  const describe = (r: ItemResult | null): string => {
    if (!r) return "아이템을 사용했습니다.";
    if (r.blocked) return "상대의 방어막에 막혔습니다.";
    if (r.kind === "reveal") {
      return `${nick(r.targetId)}님의 그 칸은 "${label(r.value)}"입니다. (${r.marked ? "이미 칠해진 칸" : "아직 안 칠해진 칸"})`;
    }
    if (r.kind === "scan") {
      const base = `${nick(r.targetId)}님은 빙고까지 가장 가까운 줄이 ${r.closest}칸 남았어요.`;
      return r.threat?.length
        ? `${base} 남은 항목: ${r.threat.map(label).join(", ")}`
        : base;
    }
    return "아이템을 사용했습니다.";
  };

  const submit = async () => {
    if (!item) return;
    setBusy(true);
    const res = (await request("item:use", {
      target,
      cell: cells[0],
      cells,
      value,
    })) as {
      ok: boolean;
      error?: string;
      result?: ItemResult | null;
    };
    setBusy(false);
    if (!res.ok) {
      setMsg({ ok: false, text: res.error ?? "사용에 실패했습니다." });
      return;
    }
    setMsg({ ok: true, text: describe(res.result ?? null) });
    reset();
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-gradient-to-b from-tint/60 to-white p-3 text-sm">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-ink">아이템</h3>
        <button
          type="button"
          onClick={() => setShowCatalog((v) => !v)}
          className="text-xs text-muted underline"
        >
          {showCatalog ? "종류 닫기" : "종류 보기"}
        </button>
      </div>

      {/* 내 아이템 슬롯 */}
      <div className="flex items-center gap-3">
        <ItemOrb item={item} size={64} active={usable} />
        <div className="min-w-0 flex-1">
          {item ? (
            <>
              <p className="font-medium">{ITEMS[item].name}</p>
              <p className="text-xs text-muted">{ITEMS[item].desc}</p>
              {!usable && room.phase === "playing" && (
                <p className="mt-0.5 text-xs text-muted">
                  내 차례에 사용할 수 있어요.
                </p>
              )}
            </>
          ) : (
            <p className="text-xs text-muted">
              {room.myGotItem
                ? "받은 아이템을 이미 사용했어요."
                : "첫 빙고를 달성하면 아이템을 하나 받아요."}
            </p>
          )}
        </div>
        {item && (
          <button
            type="button"
            disabled={!usable}
            onClick={() => setOpen((v) => !v)}
            className="shrink-0 rounded-full border border-brand-purple bg-white px-4 py-1.5 font-medium text-brand-purple disabled:opacity-40"
          >
            {open ? "닫기" : "사용"}
          </button>
        )}
      </div>

      {room.myShield && (
        <p className="text-xs text-brand-purple">
          방어막이 켜져 있어요. (아이템 1회 방어)
        </p>
      )}
      {room.sealedValue && (
        <p className="text-xs text-red-600">
          "{label(room.sealedValue)}"은(는) 다음 선택에서 고를 수 없어요. (봉인)
        </p>
      )}

      {/* 사용 입력 */}
      {open && item && (
        <div className="space-y-2 border-t border-line pt-2">
          {(need === "target" ||
            need === "targetCell" ||
            need === "targetValue") && (
            <div className="flex flex-wrap gap-1.5">
              {opponents.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setTarget(p.id);
                    setCells([]);
                  }}
                  className={`rounded-lg border px-2 py-1 ${
                    target === p.id
                      ? "border-brand-purple bg-tint"
                      : "border-[#d9d2f5] bg-white"
                  }`}
                >
                  {p.nickname} · {p.lines}줄
                </button>
              ))}
            </div>
          )}

          {need === "targetCell" && target && (
            <div>
              <p className="mb-1 text-xs text-muted">확인할 칸을 누르세요</p>
              {targetMarks ? (
                <div
                  className={
                    size >= 9 ? "slim-scroll overflow-x-auto pb-2" : ""
                  }
                >
                  <div
                    className={`grid gap-0.5 ${size >= 9 ? "w-max" : "max-w-[160px]"}`}
                    style={gridCols(size, size >= 9 ? 22 : undefined)}
                  >
                    {targetMarks.map((on, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={pos(i)}
                        onClick={() => toggleCell(i)}
                        className={`aspect-square rounded border ${
                          cells.includes(i)
                            ? "border-brand-pink bg-brand-pink/50"
                            : on
                              ? "border-brand-purple bg-brand-purple"
                              : "border-[#ddd5f8] bg-white"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted">
                  상대 보드를 불러올 수 없어요.
                </p>
              )}
              {cells.length === 1 && (
                <p className="mt-1 text-xs text-muted">선택: {pos(cells[0])}</p>
              )}
            </div>
          )}

          {need === "targetValue" && target && (
            <div className="space-y-1.5">
              {room.pool.length > SEARCH_FROM && (
                <>
                  <label htmlFor="seal-q" className="sr-only">
                    봉인할 항목 검색
                  </label>
                  <input
                    id="seal-q"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="항목 검색"
                    className="h-10 w-full rounded-lg border border-[#d9d2f5] bg-white px-3 outline-none focus:border-brand-purple"
                  />
                </>
              )}
              <select
                aria-label="봉인할 항목"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full rounded-lg border border-[#d9d2f5] bg-white p-2"
              >
                <option value="">봉인할 항목 선택 ({sealable.length}개)</option>
                {sealable.slice(0, SHOW_MAX).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              {sealable.length > SHOW_MAX && (
                <p className="text-xs text-muted">
                  처음 {SHOW_MAX}개만 보여요. 검색으로 좁혀 주세요.
                </p>
              )}
            </div>
          )}

          {(need === "cells" || need === "cell") && room.myBoard && (
            <div>
              <p className="mb-1 text-xs text-muted">
                {need === "cells"
                  ? "바꿀 칸 두 개를 누르세요 (안 칠해진 칸만)"
                  : "칠할 칸을 누르세요 (이미 2칸 이상 칠해진 줄의 칸만)"}
              </p>
              <BoardGrid size={size}>
                {room.myBoard.map((id, i) => {
                  const it = byId.get(id);
                  if (!it) return null;
                  const marked = myMarked.has(id);
                  return (
                    <ItemCell
                      key={`${id}-${i}`}
                      item={it}
                      mode={room.mode}
                      compact={compact}
                      state={
                        cells.includes(i)
                          ? "selected"
                          : marked
                            ? "marked"
                            : "idle"
                      }
                      disabled={marked}
                      onClick={() => toggleCell(i)}
                    />
                  );
                })}
              </BoardGrid>
              {cells.length > 0 && (
                <p className="mt-1 text-xs text-muted">
                  선택: {cells.map(pos).join(", ")}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={!canSubmit || busy}
            onClick={submit}
            className="btn-primary w-full disabled:opacity-40"
          >
            {ITEMS[item].name} 사용
          </button>
        </div>
      )}

      {msg && (
        <p className={`text-xs ${msg.ok ? "text-ink" : "text-red-600"}`}>
          {msg.text}
        </p>
      )}

      {/* 아이템 종류 안내 */}
      {showCatalog && (
        <div className="grid grid-cols-3 gap-2 border-t border-line pt-2">
          {ITEM_ORDER.map((id) => (
            <div
              key={id}
              className="flex flex-col items-center gap-1 text-center"
            >
              <ItemOrb item={id} size={40} />
              <p className="text-xs font-medium">{ITEMS[id].name}</p>
              <p className="text-[10px] leading-3 text-muted">
                {ITEMS[id].desc}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
