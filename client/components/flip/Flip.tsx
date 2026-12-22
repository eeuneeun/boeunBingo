"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type Disc = 0 | 1 | 2; // 0: 빈칸, 1: 플레이어(#6D3DF5), 2: AI(#FF3D9A)
export type Player = 1 | 2;

export interface Coord {
  r: number;
  c: number;
}

export interface GameStats {
  p1Moves: number;
  p2Moves: number;
  p1Passes: number;
  p2Passes: number;
  p1Corners: number;
  p2Corners: number;
  p1MaxFlip: number;
  p2MaxFlip: number;
  p1MaxCombo: number;
  p2MaxCombo: number;
  lastMoveBy: Player | null;
  lastFlipCount: number;
  lateSwingBy: Player | null; // 막판(빈칸 6개 이하) 대반전 여부
}

export interface DefeatSummary {
  headline: string;
  reasons: string[];
  tip: string;
}

export interface FlipGameProps {
  size?: number; // 기본 6x6
  aiDelayMs?: number;
  onGameEnd?: (result: {
    winner: Player | "draw";
    p1Count: number;
    p2Count: number;
    maxCombo: number;
    summary: DefeatSummary;
  }) => void;
}

const DIRS: readonly Coord[] = [
  { r: -1, c: -1 },
  { r: -1, c: 0 },
  { r: -1, c: 1 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
  { r: 1, c: -1 },
  { r: 1, c: 0 },
  { r: 1, c: 1 },
];

function createInitialBoard(size: number): Disc[][] {
  const board: Disc[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 0 as Disc),
  );
  const mid = Math.floor(size / 2);
  board[mid - 1][mid - 1] = 1;
  board[mid][mid] = 1;
  board[mid - 1][mid] = 2;
  board[mid][mid - 1] = 2;
  return board;
}

function inBounds(r: number, c: number, size: number): boolean {
  return r >= 0 && r < size && c >= 0 && c < size;
}

export function getFlippableDiscs(
  board: Disc[][],
  r: number,
  c: number,
  player: Player,
): Coord[] {
  const size = board.length;
  if (!inBounds(r, c, size) || board[r][c] !== 0) return [];

  const opponent: Player = player === 1 ? 2 : 1;
  const result: Coord[] = [];

  for (const d of DIRS) {
    let nr = r + d.r;
    let nc = c + d.c;
    const line: Coord[] = [];

    while (inBounds(nr, nc, size) && board[nr][nc] === opponent) {
      line.push({ r: nr, c: nc });
      nr += d.r;
      nc += d.c;
    }

    if (line.length > 0 && inBounds(nr, nc, size) && board[nr][nc] === player) {
      result.push(...line);
    }
  }

  return result;
}

export function getValidMoves(board: Disc[][], player: Player): Coord[] {
  const size = board.length;
  const moves: Coord[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (getFlippableDiscs(board, r, c, player).length > 0) {
        moves.push({ r, c });
      }
    }
  }
  return moves;
}

function applyMove(
  board: Disc[][],
  r: number,
  c: number,
  player: Player,
): { nextBoard: Disc[][]; flipped: Coord[] } | null {
  const flipped = getFlippableDiscs(board, r, c, player);
  if (flipped.length === 0) return null;

  const nextBoard = board.map((row) => [...row]) as Disc[][];
  nextBoard[r][c] = player;
  for (const f of flipped) {
    nextBoard[f.r][f.c] = player;
  }
  return { nextBoard, flipped };
}

function countDiscs(board: Disc[][]): {
  p1: number;
  p2: number;
  empty: number;
} {
  let p1 = 0;
  let p2 = 0;
  let empty = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell === 1) p1++;
      else if (cell === 2) p2++;
      else empty++;
    }
  }
  return { p1, p2, empty };
}

function countCorners(board: Disc[][]): { p1: number; p2: number } {
  const last = board.length - 1;
  const corners: Coord[] = [
    { r: 0, c: 0 },
    { r: 0, c: last },
    { r: last, c: 0 },
    { r: last, c: last },
  ];
  let p1 = 0;
  let p2 = 0;
  for (const { r, c } of corners) {
    if (board[r][c] === 1) p1++;
    else if (board[r][c] === 2) p2++;
  }
  return { p1, p2 };
}

function pickAiMove(board: Disc[][], moves: Coord[]): Coord {
  const size = board.length;
  const isCorner = (r: number, c: number) =>
    (r === 0 || r === size - 1) && (c === 0 || c === size - 1);

  let best = moves[0];
  let bestScore = -Infinity;

  for (const m of moves) {
    const flippedCount = getFlippableDiscs(board, m.r, m.c, 2).length;
    const cornerBonus = isCorner(m.r, m.c) ? 100 : 0;
    const edgePenalty =
      m.r === 0 || m.r === size - 1 || m.c === 0 || m.c === size - 1 ? -2 : 0;
    const score =
      cornerBonus + flippedCount * 10 + edgePenalty + Math.random() * 1.5;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function buildDefeatSummary(
  winner: Player | "draw",
  p1: number,
  p2: number,
  stats: GameStats,
): DefeatSummary {
  const diff = Math.abs(p1 - p2);

  if (winner === "draw") {
    return {
      headline: "팽팽한 접전 끝에 무승부로 끝났습니다.",
      reasons: [`양측 모두 ${p1}칸을 확보해 점수 차가 없었습니다.`],
      tip: "마지막 코너나 연쇄 반전 한 칸만 더 챙기면 승부가 갈립니다.",
    };
  }

  if (winner === 1) {
    return {
      headline: `${diff}칸 차이로 깔끔하게 승리했습니다.`,
      reasons: [
        `코너 점유 ${stats.p1Corners} vs ${stats.p2Corners}, 최대 연쇄 콤보 ${stats.p1MaxCombo}회를 기록했습니다.`,
      ],
      tip: "이 리듬 그대로 다음 판에서도 외곽 라인을 먼저 선점해 보세요.",
    };
  }

  const reasons: string[] = [];
  if (stats.p2Corners > stats.p1Corners) {
    reasons.push(
      `코너 싸움에서 밀렸습니다 (YOU ${stats.p1Corners} : AI ${stats.p2Corners}). 뒤집히지 않는 모서리를 내준 것이 컸습니다.`,
    );
  }
  if (stats.p2MaxFlip >= stats.p1MaxFlip + 2) {
    reasons.push(
      `한 수 최대 반전 폭이 작았습니다 (YOU ${stats.p1MaxFlip}칸 vs AI ${stats.p2MaxFlip}칸).`,
    );
  }
  if (stats.p1Passes > stats.p2Passes) {
    reasons.push(
      `착수 패스가 ${stats.p1Passes}회 발생해 템포와 판 장악력을 잃었습니다.`,
    );
  }
  if (stats.lateSwingBy === 2) {
    reasons.push("종반에 AI의 큰 반전 한 방으로 판세가 뒤집혔습니다.");
  }
  if (reasons.length === 0) {
    reasons.push(
      `전반적인 영역 누적에서 ${diff}칸 차이로 뒤처졌습니다 (최대 콤보 YOU ${stats.p1MaxCombo} vs AI ${stats.p2MaxCombo}).`,
    );
  }

  return {
    headline: `${diff}칸 차이로 패배했습니다.`,
    reasons: reasons.slice(0, 3),
    tip: "초반에 돌을 너무 많이 뒤집기보다 코너 인접 칸을 피하고 연쇄 각을 노려보세요.",
  };
}

const INITIAL_STATS: GameStats = {
  p1Moves: 0,
  p2Moves: 0,
  p1Passes: 0,
  p2Passes: 0,
  p1Corners: 1,
  p2Corners: 1,
  p1MaxFlip: 0,
  p2MaxFlip: 0,
  p1MaxCombo: 0,
  p2MaxCombo: 0,
  lastMoveBy: null,
  lastFlipCount: 0,
  lateSwingBy: null,
};

export default function FlipGameLogic({
  size = 6,
  aiDelayMs = 520,
  onGameEnd,
}: FlipGameProps) {
  const [board, setBoard] = useState<Disc[][]>(() => createInitialBoard(size));
  const [turn, setTurn] = useState<Player>(1);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [lastFlippedKeySet, setLastFlippedKeySet] = useState<Set<string>>(
    () => new Set(),
  );
  const [statusText, setStatusText] = useState("당신의 차례입니다.");
  const [isGameOver, setIsGameOver] = useState(false);
  const [winner, setWinner] = useState<Player | "draw" | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [defeatEffectActive, setDefeatEffectActive] = useState(false);
  const [stats, setStats] = useState<GameStats>(INITIAL_STATS);
  const [summary, setSummary] = useState<DefeatSummary | null>(null);

  const statsRef = useRef<GameStats>(INITIAL_STATS);
  const p1ComboRef = useRef(0);
  const p2ComboRef = useRef(0);
  const endedNotifiedRef = useRef(false);

  const validMoves = useMemo(
    () => (isGameOver ? [] : getValidMoves(board, turn)),
    [board, turn, isGameOver],
  );

  const validMoveSet = useMemo(
    () => new Set(validMoves.map((m) => `${m.r},${m.c}`)),
    [validMoves],
  );

  const counts = useMemo(() => countDiscs(board), [board]);

  const finishGame = useCallback(
    (finalBoard: Disc[][], finalMaxCombo: number, finalStats: GameStats) => {
      const { p1, p2 } = countDiscs(finalBoard);
      const outcome: Player | "draw" = p1 === p2 ? "draw" : p1 > p2 ? 1 : 2;
      const builtSummary = buildDefeatSummary(outcome, p1, p2, finalStats);

      setIsGameOver(true);
      setWinner(outcome);
      setSummary(builtSummary);
      setStatusText(
        outcome === "draw"
          ? `무승부! (${p1} : ${p2})`
          : outcome === 1
            ? `승리! (${p1} : ${p2})`
            : `패배! (${p1} : ${p2})`,
      );

      if (outcome === 2) {
        setDefeatEffectActive(true);
        window.setTimeout(() => setShowResultModal(true), 460);
      } else {
        setShowResultModal(true);
      }

      if (!endedNotifiedRef.current) {
        endedNotifiedRef.current = true;
        onGameEnd?.({
          winner: outcome,
          p1Count: p1,
          p2Count: p2,
          maxCombo: finalMaxCombo,
          summary: builtSummary,
        });
      }
    },
    [onGameEnd],
  );

  const commitMove = useCallback(
    (r: number, c: number, actor: Player) => {
      const applied = applyMove(board, r, c, actor);
      if (!applied) return;

      const { nextBoard, flipped } = applied;
      const prevCounts = countDiscs(board);
      const corners = countCorners(nextBoard);

      const actorCombo =
        actor === 1
          ? flipped.length >= 2
            ? p1ComboRef.current + 1
            : 0
          : flipped.length >= 2
            ? p2ComboRef.current + 1
            : 0;

      if (actor === 1) p1ComboRef.current = actorCombo;
      else p2ComboRef.current = actorCombo;

      const nextCombo = actor === 1 ? actorCombo : combo;
      const nextMaxCombo = Math.max(
        maxCombo,
        actor === 1 ? actorCombo : maxCombo,
      );
      const gain = flipped.length * 100 * Math.max(1, actorCombo);

      const nextStats: GameStats = {
        ...statsRef.current,
        p1Moves: statsRef.current.p1Moves + (actor === 1 ? 1 : 0),
        p2Moves: statsRef.current.p2Moves + (actor === 2 ? 1 : 0),
        p1Corners: corners.p1,
        p2Corners: corners.p2,
        p1MaxFlip:
          actor === 1
            ? Math.max(statsRef.current.p1MaxFlip, flipped.length)
            : statsRef.current.p1MaxFlip,
        p2MaxFlip:
          actor === 2
            ? Math.max(statsRef.current.p2MaxFlip, flipped.length)
            : statsRef.current.p2MaxFlip,
        p1MaxCombo:
          actor === 1
            ? Math.max(statsRef.current.p1MaxCombo, actorCombo)
            : statsRef.current.p1MaxCombo,
        p2MaxCombo:
          actor === 2
            ? Math.max(statsRef.current.p2MaxCombo, actorCombo)
            : statsRef.current.p2MaxCombo,
        lastMoveBy: actor,
        lastFlipCount: flipped.length,
        lateSwingBy:
          prevCounts.empty <= 6 && flipped.length >= 3
            ? actor
            : statsRef.current.lateSwingBy,
      };

      statsRef.current = nextStats;
      setStats(nextStats);
      setBoard(nextBoard);
      if (actor === 1) setCombo(nextCombo);
      setMaxCombo(nextMaxCombo);
      setScore((prev) => prev + gain);
      setLastFlippedKeySet(new Set(flipped.map((f) => `${f.r},${f.c}`)));

      const nextPlayer: Player = actor === 1 ? 2 : 1;
      const nextMoves = getValidMoves(nextBoard, nextPlayer);
      const afterMoves = getValidMoves(nextBoard, actor);
      const { empty } = countDiscs(nextBoard);

      if (empty === 0 || (nextMoves.length === 0 && afterMoves.length === 0)) {
        finishGame(nextBoard, nextMaxCombo, nextStats);
        return;
      }

      if (nextMoves.length === 0) {
        const passStats: GameStats = {
          ...nextStats,
          p1Passes: nextStats.p1Passes + (nextPlayer === 1 ? 1 : 0),
          p2Passes: nextStats.p2Passes + (nextPlayer === 2 ? 1 : 0),
        };
        statsRef.current = passStats;
        setStats(passStats);
        setTurn(actor);
        setStatusText(
          nextPlayer === 2
            ? "AI가 둘 곳이 없어 패스했습니다. 한 번 더!"
            : "둘 곳이 없어 패스했습니다. AI가 한 번 더!",
        );
        return;
      }

      setTurn(nextPlayer);
      setStatusText(
        nextPlayer === 1
          ? `연쇄 ${flipped.length}칸 반전! 당신의 차례`
          : `연쇄 ${flipped.length}칸 반전! AI 생각 중...`,
      );
    },
    [board, combo, maxCombo, finishGame],
  );

  useEffect(() => {
    if (isGameOver || turn !== 2) return;
    const moves = getValidMoves(board, 2);
    if (moves.length === 0) return;

    const timer = window.setTimeout(() => {
      const chosen = pickAiMove(board, moves);
      commitMove(chosen.r, chosen.c, 2);
    }, aiDelayMs);

    return () => window.clearTimeout(timer);
  }, [board, turn, isGameOver, aiDelayMs, commitMove]);

  const handleRestart = useCallback(() => {
    endedNotifiedRef.current = false;
    p1ComboRef.current = 0;
    p2ComboRef.current = 0;
    statsRef.current = INITIAL_STATS;
    setStats(INITIAL_STATS);
    setBoard(createInitialBoard(size));
    setTurn(1);
    setCombo(0);
    setMaxCombo(0);
    setScore(0);
    setLastFlippedKeySet(new Set());
    setIsGameOver(false);
    setWinner(null);
    setSummary(null);
    setShowResultModal(false);
    setDefeatEffectActive(false);
    setStatusText("당신의 차례입니다.");
  }, [size]);

  return (
    <div className="relative mx-auto w-full max-w-md">
      <style>{`
        @keyframes flipDefeatShake {
          0%, 100% { transform: translate3d(0, 0, 0); }
          15% { transform: translate3d(-7px, 3px, 0); }
          30% { transform: translate3d(7px, -4px, 0); }
          45% { transform: translate3d(-5px, -2px, 0); }
          60% { transform: translate3d(5px, 3px, 0); }
          75% { transform: translate3d(-2px, 1px, 0); }
        }
        @keyframes flipPopIn {
          0% { opacity: 0; transform: translateY(14px) scale(0.95); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <div
        className={[
          "relative overflow-hidden rounded-2xl bg-slate-950 p-4 text-white shadow-xl transition duration-500",
          defeatEffectActive ? "grayscale-[0.55] ring-2 ring-[#FF3D9A]/80" : "",
        ].join(" ")}
        style={
          defeatEffectActive
            ? {
                animation:
                  "flipDefeatShake 460ms cubic-bezier(0.36, 0.07, 0.19, 0.97)",
              }
            : undefined
        }
      >
        {/* 패배 시 가장자리 붉은/핑크 비네트 이펙트 */}
        {defeatEffectActive && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,transparent_42%,rgba(255,61,154,0.28)_100%)]"
          />
        )}

        <div className="mb-3 flex items-center justify-between text-sm">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#9B7BFF]">
              YOU {counts.p1}
            </span>
            <span className="font-semibold text-[#FF7AB8]">AI {counts.p2}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span>COMBO x{Math.max(1, combo)}</span>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-amber-300">
              {score}
            </span>
          </div>
        </div>

        <div
          className="grid gap-1.5 rounded-xl bg-slate-900 p-2"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {board.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r},${c}`;
              const isValid =
                turn === 1 && !isGameOver && validMoveSet.has(key);
              const isFlipped = lastFlippedKeySet.has(key);

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!isValid}
                  onClick={() => commitMove(r, c, 1)}
                  className={[
                    "relative flex aspect-square items-center justify-center rounded-lg border transition",
                    isValid
                      ? "border-[#6D3DF5]/70 bg-slate-800 hover:scale-[1.03] hover:bg-slate-700"
                      : "border-slate-800 bg-slate-950/80",
                    isFlipped ? "ring-2 ring-[#FF3D9A]/70" : "",
                  ].join(" ")}
                  aria-label={`${r + 1}행 ${c + 1}열`}
                >
                  {cell === 1 && (
                    <span className="h-4/5 w-4/5 rounded-full bg-[#6D3DF5] shadow-[0_4px_12px_rgba(109,61,245,0.45)] transition-transform duration-200" />
                  )}
                  {cell === 2 && (
                    <span className="h-4/5 w-4/5 rounded-full bg-[#FF3D9A] shadow-[0_4px_12px_rgba(255,61,154,0.45)] transition-transform duration-200" />
                  )}
                  {cell === 0 && isValid && (
                    <span className="h-2.5 w-2.5 rounded-full bg-[#6D3DF5]/60" />
                  )}
                </button>
              );
            }),
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          <p className="text-slate-300">{statusText}</p>
          <div className="flex shrink-0 items-center gap-1.5">
            {isGameOver && !showResultModal && (
              <button
                type="button"
                onClick={() => setShowResultModal(true)}
                className="rounded-lg border border-slate-700 px-2.5 py-1.5 font-medium text-slate-200 hover:bg-slate-800"
              >
                결과 보기
              </button>
            )}
            <button
              type="button"
              onClick={handleRestart}
              className="rounded-lg bg-slate-800 px-3 py-1.5 font-medium text-white hover:bg-slate-700"
            >
              다시 시작
            </button>
          </div>
        </div>
      </div>

      {/* 결과 레이어 팝업 */}
      {showResultModal && summary && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="flip-result-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-700/90 bg-slate-950 p-5 text-white shadow-2xl"
            style={{ animation: "flipPopIn 220ms ease-out" }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span
                  className={[
                    "inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                    winner === 2
                      ? "bg-[#FF3D9A]/20 text-[#FF7AB8]"
                      : winner === 1
                        ? "bg-[#6D3DF5]/25 text-[#B49BFF]"
                        : "bg-slate-800 text-slate-200",
                  ].join(" ")}
                >
                  {winner === 2 ? "DEFEAT" : winner === 1 ? "VICTORY" : "DRAW"}
                </span>
                <h2 id="flip-result-title" className="mt-2 text-xl font-bold">
                  {winner === 2
                    ? "패배했습니다"
                    : winner === 1
                      ? "승리했습니다"
                      : "무승부입니다"}
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  {summary.headline}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                닫기
              </button>
            </div>

            {/* 정확한 스코어 보드 */}
            <div className="mt-4 grid grid-cols-3 items-center rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-center">
              <div>
                <div className="text-[11px] font-medium text-[#9B7BFF]">
                  YOU
                </div>
                <div className="mt-0.5 font-mono text-2xl font-extrabold text-white">
                  {counts.p1}
                </div>
              </div>
              <div className="text-xs font-semibold text-slate-400">
                {counts.p1} : {counts.p2}
              </div>
              <div>
                <div className="text-[11px] font-medium text-[#FF7AB8]">AI</div>
                <div className="mt-0.5 font-mono text-2xl font-extrabold text-white">
                  {counts.p2}
                </div>
              </div>
            </div>

            {/* 패배/결과 원인 요약 */}
            <div className="mt-4 rounded-xl border border-slate-800/90 bg-slate-900/60 p-3.5">
              <div className="text-xs font-semibold text-slate-200">
                승부 요약
              </div>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
                {summary.reasons.map((reason, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF3D9A]" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2.5 border-t border-slate-800 pt-2 text-[11px] text-amber-300/90">
                팁: {summary.tip}
              </p>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowResultModal(false)}
                className="flex-1 rounded-xl border border-slate-700 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-900"
              >
                보드 보기
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="flex-1 rounded-xl bg-[#6D3DF5] py-2.5 text-sm font-semibold text-white hover:bg-[#5b2ee0]"
              >
                다시 도전
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
