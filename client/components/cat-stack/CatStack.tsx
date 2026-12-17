"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Block = {
  id: number;
  x: number; // 왼쪽 끝 %
  width: number; // 폭 %
  colorClass: string;
  label: string;
};

const BLOCK_THEMES = [
  { colorClass: "bg-amber-300 border-amber-800 text-amber-950", label: "🧀" },
  { colorClass: "bg-pink-300 border-pink-800 text-pink-950", label: "🍓" },
  { colorClass: "bg-sky-300 border-sky-800 text-sky-950", label: "🐟" },
  {
    colorClass: "bg-violet-300 border-violet-800 text-violet-950",
    label: "🧶",
  },
];

const INITIAL_WIDTH = 44;

export default function CatStack() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [floor, setFloor] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [tower, setTower] = useState<Block[]>([]);
  const [mover, setMover] = useState<Block>({
    id: 1,
    x: 10,
    width: INITIAL_WIDTH,
    colorClass: BLOCK_THEMES[0].colorClass,
    label: BLOCK_THEMES[0].label,
  });
  const [feedback, setFeedback] = useState("");

  const dirRef = useRef<1 | -1>(1);
  const moverRef = useRef<Block>(mover);
  const towerRef = useRef<Block[]>([]);
  const comboRef = useRef(0);
  const nextIdRef = useRef(10);

  useEffect(() => {
    const saved = localStorage.getItem("cat_stack_best");
    if (saved) setBest(Number(saved) || 0);
  }, []);

  const showFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((prev) => (prev === msg ? "" : prev));
    }, 1000);
  }, []);

  const makeTheme = (idx: number) => BLOCK_THEMES[idx % BLOCK_THEMES.length];

  const startGame = useCallback(() => {
    const baseTheme = makeTheme(0);
    const baseBlock: Block = {
      id: 1,
      x: 50 - INITIAL_WIDTH / 2,
      width: INITIAL_WIDTH,
      colorClass: baseTheme.colorClass,
      label: baseTheme.label,
    };

    const nextTheme = makeTheme(1);
    const firstMover: Block = {
      id: 2,
      x: 8,
      width: INITIAL_WIDTH,
      colorClass: nextTheme.colorClass,
      label: nextTheme.label,
    };

    dirRef.current = 1;
    comboRef.current = 0;
    towerRef.current = [baseBlock];
    moverRef.current = firstMover;

    setFloor(0);
    setCombo(0);
    setTower([baseBlock]);
    setMover(firstMover);
    setFeedback("");
    setPhase("play");
  }, []);

  // 움직이는 블록 좌우 왕복
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(40, now - last) / 16.67;
      last = now;

      const speed = 1.15 + Math.min(1.6, towerRef.current.length * 0.05);
      const cur = moverRef.current;
      let nextX = cur.x + dirRef.current * speed * dt;

      if (nextX + cur.width >= 96) {
        nextX = 96 - cur.width;
        dirRef.current = -1;
      } else if (nextX <= 4) {
        nextX = 4;
        dirRef.current = 1;
      }

      const updated: Block = { ...cur, x: nextX };
      moverRef.current = updated;
      setMover(updated);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // 블록 내리기(착지 판정)
  const dropBlock = useCallback(() => {
    if (phase !== "play") return;

    const top = towerRef.current[towerRef.current.length - 1];
    const cur = moverRef.current;

    const overlapStart = Math.max(top.x, cur.x);
    const overlapEnd = Math.min(top.x + top.width, cur.x + cur.width);
    const overlapWidth = overlapEnd - overlapStart;

    if (overlapWidth <= 1.5) {
      setPhase("over");
      return;
    }

    const diff = Math.abs(top.x - cur.x);
    const isPerfect = diff <= 2.5;

    let finalX = overlapStart;
    let finalWidth = overlapWidth;
    let nextCombo = comboRef.current;

    if (isPerfect) {
      finalX = top.x;
      finalWidth = Math.min(INITIAL_WIDTH, top.width + 2);
      nextCombo += 1;
      showFeedback(`✨ PERFECT! ${nextCombo}콤보`);
    } else {
      nextCombo = 0;
      showFeedback("🐾 찰칵 착지!");
    }

    comboRef.current = nextCombo;
    setCombo(nextCombo);

    const placed: Block = {
      ...cur,
      x: finalX,
      width: finalWidth,
    };

    const nextTower = [...towerRef.current, placed];
    towerRef.current = nextTower;
    setTower(nextTower);

    const nextFloor = nextTower.length - 1;
    setFloor(nextFloor);

    const theme = makeTheme(nextTower.length);
    const id = nextIdRef.current++;
    const startFromLeft = nextTower.length % 2 === 1;
    const nextMover: Block = {
      id,
      x: startFromLeft ? 4 : 96 - finalWidth,
      width: finalWidth,
      colorClass: theme.colorClass,
      label: theme.label,
    };
    dirRef.current = startFromLeft ? 1 : -1;
    moverRef.current = nextMover;
    setMover(nextMover);
  }, [phase, showFeedback]);

  useEffect(() => {
    if (phase === "over" && floor > best) {
      setBest(floor);
      localStorage.setItem("cat_stack_best", String(floor));
    }
  }, [phase, floor, best]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (phase === "play") dropBlock();
        else startGame();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, dropBlock, startGame]);

  const visibleTower = tower.slice(-6);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-slate-800 shadow-xs">
        <span className="text-base text-indigo-600">🏗️ {floor}층</span>
        <span>
          {combo >= 2 ? `🔥 ${combo} COMBO` : "완벽 일치 시 폭 회복!"}
        </span>
        <span>👑 {best}층</span>
      </div>

      {/* 피드백 영역 */}
      <div className="flex min-h-6 items-center justify-center text-xs font-extrabold text-pink-600">
        {feedback}
      </div>

      {/* 탑 쌓기 스테이지 */}
      <div className="relative flex h-72 w-full flex-col justify-end overflow-hidden rounded-3xl border-2 border-slate-900/10 bg-gradient-to-b from-indigo-100 via-pink-50 to-amber-100 p-3 shadow-md">
        {/* 움직이는 상단 블록 + 고양이 */}
        {phase === "play" && (
          <div
            className="pointer-events-none absolute top-7 flex -translate-y-1/2 flex-col items-center"
            style={{ left: `${mover.x}%`, width: `${mover.width}%` }}
          >
            <span className="mb-0.5 text-lg leading-none">🐱</span>
            <div
              className={`flex h-6 w-full items-center justify-center rounded-xl border-2 text-xs font-extrabold shadow-xs ${mover.colorClass}`}
            >
              {mover.label}
            </div>
          </div>
        )}

        {/* 쌓인 블록들 */}
        <div className="relative flex h-44 w-full flex-col-reverse gap-1">
          {visibleTower.map((blk) => (
            <div key={blk.id} className="relative h-6 w-full">
              <div
                className={`flex h-6 items-center justify-center rounded-xl border-2 text-xs font-extrabold shadow-2xs ${blk.colorClass}`}
                style={{
                  marginLeft: `${blk.x}%`,
                  width: `${blk.width}%`,
                }}
              >
                {blk.label}
              </div>
            </div>
          ))}
        </div>

        {/* 시작 / 종료 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/55 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "냥 탑 쌓기 대작전!" : "탑이 흔들렸어요!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "스페이스바나 아래 버튼을 눌러 블록을 딱 맞춰 쌓아 올리세요!"
                : `최종 기록: ${floor}층 (최고 기록: ${best}층)`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-pink-500 px-6 py-2.5 text-sm font-extrabold text-white shadow-md hover:bg-pink-600"
            >
              {phase === "title" ? "▶ 게임 시작" : "↻ 다시 쌓기"}
            </button>
          </div>
        )}
      </div>

      {/* 조작 버튼 */}
      {phase === "play" ? (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            dropBlock();
          }}
          className="w-full rounded-2xl bg-indigo-600 py-4 text-base font-extrabold text-white shadow-md active:scale-98"
        >
          📦 블록 내리기! (SPACE / ENTER)
        </button>
      ) : (
        <button
          type="button"
          onClick={startGame}
          className="w-full rounded-2xl bg-slate-800 py-3.5 text-sm font-extrabold text-white shadow-sm"
        >
          {phase === "title" ? "▶ 바로 시작" : "↻ 한 판 더"}
        </button>
      )}
    </div>
  );
}
