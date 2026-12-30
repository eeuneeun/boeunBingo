"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type Side = "left" | "right";
type CatMode = "to_deliver" | "returning";

interface PixelPalette {
  o: string;
  b: string;
  a: string;
  e: string;
  c: string;
}

interface ShareSkin {
  id: string;
  name: string;
  colors: PixelPalette;
}

interface LiftCat {
  id: number;
  skin: ShareSkin;
  targetFloor: number; // 2..5
  targetSide: Side; // left | right
  hasParcel: boolean;
  mode: CatMode;
}

interface HallwayCat extends LiftCat {
  floor: number; // 2..5
  side: Side;
  deliverTimer: number;
}

interface DragInfo {
  catId: number;
  skin: ShareSkin;
  hasParcel: boolean;
  targetSide: Side;
  startX: number;
  dx: number;
  clientX: number;
  clientY: number;
}

interface FloatPop {
  id: number;
  x: number;
  y: number;
  text: string;
  life: number;
}

const CAT_MATRIX_IDLE: readonly string[] = [
  "..o........o..",
  ".oao......oao.",
  ".obbo....obbo.",
  ".obbboooobbbo.",
  ".obbbbbbbbbbo.",
  ".obebbbbbbebo.",
  ".obbbbbbbbbbo.",
  ".ocbobbbbobco.",
  "..obbbbbbbbo..",
  "...obbbbbbo...",
  "..obbaaaabbo..",
  "..obbboooobbo.",
  "...oo....oo...",
];

const SKINS: readonly ShareSkin[] = [
  {
    id: "cheese",
    name: "치즈냥",
    colors: {
      o: "#78350F",
      b: "#FDE68A",
      a: "#F59E0B",
      e: "#1E1B4B",
      c: "#FB7185",
    },
  },
  {
    id: "tuxedo",
    name: "턱시도냥",
    colors: {
      o: "#0F172A",
      b: "#334155",
      a: "#F8FAFC",
      e: "#FDE047",
      c: "#F472B6",
    },
  },
  {
    id: "calico",
    name: "삼색냥",
    colors: {
      o: "#4A2E1B",
      b: "#FFF7ED",
      a: "#FB7185",
      e: "#1E293B",
      c: "#FDBA74",
    },
  },
  {
    id: "sky",
    name: "구름냥",
    colors: {
      o: "#0C4A6E",
      b: "#E0F2FE",
      a: "#38BDF8",
      e: "#0F172A",
      c: "#F472B6",
    },
  },
];

const FLOORS = [5, 4, 3, 2, 1] as const;
const MAX_CABIN = 4;
const ROUND_SEC = 80;
const BEST_KEY = "cat_floor_lift_best_v5";
const GUIDE_HIDE_KEY = "cat_floor_lift_hide_guide_v5";

const VB_W = 640;
const VB_H = 590;
const ROOF_H = 44;
const FLOOR_STEP = (VB_H - ROOF_H - 16) / 5;

function floorToCenterRatio(floor: number): number {
  const idx = FLOORS.indexOf(floor as (typeof FLOORS)[number]);
  const safeIdx = idx === -1 ? 4 : idx;
  const centerPx = ROOF_H + safeIdx * FLOOR_STEP + FLOOR_STEP / 2;
  return centerPx / VB_H;
}

function drawPixelMatrix(
  ctx: CanvasRenderingContext2D,
  matrix: readonly string[],
  palette: PixelPalette,
  offsetX: number,
  offsetY: number,
  pixelSize: number,
  flipX = false,
) {
  const cols = matrix[0]?.length ?? 0;
  for (let row = 0; row < matrix.length; row++) {
    const line = matrix[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch === ".") continue;
      const color = palette[ch as keyof PixelPalette];
      if (!color) continue;
      const drawCol = flipX ? cols - 1 - col : col;
      ctx.fillStyle = color;
      ctx.fillRect(
        offsetX + drawCol * pixelSize,
        offsetY + row * pixelSize,
        pixelSize,
        pixelSize,
      );
    }
  }
}

function ParcelPixelCat({
  skin,
  hasParcel,
  flipX = false,
  size = 40,
}: {
  skin: ShareSkin;
  hasParcel: boolean;
  flipX?: boolean;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scale = Math.max(2, Math.floor(size / 17));
    const ox = Math.floor((canvas.width - 14 * scale) / 2);
    const oy = hasParcel
      ? Math.floor(canvas.height - 13 * scale - 1)
      : Math.floor((canvas.height - 13 * scale) / 2);
    drawPixelMatrix(ctx, CAT_MATRIX_IDLE, skin.colors, ox, oy, scale, flipX);

    if (hasParcel) {
      const bw = 10 * scale;
      const bh = 5 * scale;
      const bx = Math.floor((canvas.width - bw) / 2);
      const by = Math.max(0, oy - bh + scale);
      ctx.fillStyle = "#78350F";
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = "#F59E0B";
      ctx.fillRect(bx + scale, by + scale, bw - scale * 2, bh - scale * 2);
      ctx.fillStyle = "#FEF3C7";
      ctx.fillRect(
        bx + Math.floor(bw / 2) - Math.floor(scale / 2),
        by + scale,
        scale,
        bh - scale * 2,
      );
    }
  }, [skin, hasParcel, flipX, size]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className="shrink-0"
      role="img"
      aria-label={`${skin.name}${hasParcel ? " 택배 소지" : " 빈손"}`}
    />
  );
}

function pickIdx(
  maxExclusive: number,
  fallback: number,
  useRandom: boolean,
): number {
  if (!useRandom || typeof window === "undefined") {
    return ((fallback % maxExclusive) + maxExclusive) % maxExclusive;
  }
  try {
    const c = window.crypto;
    if (c && typeof c.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      c.getRandomValues(buf);
      return buf[0] % maxExclusive;
    }
  } catch {
    // ignore
  }
  return ((fallback % maxExclusive) + maxExclusive) % maxExclusive;
}

function makeLobbyCat(id: number, seed: number, useRandom: boolean): LiftCat {
  const skin = SKINS[pickIdx(SKINS.length, seed * 3 + id, useRandom)];
  const targetFloor = 2 + pickIdx(4, seed * 5 + id, useRandom);
  const targetSide: Side =
    pickIdx(2, seed + id, useRandom) === 0 ? "left" : "right";
  return {
    id,
    skin,
    targetFloor,
    targetSide,
    hasParcel: true,
    mode: "to_deliver",
  };
}

/** 관악 냥이 아파트 단면도 배경 SVG + 좌우 슬라이딩 도어 연출 */
function ApartmentBackdrop({
  liftPosRatio,
  doorOpenRatio,
  targetFloor,
  dragDx,
}: {
  liftPosRatio: number;
  doorOpenRatio: number;
  targetFloor: number;
  dragDx: number;
}) {
  const uid = useId().replace(/:/g, "");
  const skyGrad = `apt-sky-${uid}`;
  const carCenterY = liftPosRatio * VB_H;
  const carH = 88;
  const carY = Math.max(
    ROOF_H + 4,
    Math.min(VB_H - carH - 8, carCenterY - carH / 2),
  );

  const carX = 248;
  const carW = 144;
  const doorInnerX = carX + 4;
  const doorInnerW = carW - 8;
  const halfDoorW = doorInnerW / 2;
  const slideOffset = halfDoorW * 0.86 * doorOpenRatio;

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      className="pointer-events-none block h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2={VB_H}>
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>

      <rect width={VB_W} height={VB_H} fill={`url(#${skyGrad})`} />

      {/* 옥상 간판 */}
      <rect
        x="16"
        y="8"
        width={VB_W - 32}
        height="28"
        rx="8"
        fill="#334155"
        stroke="#FBBF24"
        strokeWidth="2"
      />
      <text
        x={VB_W / 2}
        y="27"
        textAnchor="middle"
        fill="#FEF08A"
        fontSize="14"
        fontWeight="900"
      >
        관악 냥이 아파트 · ◀ 01호 | 승강기 | 02호 ▶
      </text>

      {/* 중앙 엘리베이터 샤프트 */}
      <rect
        x="244"
        y={ROOF_H}
        width="152"
        height={VB_H - ROOF_H - 10}
        rx="8"
        fill="#070B14"
        stroke="#475569"
        strokeWidth="2"
      />
      <line
        x1="296"
        y1={ROOF_H}
        x2="296"
        y2={carY}
        stroke="#64748B"
        strokeWidth="2.5"
        strokeDasharray="5 4"
      />
      <line
        x1="344"
        y1={ROOF_H}
        x2="344"
        y2={carY}
        stroke="#64748B"
        strokeWidth="2.5"
        strokeDasharray="5 4"
      />

      {/* 층별 좌·우 복도 */}
      {FLOORS.map((floor, idx) => {
        const y = ROOF_H + idx * FLOOR_STEP;
        const h = FLOOR_STEP - 8;
        const isLobby = floor === 1;
        const isTarget = targetFloor === floor;
        const leftGlow = !isLobby && isTarget && dragDx <= -24;
        const rightGlow = !isLobby && isTarget && dragDx >= 24;

        return (
          <g key={floor}>
            <rect
              x="12"
              y={y}
              width="224"
              height={h}
              rx="10"
              fill={
                leftGlow
                  ? "#3B2810"
                  : isLobby
                    ? "#141D2E"
                    : isTarget
                      ? "#1A263A"
                      : "#162032"
              }
              stroke={leftGlow ? "#FDE047" : isTarget ? "#F59E0B" : "#334155"}
              strokeWidth={leftGlow ? "3" : isTarget ? "2" : "1.5"}
            />
            <rect
              x="404"
              y={y}
              width="224"
              height={h}
              rx="10"
              fill={
                rightGlow
                  ? "#0D2F47"
                  : isLobby
                    ? "#141D2E"
                    : isTarget
                      ? "#1A263A"
                      : "#162032"
              }
              stroke={rightGlow ? "#7DD3FC" : isTarget ? "#38BDF8" : "#334155"}
              strokeWidth={rightGlow ? "3" : isTarget ? "2" : "1.5"}
            />
          </g>
        );
      })}

      {/* 실제 움직이는 엘리베이터 카 */}
      <rect
        x={carX}
        y={carY}
        width={carW}
        height={carH}
        rx="12"
        fill="#0F172A"
        stroke="#F59E0B"
        strokeWidth="3"
      />
      <rect
        x="256"
        y={carY + 5}
        width="128"
        height="5"
        rx="2.5"
        fill="#FDE047"
        opacity="0.9"
      />

      {/* 좌·우 슬라이딩 도어 (도착 시 양옆으로 부드럽게 열림) */}
      <g opacity={Math.max(0.18, 1 - doorOpenRatio * 0.72)}>
        <rect
          x={doorInnerX - slideOffset}
          y={carY + 14}
          width={halfDoorW}
          height={carH - 18}
          rx="5"
          fill="#334155"
          stroke="#94A3B8"
          strokeWidth="1.5"
        />
        <line
          x1={doorInnerX + halfDoorW - 8 - slideOffset}
          y1={carY + 26}
          x2={doorInnerX + halfDoorW - 8 - slideOffset}
          y2={carY + carH - 14}
          stroke="#FBBF24"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        <rect
          x={doorInnerX + halfDoorW + slideOffset}
          y={carY + 14}
          width={halfDoorW}
          height={carH - 18}
          rx="5"
          fill="#334155"
          stroke="#94A3B8"
          strokeWidth="1.5"
        />
        <line
          x1={doorInnerX + halfDoorW + 8 + slideOffset}
          y1={carY + 26}
          x2={doorInnerX + halfDoorW + 8 + slideOffset}
          y2={carY + carH - 14}
          stroke="#FBBF24"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export default function CatFloorLift() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [liftFloor, setLiftFloor] = useState(1);
  const [liftPosRatio, setLiftPosRatio] = useState(() => floorToCenterRatio(1));
  const [doorOpenRatio, setDoorOpenRatio] = useState(1);
  const [cabin, setCabin] = useState<LiftCat[]>([]);
  const [hallways, setHallways] = useState<HallwayCat[]>([]);
  const [lobbyQueue, setLobbyQueue] = useState<LiftCat[]>(() => [
    makeLobbyCat(1, 2, false),
    makeLobbyCat(2, 5, false),
    makeLobbyCat(3, 9, false),
  ]);
  const [drag, setDrag] = useState<DragInfo | null>(null);
  const [pops, setPops] = useState<FloatPop[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const phaseRef = useRef<Phase>("title");
  const liftRef = useRef(1);
  const liftPosRef = useRef(floorToCenterRatio(1));
  const doorOpenRef = useRef(1);
  const cabinRef = useRef<LiftCat[]>([]);
  const hallwayRef = useRef<HallwayCat[]>([]);
  const lobbyRef = useRef<LiftCat[]>(lobbyQueue);
  const dragRef = useRef<DragInfo | null>(null);
  const scoreRef = useRef(0);
  const completedRef = useRef(0);
  const nextIdRef = useRef(30);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);
  useEffect(() => {
    dragRef.current = drag;
  }, [drag]);

  useEffect(() => {
    let active = true;
    try {
      const saved = window.localStorage.getItem(BEST_KEY);
      if (active && saved) setBest(Number(saved) || 0);
      const hidden = window.localStorage.getItem(GUIDE_HIDE_KEY) === "1";
      if (active && hidden) {
        setDontShowGuide(true);
        setShowGuideModal(true);
      }
    } catch {
      // ignore
    }

    const clientLobby = [1, 2, 3].map((i) =>
      makeLobbyCat(nextIdRef.current++, i * 7, true),
    );
    if (active) {
      lobbyRef.current = clientLobby;
      setLobbyQueue(clientLobby);
    }

    return () => {
      active = false;
      if (toastTimerRef.current !== null)
        window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // 엘리베이터 상하 이동 + 도착 시 좌우 슬라이딩 도어 부드러운 개폐
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const targetRatio = floorToCenterRatio(liftRef.current);
      const diff = targetRatio - liftPosRef.current;
      let nextPos = liftPosRef.current;
      if (Math.abs(diff) > 0.0005) {
        nextPos = liftPosRef.current + diff * Math.min(1, dt * 11);
        liftPosRef.current = nextPos;
        setLiftPosRatio(nextPos);
      }

      const arrived = Math.abs(targetRatio - nextPos) < 0.012;
      const targetDoor = arrived ? 1 : 0;
      const doorDiff = targetDoor - doorOpenRef.current;
      if (Math.abs(doorDiff) > 0.002) {
        const nextDoor = doorOpenRef.current + doorDiff * Math.min(1, dt * 9.5);
        doorOpenRef.current = nextDoor;
        setDoorOpenRatio(nextDoor);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.08,
      type: OscillatorType = "triangle",
      peak = 0.09,
    ) => {
      if (!soundOnRef.current || typeof window === "undefined") return;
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
        gain.gain.setValueAtTime(peak, ctx.currentTime);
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
    [],
  );

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null)
      window.clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1300);
  }, []);

  const addPop = useCallback(
    (floor: number, side: Side | "center", text: string) => {
      const y = floorToCenterRatio(floor) * 100 - 4;
      const x = side === "left" ? 20 : side === "right" ? 80 : 50;
      const id = nextIdRef.current++;
      setPops((prev) => [...prev.slice(-8), { id, x, y, text, life: 1 }]);
    },
    [],
  );

  const finishGame = useCallback(() => {
    phaseRef.current = "over";
    setPhase("over");
    setDrag(null);
    setBest((prev) => {
      const next = Math.max(prev, scoreRef.current);
      try {
        window.localStorage.setItem(BEST_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
    playTone(180, 0.24, "sawtooth", 0.1);
  }, [playTone]);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore
    }

    const freshLobby = [1, 2, 3, 4].map((i) =>
      makeLobbyCat(nextIdRef.current++, i * 11, true),
    );
    cabinRef.current = [];
    hallwayRef.current = [];
    lobbyRef.current = freshLobby;
    liftRef.current = 1;
    liftPosRef.current = floorToCenterRatio(1);
    doorOpenRef.current = 1;
    scoreRef.current = 0;
    completedRef.current = 0;

    setCabin([]);
    setHallways([]);
    setLobbyQueue(freshLobby);
    setLiftFloor(1);
    setLiftPosRatio(floorToCenterRatio(1));
    setDoorOpenRatio(1);
    setScore(0);
    setCompleted(0);
    setTimeLeft(ROUND_SEC);
    setPops([]);
    setDrag(null);
    setToast("1F에서 택배 냥이를 태우고, 층 이동 후 좌·우로 밀어내세요!");
    setShowGuideModal(false);
    phaseRef.current = "play";
    setPhase("play");
    playTone(660, 0.08, "triangle", 0.1);
  }, [dontShowGuide, playTone]);

  const moveLift = useCallback(
    (targetFloor: number) => {
      if (phaseRef.current !== "play") return;
      const f = Math.max(1, Math.min(5, targetFloor));
      const changed = liftRef.current !== f;
      liftRef.current = f;
      setLiftFloor(f);
      if (changed) {
        doorOpenRef.current = 0;
        setDoorOpenRatio(0);
      }

      if (f === 1) {
        const remaining: LiftCat[] = [];
        let finished = 0;
        for (const c of cabinRef.current) {
          if (!c.hasParcel && c.mode === "returning") finished += 1;
          else remaining.push(c);
        }
        cabinRef.current = remaining;
        setCabin(remaining);

        if (finished > 0) {
          const gained = finished * 200;
          completedRef.current += finished;
          scoreRef.current += gained;
          setCompleted(completedRef.current);
          setScore(scoreRef.current);
          addPop(1, "right", `왕복 +${gained}`);
          showToast(`왕복 완료 ${finished}마리! +${gained}점`);
          playTone(880, 0.12, "triangle", 0.11);
        } else {
          playTone(460, 0.05, "sine", 0.06);
        }
      } else {
        playTone(480 + f * 35, 0.05, "sine", 0.05);
      }
    },
    [addPop, playTone, showToast],
  );

  const boardFromLobby = useCallback(
    (catId: number) => {
      if (phaseRef.current !== "play" || liftRef.current !== 1) {
        showToast("1F로 내려와야 로비 냥이를 태울 수 있어요!");
        return;
      }
      if (cabinRef.current.length >= MAX_CABIN) {
        showToast("승강기가 가득 찼어요! (최대 4마리)");
        return;
      }
      const target = lobbyRef.current.find((c) => c.id === catId);
      if (!target) return;

      cabinRef.current = [...cabinRef.current, target];
      setCabin(cabinRef.current);

      const rest = lobbyRef.current.filter((c) => c.id !== catId);
      rest.push(makeLobbyCat(nextIdRef.current++, nextIdRef.current * 5, true));
      lobbyRef.current = rest;
      setLobbyQueue(rest);
      playTone(620, 0.07, "triangle", 0.08);
    },
    [playTone, showToast],
  );

  const reboardFromHallway = useCallback(
    (catId: number) => {
      if (phaseRef.current !== "play") return;
      const cat = hallwayRef.current.find((c) => c.id === catId);
      if (!cat || cat.floor !== liftRef.current) {
        showToast(`${cat?.floor ?? ""}F로 엘리베이터를 이동하세요!`);
        return;
      }
      if (cat.deliverTimer > 0) {
        showToast("현관문에 택배 내려놓는 중!");
        return;
      }
      if (cabinRef.current.length >= MAX_CABIN) {
        showToast("승강기가 가득 찼어요!");
        return;
      }

      cabinRef.current = [...cabinRef.current, cat];
      hallwayRef.current = hallwayRef.current.filter((c) => c.id !== catId);
      setCabin(cabinRef.current);
      setHallways(hallwayRef.current);
      addPop(cat.floor, cat.side, "재탑승!");
      playTone(640, 0.08, "triangle", 0.08);
    },
    [addPop, playTone, showToast],
  );

  const sliceOutToSide = useCallback(
    (catId: number, side: Side) => {
      if (phaseRef.current !== "play") return;
      const currentFloor = liftRef.current;
      if (currentFloor === 1) {
        showToast("2~5F에서만 복도로 밀어낼 수 있어요!");
        return;
      }

      const cat = cabinRef.current.find((c) => c.id === catId);
      if (!cat || !cat.hasParcel) return;

      if (cat.targetFloor === currentFloor && cat.targetSide === side) {
        cabinRef.current = cabinRef.current.filter((c) => c.id !== catId);
        const hCat: HallwayCat = {
          ...cat,
          floor: currentFloor,
          side,
          hasParcel: false,
          mode: "returning",
          deliverTimer: 1.5,
        };
        hallwayRef.current = [...hallwayRef.current, hCat];
        setCabin(cabinRef.current);
        setHallways(hallwayRef.current);

        scoreRef.current += 90;
        setScore(scoreRef.current);
        addPop(currentFloor, side, "하차 +90");
        showToast(
          `${currentFloor}${side === "left" ? "01" : "02"}호 하차! 빈손 냥이를 태워 1F로!`,
        );
        playTone(760, 0.09, "triangle", 0.09);
      } else {
        scoreRef.current = Math.max(0, scoreRef.current - 25);
        setScore(scoreRef.current);
        showToast(
          `목적지는 ${cat.targetFloor}${cat.targetSide === "left" ? "01" : "02"}호예요!`,
        );
        playTone(210, 0.12, "sawtooth", 0.08);
      }
    },
    [addPop, playTone, showToast],
  );

  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      setDrag((prev) =>
        prev
          ? {
              ...prev,
              dx: e.clientX - prev.startX,
              clientX: e.clientX,
              clientY: e.clientY,
            }
          : null,
      );
    };
    const onUp = (e: PointerEvent) => {
      const current = dragRef.current;
      setDrag(null);
      if (!current) return;
      const diffX = e.clientX - current.startX;
      if (diffX <= -32) sliceOutToSide(current.catId, "left");
      else if (diffX >= 32) sliceOutToSide(current.catId, "right");
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [drag, sliceOutToSide]);

  useEffect(() => {
    if (phase !== "play") return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          finishGame();
          return 0;
        }
        return prev - 1;
      });
      const updated = hallwayRef.current.map((h) =>
        h.deliverTimer > 0
          ? { ...h, deliverTimer: Math.max(0, h.deliverTimer - 1) }
          : h,
      );
      hallwayRef.current = updated;
      setHallways(updated);
      setPops((prev) =>
        prev
          .map((p) => ({ ...p, y: p.y - 2.5, life: p.life - 0.55 }))
          .filter((p) => p.life > 0),
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finishGame, phase]);

  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isTyping(e.target)) return;
      if (showGuideModal) {
        if (e.key === "Enter" || e.code === "Space" || e.key === "Escape") {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if ((e.key === "r" || e.key === "R") && phaseRef.current === "over") {
        e.preventDefault();
        startGame();
        return;
      }
      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        setSoundOn((p) => !p);
        return;
      }
      if (e.key === "h" || e.key === "H" || e.key === "?") {
        e.preventDefault();
        setShowGuideModal(true);
        return;
      }
      if (phaseRef.current !== "play") return;

      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        moveLift(liftRef.current + 1);
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        moveLift(liftRef.current - 1);
      } else if (["1", "2", "3", "4", "5"].includes(e.key)) {
        e.preventDefault();
        moveLift(Number(e.key));
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        const match = cabinRef.current.find(
          (c) =>
            c.hasParcel &&
            c.targetFloor === liftRef.current &&
            c.targetSide === "left",
        );
        if (match) sliceOutToSide(match.id, "left");
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        const match = cabinRef.current.find(
          (c) =>
            c.hasParcel &&
            c.targetFloor === liftRef.current &&
            c.targetSide === "right",
        );
        if (match) sliceOutToSide(match.id, "right");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moveLift, showGuideModal, sliceOutToSide, startGame]);

  const startDragCabinCat = (e: React.PointerEvent, cat: LiftCat) => {
    if (phase !== "play" || !cat.hasParcel) return;
    e.preventDefault();
    setDrag({
      catId: cat.id,
      skin: cat.skin,
      hasParcel: cat.hasParcel,
      targetSide: cat.targetSide,
      startX: e.clientX,
      dx: 0,
      clientX: e.clientX,
      clientY: e.clientY,
    });
  };

  const activeTargetFloor =
    cabin.find((c) => c.hasParcel)?.targetFloor ?? liftFloor;
  const firstParcelCat = cabin.find((c) => c.hasParcel);

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-slate-950 px-2.5 py-3 text-white select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[640px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/30 bg-slate-900 px-3.5 py-2.5 text-xs sm:text-sm font-bold">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-amber-300">{score}점</span>
        <span>왕복 {completed}</span>
        <span>
          탑승 {cabin.length}/{MAX_CABIN}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="cursor-pointer rounded-lg bg-slate-800 px-2.5 py-1 text-xs"
          >
            규칙
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="cursor-pointer rounded-lg bg-amber-400/25 px-2.5 py-1 text-xs text-amber-200"
          >
            {soundOn ? "소리 ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 아파트 단면도 스테이지 */}
      <div className="relative aspect-[640/590] min-h-[480px] w-full max-w-[640px] overflow-hidden rounded-3xl border-2 border-slate-700 shadow-2xl">
        <ApartmentBackdrop
          liftPosRatio={liftPosRatio}
          doorOpenRatio={doorOpenRatio}
          targetFloor={activeTargetFloor}
          dragDx={drag?.dx ?? 0}
        />

        {/* 층별 오버레이 */}
        <div className="pointer-events-none absolute inset-0">
          {FLOORS.map((floor) => {
            const topPct = floorToCenterRatio(floor) * 100;
            const leftCats = hallways.filter(
              (h) => h.floor === floor && h.side === "left",
            );
            const rightCats = hallways.filter(
              (h) => h.floor === floor && h.side === "right",
            );

            return (
              <div
                key={floor}
                style={{ top: `${topPct}%`, transform: "translateY(-50%)" }}
                className="absolute inset-x-2 sm:inset-x-3 flex items-center justify-between gap-1"
              >
                <div className="pointer-events-auto flex w-[35%] items-center justify-start gap-1.5">
                  {floor === 1 ? (
                    <div className="flex flex-wrap items-center gap-1">
                      {lobbyQueue.slice(0, 3).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          disabled={phase !== "play"}
                          onClick={() => boardFromLobby(cat.id)}
                          className="flex cursor-pointer items-center gap-1 rounded-xl border border-amber-400/80 bg-slate-950/95 px-1.5 py-1 shadow hover:border-amber-300"
                          title="눌러서 탑승"
                        >
                          <ParcelPixelCat skin={cat.skin} hasParcel size={30} />
                          <span className="rounded bg-amber-400 px-1 py-0.5 text-[10px] sm:text-[11px] font-black text-slate-950">
                            {cat.targetSide === "left" ? "◀" : "▶"}
                            {cat.targetFloor}0
                            {cat.targetSide === "left" ? "1" : "2"}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <>
                      <span className="shrink-0 rounded-lg bg-slate-950/90 px-1.5 py-0.5 text-[11px] sm:text-xs font-black text-amber-300 ring-1 ring-amber-400/60">
                        {floor}01
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {leftCats.map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            disabled={phase !== "play"}
                            onClick={() => reboardFromHallway(h.id)}
                            className="flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-400/80 bg-slate-950/95 px-1.5 py-1 shadow"
                          >
                            <ParcelPixelCat
                              skin={h.skin}
                              hasParcel={false}
                              flipX
                              size={28}
                            />
                            <span className="text-[10px] font-black text-emerald-300">
                              1F↓
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={phase !== "play"}
                  onClick={() => moveLift(floor)}
                  className={`pointer-events-auto shrink-0 cursor-pointer rounded-xl px-2.5 py-1 text-xs font-black ${
                    liftFloor === floor
                      ? "bg-amber-400 text-slate-950 ring-2 ring-white"
                      : "bg-slate-950/90 text-amber-200 ring-1 ring-amber-400/50 hover:bg-slate-800"
                  }`}
                >
                  {floor}F
                </button>

                <div className="pointer-events-auto flex w-[35%] items-center justify-end gap-1.5">
                  {floor === 1 ? (
                    <span className="rounded-xl bg-slate-950/90 px-2.5 py-1.5 text-xs font-black text-emerald-300 ring-1 ring-emerald-400/60">
                      📦 왕복 {completed}
                    </span>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        {rightCats.map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            disabled={phase !== "play"}
                            onClick={() => reboardFromHallway(h.id)}
                            className="flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-400/80 bg-slate-950/95 px-1.5 py-1 shadow"
                          >
                            <ParcelPixelCat
                              skin={h.skin}
                              hasParcel={false}
                              size={28}
                            />
                            <span className="text-[10px] font-black text-emerald-300">
                              1F↓
                            </span>
                          </button>
                        ))}
                      </div>
                      <span className="shrink-0 rounded-lg bg-slate-950/90 px-1.5 py-0.5 text-[11px] sm:text-xs font-black text-sky-300 ring-1 ring-sky-400/60">
                        {floor}02
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 움직이는 엘리베이터 카 내부 승객 (도어 개폐 연동) */}
        <div
          style={{
            top: `${liftPosRatio * 100}%`,
            transform: "translate(-50%, -50%)",
            opacity: Math.max(0.2, doorOpenRatio),
          }}
          className="pointer-events-auto absolute left-1/2 z-20 flex w-[138px] items-center justify-center gap-1 px-1 transition-opacity duration-150"
        >
          {cabin.length === 0 ? (
            <span className="rounded-lg bg-slate-950/95 px-2.5 py-1 text-[11px] font-black text-amber-300 ring-1 ring-amber-400/50">
              {doorOpenRatio < 0.45
                ? "이동 중…"
                : liftFloor === 1
                  ? "1F 탑승"
                  : `${liftFloor}F`}
            </span>
          ) : (
            cabin.map((cat) => (
              <div
                key={cat.id}
                onPointerDown={(e) => startDragCabinCat(e, cat)}
                className={`flex touch-none flex-col items-center rounded-xl bg-slate-950/95 px-1 py-1 shadow-md ${
                  cat.hasParcel
                    ? "cursor-grab ring-2 ring-amber-400 active:cursor-grabbing"
                    : "ring-2 ring-emerald-400"
                }`}
              >
                <ParcelPixelCat
                  skin={cat.skin}
                  hasParcel={cat.hasParcel}
                  size={28}
                />
                <span className="mt-0.5 text-[10px] font-black leading-none text-white">
                  {cat.hasParcel
                    ? `${cat.targetSide === "left" ? "◀" : ""}${cat.targetFloor}F${cat.targetSide === "right" ? "▶" : ""}`
                    : "1F↓"}
                </span>
              </div>
            ))
          )}
        </div>

        {/* 플로팅 점수 */}
        {pops.map((p) => (
          <div
            key={p.id}
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              opacity: Math.max(0, p.life),
              transform: "translate(-50%, -50%)",
            }}
            className="pointer-events-none absolute z-30 rounded-full bg-black/90 px-2.5 py-0.5 text-xs font-black text-amber-300"
          >
            {p.text}
          </div>
        ))}

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-slate-950/85 p-5 text-center backdrop-blur-xs">
            <ParcelPixelCat skin={SKINS[0]} hasParcel size={64} />
            <div className="text-xl font-black">관악 냥이 아파트 층간배송</div>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 배송 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-slate-950/92 p-5 text-center backdrop-blur-xs">
            <ParcelPixelCat skin={SKINS[2]} hasParcel={false} size={64} />
            <div className="text-2xl font-black">근무 종료!</div>
            <p className="text-sm text-slate-300">
              왕복 완료 {completed}마리 · 최종 {score}점 · 최고{" "}
              {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 근무 (R)
            </button>
          </div>
        )}
      </div>

      {/* 모바일 친화 하단 조작 바 */}
      <div className="flex w-full max-w-[640px] flex-col gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-3">
        <div className="text-center text-xs sm:text-sm font-bold text-amber-200">
          {toast ??
            "1F 탭해 탑승 → 층 이동 → 냥이 좌/우 밀기 → 빈손 재탑승 → 1F 완료"}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={phase !== "play" || !firstParcelCat}
            onClick={() =>
              firstParcelCat && sliceOutToSide(firstParcelCat.id, "left")
            }
            className="cursor-pointer rounded-xl bg-amber-500/20 px-3 py-2 text-xs font-black text-amber-200 ring-1 ring-amber-400/50 disabled:opacity-40"
          >
            ◀ 01호 하차
          </button>

          <div className="flex gap-1.5">
            {([1, 2, 3, 4, 5] as const).map((f) => (
              <button
                key={f}
                type="button"
                disabled={phase !== "play"}
                onClick={() => moveLift(f)}
                className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-black ${
                  liftFloor === f
                    ? "bg-amber-400 text-slate-950"
                    : "bg-slate-800 text-white"
                }`}
              >
                {f}F
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={phase !== "play" || !firstParcelCat}
            onClick={() =>
              firstParcelCat && sliceOutToSide(firstParcelCat.id, "right")
            }
            className="cursor-pointer rounded-xl bg-sky-500/20 px-3 py-2 text-xs font-black text-sky-200 ring-1 ring-sky-400/50 disabled:opacity-40"
          >
            02호 하차 ▶
          </button>
        </div>
      </div>

      {/* 드래그 플로팅 고양이 */}
      {drag && (
        <div
          style={{
            left: drag.clientX,
            top: drag.clientY,
            transform: "translate(-50%, -50%) scale(1.2)",
          }}
          className="pointer-events-none fixed z-[60] flex flex-col items-center drop-shadow-2xl"
        >
          <div className="rounded-xl bg-slate-950/95 p-1 ring-2 ring-amber-400">
            <ParcelPixelCat
              skin={drag.skin}
              hasParcel={drag.hasParcel}
              size={48}
            />
          </div>
          <span className="mt-1 rounded-full bg-slate-950/95 px-2.5 py-0.5 text-xs font-black text-amber-300">
            {drag.dx <= -32
              ? "◀ 01호 하차"
              : drag.dx >= 32
                ? "02호 하차 ▶"
                : "좌/우로 밀기"}
          </span>
        </div>
      )}

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-amber-400/40 bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center gap-3">
              <ParcelPixelCat skin={SKINS[0]} hasParcel size={52} />
              <div>
                <span className="inline-block rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                  중앙 승강기 · 슬라이스 배송
                </span>
                <h2 className="mt-1 text-lg font-black">관악 냥이 층간배송</h2>
              </div>
            </div>
            <ul className="mt-3 space-y-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs sm:text-sm text-slate-200">
              <li>
                • <strong>1F 로비</strong>에서 택배 냥이를 눌러 태웁니다.
              </li>
              <li>
                • 층 버튼(1~5F)으로 이동 후 냥이를 <strong>좌/우로 밀어</strong>{" "}
                내립니다.
              </li>
              <li>
                • 빈손 냥이를 다시 태워 <strong>1F</strong>로 내려주면 왕복
                완료!
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={dontShowGuide}
                onChange={(e) => setDontShowGuide(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              <span>다음부터 시작 시 자동으로 닫기</span>
            </label>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full cursor-pointer rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 배송 시작 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
