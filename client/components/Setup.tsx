"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import ChampionSearch from "@/components/ChampionSearch";
import DragSlot, { type Slot } from "@/components/DragSlot";
import ItemCell from "@/components/ItemCell";
import ReportModal from "@/components/ReportModal";
import RiotNotice from "@/components/RiotNotice";
import { request } from "@/lib/socket";
import { PoolItem, RoomView, useGame } from "@/store/gameStore";

/** 서버가 size를 보내지 않으면(구버전) 기본 5×5 */
const DEFAULT_SIZE = 5;
/** 이 크기를 넘으면 칸을 고정 크기로 두고 가로 스크롤한다 */
const SCROLL_FROM = 11;
const BIG_CELL_PX = 40;

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 후보를 한 줄로 늘어놓는다. 앞 size² 개가 보드 칸, 나머지가 여분이다. */
function initialOrder(room: RoomView): string[] {
  const ids = room.pool.map((p) => p.id);
  if (room.myBoard) {
    const used = new Set(room.myBoard);
    return [...room.myBoard, ...ids.filter((id) => !used.has(id))];
  }
  return shuffle(ids);
}

/** 후보가 바뀌면(방장이 챔피언을 교체) 빠진 자리에 새 후보를 같은 위치로 끼워 넣는다. */
function reconcile(prev: string[], pool: string[]): string[] {
  const poolSet = new Set(pool);
  const present = new Set(prev.filter((id) => poolSet.has(id)));
  const missing = pool.filter((id) => !present.has(id));
  if (prev.length !== pool.length) return shuffle(pool);
  return prev.map((id) => (poolSet.has(id) ? id : (missing.shift() as string)));
}

export default function Setup() {
  const room = useGame((s) => s.room)!;
  const myId = useGame((s) => s.myId);
  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);

  // 보드 크기: 한 변의 칸 수와 전체 칸 수
  const size = room.size ?? DEFAULT_SIZE;
  const cells = size * size;
  const big = size >= SCROLL_FROM;
  const gridStyle = {
    gridTemplateColumns: `repeat(${size}, ${
      big ? `${BIG_CELL_PX}px` : "minmax(0, 1fr)"
    })`,
  };
  const gridClass = `grid ${big ? "w-max gap-1" : "gap-1.5"}`;

  const [order, setOrder] = useState<string[]>(() => initialOrder(room));
  const [selected, setSelected] = useState<number | null>(null);
  const [replacing, setReplacing] = useState(false);
  // 끌고 있는 항목(미리보기용)과 그 칸의 너비
  const [dragging, setDragging] = useState<{
    item: PoolItem;
    width: number;
  } | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  // 마우스는 6px 움직이면 시작, 터치는 길게 눌러야 시작(그 전에는 일반 스크롤)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
  );

  // 후보가 바뀌거나 보드 크기가 바뀌면 배치를 다시 맞춘다.
  const poolKey = `${size}:${room.pool.map((p) => p.id).join(",")}`;
  useEffect(() => {
    setOrder((prev) =>
      reconcile(
        prev,
        room.pool.map((p) => p.id),
      ),
    );
    setSelected(null);
    setReplacing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolKey]);

  const byId = useMemo(
    () => new Map(room.pool.map((p) => [p.id, p])),
    [room.pool],
  );
  const me = room.players.find((p) => p.id === myId);
  const ready = me?.ready ?? false;
  const isChampions = room.mode === "champions";
  const spare = Math.max(0, order.length - cells);

  // 방 정원과 시작 조건 (방장만 시작할 수 있다)
  const maxPlayers = room.maxPlayers ?? 5;
  const isHost = room.hostId === myId;
  const canStart =
    room.players.length >= 2 && room.players.every((p) => p.ready);

  const handleCell = (index: number) => {
    if (ready) return;
    if (selected === null) {
      setSelected(index);
      return;
    }
    if (selected === index) {
      setSelected(null);
      setReplacing(false);
      return;
    }
    // 이미 하나를 골라 둔 상태에서 다른 칸/여분을 누르면 서로 자리를 바꾼다.
    setOrder((prev) => {
      const next = [...prev];
      [next[selected], next[index]] = [next[index], next[selected]];
      return next;
    });
    setSelected(null);
    setReplacing(false);
  };

  const reshuffle = () => {
    setOrder(shuffle(order));
    setSelected(null);
    setReplacing(false);
  };

  const sendReady = async () => {
    setError(null);
    const res = await request("game:ready", { board: order.slice(0, cells) });
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

  const startGame = async () => {
    setError(null);
    const res = await request("game:start");
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

  // 어느 칸이든 지정해서 교체할 수 있게 index를 받는다 (클릭/드래그 공용)
  const replaceAt = async (index: number, inId: string) => {
    setError(null);
    const res = await request("room:replaceItem", {
      outId: order[index],
      inId,
    });
    if (!res.ok) {
      setError(res.error ?? "요청에 실패했습니다.");
      return;
    }
    setSelected(null);
    setReplacing(false);
  };

  const replaceSelected = async (champion: PoolItem) => {
    if (selected === null) return;
    await replaceAt(selected, champion.id);
  };

  // 놓았을 때의 처리
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    if (ready) return;
    const from = e.active.data.current as
      | { slot: Slot; item: PoolItem }
      | undefined;
    const to = e.over?.data.current as { slot: Slot } | undefined;
    if (!from || !to || to.slot.kind !== "cell") return;
    const target = to.slot.index;

    // 보드/여분 칸끼리: 서로 맞바꾸기
    if (from.slot.kind === "cell") {
      const source = from.slot.index;
      if (source === target) return;
      setOrder((prev) => {
        const next = [...prev];
        [next[source], next[target]] = [next[target], next[source]];
        return next;
      });
      setSelected(null);
      setReplacing(false);
      return;
    }

    // 검색 결과 → 칸: 그 칸의 챔피언을 교체 (방장만)
    if (room.canEditPool) void replaceAt(target, from.item.id);
  };

  const renderCell = (index: number) => {
    const item = byId.get(order[index]);
    if (!item) return null;
    return (
      <DragSlot
        key={item.id}
        id={`cell:${index}`}
        slot={{ kind: "cell", index }}
        item={item}
        disabled={ready}
      >
        <ItemCell
          item={item}
          mode={room.mode}
          compact={size >= 9}
          state={selected === index ? "selected" : "idle"}
          disabled={ready}
          onClick={() => handleCell(index)}
        />
      </DragSlot>
    );
  };

  const selectedItem =
    selected !== null ? byId.get(order[selected]) : undefined;

  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e) => {
        const item = e.active.data.current?.item as PoolItem | undefined;
        if (item)
          setDragging({
            item,
            width: e.active.rect.current.initial?.width ?? 64,
          });
      }}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragging(null)}
    >
      <div className="space-y-5">
        <div>
          <p className="text-sm text-gray-500">
            방 코드 · {isChampions ? "챔피언 모드" : "숫자 모드"} · {size}×
            {size}
          </p>
          <h2 className="text-3xl font-bold tracking-[0.3em]">{room.id}</h2>
        </div>

        <div className="space-y-1">
          <p className="text-xs text-gray-500">
            참가자 {room.players.length}/{maxPlayers}명
          </p>
          <ul className="space-y-1 text-sm">
            {room.players.map((p) => (
              <li key={p.id} className="flex items-center justify-between">
                <span>
                  {p.nickname}
                  {p.id === myId && " (나)"}
                  {p.id === room.hostId && " · 방장"}
                </span>
                <span className="flex items-center gap-1">
                  <span
                    className={p.ready ? "text-green-600" : "text-gray-400"}
                  >
                    {p.ready ? "준비 완료" : "준비 중"}
                  </span>
                  {p.id !== myId && (
                    <button
                      type="button"
                      aria-label={`${p.nickname} 신고`}
                      onClick={() =>
                        setReportTarget({ id: p.id, name: p.nickname })
                      }
                      className="px-1.5 text-gray-400 hover:text-gray-600"
                    >
                      ⋯
                    </button>
                  )}
                </span>
              </li>
            ))}
            {room.players.length < 2 && (
              <li className="text-gray-400">
                다른 플레이어가 들어오기를 기다리는 중...
              </li>
            )}
          </ul>
        </div>

        <section className="space-y-2">
          <h3 className="text-sm font-medium">
            내 보드 ({size}×{size}, {cells}칸)
          </h3>
          <div className={big ? "overflow-x-auto pb-2" : ""}>
            <div className={gridClass} style={gridStyle}>
              {Array.from({ length: cells }, (_, i) => renderCell(i))}
            </div>
          </div>
        </section>

        {spare > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-medium">
              여분 ({spare}개){" "}
              <span className="font-normal text-gray-400">
                · 보드와 바꿔 쓸 수 있어요
              </span>
            </h3>
            <div className={big ? "overflow-x-auto pb-2" : ""}>
              <div className={gridClass} style={gridStyle}>
                {Array.from({ length: spare }, (_, i) => renderCell(cells + i))}
              </div>
            </div>
          </section>
        )}

        <p className="text-xs text-gray-500">
          칸을 끌어다 다른 칸이나 여분에 놓으면 서로 자리가 바뀝니다(모바일은
          길게 누른 뒤 끌기). 칸을 차례로 눌러도 바꿀 수 있어요.
          {isChampions &&
            (room.canEditPool
              ? ' 방장은 칸을 누른 뒤 "챔피언 교체하기"로 후보를 바꿀 수 있고, 검색 결과를 칸으로 끌어다 놓아도 교체돼요. 상대가 입장하면 후보가 고정됩니다.'
              : ` 후보 챔피언 ${room.pool.length}명은 고정되어 있어요. 이 안에서 ${cells}명을 골라 배치하세요.`)}
        </p>

        {room.canEditPool && selectedItem && (
          <div className="space-y-2">
            <button
              type="button"
              className="w-full rounded-lg border border-brand-purple p-2 text-sm font-medium text-brand-purple hover:bg-tint"
              onClick={() => setReplacing((v) => !v)}
            >
              {replacing
                ? "교체 닫기"
                : `"${selectedItem.label}" 챔피언 교체하기`}
            </button>
            {replacing && (
              <ChampionSearch
                exclude={new Set(room.pool.map((p) => p.id))}
                onPick={replaceSelected}
              />
            )}
          </div>
        )}

        <div className="flex gap-2">
          <button
            className="flex-1 rounded-lg border border-gray-300 p-3 disabled:opacity-40"
            disabled={ready}
            onClick={reshuffle}
          >
            다시 섞기
          </button>
          <button
            className="btn-primary flex-1 p-3 disabled:opacity-40"
            disabled={ready}
            onClick={sendReady}
          >
            준비 완료
          </button>
        </div>

        {/* 방장은 시작 버튼, 나머지는 대기 안내 */}
        {isHost ? (
          <div className="space-y-1">
            <button
              type="button"
              className="btn-primary w-full disabled:opacity-40"
              disabled={!canStart}
              onClick={startGame}
            >
              게임 시작
            </button>
            {!canStart && (
              <p className="text-center text-xs text-gray-500">
                2명 이상이 모두 준비하면 시작할 수 있어요.
              </p>
            )}
          </div>
        ) : (
          ready && (
            <p className="text-center text-sm text-gray-500">
              방장이 게임을 시작하기를 기다리는 중...
            </p>
          )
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

      {/* 손가락/마우스를 따라다니는 미리보기 */}
      <DragOverlay>
        {dragging ? (
          <div style={{ width: dragging.width }}>
            <ItemCell item={dragging.item} mode={room.mode} state="selected" />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
