"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type ItemKind = "triangle" | "milk" | "ramen" | "churu" | "tuna" | "snack";
type VisitorStage = "entering" | "shopping" | "queuing" | "paying" | "leaving";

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

interface MartItem {
  id: number;
  kind: ItemKind;
  name: string;
  price: number;
  isOnePlusOne: boolean;
  scannedCount: number; // 0, 1, 2
}

interface ShelfSpot {
  id: string;
  kind: ItemKind;
  name: string;
  price: number;
  x: number; // 0..100 (%)
  y: number; // 0..100 (%)
}

interface VisitorCat {
  id: number;
  skin: ShareSkin;
  stage: VisitorStage;
  x: number; // 0..100 (%)
  y: number; // 0..100 (%)
  targetX: number;
  targetY: number;
  flipX: boolean;
  shopTimer: number;
  needsBag: boolean;
  bagGiven: boolean;
  items: MartItem[];
  queueSlot: number;
}

interface FloatPop {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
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

// SVG 진열대(640x420)와 정확히 일치하는 퍼센트 좌표
const SHELVES: readonly ShelfSpot[] = [
  { id: "s1", kind: "triangle", name: "삼각김밥", price: 1400, x: 24, y: 30 },
  { id: "s2", kind: "milk", name: "바나나우유", price: 1800, x: 50, y: 30 },
  { id: "s3", kind: "ramen", name: "컵라면", price: 1600, x: 76, y: 30 },
  { id: "s4", kind: "churu", name: "츄르팩", price: 2500, x: 24, y: 53 },
  { id: "s5", kind: "tuna", name: "참치캔", price: 2200, x: 50, y: 53 },
  { id: "s6", kind: "snack", name: "고양이칩", price: 1700, x: 76, y: 53 },
];

const QUEUE_COORDS: readonly { x: number; y: number }[] = [
  { x: 52, y: 80 },
  { x: 37, y: 82 },
  { x: 23, y: 82 },
];

const ROUND_SEC = 85;
const MAX_VISITORS = 5;
const BEST_KEY = "cat_mart_cyworld_best_v2";
const GUIDE_HIDE_KEY = "cat_mart_cyworld_hide_guide_v2";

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

function PixelCatSprite({
  skin,
  flipX = false,
  size = 46,
  bob = false,
}: {
  skin: ShareSkin;
  flipX?: boolean;
  size?: number;
  bob?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scale = Math.max(2, Math.floor(size / 15));
    const ox = Math.floor((canvas.width - 14 * scale) / 2);
    const oy = Math.floor((canvas.height - 13 * scale) / 2);
    drawPixelMatrix(ctx, CAT_MATRIX_IDLE, skin.colors, ox, oy, scale, flipX);
  }, [skin, flipX, size]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className={`shrink-0 ${bob ? "animate-bounce" : ""}`}
      role="img"
      aria-label={`${skin.name} 손님`}
    />
  );
}

/** 노-이모지 SVG: 시계 */
function ClockIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M12 7v5l3.5 2"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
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

/** 노-이모지 SVG: 비닐봉투 */
function BagIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M9 11V8a7 7 0 0 1 14 0v3"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M6 11h20l-1.5 16a2 2 0 0 1-2 1.8h-13a2 2 0 0 1-2-1.8L6 11Z"
        fill="#E0F2FE"
        stroke="#0284C7"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M11 17h10"
        stroke="#38BDF8"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 노-이모지 SVG: 편의점 상품 6종 (진열대·말풍선·바구니 공용) */
function MiniItemSvg({ kind, size = 28 }: { kind: ItemKind; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      {kind === "triangle" && (
        <g>
          <path
            d="M32 10L54 50H10L32 10Z"
            fill="#0F172A"
            stroke="#475569"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 18L47 46H17L32 18Z" fill="#F8FAFC" />
          <rect x="27" y="34" width="10" height="8" rx="2" fill="#FB923C" />
          <rect x="28" y="10" width="8" height="7" rx="1.5" fill="#EF4444" />
        </g>
      )}
      {kind === "milk" && (
        <g>
          <rect
            x="20"
            y="14"
            width="24"
            height="39"
            rx="7"
            fill="#FEF08A"
            stroke="#A16207"
            strokeWidth="2.5"
          />
          <rect x="22" y="28" width="20" height="12" fill="#FACC15" />
          <rect
            x="24"
            y="8"
            width="16"
            height="7"
            rx="2.5"
            fill="#22C55E"
            stroke="#15803D"
            strokeWidth="1.8"
          />
          <circle cx="32" cy="34" r="4" fill="#FFFFFF" opacity="0.85" />
        </g>
      )}
      {kind === "ramen" && (
        <g>
          <path
            d="M14 22h36l-4 31H18l-4-31Z"
            fill="#EF4444"
            stroke="#991B1B"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect
            x="11"
            y="16"
            width="42"
            height="8"
            rx="4"
            fill="#FDE68A"
            stroke="#92400E"
            strokeWidth="2"
          />
          <rect x="20" y="30" width="24" height="13" rx="3" fill="#FFF7ED" />
          <path
            d="M24 36.5c2.5-2.5 4 2.5 6.5 0s4 2.5 6.5 0"
            stroke="#EA580C"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      )}
      {kind === "churu" && (
        <g>
          <rect
            x="18"
            y="9"
            width="28"
            height="46"
            rx="8"
            fill="#FB7185"
            stroke="#9F1239"
            strokeWidth="2.5"
          />
          <rect x="22" y="22" width="20" height="20" rx="5" fill="#FFF1F2" />
          <circle cx="32" cy="32" r="6.5" fill="#F59E0B" />
          <rect x="25" y="13" width="14" height="4" rx="2" fill="#FDE047" />
        </g>
      )}
      {kind === "tuna" && (
        <g>
          <ellipse
            cx="32"
            cy="20"
            rx="19"
            ry="7"
            fill="#CBD5E1"
            stroke="#475569"
            strokeWidth="2"
          />
          <rect
            x="13"
            y="20"
            width="38"
            height="26"
            fill="#38BDF8"
            stroke="#0369A1"
            strokeWidth="2.2"
          />
          <ellipse
            cx="32"
            cy="46"
            rx="19"
            ry="7"
            fill="#0284C7"
            stroke="#0369A1"
            strokeWidth="2.2"
          />
          <rect x="19" y="27" width="26" height="11" rx="3" fill="#FFFFFF" />
          <path
            d="M24 32.5h16"
            stroke="#0284C7"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      )}
      {kind === "snack" && (
        <g>
          <path
            d="M18 11h28l3 43H15l3-43Z"
            fill="#A855F7"
            stroke="#6B21A8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="22" y="23" width="20" height="19" rx="4" fill="#FDE047" />
          <circle cx="28" cy="32" r="2.3" fill="#EA580C" />
          <circle cx="36" cy="29" r="2.3" fill="#EA580C" />
          <circle cx="35" cy="36" r="2" fill="#EA580C" />
        </g>
      )}
    </svg>
  );
}

/** 사이월드 미니룸 감성 편의점 배경 SVG */
function CyworldMartRoomSvg() {
  const uid = useId().replace(/:/g, "");
  const wallGrad = `mart-wall-${uid}`;
  return (
    <svg
      viewBox="0 0 640 420"
      className="pointer-events-none block h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={wallGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
      </defs>

      {/* 뒷벽 & 야경 창문 */}
      <rect width="640" height="420" fill={`url(#${wallGrad})`} />
      <rect
        x="28"
        y="16"
        width="150"
        height="68"
        rx="10"
        fill="#090D1F"
        stroke="#A5B4FC"
        strokeWidth="2.5"
      />
      <circle cx="148" cy="40" r="9" fill="#FEF08A" opacity="0.9" />
      <rect
        x="200"
        y="18"
        width="240"
        height="34"
        rx="10"
        fill="#0F172A"
        stroke="#34D399"
        strokeWidth="2.5"
      />
      <text
        x="320"
        y="40"
        textAnchor="middle"
        fill="#A7F3D0"
        fontSize="14"
        fontWeight="900"
      >
        SILLIM CAT MART · 24H
      </text>
      <rect
        x="462"
        y="16"
        width="150"
        height="68"
        rx="10"
        fill="#090D1F"
        stroke="#A5B4FC"
        strokeWidth="2.5"
      />
      <circle cx="492" cy="44" r="6" fill="#F472B6" opacity="0.85" />

      {/* 미니룸 바닥 (체커보드 타일) */}
      <polygon points="0,128 640,128 640,420 0,420" fill="#1E293B" />
      {Array.from({ length: 8 }).map((_, row) =>
        Array.from({ length: 12 }).map((__, col) => {
          const isAlt = (row + col) % 2 === 0;
          return (
            <rect
              key={`${row}-${col}`}
              x={col * 54}
              y={132 + row * 36}
              width="54"
              height="36"
              fill={isAlt ? "#273549" : "#1F2937"}
              stroke="#334155"
              strokeWidth="0.8"
            />
          );
        }),
      )}

      {/* 입구 도어 (좌측) */}
      <rect
        x="14"
        y="96"
        width="66"
        height="38"
        rx="6"
        fill="#0EA5E9"
        opacity="0.25"
        stroke="#7DD3FC"
        strokeWidth="2"
      />
      <text
        x="47"
        y="119"
        textAnchor="middle"
        fill="#E0F2FE"
        fontSize="11"
        fontWeight="800"
      >
        IN
      </text>

      {/* 출구 도어 (우측) */}
      <rect
        x="560"
        y="96"
        width="66"
        height="38"
        rx="6"
        fill="#34D399"
        opacity="0.25"
        stroke="#6EE7B7"
        strokeWidth="2"
      />
      <text
        x="593"
        y="119"
        textAnchor="middle"
        fill="#D1FAE5"
        fontSize="11"
        fontWeight="800"
      >
        OUT
      </text>

      {/* 계산대 POS 카운터 */}
      <rect
        x="330"
        y="346"
        width="246"
        height="58"
        rx="14"
        fill="#0F172A"
        stroke="#34D399"
        strokeWidth="3"
      />
      <rect
        x="366"
        y="324"
        width="62"
        height="24"
        rx="6"
        fill="#334155"
        stroke="#A7F3D0"
        strokeWidth="2"
      />
      <text
        x="453"
        y="381"
        textAnchor="middle"
        fill="#6EE7B7"
        fontSize="14"
        fontWeight="900"
      >
        POS COUNTER
      </text>
    </svg>
  );
}

/** 바코드 레이저 바 */
function BarcodeLaserBar({ laserPos }: { laserPos: number }) {
  const pct = Math.max(4, Math.min(96, laserPos * 100));
  return (
    <div className="relative h-12 w-full overflow-hidden rounded-xl border border-slate-600 bg-slate-100">
      <div
        style={{ left: "31%", width: "38%" }}
        className="absolute inset-y-0 bg-amber-300/60"
      />
      <div
        style={{ left: "41%", width: "18%" }}
        className="absolute inset-y-0 bg-emerald-400/80"
      />
      <div className="flex h-full items-center justify-between px-3 opacity-85">
        {Array.from({ length: 28 }).map((_, i) => (
          <span
            key={i}
            style={{ width: i % 3 === 0 ? 4 : 2 }}
            className="h-8 bg-slate-900"
          />
        ))}
      </div>
      <div
        style={{ left: `${pct}%` }}
        className="absolute inset-y-0 w-1 -translate-x-1/2 bg-rose-500 shadow-[0_0_10px_#f43f5e]"
      />
    </div>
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

function createVisitor(
  id: number,
  seed: number,
  useRandom: boolean,
): VisitorCat {
  const skin = SKINS[pickIdx(SKINS.length, seed * 3 + id, useRandom)];
  const count = 1 + pickIdx(3, seed + id, useRandom);
  const items: MartItem[] = [];
  for (let i = 0; i < count; i++) {
    const spot =
      SHELVES[pickIdx(SHELVES.length, seed * 5 + i * 7 + id, useRandom)];
    items.push({
      id: id * 10 + i,
      kind: spot.kind,
      name: spot.name,
      price: spot.price,
      isOnePlusOne: pickIdx(4, seed + i + id, useRandom) === 0,
      scannedCount: 0,
    });
  }
  const firstSpot = SHELVES.find((s) => s.kind === items[0].kind) ?? SHELVES[0];
  return {
    id,
    skin,
    stage: "entering",
    x: 8,
    y: 34,
    targetX: firstSpot.x,
    targetY: firstSpot.y + 10,
    flipX: false,
    shopTimer: 1.8,
    needsBag: pickIdx(3, seed * 2 + id, useRandom) === 0,
    bagGiven: false,
    items,
    queueSlot: -1,
  };
}

export default function CatMartRush() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [visitors, setVisitors] = useState<VisitorCat[]>(() => [
    createVisitor(1, 2, false),
  ]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [laserPos, setLaserPos] = useState(0.5);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [served, setServed] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [toast, setToast] = useState<string | null>(null);
  const [pop, setPop] = useState<FloatPop | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const phaseRef = useRef<Phase>("title");
  const visitorsRef = useRef<VisitorCat[]>(visitors);
  const laserRef = useRef(0.5);
  const laserDirRef = useRef<1 | -1>(1);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const servedRef = useRef(0);
  const nextIdRef = useRef(20);
  const spawnTimerRef = useRef(1.2);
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

    const initial = [
      createVisitor(nextIdRef.current++, 3, true),
      createVisitor(nextIdRef.current++, 9, true),
    ];
    if (active) {
      visitorsRef.current = initial;
      setVisitors(initial);
    }

    return () => {
      active = false;
      if (toastTimerRef.current !== null)
        window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const playBeep = useCallback(
    (
      freq: number,
      duration = 0.07,
      type: OscillatorType = "triangle",
      peak = 0.07,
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
    }, 1250);
  }, []);

  const finishGame = useCallback(() => {
    phaseRef.current = "over";
    setPhase("over");
    setBest((prev) => {
      const next = Math.max(prev, scoreRef.current);
      try {
        window.localStorage.setItem(BEST_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
    playBeep(180, 0.24, "sawtooth", 0.09);
  }, [playBeep]);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore
    }

    const first = [
      createVisitor(nextIdRef.current++, 11, true),
      createVisitor(nextIdRef.current++, 17, true),
    ];
    visitorsRef.current = first;
    scoreRef.current = 0;
    comboRef.current = 0;
    servedRef.current = 0;
    spawnTimerRef.current = 2.6;
    laserRef.current = 0.2;
    laserDirRef.current = 1;

    setVisitors(first);
    setSelectedId(null);
    setScore(0);
    setCombo(0);
    setServed(0);
    setTimeLeft(ROUND_SEC);
    setPop(null);
    setToast(
      "진열대의 SVG 상품을 담은 냥이들이 계산대로 오면 클릭해 스캔하세요!",
    );
    setShowGuideModal(false);
    phaseRef.current = "play";
    setPhase("play");
    playBeep(880, 0.08, "triangle", 0.09);
  }, [dontShowGuide, playBeep]);

  useEffect(() => {
    if (phase !== "play") return;
    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const speed = 0.92 + Math.min(0.6, comboRef.current * 0.04);
      let nextLaser = laserRef.current + laserDirRef.current * speed * dt;
      if (nextLaser >= 1) {
        nextLaser = 1;
        laserDirRef.current = -1;
      } else if (nextLaser <= 0) {
        nextLaser = 0;
        laserDirRef.current = 1;
      }
      laserRef.current = nextLaser;
      setLaserPos(nextLaser);

      spawnTimerRef.current -= dt;
      let list = visitorsRef.current.map((v) => ({ ...v }));
      if (spawnTimerRef.current <= 0 && list.length < MAX_VISITORS) {
        list.push(
          createVisitor(nextIdRef.current++, nextIdRef.current * 5, true),
        );
        spawnTimerRef.current = 3.4;
      }

      const queueCats = list.filter(
        (v) => v.stage === "queuing" || v.stage === "paying",
      );
      queueCats.forEach((v, idx) => {
        v.queueSlot = idx;
        v.stage = idx === 0 ? "paying" : "queuing";
        const coord = QUEUE_COORDS[Math.min(idx, QUEUE_COORDS.length - 1)];
        v.targetX = coord.x;
        v.targetY = coord.y;
      });

      const moveSpeed = 24;
      const kept: VisitorCat[] = [];

      for (const v of list) {
        const dx = v.targetX - v.x;
        const dy = v.targetY - v.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 1.2) {
          v.flipX = dx < 0;
          const stepDist = Math.min(dist, moveSpeed * dt);
          v.x += (dx / dist) * stepDist;
          v.y += (dy / dist) * stepDist;
        } else if (v.stage === "entering") {
          v.stage = "shopping";
          v.shopTimer = 1.6;
        } else if (v.stage === "shopping") {
          v.shopTimer -= dt;
          if (v.shopTimer <= 0) {
            v.stage = "queuing";
          }
        } else if (v.stage === "leaving") {
          continue;
        }
        kept.push(v);
      }

      visitorsRef.current = kept;
      setVisitors(kept);

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase]);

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
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finishGame, phase]);

  const activePayingCustomer =
    visitors.find((v) => v.stage === "paying") ??
    visitors.find((v) => v.id === selectedId) ??
    null;

  const scanItem = useCallback(
    (visitorId: number, itemId: number) => {
      if (phaseRef.current !== "play") return;
      const idx = visitorsRef.current.findIndex((v) => v.id === visitorId);
      if (idx === -1) return;
      const v = visitorsRef.current[idx];
      if (v.stage !== "paying" && v.stage !== "queuing") {
        showToast("아직 진열대에서 물건을 고르는 중이에요!");
        return;
      }

      const item = v.items.find((it) => it.id === itemId);
      if (!item) return;
      const needCount = item.isOnePlusOne ? 2 : 1;
      if (item.scannedCount >= needCount) return;

      const dist = Math.abs(laserRef.current - 0.5);
      const isPerfect = dist <= 0.1;
      const isGood = dist <= 0.21;

      if (!isPerfect && !isGood) {
        comboRef.current = 0;
        setCombo(0);
        scoreRef.current = Math.max(0, scoreRef.current - 25);
        setScore(scoreRef.current);
        setPop({
          id: nextIdRef.current++,
          x: v.x,
          y: v.y - 12,
          text: "MISS -25",
          color: "text-rose-400",
          life: 1,
        });
        showToast("레이저가 초록 존을 벗어났어요!");
        playBeep(200, 0.11, "sawtooth", 0.08);
        return;
      }

      comboRef.current += 1;
      const gained =
        (isPerfect ? 160 : 100) + Math.min(160, (comboRef.current - 1) * 15);
      scoreRef.current += gained;
      setCombo(comboRef.current);
      setScore(scoreRef.current);
      setPop({
        id: nextIdRef.current++,
        x: v.x,
        y: v.y - 14,
        text: isPerfect ? `PERFECT +${gained}` : `GOOD +${gained}`,
        color: isPerfect ? "text-emerald-300" : "text-amber-300",
        life: 1,
      });
      playBeep(isPerfect ? 1320 : 980, 0.07, "square", 0.06);

      const updatedItems = v.items.map((it) =>
        it.id === itemId ? { ...it, scannedCount: it.scannedCount + 1 } : it,
      );
      const updatedVisitor: VisitorCat = { ...v, items: updatedItems };

      const allItemsDone = updatedItems.every(
        (it) => it.scannedCount >= (it.isOnePlusOne ? 2 : 1),
      );
      if (allItemsDone && (!v.needsBag || v.bagGiven)) {
        updatedVisitor.stage = "leaving";
        updatedVisitor.targetX = 94;
        updatedVisitor.targetY = 34;
        servedRef.current += 1;
        setServed(servedRef.current);
        showToast(`${v.skin.name} 계산 완료! 퇴장합니다.`);
      } else if (allItemsDone && v.needsBag) {
        showToast("봉투 요청 손님! 아래 봉투 버튼을 눌러주세요.");
      }

      const nextList = visitorsRef.current.map((itemV) =>
        itemV.id === visitorId ? updatedVisitor : itemV,
      );
      visitorsRef.current = nextList;
      setVisitors(nextList);
    },
    [playBeep, showToast],
  );

  const handleBag = useCallback(() => {
    if (phaseRef.current !== "play") return;
    const paying = visitorsRef.current.find((v) => v.stage === "paying");
    if (!paying) return;
    if (!paying.needsBag || paying.bagGiven) {
      showToast("봉투를 요청하지 않은 손님이에요!");
      return;
    }

    scoreRef.current += 80;
    setScore(scoreRef.current);
    setPop({
      id: nextIdRef.current++,
      x: paying.x,
      y: paying.y - 14,
      text: "BAG +80",
      color: "text-sky-300",
      life: 1,
    });
    playBeep(780, 0.08, "triangle", 0.08);

    const allItemsDone = paying.items.every(
      (it) => it.scannedCount >= (it.isOnePlusOne ? 2 : 1),
    );
    const updated: VisitorCat = {
      ...paying,
      bagGiven: true,
      ...(allItemsDone ? { stage: "leaving", targetX: 94, targetY: 34 } : {}),
    };
    if (allItemsDone) {
      servedRef.current += 1;
      setServed(servedRef.current);
      showToast("봉투까지 완료! 손님이 퇴장합니다.");
    }

    const nextList = visitorsRef.current.map((v) =>
      v.id === paying.id ? updated : v,
    );
    visitorsRef.current = nextList;
    setVisitors(nextList);
  }, [playBeep, showToast]);

  const handleQuickScan = useCallback(() => {
    const target = activePayingCustomer;
    if (!target) return;
    const nextItem = target.items.find(
      (it) => it.scannedCount < (it.isOnePlusOne ? 2 : 1),
    );
    if (nextItem) scanItem(target.id, nextItem.id);
    else if (target.needsBag && !target.bagGiven) handleBag();
  }, [activePayingCustomer, handleBag, scanItem]);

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

      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        handleQuickScan();
      } else if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        handleBag();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleBag, handleQuickScan, showGuideModal, startGame]);

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-[#0B1021] px-2.5 py-3 text-white select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[640px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-400/30 bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-bold">
        <span className="flex items-center gap-1 text-amber-200">
          <ClockIcon className="h-4 w-4" />
          {timeLeft}s
        </span>
        <span className="text-base font-black text-amber-300">{score}점</span>
        <span className="text-emerald-300">
          {combo >= 2 ? `${combo} COMBO` : `퇴장 ${served}`}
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
            aria-label="효과음 전환"
            className="cursor-pointer rounded-lg bg-indigo-500/25 p-1.5 text-indigo-200"
          >
            <SoundIcon on={soundOn} className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 사이월드 미니룸 편의점 스테이지 */}
      <div className="relative aspect-[640/420] min-h-[340px] w-full max-w-[640px] overflow-hidden rounded-3xl border-2 border-indigo-400/40 shadow-2xl">
        <CyworldMartRoomSvg />

        {/* 진열대 6칸 실제 SVG 상품 그림 디스플레이 */}
        {SHELVES.map((shelf) => (
          <div
            key={shelf.id}
            style={{
              left: `${shelf.x}%`,
              top: `${shelf.y}%`,
              transform: "translate(-50%, -50%)",
            }}
            className="pointer-events-none absolute z-10 flex w-[23%] flex-col items-center rounded-xl border border-amber-400/45 bg-slate-950/90 px-1.5 py-1 shadow-md"
          >
            <div className="flex items-center justify-center gap-0.5">
              <MiniItemSvg kind={shelf.kind} size={26} />
              <MiniItemSvg kind={shelf.kind} size={26} />
            </div>
            <div className="mt-0.5 flex w-full items-center justify-between px-1 text-[9px] sm:text-[10px] font-black text-amber-200">
              <span className="truncate">{shelf.name}</span>
              <span className="text-emerald-300">
                {(shelf.price / 1000).toFixed(1)}k
              </span>
            </div>
          </div>
        ))}

        {/* 이동하는 냥이 손님들 + 고르는 상품 SVG 말풍선 */}
        {visitors.map((v) => {
          const isPaying = v.stage === "paying";
          const pickingItem = v.items[0];
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setSelectedId(v.id)}
              style={{
                left: `${v.x}%`,
                top: `${v.y}%`,
                transform: "translate(-50%, -50%)",
              }}
              className={`absolute z-20 flex cursor-pointer flex-col items-center rounded-2xl px-1.5 py-1 transition-shadow ${
                isPaying
                  ? "bg-slate-950/90 ring-2 ring-emerald-400 shadow-lg"
                  : "bg-slate-950/75 ring-1 ring-amber-300/45"
              }`}
            >
              {/* 쇼핑 중일 때 머리 위 상품 SVG 말풍선 */}
              {v.stage === "shopping" && pickingItem && (
                <div className="absolute -top-7 flex items-center gap-0.5 rounded-full border border-amber-300/80 bg-white px-1.5 py-0.5 shadow-md">
                  <MiniItemSvg kind={pickingItem.kind} size={18} />
                </div>
              )}
              <div className="flex items-center gap-0.5">
                <PixelCatSprite
                  skin={v.skin}
                  flipX={v.flipX}
                  size={36}
                  bob={v.stage === "entering" || v.stage === "leaving"}
                />
                <span className="rounded-md bg-rose-500 px-1 py-0.5 text-[10px] font-black text-white">
                  {v.items.length}
                </span>
              </div>
              <span className="text-[10px] font-black text-amber-200">
                {v.stage === "shopping"
                  ? "담는 중"
                  : v.stage === "paying"
                    ? "계산대"
                    : v.stage === "leaving"
                      ? "바이"
                      : "줄서기"}
              </span>
            </button>
          );
        })}

        {/* 플로팅 판정 */}
        {pop && (
          <div
            style={{
              left: `${pop.x}%`,
              top: `${pop.y}%`,
              transform: "translate(-50%, -50%)",
            }}
            className={`pointer-events-none absolute z-30 rounded-full bg-slate-950/95 px-2.5 py-0.5 text-xs font-black ${pop.color}`}
          >
            {pop.text}
          </div>
        )}

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-slate-950/88 p-5 text-center backdrop-blur-xs">
            <PixelCatSprite skin={SKINS[0]} size={64} />
            <div className="text-xl font-black">신림동 냥이 편의점 미니룸</div>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-emerald-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-emerald-300"
            >
              영업 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-slate-950/92 p-5 text-center backdrop-blur-xs">
            <PixelCatSprite skin={SKINS[2]} size={64} />
            <div className="text-2xl font-black">영업 종료!</div>
            <p className="text-sm text-slate-300">
              퇴장 손님 {served}명 · 최종 {score}점 · 최고{" "}
              {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-emerald-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-emerald-300"
            >
              다시 영업 (R)
            </button>
          </div>
        )}
      </div>

      {/* 계산대 바구니 & 개별 물건 클릭 스캔 패널 */}
      <div className="flex w-full max-w-[640px] flex-col gap-2.5 rounded-2xl border border-slate-700 bg-slate-900 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs sm:text-sm font-black text-emerald-300">
            {activePayingCustomer
              ? `${activePayingCustomer.skin.name} 바구니 (물건을 눌러 바코드 스캔)`
              : "손님이 계산대로 걸어오고 있어요…"}
          </div>
          {activePayingCustomer?.needsBag && !activePayingCustomer.bagGiven && (
            <button
              type="button"
              onClick={handleBag}
              className="flex cursor-pointer items-center gap-1 rounded-xl bg-sky-400 px-3 py-1.5 text-xs font-black text-slate-950"
            >
              <BagIcon className="h-4 w-4" />
              봉투 (B)
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {activePayingCustomer?.items.map((item) => {
            const need = item.isOnePlusOne ? 2 : 1;
            const done = item.scannedCount >= need;
            return (
              <button
                key={item.id}
                type="button"
                disabled={phase !== "play" || done}
                onClick={() => scanItem(activePayingCustomer.id, item.id)}
                className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border p-2 text-xs transition ${
                  done
                    ? "border-emerald-500/40 bg-emerald-950/40 opacity-55"
                    : "border-amber-400/70 bg-slate-950 hover:border-emerald-400 active:scale-95"
                }`}
              >
                <MiniItemSvg kind={item.kind} size={32} />
                <span className="line-clamp-1 font-bold text-white">
                  {item.name}
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                  {item.isOnePlusOne
                    ? `1+1 ${item.scannedCount}/2`
                    : done
                      ? "완료"
                      : "스캔"}
                </span>
              </button>
            );
          })}
        </div>

        <BarcodeLaserBar laserPos={laserPos} />

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-200">
            {toast ?? "초록 존에서 물건 클릭 또는 SPACE"}
          </span>
          <button
            type="button"
            disabled={phase !== "play" || !activePayingCustomer}
            onClick={handleQuickScan}
            className="cursor-pointer rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-emerald-300 disabled:opacity-45"
          >
            바로 스캔 (SPACE)
          </button>
        </div>
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-indigo-400/40 bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center gap-3">
              <PixelCatSprite skin={SKINS[0]} size={54} />
              <div>
                <span className="inline-block rounded-full bg-indigo-500/25 px-2.5 py-0.5 text-xs font-bold text-indigo-200">
                  사이월드 미니룸 · 자율 이동
                </span>
                <h2 className="mt-1 text-lg font-black">신림동 냥이 편의점</h2>
              </div>
            </div>
            <ul className="mt-3 space-y-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs sm:text-sm text-slate-200">
              <li>
                • 냥이들이 진열대의 <strong>SVG 상품</strong>을 담고 계산대로
                걸어옵니다.
              </li>
              <li>
                • 레이저가 <strong>초록 존</strong>을 지날 때 바구니의{" "}
                <strong>물건을 클릭</strong>하세요.
              </li>
              <li>
                • <strong>1+1</strong>은 2번, <strong>봉투 요청</strong>은 봉투
                버튼 후 퇴장합니다.
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={dontShowGuide}
                onChange={(e) => setDontShowGuide(e.target.checked)}
                className="h-4 w-4 accent-emerald-400"
              />
              <span>다음부터 시작 시 자동으로 닫기</span>
            </label>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full cursor-pointer rounded-2xl bg-emerald-400 py-3 text-sm font-black text-slate-950 hover:bg-emerald-300"
            >
              영업 시작 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
