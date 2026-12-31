"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Phase = "title" | "play" | "over";
type RoleCategory = "top" | "bottom" | "acc";
type DryState = "wet" | "crisp" | "baked";
type WindDir = "west" | "east" | "gale";
type ToolMode = "collect" | "tarp";

interface Palette20 {
  o: string;
  b: string;
  s: string;
  a: string;
  e: string;
  p: string;
  n: string;
  w: string;
}

interface CatProfile {
  id: string;
  name: string;
  perkLabel: string;
  palette: Palette20;
}

interface LaundryDef {
  id: string;
  name: string;
  category: RoleCategory;
  basePts: number;
  main: string;
  trim: string;
}

interface LineSlot {
  slot: number; // 0..11 (3줄 x 4칸)
  item: LaundryDef | null;
  dryness: number; // 0..100 (45..82 = 뽀송, >82 = 바싹)
  hasRain: boolean;
  hasTarp: boolean;
}

const CAT_MATRIX_20: readonly string[] = [
  "...oo............oo.",
  "..oppo..........oppo",
  ".obbbbo........obbbbo",
  ".obbssbo......obsbbo",
  ".obssssboooooobsssbo",
  ".obbbbbbbbbbbbbbbbbo",
  ".obbbbaaaaaaaaabbbbo",
  ".obbbbaaaaaaaabbbbbo",
  ".obbwweebbbbbbeewbbo",
  ".obbwweebbbbbbeewbbo",
  ".obbbbbbbbnnbbbbbbbo",
  ".opbbbbbbpbbpbbbbbpo",
  "..obbbbbbboobbbbbbo.",
  "...obbbbbbbbbbbbbo..",
  "..obbaaaaaaaaaaabbo.",
  "..obbaaaaooooaaaabbo",
  "..obbbbaaooooaabbbbo",
  "...obbbboooooobbbbo.",
  "....oooo......oooo..",
  "....................",
];

const CAT_PROFILES: readonly CatProfile[] = [
  {
    id: "cheese",
    name: "치즈냥",
    perkLabel: "건조 +15%",
    palette: {
      o: "#3B1706",
      b: "#FDE68A",
      s: "#F59E0B",
      a: "#FEF3C7",
      e: "#1E1B4B",
      p: "#FB7185",
      n: "#F43F5E",
      w: "#FFFFFF",
    },
  },
  {
    id: "tuxedo",
    name: "턱시도냥",
    perkLabel: "방수포 범위 ×2",
    palette: {
      o: "#020617",
      b: "#1E293B",
      s: "#0F172A",
      a: "#F8FAFC",
      e: "#FACC15",
      p: "#F472B6",
      n: "#FB7185",
      w: "#FEF9C3",
    },
  },
  {
    id: "calico",
    name: "삼색냥",
    perkLabel: "세트 보너스 +180",
    palette: {
      o: "#331A0E",
      b: "#FFF7ED",
      s: "#EA580C",
      a: "#334155",
      e: "#0F172A",
      p: "#FDA4AF",
      n: "#FB7185",
      w: "#FFFFFF",
    },
  },
  {
    id: "blue",
    name: "러블루냥",
    perkLabel: "과건조 방어",
    palette: {
      o: "#0F172A",
      b: "#94A3B8",
      s: "#64748B",
      a: "#CBD5E1",
      e: "#34D399",
      p: "#F9A8D4",
      n: "#475569",
      w: "#F1F5F9",
    },
  },
  {
    id: "choco",
    name: "코코냥",
    perkLabel: "바구니 +1칸",
    palette: {
      o: "#27130A",
      b: "#78350F",
      s: "#451A03",
      a: "#D97706",
      e: "#FDE047",
      p: "#FB7185",
      n: "#92400E",
      w: "#FEF3C7",
    },
  },
];

const LAUNDRY_POOL: readonly LaundryDef[] = [
  {
    id: "tee",
    name: "반팔티",
    category: "top",
    basePts: 110,
    main: "#38BDF8",
    trim: "#E0F2FE",
  },
  {
    id: "hood",
    name: "후드집업",
    category: "top",
    basePts: 140,
    main: "#FB7185",
    trim: "#FFE4E6",
  },
  {
    id: "knit",
    name: "니트",
    category: "top",
    basePts: 130,
    main: "#FBBF24",
    trim: "#FEF3C7",
  },
  {
    id: "jeans",
    name: "청바지",
    category: "bottom",
    basePts: 135,
    main: "#3B82F6",
    trim: "#BFDBFE",
  },
  {
    id: "shorts",
    name: "면반바지",
    category: "bottom",
    basePts: 105,
    main: "#34D399",
    trim: "#D1FAE5",
  },
  {
    id: "skirt",
    name: "플리츠",
    category: "bottom",
    basePts: 125,
    main: "#C084FC",
    trim: "#F3E8FF",
  },
  {
    id: "sock",
    name: "양말",
    category: "acc",
    basePts: 90,
    main: "#FACC15",
    trim: "#EF4444",
  },
  {
    id: "towel",
    name: "수건",
    category: "acc",
    basePts: 100,
    main: "#F8FAFC",
    trim: "#2DD4BF",
  },
  {
    id: "cap",
    name: "볼캡",
    category: "acc",
    basePts: 115,
    main: "#F97316",
    trim: "#FFEDD5",
  },
];

const SLOT_COUNT = 12;
const ROUND_SEC = 75;
const BEST_KEY = "cat_laundry_strategy_best_v1";

function getDryState(dryness: number): DryState {
  if (dryness < 45) return "wet";
  if (dryness <= 84) return "crisp";
  return "baked";
}

function PixelCat20({
  profile,
  size = 68,
  flipX = false,
}: {
  profile: CatProfile;
  size?: number;
  flipX?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 20, 20);

    for (let r = 0; r < 20; r++) {
      const row = CAT_MATRIX_20[r];
      for (let c = 0; c < 20; c++) {
        const ch = row[c];
        if (ch === ".") continue;
        const color = profile.palette[ch as keyof Palette20];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(flipX ? 19 - c : c, r, 1, 1);
      }
    }
  }, [profile, flipX]);

  return (
    <canvas
      ref={ref}
      width={20}
      height={20}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
      className="shrink-0 rounded-xl bg-slate-950/60 p-0.5 ring-1 ring-white/15"
      role="img"
      aria-label={profile.name}
    />
  );
}

/** 픽셀 스타일 의류 아이콘 (노-이모지 SVG) */
function LaundryGlyph({
  item,
  size = 34,
}: {
  item: LaundryDef;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect x="7" y="0" width="2" height="1.5" fill="#FDE68A" />
      {item.category === "top" && (
        <>
          <rect x="2" y="3" width="3" height="4" fill={item.trim} />
          <rect x="11" y="3" width="3" height="4" fill={item.trim} />
          <rect x="5" y="2" width="6" height="12" fill={item.main} />
          <rect x="6" y="6" width="4" height="2" fill={item.trim} />
        </>
      )}
      {item.category === "bottom" && (
        <>
          <rect x="3" y="2" width="10" height="4" fill={item.trim} />
          <rect x="3" y="6" width="4" height="9" fill={item.main} />
          <rect x="9" y="6" width="4" height="9" fill={item.main} />
        </>
      )}
      {item.category === "acc" && (
        <>
          <rect x="3" y="3" width="10" height="11" fill={item.main} />
          <rect x="3" y="6" width="10" height="2" fill={item.trim} />
          <rect x="3" y="11" width="10" height="2" fill={item.trim} />
        </>
      )}
    </svg>
  );
}

function randInt(max: number): number {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const a = new Uint32Array(1);
    window.crypto.getRandomValues(a);
    return a[0] % max;
  }
  return Math.floor(Math.random() * max);
}

function createInitialSlots(): LineSlot[] {
  return Array.from({ length: SLOT_COUNT }, (_, slot) => ({
    slot,
    item: slot % 2 === 0 ? LAUNDRY_POOL[slot % LAUNDRY_POOL.length] : null,
    dryness: 35 + (slot % 4) * 14,
    hasRain: slot === 5,
    hasTarp: false,
  }));
}

export default function CatLaundryCatch() {
  const [phase, setPhase] = useState<Phase>("title");
  const [catIdx, setCatIdx] = useState(0);
  const [tool, setTool] = useState<ToolMode>("collect");
  const [wind, setWind] = useState<WindDir>("west");
  const [slots, setSlots] = useState<LineSlot[]>(() => createInitialSlots());
  const [basket, setBasket] = useState<LaundryDef[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [setsDone, setSetsDone] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [message, setMessage] = useState(
    "뽀송 구간에서 걷고 상·하·소품 3종 세트를 완성하세요.",
  );

  const activeCat = CAT_PROFILES[catIdx];
  const basketCap = activeCat.id === "choco" ? 6 : 5;
  const phaseRef = useRef<Phase>("title");
  const windRef = useRef<WindDir>("west");
  const scoreRef = useRef(0);
  const basketRef = useRef<LaundryDef[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    windRef.current = wind;
  }, [wind]);
  useEffect(() => {
    scoreRef.current = score;
  }, [score]);
  useEffect(() => {
    basketRef.current = basket;
  }, [basket]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(BEST_KEY);
      if (saved) setBest(Number(saved) || 0);
    } catch {
      // ignore
    }
  }, []);

  const beep = useCallback(
    (freq: number, dur = 0.07, type: OscillatorType = "triangle") => {
      if (typeof window === "undefined") return;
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
    [],
  );

  const startGame = useCallback(() => {
    setSlots(createInitialSlots());
    setBasket([]);
    setScore(0);
    setSetsDone(0);
    setTimeLeft(ROUND_SEC);
    setWind("west");
    setTool("collect");
    setMessage("뽀송(초록) 구간 빨래를 걷고, 먹구름 칸엔 방수포를 덮으세요!");
    setPhase("play");
    beep(740, 0.09);
  }, [beep]);

  // 건조도·소나기·바람 시뮬레이션 루프
  useEffect(() => {
    if (phase !== "play") return;
    const timer = window.setInterval(() => {
      setSlots((prev) =>
        prev.map((s) => {
          let nextRain = s.hasRain;
          if (!nextRain && randInt(28) === 0) nextRain = true;
          if (nextRain && s.hasTarp && randInt(5) === 0) {
            nextRain = false;
          }

          const windMult =
            windRef.current === "gale"
              ? 2.4
              : windRef.current === "east"
                ? 1.5
                : 1.15;
          const catDryMult = activeCat.id === "cheese" ? 1.15 : 1;

          let nextDry = s.dryness;
          if (s.item) {
            if (nextRain && !s.hasTarp) {
              nextDry = Math.max(0, nextDry - 9);
            } else {
              nextDry = Math.min(100, nextDry + windMult * catDryMult);
            }
          }

          let nextItem = s.item;
          if (!nextItem && randInt(11) === 0) {
            nextItem = LAUNDRY_POOL[randInt(LAUNDRY_POOL.length)];
            nextDry = 18;
          }

          return {
            ...s,
            item: nextItem,
            dryness: nextDry,
            hasRain: nextRain,
            hasTarp: nextRain ? s.hasTarp : false,
          };
        }),
      );
    }, 650);

    return () => window.clearInterval(timer);
  }, [activeCat.id, phase]);

  // 바람 전환
  useEffect(() => {
    if (phase !== "play") return;
    const windTimer = window.setInterval(() => {
      const dirs: WindDir[] = ["west", "east", "gale"];
      setWind(dirs[randInt(dirs.length)]);
    }, 9000);
    return () => window.clearInterval(windTimer);
  }, [phase]);

  // 라운드 타이머
  useEffect(() => {
    if (phase !== "play") return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          setPhase("over");
          setBest((b) => {
            const next = Math.max(b, scoreRef.current);
            try {
              window.localStorage.setItem(BEST_KEY, String(next));
            } catch {
              // ignore
            }
            return next;
          });
          beep(220, 0.25, "sawtooth");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [beep, phase]);

  const handleSlotClick = (slotIndex: number) => {
    if (phase !== "play") return;
    const target = slots[slotIndex];
    if (!target) return;

    if (tool === "tarp") {
      const neighbors =
        activeCat.id === "tuxedo"
          ? [
              slotIndex,
              slotIndex - 1,
              slotIndex + 1,
              slotIndex - 4,
              slotIndex + 4,
            ]
          : [slotIndex];
      setSlots((prev) =>
        prev.map((s) =>
          neighbors.includes(s.slot) ? { ...s, hasTarp: true } : s,
        ),
      );
      beep(520, 0.08);
      setMessage(
        activeCat.id === "tuxedo"
          ? "턱시도냥 특기: 인접 칸까지 방수포 설치!"
          : `${slotIndex + 1}번 칸에 방수포를 덮었습니다.`,
      );
      return;
    }

    if (!target.item) {
      setMessage("비어 있는 빨랫줄 칸입니다.");
      return;
    }
    if (basket.length >= basketCap) {
      setMessage("바구니가 가득 찼어요! 아래 '세트 출하'로 정리하세요.");
      beep(240, 0.09, "sawtooth");
      return;
    }

    const state = getDryState(target.dryness);
    const mult =
      state === "crisp"
        ? 1.4
        : state === "wet"
          ? 0.55
          : activeCat.id === "blue"
            ? 0.9
            : 0.65;
    const gained = Math.round(target.item.basePts * mult);

    setScore((s) => s + gained);
    setBasket((b) => [...b, target.item!]);
    setSlots((prev) =>
      prev.map((s) =>
        s.slot === slotIndex
          ? { ...s, item: null, dryness: 0, hasTarp: false }
          : s,
      ),
    );
    beep(state === "crisp" ? 920 : 540, 0.07);
    setMessage(
      state === "crisp"
        ? `뽀송 수거! +${gained}점`
        : state === "wet"
          ? `아직 축축해요 (+${gained}점)`
          : `바싹 말랐어요 (+${gained}점)`,
    );
  };

  const canShipSet = useMemo(() => {
    const cats = new Set(basket.map((i) => i.category));
    return cats.has("top") && cats.has("bottom") && cats.has("acc");
  }, [basket]);

  const shipSetBonus = () => {
    if (!canShipSet) return;
    const nextBasket = [...basket];
    const removeCat = (c: RoleCategory) => {
      const idx = nextBasket.findIndex((i) => i.category === c);
      if (idx >= 0) nextBasket.splice(idx, 1);
    };
    removeCat("top");
    removeCat("bottom");
    removeCat("acc");

    const bonus = 320 + (activeCat.id === "calico" ? 180 : 0);
    setBasket(nextBasket);
    setSetsDone((n) => n + 1);
    setScore((s) => s + bonus);
    beep(1180, 0.14);
    setMessage(`상의·하의·소품 3종 세트 출하! +${bonus}점`);
  };

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-[#0B1120] px-3 py-3 text-slate-100 select-none">
      {/* 상단 HUD */}
      <div className="flex w-full max-w-[680px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/30 bg-slate-900 px-3.5 py-2 text-xs font-bold sm:text-sm">
        <div className="flex items-center gap-3">
          <span className="text-amber-300">{timeLeft}s</span>
          <span className="text-base font-black text-white">{score}점</span>
          <span className="text-emerald-300">세트 {setsDone}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-sky-200">
          <span>
            바람:{" "}
            {wind === "gale" ? "강풍(빠름)" : wind === "east" ? "동풍" : "서풍"}
          </span>
          <span className="text-slate-400">최고 {Math.max(best, score)}</span>
        </div>
      </div>

      {/* 냥이 선택 & 도구 전환 */}
      <div className="flex w-full max-w-[680px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-2.5">
        <div className="flex items-center gap-2">
          <PixelCat20 profile={activeCat} size={56} />
          <div className="flex flex-wrap gap-1">
            {CAT_PROFILES.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setCatIdx(idx)}
                className={`cursor-pointer rounded-xl border px-2 py-1 text-[11px] font-black transition ${
                  idx === catIdx
                    ? "border-amber-300 bg-amber-400/20 text-amber-200"
                    : "border-slate-700 bg-slate-950 text-slate-400"
                }`}
              >
                {p.name}
              </button>
            ))}
            <span className="self-center pl-1 text-[11px] text-emerald-300">
              {activeCat.perkLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTool("collect")}
            className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-black ${
              tool === "collect"
                ? "bg-amber-400 text-slate-950"
                : "bg-slate-800 text-slate-200"
            }`}
          >
            빨래 걷기
          </button>
          <button
            type="button"
            onClick={() => setTool("tarp")}
            className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-black ${
              tool === "tarp"
                ? "bg-sky-400 text-slate-950"
                : "bg-slate-800 text-sky-200"
            }`}
          >
            방수포 덮기
          </button>
        </div>
      </div>

      {/* 3x4 옥상 빨랫줄 그리드 */}
      <div className="relative w-full max-w-[680px] rounded-3xl border-2 border-slate-700 bg-slate-900/90 p-3 shadow-2xl">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {slots.map((s) => {
            const state = getDryState(s.dryness);
            const badgeStyle =
              state === "crisp"
                ? "bg-emerald-400/20 text-emerald-300 border-emerald-400/50"
                : state === "wet"
                  ? "bg-sky-500/20 text-sky-200 border-sky-400/40"
                  : "bg-rose-500/20 text-rose-200 border-rose-400/40";

            return (
              <button
                key={s.slot}
                type="button"
                onClick={() => handleSlotClick(s.slot)}
                className={`relative flex min-h-[104px] cursor-pointer flex-col items-center justify-between rounded-2xl border p-2 text-center transition hover:border-amber-300/70 ${
                  s.hasRain && !s.hasTarp
                    ? "border-sky-400 bg-sky-950/60"
                    : "border-slate-700 bg-slate-950/75"
                }`}
              >
                <div className="flex w-full items-center justify-between text-[10px] font-black">
                  <span className="text-slate-400">#{s.slot + 1}</span>
                  <div className="flex items-center gap-1">
                    {s.hasRain && (
                      <span className="rounded bg-sky-500 px-1 text-slate-950">
                        비
                      </span>
                    )}
                    {s.hasTarp && (
                      <span className="rounded bg-indigo-400 px-1 text-slate-950">
                        포
                      </span>
                    )}
                  </div>
                </div>

                {s.item ? (
                  <>
                    <LaundryGlyph item={s.item} size={40} />
                    <div className="w-full">
                      <div className="truncate text-[11px] font-bold text-white">
                        {s.item.name}
                      </div>
                      <div
                        className={`mt-0.5 rounded-md border px-1 py-0.5 text-[10px] font-black ${badgeStyle}`}
                      >
                        {state === "crisp"
                          ? `뽀송 ${Math.round(s.dryness)}%`
                          : state === "wet"
                            ? `젖음 ${Math.round(s.dryness)}%`
                            : `바싹 ${Math.round(s.dryness)}%`}
                      </div>
                    </div>
                  </>
                ) : (
                  <span className="my-auto text-[11px] text-slate-600">
                    빈 줄
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 바구니 & 3종 세트 출하 */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950/80 px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-400">
              바구니 ({basket.length}/{basketCap}):
            </span>
            {basket.map((it, idx) => (
              <span
                key={`${it.id}-${idx}`}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] font-bold"
              >
                <LaundryGlyph item={it} size={18} />
                {it.name}
              </span>
            ))}
          </div>

          <button
            type="button"
            disabled={!canShipSet || phase !== "play"}
            onClick={shipSetBonus}
            className="cursor-pointer rounded-xl bg-emerald-400 px-3.5 py-1.5 text-xs font-black text-slate-950 hover:bg-emerald-300 disabled:opacity-35"
          >
            3종 세트 출하
          </button>
        </div>

        <p className="mt-2 text-xs font-medium text-amber-200">{message}</p>

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/90 p-5 text-center backdrop-blur-xs">
            <PixelCat20 profile={activeCat} size={84} />
            <div className="text-2xl font-black text-white">
              {phase === "title" ? "냥이 옥상 빨래 걷기" : "옥상 영업 종료!"}
            </div>
            <p className="max-w-sm text-xs text-slate-300 sm:text-sm">
              {phase === "title"
                ? "뽀송 구간에서 빨래를 걷고, 상·하·소품 3종 세트를 모아 출하하세요. 소나기 칸엔 방수포를 덮어주세요."
                : `최종 ${score}점 · 세트 ${setsDone}회 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              {phase === "title" ? "옥상 올라가기" : "다시 도전"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
