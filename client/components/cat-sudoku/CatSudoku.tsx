"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type SudokuMode = "4x4" | "6x6";
type CellStatus = "given" | "correct" | "wrong" | "empty";

type SudokuCell = {
  value: number; // 0 = 빈칸, 1~N = 숫자
  solution: number; // 1~N 정답
  status: CellStatus;
};

type ModeConfig = {
  size: 4 | 6;
  boxRows: number;
  boxCols: number;
  correctPts: number;
  wrongPenalty: number;
  hintPenalty: number;
  timeBonusCap: number;
  storageKey: string;
};

const MODE_CONFIGS: Record<SudokuMode, ModeConfig> = {
  "4x4": {
    size: 4,
    boxRows: 2,
    boxCols: 2,
    correctPts: 30,
    wrongPenalty: 10,
    hintPenalty: 15,
    timeBonusCap: 120,
    storageKey: "cat_sudoku_best_4x4",
  },
  "6x6": {
    size: 6,
    boxRows: 2,
    boxCols: 3,
    correctPts: 40,
    wrongPenalty: 15,
    hintPenalty: 20,
    timeBonusCap: 240,
    storageKey: "cat_sudoku_best_6x6",
  },
};

const NUM_ICONS: Record<number, string> = {
  1: "🐟",
  2: "🧶",
  3: "🔔",
  4: "⭐",
  5: "🧀",
  6: "🐾",
};

// 검증된 4x4 스도쿠 정답 템플릿
const SOLVED_4X4: number[][] = [
  [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1],
  [2, 3, 4, 1, 4, 1, 2, 3, 1, 2, 3, 4, 3, 4, 1, 2],
  [3, 4, 1, 2, 1, 2, 3, 4, 4, 3, 2, 1, 2, 1, 4, 3],
  [4, 1, 2, 3, 2, 3, 4, 1, 3, 4, 1, 2, 1, 2, 3, 4],
];

// 검증된 6x6 (2x3 박스) 스도쿠 정답 템플릿
const SOLVED_6X6: number[][] = [
  [
    1, 2, 3, 4, 5, 6, 4, 5, 6, 1, 2, 3, 2, 3, 1, 5, 6, 4, 5, 6, 4, 2, 3, 1, 3,
    1, 2, 6, 4, 5, 6, 4, 5, 3, 1, 2,
  ],
  [
    2, 3, 1, 5, 6, 4, 5, 6, 4, 2, 3, 1, 1, 2, 3, 6, 4, 5, 6, 4, 5, 3, 1, 2, 3,
    1, 2, 4, 5, 6, 4, 5, 6, 1, 2, 3,
  ],
];

function shuffleArray<T>(items: T[], randomize: boolean): T[] {
  const arr = [...items];
  if (!randomize) return arr;
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function create4x4Puzzle(randomize = false): SudokuCell[] {
  const size = 4;
  const base = randomize
    ? SOLVED_4X4[Math.floor(Math.random() * SOLVED_4X4.length)]
    : SOLVED_4X4[0];
  const digits = shuffleArray([1, 2, 3, 4], randomize);
  const mapDigit = (n: number) => digits[n - 1];

  const rowOrder = [0, 1, 2, 3];
  if (randomize && Math.random() > 0.5)
    [rowOrder[0], rowOrder[1]] = [rowOrder[1], rowOrder[0]];
  if (randomize && Math.random() > 0.5)
    [rowOrder[2], rowOrder[3]] = [rowOrder[3], rowOrder[2]];

  const colOrder = [0, 1, 2, 3];
  if (randomize && Math.random() > 0.5)
    [colOrder[0], colOrder[1]] = [colOrder[1], colOrder[0]];
  if (randomize && Math.random() > 0.5)
    [colOrder[2], colOrder[3]] = [colOrder[3], colOrder[2]];

  const solutionGrid: number[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      solutionGrid.push(mapDigit(base[rowOrder[r] * size + colOrder[c]]));
    }
  }

  const givenIndices = new Set<number>();
  const boxStarts = [0, 2, 8, 10];
  for (const start of boxStarts) {
    const boxCells = shuffleArray(
      [start, start + 1, start + 4, start + 5],
      randomize,
    );
    givenIndices.add(boxCells[0]);
    givenIndices.add(boxCells[1]);
  }

  return solutionGrid.map((sol, idx) => {
    const isGiven = givenIndices.has(idx);
    return {
      value: isGiven ? sol : 0,
      solution: sol,
      status: isGiven ? "given" : "empty",
    };
  });
}

function create6x6Puzzle(randomize = false): SudokuCell[] {
  const size = 6;
  const base = randomize
    ? SOLVED_6X6[Math.floor(Math.random() * SOLVED_6X6.length)]
    : SOLVED_6X6[0];
  const digits = shuffleArray([1, 2, 3, 4, 5, 6], randomize);
  const mapDigit = (n: number) => digits[n - 1];

  const rowOrder = [0, 1, 2, 3, 4, 5];
  for (let band = 0; band < 3; band++) {
    if (randomize && Math.random() > 0.5) {
      const a = band * 2;
      [rowOrder[a], rowOrder[a + 1]] = [rowOrder[a + 1], rowOrder[a]];
    }
  }

  const colOrder = [0, 1, 2, 3, 4, 5];
  for (let stack = 0; stack < 2; stack++) {
    const indices = shuffleArray([0, 1, 2], randomize);
    const baseCol = stack * 3;
    colOrder[baseCol] = baseCol + indices[0];
    colOrder[baseCol + 1] = baseCol + indices[1];
    colOrder[baseCol + 2] = baseCol + indices[2];
  }

  const solutionGrid: number[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      solutionGrid.push(mapDigit(base[rowOrder[r] * size + colOrder[c]]));
    }
  }

  const givenIndices = new Set<number>();
  const boxTopLefts = [0, 3, 12, 15, 24, 27];
  for (const topLeft of boxTopLefts) {
    const cellsInBox: number[] = [];
    for (let br = 0; br < 2; br++) {
      for (let bc = 0; bc < 3; bc++) {
        cellsInBox.push(topLeft + br * size + bc);
      }
    }
    const picked = shuffleArray(cellsInBox, randomize).slice(0, 3);
    picked.forEach((cellIdx) => givenIndices.add(cellIdx));
  }

  return solutionGrid.map((sol, idx) => {
    const isGiven = givenIndices.has(idx);
    return {
      value: isGiven ? sol : 0,
      solution: sol,
      status: isGiven ? "given" : "empty",
    };
  });
}

function createBoardForMode(mode: SudokuMode, randomize = true): SudokuCell[] {
  return mode === "4x4"
    ? create4x4Puzzle(randomize)
    : create6x6Puzzle(randomize);
}

export default function CatSudoku() {
  const [mode, setMode] = useState<SudokuMode>("4x4");
  const [phase, setPhase] = useState<"title" | "play" | "won">("title");
  const [board, setBoard] = useState<SudokuCell[]>(() =>
    create4x4Puzzle(false),
  );
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundOnRef = useRef(true);
  const initializedRef = useRef(false);

  const cfg = MODE_CONFIGS[mode];
  const size = cfg.size;

  const loadBestForMode = useCallback((targetMode: SudokuMode) => {
    const saved = localStorage.getItem(MODE_CONFIGS[targetMode].storageKey);
    setBestScore(saved ? Number(saved) || 0 : 0);
  }, []);

  useEffect(() => {
    loadBestForMode(mode);
    if (!initializedRef.current) {
      initializedRef.current = true;
      const fresh = createBoardForMode(mode, true);
      const firstEditable = fresh.findIndex((c) => c.status !== "given");
      setBoard(fresh);
      setSelectedIdx(firstEditable >= 0 ? firstEditable : 0);
    }
  }, [mode, loadBestForMode]);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.08,
      type: OscillatorType = "triangle",
      gainPeak = 0.14,
    ) => {
      if (!soundOnRef.current || typeof window === "undefined") return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          ctx.currentTime + duration,
        );

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // 오디오 재생 불가 환경 무시
      }
    },
    [],
  );

  const flashFeedback = useCallback((msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => {
      setFeedbackMsg((prev) => (prev === msg ? "" : prev));
    }, 800);
  }, []);

  const saveBest = useCallback((finalScore: number, targetMode: SudokuMode) => {
    const key = MODE_CONFIGS[targetMode].storageKey;
    setBestScore((prev) => {
      const next = Math.max(prev, finalScore);
      localStorage.setItem(key, String(next));
      return next;
    });
  }, []);

  const focusNextEditable = useCallback(
    (nextBoard: SudokuCell[], fromIdx: number) => {
      const nextEmpty = nextBoard.findIndex(
        (c, i) => i > fromIdx && c.status !== "given" && c.status !== "correct",
      );
      if (nextEmpty >= 0) {
        setSelectedIdx(nextEmpty);
        return;
      }
      const wrapEmpty = nextBoard.findIndex(
        (c) => c.status !== "given" && c.status !== "correct",
      );
      if (wrapEmpty >= 0) {
        setSelectedIdx(wrapEmpty);
      }
    },
    [],
  );

  const checkBoardComplete = useCallback(
    (nextBoard: SudokuCell[], currentScore: number) => {
      const allDone = nextBoard.every((c) => c.value === c.solution);
      if (!allDone) return false;

      const timeBonus = Math.max(0, cfg.timeBonusCap - seconds) * 2;
      const finalScore = currentScore + timeBonus;
      setScore(finalScore);
      saveBest(finalScore, mode);
      setPhase("won");
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        setTimeout(() => playTone(f, 0.14, "triangle", 0.16), idx * 85);
      });
      return true;
    },
    [cfg.timeBonusCap, seconds, mode, saveBest, playTone],
  );

  const startNewGame = useCallback(
    (targetMode: SudokuMode = mode) => {
      const fresh = createBoardForMode(targetMode, true);
      const firstEditable = fresh.findIndex((c) => c.status !== "given");
      setBoard(fresh);
      setSelectedIdx(firstEditable >= 0 ? firstEditable : 0);
      setScore(0);
      setMistakes(0);
      setHintsUsed(0);
      setSeconds(0);
      setFeedbackMsg("");
      setPhase("play");
      playTone(523.25, 0.09, "triangle", 0.13);
    },
    [mode, playTone],
  );

  const switchMode = useCallback(
    (nextMode: SudokuMode) => {
      if (nextMode === mode) return;
      setMode(nextMode);
      const fresh = createBoardForMode(nextMode, true);
      const firstEditable = fresh.findIndex((c) => c.status !== "given");
      setBoard(fresh);
      setSelectedIdx(firstEditable >= 0 ? firstEditable : 0);
      setScore(0);
      setMistakes(0);
      setHintsUsed(0);
      setSeconds(0);
      setFeedbackMsg("");
      if (phase === "play") {
        setPhase("play");
      } else {
        setPhase("title");
      }
      playTone(466.16, 0.07, "sine", 0.1);
    },
    [mode, phase, playTone],
  );

  useEffect(() => {
    if (phase !== "play") return;
    const timer = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const inputNumber = useCallback(
    (num: number) => {
      if (phase !== "play" || num < 1 || num > size) return;
      const target = board[selectedIdx];
      if (!target || target.status === "given" || target.status === "correct")
        return;

      if (num === target.solution) {
        const nextBoard = board.map((cell, idx) =>
          idx === selectedIdx
            ? { ...cell, value: num, status: "correct" as const }
            : cell,
        );
        const gained = cfg.correctPts;
        const nextScore = score + gained;

        setBoard(nextBoard);
        setScore(nextScore);
        flashFeedback(`✨ 찰떡 정답! +${gained}`);
        playTone(784, 0.09, "triangle", 0.15);

        const finished = checkBoardComplete(nextBoard, nextScore);
        if (!finished) {
          focusNextEditable(nextBoard, selectedIdx);
        }
      } else {
        const nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
        setScore((s) => Math.max(0, s - cfg.wrongPenalty));
        setBoard((prev) =>
          prev.map((cell, idx) =>
            idx === selectedIdx
              ? { ...cell, value: num, status: "wrong" as const }
              : cell,
          ),
        );
        flashFeedback("❌ 중복이거나 다른 자리예요!");
        playTone(210, 0.16, "sawtooth", 0.11);
      }
    },
    [
      phase,
      size,
      board,
      selectedIdx,
      cfg,
      score,
      mistakes,
      flashFeedback,
      playTone,
      checkBoardComplete,
      focusNextEditable,
    ],
  );

  const useHintForSelected = useCallback(() => {
    if (phase !== "play") return;
    let targetIdx = selectedIdx;
    let target = board[targetIdx];

    if (!target || target.status === "given" || target.status === "correct") {
      const fallbackIdx = board.findIndex(
        (c) => c.status !== "given" && c.status !== "correct",
      );
      if (fallbackIdx < 0) return;
      targetIdx = fallbackIdx;
      target = board[fallbackIdx];
      setSelectedIdx(fallbackIdx);
    }

    const nextBoard = board.map((cell, idx) =>
      idx === targetIdx
        ? { ...cell, value: cell.solution, status: "correct" as const }
        : cell,
    );
    const nextScore = Math.max(0, score - cfg.hintPenalty);

    setBoard(nextBoard);
    setScore(nextScore);
    setHintsUsed((h) => h + 1);
    flashFeedback(
      `💡 힌트! ${NUM_ICONS[target.solution]} ${target.solution} (-${cfg.hintPenalty}점)`,
    );
    playTone(698.46, 0.11, "triangle", 0.14);

    const finished = checkBoardComplete(nextBoard, nextScore);
    if (!finished) {
      focusNextEditable(nextBoard, targetIdx);
    }
  }, [
    phase,
    selectedIdx,
    board,
    score,
    cfg.hintPenalty,
    flashFeedback,
    playTone,
    checkBoardComplete,
    focusNextEditable,
  ]);

  const clearSelected = useCallback(() => {
    if (phase !== "play") return;
    const target = board[selectedIdx];
    if (!target || target.status === "given" || target.status === "correct")
      return;

    setBoard((prev) =>
      prev.map((cell, idx) =>
        idx === selectedIdx
          ? { ...cell, value: 0, status: "empty" as const }
          : cell,
      ),
    );
    playTone(320, 0.05, "sine", 0.08);
  }, [phase, board, selectedIdx, playTone]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();

      if (phase !== "play") {
        if (k === "enter" || k === " ") {
          e.preventDefault();
          startNewGame(mode);
        }
        return;
      }

      const r = Math.floor(selectedIdx / size);
      const c = selectedIdx % size;

      if (k === "arrowup" || k === "w") {
        e.preventDefault();
        setSelectedIdx(((r + size - 1) % size) * size + c);
      } else if (k === "arrowdown" || k === "s") {
        e.preventDefault();
        setSelectedIdx(((r + 1) % size) * size + c);
      } else if (k === "arrowleft" || k === "a") {
        e.preventDefault();
        setSelectedIdx(r * size + ((c + size - 1) % size));
      } else if (k === "arrowright" || k === "d") {
        e.preventDefault();
        setSelectedIdx(r * size + ((c + 1) % size));
      } else if (k === "h") {
        e.preventDefault();
        useHintForSelected();
      } else {
        const num = Number(k);
        if (num >= 1 && num <= size) {
          e.preventDefault();
          inputNumber(num);
        } else if (k === "backspace" || k === "delete" || k === "0") {
          e.preventDefault();
          clearSelected();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    phase,
    selectedIdx,
    size,
    mode,
    startNewGame,
    useHintForSelected,
    inputNumber,
    clearSelected,
  ]);

  const selRow = Math.floor(selectedIdx / size);
  const selCol = selectedIdx % size;
  const selBox =
    Math.floor(selRow / cfg.boxRows) * Math.ceil(size / cfg.boxCols) +
    Math.floor(selCol / cfg.boxCols);

  const numbers = Array.from({ length: size }, (_, i) => i + 1);
  const canHintSelected =
    phase === "play" &&
    board[selectedIdx] &&
    board[selectedIdx].status !== "given" &&
    board[selectedIdx].status !== "correct";

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-violet-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>🧩 {score}점</span>
        <span>❌ {mistakes}</span>
        <span>⏱️ {seconds}s</span>
        <span>👑 {bestScore}점</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
          title="효과음 켜기/끄기"
        >
          {soundOn ? "🔊 ON" : "🔇 OFF"}
        </button>
      </div>

      {/* 모드 선택 & 힌트 버튼 바 */}
      <div className="flex min-h-7 items-center justify-between gap-2 px-1 text-xs font-extrabold">
        <div className="flex items-center gap-1 rounded-xl bg-slate-200/80 p-0.5">
          {(["4x4", "6x6"] as SudokuMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition touch-manipulation ${
                mode === m
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "text-slate-700 hover:bg-white/60"
              }`}
            >
              {m === "4x4" ? "4×4 기본" : "6×6 확장"}
            </button>
          ))}
        </div>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            useHintForSelected();
          }}
          disabled={!canHintSelected}
          className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition touch-manipulation ${
            canHintSelected
              ? "bg-amber-300 text-amber-950 shadow-2xs hover:bg-amber-400 active:scale-95"
              : "bg-slate-200/70 text-slate-400 cursor-not-allowed"
          }`}
          title="선택한 빈 칸에 정답 채우기 (H)"
        >
          💡 힌트 {hintsUsed > 0 ? `(${hintsUsed})` : ""}
        </button>
      </div>

      {/* 피드백 / 규칙 안내 */}
      <div className="flex min-h-5 items-center justify-between px-1 text-xs font-extrabold">
        {feedbackMsg ? (
          <span className="text-pink-600">{feedbackMsg}</span>
        ) : (
          <span className="text-slate-500">
            {mode === "4x4"
              ? "행·열·2×2에 1~4 중복 없이 채워요!"
              : "행·열·2×3에 1~6 중복 없이 채워요!"}
          </span>
        )}
      </div>

      {/* 세로로 넉넉한 스도쿠 보드 스테이지 */}
      <div className="relative flex h-[58svh] min-h-[380px] max-h-[560px] w-full flex-col items-center justify-center rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-violet-100 via-indigo-50 to-amber-100 p-2.5 sm:p-3 shadow-md sm:h-96">
        <div
          className={`grid h-full w-full rounded-2xl bg-slate-800/15 p-1.5 ${
            mode === "4x4"
              ? "grid-cols-4 grid-rows-4 gap-1.5"
              : "grid-cols-6 grid-rows-6 gap-1"
          }`}
        >
          {board.map((cell, idx) => {
            const r = Math.floor(idx / size);
            const c = idx % size;
            const box =
              Math.floor(r / cfg.boxRows) * Math.ceil(size / cfg.boxCols) +
              Math.floor(c / cfg.boxCols);
            const isSelected = idx === selectedIdx;
            const isRelated = r === selRow || c === selCol || box === selBox;

            const boxGap =
              mode === "4x4"
                ? [r === 1 ? "mb-1" : "", c === 1 ? "mr-1" : ""].join(" ")
                : [
                    r === 1 || r === 3 ? "mb-1" : "",
                    c === 2 ? "mr-1" : "",
                  ].join(" ");

            let toneClass = "bg-white text-slate-800 border-slate-300";
            if (cell.status === "given") {
              toneClass =
                "bg-indigo-100/95 text-indigo-950 border-indigo-300 font-black";
            } else if (cell.status === "correct") {
              toneClass =
                "bg-emerald-100 text-emerald-950 border-emerald-500 font-black";
            } else if (cell.status === "wrong") {
              toneClass =
                "bg-rose-100 text-rose-700 border-rose-500 font-black";
            } else if (isRelated) {
              toneClass = "bg-violet-50/90 text-slate-800 border-violet-200";
            }

            return (
              <button
                key={idx}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setSelectedIdx(idx);
                  playTone(440, 0.04, "sine", 0.07);
                }}
                className={`flex flex-col items-center justify-center rounded-xl border-2 transition touch-manipulation ${toneClass} ${boxGap} ${
                  isSelected
                    ? "scale-[0.98] ring-3 ring-pink-500 border-pink-500 z-10"
                    : ""
                }`}
              >
                {cell.value > 0 ? (
                  <>
                    <span
                      className={
                        mode === "4x4"
                          ? "text-xl sm:text-2xl leading-none"
                          : "text-base sm:text-lg leading-none"
                      }
                    >
                      {NUM_ICONS[cell.value]}
                    </span>
                    <span className="mt-0.5 text-[10px] sm:text-[11px] font-black">
                      {cell.value}
                    </span>
                  </>
                ) : (
                  <span className="text-xs font-bold text-slate-300">·</span>
                )}
              </button>
            );
          })}
        </div>

        {/* 시작 / 클리어 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-900/65 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title"
                ? `냥 스도쿠 (${mode === "4x4" ? "4×4 기본" : "6×6 확장"})`
                : `🎉 ${mode} 스도쿠 완성!`}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? mode === "4x4"
                  ? "행·열·2×2 구역마다 1~4를 겹치지 않게 채워 보세요!"
                  : "행·열·2×3 구역마다 1~6을 겹치지 않게 채워 보세요!"
                : `최종 점수: ${score}점 · 시간: ${seconds}초 · 실수: ${mistakes}회 · 힌트: ${hintsUsed}회`}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => switchMode("4x4")}
                className={`rounded-xl px-3 py-2 text-xs font-extrabold touch-manipulation ${
                  mode === "4x4"
                    ? "bg-indigo-500 text-white"
                    : "bg-white/15 text-slate-200"
                }`}
              >
                4×4 기본
              </button>
              <button
                type="button"
                onClick={() => switchMode("6x6")}
                className={`rounded-xl px-3 py-2 text-xs font-extrabold touch-manipulation ${
                  mode === "6x6"
                    ? "bg-indigo-500 text-white"
                    : "bg-white/15 text-slate-200"
                }`}
              >
                6×6 확장
              </button>
            </div>
            <button
              type="button"
              onClick={() => startNewGame(mode)}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              {phase === "title" ? "▶ 게임 시작" : "↻ 새 퍼즐 시작"}
            </button>
          </div>
        )}
      </div>

      {/* 하단 숫자 입력 패드 (모드에 따라 1~4 또는 1~6 + 지우기) */}
      <div
        className={`grid gap-1.5 ${mode === "4x4" ? "grid-cols-5" : "grid-cols-7"}`}
      >
        {numbers.map((num) => (
          <button
            key={num}
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              inputNumber(num);
            }}
            className="flex flex-col items-center justify-center rounded-2xl bg-indigo-600 py-2.5 text-white shadow-xs active:scale-95 touch-manipulation"
          >
            <span
              className={
                mode === "4x4"
                  ? "text-base leading-none"
                  : "text-sm leading-none"
              }
            >
              {NUM_ICONS[num]}
            </span>
            <span className="mt-0.5 text-[11px] font-black">{num}</span>
          </button>
        ))}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            clearSelected();
          }}
          className="flex flex-col items-center justify-center rounded-2xl bg-slate-200 py-2.5 text-[11px] font-extrabold text-slate-800 active:scale-95 touch-manipulation"
        >
          <span>🧹</span>
          <span className="mt-0.5">지우기</span>
        </button>
      </div>
    </div>
  );
}
