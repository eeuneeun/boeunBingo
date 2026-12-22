"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type MoldStage =
  | "empty"
  | "front_raw"
  | "front_ready"
  | "back_raw"
  | "back_ready"
  | "burnt";
type FillingKind = "redbean" | "cream";
type CatCoat = "cheese" | "black" | "calico" | "gray" | "cream";
type Grade = "S" | "A" | "B" | "C";

type MoldState = {
  id: number;
  filling: FillingKind;
  stage: MoldStage;
  progress: number; // 0 ~ 100
  quality: number; // 0 ~ 100
  baseSpeed: number;
};

type CustomerOrder = {
  id: number;
  name: string;
  coat: CatCoat;
  filling: FillingKind;
  need: number;
  got: number;
  patienceSec: number;
  maxPatienceSec: number;
  lastBadge: {
    id: number;
    grade: Grade;
    points: number;
    tone: "good" | "warn" | "bad";
  } | null;
};

type FlyingBread = {
  id: number;
  filling: FillingKind;
  grade: Grade;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  active: boolean;
};

type MoldPopup = {
  id: number;
  moldId: number;
  grade: Grade;
  text: string;
  tone: "good" | "warn" | "bad";
};

type DragState = {
  moldId: number;
  filling: FillingKind;
  quality: number;
  stage: MoldStage;
  x: number;
  y: number;
  startX: number;
  startY: number;
  moved: boolean;
  hoverOrderIdx: number | null;
};

const ROUND_SECONDS = 60;
const FEVER_SECONDS = 7;
const STORAGE_KEY = "cat_bungeoppang_best_v4";

const CUSTOMER_PROFILES: { name: string; coat: CatCoat }[] = [
  { name: "치즈냥", coat: "cheese" },
  { name: "깜냥이", coat: "black" },
  { name: "삼색이", coat: "calico" },
  { name: "회색냥", coat: "gray" },
  { name: "밀크냥", coat: "cream" },
];

const COAT_PALETTE: Record<
  CatCoat,
  { body: string; earInner: string; accent: string; stroke: string }
> = {
  cheese: {
    body: "#FDBA74",
    earInner: "#FED7AA",
    accent: "#EA580C",
    stroke: "#7C2D12",
  },
  black: {
    body: "#334155",
    earInner: "#64748B",
    accent: "#0F172A",
    stroke: "#020617",
  },
  calico: {
    body: "#FFFBEB",
    earInner: "#FBCFE8",
    accent: "#EA580C",
    stroke: "#451A03",
  },
  gray: {
    body: "#94A3B8",
    earInner: "#CBD5E1",
    accent: "#475569",
    stroke: "#1E293B",
  },
  cream: {
    body: "#FEF3C7",
    earInner: "#FDE68A",
    accent: "#D97706",
    stroke: "#78350F",
  },
};

const GRADE_STYLE: Record<Grade, string> = {
  S: "bg-amber-400 text-slate-950 border-amber-600 ring-2 ring-amber-200",
  A: "bg-emerald-500 text-white border-emerald-700",
  B: "bg-sky-500 text-white border-sky-700",
  C: "bg-rose-500 text-white border-rose-700",
};
const INITIAL_MOLDS: MoldState[] = [
  {
    id: 0,
    filling: "redbean",
    stage: "empty",
    progress: 0,
    quality: 100,
    baseSpeed: 16,
  },
  {
    id: 1,
    filling: "cream",
    stage: "empty",
    progress: 0,
    quality: 100,
    baseSpeed: 17.5,
  },
  {
    id: 2,
    filling: "redbean",
    stage: "empty",
    progress: 0,
    quality: 100,
    baseSpeed: 18.5,
  },
  {
    id: 3,
    filling: "cream",
    stage: "empty",
    progress: 0,
    quality: 100,
    baseSpeed: 20,
  },
];

const INITIAL_ORDERS: CustomerOrder[] = [
  {
    id: 1,
    name: "치즈냥",
    coat: "cheese",
    filling: "redbean",
    need: 1,
    got: 0,
    patienceSec: 18,
    maxPatienceSec: 18,
    lastBadge: null,
  },
  {
    id: 2,
    name: "깜냥이",
    coat: "black",
    filling: "cream",
    need: 2,
    got: 0,
    patienceSec: 22,
    maxPatienceSec: 22,
    lastBadge: null,
  },
];

function qualityGrade(q: number): Grade {
  if (q >= 90) return "S";
  if (q >= 75) return "A";
  if (q >= 55) return "B";
  return "C";
}

function makeOrder(id: number, soldCount: number): CustomerOrder {
  const profile =
    CUSTOMER_PROFILES[Math.floor(Math.random() * CUSTOMER_PROFILES.length)];
  const filling: FillingKind = Math.random() < 0.5 ? "redbean" : "cream";
  const need = soldCount >= 3 && Math.random() < 0.5 ? 2 : 1;
  const maxPatienceSec = Math.max(
    11,
    (need === 2 ? 23 : 17) - Math.min(5, soldCount * 0.25),
  );
  return {
    id,
    name: profile.name,
    coat: profile.coat,
    filling,
    need,
    got: 0,
    patienceSec: maxPatienceSec,
    maxPatienceSec,
    lastBadge: null,
  };
}

function CatPortraitSvg({ coat, ratio }: { coat: CatCoat; ratio: number }) {
  const pal = COAT_PALETTE[coat];
  const isAngry = ratio < 0.3;
  const isWorried = !isAngry && ratio < 0.6;

  return (
    <svg
      viewBox="0 0 80 80"
      className="h-16 w-16 shrink-0 rounded-2xl bg-amber-50/90 p-1 shadow-inner"
    >
      <path
        d="M14 36 L18 10 L36 26 Z"
        fill={pal.body}
        stroke={pal.stroke}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M66 36 L62 10 L44 26 Z"
        fill={pal.body}
        stroke={pal.stroke}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M19 31 L21 16 L32 26 Z" fill={pal.earInner} />
      <path d="M61 31 L59 16 L48 26 Z" fill={pal.earInner} />
      <ellipse
        cx="40"
        cy="46"
        rx="28"
        ry="24"
        fill={pal.body}
        stroke={pal.stroke}
        strokeWidth="3"
      />
      {coat === "calico" && (
        <>
          <circle cx="24" cy="36" r="8" fill={pal.accent} opacity="0.85" />
          <circle cx="58" cy="48" r="7" fill="#334155" opacity="0.8" />
        </>
      )}
      {coat === "cheese" && (
        <path
          d="M35 23 L40 33 L45 23"
          fill="none"
          stroke={pal.accent}
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      {isAngry ? (
        <g stroke={pal.stroke} strokeWidth="3.2" strokeLinecap="round">
          <line x1="23" y1="39" x2="34" y2="45" />
          <line x1="57" y1="39" x2="46" y2="45" />
          <circle cx="29" cy="46" r="2.6" fill="#EF4444" stroke="none" />
          <circle cx="51" cy="46" r="2.6" fill="#EF4444" stroke="none" />
        </g>
      ) : (
        <>
          <circle
            cx="29"
            cy="44"
            r="4.6"
            fill={coat === "black" ? "#FDE047" : "#0F172A"}
          />
          <circle
            cx="51"
            cy="44"
            r="4.6"
            fill={coat === "black" ? "#FDE047" : "#0F172A"}
          />
          <circle cx="30.5" cy="42.5" r="1.5" fill="#FFFFFF" />
          <circle cx="52.5" cy="42.5" r="1.5" fill="#FFFFFF" />
        </>
      )}
      <polygon points="40,49 36,54 44,54" fill="#FB7185" />
      {isAngry ? (
        <path
          d="M32 62 Q40 56 48 62"
          fill="none"
          stroke={pal.stroke}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      ) : isWorried ? (
        <path
          d="M33 61 Q40 58 47 61"
          fill="none"
          stroke={pal.stroke}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M31 59 Q35.5 64 40 59 Q44.5 64 49 59"
          fill="none"
          stroke={pal.stroke}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}
      <g
        stroke={pal.stroke}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.75"
      >
        <line x1="8" y1="47" x2="19" y2="49" />
        <line x1="8" y1="55" x2="19" y2="54" />
        <line x1="72" y1="47" x2="61" y2="49" />
        <line x1="72" y1="55" x2="61" y2="54" />
      </g>
    </svg>
  );
}

function BungeoppangSvg({
  stage,
  filling,
  progress,
  className = "h-12 w-20",
}: {
  stage: MoldStage;
  filling: FillingKind;
  progress: number;
  className?: string;
}) {
  if (stage === "empty") {
    return (
      <svg viewBox="0 0 100 68" className={`${className} opacity-50`}>
        <path
          d="M14 34 C14 14, 48 10, 72 26 L90 14 L84 34 L90 54 L72 42 C48 58, 14 54, 14 34 Z"
          fill="none"
          stroke="#92400E"
          strokeWidth="3.5"
          strokeDasharray="6 5"
          strokeLinejoin="round"
        />
        <text
          x="44"
          y="39"
          textAnchor="middle"
          fontSize="13"
          fontWeight="800"
          fill="#92400E"
        >
          + 붓기
        </text>
      </svg>
    );
  }

  const isBurnt = stage === "burnt";
  const isReady = stage === "front_ready" || stage === "back_ready";
  const isBack = stage === "back_raw" || stage === "back_ready";

  let bodyFill = "#FEF3C7";
  let finFill = "#FDE68A";
  let stroke = "#B45309";

  if (isBurnt) {
    bodyFill = "#1E293B";
    finFill = "#0F172A";
    stroke = "#020617";
  } else if (stage === "front_raw") {
    bodyFill = progress > 55 ? "#FCD34D" : "#FEF3C7";
    finFill = progress > 55 ? "#F59E0B" : "#FDE68A";
  } else if (stage === "front_ready") {
    bodyFill = "#F59E0B";
    finFill = "#D97706";
    stroke = "#92400E";
  } else if (stage === "back_raw") {
    bodyFill = progress > 55 ? "#F59E0B" : "#FCD34D";
    finFill = progress > 55 ? "#D97706" : "#F59E0B";
  } else if (stage === "back_ready") {
    bodyFill = "#EA580C";
    finFill = "#C2410C";
    stroke = "#7C2D12";
  }

  const fillingColor = filling === "redbean" ? "#881337" : "#FEF08A";

  return (
    <svg
      viewBox="0 0 100 68"
      className={`${className} drop-shadow-sm transition-transform duration-150 ${
        isBack ? "-scale-x-100" : ""
      } ${isReady ? "animate-[bounce_0.9s_infinite]" : ""}`}
    >
      {isBurnt && (
        <g fill="#94A3B8" opacity="0.8">
          <circle cx="34" cy="10" r="4.5" />
          <circle cx="48" cy="6" r="5.5" />
          <circle cx="62" cy="11" r="4" />
        </g>
      )}
      <path
        d="M68 29 L91 14 L85 34 L91 54 L68 39 Z"
        fill={finFill}
        stroke={stroke}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M36 16 Q46 5 57 16"
        fill={finFill}
        stroke={stroke}
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M12 34 C12 13, 49 9, 73 27 L73 41 C49 59, 12 55, 12 34 Z"
        fill={bodyFill}
        stroke={stroke}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <ellipse
        cx="46"
        cy="34"
        rx="11"
        ry="7"
        fill={fillingColor}
        opacity={isBurnt ? 0.25 : 0.85}
      />
      <g
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.55"
      >
        <path d="M40 24 Q44 34 40 44" />
        <path d="M51 23 Q56 34 51 45" />
        <path d="M61 25 Q65 34 61 43" />
      </g>
      {isBurnt ? (
        <g stroke="#94A3B8" strokeWidth="2.4" strokeLinecap="round">
          <line x1="23" y1="26" x2="29" y2="32" />
          <line x1="29" y1="26" x2="23" y2="32" />
        </g>
      ) : (
        <>
          <circle cx="26" cy="29" r="3.4" fill="#78350F" />
          <circle cx="27" cy="28" r="1.1" fill="#FFFFFF" />
        </>
      )}
      <path
        d="M13 36 Q18 39 22 36"
        fill="none"
        stroke={stroke}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function CatBungeoppang() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [selectedFilling, setSelectedFilling] =
    useState<FillingKind>("redbean");
  const [molds, setMolds] = useState<MoldState[]>(INITIAL_MOLDS);
  const [orders, setOrders] = useState<CustomerOrder[]>(INITIAL_ORDERS);

  const [satisfactionScore, setSatisfactionScore] = useState(0);
  const [best, setBest] = useState(0);
  const [sold, setSold] = useState(0);
  const [combo, setCombo] = useState(0);
  const [feverLeft, setFeverLeft] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [feedback, setFeedback] = useState("");
  const [shake, setShake] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const [dragState, setDragState] = useState<DragState | null>(null);
  const [flyingBreads, setFlyingBreads] = useState<FlyingBread[]>([]);
  const [moldPopups, setMoldPopups] = useState<MoldPopup[]>([]);

  const moldsRef = useRef<MoldState[]>(INITIAL_MOLDS);
  const ordersRef = useRef<CustomerOrder[]>(INITIAL_ORDERS);
  const orderCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const moldBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const dragRef = useRef<DragState | null>(null);

  const orderIdRef = useRef(3);
  const fxIdRef = useRef(1);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const feverRef = useRef(0);
  const soldRef = useRef(0);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setBest(Math.round(Number(saved) || 0));
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.08,
      type: OscillatorType = "triangle",
      gainPeak = 0.12,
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
        // 무시
      }
    },
    [],
  );

  const saveBest = useCallback((val: number) => {
    const rounded = Math.round(val);
    setBest((prev) => {
      const next = Math.max(prev, rounded);
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const flashFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((cur) => (cur === msg ? "" : cur));
    }, 1050);
  }, []);

  const triggerShake = useCallback(() => {
    setShake(true);
    window.setTimeout(() => setShake(false), 280);
  }, []);

  const spawnMoldPopup = useCallback(
    (
      moldId: number,
      grade: Grade,
      text: string,
      tone: "good" | "warn" | "bad",
    ) => {
      const id = fxIdRef.current++;
      setMoldPopups((prev) => [...prev, { id, moldId, grade, text, tone }]);
      window.setTimeout(() => {
        setMoldPopups((prev) => prev.filter((p) => p.id !== id));
      }, 1100);
    },
    [],
  );

  const launchFlyingBread = useCallback(
    (
      moldId: number,
      targetOrderIdx: number,
      filling: FillingKind,
      grade: Grade,
    ) => {
      const fromEl = moldBtnRefs.current[moldId];
      const toEl = orderCardRefs.current[targetOrderIdx];
      if (!fromEl || !toEl) return;

      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();
      const id = fxIdRef.current++;

      const startX = fromRect.left + fromRect.width / 2;
      const startY = fromRect.top + fromRect.height / 2;
      const endX = toRect.left + toRect.width / 2;
      const endY = toRect.top + toRect.height / 2;

      const item: FlyingBread = {
        id,
        filling,
        grade,
        startX,
        startY,
        endX,
        endY,
        active: false,
      };
      setFlyingBreads((prev) => [...prev, item]);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlyingBreads((prev) =>
            prev.map((f) => (f.id === id ? { ...f, active: true } : f)),
          );
        });
      });

      window.setTimeout(() => {
        setFlyingBreads((prev) => prev.filter((f) => f.id !== id));
      }, 420);
    },
    [],
  );

  const startGame = useCallback(() => {
    const resetMolds = INITIAL_MOLDS.map((m) => ({
      ...m,
      stage: "empty" as MoldStage,
      progress: 0,
      quality: 100,
    }));
    const resetOrders = [makeOrder(1, 0), makeOrder(2, 0)];
    orderIdRef.current = 3;

    moldsRef.current = resetMolds;
    ordersRef.current = resetOrders;
    dragRef.current = null;
    scoreRef.current = 0;
    comboRef.current = 0;
    feverRef.current = 0;
    soldRef.current = 0;

    setMolds(resetMolds);
    setOrders(resetOrders);
    setDragState(null);
    setMoldPopups([]);
    setFlyingBreads([]);
    setSatisfactionScore(0);
    setCombo(0);
    setFeverLeft(0);
    setSold(0);
    setTimeLeft(ROUND_SECONDS);
    setFeedback("");
    setPhase("play");
    playTone(587.33, 0.09, "triangle", 0.13);
  }, [playTone]);

  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          saveBest(scoreRef.current);
          setPhase("over");
          [523.25, 440, 329.63].forEach((f, idx) => {
            window.setTimeout(
              () => playTone(f, 0.13, "triangle", 0.12),
              idx * 75,
            );
          });
          return 0;
        }
        return prev - 1;
      });
      if (feverRef.current > 0) {
        feverRef.current -= 1;
        setFeverLeft(feverRef.current);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, saveBest, playTone]);

  // 4개 틀 굽기/품질 감소 + 손님 대기시간 루프
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const difficultyMult = 1 + Math.min(0.65, soldRef.current * 0.025);

      const nextMolds = moldsRef.current.map((mold) => {
        if (mold.stage === "empty" || mold.stage === "burnt") return mold;
        const speedBoost =
          mold.stage === "front_ready" || mold.stage === "back_ready"
            ? 0.85
            : 1.0;
        const nextProgress =
          mold.progress + mold.baseSpeed * difficultyMult * speedBoost * dt;
        const overcookedDrop =
          mold.stage === "front_ready" || mold.stage === "back_ready"
            ? dt * 9
            : 0;
        const nextQuality = Math.max(15, mold.quality - overcookedDrop);

        if (nextProgress >= 100) {
          if (mold.stage === "front_raw") {
            return {
              ...mold,
              stage: "front_ready" as MoldStage,
              progress: 50,
              quality: nextQuality,
            };
          }
          if (mold.stage === "back_raw") {
            return {
              ...mold,
              stage: "back_ready" as MoldStage,
              progress: 50,
              quality: nextQuality,
            };
          }
          return {
            ...mold,
            stage: "burnt" as MoldStage,
            progress: 100,
            quality: 0,
          };
        }
        return { ...mold, progress: nextProgress, quality: nextQuality };
      });

      let someoneLeft = false;
      const nextOrders = ordersRef.current.map((order) => {
        const nextSec = order.patienceSec - dt;
        if (nextSec <= 0) {
          someoneLeft = true;
          return makeOrder(orderIdRef.current++, soldRef.current);
        }
        return { ...order, patienceSec: nextSec };
      });

      if (someoneLeft) {
        comboRef.current = 0;
        feverRef.current = 0;
        setCombo(0);
        setFeverLeft(0);
        scoreRef.current = Math.max(0, Math.round(scoreRef.current - 30));
        setSatisfactionScore(scoreRef.current);
        triggerShake();
        flashFeedback("손님이 기다리다 떠났어요! -30");
        playTone(165, 0.18, "sawtooth", 0.11);
      }

      moldsRef.current = nextMolds;
      ordersRef.current = nextOrders;
      setMolds(nextMolds);
      setOrders(nextOrders);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, flashFeedback, triggerShake, playTone]);

  const deliverToOrder = useCallback(
    (
      moldId: number,
      preferredOrderIdx: number | null,
      isUndercooked: boolean,
      rawQuality: number,
    ) => {
      const current = moldsRef.current;
      const target = current.find((m) => m.id === moldId);
      if (!target) return;

      const finalQuality = isUndercooked
        ? Math.max(
            15,
            rawQuality - Math.round(25 + (1 - target.progress / 100) * 30),
          )
        : rawQuality;
      const grade = qualityGrade(finalQuality);

      const ordersNow = ordersRef.current;
      let matchIdx = -1;
      if (preferredOrderIdx !== null && ordersNow[preferredOrderIdx]) {
        matchIdx =
          ordersNow[preferredOrderIdx].filling === target.filling
            ? preferredOrderIdx
            : -1;
      } else {
        matchIdx = ordersNow.findIndex((o) => o.filling === target.filling);
      }

      // 틀 초기화
      const nextMolds = current.map((m) =>
        m.id === moldId
          ? { ...m, stage: "empty" as MoldStage, progress: 0, quality: 100 }
          : m,
      );
      moldsRef.current = nextMolds;
      setMolds(nextMolds);

      if (matchIdx === -1) {
        comboRef.current = 0;
        setCombo(0);
        scoreRef.current = Math.max(0, Math.round(scoreRef.current - 15));
        setSatisfactionScore(scoreRef.current);
        triggerShake();
        spawnMoldPopup(moldId, "C", "주문 불일치 -15", "bad");
        flashFeedback("해당 손님 주문과 다른 맛이에요! -15");
        playTone(210, 0.12, "sawtooth", 0.1);
        return;
      }

      const matchedOrder = ordersNow[matchIdx];
      const patienceRatio = Math.max(
        0,
        matchedOrder.patienceSec / matchedOrder.maxPatienceSec,
      );
      const nextCombo = comboRef.current + 1;
      comboRef.current = nextCombo;
      setCombo(nextCombo);

      let startedFever = false;
      if (nextCombo >= 5 && feverRef.current === 0) {
        feverRef.current = FEVER_SECONDS;
        setFeverLeft(FEVER_SECONDS);
        startedFever = true;
      }

      const mult = feverRef.current > 0 ? 2 : 1;
      const baseCalc = isUndercooked
        ? finalQuality * 0.7 + patienceRatio * 20
        : finalQuality + patienceRatio * 40 + Math.min(35, (nextCombo - 1) * 7);
      const gained = Math.round(baseCalc * mult);

      scoreRef.current += gained;
      setSatisfactionScore(scoreRef.current);
      soldRef.current += 1;
      setSold(soldRef.current);

      launchFlyingBread(moldId, matchIdx, target.filling, grade);

      const badgeId = fxIdRef.current++;
      const badgeTone: "good" | "warn" | "bad" =
        grade === "S" || grade === "A"
          ? "good"
          : grade === "B"
            ? "warn"
            : "bad";

      const nextOrders = ordersNow.map((o, idx) => {
        if (idx !== matchIdx) return o;
        const badge = { id: badgeId, grade, points: gained, tone: badgeTone };
        if (o.got + 1 >= o.need) {
          const replacement = makeOrder(orderIdRef.current++, soldRef.current);
          return { ...replacement, lastBadge: badge };
        }
        return {
          ...o,
          got: o.got + 1,
          patienceSec: Math.min(o.maxPatienceSec, o.patienceSec + 5),
          lastBadge: badge,
        };
      });
      ordersRef.current = nextOrders;
      setOrders(nextOrders);

      window.setTimeout(() => {
        setOrders((prev) =>
          prev.map((o) =>
            o.lastBadge?.id === badgeId ? { ...o, lastBadge: null } : o,
          ),
        );
      }, 1150);

      spawnMoldPopup(moldId, grade, `${grade}급 +${gained}`, badgeTone);

      if (startedFever) {
        flashFeedback(`🔥 피버! ${grade}급 만족도 +${gained}`);
        [783.99, 1046.5, 1318.5].forEach((f, idx) => {
          window.setTimeout(() => playTone(f, 0.09, "sine", 0.13), idx * 55);
        });
      } else {
        flashFeedback(`${grade}급 전달! +${gained}`);
        playTone(grade === "S" ? 1046.5 : 880, 0.08, "triangle", 0.12);
      }
    },
    [launchFlyingBread, spawnMoldPopup, flashFeedback, triggerShake, playTone],
  );

  const findHoveredOrderIdx = useCallback(
    (clientX: number, clientY: number): number | null => {
      for (let i = 0; i < orderCardRefs.current.length; i += 1) {
        const el = orderCardRefs.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (
          clientX >= rect.left - 8 &&
          clientX <= rect.right + 8 &&
          clientY >= rect.top - 12 &&
          clientY <= rect.bottom + 12
        ) {
          return i;
        }
      }
      return null;
    },
    [],
  );

  const handleMoldPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, moldId: number) => {
      if (phase !== "play") return;
      const target = moldsRef.current.find((m) => m.id === moldId);
      if (!target) return;

      if (target.stage === "back_ready" || target.stage === "back_raw") {
        e.currentTarget.setPointerCapture(e.pointerId);
        const state: DragState = {
          moldId,
          filling: target.filling,
          quality: target.quality,
          stage: target.stage,
          x: e.clientX,
          y: e.clientY,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
          hoverOrderIdx: null,
        };
        dragRef.current = state;
        setDragState(state);
      }
    },
    [phase],
  );

  const handleMoldPointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const moved = cur.moved || dist > 10;
      const hoverOrderIdx = moved
        ? findHoveredOrderIdx(e.clientX, e.clientY)
        : null;
      const next: DragState = {
        ...cur,
        x: e.clientX,
        y: e.clientY,
        moved,
        hoverOrderIdx,
      };
      dragRef.current = next;
      setDragState(next);
    },
    [findHoveredOrderIdx],
  );

  const handleMoldPointerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, moldId: number) => {
      const cur = dragRef.current;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      if (cur && cur.moldId === moldId && cur.moved) {
        const dropOrderIdx = findHoveredOrderIdx(e.clientX, e.clientY);
        dragRef.current = null;
        setDragState(null);

        if (dropOrderIdx !== null) {
          deliverToOrder(
            moldId,
            dropOrderIdx,
            cur.stage === "back_raw",
            cur.quality,
          );
        } else {
          flashFeedback("고양이 카드 위로 드래그해서 주세요!");
        }
        return;
      }

      dragRef.current = null;
      setDragState(null);

      const target = moldsRef.current.find((m) => m.id === moldId);
      if (!target) return;

      // 1) 빈 틀 -> 반죽 붓기
      if (target.stage === "empty") {
        const next = moldsRef.current.map((m) =>
          m.id === moldId
            ? {
                ...m,
                filling: selectedFilling,
                stage: "front_raw" as MoldStage,
                progress: 0,
                quality: 100,
              }
            : m,
        );
        moldsRef.current = next;
        setMolds(next);
        playTone(460, 0.06, "sine", 0.09);
        return;
      }

      // 2) 앞면 덜 익음 -> 그대로 뒤집되 품질 하락
      if (target.stage === "front_raw") {
        const penalty = Math.round(22 + (1 - target.progress / 100) * 34);
        const nextQuality = Math.max(15, target.quality - penalty);
        const next = moldsRef.current.map((m) =>
          m.id === moldId
            ? {
                ...m,
                stage: "back_raw" as MoldStage,
                progress: 0,
                quality: nextQuality,
              }
            : m,
        );
        moldsRef.current = next;
        setMolds(next);
        spawnMoldPopup(
          moldId,
          qualityGrade(nextQuality),
          `조기 뒤집기 -${penalty}`,
          "warn",
        );
        flashFeedback(`덜 익었는데 뒤집음! 품질 -${penalty}`);
        playTone(330, 0.09, "triangle", 0.1);
        return;
      }

      // 3) 앞면 완성 -> 뒤집기
      if (target.stage === "front_ready") {
        const next = moldsRef.current.map((m) =>
          m.id === moldId
            ? { ...m, stage: "back_raw" as MoldStage, progress: 0 }
            : m,
        );
        moldsRef.current = next;
        setMolds(next);
        playTone(640, 0.07, "triangle", 0.11);
        return;
      }

      // 4) 뒷면 덜 익음 / 완성 탭 -> 자동 매칭 전달
      if (target.stage === "back_raw" || target.stage === "back_ready") {
        deliverToOrder(
          moldId,
          null,
          target.stage === "back_raw",
          target.quality,
        );
        return;
      }

      // 5) 탄 붕어빵 폐기
      comboRef.current = 0;
      feverRef.current = 0;
      setCombo(0);
      setFeverLeft(0);
      scoreRef.current = Math.max(0, Math.round(scoreRef.current - 25));
      setSatisfactionScore(scoreRef.current);
      triggerShake();
      spawnMoldPopup(moldId, "C", "탐 -25", "bad");
      flashFeedback("탔어요! 폐기 -25");
      playTone(170, 0.16, "sawtooth", 0.12);

      const next = moldsRef.current.map((m) =>
        m.id === moldId
          ? { ...m, stage: "empty" as MoldStage, progress: 0, quality: 100 }
          : m,
      );
      moldsRef.current = next;
      setMolds(next);
    },
    [
      findHoveredOrderIdx,
      deliverToOrder,
      flashFeedback,
      selectedFilling,
      playTone,
      spawnMoldPopup,
      triggerShake,
    ],
  );

  const stageLabel = (mold: MoldState) => {
    switch (mold.stage) {
      case "empty":
        return selectedFilling === "redbean" ? "팥 반죽 붓기" : "슈크림 붓기";
      case "front_raw":
        return "앞면 굽는 중 (탭: 조기 뒤집기)";
      case "front_ready":
        return "앞면 완성 · 뒤집기!";
      case "back_raw":
        return "드래그/탭으로 전달";
      case "back_ready":
        return "고양이에게 드래그!";
      case "burnt":
        return "탐 · 버리기";
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-indigo-600">
          만족도 {Math.round(satisfactionScore)}
        </span>
        <span>최고 {Math.round(best)}</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
        >
          {soundOn ? "소리 ON" : "소리 OFF"}
        </button>
      </div>

      {/* 손님 고양이 카드 (드래그 드롭 타겟 + 등급 배지 팝업) */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {orders.map((order, idx) => {
          const ratio = Math.max(
            0,
            Math.min(1, order.patienceSec / order.maxPatienceSec),
          );
          const urgent = ratio < 0.3;
          const isRedbean = order.filling === "redbean";
          const isHovered = dragState?.moved && dragState.hoverOrderIdx === idx;

          return (
            <div
              key={order.id}
              ref={(el) => {
                orderCardRefs.current[idx] = el;
              }}
              className={`relative flex items-center gap-3 rounded-2xl border-2 p-2.5 shadow-sm transition ${
                isHovered
                  ? "scale-[1.02] border-indigo-500 bg-indigo-50 ring-4 ring-indigo-200"
                  : urgent
                    ? "border-rose-500 bg-rose-50 ring-2 ring-rose-300"
                    : "border-amber-300 bg-white"
              }`}
            >
              {order.lastBadge && (
                <div
                  className={`pointer-events-none absolute -top-3 right-2 z-20 flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-xs font-black shadow-md animate-bounce ${
                    GRADE_STYLE[order.lastBadge.grade]
                  }`}
                >
                  <span>{order.lastBadge.grade}급</span>
                  <span>+{order.lastBadge.points}</span>
                </div>
              )}

              <CatPortraitSvg coat={order.coat} ratio={ratio} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-sm font-black text-slate-900">
                    {order.name}
                  </span>
                  <span
                    className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-black ${
                      isRedbean
                        ? "bg-rose-600 text-white"
                        : "bg-amber-400 text-slate-950"
                    }`}
                  >
                    {isRedbean ? "팥" : "슈크림"} {order.got}/{order.need}
                  </span>
                </div>

                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-[11px] font-bold text-slate-500">
                    대기
                  </span>
                  <span
                    className={`text-lg font-black tabular-nums leading-none ${
                      urgent ? "text-rose-600" : "text-slate-900"
                    }`}
                  >
                    {Math.max(0, Math.ceil(order.patienceSec))}s
                  </span>
                </div>

                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    style={{ width: `${ratio * 100}%` }}
                    className={`h-full transition-[width] duration-75 ${
                      urgent
                        ? "bg-rose-500"
                        : ratio < 0.6
                          ? "bg-amber-400"
                          : "bg-emerald-500"
                    }`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 반죽 선택 & 피드백 바 */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-300/70 bg-white px-3 py-2 shadow-2xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedFilling("redbean")}
            className={`rounded-xl px-3 py-1.5 text-xs font-black transition touch-manipulation ${
              selectedFilling === "redbean"
                ? "bg-rose-600 text-white shadow-xs"
                : "bg-rose-50 text-rose-800"
            }`}
          >
            팥 반죽
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilling("cream")}
            className={`rounded-xl px-3 py-1.5 text-xs font-black transition touch-manipulation ${
              selectedFilling === "cream"
                ? "bg-amber-400 text-slate-950 shadow-xs"
                : "bg-amber-50 text-amber-900"
            }`}
          >
            슈크림 반죽
          </button>
        </div>
        {feverLeft > 0 ? (
          <span className="animate-pulse rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-black text-white">
            FEVER {feverLeft}s
          </span>
        ) : (
          <span className="truncate text-xs font-extrabold text-pink-600">
            {feedback || `${sold}개 전달`}
          </span>
        )}
      </div>

      {/* 4개 틀 멀티태스킹 보드 */}
      <div
        className={`relative grid grid-cols-2 gap-2.5 rounded-3xl border-2 bg-gradient-to-b from-amber-100/90 to-orange-100/90 p-3 shadow-md transition-transform ${
          feverLeft > 0
            ? "border-rose-500 ring-4 ring-rose-300/75"
            : "border-slate-900/15"
        } ${shake ? "translate-x-1 -rotate-[0.6deg]" : ""}`}
      >
        {molds.map((mold, idx) => {
          const isReady =
            mold.stage === "front_ready" || mold.stage === "back_ready";
          const isBurnt = mold.stage === "burnt";
          const grade = qualityGrade(mold.quality);
          const popups = moldPopups.filter((p) => p.moldId === mold.id);
          const isDraggingThis =
            dragState?.moved && dragState.moldId === mold.id;

          return (
            <button
              key={mold.id}
              ref={(el) => {
                moldBtnRefs.current[idx] = el;
              }}
              type="button"
              disabled={phase !== "play"}
              onPointerDown={(e) => handleMoldPointerDown(e, mold.id)}
              onPointerMove={handleMoldPointerMove}
              onPointerUp={(e) => handleMoldPointerUp(e, mold.id)}
              onPointerCancel={(e) => handleMoldPointerUp(e, mold.id)}
              className={`relative flex h-40 flex-col justify-between rounded-2xl border-2 p-2.5 text-left transition active:scale-95 touch-none ${
                isDraggingThis
                  ? "opacity-40 scale-95"
                  : isBurnt
                    ? "border-slate-900 bg-slate-800 text-rose-200"
                    : isReady
                      ? "border-emerald-500 bg-emerald-50 text-slate-900 ring-2 ring-emerald-300"
                      : mold.stage === "empty"
                        ? "border-dashed border-amber-500/70 bg-white/85 text-slate-700"
                        : "border-amber-400 bg-white text-slate-900"
              }`}
            >
              {popups.map((p) => (
                <div
                  key={p.id}
                  className={`pointer-events-none absolute -top-2.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-black shadow-md ${
                    GRADE_STYLE[p.grade]
                  }`}
                >
                  {p.text}
                </div>
              ))}

              <div className="flex items-center justify-between text-[11px] font-black">
                <span>틀 #{mold.id + 1}</span>
                <div className="flex items-center gap-1">
                  {mold.stage !== "empty" && (
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] ${
                        grade === "S" || grade === "A"
                          ? "bg-emerald-100 text-emerald-800"
                          : grade === "B"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {grade}급 {Math.round(mold.quality)}
                    </span>
                  )}
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] ${
                      mold.stage === "empty"
                        ? "bg-slate-100 text-slate-500"
                        : mold.filling === "redbean"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {mold.stage === "empty"
                      ? "비어있음"
                      : mold.filling === "redbean"
                        ? "팥"
                        : "슈크림"}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center">
                <BungeoppangSvg
                  stage={mold.stage}
                  filling={mold.filling}
                  progress={mold.progress}
                />
                <span className="mt-0.5 text-[10px] font-extrabold text-slate-700">
                  {stageLabel(mold)}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  style={{ width: `${Math.min(100, mold.progress)}%` }}
                  className={`h-full transition-[width] duration-75 ${
                    isBurnt
                      ? "bg-rose-500"
                      : isReady
                        ? "bg-emerald-500"
                        : "bg-amber-400"
                  }`}
                />
              </div>
            </button>
          );
        })}

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/78 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black">
              {phase === "title" ? "냥 붕어빵 타이쿤" : "영업 마감!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "완성된 붕어빵을 손님 고양이 카드로 드래그하거나 탭해서 전달하세요!"
                : `최종 만족도: ${Math.round(satisfactionScore)} · 전달 ${sold}개 · 최고 ${Math.round(best)}`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              {phase === "title" ? "▶ 장사 시작" : "↻ 다시 영업하기"}
            </button>
          </div>
        )}
      </div>

      {/* 드래그 중인 붕어빵 플로팅 모션 */}
      {dragState?.moved && (
        <div
          style={{ left: dragState.x, top: dragState.y }}
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center rounded-2xl border-2 border-amber-500 bg-white/95 px-2.5 py-1.5 shadow-2xl"
        >
          <span
            className={`mb-0.5 rounded-full border px-2 py-0.5 text-[10px] font-black ${
              GRADE_STYLE[qualityGrade(dragState.quality)]
            }`}
          >
            {qualityGrade(dragState.quality)}급
          </span>
          <BungeoppangSvg
            stage={dragState.stage}
            filling={dragState.filling}
            progress={80}
            className="h-11 w-20"
          />
        </div>
      )}

      {/* 고양이에게 날아가는 궤적 모션 */}
      {flyingBreads.map((f) => (
        <div
          key={f.id}
          style={{
            left: f.active ? f.endX : f.startX,
            top: f.active ? f.endY : f.startY,
            transform: f.active
              ? "translate(-50%, -50%) scale(0.72) rotate(-14deg)"
              : "translate(-50%, -50%) scale(1.08) rotate(0deg)",
            opacity: f.active ? 0.15 : 1,
            transition:
              "left 380ms cubic-bezier(0.22, 1, 0.36, 1), top 380ms cubic-bezier(0.22, 1, 0.36, 1), transform 380ms ease-out, opacity 380ms ease-in",
          }}
          className="pointer-events-none fixed z-50 flex flex-col items-center"
        >
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-black shadow ${
              GRADE_STYLE[f.grade]
            }`}
          >
            {f.grade}급
          </span>
          <BungeoppangSvg
            stage="back_ready"
            filling={f.filling}
            progress={80}
            className="h-11 w-20"
          />
        </div>
      ))}

      <div className="flex items-center justify-between text-xs font-bold text-slate-500">
        <span>
          {combo >= 2
            ? `🔥 ${combo}콤보 만족도 보너스`
            : "드래그로 고양이에게 전달"}
        </span>
        <span>전달: {sold}개</span>
      </div>
    </div>
  );
}
