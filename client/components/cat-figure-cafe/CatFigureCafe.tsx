"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type CoatId = "cheese" | "mocha" | "lavender" | "mint" | "cream";
type EarId = "pointy" | "fold" | "round";
type AccId = "beret" | "ribbon" | "scarf" | "none";

interface CoatSpec {
  id: CoatId;
  name: string;
  fur: string;
  ear: string;
  stroke: string;
  cheek: string;
}

interface FigureSpec {
  coat: CoatId;
  ear: EarId;
  acc: AccId;
}

interface GuestOrder extends FigureSpec {
  seat: number;
  mood: number; // 100 -> 0
}

const COATS: CoatSpec[] = [
  {
    id: "cheese",
    name: "치즈",
    fur: "#FDE68A",
    ear: "#F59E0B",
    stroke: "#92400E",
    cheek: "#FB7185",
  },
  {
    id: "mocha",
    name: "모카",
    fur: "#D6B49C",
    ear: "#8C5A3C",
    stroke: "#4A2E1B",
    cheek: "#F472B6",
  },
  {
    id: "lavender",
    name: "라벤더",
    fur: "#E9D5FF",
    ear: "#A855F7",
    stroke: "#581C87",
    cheek: "#FB7185",
  },
  {
    id: "mint",
    name: "민트",
    fur: "#CCFBF1",
    ear: "#14B8A6",
    stroke: "#115E59",
    cheek: "#F43F5E",
  },
  {
    id: "cream",
    name: "크림",
    fur: "#FFF7ED",
    ear: "#FDBA74",
    stroke: "#7C2D12",
    cheek: "#FB7185",
  },
];

const EARS: { id: EarId; name: string }[] = [
  { id: "pointy", name: "뾰족귀" },
  { id: "fold", name: "접힌귀" },
  { id: "round", name: "동글귀" },
];

const ACCS: { id: AccId; name: string }[] = [
  { id: "beret", name: "베레모" },
  { id: "ribbon", name: "리본" },
  { id: "scarf", name: "스카프" },
  { id: "none", name: "없음" },
];

const ROUND_SEC = 75;
const BEST_KEY = "cat_figure_cafe_best_v2";
const GUIDE_HIDE_KEY = "cat_figure_cafe_hide_guide_v2";

function pickIndex(maxExclusive: number, fallback: number): number {
  if (typeof window === "undefined") {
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

function makeOrder(seat: number, seed: number, useRandom: boolean): GuestOrder {
  const coatIdx = useRandom
    ? pickIndex(COATS.length, seed * 3 + seat)
    : (seat + seed) % COATS.length;
  const earIdx = useRandom
    ? pickIndex(EARS.length, seed * 5 + seat)
    : (seat * 2 + seed) % EARS.length;
  const accIdx = useRandom
    ? pickIndex(ACCS.length, seed * 7 + seat)
    : (seat + seed * 2) % ACCS.length;
  return {
    seat,
    coat: COATS[coatIdx].id,
    ear: EARS[earIdx].id,
    acc: ACCS[accIdx].id,
    mood: 100,
  };
}

function FigureCatSprite({
  spec,
  happy = false,
  size = 64,
}: {
  spec: FigureSpec;
  happy?: boolean;
  size?: number;
}) {
  const coat = COATS.find((c) => c.id === spec.coat) ?? COATS[0];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 76 76"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* 피규어 받침대 */}
      <ellipse cx="38" cy="65" rx="22" ry="6" fill="#0F172A" opacity="0.45" />
      {/* 꼬리 */}
      <path
        d="M55 54 Q68 48 64 34"
        stroke={coat.ear}
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      {/* 몸통 */}
      <ellipse
        cx="38"
        cy="51"
        rx="18"
        ry="14"
        fill={coat.fur}
        stroke={coat.stroke}
        strokeWidth="2.4"
      />
      {/* 귀 모양 */}
      {spec.ear === "pointy" && (
        <>
          <path
            d="M21 30 L17 11 L33 22 Z"
            fill={coat.ear}
            stroke={coat.stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M55 30 L59 11 L43 22 Z"
            fill={coat.ear}
            stroke={coat.stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </>
      )}
      {spec.ear === "fold" && (
        <>
          <path
            d="M20 26 Q14 20 22 15 Q29 15 33 23 Z"
            fill={coat.ear}
            stroke={coat.stroke}
            strokeWidth="2.2"
          />
          <path
            d="M56 26 Q62 20 54 15 Q47 15 43 23 Z"
            fill={coat.ear}
            stroke={coat.stroke}
            strokeWidth="2.2"
          />
        </>
      )}
      {spec.ear === "round" && (
        <>
          <circle
            cx="22"
            cy="19"
            r="8"
            fill={coat.ear}
            stroke={coat.stroke}
            strokeWidth="2.2"
          />
          <circle
            cx="54"
            cy="19"
            r="8"
            fill={coat.ear}
            stroke={coat.stroke}
            strokeWidth="2.2"
          />
        </>
      )}
      {/* 얼굴 */}
      <ellipse
        cx="38"
        cy="32"
        rx="21"
        ry="16.5"
        fill={coat.fur}
        stroke={coat.stroke}
        strokeWidth="2.4"
      />
      {/* 악세서리 */}
      {spec.acc === "beret" && (
        <ellipse
          cx="38"
          cy="14"
          rx="15"
          ry="6"
          transform="rotate(-8 38 14)"
          fill="#F43F5E"
          stroke="#881337"
          strokeWidth="1.8"
        />
      )}
      {spec.acc === "ribbon" && (
        <path
          d="M29 48 L38 53 L47 48 L38 58 Z"
          fill="#FB7185"
          stroke="#9F1239"
          strokeWidth="1.6"
        />
      )}
      {spec.acc === "scarf" && (
        <rect
          x="23"
          y="44"
          width="30"
          height="7"
          rx="3.5"
          fill="#38BDF8"
          stroke="#0369A1"
          strokeWidth="1.6"
        />
      )}
      {/* 눈 */}
      {happy ? (
        <>
          <path
            d="M26 32 Q30 27 34 32"
            stroke={coat.stroke}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M42 32 Q46 27 50 32"
            stroke={coat.stroke}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle cx="30" cy="32" r="3.4" fill="#1E1B4B" />
          <circle cx="46" cy="32" r="3.4" fill="#1E1B4B" />
          <circle cx="31.2" cy="30.6" r="1.2" fill="#FFFFFF" />
          <circle cx="47.2" cy="30.6" r="1.2" fill="#FFFFFF" />
        </>
      )}
      {/* 볼터치 & 입 */}
      <ellipse
        cx="23"
        cy="36"
        rx="3.8"
        ry="2.2"
        fill={coat.cheek}
        opacity="0.55"
      />
      <ellipse
        cx="53"
        cy="36"
        rx="3.8"
        ry="2.2"
        fill={coat.cheek}
        opacity="0.55"
      />
      <path
        d="M35 37 Q38 40.5 41 37"
        stroke={coat.stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export default function CatFigureCafe() {
  const uid = useId().replace(/:/g, "");
  const bannerGradId = `fc-banner-${uid}`;

  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [orders, setOrders] = useState<GuestOrder[]>(() => [
    makeOrder(0, 1, false),
    makeOrder(1, 2, false),
    makeOrder(2, 3, false),
  ]);
  const [activeSeat, setActiveSeat] = useState(0);
  const [workbench, setWorkbench] = useState<FigureSpec>({
    coat: "cheese",
    ear: "pointy",
    acc: "beret",
  });
  const [soldFlashSeat, setSoldFlashSeat] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const phaseRef = useRef<Phase>("title");
  const ordersRef = useRef<GuestOrder[]>(orders);
  const activeSeatRef = useRef(0);
  const benchRef = useRef<FigureSpec>(workbench);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const seedRef = useRef(10);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    activeSeatRef.current = activeSeat;
  }, [activeSeat]);
  useEffect(() => {
    benchRef.current = workbench;
  }, [workbench]);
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

    const clientOrders = [0, 1, 2].map((seat) =>
      makeOrder(seat, ++seedRef.current, true),
    );
    if (active) {
      ordersRef.current = clientOrders;
      setOrders(clientOrders);
    }

    return () => {
      active = false;
      if (toastTimerRef.current !== null)
        window.clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current !== null)
        window.clearTimeout(flashTimerRef.current);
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
    }, 1050);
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
    playTone(190, 0.22, "sawtooth", 0.1);
  }, [playTone]);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore
    }

    const fresh = [0, 1, 2].map((seat) =>
      makeOrder(seat, ++seedRef.current, true),
    );
    ordersRef.current = fresh;
    scoreRef.current = 0;
    comboRef.current = 0;
    activeSeatRef.current = 0;

    setOrders(fresh);
    setActiveSeat(0);
    setScore(0);
    setCombo(0);
    setTimeLeft(ROUND_SEC);
    setToast("색·귀·악세서리를 조립해 포장 판매하세요!");
    setShowGuideModal(false);
    phaseRef.current = "play";
    setPhase("play");
    playTone(660, 0.08, "triangle", 0.1);
  }, [dontShowGuide, playTone]);

  const sellFigure = useCallback(() => {
    if (phaseRef.current !== "play") return;
    const seat = activeSeatRef.current;
    const target = ordersRef.current[seat];
    const current = benchRef.current;
    if (!target) return;

    const exact =
      target.coat === current.coat &&
      target.ear === current.ear &&
      target.acc === current.acc;

    if (exact) {
      comboRef.current += 1;
      const gained = 200 + Math.min(200, (comboRef.current - 1) * 40);
      scoreRef.current += gained;
      setCombo(comboRef.current);
      setScore(scoreRef.current);

      setSoldFlashSeat(seat);
      if (flashTimerRef.current !== null)
        window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(
        () => setSoldFlashSeat(null),
        320,
      );

      const nextOrders = ordersRef.current.map((o, idx) =>
        idx === seat ? makeOrder(seat, ++seedRef.current, true) : o,
      );
      ordersRef.current = nextOrders;
      setOrders(nextOrders);
      showToast(`완벽 포장! +${gained}점`);
      playTone(860, 0.12, "triangle", 0.11);
    } else {
      comboRef.current = 0;
      setCombo(0);
      scoreRef.current = Math.max(0, scoreRef.current - 40);
      setScore(scoreRef.current);
      showToast("파츠가 달라요! 주문 피규어를 다시 확인하세요");
      playTone(210, 0.14, "sawtooth", 0.09);
    }
  }, [playTone, showToast]);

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

      const updated = ordersRef.current.map((o) => {
        const nextMood = o.mood - 4;
        if (nextMood <= 0) {
          comboRef.current = 0;
          setCombo(0);
          return makeOrder(o.seat, ++seedRef.current, true);
        }
        return { ...o, mood: nextMood };
      });
      ordersRef.current = updated;
      setOrders(updated);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, finishGame]);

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

      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        setActiveSeat((s) => (s + 2) % 3);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        setActiveSeat((s) => (s + 1) % 3);
      } else if (e.key === "Enter" || e.code === "Space") {
        e.preventDefault();
        sellFigure();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sellFigure, showGuideModal, startGame]);

  const activeOrder = orders[activeSeat];
  const isExactMatch =
    activeOrder &&
    activeOrder.coat === workbench.coat &&
    activeOrder.ear === workbench.ear &&
    activeOrder.acc === workbench.acc;

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-[#120D26] px-3 py-3 text-white select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[460px] items-center justify-between rounded-2xl border border-pink-400/25 bg-[#1D163B] px-3.5 py-2 text-xs font-bold">
        <span>⏱ {timeLeft}s</span>
        <span className="text-sm font-black text-amber-300">{score}점</span>
        <span>
          {combo >= 2 ? `✨${combo}콤보` : `최고 ${Math.max(best, score)}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="cursor-pointer rounded-lg bg-white/10 px-2 py-1 text-[11px]"
          >
            규칙 (H)
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="cursor-pointer rounded-lg bg-pink-500/25 px-2 py-1 text-[11px] text-pink-100"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 주문 진열장 */}
      <div className="relative w-full max-w-[460px] overflow-hidden rounded-3xl border border-pink-400/30 bg-[#1B1436] p-3 shadow-2xl">
        <svg
          viewBox="0 0 420 44"
          className="mb-2 h-8 w-full rounded-2xl"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={bannerGradId}
              x1="0"
              y1="0"
              x2="420"
              y2="44"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#3B1D5E" />
              <stop offset="50%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#EC4899" />
            </linearGradient>
          </defs>
          <rect
            width="420"
            height="44"
            rx="12"
            fill={`url(#${bannerGradId})`}
          />
          <text
            x="210"
            y="27"
            textAnchor="middle"
            fill="#FFF7ED"
            fontSize="14"
            fontWeight="900"
          >
            CAT FIGURE WORKSHOP
          </text>
        </svg>

        <div className="grid grid-cols-3 gap-2">
          {orders.map((o) => {
            const selected = activeSeat === o.seat;
            const happy = soldFlashSeat === o.seat;
            return (
              <button
                key={o.seat}
                type="button"
                onClick={() => setActiveSeat(o.seat)}
                className={`flex cursor-pointer flex-col items-center rounded-2xl border p-2 transition ${
                  selected
                    ? "border-amber-300 bg-amber-300/15 ring-2 ring-amber-300/60"
                    : "border-white/10 bg-[#261D4A]/80 hover:border-pink-300/50"
                }`}
              >
                <FigureCatSprite spec={o} happy={happy} size={62} />
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                  <div
                    className="h-full bg-gradient-to-r from-pink-400 to-amber-300 transition-all"
                    style={{ width: `${Math.max(8, o.mood)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* 실시간 조립 작업대 */}
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 p-3">
          <div className="flex items-center gap-3">
            <FigureCatSprite
              spec={workbench}
              happy={Boolean(isExactMatch)}
              size={74}
            />
            <div className="text-[11px] leading-relaxed text-pink-100">
              <div className="font-black text-amber-200">내 작업대 피규어</div>
              <div>색: {COATS.find((c) => c.id === workbench.coat)?.name}</div>
              <div>귀: {EARS.find((e) => e.id === workbench.ear)?.name}</div>
              <div>소품: {ACCS.find((a) => a.id === workbench.acc)?.name}</div>
            </div>
          </div>
          <button
            type="button"
            disabled={phase !== "play"}
            onClick={sellFigure}
            className={`cursor-pointer rounded-2xl px-4 py-3 text-xs font-black transition ${
              isExactMatch
                ? "bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-400/30"
                : "bg-amber-300 text-slate-950 hover:bg-amber-200"
            }`}
          >
            📦 판매
          </button>
        </div>

        <div className="mt-2 text-center text-[11px] font-bold text-amber-200">
          {toast ?? "주문과 똑같이 조립한 뒤 판매(Space)하세요"}
        </div>

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-3xl bg-[#120D26]/86 p-5 text-center">
            <FigureCatSprite
              spec={{ coat: "lavender", ear: "fold", acc: "beret" }}
              happy
              size={86}
            />
            <div className="text-lg font-black">관악 냥이 피규어 카페</div>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-300 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-200"
            >
              ▶ 공방 오픈
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-[#120D26]/92 p-5 text-center">
            <FigureCatSprite
              spec={{ coat: "cheese", ear: "round", acc: "ribbon" }}
              happy
              size={82}
            />
            <div className="text-xl font-black">공방 마감!</div>
            <p className="text-xs text-pink-100">
              최종 {score}점 · 최고 {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-300 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-200"
            >
              ↻ 다시 오픈 (R)
            </button>
          </div>
        )}
      </div>

      {/* 파츠 조립 컨트롤 */}
      <div className="w-full max-w-[460px] space-y-2 rounded-2xl border border-white/15 bg-[#1D163B] p-3 text-xs font-bold">
        <div className="flex items-center gap-1.5">
          <span className="w-10 shrink-0 text-[11px] text-pink-200">색상</span>
          <div className="grid flex-1 grid-cols-5 gap-1">
            {COATS.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={phase !== "play"}
                onClick={() =>
                  setWorkbench((prev) => ({ ...prev, coat: c.id }))
                }
                className={`cursor-pointer rounded-xl border py-1.5 text-[10px] ${
                  workbench.coat === c.id
                    ? "border-amber-300 bg-amber-300 text-slate-950"
                    : "border-white/10 bg-black/25 text-white"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="w-10 shrink-0 text-[11px] text-pink-200">귀</span>
          <div className="grid flex-1 grid-cols-3 gap-1">
            {EARS.map((e) => (
              <button
                key={e.id}
                type="button"
                disabled={phase !== "play"}
                onClick={() => setWorkbench((prev) => ({ ...prev, ear: e.id }))}
                className={`cursor-pointer rounded-xl border py-1.5 text-[10px] ${
                  workbench.ear === e.id
                    ? "border-amber-300 bg-amber-300 text-slate-950"
                    : "border-white/10 bg-black/25 text-white"
                }`}
              >
                {e.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="w-10 shrink-0 text-[11px] text-pink-200">소품</span>
          <div className="grid flex-1 grid-cols-4 gap-1">
            {ACCS.map((a) => (
              <button
                key={a.id}
                type="button"
                disabled={phase !== "play"}
                onClick={() => setWorkbench((prev) => ({ ...prev, acc: a.id }))}
                className={`cursor-pointer rounded-xl border py-1.5 text-[10px] ${
                  workbench.acc === a.id
                    ? "border-amber-300 bg-amber-300 text-slate-950"
                    : "border-white/10 bg-black/25 text-white"
                }`}
              >
                {a.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-pink-400/40 bg-[#181133] p-5 text-white shadow-2xl">
            <div className="flex items-center gap-3">
              <FigureCatSprite
                spec={{ coat: "mint", ear: "round", acc: "scarf" }}
                happy
                size={56}
              />
              <div>
                <span className="inline-block rounded-full bg-pink-500/25 px-2 py-0.5 text-[10px] font-bold text-pink-200">
                  피규어 조립 공방
                </span>
                <h2 className="mt-1 text-lg font-black">
                  관악 냥이 피규어 카페
                </h2>
              </div>
            </div>
            <ul className="mt-3 space-y-2 rounded-2xl border border-white/10 bg-black/25 p-3 text-xs text-pink-100">
              <li>
                • 상단 손님이 주문한 <strong>고양이 피규어(색·귀·소품)</strong>
                를 확인합니다.
              </li>
              <li>
                • 하단 파츠 버튼으로 작업대 피규어를 똑같이 조립한 뒤{" "}
                <strong>판매(Space)</strong>를 누르세요.
              </li>
              <li>
                • 판매 버튼이 초록색으로 바뀌면 완벽하게 일치한 상태입니다!
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-pink-100">
              <input
                type="checkbox"
                checked={dontShowGuide}
                onChange={(e) => setDontShowGuide(e.target.checked)}
                className="h-4 w-4 accent-amber-300"
              />
              <span>다음부터 시작 시 자동으로 닫기</span>
            </label>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full cursor-pointer rounded-2xl bg-amber-300 py-3 text-sm font-black text-slate-950 hover:bg-amber-200"
            >
              ▶ 공방 오픈 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
