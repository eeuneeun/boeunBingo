"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Phase = "title" | "play" | "over";
type Dir = 0 | 1 | 2 | 3; // 0: 상, 1: 우, 2: 하, 3: 좌

interface StationCell {
  r: number;
  c: number;
  kind: "start" | "goal" | "stop" | "track" | "hazard" | "wall";
  dir: Dir;
  rotatable: boolean;
  stopId?: number;
}

interface StageConfig {
  rotations: number;
  start: { r: number; c: number; dir: Dir };
  goal: { r: number; c: number };
  stops: { r: number; c: number; id: number }[];
  hazards: { r: number; c: number }[];
  walls: { r: number; c: number }[];
  tracks: { r: number; c: number; dir: Dir; rotatable: boolean }[];
}

const SIZE = 4;
const BEST_STORAGE_KEY = "cat_spool_station_best_v2";
const GUIDE_STORAGE_KEY = "cat_spool_station_hide_guide_v2";

const STAGES: StageConfig[] = [
  {
    rotations: 5,
    start: { r: 0, c: 0, dir: 1 },
    goal: { r: 3, c: 3 },
    stops: [
      { r: 0, c: 2, id: 1 },
      { r: 2, c: 2, id: 2 },
      { r: 3, c: 1, id: 3 },
    ],
    hazards: [{ r: 1, c: 1 }],
    walls: [{ r: 2, c: 0 }],
    tracks: [
      { r: 0, c: 1, dir: 1, rotatable: true },
      { r: 0, c: 3, dir: 0, rotatable: true },
      { r: 1, c: 3, dir: 2, rotatable: true },
      { r: 2, c: 3, dir: 3, rotatable: true },
      { r: 2, c: 1, dir: 0, rotatable: true },
      { r: 3, c: 0, dir: 1, rotatable: true },
      { r: 3, c: 2, dir: 1, rotatable: true },
    ],
  },
  {
    rotations: 6,
    start: { r: 3, c: 0, dir: 0 },
    goal: { r: 0, c: 3 },
    stops: [
      { r: 1, c: 0, id: 1 },
      { r: 1, c: 2, id: 2 },
      { r: 3, c: 3, id: 3 },
    ],
    hazards: [
      { r: 2, c: 1 },
      { r: 0, c: 1 },
    ],
    walls: [{ r: 2, c: 3 }],
    tracks: [
      { r: 2, c: 0, dir: 0, rotatable: true },
      { r: 0, c: 0, dir: 1, rotatable: true },
      { r: 0, c: 2, dir: 1, rotatable: true },
      { r: 1, c: 1, dir: 1, rotatable: true },
      { r: 1, c: 3, dir: 2, rotatable: true },
      { r: 2, c: 2, dir: 2, rotatable: true },
      { r: 3, c: 1, dir: 1, rotatable: true },
      { r: 3, c: 2, dir: 1, rotatable: true },
    ],
  },
];

function buildGrid(stageIndex: number): StationCell[][] {
  const cfg = STAGES[stageIndex % STAGES.length];
  const grid: StationCell[][] = Array.from({ length: SIZE }, (_, r) =>
    Array.from({ length: SIZE }, (_, c) => ({
      r,
      c,
      kind: "track",
      dir: 1 as Dir,
      rotatable: false,
    })),
  );

  for (const w of cfg.walls) {
    grid[w.r][w.c] = { r: w.r, c: w.c, kind: "wall", dir: 0, rotatable: false };
  }
  for (const h of cfg.hazards) {
    grid[h.r][h.c] = {
      r: h.r,
      c: h.c,
      kind: "hazard",
      dir: 0,
      rotatable: false,
    };
  }
  for (const t of cfg.tracks) {
    grid[t.r][t.c] = {
      r: t.r,
      c: t.c,
      kind: "track",
      dir: t.dir,
      rotatable: t.rotatable,
    };
  }
  for (const s of cfg.stops) {
    grid[s.r][s.c] = {
      r: s.r,
      c: s.c,
      kind: "stop",
      dir: 1,
      rotatable: true,
      stopId: s.id,
    };
  }
  grid[cfg.start.r][cfg.start.c] = {
    r: cfg.start.r,
    c: cfg.start.c,
    kind: "start",
    dir: cfg.start.dir,
    rotatable: false,
  };
  grid[cfg.goal.r][cfg.goal.c] = {
    r: cfg.goal.r,
    c: cfg.goal.c,
    kind: "goal",
    dir: 1,
    rotatable: false,
  };

  return grid;
}

function nextCoord(r: number, c: number, dir: Dir) {
  if (dir === 0) return { r: r - 1, c };
  if (dir === 1) return { r, c: c + 1 };
  if (dir === 2) return { r: r + 1, c };
  return { r, c: c - 1 };
}

function computePreview(
  grid: StationCell[][],
  cfg: StageConfig,
  maxSteps: number,
) {
  const pts: { r: number; c: number }[] = [{ r: cfg.start.r, c: cfg.start.c }];
  let curR = cfg.start.r;
  let curC = cfg.start.c;
  let curDir = cfg.start.dir;

  for (let i = 0; i < maxSteps; i++) {
    const nxt = nextCoord(curR, curC, curDir);
    if (nxt.r < 0 || nxt.r >= SIZE || nxt.c < 0 || nxt.c >= SIZE) break;
    const cell = grid[nxt.r][nxt.c];
    pts.push({ r: nxt.r, c: nxt.c });
    if (cell.kind === "wall" || cell.kind === "hazard" || cell.kind === "goal")
      break;
    curR = nxt.r;
    curC = nxt.c;
    curDir = cell.dir;
  }
  return pts;
}

function CatTrainSvg({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect
        x="7"
        y="14"
        width="34"
        height="24"
        rx="8"
        fill="#6D3DF5"
        stroke="#FDE047"
        strokeWidth="2.4"
      />
      <path
        d="M13 15 L16 6 L23 14 Z"
        fill="#FF3D9A"
        stroke="#EFE9FF"
        strokeWidth="1.8"
      />
      <path
        d="M35 15 L32 6 L25 14 Z"
        fill="#FF3D9A"
        stroke="#EFE9FF"
        strokeWidth="1.8"
      />
      <circle cx="19" cy="25" r="2.6" fill="#FFFFFF" />
      <circle cx="29" cy="25" r="2.6" fill="#FFFFFF" />
      <circle cx="15" cy="40" r="3.5" fill="#22D3EE" />
      <circle cx="33" cy="40" r="3.5" fill="#22D3EE" />
    </svg>
  );
}

function RailArrowSvg({
  dir,
  isStop,
  visited,
}: {
  dir: Dir;
  isStop: boolean;
  visited: boolean;
}) {
  const deg = dir * 90;
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-7 w-7 transition-transform duration-150"
      style={{ transform: `rotate(${deg}deg)` }}
      aria-hidden="true"
    >
      <circle
        cx="24"
        cy="24"
        r="17"
        fill={visited ? "#065F46" : isStop ? "#312E81" : "#18182F"}
        stroke={visited ? "#34D399" : isStop ? "#FDE047" : "#A78BFA"}
        strokeWidth="2.4"
      />
      <path
        d="M24 10 L34 24 L27.5 24 L27.5 36 L20.5 36 L20.5 24 L14 24 Z"
        fill={visited ? "#A7F3D0" : isStop ? "#FEF08A" : "#E9D5FF"}
      />
    </svg>
  );
}

function HazardSpikeSvg() {
  return (
    <svg viewBox="0 0 48 48" className="h-6 w-6" aria-hidden="true">
      <polygon
        points="24,4 29,18 44,19 32,29 36,44 24,35 12,44 16,29 4,19 19,18"
        fill="#E11D48"
        stroke="#FDA4AF"
        strokeWidth="2"
      />
    </svg>
  );
}

export default function CatSpoolStationGame() {
  const [phase, setPhase] = useState<Phase>("title");
  const [stageIdx, setStageIdx] = useState(0);
  const [grid, setGrid] = useState<StationCell[][]>(() => buildGrid(0));
  const [rotLeft, setRotLeft] = useState(STAGES[0].rotations);
  const [visitedStops, setVisitedStops] = useState<number[]>([]);
  const [trainPos, setTrainPos] = useState<{ r: number; c: number } | null>(
    null,
  );
  const [running, setRunning] = useState(false);

  const [previewCount, setPreviewCount] = useState(1);
  const [fullPreviewActive, setFullPreviewActive] = useState(false);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [message, setMessage] = useState(
    "스풀을 회전해 1·2·3 정류장을 거쳐 GOAL로!",
  );

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const scoreRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const cfg = useMemo(() => STAGES[stageIdx % STAGES.length], [stageIdx]);
  const previewPoints = useMemo(
    () => computePreview(grid, cfg, fullPreviewActive ? 16 : 3),
    [cfg, fullPreviewActive, grid],
  );

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    try {
      const saved = Number(
        window.localStorage.getItem(BEST_STORAGE_KEY) ?? "0",
      );
      if (Number.isFinite(saved) && saved > 0) setBest(saved);
      if (window.localStorage.getItem(GUIDE_STORAGE_KEY) !== "1") {
        setShowGuide(true);
      }
    } catch {
      setShowGuide(true);
    }
    return () => clearTimers();
  }, [clearTimers]);

  const saveBest = useCallback((nextScore: number) => {
    try {
      const prev = Number(window.localStorage.getItem(BEST_STORAGE_KEY) ?? "0");
      const merged = Math.max(prev, nextScore);
      window.localStorage.setItem(BEST_STORAGE_KEY, String(merged));
      setBest(merged);
    } catch {
      setBest((prev) => Math.max(prev, nextScore));
    }
  }, []);

  const setupStage = useCallback(
    (idx: number) => {
      clearTimers();
      const nextCfg = STAGES[idx % STAGES.length];
      setStageIdx(idx);
      setGrid(buildGrid(idx));
      setRotLeft(nextCfg.rotations);
      setVisitedStops([]);
      setTrainPos(null);
      setRunning(false);
      setFullPreviewActive(false);
      setMessage("스풀을 회전해 1·2·3 정류장을 거쳐 GOAL로!");
    },
    [clearTimers],
  );

  const startGame = useCallback(() => {
    scoreRef.current = 0;
    setScore(0);
    setPreviewCount(1);
    setPausedByGuide(false);
    setupStage(0);
    setPhase("play");
  }, [setupStage]);

  const openGuide = useCallback(() => {
    if (phase === "play") setPausedByGuide(true);
    setShowGuide(true);
  }, [phase]);

  const closeGuide = useCallback(() => {
    try {
      if (hideGuideAgain) window.localStorage.setItem(GUIDE_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    setShowGuide(false);
    setPausedByGuide(false);
  }, [hideGuideAgain]);

  const usePreviewItem = useCallback(() => {
    if (phase !== "play" || pausedByGuide || running || previewCount <= 0)
      return;
    setPreviewCount((n) => n - 1);
    setFullPreviewActive(true);
    setMessage("프리뷰 츄르 발동! 전체 예상 경로가 3초간 보입니다.");
    const t = window.setTimeout(() => {
      setFullPreviewActive(false);
    }, 3000);
    timersRef.current.push(t);
  }, [pausedByGuide, phase, previewCount, running]);

  const rotateCell = useCallback(
    (r: number, c: number) => {
      if (phase !== "play" || pausedByGuide || running) return;
      const cell = grid[r]?.[c];
      if (!cell || !cell.rotatable) return;
      if (rotLeft <= 0) {
        setMessage("회전 횟수를 모두 썼어요. [발차]로 확인하세요.");
        return;
      }

      setGrid((prev) =>
        prev.map((row, ri) =>
          ri !== r
            ? row
            : row.map((item, ci) =>
                ci !== c ? item : { ...item, dir: ((item.dir + 1) % 4) as Dir },
              ),
        ),
      );
      setRotLeft((n) => n - 1);
    },
    [grid, pausedByGuide, phase, rotLeft, running],
  );

  const launchTrain = useCallback(() => {
    if (phase !== "play" || pausedByGuide || running) return;
    clearTimers();
    setRunning(true);
    setVisitedStops([]);

    const path: {
      r: number;
      c: number;
      kind: StationCell["kind"];
      stopId?: number;
    }[] = [];
    let curR = cfg.start.r;
    let curC = cfg.start.c;
    let curDir = cfg.start.dir;

    for (let step = 0; step < 18; step++) {
      const next = nextCoord(curR, curC, curDir);
      if (next.r < 0 || next.r >= SIZE || next.c < 0 || next.c >= SIZE) {
        path.push({ r: curR, c: curC, kind: "wall" });
        break;
      }
      const cell = grid[next.r][next.c];
      path.push({ r: next.r, c: next.c, kind: cell.kind, stopId: cell.stopId });
      if (
        cell.kind === "wall" ||
        cell.kind === "hazard" ||
        cell.kind === "goal"
      )
        break;
      curR = next.r;
      curC = next.c;
      curDir = cell.dir;
    }

    const seen: number[] = [];
    path.forEach((stepItem, i) => {
      const timer = window.setTimeout(() => {
        setTrainPos({ r: stepItem.r, c: stepItem.c });

        if (
          stepItem.kind === "stop" &&
          stepItem.stopId &&
          !seen.includes(stepItem.stopId)
        ) {
          seen.push(stepItem.stopId);
          setVisitedStops([...seen]);
        }

        if (i === path.length - 1) {
          setRunning(false);
          const allStops = seen.length >= cfg.stops.length;
          if (stepItem.kind === "goal" && allStops) {
            const gained = 350 + rotLeft * 40 + (stageIdx + 1) * 100;
            const nextScore = scoreRef.current + gained;
            scoreRef.current = nextScore;
            setScore(nextScore);
            saveBest(nextScore);
            setMessage(`종착역 도착! +${gained}점`);
            const nextTimer = window.setTimeout(() => {
              setupStage(stageIdx + 1);
            }, 700);
            timersRef.current.push(nextTimer);
          } else {
            saveBest(scoreRef.current);
            setMessage(
              stepItem.kind === "goal"
                ? "정류장을 모두 거치지 못했어요!"
                : "선로가 끊겼거나 함정에 닿았어요!",
            );
            setPhase("over");
          }
        }
      }, i * 190);
      timersRef.current.push(timer);
    });
  }, [
    cfg,
    clearTimers,
    grid,
    pausedByGuide,
    phase,
    rotLeft,
    running,
    saveBest,
    setupStage,
    stageIdx,
  ]);

  useEffect(() => {
    if (showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== "play") return;
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        launchTrain();
      } else if (e.key.toLowerCase() === "r" && !running) {
        e.preventDefault();
        setupStage(stageIdx);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    launchTrain,
    pausedByGuide,
    phase,
    running,
    setupStage,
    showGuide,
    stageIdx,
  ]);

  const svgPoints = previewPoints
    .map((p) => `${p.c * 84 + 42},${p.r * 84 + 42}`)
    .join(" ");

  return (
    <div className="flex w-full flex-col overflow-hidden bg-black px-3 py-1.5 text-white select-none">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-1.5 rounded-3xl border-2 border-[#6D3DF5]/65 bg-slate-950 p-2.5">
        <header className="flex h-[52px] shrink-0 items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-black/70 px-3 text-xs font-bold sm:h-[58px] sm:text-sm">
          <div className="flex items-center gap-1.5">
            <span className="rounded-md bg-[#6D3DF5]/25 px-2 py-0.5 text-[#D6C8FF]">
              노선 관제판
            </span>
            <span className="text-cyan-300">S{stageIdx + 1}</span>
            <span className="font-mono text-amber-300">{score}점</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs text-[#FF7AB8]">
              ROT {rotLeft}
            </span>
            <button
              type="button"
              onClick={openGuide}
              className="rounded-lg border border-slate-700 px-2.5 py-0.5 text-xs font-bold text-slate-100 hover:bg-slate-800"
            >
              룰
            </button>
          </div>
        </header>

        <div className="rounded-xl border border-[#6D3DF5]/40 bg-[#6D3DF5]/12 px-2.5 py-1.5 text-center text-xs font-extrabold text-[#EFE9FF]">
          {pausedByGuide ? "룰 확인 중 (일시정지)" : message}
        </div>

        {/* 노선도 레이어 + 4×4 노드 */}
        <div className="relative mx-auto aspect-square max-h-[304px] w-full max-w-[336px] overflow-hidden rounded-2xl border border-slate-800 bg-[#0d081d] p-2 sm:max-h-[336px]">
          <svg
            viewBox="0 0 336 336"
            className="pointer-events-none absolute inset-0 h-full w-full p-2"
            aria-hidden="true"
          >
            {/* 기본 배경 격자 레일 */}
            {[42, 126, 210, 294].map((pos) => (
              <g key={pos} opacity="0.22">
                <line
                  x1="20"
                  y1={pos}
                  x2="316"
                  y2={pos}
                  stroke="#6D3DF5"
                  strokeWidth="4"
                  strokeDasharray="6 6"
                />
                <line
                  x1={pos}
                  y1="20"
                  x2={pos}
                  y2="316"
                  stroke="#6D3DF5"
                  strokeWidth="4"
                  strokeDasharray="6 6"
                />
              </g>
            ))}
            {/* 예상 주행 경로 빔 */}
            {previewPoints.length > 1 && (
              <polyline
                points={svgPoints}
                fill="none"
                stroke={fullPreviewActive ? "#FDE047" : "#22D3EE"}
                strokeWidth={fullPreviewActive ? "6" : "4"}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="8 6"
                opacity={fullPreviewActive ? "0.95" : "0.65"}
              />
            )}
          </svg>

          <div className="relative z-10 grid h-full w-full grid-cols-4 gap-1.5">
            {grid.flat().map((cell) => {
              const isTrain = trainPos?.r === cell.r && trainPos?.c === cell.c;
              const visited = cell.stopId
                ? visitedStops.includes(cell.stopId)
                : false;

              return (
                <button
                  key={`${cell.r}-${cell.c}`}
                  type="button"
                  disabled={!cell.rotatable || running}
                  onClick={() => rotateCell(cell.r, cell.c)}
                  className={[
                    "relative flex items-center justify-center rounded-2xl border-2 text-xs font-black transition",
                    cell.kind === "wall"
                      ? "border-slate-800 bg-slate-900/90 text-slate-600"
                      : cell.kind === "start"
                        ? "border-cyan-300 bg-cyan-950/75 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.3)]"
                        : cell.kind === "goal"
                          ? "border-amber-300 bg-amber-950/75 text-amber-200 shadow-[0_0_12px_rgba(253,224,71,0.3)]"
                          : cell.rotatable
                            ? "border-[#6D3DF5]/70 bg-slate-950/85 hover:border-[#FF3D9A]"
                            : "border-slate-800/80 bg-slate-950/80",
                  ].join(" ")}
                >
                  {isTrain ? (
                    <CatTrainSvg className="h-8 w-8" />
                  ) : cell.kind === "wall" ? (
                    <span className="text-[10px]">BLOCK</span>
                  ) : cell.kind === "hazard" ? (
                    <HazardSpikeSvg />
                  ) : cell.kind === "start" ? (
                    <span className="text-[10px]">START</span>
                  ) : cell.kind === "goal" ? (
                    <span className="text-[10px]">GOAL</span>
                  ) : (
                    <RailArrowSvg
                      dir={cell.dir}
                      isStop={cell.kind === "stop"}
                      visited={visited}
                    />
                  )}

                  {cell.kind === "stop" && (
                    <span
                      className={[
                        "absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[10px] font-black",
                        visited
                          ? "border-emerald-200 bg-emerald-400 text-slate-950"
                          : "border-amber-200 bg-amber-400 text-slate-950",
                      ].join(" ")}
                    >
                      {visited ? "✓" : cell.stopId}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 하단 액션 바 */}
        <div className="grid shrink-0 grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={running || previewCount <= 0}
            onClick={usePreviewItem}
            className="rounded-xl border border-amber-300/60 bg-slate-900 py-2 text-[11px] font-black text-amber-200 disabled:opacity-40"
          >
            프리뷰 츄르 ({previewCount})
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => setupStage(stageIdx)}
            className="rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-slate-200 hover:border-slate-500 disabled:opacity-40"
          >
            초기화 (R)
          </button>
          <button
            type="button"
            disabled={running}
            onClick={launchTrain}
            className="rounded-xl bg-[#6D3DF5] py-2 text-xs font-black text-white hover:bg-[#5b2ee0] disabled:opacity-40"
          >
            발차 (Space)
          </button>
        </div>
      </div>

      {(phase === "title" || phase === "over") && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="mx-auto mb-2 flex justify-center">
              <CatTrainSvg className="h-12 w-12" />
            </div>
            <div className="text-xl font-black">
              {phase === "title" ? "냥냥 실타래 정류장" : "운행 종료"}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {phase === "title"
                ? "예상 경로 빔을 보며 스풀을 돌려 1·2·3 정류장을 모두 거쳐 GOAL로 도착하세요."
                : `최종 ${score}점 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-2.5 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              {phase === "title" ? "시작하기" : "다시 도전"}
            </button>
          </div>
        </div>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="spool-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#6D3DF5]/25 px-3 py-0.5 text-xs font-bold text-[#D6C8FF]">
                게임 방법
              </span>
              <button
                type="button"
                onClick={closeGuide}
                className="rounded-lg px-2.5 py-1 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                닫기
              </button>
            </div>
            <h2 id="spool-guide-title" className="mt-2.5 text-xl font-black">
              냥냥 실타래 정류장
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-200">
              <li>
                <strong className="text-cyan-300">경로 미리보기:</strong> 기본
                3칸의 시안색 점선 빔이 실시간으로 다음 방향을 보여줍니다.
              </li>
              <li>
                <strong className="text-amber-300">프리뷰 츄르:</strong>{" "}
                사용하면 3초간 전체 예상 경로가 황금색 선으로 표시됩니다.
              </li>
              <li>
                <strong className="text-emerald-300">정류장 경유:</strong>{" "}
                `1·2·3` 정류장을 모두 지나 `GOAL`에 도착하면 클리어!
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={hideGuideAgain}
                onChange={(e) => setHideGuideAgain(e.target.checked)}
                className="h-4 w-4 accent-[#6D3DF5]"
              />
              <span>다시 보지 않기</span>
            </label>
            <button
              type="button"
              onClick={closeGuide}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-2.5 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              {pausedByGuide ? "이어서 플레이" : "확인"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
