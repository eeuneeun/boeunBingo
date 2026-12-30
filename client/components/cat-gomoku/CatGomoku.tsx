"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Stone = 0 | 1 | 2; // 0: 빈칸, 1: 흑냥이, 2: 백냥이
type Mode = "ai" | "pvp";
type Phase = "play" | "over";

interface Coord {
  r: number;
  c: number;
}

const BOARD_SIZE = 15;
const STATS_KEY = "cat_gomoku_stats_v1";

/** 정원(circle) 바둑돌 기준으로 고양이 얼굴이 딱 맞게 들어가는 SVG */
function CatStoneIcon({
  stone,
  size,
  className = "",
}: {
  stone: 1 | 2;
  size?: number;
  className?: string;
}) {
  const isBlack = stone === 1;

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`block shrink-0 ${className}`}
      role="img"
      aria-label={isBlack ? "흑냥이 바둑돌" : "백냥이 바둑돌"}
    >
      {/* 입체 그림자 */}
      <circle cx="32" cy="34" r="28" fill="#000000" opacity="0.22" />

      {/* 완벽한 정원 바둑돌 베이스 */}
      <circle
        cx="32"
        cy="31"
        r="27"
        fill={isBlack ? "#1E293B" : "#FFFBEB"}
        stroke={isBlack ? "#0F172A" : "#B45309"}
        strokeWidth="2.5"
      />

      {/* 바둑돌 상단 은은한 광택 */}
      <ellipse
        cx="24"
        cy="17"
        rx="10"
        ry="4.5"
        fill="#FFFFFF"
        opacity={isBlack ? "0.14" : "0.65"}
        transform="rotate(-22 24 17)"
      />

      {/* 고양이 귀 */}
      <path
        d="M17 24 L20 12 L29 20 Z"
        fill={isBlack ? "#334155" : "#FDE68A"}
        stroke={isBlack ? "#0F172A" : "#92400E"}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M47 24 L44 12 L35 20 Z"
        fill={isBlack ? "#334155" : "#FDE68A"}
        stroke={isBlack ? "#0F172A" : "#92400E"}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* 속귀 */}
      <path d="M20 21 L21.5 15.5 L26 19.5 Z" fill="#FB7185" opacity="0.85" />
      <path d="M44 21 L42.5 15.5 L38 19.5 Z" fill="#FB7185" opacity="0.85" />

      {/* 고양이 눈 */}
      <circle cx="24" cy="33" r="3.4" fill={isBlack ? "#FDE047" : "#1E1B4B"} />
      <circle cx="40" cy="33" r="3.4" fill={isBlack ? "#FDE047" : "#1E1B4B"} />
      <circle
        cx="25"
        cy="32"
        r="1.1"
        fill="#FFFFFF"
        opacity={isBlack ? "0.7" : "0.9"}
      />
      <circle
        cx="41"
        cy="32"
        r="1.1"
        fill="#FFFFFF"
        opacity={isBlack ? "0.7" : "0.9"}
      />

      {/* 볼터치 */}
      <ellipse
        cx="17.5"
        cy="39"
        rx="3.8"
        ry="2.2"
        fill="#FB7185"
        opacity="0.55"
      />
      <ellipse
        cx="46.5"
        cy="39"
        rx="3.8"
        ry="2.2"
        fill="#FB7185"
        opacity="0.55"
      />

      {/* 코 & 입 */}
      <path d="M30 37.5 L34 37.5 L32 40 Z" fill="#FB7185" />
      <path
        d="M27.5 41.5 Q30 44.5 32 40.8 Q34 44.5 36.5 41.5"
        fill="none"
        stroke={isBlack ? "#F8FAFC" : "#78350F"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 노-이모지 SVG: 스피커 */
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

function createEmptyBoard(): Stone[][] {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => 0 as Stone),
  );
}

const DIRS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

/** 5줄(연속 5개 이상)을 먼저 완성한 쪽이 승리 */
function checkFiveInRowWin(
  board: Stone[][],
  r: number,
  c: number,
  stone: 1 | 2,
): Coord[] | null {
  for (const [dr, dc] of DIRS) {
    const line: Coord[] = [{ r, c }];

    for (let step = 1; step < BOARD_SIZE; step++) {
      const nr = r + dr * step;
      const nc = c + dc * step;
      if (
        nr < 0 ||
        nr >= BOARD_SIZE ||
        nc < 0 ||
        nc >= BOARD_SIZE ||
        board[nr][nc] !== stone
      )
        break;
      line.push({ r: nr, c: nc });
    }

    for (let step = 1; step < BOARD_SIZE; step++) {
      const nr = r - dr * step;
      const nc = c - dc * step;
      if (
        nr < 0 ||
        nr >= BOARD_SIZE ||
        nc < 0 ||
        nc >= BOARD_SIZE ||
        board[nr][nc] !== stone
      )
        break;
      line.unshift({ r: nr, c: nc });
    }

    if (line.length >= 5) return line;
  }
  return null;
}

function evaluatePoint(
  board: Stone[][],
  r: number,
  c: number,
  stone: 1 | 2,
): number {
  let score = 0;
  for (const [dr, dc] of DIRS) {
    let count = 1;
    let openEnds = 0;

    for (let s = 1; s < BOARD_SIZE; s++) {
      const nr = r + dr * s;
      const nc = c + dc * s;
      if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) break;
      if (board[nr][nc] === stone) count += 1;
      else {
        if (board[nr][nc] === 0) openEnds += 1;
        break;
      }
    }
    for (let s = 1; s < BOARD_SIZE; s++) {
      const nr = r - dr * s;
      const nc = c - dc * s;
      if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) break;
      if (board[nr][nc] === stone) count += 1;
      else {
        if (board[nr][nc] === 0) openEnds += 1;
        break;
      }
    }

    if (count >= 5) score += 100000;
    else if (count === 4 && openEnds === 2) score += 15000;
    else if (count === 4 && openEnds === 1) score += 4500;
    else if (count === 3 && openEnds === 2) score += 2000;
    else if (count === 3 && openEnds === 1) score += 450;
    else if (count === 2 && openEnds === 2) score += 120;
    else if (count === 2 && openEnds === 1) score += 30;
  }
  const centerDist = Math.abs(r - 7) + Math.abs(c - 7);
  score += Math.max(0, 14 - centerDist);
  return score;
}

function pickAiMove(board: Stone[][]): Coord | null {
  let bestCoord: Coord | null = null;
  let bestScore = -1;

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] !== 0) continue;
      const attack = evaluatePoint(board, r, c, 2);
      const defend = evaluatePoint(board, r, c, 1) * 0.96;
      const total = Math.max(attack, defend) + (attack + defend) * 0.1;
      if (total > bestScore) {
        bestScore = total;
        bestCoord = { r, c };
      }
    }
  }
  return bestCoord;
}

const STAR_POINTS = [
  [3, 3],
  [3, 11],
  [7, 7],
  [11, 3],
  [11, 11],
];

export default function CatGomoku() {
  const [board, setBoard] = useState<Stone[][]>(() => createEmptyBoard());
  const [history, setHistory] = useState<Coord[]>([]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [mode, setMode] = useState<Mode>("ai");
  const [phase, setPhase] = useState<Phase>("play");
  const [winner, setWinner] = useState<0 | 1 | 2>(0);
  const [winLine, setWinLine] = useState<Coord[]>([]);
  const [celebrating, setCelebrating] = useState(false);
  const [showOverModal, setShowOverModal] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [wins, setWins] = useState(0);
  const [losses, setLosses] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const aiTimerRef = useRef<number | null>(null);
  const fxTimerRef = useRef<number | null>(null);
  const modalTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STATS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { wins?: number; losses?: number };
        setWins(Number(parsed.wins) || 0);
        setLosses(Number(parsed.losses) || 0);
      }
    } catch {
      // ignore
    }
    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      if (modalTimerRef.current !== null)
        window.clearTimeout(modalTimerRef.current);
    };
  }, []);

  const ensureAudioContext = useCallback(() => {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  }, []);

  const playStoneSound = useCallback(
    (freq: number, duration = 0.06, type: OscillatorType = "triangle") => {
      if (!soundOn) return;
      try {
        const ctx = ensureAudioContext();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          ctx.currentTime + duration,
        );
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // ignore
      }
    },
    [ensureAudioContext, soundOn],
  );

  /** "야옹~" 글라이드 효과음 */
  const playMeowSound = useCallback(
    (isBlack: boolean) => {
      if (!soundOn) return;
      try {
        const ctx = ensureAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const base = isBlack ? 520 : 640;

        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.42, now + 0.16);
        osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + 0.56);

        filter.type = "bandpass";
        filter.frequency.setValueAtTime(base * 2.2, now);
        filter.frequency.exponentialRampToValueAtTime(base * 1.3, now + 0.56);
        filter.Q.setValueAtTime(2.4, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.16, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.64);
      } catch {
        // ignore
      }
    },
    [ensureAudioContext, soundOn],
  );

  const saveStats = useCallback((nextWins: number, nextLosses: number) => {
    setWins(nextWins);
    setLosses(nextLosses);
    try {
      window.localStorage.setItem(
        STATS_KEY,
        JSON.stringify({ wins: nextWins, losses: nextLosses }),
      );
    } catch {
      // ignore
    }
  }, []);

  const resetGame = useCallback((nextMode?: Mode) => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    if (fxTimerRef.current !== null) {
      window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = null;
    }
    if (modalTimerRef.current !== null) {
      window.clearTimeout(modalTimerRef.current);
      modalTimerRef.current = null;
    }
    if (nextMode) setMode(nextMode);
    setBoard(createEmptyBoard());
    setHistory([]);
    setTurn(1);
    setPhase("play");
    setWinner(0);
    setWinLine([]);
    setCelebrating(false);
    setShowOverModal(false);
  }, []);

  const placeStone = useCallback(
    (r: number, c: number, stone: 1 | 2) => {
      setBoard((prev) => {
        if (prev[r][c] !== 0) return prev;
        const next = prev.map((row) => [...row]);
        next[r][c] = stone;

        const line = checkFiveInRowWin(next, r, c, stone);
        if (line) {
          setWinLine(line);
          setWinner(stone);
          setPhase("over");
          setCelebrating(true);
          setShowOverModal(false);
          playMeowSound(stone === 1);

          if (fxTimerRef.current !== null)
            window.clearTimeout(fxTimerRef.current);
          fxTimerRef.current = window.setTimeout(() => {
            setCelebrating(false);
          }, 1150);

          if (modalTimerRef.current !== null)
            window.clearTimeout(modalTimerRef.current);
          modalTimerRef.current = window.setTimeout(() => {
            setShowOverModal(true);
          }, 1350);

          if (mode === "ai") {
            if (stone === 1) saveStats(wins + 1, losses);
            else saveStats(wins, losses + 1);
          }
        } else {
          playStoneSound(stone === 1 ? 420 : 340, 0.05, "sine");
          setTurn(stone === 1 ? 2 : 1);
        }
        return next;
      });
      setHistory((prev) => [...prev, { r, c }]);
    },
    [losses, mode, playMeowSound, playStoneSound, saveStats, wins],
  );

  useEffect(() => {
    if (phase !== "play" || mode !== "ai" || turn !== 2) return;
    aiTimerRef.current = window.setTimeout(() => {
      const move = pickAiMove(board);
      if (move) placeStone(move.r, move.c, 2);
      else {
        setPhase("over");
        setWinner(0);
        setShowOverModal(true);
      }
      aiTimerRef.current = null;
    }, 320);

    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [board, mode, phase, placeStone, turn]);

  const handleCellClick = (r: number, c: number) => {
    if (phase !== "play") return;
    if (mode === "ai" && turn !== 1) return;
    if (board[r][c] !== 0) return;
    placeStone(r, c, turn);
  };

  const handleUndo = () => {
    if (history.length === 0 || phase !== "play") return;
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }

    const stepsToUndo =
      mode === "ai" && history.length >= 2 && turn === 1 ? 2 : 1;
    const nextHist = history.slice(0, history.length - stepsToUndo);
    const rebuilt = createEmptyBoard();
    nextHist.forEach((coord, idx) => {
      rebuilt[coord.r][coord.c] = (idx % 2 === 0 ? 1 : 2) as Stone;
    });
    setBoard(rebuilt);
    setHistory(nextHist);
    setTurn(nextHist.length % 2 === 0 ? 1 : 2);
    playStoneSound(260, 0.05, "sine");
  };

  const lastMove = history[history.length - 1] ?? null;
  const firstWin = winLine[0];
  const lastWin = winLine[winLine.length - 1];

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-3 overflow-y-auto bg-[#1C140D] px-2.5 py-4 text-amber-50 select-none">
      <style>{`
        @keyframes gomokuBeamSweep {
          0% {
            stroke-dashoffset: 240;
            opacity: 0.25;
          }
          35% {
            opacity: 1;
          }
          100% {
            stroke-dashoffset: -240;
            opacity: 0;
          }
        }
        .gomoku-beam {
          stroke-dasharray: 90 150;
          animation: gomokuBeamSweep 1.15s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* 상단 HUD */}
      <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-[#2C1F14] px-3.5 py-2.5 text-xs sm:text-sm font-bold shadow-lg">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-950/70 px-2.5 py-1 ring-1 ring-amber-400/50">
            <CatStoneIcon stone={turn} size={22} />
            <span className="text-amber-200">
              {phase === "over"
                ? winner === 1
                  ? "흑냥이 승리"
                  : winner === 2
                    ? "백냥이 승리"
                    : "무승부"
                : turn === 1
                  ? "흑냥이 차례"
                  : mode === "ai"
                    ? "백냥이 AI…"
                    : "백냥이 차례"}
            </span>
          </div>
          {mode === "ai" && (
            <span className="hidden text-xs text-amber-300/80 sm:inline">
              {wins}승 {losses}패
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => resetGame(mode === "ai" ? "pvp" : "ai")}
            className="cursor-pointer rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-black text-amber-200 ring-1 ring-amber-400/40"
          >
            {mode === "ai" ? "AI전" : "2인전"}
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || phase !== "play"}
            className="cursor-pointer rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-200 disabled:opacity-40"
          >
            무르기
          </button>
          <button
            type="button"
            onClick={() => resetGame()}
            className="cursor-pointer rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-black text-slate-950 hover:bg-amber-300"
          >
            새 판
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            aria-label="효과음 전환"
            className="cursor-pointer rounded-lg bg-amber-500/20 p-1.5 text-amber-200"
          >
            <SoundIcon on={soundOn} className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 15x15 원목 바둑판 */}
      <div className="relative aspect-square w-full max-w-[540px] overflow-hidden rounded-3xl border-4 border-[#5C3A21] bg-[#E3B56E] p-2 shadow-2xl">
        {/* 격자선 SVG */}
        <svg
          viewBox={`0 0 ${BOARD_SIZE * 10} ${BOARD_SIZE * 10}`}
          className="pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)]"
          aria-hidden="true"
        >
          {Array.from({ length: BOARD_SIZE }).map((_, i) => {
            const pos = i * 10 + 5;
            return (
              <g key={i}>
                <line
                  x1="5"
                  y1={pos}
                  x2={BOARD_SIZE * 10 - 5}
                  y2={pos}
                  stroke="#4A2E1B"
                  strokeWidth="0.7"
                />
                <line
                  x1={pos}
                  y1="5"
                  x2={pos}
                  y2={BOARD_SIZE * 10 - 5}
                  stroke="#4A2E1B"
                  strokeWidth="0.7"
                />
              </g>
            );
          })}
          {STAR_POINTS.map(([sr, sc]) => (
            <circle
              key={`${sr}-${sc}`}
              cx={sc * 10 + 5}
              cy={sr * 10 + 5}
              r="1.4"
              fill="#4A2E1B"
            />
          ))}
        </svg>

        {/* 15x15 착수 버튼 그리드 */}
        <div
          className="relative z-10 grid h-full w-full"
          style={{
            gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${BOARD_SIZE}, minmax(0, 1fr))`,
          }}
        >
          {board.map((row, r) =>
            row.map((cell, c) => {
              const isLast = lastMove?.r === r && lastMove?.c === c;
              const isWin = winLine.some((p) => p.r === r && p.c === c);

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  aria-label={`${r + 1}행 ${c + 1}열`}
                  className="group relative flex aspect-square h-full w-full cursor-pointer items-center justify-center focus:outline-none"
                >
                  {cell !== 0 ? (
                    <div
                      className={`relative flex aspect-square w-[92%] items-center justify-center rounded-full transition-transform duration-500 ease-out ${
                        isWin && celebrating
                          ? "scale-125 ring-2 ring-amber-200 drop-shadow-[0_0_12px_rgba(253,224,71,0.95)]"
                          : isWin
                            ? "scale-100 ring-2 ring-emerald-400"
                            : isLast
                              ? "ring-2 ring-amber-300"
                              : ""
                      }`}
                    >
                      <CatStoneIcon stone={cell} className="h-full w-full" />
                    </div>
                  ) : (
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-900/0 transition group-hover:bg-amber-900/35" />
                  )}
                </button>
              );
            }),
          )}
        </div>

        {/* 5줄 완성 시 쭉~ 지나가는 반짝임 빛줄기 */}
        {firstWin && lastWin && (
          <svg
            viewBox={`0 0 ${BOARD_SIZE * 10} ${BOARD_SIZE * 10}`}
            className="pointer-events-none absolute inset-2 z-20 h-[calc(100%-16px)] w-[calc(100%-16px)]"
            aria-hidden="true"
          >
            <line
              x1={firstWin.c * 10 + 5}
              y1={firstWin.r * 10 + 5}
              x2={lastWin.c * 10 + 5}
              y2={lastWin.r * 10 + 5}
              stroke="#FEF08A"
              strokeWidth="4.2"
              strokeLinecap="round"
              className="gomoku-beam"
            />
            <line
              x1={firstWin.c * 10 + 5}
              y1={firstWin.r * 10 + 5}
              x2={lastWin.c * 10 + 5}
              y2={lastWin.r * 10 + 5}
              stroke="#34D399"
              strokeWidth="2"
              strokeLinecap="round"
              opacity={celebrating ? 0.9 : 0.45}
            />
          </svg>
        )}

        {/* 대국 종료 오버레이 */}
        {phase === "over" && showOverModal && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950/75 p-4 text-center backdrop-blur-[2px]">
            <CatStoneIcon stone={winner === 2 ? 2 : 1} size={64} />
            <div className="text-2xl font-black text-amber-200">
              {winner === 1
                ? "흑냥이 승리!"
                : winner === 2
                  ? "백냥이 승리!"
                  : "무승부!"}
            </div>
            <button
              type="button"
              onClick={() => resetGame()}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              한 판 더 두기
            </button>
          </div>
        )}
      </div>

      {/* 하단 안내 */}
      <div className="flex w-full max-w-[540px] items-center justify-between rounded-2xl border border-amber-500/20 bg-[#2C1F14] px-4 py-2 text-xs text-amber-200/90">
        <span className="flex items-center gap-1.5">
          <CatStoneIcon stone={1} size={22} /> 선공 (나)
        </span>
        <span>수순 {history.length}수</span>
        <span className="flex items-center gap-1.5">
          <CatStoneIcon stone={2} size={22} /> 후공 (
          {mode === "ai" ? "냥이 AI" : "친구"})
        </span>
      </div>
    </div>
  );
}
