"use client";

import { useCallback, useEffect, useState } from "react";

const ROWS = 6;
const COLS = 6;
const CUCUMBER_COUNT = 6;

type Cell = {
  row: number;
  col: number;
  cucumber: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
};

function createEmptyBoard(): Cell[][] {
  return Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => ({
      row: r,
      col: c,
      cucumber: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    })),
  );
}

function getNeighbors(r: number, c: number): [number, number][] {
  const list: [number, number][] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
        list.push([nr, nc]);
      }
    }
  }
  return list;
}

function buildBoard(safeRow: number, safeCol: number): Cell[][] {
  const board = createEmptyBoard();
  const candidates: [number, number][] = [];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const isNearSafe =
        Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1;
      if (!isNearSafe) candidates.push([r, c]);
    }
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const chosen = candidates.slice(
    0,
    Math.min(CUCUMBER_COUNT, candidates.length),
  );
  for (const [r, c] of chosen) {
    board[r][c].cucumber = true;
  }

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c].cucumber) continue;
      board[r][c].adjacent = getNeighbors(r, c).filter(
        ([nr, nc]) => board[nr][nc].cucumber,
      ).length;
    }
  }

  return board;
}

function floodReveal(
  board: Cell[][],
  startR: number,
  startC: number,
): Cell[][] {
  const next = board.map((row) => row.map((cell) => ({ ...cell })));
  const queue: [number, number][] = [[startR, startC]];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const cell = next[r][c];
    if (cell.revealed || cell.flagged) continue;
    cell.revealed = true;

    if (cell.adjacent === 0 && !cell.cucumber) {
      for (const [nr, nc] of getNeighbors(r, c)) {
        if (
          !next[nr][nc].revealed &&
          !next[nr][nc].flagged &&
          !next[nr][nc].cucumber
        ) {
          queue.push([nr, nc]);
        }
      }
    }
  }

  return next;
}

export default function CatMine() {
  const [board, setBoard] = useState<Cell[][]>(() => createEmptyBoard());
  const [initialized, setInitialized] = useState(false);
  const [status, setStatus] = useState<"play" | "won" | "lost">("play");
  const [mode, setMode] = useState<"dig" | "flag">("dig");
  const [seconds, setSeconds] = useState(0);
  const [bestTime, setBestTime] = useState<number | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("cat_mine_best_sec");
    if (saved) {
      const n = Number(saved);
      if (n > 0) setBestTime(n);
    }
  }, []);

  useEffect(() => {
    if (!initialized || status !== "play") return;
    const t = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [initialized, status]);

  const resetGame = useCallback(() => {
    setBoard(createEmptyBoard());
    setInitialized(false);
    setStatus("play");
    setMode("dig");
    setSeconds(0);
  }, []);

  const checkWin = useCallback(
    (grid: Cell[][]) => {
      const allSafeRevealed = grid.every((row) =>
        row.every((cell) => cell.cucumber || cell.revealed),
      );
      if (allSafeRevealed) {
        setStatus("won");
        setBestTime((prev) => {
          const next = prev === null ? seconds : Math.min(prev, seconds);
          localStorage.setItem("cat_mine_best_sec", String(next));
          return next;
        });
      }
    },
    [seconds],
  );

  const toggleFlag = useCallback(
    (r: number, c: number) => {
      if (status !== "play") return;
      setBoard((prev) => {
        const target = prev[r][c];
        if (target.revealed) return prev;
        return prev.map((row, ri) =>
          row.map((cell, ci) =>
            ri === r && ci === c ? { ...cell, flagged: !cell.flagged } : cell,
          ),
        );
      });
    },
    [status],
  );

  const handleCellClick = useCallback(
    (r: number, c: number) => {
      if (status !== "play") return;

      if (mode === "flag") {
        toggleFlag(r, c);
        return;
      }

      let workingBoard = board;
      if (!initialized) {
        workingBoard = buildBoard(r, c);
        setInitialized(true);
      }

      const cell = workingBoard[r][c];
      if (cell.flagged || cell.revealed) return;

      if (cell.cucumber) {
        const revealedAll = workingBoard.map((row) =>
          row.map((item) =>
            item.cucumber ? { ...item, revealed: true } : item,
          ),
        );
        setBoard(revealedAll);
        setStatus("lost");
        return;
      }

      const nextBoard = floodReveal(workingBoard, r, c);
      setBoard(nextBoard);
      checkWin(nextBoard);
    },
    [status, mode, board, initialized, toggleFlag, checkWin],
  );

  const flagCount = board.flat().filter((c) => c.flagged).length;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>🥒 {Math.max(0, CUCUMBER_COUNT - flagCount)}</span>
        <span>⏱️ {seconds}s</span>
        <span>👑 {bestTime !== null ? `${bestTime}s` : "-"}</span>
      </div>

      {/* 모드 전환 버튼 */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMode("dig")}
          className={`rounded-xl py-2.5 text-xs sm:text-sm font-extrabold transition touch-manipulation ${
            mode === "dig"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-slate-200 text-slate-700"
          }`}
        >
          🐾 칸 열기 모드
        </button>
        <button
          type="button"
          onClick={() => setMode("flag")}
          className={`rounded-xl py-2.5 text-xs sm:text-sm font-extrabold transition touch-manipulation ${
            mode === "flag"
              ? "bg-pink-500 text-white shadow-xs"
              : "bg-slate-200 text-slate-700"
          }`}
        >
          🚩 오이 깃발 모드
        </button>
      </div>

      {/* 세로로 넉넉한 6x6 보드 스테이지 */}
      <div className="relative flex h-[58svh] min-h-[380px] max-h-[560px] w-full flex-col justify-center rounded-3xl border-2 border-slate-900/10 bg-gradient-to-b from-emerald-100 via-teal-50 to-amber-100 p-3 sm:h-96 shadow-md">
        <div className="grid h-full w-full grid-cols-6 grid-rows-6 gap-1.5">
          {board.map((row, r) =>
            row.map((cell, c) => {
              let content = "";
              let cellClass =
                "bg-white/90 hover:bg-white border-emerald-300 text-slate-800";

              if (cell.revealed) {
                if (cell.cucumber) {
                  content = "🥒";
                  cellClass = "bg-rose-200 border-rose-500 text-rose-900";
                } else {
                  cellClass =
                    "bg-emerald-50/90 border-emerald-200 text-indigo-700";
                  content = cell.adjacent > 0 ? String(cell.adjacent) : "🐟";
                }
              } else if (cell.flagged) {
                content = "🚩";
                cellClass = "bg-amber-200 border-amber-500 text-amber-950";
              }

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    toggleFlag(r, c);
                  }}
                  className={`flex items-center justify-center rounded-xl border-2 text-base sm:text-lg font-extrabold transition active:scale-95 touch-manipulation ${cellClass}`}
                >
                  {content}
                </button>
              );
            }),
          )}
        </div>

        {/* 승리 / 패배 오버레이 */}
        {status !== "play" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-900/65 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {status === "won"
                ? "🎉 오이 피하기 성공!"
                : "😱 으악! 오이를 밟았다냥!"}
            </div>
            <p className="text-xs text-slate-200">
              {status === "won"
                ? `${seconds}초 만에 모든 안전 칸을 열었어요!`
                : "다른 칸을 선택해 다시 도전해 보세요."}
            </p>
            <button
              type="button"
              onClick={resetGame}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              ↻ 다시 시작
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
