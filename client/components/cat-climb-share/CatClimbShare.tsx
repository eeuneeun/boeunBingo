"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type RoomId = "sun" | "kitchen" | "attic";

interface PixelPalette {
  o: string; // 외곽선
  b: string; // 몸통
  a: string; // 귀/무늬 포인트
  e: string; // 눈
  c: string; // 볼터치/하이라이트
}

interface ShareSkin {
  id: string;
  name: string;
  colors: PixelPalette;
}

interface QueueCat {
  id: number;
  skin: ShareSkin;
  favRoom: RoomId;
}

interface RoamingCat {
  id: number;
  skin: ShareSkin;
  favRoom: RoomId;
  room: RoomId;
  x: number; // 0..1 (하우스 전체 기준)
  y: number; // 0..1 (하우스 전체 기준)
  tx: number;
  ty: number;
  facing: -1 | 1;
  bobSeed: number;
  happyTimer: number;
  matched: boolean;
}

interface DragState {
  source: "queue" | "house";
  catId: number;
  skin: ShareSkin;
  favRoom: RoomId;
  clientX: number;
  clientY: number;
  hoverRoom: RoomId | null;
}

interface Sparkle {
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

const ROOMS: {
  id: RoomId;
  label: string;
  keyHint: string;
  perk: string;
  bounds: { x0: number; x1: number; y0: number; y1: number };
  floorY0: number;
  floorY1: number;
}[] = [
  {
    id: "sun",
    label: "햇살 창가",
    keyHint: "1",
    perk: "광합성 · 콤보 유지",
    bounds: { x0: 0.015, x1: 0.33, y0: 0.08, y1: 0.96 },
    floorY0: 0.54,
    floorY1: 0.89,
  },
  {
    id: "kitchen",
    label: "츄르 주방",
    keyHint: "2",
    perk: "간식 보너스 +35",
    bounds: { x0: 0.342, x1: 0.658, y0: 0.08, y1: 0.96 },
    floorY0: 0.55,
    floorY1: 0.89,
  },
  {
    id: "attic",
    label: "캣닢 다락",
    keyHint: "3",
    perk: "활력 · 점수 배율",
    bounds: { x0: 0.67, x1: 0.985, y0: 0.08, y1: 0.96 },
    floorY0: 0.54,
    floorY1: 0.89,
  },
];

const SHARE_SKINS: readonly ShareSkin[] = [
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

const ROUND_SEC = 75;
const BEST_KEY = "cat_climb_share_best_v3";
const GUIDE_HIDE_KEY = "cat_climb_share_hide_guide_v3";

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

function ClimbPixelCat({
  skin,
  dizzy = false,
  flipX = false,
  size = 48,
}: {
  skin: ShareSkin;
  dizzy?: boolean;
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

    if (dizzy) {
      drawPixelMatrix(ctx, CAT_MATRIX_IDLE, skin.colors, 13, 18, 5, flipX);
      ctx.fillStyle = "#FFD166";
      ctx.fillRect(14, 10, 8, 8);
      ctx.fillRect(74, 14, 8, 8);
      ctx.fillStyle = "#FF7B6B";
      ctx.fillRect(44, 6, 8, 8);
    } else {
      const scale = Math.max(2, Math.floor(size / 16));
      const ox = Math.floor((canvas.width - 14 * scale) / 2);
      const oy = Math.floor((canvas.height - 13 * scale) / 2);
      drawPixelMatrix(ctx, CAT_MATRIX_IDLE, skin.colors, ox, oy, scale, flipX);
    }
  }, [skin, dizzy, flipX, size]);

  const canvasSize = dizzy ? 96 : size;
  return (
    <canvas
      ref={ref}
      width={canvasSize}
      height={canvasSize}
      className={dizzy ? "cc-dizzy shrink-0" : "cc-skinPreview shrink-0"}
      role="img"
      aria-label={`${skin.name} 도트 고양이`}
    />
  );
}

/** 싸이월드 미니룸 감성 3단 방 배경 SVG */
function MiniroomBackdrop({ hoverRoom }: { hoverRoom: RoomId | null }) {
  const uid = useId().replace(/:/g, "");
  const sunGlowId = `sun-glow-${uid}`;

  return (
    <svg
      viewBox="0 0 600 320"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={sunGlowId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* 전체 방 프레임 바닥 */}
      <rect width="600" height="320" fill="#2A1E17" />

      {/* ===== 1. 햇살 창가 (Left) ===== */}
      <g>
        {/* 뒷벽 */}
        <rect x="6" y="6" width="192" height="162" rx="10" fill="#FFF7E6" />
        {/* 벽지 스트라이프 */}
        {[30, 58, 86, 114, 142, 170].map((x) => (
          <line
            key={x}
            x1={x}
            y1="6"
            x2={x}
            y2="168"
            stroke="#FDE6C4"
            strokeWidth="6"
          />
        ))}
        {/* 몰딩 */}
        <rect x="6" y="158" width="192" height="10" fill="#E6C9A2" />
        {/* 마루 바닥 */}
        <rect x="6" y="168" width="192" height="146" rx="8" fill="#E8C291" />
        {[196, 224, 252, 280].map((y) => (
          <line
            key={y}
            x1="6"
            y1={y}
            x2="198"
            y2={y}
            stroke="#D4A670"
            strokeWidth="2"
          />
        ))}
        {/* 격자 창문 */}
        <rect
          x="44"
          y="28"
          width="116"
          height="92"
          rx="6"
          fill="#BAE6FD"
          stroke="#B47B46"
          strokeWidth="8"
        />
        <line
          x1="102"
          y1="28"
          x2="102"
          y2="120"
          stroke="#B47B46"
          strokeWidth="5"
        />
        <line
          x1="44"
          y1="74"
          x2="160"
          y2="74"
          stroke="#B47B46"
          strokeWidth="5"
        />
        {/* 창문 너머 구름 */}
        <circle cx="72" cy="54" r="10" fill="#FFFFFF" opacity="0.85" />
        <circle cx="84" cy="54" r="8" fill="#FFFFFF" opacity="0.85" />
        <circle cx="132" cy="96" r="9" fill="#FFFFFF" opacity="0.8" />
        {/* 햇살 줄기 */}
        <polygon
          points="48,120 156,120 194,250 18,250"
          fill={`url(#${sunGlowId})`}
        />
        {/* 화분 */}
        <rect x="24" y="132" width="22" height="24" rx="4" fill="#D97757" />
        <circle cx="35" cy="122" r="14" fill="#4ADE80" />
        <circle cx="24" cy="126" r="9" fill="#22C55E" />
        <circle cx="46" cy="126" r="9" fill="#22C55E" />
        {/* 원형 러그 & 방석 */}
        <ellipse
          cx="104"
          cy="238"
          rx="62"
          ry="30"
          fill="#FDE68A"
          stroke="#F59E0B"
          strokeWidth="3"
          strokeDasharray="6 4"
        />
        <ellipse
          cx="104"
          cy="238"
          rx="34"
          ry="16"
          fill="#FFFBEB"
          opacity="0.7"
        />
        <ellipse
          cx="164"
          cy="196"
          rx="22"
          ry="12"
          fill="#FDA4AF"
          stroke="#E11D48"
          strokeWidth="2"
        />
        {/* 드래그 하이라이트 */}
        {hoverRoom === "sun" && (
          <rect
            x="6"
            y="6"
            width="192"
            height="308"
            rx="10"
            fill="#FBBF24"
            opacity="0.18"
            stroke="#FDE047"
            strokeWidth="4"
          />
        )}
      </g>

      {/* ===== 2. 츄르 주방 (Center) ===== */}
      <g>
        {/* 뒷벽 */}
        <rect x="204" y="6" width="192" height="162" rx="10" fill="#FFF1F2" />
        {/* 타일 줄 */}
        {[92, 114, 136].map((y) => (
          <line
            key={y}
            x1="204"
            y1={y}
            x2="396"
            y2={y}
            stroke="#FECDD3"
            strokeWidth="1.5"
          />
        ))}
        {/* 체커보드 바닥 */}
        <rect x="204" y="168" width="192" height="146" rx="8" fill="#FFFBEB" />
        {Array.from({ length: 6 }).map((_, col) =>
          Array.from({ length: 4 }).map((__, row) => {
            if ((col + row) % 2 === 0) return null;
            return (
              <rect
                key={`tile-${col}-${row}`}
                x={204 + col * 32}
                y={168 + row * 36.5}
                width={32}
                height={36.5}
                fill="#FBCFE8"
                opacity="0.75"
              />
            );
          }),
        )}
        {/* 상부장 */}
        <rect
          x="218"
          y="24"
          width="106"
          height="44"
          rx="5"
          fill="#FDBA74"
          stroke="#9A3412"
          strokeWidth="2.5"
        />
        <line
          x1="271"
          y1="24"
          x2="271"
          y2="68"
          stroke="#9A3412"
          strokeWidth="2"
        />
        <circle cx="262" cy="48" r="3" fill="#7C2D12" />
        <circle cx="280" cy="48" r="3" fill="#7C2D12" />
        {/* 냉장고 */}
        <rect
          x="334"
          y="26"
          width="52"
          height="138"
          rx="6"
          fill="#E0F2FE"
          stroke="#0284C7"
          strokeWidth="2.5"
        />
        <line
          x1="334"
          y1="84"
          x2="386"
          y2="84"
          stroke="#0284C7"
          strokeWidth="2.5"
        />
        <rect x="342" y="54" width="5" height="20" rx="2" fill="#0369A1" />
        <rect x="342" y="96" width="5" height="26" rx="2" fill="#0369A1" />
        {/* 하부장 싱크대 */}
        <rect
          x="214"
          y="106"
          width="114"
          height="60"
          rx="4"
          fill="#FED7AA"
          stroke="#9A3412"
          strokeWidth="2.5"
        />
        <rect
          x="212"
          y="100"
          width="118"
          height="10"
          rx="3"
          fill="#FFFFFF"
          stroke="#9A3412"
          strokeWidth="2"
        />
        {/* 싱크대 츄르캔 & 수도꼭지 */}
        <path
          d="M266 100 L266 84 Q266 78 276 78"
          stroke="#64748B"
          strokeWidth="4"
          fill="none"
        />
        <rect
          x="228"
          y="88"
          width="18"
          height="14"
          rx="2"
          fill="#FB7185"
          stroke="#9F1239"
          strokeWidth="1.5"
        />
        <rect
          x="292"
          y="90"
          width="16"
          height="12"
          rx="2"
          fill="#FDE047"
          stroke="#854D0E"
          strokeWidth="1.5"
        />
        {/* 바닥 밥그릇·물그릇 매트 */}
        <rect
          x="252"
          y="218"
          width="96"
          height="38"
          rx="10"
          fill="#FDA4AF"
          opacity="0.65"
        />
        <ellipse
          cx="278"
          cy="237"
          rx="16"
          ry="10"
          fill="#FFFFFF"
          stroke="#F43F5E"
          strokeWidth="2.5"
        />
        <ellipse cx="278" cy="235" rx="10" ry="5" fill="#92400E" />
        <ellipse
          cx="322"
          cy="237"
          rx="16"
          ry="10"
          fill="#FFFFFF"
          stroke="#0EA5E9"
          strokeWidth="2.5"
        />
        <ellipse cx="322" cy="235" rx="10" ry="5" fill="#38BDF8" />
        {/* 드래그 하이라이트 */}
        {hoverRoom === "kitchen" && (
          <rect
            x="204"
            y="6"
            width="192"
            height="308"
            rx="10"
            fill="#FB7185"
            opacity="0.18"
            stroke="#FDA4AF"
            strokeWidth="4"
          />
        )}
      </g>

      {/* ===== 3. 캣닢 다락 (Right) ===== */}
      <g>
        {/* 뒷벽 */}
        <rect x="402" y="6" width="192" height="162" rx="10" fill="#ECFDF5" />
        {/* 삼각 다락 서까래 */}
        <polygon points="402,6 498,6 402,64" fill="#92400E" opacity="0.35" />
        <polygon points="594,6 498,6 594,64" fill="#92400E" opacity="0.35" />
        {/* 나무 패널 */}
        {[430, 462, 494, 526, 558].map((x) => (
          <line
            key={x}
            x1={x}
            y1="6"
            x2={x}
            y2="168"
            stroke="#D1FAE5"
            strokeWidth="2"
          />
        ))}
        {/* 몰딩 & 잔디/원목 바닥 */}
        <rect
          x="402"
          y="158"
          width="192"
          height="10"
          fill="#059669"
          opacity="0.35"
        />
        <rect x="402" y="168" width="192" height="146" rx="8" fill="#A7F3D0" />
        {/* 캣닢 러그 */}
        <rect
          x="424"
          y="206"
          width="148"
          height="72"
          rx="16"
          fill="#6EE7B7"
          stroke="#059669"
          strokeWidth="2.5"
          strokeDasharray="8 4"
        />
        {/* 둥근 다락 창 */}
        <circle
          cx="498"
          cy="52"
          r="26"
          fill="#FEF9C3"
          stroke="#92400E"
          strokeWidth="6"
        />
        <line
          x1="498"
          y1="26"
          x2="498"
          y2="78"
          stroke="#92400E"
          strokeWidth="3.5"
        />
        <line
          x1="472"
          y1="52"
          x2="524"
          y2="52"
          stroke="#92400E"
          strokeWidth="3.5"
        />
        {/* 다락 사다리 */}
        <line
          x1="422"
          y1="58"
          x2="422"
          y2="180"
          stroke="#92400E"
          strokeWidth="5"
        />
        <line
          x1="448"
          y1="58"
          x2="448"
          y2="180"
          stroke="#92400E"
          strokeWidth="5"
        />
        {[82, 108, 134, 160].map((y) => (
          <line
            key={y}
            x1="422"
            y1={y}
            x2="448"
            y2={y}
            stroke="#B45309"
            strokeWidth="4"
          />
        ))}
        {/* 미니 캣타워 */}
        <rect x="530" y="96" width="14" height="78" fill="#D97706" />
        <rect
          x="504"
          y="88"
          width="66"
          height="12"
          rx="5"
          fill="#FEF3C7"
          stroke="#B45309"
          strokeWidth="2"
        />
        <rect
          x="488"
          y="132"
          width="46"
          height="10"
          rx="5"
          fill="#FEF3C7"
          stroke="#B45309"
          strokeWidth="2"
        />
        <circle cx="538" cy="76" r="14" fill="#10B981" />
        <circle cx="552" cy="80" r="10" fill="#34D399" />
        {/* 드래그 하이라이트 */}
        {hoverRoom === "attic" && (
          <rect
            x="402"
            y="6"
            width="192"
            height="308"
            rx="10"
            fill="#34D399"
            opacity="0.2"
            stroke="#6EE7B7"
            strokeWidth="4"
          />
        )}
      </g>
    </svg>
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

function clampToRoom(
  roomId: RoomId,
  nx: number,
  ny: number,
): { x: number; y: number } {
  const r = ROOMS.find((item) => item.id === roomId) ?? ROOMS[0];
  return {
    x: Math.max(r.bounds.x0 + 0.055, Math.min(r.bounds.x1 - 0.055, nx)),
    y: Math.max(r.floorY0, Math.min(r.floorY1, ny)),
  };
}

function makeQueueCat(id: number, seed: number, useRandom: boolean): QueueCat {
  const skin =
    SHARE_SKINS[pickIdx(SHARE_SKINS.length, seed * 3 + id, useRandom)];
  const favRoom = ROOMS[pickIdx(ROOMS.length, seed * 5 + id, useRandom)].id;
  return { id, skin, favRoom };
}

export default function CatClimbShare() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [queue, setQueue] = useState<QueueCat[]>(() => [
    makeQueueCat(1, 1, false),
    makeQueueCat(2, 2, false),
    makeQueueCat(3, 3, false),
  ]);
  const [roaming, setRoaming] = useState<RoamingCat[]>([]);
  const [sparkles, setSparkles] = useState<Sparkle[]>([]);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const stageRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef<Phase>("title");
  const queueRef = useRef<QueueCat[]>(queue);
  const roamingRef = useRef<RoamingCat[]>([]);
  const dragRef = useRef<DragState | null>(null);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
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

    const clientQueue = [1, 2, 3].map((i) =>
      makeQueueCat(nextIdRef.current++, i * 7, true),
    );
    if (active) {
      queueRef.current = clientQueue;
      setQueue(clientQueue);
    }

    return () => {
      active = false;
      if (toastTimerRef.current !== null)
        window.clearTimeout(toastTimerRef.current);
    };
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
    }, 1250);
  }, []);

  const pushSparkle = useCallback((x: number, y: number, text: string) => {
    const id = nextIdRef.current++;
    setSparkles((prev) => [...prev.slice(-10), { id, x, y, text, life: 1 }]);
  }, []);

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

    const freshQueue = [1, 2, 3].map((i) =>
      makeQueueCat(nextIdRef.current++, i * 11, true),
    );
    const initialRoaming: RoamingCat[] = [
      {
        id: nextIdRef.current++,
        skin: SHARE_SKINS[0],
        favRoom: "sun",
        room: "sun",
        x: 0.17,
        y: 0.72,
        tx: 0.23,
        ty: 0.68,
        facing: 1,
        bobSeed: 0.4,
        happyTimer: 0,
        matched: true,
      },
      {
        id: nextIdRef.current++,
        skin: SHARE_SKINS[1],
        favRoom: "kitchen",
        room: "kitchen",
        x: 0.5,
        y: 0.74,
        tx: 0.44,
        ty: 0.66,
        facing: -1,
        bobSeed: 1.9,
        happyTimer: 0,
        matched: true,
      },
      {
        id: nextIdRef.current++,
        skin: SHARE_SKINS[3],
        favRoom: "attic",
        room: "attic",
        x: 0.82,
        y: 0.72,
        tx: 0.76,
        ty: 0.66,
        facing: -1,
        bobSeed: 1.2,
        happyTimer: 0,
        matched: true,
      },
    ];

    queueRef.current = freshQueue;
    roamingRef.current = initialRoaming;
    scoreRef.current = 0;
    comboRef.current = 0;

    setQueue(freshQueue);
    setRoaming(initialRoaming);
    setSparkles([]);
    setDrag(null);
    setScore(0);
    setCombo(0);
    setTimeLeft(ROUND_SEC);
    setToast("고양이를 원하는 방 바닥으로 드래그해 내려놓으세요!");
    setShowGuideModal(false);
    phaseRef.current = "play";
    setPhase("play");
    playTone(660, 0.08, "triangle", 0.1);
  }, [dontShowGuide, playTone]);

  const detectRoomAt = useCallback(
    (
      clientX: number,
      clientY: number,
    ): { room: RoomId | null; nx: number; ny: number } => {
      const el = stageRef.current;
      if (!el) return { room: null, nx: 0.5, ny: 0.5 };
      const rect = el.getBoundingClientRect();
      const nx = (clientX - rect.left) / Math.max(1, rect.width);
      const ny = (clientY - rect.top) / Math.max(1, rect.height);
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return { room: null, nx, ny };
      if (nx < 0.34) return { room: "sun", nx, ny };
      if (nx < 0.66) return { room: "kitchen", nx, ny };
      return { room: "attic", nx, ny };
    },
    [],
  );

  const commitDrop = useCallback(
    (d: DragState, room: RoomId, nx: number, ny: number) => {
      if (phaseRef.current !== "play") return;
      const clamped = clampToRoom(room, nx, ny);

      if (d.source === "queue") {
        const matched = d.favRoom === room;
        const perkBonus = room === "kitchen" ? 35 : room === "attic" ? 25 : 15;

        if (matched) {
          comboRef.current += 1;
          const gained =
            140 + perkBonus + Math.min(180, (comboRef.current - 1) * 30);
          scoreRef.current += gained;
          setCombo(comboRef.current);
          setScore(scoreRef.current);
          showToast(`찰떡 입주! +${gained}점`);
          pushSparkle(clamped.x, clamped.y - 0.1, `♥ +${gained}`);
          playTone(
            840 + Math.min(240, comboRef.current * 25),
            0.1,
            "triangle",
            0.1,
          );
        } else {
          comboRef.current = 0;
          setCombo(0);
          scoreRef.current = Math.max(0, scoreRef.current - 30);
          setScore(scoreRef.current);
          const favLabel = ROOMS.find((r) => r.id === d.favRoom)?.label ?? "";
          showToast(`${d.skin.name}는 ${favLabel}를 좋아해요! -30점`);
          pushSparkle(clamped.x, clamped.y - 0.1, "💨 -30");
          playTone(210, 0.13, "sawtooth", 0.09);
        }

        const nextTarget = clampToRoom(
          room,
          clamped.x + (matched ? 0.05 : -0.05),
          clamped.y - 0.04,
        );

        const nextRoaming: RoamingCat[] = [
          ...roamingRef.current.slice(-11),
          {
            id: d.catId,
            skin: d.skin,
            favRoom: d.favRoom,
            room,
            x: clamped.x,
            y: clamped.y,
            tx: nextTarget.x,
            ty: nextTarget.y,
            facing: 1,
            bobSeed: (d.catId % 7) * 0.8,
            happyTimer: matched ? 1.8 : 0,
            matched,
          },
        ];
        roamingRef.current = nextRoaming;
        setRoaming(nextRoaming);

        const filtered = queueRef.current.filter((q) => q.id !== d.catId);
        const replenished =
          filtered.length >= 3
            ? filtered
            : [
                ...filtered,
                makeQueueCat(nextIdRef.current++, nextIdRef.current * 5, true),
              ];
        queueRef.current = replenished;
        setQueue(replenished);
      } else {
        const updated = roamingRef.current.map((c) => {
          if (c.id !== d.catId) return c;
          const isNowMatch = c.favRoom === room;
          if (!c.matched && isNowMatch) {
            scoreRef.current += 90;
            setScore(scoreRef.current);
            pushSparkle(clamped.x, clamped.y - 0.1, "✨ +90");
            playTone(760, 0.08, "triangle", 0.08);
          }
          return {
            ...c,
            room,
            x: clamped.x,
            y: clamped.y,
            tx: clamped.x,
            ty: clamped.y,
            matched: isNowMatch,
            happyTimer: isNowMatch ? 1.2 : c.happyTimer,
          };
        });
        roamingRef.current = updated;
        setRoaming(updated);
      }
    },
    [playTone, pushSparkle, showToast],
  );

  // 포인터 드래그 전역 추적
  useEffect(() => {
    if (!drag) return;

    const onMove = (e: PointerEvent) => {
      const hit = detectRoomAt(e.clientX, e.clientY);
      setDrag((prev) =>
        prev
          ? {
              ...prev,
              clientX: e.clientX,
              clientY: e.clientY,
              hoverRoom: hit.room,
            }
          : null,
      );
    };

    const onUp = (e: PointerEvent) => {
      const current = dragRef.current;
      setDrag(null);
      if (!current) return;
      const hit = detectRoomAt(e.clientX, e.clientY);
      if (hit.room) {
        commitDrop(current, hit.room, hit.nx, hit.ny);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [commitDrop, detectRoomAt, drag]);

  // 방 바닥 배회 애니메이션 루프
  useEffect(() => {
    if (phase !== "play") return;
    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const draggingId =
        dragRef.current?.source === "house" ? dragRef.current.catId : -1;
      const next = roamingRef.current.map((cat) => {
        if (cat.id === draggingId) return cat;

        const dx = cat.tx - cat.x;
        const dy = cat.ty - cat.y;
        const dist = Math.hypot(dx, dy);

        let x = cat.x;
        let y = cat.y;
        let tx = cat.tx;
        let ty = cat.ty;
        let facing = cat.facing;

        if (dist < 0.015) {
          const r = ROOMS.find((item) => item.id === cat.room) ?? ROOMS[0];
          const spanX = Math.max(0.06, r.bounds.x1 - r.bounds.x0 - 0.12);
          const spanY = Math.max(0.08, r.floorY1 - r.floorY0);
          const seed = Math.floor(now / 260) + cat.id * 17 + cat.bobSeed * 100;
          tx = r.bounds.x0 + 0.06 + ((seed % 100) / 100) * spanX;
          ty = r.floorY0 + (((seed * 7) % 100) / 100) * spanY;
        } else {
          const speed = cat.room === "attic" ? 0.13 : 0.09;
          x += (dx / dist) * speed * dt;
          y += (dy / dist) * speed * dt;
          facing = dx >= 0 ? 1 : -1;
        }

        return {
          ...cat,
          x,
          y,
          tx,
          ty,
          facing,
          bobSeed: cat.bobSeed + dt * 6.5,
          happyTimer: Math.max(0, cat.happyTimer - dt),
        };
      });

      roamingRef.current = next;
      setRoaming(next);

      setSparkles((prev) =>
        prev
          .map((s) => ({ ...s, y: s.y - dt * 0.12, life: s.life - dt * 1.15 }))
          .filter((s) => s.life > 0),
      );

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase]);

  // 라운드 타이머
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

  // 키보드 보조(1·2·3으로 선두 고양이 빠른 입주)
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

      const head = queueRef.current[0];
      if (!head) return;
      const roomMap: Record<string, RoomId> = {
        "1": "sun",
        "2": "kitchen",
        "3": "attic",
      };
      const targetRoom = roomMap[e.key];
      if (targetRoom) {
        e.preventDefault();
        const r = ROOMS.find((item) => item.id === targetRoom) ?? ROOMS[0];
        commitDrop(
          {
            source: "queue",
            catId: head.id,
            skin: head.skin,
            favRoom: head.favRoom,
            clientX: 0,
            clientY: 0,
            hoverRoom: targetRoom,
          },
          targetRoom,
          (r.bounds.x0 + r.bounds.x1) / 2,
          0.74,
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commitDrop, showGuideModal, startGame]);

  const startDragFromQueue = (e: React.PointerEvent, cat: QueueCat) => {
    if (phase !== "play") return;
    e.preventDefault();
    setDrag({
      source: "queue",
      catId: cat.id,
      skin: cat.skin,
      favRoom: cat.favRoom,
      clientX: e.clientX,
      clientY: e.clientY,
      hoverRoom: null,
    });
  };

  const startDragFromHouse = (e: React.PointerEvent, cat: RoamingCat) => {
    if (phase !== "play") return;
    e.preventDefault();
    e.stopPropagation();
    setDrag({
      source: "house",
      catId: cat.id,
      skin: cat.skin,
      favRoom: cat.favRoom,
      clientX: e.clientX,
      clientY: e.clientY,
      hoverRoom: cat.room,
    });
  };

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-[#1B1512] px-3 py-3 text-white select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[600px] items-center justify-between rounded-2xl border border-amber-500/30 bg-[#2C211B] px-3.5 py-2 text-xs font-bold">
        <span>⏱ {timeLeft}s</span>
        <span className="text-sm font-black text-amber-300">{score}점</span>
        <span>
          {combo >= 2 ? `🔥${combo}콤보` : `최고 ${Math.max(best, score)}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="cursor-pointer rounded-lg bg-black/30 px-2 py-1 text-[11px] text-amber-100"
          >
            방 안내 (H)
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="cursor-pointer rounded-lg bg-amber-400/25 px-2 py-1 text-[11px] text-amber-200"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 싸이월드 미니룸 스타일 3단 방 스테이지 */}
      <div
        ref={stageRef}
        className="relative aspect-[600/320] w-full max-w-[600px] touch-none overflow-hidden rounded-3xl border-2 border-[#6B4B33] shadow-2xl"
      >
        <MiniroomBackdrop hoverRoom={drag?.hoverRoom ?? null} />

        {/* 방 이름표 오버레이 */}
        <div className="pointer-events-none absolute inset-x-0 top-2 z-10 grid grid-cols-3 gap-2 px-3">
          {ROOMS.map((room) => {
            const count = roaming.filter((c) => c.room === room.id).length;
            return (
              <div
                key={room.id}
                className="flex items-center justify-between rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-black text-white backdrop-blur-xs"
              >
                <span>{room.label}</span>
                <span className="text-amber-300">{count}냥</span>
              </div>
            );
          })}
        </div>

        {/* 바닥에서 배회하는 도트 고양이들 (그림자 포함) */}
        {roaming.map((cat) => {
          const isBeingDragged =
            drag?.source === "house" && drag.catId === cat.id;
          if (isBeingDragged) return null;
          const bobY = Math.sin(cat.bobSeed) * 3.5;
          return (
            <div
              key={cat.id}
              onPointerDown={(e) => startDragFromHouse(e, cat)}
              style={{
                left: `${cat.x * 100}%`,
                top: `${cat.y * 100}%`,
                zIndex: Math.round(cat.y * 100),
                transform: `translate(-50%, -82%)`,
              }}
              className="absolute flex cursor-grab flex-col items-center active:cursor-grabbing"
              title={`${cat.skin.name} · 드래그해서 이동`}
            >
              {cat.happyTimer > 0 && (
                <span className="mb-0.5 text-[11px] font-black text-rose-500 drop-shadow">
                  ♥
                </span>
              )}
              <div style={{ transform: `translateY(${bobY}px)` }}>
                <ClimbPixelCat
                  skin={cat.skin}
                  flipX={cat.facing === -1}
                  size={44}
                />
              </div>
              {/* 미니룸 바닥 그림자 */}
              <div className="-mt-1.5 h-2 w-9 rounded-full bg-black/25 blur-[1px]" />
            </div>
          );
        })}

        {/* 점수/하트 스파클 */}
        {sparkles.map((s) => (
          <div
            key={s.id}
            style={{
              left: `${s.x * 100}%`,
              top: `${s.y * 100}%`,
              opacity: Math.max(0, s.life),
              transform: "translate(-50%, -50%)",
            }}
            className="pointer-events-none absolute z-30 rounded-full bg-black/60 px-1.5 py-0.5 text-[11px] font-black text-amber-300"
          >
            {s.text}
          </div>
        ))}

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-[#1B1512]/80 p-5 text-center backdrop-blur-xs">
            <ClimbPixelCat skin={SHARE_SKINS[0]} size={64} />
            <div className="text-lg font-black">관악 냥이 도트 셰어하우스</div>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 입주 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-[#1B1512]/90 p-5 text-center backdrop-blur-xs">
            <ClimbPixelCat skin={SHARE_SKINS[2]} dizzy />
            <div className="text-xl font-black">영업 종료!</div>
            <p className="text-xs text-amber-100">
              최종 {score}점 · 최고 {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 시작 (R)
            </button>
          </div>
        )}
      </div>

      {/* 대기 줄 (드래그 소스) */}
      <div className="w-full max-w-[600px] rounded-2xl border border-amber-500/25 bg-[#2C211B] p-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="font-bold text-amber-300">
            입주 대기 고양이 (끌어서 방 바닥에 놓기)
          </span>
          <span className="text-amber-100/80">
            {toast ?? "방 안의 고양이도 드래그 이동 가능"}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {queue.slice(0, 3).map((cat, idx) => {
            const roomLabel =
              ROOMS.find((r) => r.id === cat.favRoom)?.label ?? "";
            const isDraggingThis =
              drag?.source === "queue" && drag.catId === cat.id;
            return (
              <div
                key={cat.id}
                onPointerDown={(e) => startDragFromQueue(e, cat)}
                className={`flex touch-none cursor-grab items-center gap-2 rounded-2xl border p-2 transition active:cursor-grabbing ${
                  isDraggingThis
                    ? "border-amber-300 bg-amber-400/20 opacity-55"
                    : "border-[#5A4231] bg-[#1E1713] hover:border-amber-400/70"
                }`}
              >
                <ClimbPixelCat skin={cat.skin} size={42} />
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-xs font-black text-white">
                    {idx === 0 ? "★ " : ""}
                    {cat.skin.name}
                  </div>
                  <div className="truncate text-[10px] text-amber-200">
                    {roomLabel} 희망
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 드래그 플로팅 고양이 */}
      {drag && (
        <div
          style={{
            left: drag.clientX,
            top: drag.clientY,
            transform: "translate(-50%, -50%) scale(1.18)",
          }}
          className="pointer-events-none fixed z-[60] flex flex-col items-center drop-shadow-2xl"
        >
          <ClimbPixelCat skin={drag.skin} size={56} />
          <span className="rounded-full bg-black/85 px-2 py-0.5 text-[10px] font-black text-amber-300">
            {ROOMS.find((r) => r.id === drag.hoverRoom)?.label ??
              "방 위로 이동"}
          </span>
        </div>
      )}

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-amber-400/40 bg-[#231A15] p-5 text-white shadow-2xl">
            <div className="flex items-center gap-3">
              <ClimbPixelCat skin={SHARE_SKINS[0]} size={52} />
              <div>
                <span className="inline-block rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  싸이월드 미니룸 스타일
                </span>
                <h2 className="mt-1 text-lg font-black">
                  관악 냥이 도트 셰어하우스
                </h2>
              </div>
            </div>
            <ul className="mt-3 space-y-2 rounded-2xl border border-[#5A4231] bg-black/25 p-3 text-xs text-amber-50">
              <li>
                • <strong>햇살 창가:</strong> 격자 창문과 원형 러그가 있는
                포근한 광합성 방
              </li>
              <li>
                • <strong>츄르 주방:</strong> 체커보드 바닥과 싱크대·밥그릇이
                있는 간식 방 (+35)
              </li>
              <li>
                • <strong>캣닢 다락:</strong> 사다리·캣타워·둥근 창문이 있는
                신나는 다락방 (+25)
              </li>
              <li>
                • 고양이를 <strong>드래그</strong>해 각 방 바닥의 원하는 위치에
                내려놓으세요!
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-amber-100">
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
              ▶ 입주 시작 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
