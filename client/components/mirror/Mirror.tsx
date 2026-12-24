"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type Dir = "N" | "E" | "S" | "W";
export type MirrorAngle = 0 | 90 | 180 | 270;
export type CellKind =
  | "empty"
  | "mirror"
  | "prism"
  | "wall"
  | "goal"
  | "ai_shield";

export interface MirrorCell {
  kind: CellKind;
  angle?: MirrorAngle;
  locked?: boolean;
}

export interface Point {
  r: number;
  c: number;
}

export interface BeamSegment {
  from: Point;
  to: Point;
  dir: Dir;
  power: "normal" | "overcharge";
}

export interface TraceResult {
  segments: BeamSegment[];
  hitCells: Set<string>;
  hitGoal: boolean;
  hitAiShield: boolean;
  bounces: number;
  prismSplits: number;
  tip: { r: number; c: number; dir: Dir };
}

export interface StageData {
  id: number;
  grid: MirrorCell[][];
  emitter: Point;
  emitterDir: Dir;
  shieldPos: Point;
  maxMoves: number;
  eventEvery: number;
}

export interface MirrorBattleGameProps {
  storageKey?: string;
}

const INTRO_STORAGE_KEY = "mirror_battle_hide_intro_v6";
const SIZE = 6;

const DELTA: Record<Dir, Point> = {
  N: { r: -1, c: 0 },
  E: { r: 0, c: 1 },
  S: { r: 1, c: 0 },
  W: { r: 0, c: -1 },
};

function nextAngle90(angle: MirrorAngle = 0): MirrorAngle {
  return ((angle + 90) % 360) as MirrorAngle;
}

// 0°, 180° => '/' (E<->N, W<->S)
// 90°, 270° => '\' (E<->S, W<->N)
function reflectByAngle(dir: Dir, angle: MirrorAngle = 0): Dir {
  const isSlash = angle === 0 || angle === 180;
  if (isSlash) {
    if (dir === "E") return "N";
    if (dir === "N") return "E";
    if (dir === "W") return "S";
    return "W";
  }
  if (dir === "E") return "S";
  if (dir === "S") return "E";
  if (dir === "W") return "N";
  return "W";
}

function turnLeft(dir: Dir): Dir {
  return dir === "N" ? "W" : dir === "W" ? "S" : dir === "S" ? "E" : "N";
}

function turnRight(dir: Dir): Dir {
  return dir === "N" ? "E" : dir === "E" ? "S" : dir === "S" ? "W" : "N";
}

export function traceLaser(
  grid: MirrorCell[][],
  start: Point,
  startDir: Dir,
  overcharge: boolean,
): TraceResult {
  const segments: BeamSegment[] = [];
  const hitCells = new Set<string>();
  let bounces = 0;
  let prismSplits = 0;
  let hitGoal = false;
  let hitAiShield = false;
  let tip = { r: start.r, c: start.c, dir: startDir };

  interface Ray {
    r: number;
    c: number;
    dir: Dir;
    depth: number;
    splitsLeft: number;
    isPrimary: boolean;
  }

  const queue: Ray[] = [
    {
      r: start.r,
      c: start.c,
      dir: startDir,
      depth: 0,
      splitsLeft: 1,
      isPrimary: true,
    },
  ];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const ray = queue.shift()!;
    if (ray.depth > SIZE * SIZE * 2) continue;

    const d = DELTA[ray.dir];
    let prev: Point = { r: ray.r, c: ray.c };
    let nr = ray.r + d.r;
    let nc = ray.c + d.c;
    let curDir = ray.dir;
    let depth = ray.depth;
    let splitsLeft = ray.splitsLeft;

    while (
      nr >= 0 &&
      nr < SIZE &&
      nc >= 0 &&
      nc < SIZE &&
      depth < SIZE * SIZE * 2
    ) {
      const visitKey = `${nr},${nc},${curDir},${splitsLeft}`;
      if (visited.has(visitKey)) break;
      visited.add(visitKey);

      const to: Point = { r: nr, c: nc };
      segments.push({
        from: prev,
        to,
        dir: curDir,
        power: overcharge ? "overcharge" : "normal",
      });
      hitCells.add(`${nr},${nc}`);
      if (ray.isPrimary) {
        tip = { r: nr, c: nc, dir: curDir };
      }
      prev = to;
      depth++;

      const cell = grid[nr][nc];
      if (cell.kind === "wall") break;

      if (cell.kind === "ai_shield") {
        hitAiShield = true;
        if (!overcharge) break;
      }

      if (cell.kind === "goal") {
        hitGoal = true;
        break;
      }

      if (cell.kind === "mirror") {
        curDir = reflectByAngle(curDir, cell.angle ?? 0);
        bounces++;
        const nd = DELTA[curDir];
        nr += nd.r;
        nc += nd.c;
        continue;
      }

      if (cell.kind === "prism" && splitsLeft > 0) {
        prismSplits++;
        queue.push({
          r: nr,
          c: nc,
          dir: turnLeft(curDir),
          depth,
          splitsLeft: splitsLeft - 1,
          isPrimary: false,
        });
        queue.push({
          r: nr,
          c: nc,
          dir: turnRight(curDir),
          depth,
          splitsLeft: splitsLeft - 1,
          isPrimary: false,
        });
        break;
      }

      const nd = DELTA[curDir];
      nr += nd.r;
      nc += nd.c;
    }
  }

  return {
    segments,
    hitCells,
    hitGoal,
    hitAiShield,
    bounces,
    prismSplits,
    tip,
  };
}

function shiftShieldRow(
  grid: MirrorCell[][],
  shieldPos: Point,
  deltaR: number,
): { nextGrid: MirrorCell[][]; nextPos: Point } {
  const targetR = Math.max(0, Math.min(SIZE - 1, shieldPos.r + deltaR));
  const targetC = shieldPos.c;
  if (targetR === shieldPos.r) return { nextGrid: grid, nextPos: shieldPos };
  if (grid[targetR][targetC].kind !== "empty") {
    return { nextGrid: grid, nextPos: shieldPos };
  }

  const nextGrid = grid.map((row, ri) =>
    row.map((cell, ci) => {
      if (ri === shieldPos.r && ci === targetC)
        return { kind: "empty" as CellKind };
      if (ri === targetR && ci === targetC) {
        return { kind: "ai_shield" as CellKind, locked: true };
      }
      return cell;
    }),
  );
  return { nextGrid, nextPos: { r: targetR, c: targetC } };
}

function createStage(stageIndex: number): StageData {
  const grid: MirrorCell[][] = Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => ({ kind: "empty" as CellKind })),
  );

  const presets = [
    {
      emitter: { r: 1, c: 0 },
      emitterDir: "E" as Dir,
      goal: { r: 4, c: 5 },
      shieldPos: { r: 2, c: 3 },
      walls: [{ r: 3, c: 1 }],
      mirrors: [
        { r: 1, c: 3, kind: "mirror" as CellKind, angle: 0 as MirrorAngle },
        { r: 4, c: 3, kind: "mirror" as CellKind, angle: 90 as MirrorAngle },
      ],
      maxMoves: 8,
      eventEvery: 5,
    },
    {
      emitter: { r: 0, c: 1 },
      emitterDir: "E" as Dir,
      goal: { r: 5, c: 2 },
      shieldPos: { r: 1, c: 4 },
      walls: [{ r: 2, c: 2 }],
      mirrors: [
        { r: 0, c: 4, kind: "mirror" as CellKind, angle: 0 as MirrorAngle },
        { r: 3, c: 4, kind: "mirror" as CellKind, angle: 90 as MirrorAngle },
        { r: 3, c: 2, kind: "mirror" as CellKind, angle: 0 as MirrorAngle },
      ],
      maxMoves: 10,
      eventEvery: 5,
    },
    {
      emitter: { r: 4, c: 0 },
      emitterDir: "E" as Dir,
      goal: { r: 1, c: 5 },
      shieldPos: { r: 2, c: 2 },
      walls: [{ r: 3, c: 4 }],
      mirrors: [
        { r: 4, c: 2, kind: "mirror" as CellKind, angle: 90 as MirrorAngle },
        { r: 1, c: 2, kind: "mirror" as CellKind, angle: 0 as MirrorAngle },
        { r: 2, c: 4, kind: "prism" as CellKind, locked: true },
      ],
      maxMoves: 10,
      eventEvery: 6,
    },
  ];

  const p = presets[stageIndex % presets.length];
  grid[p.goal.r][p.goal.c] = { kind: "goal", locked: true };
  grid[p.shieldPos.r][p.shieldPos.c] = { kind: "ai_shield", locked: true };
  for (const w of p.walls) {
    if (grid[w.r][w.c].kind === "empty") {
      grid[w.r][w.c] = { kind: "wall", locked: true };
    }
  }
  for (const m of p.mirrors) {
    grid[m.r][m.c] = { kind: m.kind, angle: m.angle, locked: m.locked };
  }

  return {
    id: stageIndex + 1,
    grid,
    emitter: p.emitter,
    emitterDir: p.emitterDir,
    shieldPos: p.shieldPos,
    maxMoves: p.maxMoves,
    eventEvery: p.eventEvery,
  };
}

function dirRotationDeg(dir: Dir): number {
  if (dir === "E") return 0;
  if (dir === "S") return 90;
  if (dir === "W") return 180;
  return -90;
}

function cellCenter(pt: Point) {
  return {
    x: ((pt.c + 0.5) / SIZE) * 100,
    y: ((pt.r + 0.5) / SIZE) * 100,
  };
}

function buildBeamPolyline(segments: BeamSegment[]): string {
  if (segments.length === 0) return "";
  const coords: string[] = [];
  const start = cellCenter(segments[0].from);
  coords.push(`${start.x},${start.y}`);
  for (const seg of segments) {
    const end = cellCenter(seg.to);
    coords.push(`${end.x},${end.y}`);
  }
  return coords.join(" ");
}

function CatDirectionBadge({
  dir,
  tint = "#6D3DF5",
  className = "",
}: {
  dir: Dir;
  tint?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 36"
      className={className}
      style={{ transform: `rotate(${dirRotationDeg(dir)}deg)` }}
      aria-hidden="true"
    >
      <path
        d="M5 12 L9 4 L15 9 Z"
        fill={tint}
        stroke="#120826"
        strokeWidth="1.8"
      />
      <path
        d="M25 12 L21 4 L15 9 Z"
        fill={tint}
        stroke="#120826"
        strokeWidth="1.8"
      />
      <circle
        cx="15"
        cy="18"
        r="10.5"
        fill={tint}
        stroke="#120826"
        strokeWidth="2"
      />
      <circle cx="11.8" cy="17.2" r="1.6" fill="#FFFFFF" />
      <circle cx="18.2" cy="17.2" r="1.6" fill="#FFFFFF" />
      <path d="M14 20.5 L16 20.5 L15 22.2 Z" fill="#FFE37A" />
      <path
        d="M27 14.5 L36 14.5 L36 9.5 L46.5 18 L36 26.5 L36 21.5 L27 21.5 Z"
        fill="#FFE37A"
        stroke="#120826"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function MirrorBattleGame({
  storageKey = INTRO_STORAGE_KEY,
}: MirrorBattleGameProps) {
  const [stageIndex, setStageIndex] = useState(0);
  const [stage, setStage] = useState<StageData>(() => createStage(0));
  const [movesUsed, setMovesUsed] = useState(0);
  const [charge, setCharge] = useState(0);
  const [overchargeActive, setOverchargeActive] = useState(false);
  const [eventToast, setEventToast] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [beamAnimating, setBeamAnimating] = useState(false);
  const [resultBanner, setResultBanner] = useState<"win" | "fail" | null>(null);
  const [showIntroModal, setShowIntroModal] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const clearedRef = useRef(false);
  const beamTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(storageKey) !== "1") {
        setShowIntroModal(true);
      }
    } catch {
      setShowIntroModal(true);
    }
  }, [storageKey]);

  useEffect(() => {
    return () => {
      if (beamTimerRef.current !== null) {
        window.clearTimeout(beamTimerRef.current);
        beamTimerRef.current = null;
      }
    };
  }, []);

  const trace = useMemo(
    () =>
      traceLaser(stage.grid, stage.emitter, stage.emitterDir, overchargeActive),
    [stage, overchargeActive],
  );

  // 골 도달 시 시작 -> 반사 -> 골까지 이어지는 레이저 빔 스윕 후 결과 표시
  useEffect(() => {
    if (showIntroModal || resultBanner || beamAnimating || clearedRef.current)
      return;

    const reachedGoal =
      trace.hitGoal && (!trace.hitAiShield || overchargeActive);
    if (!reachedGoal) return;

    clearedRef.current = true;
    setBeamAnimating(true);
    setEventToast("레이저 빔 발사!");

    const bonus = Math.max(0, stage.maxMoves - movesUsed) * 50;
    const sweepMs = Math.max(560, trace.segments.length * 75 + 240);

    beamTimerRef.current = window.setTimeout(() => {
      beamTimerRef.current = null;
      setBeamAnimating(false);
      setOverchargeActive(false);
      setScore((s) => s + 300 + bonus);
      setResultBanner("win");
    }, sweepMs);
  }, [
    trace.hitGoal,
    trace.hitAiShield,
    trace.segments.length,
    overchargeActive,
    showIntroModal,
    resultBanner,
    beamAnimating,
    stage.maxMoves,
    movesUsed,
  ]);

  const movesLeft = Math.max(0, stage.maxMoves - movesUsed);

  const rotateMirror90 = useCallback(
    (r: number, c: number) => {
      if (showIntroModal || resultBanner || beamAnimating || clearedRef.current)
        return;
      const target = stage.grid[r][c];
      if (target.locked || target.kind !== "mirror") return;

      const rotatedAngle = nextAngle90(target.angle ?? 0);
      let nextGrid = stage.grid.map((row, ri) =>
        row.map((cell, ci) =>
          ri === r && ci === c ? { ...cell, angle: rotatedAngle } : cell,
        ),
      );

      const nextMovesUsed = movesUsed + 1;
      let nextShieldPos = stage.shieldPos;
      let toastMsg: string | null = `${rotatedAngle}° 회전`;

      if (nextMovesUsed % stage.eventEvery === 0) {
        const dirDelta = (nextMovesUsed / stage.eventEvery) % 2 === 0 ? -1 : 1;
        const shifted = shiftShieldRow(nextGrid, stage.shieldPos, dirDelta);
        nextGrid = shifted.nextGrid;
        nextShieldPos = shifted.nextPos;
        toastMsg = "방패가 한 칸 움직였어요!";
      }

      const nextCharge = Math.min(100, charge + 35);
      const nextTrace = traceLaser(
        nextGrid,
        stage.emitter,
        stage.emitterDir,
        overchargeActive,
      );

      setStage((prev) => ({
        ...prev,
        grid: nextGrid,
        shieldPos: nextShieldPos,
      }));
      setMovesUsed(nextMovesUsed);
      setCharge(nextCharge);
      setEventToast(toastMsg);

      const reachedNow =
        nextTrace.hitGoal && (!nextTrace.hitAiShield || overchargeActive);
      if (!reachedNow && nextMovesUsed >= stage.maxMoves) {
        setOverchargeActive(false);
        setResultBanner("fail");
      }
    },
    [
      stage,
      movesUsed,
      charge,
      overchargeActive,
      resultBanner,
      beamAnimating,
      showIntroModal,
    ],
  );

  const triggerOvercharge = useCallback(() => {
    if (
      charge < 100 ||
      overchargeActive ||
      beamAnimating ||
      resultBanner ||
      clearedRef.current
    )
      return;
    setCharge(0);
    setOverchargeActive(true);
    setEventToast("관통 모드! 방패 1개를 뚫고 지나갑니다.");
  }, [charge, overchargeActive, beamAnimating, resultBanner]);

  const loadStage = useCallback((idx: number) => {
    if (beamTimerRef.current !== null) {
      window.clearTimeout(beamTimerRef.current);
      beamTimerRef.current = null;
    }
    clearedRef.current = false;
    setBeamAnimating(false);
    setStageIndex(idx);
    setStage(createStage(idx));
    setMovesUsed(0);
    setCharge(0);
    setOverchargeActive(false);
    setEventToast(null);
    setResultBanner(null);
  }, []);

  const handleStartGame = useCallback(() => {
    try {
      if (dontShowAgain) window.localStorage.setItem(storageKey, "1");
    } catch {
      // ignore
    }
    setShowIntroModal(false);
  }, [dontShowAgain, storageKey]);

  const beamPolyline = useMemo(
    () => buildBeamPolyline(trace.segments),
    [trace.segments],
  );
  const beamDashLength = Math.max(140, trace.segments.length * 42);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-black px-2 py-2 text-white sm:px-4">
      <style>{`
        @keyframes mirrorBattleBeamSweep {
          from {
            stroke-dashoffset: var(--mirror-beam-len, 600);
          }
          to {
            stroke-dashoffset: 0;
          }
        }
      `}</style>

      <header className="mx-auto flex h-[76px] w-full max-w-xl shrink-0 items-center justify-between gap-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2 py-0.5 font-semibold text-[#C4B2FF]">
            {stage.id}단계
          </span>
          <span className="text-xs text-slate-300">
            남은 회전 <strong className="text-white">{movesLeft}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={charge < 100 || overchargeActive || beamAnimating}
            onClick={triggerOvercharge}
            className={[
              "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
              overchargeActive
                ? "bg-amber-300 text-slate-950"
                : charge >= 100
                  ? "bg-[#FF3D9A] text-white"
                  : "bg-slate-900 text-slate-400 ring-1 ring-slate-800",
            ].join(" ")}
          >
            {overchargeActive ? "관통 중" : `관통차지 ${charge}%`}
          </button>
          <button
            type="button"
            onClick={() => setShowIntroModal(true)}
            className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800"
          >
            룰
          </button>
          <span className="rounded-lg bg-slate-900 px-2 py-1 font-mono text-xs text-amber-300">
            {score}
          </span>
        </div>
      </header>

      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
        <div className="relative aspect-square max-h-full w-full max-w-[min(94vw,680px)] rounded-2xl bg-slate-950 p-2 ring-1 ring-slate-800">
          <div className="relative h-full w-full">
            <svg
              viewBox="0 0 100 100"
              className="pointer-events-none absolute inset-0 z-10 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id="mirrorLaserGrad"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#7DF9FF" />
                  <stop offset="55%" stopColor="#FFE37A" />
                  <stop offset="100%" stopColor="#FF3D9A" />
                </linearGradient>
                <filter
                  id="mirrorLaserGlow"
                  x="-25%"
                  y="-25%"
                  width="150%"
                  height="150%"
                >
                  <feGaussianBlur stdDeviation="2.4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {trace.segments.map((seg, i) => {
                const a = cellCenter(seg.from);
                const b = cellCenter(seg.to);
                const stroke =
                  seg.power === "overcharge" ? "#FFE37A" : "#7DF9FF";
                return (
                  <g key={i}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={stroke}
                      strokeOpacity="0.22"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={stroke}
                      strokeWidth="1.05"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

              {beamAnimating && beamPolyline && (
                <>
                  <polyline
                    points={beamPolyline}
                    fill="none"
                    stroke="#7DF9FF"
                    strokeWidth="5.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.65"
                    filter="url(#mirrorLaserGlow)"
                    strokeDasharray={beamDashLength}
                    style={
                      {
                        "--mirror-beam-len": `${beamDashLength}`,
                        animation:
                          "mirrorBattleBeamSweep 520ms ease-out forwards",
                      } as React.CSSProperties
                    }
                  />
                  <polyline
                    points={beamPolyline}
                    fill="none"
                    stroke="url(#mirrorLaserGrad)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={beamDashLength}
                    style={
                      {
                        "--mirror-beam-len": `${beamDashLength}`,
                        animation:
                          "mirrorBattleBeamSweep 520ms ease-out forwards",
                      } as React.CSSProperties
                    }
                  />
                </>
              )}
            </svg>

            <div
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${((stage.emitter.c + 0.5) / SIZE) * 100}%`,
                top: `${((stage.emitter.r + 0.5) / SIZE) * 100}%`,
              }}
            >
              <CatDirectionBadge
                dir={stage.emitterDir}
                tint="#6D3DF5"
                className="h-7 w-9"
              />
            </div>

            <div
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-300 ease-out"
              style={{
                left: `${((trace.tip.c + 0.5) / SIZE) * 100}%`,
                top: `${((trace.tip.r + 0.5) / SIZE) * 100}%`,
              }}
            >
              <CatDirectionBadge
                dir={trace.tip.dir}
                tint={overchargeActive ? "#FFE37A" : "#38F2FF"}
                className="h-8 w-10 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
              />
            </div>

            <div className="grid h-full w-full grid-cols-6 grid-rows-6 gap-1 sm:gap-1.5">
              {stage.grid.map((row, r) =>
                row.map((cell, c) => {
                  const key = `${r},${c}`;
                  const rotatable = !cell.locked && cell.kind === "mirror";
                  const angle = cell.angle ?? 0;
                  const onBeam = beamAnimating && trace.hitCells.has(key);

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={
                        !rotatable ||
                        Boolean(resultBanner) ||
                        beamAnimating ||
                        showIntroModal
                      }
                      onClick={() => rotateMirror90(r, c)}
                      className={[
                        "relative flex h-full w-full items-center justify-center rounded-xl border transition",
                        onBeam
                          ? "border-cyan-300 bg-cyan-950/75 shadow-[0_0_12px_rgba(125,249,255,0.45)]"
                          : "border-slate-800/90 bg-slate-900/75",
                        rotatable
                          ? "hover:border-[#6D3DF5] active:scale-95"
                          : "cursor-default",
                      ].join(" ")}
                      aria-label={`${r + 1}행 ${c + 1}열`}
                    >
                      {cell.kind === "mirror" && (
                        <div
                          className="relative flex h-4/5 w-4/5 items-center justify-center transition-transform duration-150"
                          style={{ transform: `rotate(${angle}deg)` }}
                        >
                          <span className="h-full w-1.5 rotate-45 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.5)]" />
                          <span className="absolute right-0.5 top-0.5 rounded bg-slate-950/90 px-1 text-[9px] font-bold text-cyan-200">
                            {angle}°
                          </span>
                        </div>
                      )}
                      {cell.kind === "prism" && (
                        <span className="h-4 w-4 rotate-45 rounded-[3px] border-2 border-amber-300 bg-amber-300/20" />
                      )}
                      {cell.kind === "goal" && (
                        <span className="flex h-3/5 w-3/5 items-center justify-center rounded-full bg-[#6D3DF5] text-[10px] font-bold text-white ring-2 ring-amber-300">
                          골
                        </span>
                      )}
                      {cell.kind === "ai_shield" && (
                        <span className="flex h-3/5 w-3/5 items-center justify-center rounded-xl bg-[#FF3D9A] text-[10px] font-bold text-white">
                          방패
                        </span>
                      )}
                      {cell.kind === "wall" && (
                        <span className="h-3/5 w-3/5 rounded-lg bg-slate-700/80" />
                      )}
                    </button>
                  );
                }),
              )}
            </div>
          </div>
        </div>

        {eventToast && !resultBanner && !showIntroModal && (
          <div className="pointer-events-none absolute bottom-2 left-1/2 z-30 -translate-x-1/2 rounded-full border border-amber-300/40 bg-slate-950/95 px-3 py-1 text-xs text-amber-200">
            {eventToast}
          </div>
        )}
      </div>

      <footer className="mx-auto flex h-7 w-full max-w-xl shrink-0 items-center justify-center gap-4 text-[11px] text-slate-400">
        <span>거울: 90° 회전</span>
        <span>고양이: 진행 끝단 이동</span>
        <span className="text-[#FF7AB8]">방패: 막힘</span>
        <span className="text-[#C4B2FF]">골: 도착</span>
      </footer>

      {showIntroModal && !resultBanner && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <span className="inline-block rounded-full bg-[#6D3DF5]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#C4B2FF]">
              게임 방법
            </span>
            <h2 className="mt-2 text-xl font-bold">레이저 거울배틀</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              고양이 화살표가 가리키는 빛을 거울로 90도씩 돌려{" "}
              <strong>골</strong>에 닿게 하면 클리어예요.
            </p>
            <ul className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs text-slate-200">
              <li>• 거울을 누를 때마다 90°씩 회전합니다.</li>
              <li>• 0°/180°는 `/`, 90°/270°는 `\` 방향으로 반사합니다.</li>
              <li>• 핑크 방패를 피하거나 관통차지 100%로 뚫으세요.</li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
                className="h-4 w-4 accent-[#6D3DF5]"
              />
              <span>다시 보지 않기</span>
            </label>
            <button
              type="button"
              onClick={handleStartGame}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-2.5 text-sm font-semibold hover:bg-[#5b2ee0]"
            >
              게임 시작
            </button>
          </div>
        </div>
      )}

      {resultBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center">
            <h2 className="text-lg font-bold">
              {resultBanner === "win"
                ? "골에 도착했어요!"
                : "이번 판은 아쉽네요"}
            </h2>
            <p className="mt-1.5 text-xs text-slate-300">
              {resultBanner === "win"
                ? `거울 반사 ${trace.bounces}번으로 방패를 피했습니다.`
                : trace.hitAiShield
                  ? "빛이 핑크 방패에 막혔어요. 관통차지를 써보세요."
                  : "남은 회전 안에 골에 닿지 못했어요."}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => loadStage(stageIndex)}
                className="flex-1 rounded-xl border border-slate-700 py-2 text-xs"
              >
                다시 하기
              </button>
              <button
                type="button"
                onClick={() => loadStage(stageIndex + 1)}
                className="flex-1 rounded-xl bg-[#6D3DF5] py-2 text-xs font-semibold"
              >
                다음 단계
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
