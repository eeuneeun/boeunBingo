"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type CellState = 0 | 1 | 2; // 0: 빈칸, 1: 칠함(고양이), 2: X표시
type ToolMode = "fill" | "cross";
type DragAction = "fill" | "cross" | "erase";

interface PuzzleDef {
  id: string;
  name: string;
  size: number;
  accent: string;
  solution: number[][]; // 1: 채움, 0: 비움
}

interface CheckResultPopup {
  isPerfect: boolean;
  matchedFilled: number;
  totalSolutionFilled: number;
  missingFilled: number;
  wrongFilled: number;
}

const PUZZLES: readonly PuzzleDef[] = [
  {
    id: "paw",
    name: "아기 냥이 젤리",
    size: 5,
    accent: "#FB7185",
    solution: [
      [0, 1, 0, 1, 0],
      [1, 0, 1, 0, 1],
      [0, 1, 1, 1, 0],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 0, 0],
    ],
  },
  {
    id: "fish",
    name: "황금 붕어",
    size: 5,
    accent: "#FBBF24",
    solution: [
      [0, 1, 1, 0, 0],
      [1, 1, 1, 1, 0],
      [1, 0, 1, 1, 1],
      [1, 1, 1, 1, 0],
      [0, 1, 1, 0, 0],
    ],
  },
  {
    id: "cat5",
    name: "치즈냥 얼굴",
    size: 5,
    accent: "#F59E0B",
    solution: [
      [1, 0, 0, 0, 1],
      [1, 1, 1, 1, 1],
      [1, 0, 1, 0, 1],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 1, 0],
    ],
  },
  {
    id: "heart",
    name: "집사 하트",
    size: 7,
    accent: "#F43F5E",
    solution: [
      [0, 1, 1, 0, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1],
      [0, 1, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 0, 0, 0],
    ],
  },
  {
    id: "cat7",
    name: "관악 턱시도냥",
    size: 7,
    accent: "#38BDF8",
    solution: [
      [1, 1, 0, 0, 0, 1, 1],
      [1, 1, 1, 1, 1, 1, 1],
      [1, 0, 1, 1, 1, 0, 1],
      [1, 1, 1, 0, 1, 1, 1],
      [0, 1, 1, 1, 1, 1, 0],
      [0, 1, 0, 1, 0, 1, 0],
      [0, 0, 1, 1, 1, 0, 0],
    ],
  },
  {
    id: "cat10-face",
    name: "대장 냥이",
    size: 10,
    accent: "#F59E0B",
    solution: [
      [0, 1, 1, 0, 0, 0, 0, 1, 1, 0],
      [0, 1, 1, 1, 0, 0, 1, 1, 1, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 1, 0, 1, 1, 1, 1, 0, 1, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 0, 0, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 1, 1, 0, 0, 1, 1, 0, 0],
      [0, 0, 1, 1, 0, 0, 1, 1, 0, 0],
    ],
  },
  {
    id: "cat10-crown",
    name: "왕관 냥이",
    size: 10,
    accent: "#FACC15",
    solution: [
      [0, 1, 0, 0, 1, 1, 0, 0, 1, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 1, 1, 0, 0, 0, 0, 1, 1, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 1, 0, 1, 1, 1, 1, 0, 1, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 1, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 1, 1, 1, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 0, 0, 1, 0, 0, 0],
    ],
  },
  {
    id: "cat10-churu",
    name: "황금 츄르",
    size: 10,
    accent: "#34D399",
    solution: [
      [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 1, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 1, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
    ],
  },
];

const CLEARED_KEY = "cat_nonogram_cleared_v1";

function getClues(line: number[]): number[] {
  const clues: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v === 1) run += 1;
    else if (run > 0) {
      clues.push(run);
      run = 0;
    }
  }
  if (run > 0) clues.push(run);
  return clues.length > 0 ? clues : [0];
}

function createEmptyGrid(size: number): CellState[][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 0 as CellState),
  );
}

/** 노-이모지 SVG: 칠해진 칸을 고양이 얼굴 픽셀 모양으로 표시 */
function CatCellGlyph({ color }: { color: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="h-[88%] w-[88%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]"
      aria-hidden="true"
    >
      {/* 뾰족한 고양이 귀 */}
      <rect x="2" y="2" width="3" height="2" fill={color} />
      <rect x="11" y="2" width="3" height="2" fill={color} />
      <rect x="3" y="4" width="2" height="1" fill="#FFE4E6" opacity="0.85" />
      <rect x="11" y="4" width="2" height="1" fill="#FFE4E6" opacity="0.85" />
      {/* 얼굴 베이스 */}
      <rect x="2" y="4" width="12" height="9" fill={color} />
      <rect x="3" y="13" width="10" height="1" fill={color} />
      {/* 눈 & 하이라이트 */}
      <rect x="4" y="7" width="2" height="2" fill="#0F172A" />
      <rect x="10" y="7" width="2" height="2" fill="#0F172A" />
      <rect x="4" y="7" width="1" height="1" fill="#FFFFFF" />
      <rect x="10" y="7" width="1" height="1" fill="#FFFFFF" />
      {/* 볼터치 & 코 */}
      <rect x="3" y="9" width="2" height="1" fill="#FB7185" opacity="0.8" />
      <rect x="11" y="9" width="2" height="1" fill="#FB7185" opacity="0.8" />
      <rect x="7" y="9" width="2" height="1" fill="#F43F5E" />
      <rect x="6" y="11" width="4" height="1" fill="#0F172A" opacity="0.55" />
    </svg>
  );
}

function SoundIcon({
  on,
  className = "h-4 w-4",
}: {
  on: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="currentColor" />
      {on ? (
        <path
          d="M16.5 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M16 9l5 6m0-6l-5 6"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export default function CatNonogram() {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const puzzle = PUZZLES[puzzleIdx];

  const [grid, setGrid] = useState<CellState[][]>(() =>
    createEmptyGrid(puzzle.size),
  );
  const [tool, setTool] = useState<ToolMode>("fill");
  const [hintsLeft, setHintsLeft] = useState(3);
  const [clearedIds, setClearedIds] = useState<string[]>([]);
  const [soundOn, setSoundOn] = useState(true);
  const [checkPopup, setCheckPopup] = useState<CheckResultPopup | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const dragRef = useRef<{
    active: boolean;
    action: DragAction;
    visited: Set<string>;
  }>({ active: false, action: "fill", visited: new Set() });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CLEARED_KEY);
      if (raw) setClearedIds(JSON.parse(raw) as string[]);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const endDrag = () => {
      dragRef.current.active = false;
      dragRef.current.visited.clear();
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    return () => {
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
    };
  }, []);

  const beep = useCallback(
    (freq: number, dur = 0.06, type: OscillatorType = "triangle") => {
      if (!soundOn || typeof window === "undefined") return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") void ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      } catch {
        // ignore
      }
    },
    [soundOn],
  );

  const rowClues = useMemo(
    () => puzzle.solution.map((row) => getClues(row)),
    [puzzle],
  );
  const colClues = useMemo(
    () =>
      Array.from({ length: puzzle.size }, (_, c) =>
        getClues(puzzle.solution.map((row) => row[c])),
      ),
    [puzzle],
  );

  const rowSolved = useMemo(
    () =>
      puzzle.solution.map((solRow, r) =>
        solRow.every((val, c) =>
          val === 1 ? grid[r][c] === 1 : grid[r][c] !== 1,
        ),
      ),
    [grid, puzzle],
  );
  const colSolved = useMemo(
    () =>
      Array.from({ length: puzzle.size }, (_, c) =>
        puzzle.solution.every((solRow, r) =>
          solRow[c] === 1 ? grid[r][c] === 1 : grid[r][c] !== 1,
        ),
      ),
    [grid, puzzle],
  );

  const loadPuzzle = (idx: number) => {
    dragRef.current.active = false;
    dragRef.current.visited.clear();
    setPuzzleIdx(idx);
    setGrid(createEmptyGrid(PUZZLES[idx].size));
    setHintsLeft(PUZZLES[idx].size >= 10 ? 5 : 3);
    setCheckPopup(null);
    beep(520, 0.05);
  };

  const applyDragAction = useCallback(
    (r: number, c: number, action: DragAction) => {
      const key = `${r}-${c}`;
      if (dragRef.current.visited.has(key)) return;
      dragRef.current.visited.add(key);

      setGrid((prev) => {
        const current = prev[r][c];
        const nextVal: CellState =
          action === "erase" ? 0 : action === "cross" ? 2 : 1;
        if (current === nextVal) return prev;

        const next = prev.map((row) => [...row]);
        next[r][c] = nextVal;
        beep(nextVal === 1 ? 620 : nextVal === 2 ? 340 : 280, 0.04, "sine");
        return next;
      });
    },
    [beep],
  );

  const handleCellPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    r: number,
    c: number,
  ) => {
    const isRightClick = e.pointerType === "mouse" && e.button === 2;
    const current = grid[r][c];

    let action: DragAction;
    if (isRightClick || tool === "cross") {
      action = current === 2 ? "erase" : "cross";
    } else {
      action = current === 1 ? "erase" : "fill";
    }

    dragRef.current = {
      active: true,
      action,
      visited: new Set(),
    };
    applyDragAction(r, c, action);
  };

  const handleCellPointerEnter = (r: number, c: number) => {
    if (!dragRef.current.active) return;
    applyDragAction(r, c, dragRef.current.action);
  };

  const useHint = () => {
    if (hintsLeft <= 0) return;
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        if (puzzle.solution[r][c] === 1 && grid[r][c] !== 1) {
          const next = grid.map((row) => [...row]);
          next[r][c] = 1;
          setGrid(next);
          setHintsLeft((h) => h - 1);
          beep(920, 0.08);
          return;
        }
      }
    }
  };

  const handleAnswerCheck = () => {
    let totalSolutionFilled = 0;
    let matchedFilled = 0;
    let missingFilled = 0;
    let wrongFilled = 0;

    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        const sol = puzzle.solution[r][c];
        const cur = grid[r][c];
        if (sol === 1) {
          totalSolutionFilled += 1;
          if (cur === 1) matchedFilled += 1;
          else missingFilled += 1;
        } else if (cur === 1) {
          wrongFilled += 1;
        }
      }
    }

    const isPerfect = missingFilled === 0 && wrongFilled === 0;
    setCheckPopup({
      isPerfect,
      matchedFilled,
      totalSolutionFilled,
      missingFilled,
      wrongFilled,
    });

    if (isPerfect) {
      beep(880, 0.2);
      setClearedIds((prev) => {
        const merged = Array.from(new Set([...prev, puzzle.id]));
        try {
          window.localStorage.setItem(CLEARED_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
        return merged;
      });
    } else {
      beep(290, 0.14, "sawtooth");
    }
  };

  const cellSizeClass =
    puzzle.size >= 10
      ? "h-7 w-7 sm:h-9 sm:w-9"
      : puzzle.size >= 7
        ? "h-8 w-8 sm:h-10 sm:w-10"
        : "h-10 w-10 sm:h-12 sm:w-12";

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-3 overflow-y-auto bg-[#0B1120] px-3 py-4 text-slate-100 select-none">
      {/* 상단 HUD */}
      <div className="flex w-full max-w-[660px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/30 bg-slate-900 px-3.5 py-2.5 text-xs font-bold sm:text-sm">
        <div className="flex items-center gap-3">
          <span className="text-amber-300">{puzzle.name}</span>
          <span className="text-emerald-300">
            도감 {clearedIds.length}/{PUZZLES.length}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleAnswerCheck}
            className="cursor-pointer rounded-lg bg-emerald-400 px-3 py-1 text-xs font-black text-slate-950 hover:bg-emerald-300"
          >
            정답 체크
          </button>
          <button
            type="button"
            disabled={hintsLeft <= 0}
            onClick={useHint}
            className="cursor-pointer rounded-lg bg-sky-500/20 px-2.5 py-1 text-xs font-black text-sky-200 ring-1 ring-sky-400/40 disabled:opacity-40"
          >
            힌트 {hintsLeft}
          </button>
          <button
            type="button"
            onClick={() => loadPuzzle(puzzleIdx)}
            className="cursor-pointer rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-200"
          >
            초기화
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            aria-label="효과음 전환"
            className="cursor-pointer rounded-lg bg-slate-800 p-1.5 text-sky-200"
          >
            <SoundIcon on={soundOn} className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 스테이지 선택 바 */}
      <div className="flex w-full max-w-[660px] flex-wrap justify-center gap-1.5">
        {PUZZLES.map((p, idx) => {
          const isDone = clearedIds.includes(p.id);
          const isActive = idx === puzzleIdx;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => loadPuzzle(idx)}
              className={`cursor-pointer rounded-xl border px-2.5 py-1 text-[11px] font-black transition ${
                isActive
                  ? "border-amber-300 bg-amber-400/20 text-amber-200"
                  : isDone
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-700 bg-slate-900 text-slate-400"
              }`}
            >
              {p.size}×{p.size} {p.name}
            </button>
          );
        })}
      </div>

      {/* 도구 전환 */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTool("fill")}
          className={`cursor-pointer rounded-xl px-4 py-1.5 text-xs font-black transition ${
            tool === "fill"
              ? "bg-amber-400 text-slate-950"
              : "bg-slate-800 text-slate-300"
          }`}
        >
          드래그 냥이 칠하기 (X 덮어쓰기 가능)
        </button>
        <button
          type="button"
          onClick={() => setTool("cross")}
          className={`cursor-pointer rounded-xl px-4 py-1.5 text-xs font-black transition ${
            tool === "cross"
              ? "bg-sky-400 text-slate-950"
              : "bg-slate-800 text-slate-300"
          }`}
        >
          드래그 X 표시 (우클릭)
        </button>
      </div>

      {/* 노노그램 보드 */}
      <div
        onContextMenu={(e) => e.preventDefault()}
        className="relative overflow-x-auto rounded-3xl border-2 border-slate-700 bg-slate-900 p-3 shadow-2xl"
      >
        <div
          className="grid gap-0.5"
          style={{
            gridTemplateColumns: `auto repeat(${puzzle.size}, minmax(0, 1fr))`,
          }}
        >
          <div className="h-12 w-12" />

          {colClues.map((clues, c) => (
            <div
              key={`col-${c}`}
              className={`flex flex-col items-center justify-end gap-0.5 pb-1 text-[10px] font-black sm:text-[11px] ${
                colSolved[c] ? "text-emerald-400 opacity-85" : "text-sky-200"
              } ${(c + 1) % 5 === 0 && c + 1 < puzzle.size ? "border-r-2 border-sky-400/50 pr-0.5" : ""}`}
            >
              {clues.map((n, i) => (
                <span key={i}>{n}</span>
              ))}
            </div>
          ))}

          {rowClues.map((clues, r) => (
            <React.Fragment key={`row-${r}`}>
              <div
                className={`flex items-center justify-end gap-1 pr-2 text-[10px] font-black sm:text-[11px] ${
                  rowSolved[r]
                    ? "text-emerald-400 opacity-85"
                    : "text-amber-200"
                } ${(r + 1) % 5 === 0 && r + 1 < puzzle.size ? "border-b-2 border-amber-400/50 pb-0.5" : ""}`}
              >
                {clues.map((n, i) => (
                  <span key={i}>{n}</span>
                ))}
              </div>

              {Array.from({ length: puzzle.size }).map((_, c) => {
                const cell = grid[r][c];
                const colDivider =
                  (c + 1) % 5 === 0 && c + 1 < puzzle.size ? "mr-1" : "";
                const rowDivider =
                  (r + 1) % 5 === 0 && r + 1 < puzzle.size ? "mb-1" : "";
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onPointerDown={(e) => handleCellPointerDown(e, r, c)}
                    onPointerEnter={() => handleCellPointerEnter(r, c)}
                    aria-label={`${r + 1}행 ${c + 1}열`}
                    className={`flex ${cellSizeClass} ${colDivider} ${rowDivider} cursor-pointer touch-none items-center justify-center rounded-md border transition ${
                      cell === 1
                        ? "border-amber-200/40 bg-slate-950/90 shadow-inner"
                        : "border-slate-700 bg-slate-950 hover:border-slate-500"
                    }`}
                  >
                    {cell === 1 && <CatCellGlyph color={puzzle.accent} />}
                    {cell === 2 && (
                      <svg
                        viewBox="0 0 24 24"
                        className="h-4 w-4 text-slate-400"
                        fill="none"
                      >
                        <path
                          d="M6 6l12 12M18 6L6 18"
                          stroke="currentColor"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 정답 체크 결과 팝업 */}
      {checkPopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="정답 체크 결과"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
        >
          <div className="flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-slate-700 bg-slate-900 p-5 text-center shadow-2xl">
            <div
              className={`text-xl font-black ${
                checkPopup.isPerfect ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              {checkPopup.isPerfect
                ? "정답 일치! 도안 완성"
                : "아직 정답과 달라요"}
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-950/80 p-3 text-xs">
              <div>
                <div className="text-slate-400">정답 칸</div>
                <div className="mt-0.5 text-sm font-black text-white">
                  {checkPopup.matchedFilled}/{checkPopup.totalSolutionFilled}
                </div>
              </div>
              <div>
                <div className="text-slate-400">덜 칠함</div>
                <div className="mt-0.5 text-sm font-black text-sky-300">
                  {checkPopup.missingFilled}
                </div>
              </div>
              <div>
                <div className="text-slate-400">잘못 칠함</div>
                <div className="mt-0.5 text-sm font-black text-rose-300">
                  {checkPopup.wrongFilled}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setCheckPopup(null)}
                className="cursor-pointer rounded-2xl bg-slate-800 px-4 py-2.5 text-xs font-black text-slate-200 hover:bg-slate-700"
              >
                계속 수정하기
              </button>
              {checkPopup.isPerfect && (
                <button
                  type="button"
                  onClick={() => loadPuzzle((puzzleIdx + 1) % PUZZLES.length)}
                  className="cursor-pointer rounded-2xl bg-emerald-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-300"
                >
                  다음 도안
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
