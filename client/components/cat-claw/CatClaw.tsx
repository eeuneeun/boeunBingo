"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type ClawPhase = "swing" | "drop" | "grab" | "lift";
type CatCoat = "cheese" | "black" | "calico" | "gray" | "cream";
type PrizeKind =
  | "cat_cheese"
  | "cat_black"
  | "cat_calico"
  | "cat_gray"
  | "cat_cream"
  | "bread"
  | "churu"
  | "coin"
  | "cucumber";

type Prize = {
  id: number;
  kind: PrizeKind;
  x: number;
  y: number;
  r: number;
  angle: number;
  layer: number; // 0(바닥) ~ 2(맨 위)
  points: number;
  slipChance: number;
  caught: boolean;
};

type Popup = {
  id: number;
  x: number;
  y: number;
  text: string;
  tone: "good" | "bad" | "warn";
};

const STAGE_W = 340;
const STAGE_H = 330;
const RAIL_Y = 36;
const ROUND_SEC = 45;
const STORAGE_KEY = "cat_claw_best_v2";

const COAT_PALETTE: Record<
  CatCoat,
  {
    body: string;
    earInner: string;
    accent: string;
    stroke: string;
    eye: string;
  }
> = {
  cheese: {
    body: "#FDBA74",
    earInner: "#FED7AA",
    accent: "#EA580C",
    stroke: "#7C2D12",
    eye: "#0F172A",
  },
  black: {
    body: "#334155",
    earInner: "#64748B",
    accent: "#0F172A",
    stroke: "#020617",
    eye: "#FDE047",
  },
  calico: {
    body: "#FFFBEB",
    earInner: "#FBCFE8",
    accent: "#EA580C",
    stroke: "#451A03",
    eye: "#0F172A",
  },
  gray: {
    body: "#94A3B8",
    earInner: "#CBD5E1",
    accent: "#475569",
    stroke: "#1E293B",
    eye: "#0F172A",
  },
  cream: {
    body: "#FEF3C7",
    earInner: "#FDE68A",
    accent: "#D97706",
    stroke: "#78350F",
    eye: "#0F172A",
  },
};

const PRIZE_SPECS: Record<
  PrizeKind,
  { r: number; points: number; slipChance: number }
> = {
  cat_cheese: { r: 22, points: 160, slipChance: 0.14 },
  cat_black: { r: 22, points: 170, slipChance: 0.18 },
  cat_calico: { r: 23, points: 190, slipChance: 0.2 },
  cat_gray: { r: 22, points: 150, slipChance: 0.12 },
  cat_cream: { r: 21, points: 140, slipChance: 0.1 },
  bread: { r: 19, points: 130, slipChance: 0.12 },
  churu: { r: 18, points: 110, slipChance: 0.08 },
  coin: { r: 16, points: 220, slipChance: 0.26 },
  cucumber: { r: 18, points: -70, slipChance: 0.05 },
};

function createStackedPrizes(): Prize[] {
  const specs: {
    kind: PrizeKind;
    x: number;
    y: number;
    angle: number;
    layer: number;
  }[] = [
    // 바닥층 (layer 0)
    { kind: "cat_gray", x: 54, y: 286, angle: -12, layer: 0 },
    { kind: "bread", x: 112, y: 292, angle: 9, layer: 0 },
    { kind: "cat_black", x: 172, y: 290, angle: -6, layer: 0 },
    { kind: "cucumber", x: 228, y: 292, angle: 16, layer: 0 },
    { kind: "cat_cream", x: 286, y: 286, angle: 11, layer: 0 },
    // 중간층 (layer 1 - 겹침)
    { kind: "churu", x: 82, y: 258, angle: -24, layer: 1 },
    { kind: "cat_cheese", x: 142, y: 256, angle: 8, layer: 1 },
    { kind: "coin", x: 202, y: 262, angle: -8, layer: 1 },
    { kind: "cat_calico", x: 258, y: 255, angle: -14, layer: 1 },
    // 최상단 겹침층 (layer 2)
    { kind: "cat_cheese", x: 116, y: 228, angle: -10, layer: 2 },
    { kind: "bread", x: 176, y: 226, angle: 14, layer: 2 },
    { kind: "cat_cream", x: 232, y: 230, angle: -7, layer: 2 },
  ];

  return specs.map((s, i) => {
    const meta = PRIZE_SPECS[s.kind];
    return {
      id: i + 1,
      kind: s.kind,
      x: s.x,
      y: s.y,
      r: meta.r,
      angle: s.angle,
      layer: s.layer,
      points: meta.points,
      slipChance: meta.slipChance,
      caught: false,
    };
  });
}

function CatPlushSvg({ coat }: { coat: CatCoat }) {
  const pal = COAT_PALETTE[coat];
  return (
    <g>
      <ellipse cx="0" cy="18" rx="14" ry="4" fill="#0F172A" opacity="0.16" />
      <path
        d="M-14 -6 L-12 -20 L-3 -12 Z"
        fill={pal.body}
        stroke={pal.stroke}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M14 -6 L12 -20 L3 -12 Z"
        fill={pal.body}
        stroke={pal.stroke}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M-11 -8 L-10 -16 L-5 -11 Z" fill={pal.earInner} />
      <path d="M11 -8 L10 -16 L5 -11 Z" fill={pal.earInner} />
      <ellipse
        cx="0"
        cy="2"
        rx="17"
        ry="15"
        fill={pal.body}
        stroke={pal.stroke}
        strokeWidth="2.4"
      />
      {coat === "calico" && (
        <>
          <circle cx="-8" cy="-2" r="5.5" fill={pal.accent} opacity="0.85" />
          <circle cx="9" cy="5" r="5" fill="#334155" opacity="0.82" />
        </>
      )}
      {coat === "cheese" && (
        <path
          d="M-5 -13 L0 -6 L5 -13"
          fill="none"
          stroke={pal.accent}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
      <circle cx="-6" cy="0" r="2.7" fill={pal.eye} />
      <circle cx="6" cy="0" r="2.7" fill={pal.eye} />
      <circle cx="-5.2" cy="-0.8" r="0.9" fill="#FFFFFF" />
      <circle cx="6.8" cy="-0.8" r="0.9" fill="#FFFFFF" />
      <polygon points="0,3 -2.6,6.4 2.6,6.4" fill="#FB7185" />
      <path
        d="M-5 8.5 Q0 12 5 8.5"
        fill="none"
        stroke={pal.stroke}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="-10" cy="5" r="2.2" fill="#FDA4AF" opacity="0.7" />
      <circle cx="10" cy="5" r="2.2" fill="#FDA4AF" opacity="0.7" />
    </g>
  );
}

function PrizeGraphic({ prize }: { prize: Prize }) {
  return (
    <g transform={`translate(${prize.x}, ${prize.y}) rotate(${prize.angle})`}>
      {prize.kind === "cat_cheese" && <CatPlushSvg coat="cheese" />}
      {prize.kind === "cat_black" && <CatPlushSvg coat="black" />}
      {prize.kind === "cat_calico" && <CatPlushSvg coat="calico" />}
      {prize.kind === "cat_gray" && <CatPlushSvg coat="gray" />}
      {prize.kind === "cat_cream" && <CatPlushSvg coat="cream" />}

      {prize.kind === "bread" && (
        <g>
          <path
            d="M-17 0 C-17 -11, 4 -13, 12 -4 L20 -11 L17 0 L20 11 L12 4 C4 13, -17 11, -17 0 Z"
            fill="#F59E0B"
            stroke="#7C2D12"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="-9" cy="-2" r="2.2" fill="#451A03" />
          <path
            d="M-2 -6 Q1 0 -2 6 M5 -5 Q8 0 5 5"
            fill="none"
            stroke="#92400E"
            strokeWidth="1.6"
          />
        </g>
      )}

      {prize.kind === "churu" && (
        <g>
          <rect
            x="-19"
            y="-8"
            width="38"
            height="16"
            rx="5"
            fill="#FB7185"
            stroke="#881337"
            strokeWidth="2.2"
          />
          <rect
            x="-14"
            y="-4"
            width="24"
            height="8"
            rx="3"
            fill="#FFF1F2"
            opacity="0.85"
          />
          <rect
            x="12"
            y="-8"
            width="7"
            height="16"
            rx="2"
            fill="#FDE047"
            stroke="#881337"
            strokeWidth="1.8"
          />
        </g>
      )}

      {prize.kind === "coin" && (
        <g>
          <circle r="15" fill="#FDE047" stroke="#B45309" strokeWidth="2.4" />
          <circle
            r="10.5"
            fill="none"
            stroke="#D97706"
            strokeWidth="1.6"
            strokeDasharray="3 2"
          />
          <path
            d="M-4 -5 L0 5 L4 -5 M-5 0 L5 0"
            fill="none"
            stroke="#92400E"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      )}

      {prize.kind === "cucumber" && (
        <g>
          <rect
            x="-18"
            y="-8"
            width="36"
            height="16"
            rx="8"
            fill="#4ADE80"
            stroke="#14532D"
            strokeWidth="2.2"
          />
          <circle cx="-8" cy="-2" r="1.8" fill="#14532D" />
          <circle cx="4" cy="3" r="1.8" fill="#14532D" />
          <circle cx="11" cy="-2" r="1.8" fill="#14532D" />
        </g>
      )}
    </g>
  );
}

export default function CatClaw() {
  const [phase, setPhase] = useState<Phase>("title");
  const [clawX, setClawX] = useState(STAGE_W / 2);
  const [clawY, setClawY] = useState(RAIL_Y + 26);
  const [clawPhase, setClawPhase] = useState<ClawPhase>("swing");
  const [prizes, setPrizes] = useState<Prize[]>(() => createStackedPrizes());
  const [popups, setPopups] = useState<Popup[]>([]);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [caughtCount, setCaughtCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [shake, setShake] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const clawXRef = useRef(STAGE_W / 2);
  const clawYRef = useRef(RAIL_Y + 26);
  const dirRef = useRef<1 | -1>(1);
  const clawPhaseRef = useRef<ClawPhase>("swing");
  const grabTimerRef = useRef(0);
  const grabbedIdRef = useRef<number | null>(null);
  const prizesRef = useRef<Prize[]>(createStackedPrizes());
  const scoreRef = useRef(0);
  const caughtRef = useRef(0);
  const fxIdRef = useRef(1);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setBest(Number(saved) || 0);
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.08,
      type: OscillatorType = "triangle",
      gainPeak = 0.11,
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

  const spawnPopup = useCallback(
    (x: number, y: number, text: string, tone: "good" | "bad" | "warn") => {
      const id = fxIdRef.current++;
      setPopups((prev) => [...prev, { id, x, y, text, tone }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, 950);
    },
    [],
  );

  const startGame = useCallback(() => {
    const fresh = createStackedPrizes();
    prizesRef.current = fresh;
    clawXRef.current = STAGE_W / 2;
    clawYRef.current = RAIL_Y + 26;
    dirRef.current = 1;
    clawPhaseRef.current = "swing";
    grabTimerRef.current = 0;
    grabbedIdRef.current = null;
    scoreRef.current = 0;
    caughtRef.current = 0;

    setPrizes(fresh);
    setClawX(STAGE_W / 2);
    setClawY(RAIL_Y + 26);
    setClawPhase("swing");
    setPopups([]);
    setScore(0);
    setCaughtCount(0);
    setTimeLeft(ROUND_SEC);
    setPhase("play");
    playTone(587.33, 0.09, "triangle", 0.12);
  }, [playTone]);

  const dropClaw = useCallback(() => {
    if (phase !== "play" || clawPhaseRef.current !== "swing") return;
    clawPhaseRef.current = "drop";
    setClawPhase("drop");
    playTone(420, 0.07, "sine", 0.09);
  }, [phase, playTone]);

  useEffect(() => {
    if (phase !== "play") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Space" || e.key === "Enter" || e.key === "ArrowDown") {
        e.preventDefault();
        dropClaw();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, dropClaw]);

  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setBest((cur) => {
            const next = Math.max(cur, scoreRef.current);
            localStorage.setItem(STORAGE_KEY, String(next));
            return next;
          });
          setPhase("over");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      const curPhase = clawPhaseRef.current;

      if (curPhase === "swing") {
        const speed = 130 + Math.min(85, caughtRef.current * 9);
        let nx = clawXRef.current + dirRef.current * speed * dt;
        if (nx > STAGE_W - 34) {
          nx = STAGE_W - 34;
          dirRef.current = -1;
        } else if (nx < 34) {
          nx = 34;
          dirRef.current = 1;
        }
        clawXRef.current = nx;
        setClawX(nx);
      } else if (curPhase === "drop") {
        const ny = Math.min(STAGE_H - 68, clawYRef.current + 205 * dt);
        clawYRef.current = ny;
        setClawY(ny);

        const tipX = clawXRef.current;
        const tipY = ny + 34;

        // 위(layer가 큰 것 / y가 작은 것)부터 집게 아래에 닿았는지 확인
        const hitTop = prizesRef.current
          .filter((p) => !p.caught)
          .filter((p) => {
            const dx = Math.abs(p.x - tipX);
            const reachedTop =
              tipY >= p.y - p.r * 0.35 && tipY <= p.y + p.r * 0.9;
            return reachedTop && dx <= p.r * 0.65 + 6;
          })
          .sort((a, b) => b.layer - a.layer || a.y - b.y)[0];

        if (hitTop || ny >= STAGE_H - 68) {
          clawPhaseRef.current = "grab";
          grabTimerRef.current = 0.24;
          setClawPhase("grab");
          playTone(300, 0.08, "triangle", 0.09);
        }
      } else if (curPhase === "grab") {
        grabTimerRef.current -= dt;
        if (grabTimerRef.current <= 0) {
          // 집게 중심(clawX, clawY + 34) 기준 엄격한 잡기 반경 + 최상단 레이어 우선
          const tipX = clawXRef.current;
          const tipY = clawYRef.current + 34;
          const candidates = prizesRef.current
            .filter((p) => !p.caught)
            .map((p) => ({
              prize: p,
              dist: Math.hypot(p.x - tipX, p.y - tipY),
            }))
            .filter(({ prize, dist }) => dist <= prize.r * 0.72 + 8)
            .sort((a, b) => b.prize.layer - a.prize.layer || a.dist - b.dist);

          const picked = candidates[0]?.prize ?? null;
          if (picked && Math.random() < picked.slipChance) {
            // 미끄러짐 연출
            spawnPopup(picked.x, picked.y - 18, "MISS", "warn");
            grabbedIdRef.current = null;
            playTone(220, 0.1, "sawtooth", 0.08);
          } else {
            grabbedIdRef.current = picked ? picked.id : null;
            if (picked) playTone(680, 0.09, "triangle", 0.12);
          }

          clawPhaseRef.current = "lift";
          setClawPhase("lift");
        }
      } else if (curPhase === "lift") {
        const ny = clawYRef.current - 165 * dt;
        clawYRef.current = Math.max(RAIL_Y + 26, ny);
        setClawY(clawYRef.current);

        if (grabbedIdRef.current !== null) {
          const gid = grabbedIdRef.current;
          prizesRef.current = prizesRef.current.map((p) =>
            p.id === gid
              ? {
                  ...p,
                  x: clawXRef.current,
                  y: clawYRef.current + 30,
                  angle: 0,
                }
              : p,
          );
          setPrizes(prizesRef.current);
        }

        if (clawYRef.current <= RAIL_Y + 26) {
          if (grabbedIdRef.current !== null) {
            const gid = grabbedIdRef.current;
            const item = prizesRef.current.find((p) => p.id === gid);
            if (item) {
              const nextScore = Math.max(0, scoreRef.current + item.points);
              scoreRef.current = nextScore;
              setScore(nextScore);

              if (item.points < 0) {
                spawnPopup(
                  clawXRef.current,
                  RAIL_Y + 38,
                  `${item.points}`,
                  "bad",
                );
                setShake(true);
                window.setTimeout(() => setShake(false), 240);
                playTone(165, 0.16, "sawtooth", 0.11);
              } else {
                caughtRef.current += 1;
                setCaughtCount(caughtRef.current);
                spawnPopup(
                  clawXRef.current,
                  RAIL_Y + 38,
                  `+${item.points}`,
                  "good",
                );
                playTone(920, 0.1, "sine", 0.12);
              }

              prizesRef.current = prizesRef.current.filter((p) => p.id !== gid);
              setPrizes(prizesRef.current);

              if (prizesRef.current.length <= 3) {
                window.setTimeout(() => {
                  const refilled = createStackedPrizes();
                  prizesRef.current = refilled;
                  setPrizes(refilled);
                }, 380);
              }
            }
            grabbedIdRef.current = null;
          }

          clawPhaseRef.current = "swing";
          setClawPhase("swing");
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, playTone, spawnPopup]);

  const isClosed =
    clawPhase === "grab" ||
    (clawPhase === "lift" && grabbedIdRef.current !== null);
  const sortedPrizes = [...prizes].sort((a, b) => a.layer - b.layer);

  return (
    <div className="flex w-full flex-col items-center justify-center gap-3 overflow-hidden bg-amber-50/60 px-3 select-none py-10">
      {/* HUD */}
      <div className="flex w-full max-w-[380px] items-center justify-between rounded-2xl bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-xs ring-1 ring-amber-200">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-indigo-600">{score}점</span>
        <span>최고 {Math.max(best, score)}</span>
        <button
          type="button"
          onClick={() => setSoundOn((p) => !p)}
          className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-extrabold text-slate-700"
        >
          {soundOn ? "소리 ON" : "소리 OFF"}
        </button>
      </div>

      {/* 중앙 크레인 스테이지 */}
      <div
        className={`relative w-full max-w-[380px] overflow-hidden rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-indigo-50 via-amber-50 to-rose-100 shadow-lg transition-transform ${
          shake ? "translate-x-1 -rotate-[0.6deg]" : ""
        }`}
      >
        <svg
          viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
          className="block h-auto w-full"
        >
          {/* 상단 레일 */}
          <rect
            x="16"
            y={RAIL_Y - 5}
            width={STAGE_W - 32}
            height="10"
            rx="5"
            fill="#CBD5E1"
          />

          {/* 겹쳐 쌓인 인형·소품 더미 */}
          {sortedPrizes.map((p) => (
            <PrizeGraphic key={p.id} prize={p} />
          ))}

          {/* 크레인 줄 & 집게 */}
          <line
            x1={clawX}
            y1={RAIL_Y}
            x2={clawX}
            y2={clawY}
            stroke="#334155"
            strokeWidth="3.5"
          />
          <g transform={`translate(${clawX}, ${clawY})`}>
            <rect
              x="-13"
              y="-9"
              width="26"
              height="15"
              rx="5"
              fill="#6D3DF5"
              stroke="#1E1B4B"
              strokeWidth="2.2"
            />
            <path
              d={
                isClosed
                  ? "M-10 6 L-5 29 L0 22 L5 29 L10 6"
                  : "M-10 6 L-22 28 L-15 31 L-5 13 M10 6 L22 28 L15 31 L5 13"
              }
              fill="none"
              stroke="#1E1B4B"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* 점수 팝업 */}
          {popups.map((pop) => (
            <text
              key={pop.id}
              x={pop.x}
              y={pop.y}
              textAnchor="middle"
              fontSize="14"
              fontWeight="900"
              fill={
                pop.tone === "good"
                  ? "#059669"
                  : pop.tone === "warn"
                    ? "#D97706"
                    : "#E11D48"
              }
            >
              {pop.text}
            </text>
          ))}
        </svg>

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/78 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black">
              {phase === "title" ? "냥 인형뽑기" : "영업 마감!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "겹쳐 쌓인 고양이 인형·붕어빵·코인을 노려보세요! 바닥에 닿은 뒤 집게가 오므라들 때만 잡힙니다."
                : `최종 ${score}점 · 성공 ${caughtCount}회 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              {phase === "title" ? "▶ 크레인 시작" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      {/* 하단 버튼 */}
      <button
        type="button"
        disabled={phase !== "play" || clawPhase !== "swing"}
        onClick={dropClaw}
        className="w-full max-w-[380px] rounded-2xl border-2 border-indigo-700 bg-indigo-600 py-3.5 text-base font-black text-white shadow-sm transition active:scale-95 disabled:opacity-50 touch-manipulation"
      >
        {clawPhase === "swing" ? "▼ 내리기 (Space)" : "집게 작동 중..."}
      </button>
    </div>
  );
}
