"use client";

import { useCallback, useEffect, useState } from "react";

const TILE_ICONS: Record<number, string> = {
  1: "🐟",
  2: "🧶",
  3: "🧀",
  4: "🥛",
  5: "🍤",
  6: "🐾",
  7: "🔔",
  8: "⭐",
};

const GOAL = [1, 2, 3, 4, 5, 6, 7, 8, 0];

function isSolved(board: number[]): boolean {
  return GOAL.every((val, idx) => board[idx] === val);
}

function isSolvable(board: number[]): boolean {
  const tiles = board.filter((n) => n !== 0);
  let inversions = 0;
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      if (tiles[i] > tiles[j]) inversions++;
    }
  }
  return inversions % 2 === 0;
}

function createShuffledBoard(): number[] {
  const arr = [...GOAL];
  for (let attempt = 0; attempt < 50; attempt++) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (!isSolved(arr) && isSolvable(arr)) {
      return arr;
    }
  }
  return [1, 2, 3, 4, 5, 6, 7, 0, 8];
}

export default function CatSlide() {
  const [board, setBoard] = useState<number[]>(() => GOAL);
  const [moves, setMoves] = useState(0);
  const [bestMoves, setBestMoves] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [won, setWon] = useState(false);

  const resetPuzzle = useCallback(() => {
    setBoard(createShuffledBoard());
    setMoves(0);
    setSeconds(0);
    setWon(false);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("cat_slide_best_moves");
    if (saved) {
      const parsed = Number(saved);
      if (parsed > 0) setBestMoves(parsed);
    }
    resetPuzzle();
  }, [resetPuzzle]);

  useEffect(() => {
    if (won) return;
    const timer = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [won]);

  const tryMoveIndex = useCallback(
    (tileIdx: number) => {
      if (won) return;
      const blankIdx = board.indexOf(0);
      if (blankIdx === -1 || tileIdx === blankIdx) return;

      const tileRow = Math.floor(tileIdx / 3);
      const tileCol = tileIdx % 3;
      const blankRow = Math.floor(blankIdx / 3);
      const blankCol = blankIdx % 3;

      const manhattan =
        Math.abs(tileRow - blankRow) + Math.abs(tileCol - blankCol);
      if (manhattan !== 1) return;

      const next = [...board];
      [next[tileIdx], next[blankIdx]] = [next[blankIdx], next[tileIdx]];

      const nextMoves = moves + 1;
      setBoard(next);
      setMoves(nextMoves);

      if (isSolved(next)) {
        setWon(true);
        setBestMoves((prev) => {
          const updated = prev === null ? nextMoves : Math.min(prev, nextMoves);
          localStorage.setItem("cat_slide_best_moves", String(updated));
          return updated;
        });
      }
    },
    [board, moves, won],
  );

  // 방향키로 빈 칸 방향의 타일 이동
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (won && (k === "enter" || k === " ")) {
        e.preventDefault();
        resetPuzzle();
        return;
      }

      const blankIdx = board.indexOf(0);
      if (blankIdx === -1) return;
      const bRow = Math.floor(blankIdx / 3);
      const bCol = blankIdx % 3;

      let targetRow = -1;
      let targetCol = -1;

      if (k === "arrowup" || k === "w") {
        targetRow = bRow + 1;
        targetCol = bCol;
      } else if (k === "arrowdown" || k === "s") {
        targetRow = bRow - 1;
        targetCol = bCol;
      } else if (k === "arrowleft" || k === "a") {
        targetRow = bRow;
        targetCol = bCol + 1;
      } else if (k === "arrowright" || k === "d") {
        targetRow = bRow;
        targetCol = bCol - 1;
      }

      if (targetRow >= 0 && targetRow < 3 && targetCol >= 0 && targetCol < 3) {
        e.preventDefault();
        tryMoveIndex(targetRow * 3 + targetCol);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [board, won, tryMoveIndex, resetPuzzle]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-sky-50 px-4 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span className="text-indigo-600">🐾 {moves}회</span>
        <span>⏱️ {seconds}s</span>
        <span>👑 {bestMoves !== null ? `${bestMoves}회` : "-"}</span>
      </div>

      {/* 안내 문구 */}
      <div className="flex min-h-6 items-center justify-between px-1 text-xs font-bold text-slate-500">
        <span>1→8 순서대로 맞춰 보세요</span>
        <button
          type="button"
          onClick={resetPuzzle}
          className="rounded-lg bg-slate-200 px-2.5 py-1 text-xs font-extrabold text-slate-700 hover:bg-slate-300 touch-manipulation"
        >
          🔀 다시 섞기
        </button>
      </div>

      {/* 세로로 넉넉한 3x3 퍼즐 스테이지 */}
      <div className="relative flex h-[58svh] min-h-[380px] max-h-[560px] w-full flex-col justify-center rounded-3xl border-2 border-slate-900/10 bg-gradient-to-b from-sky-100 via-indigo-50 to-purple-100 p-3 sm:h-96 shadow-md">
        <div className="grid h-full w-full grid-cols-3 grid-rows-3 gap-2.5">
          {board.map((val, idx) => {
            if (val === 0) {
              return (
                <div
                  key={`blank-${idx}`}
                  className="flex items-center justify-center rounded-2xl border-2 border-dashed border-indigo-300/80 bg-white/30 text-xs font-bold text-indigo-400"
                >
                  빈칸
                </div>
              );
            }

            const inRightSpot = idx === val - 1;
            return (
              <button
                key={val}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  tryMoveIndex(idx);
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 font-extrabold shadow-xs transition active:scale-95 touch-manipulation ${
                  inRightSpot
                    ? "border-emerald-500 bg-emerald-50 text-emerald-950"
                    : "border-indigo-200 bg-white text-slate-800 hover:border-indigo-400"
                }`}
              >
                <span className="text-3xl sm:text-4xl">{TILE_ICONS[val]}</span>
                <span className="text-xs font-black text-indigo-600">
                  {val}
                </span>
              </button>
            );
          })}
        </div>

        {/* 클리어 오버레이 */}
        {won && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-900/65 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">🎉 퍼즐 완성!</div>
            <p className="text-xs text-slate-200">
              {moves}번 이동 · {seconds}초 소요!
            </p>
            <button
              type="button"
              onClick={resetPuzzle}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              ↻ 새 퍼즐 시작
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
