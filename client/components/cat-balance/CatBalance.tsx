"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";

type Phase = "title" | "play" | "over";

interface CatToken {
  id: number;
  weight: 1 | 2 | 3;
  name: string;
  fur: string;
  ear: string;
  stroke: string;
}

interface PlacedCat {
  slot: number; // -3, -2, -1, 1, 2, 3
  cat: CatToken;
}

const SLOTS = [-3, -2, -1, 1, 2, 3] as const;
const MAX_TILT_DEG = 26;
const STORAGE_KEY = "cat_balance_best_v1";
const GUIDE_HIDE_KEY = "cat_balance_hide_guide_v1";

const CAT_SPECS: Record<1 | 2 | 3, Omit<CatToken, "id">> = {
  1: {
    weight: 1,
    name: "아기냥",
    fur: "#FFF7ED",
    ear: "#FDBA74",
    stroke: "#7C2D12",
  },
  2: {
    weight: 2,
    name: "치즈냥",
    fur: "#FDE68A",
    ear: "#F59E0B",
    stroke: "#92400E",
  },
  3: {
    weight: 3,
    name: "뚱냥이",
    fur: "#E9D5FF",
    ear: "#A855F7",
    stroke: "#581C87",
  },
};

function pickWeight(seed: number, useRandom: boolean): 1 | 2 | 3 {
  const weights: (1 | 2 | 3)[] = [1, 2, 3];
  if (!useRandom || typeof window === "undefined") {
    return weights[Math.abs(seed) % 3];
  }
  try {
    const c = window.crypto;
    if (c && typeof c.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      c.getRandomValues(buf);
      return weights[buf[0] % 3];
    }
  } catch {
    // ignore
  }
  return weights[Math.abs(seed) % 3];
}

function makeCat(id: number, useRandom: boolean): CatToken {
  const w = pickWeight(id * 7 + 1, useRandom);
  return { id, ...CAT_SPECS[w] };
}

function MiniCatSvg({ cat, size = 38 }: { cat: CatToken; size?: number }) {
  const scale = cat.weight === 1 ? 0.85 : cat.weight === 2 ? 1 : 1.15;
  return (
    <svg
      width={Math.round(size * scale)}
      height={Math.round(size * scale)}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M16 26 L13 10 L27 20 Z"
        fill={cat.ear}
        stroke={cat.stroke}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M48 26 L51 10 L37 20 Z"
        fill={cat.ear}
        stroke={cat.stroke}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <ellipse
        cx="32"
        cy="36"
        rx={cat.weight === 3 ? 22 : 19}
        ry="17"
        fill={cat.fur}
        stroke={cat.stroke}
        strokeWidth="2.4"
      />
      <circle cx="25" cy="35" r="2.8" fill="#1E1B4B" />
      <circle cx="39" cy="35" r="2.8" fill="#1E1B4B" />
      <path
        d="M29 41 Q32 44 35 41"
        stroke={cat.stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
      <text
        x="32"
        y="59"
        textAnchor="middle"
        fill={cat.stroke}
        fontSize="13"
        fontWeight="900"
      >
        {cat.weight}kg
      </text>
    </svg>
  );
}

export default function CatBalance() {
  const uid = useId().replace(/:/g, "");
  const bgGradId = `cb-bg-${uid}`;

  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [placed, setPlaced] = useState<PlacedCat[]>([]);
  const [queue, setQueue] = useState<CatToken[]>(() => [
    makeCat(1, false),
    makeCat(2, false),
    makeCat(3, false),
  ]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [streak, setStreak] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const phaseRef = useRef<Phase>("title");
  const nextIdRef = useRef(10);
  const scoreRef = useRef(0);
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
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (active && saved) setBest(Number(saved) || 0);
      const hidden = window.localStorage.getItem(GUIDE_HIDE_KEY) === "1";
      if (active && hidden) {
        setDontShowGuide(true);
        setShowGuideModal(true);
      }
    } catch {
      // ignore
    }

    if (active) {
      setQueue([makeCat(11, true), makeCat(12, true), makeCat(13, true)]);
      nextIdRef.current = 14;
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
    }, 1150);
  }, []);

  const calcTorque = (list: PlacedCat[]) =>
    list.reduce((sum, item) => sum + item.slot * item.cat.weight, 0);

  const torque = calcTorque(placed);
  const tiltDeg = Math.max(
    -MAX_TILT_DEG - 6,
    Math.min(MAX_TILT_DEG + 6, torque * 3.1),
  );

  const finishGame = useCallback(
    (finalScore: number) => {
      phaseRef.current = "over";
      setPhase("over");
      setBest((prev) => {
        const next = Math.max(prev, finalScore);
        try {
          window.localStorage.setItem(STORAGE_KEY, String(next));
        } catch {
          // ignore
        }
        return next;
      });
      playTone(170, 0.24, "sawtooth", 0.11);
    },
    [playTone],
  );

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore
    }

    const startCat = makeCat(nextIdRef.current++, true);
    const startPlaced: PlacedCat[] = [{ slot: 2, cat: startCat }];
    setPlaced(startPlaced);
    setQueue([
      makeCat(nextIdRef.current++, true),
      makeCat(nextIdRef.current++, true),
      makeCat(nextIdRef.current++, true),
    ]);
    scoreRef.current = 0;
    setScore(0);
    setStreak(0);
    setToast("좌·우 칸을 눌러 수평(0에 가깝게)을 유지하세요!");
    setShowGuideModal(false);
    phaseRef.current = "play";
    setPhase("play");
    playTone(620, 0.08, "triangle", 0.1);
  }, [dontShowGuide, playTone]);

  const placeOnSlot = useCallback(
    (slot: number) => {
      if (phaseRef.current !== "play") return;
      const current = queue[0];
      if (!current) return;

      const nextPlaced = [...placed.slice(-7), { slot, cat: current }];
      const nextTorque = calcTorque(nextPlaced);

      setPlaced(nextPlaced);
      setQueue((prev) => [
        ...prev.slice(1),
        makeCat(nextIdRef.current++, true),
      ]);

      if (Math.abs(nextTorque) > 8) {
        showToast(`앗! 시소가 기울어졌어요 (토크 ${nextTorque})`);
        finishGame(scoreRef.current);
        return;
      }

      const perfect = nextTorque === 0;
      const gained = perfect ? 200 : Math.abs(nextTorque) <= 2 ? 120 : 70;
      scoreRef.current += gained;
      setScore(scoreRef.current);
      setStreak((s) => (perfect ? s + 1 : 0));
      showToast(
        perfect
          ? `완벽 수평! +${gained}점`
          : `균형 유지 +${gained}점 (토크 ${nextTorque})`,
      );
      playTone(perfect ? 880 : 620, 0.09, "triangle", 0.1);
    },
    [finishGame, placed, playTone, queue, showToast],
  );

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

      const keyMap: Record<string, number> = {
        "1": -3,
        "2": -2,
        "3": -1,
        "4": 1,
        "5": 2,
        "6": 3,
      };
      if (keyMap[e.key] !== undefined) {
        e.preventDefault();
        placeOnSlot(keyMap[e.key]);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [placeOnSlot, showGuideModal, startGame]);

  const currentCat = queue[0];

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-indigo-950 px-3 py-3 text-white select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[460px] items-center justify-between rounded-2xl border border-indigo-700/70 bg-slate-950/90 px-3.5 py-2 text-xs font-bold">
        <span>토크 {torque > 0 ? `+${torque}` : torque}</span>
        <span className="text-sm font-black text-amber-300">{score}점</span>
        <span>
          {streak >= 1 ? `⚖️완벽 ${streak}` : `최고 ${Math.max(best, score)}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="cursor-pointer rounded-lg bg-indigo-900 px-2 py-1 text-[11px]"
          >
            규칙 (H)
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="cursor-pointer rounded-lg bg-slate-800 px-2 py-1 text-[11px]"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 시소 스테이지 */}
      <div className="relative w-full max-w-[460px] overflow-hidden rounded-3xl border border-indigo-700/60 bg-slate-950/80 p-3 shadow-2xl">
        <svg viewBox="0 0 420 220" className="block h-auto w-full rounded-2xl">
          <defs>
            <linearGradient
              id={bgGradId}
              x1="0"
              y1="0"
              x2="0"
              y2="220"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#1E1B4B" />
              <stop offset="100%" stopColor="#312E81" />
            </linearGradient>
          </defs>
          <rect width="420" height="220" rx="18" fill={`url(#${bgGradId})`} />

          {/* 받침대 삼각형 */}
          <polygon
            points="210,148 178,204 242,204"
            fill="#F59E0B"
            stroke="#FEF08A"
            strokeWidth="2.5"
          />
          <circle cx="210" cy="148" r="6" fill="#FEF08A" />

          {/* 회전하는 시소 판자 */}
          <g
            transform={`rotate(${tiltDeg} 210 144)`}
            style={{ transition: "transform 280ms ease-out" }}
          >
            <rect
              x="28"
              y="138"
              width="364"
              height="14"
              rx="7"
              fill="#E2E8F0"
              stroke="#475569"
              strokeWidth="2"
            />
            {SLOTS.map((slot) => {
              const x = 210 + slot * 52;
              return (
                <g key={slot}>
                  <line
                    x1={x}
                    y1="138"
                    x2={x}
                    y2="152"
                    stroke="#64748B"
                    strokeWidth="2"
                  />
                  <text
                    x={x}
                    y="168"
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="11"
                    fontWeight="800"
                  >
                    {slot > 0 ? `+${slot}` : slot}
                  </text>
                </g>
              );
            })}

            {/* 올라간 고양이들 */}
            {SLOTS.map((slot) => {
              const catsOnSlot = placed.filter((p) => p.slot === slot);
              const x = 210 + slot * 52;
              return catsOnSlot.map((item, idx) => (
                <g
                  key={item.cat.id}
                  transform={`translate(${x - 20}, ${96 - idx * 24})`}
                >
                  <circle
                    cx="20"
                    cy="24"
                    r="16"
                    fill={item.cat.fur}
                    stroke={item.cat.stroke}
                    strokeWidth="2.2"
                  />
                  <path
                    d="M9 13 L8 3 L17 10 Z"
                    fill={item.cat.ear}
                    stroke={item.cat.stroke}
                    strokeWidth="1.8"
                  />
                  <path
                    d="M31 13 L32 3 L23 10 Z"
                    fill={item.cat.ear}
                    stroke={item.cat.stroke}
                    strokeWidth="1.8"
                  />
                  <text
                    x="20"
                    y="28"
                    textAnchor="middle"
                    fill={item.cat.stroke}
                    fontSize="10"
                    fontWeight="900"
                  >
                    {item.cat.weight}kg
                  </text>
                </g>
              ));
            })}
          </g>
        </svg>

        <div className="mt-2 text-center text-[11px] font-bold text-amber-200">
          {toast ?? "허용 토크 범위: -8 ~ +8"}
        </div>

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/82 p-5 text-center">
            <div className="text-lg font-black">관악 냥이 캣타워 시소</div>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 균형 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/90 p-5 text-center">
            <div className="text-xl font-black">시소가 엎어졌어요!</div>
            <p className="text-xs text-slate-300">
              최종 {score}점 · 최고 {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 도전 (R)
            </button>
          </div>
        )}
      </div>

      {/* 대기 고양이 & 슬롯 버튼 */}
      <div className="w-full max-w-[460px] space-y-2 rounded-2xl border border-indigo-700/60 bg-slate-950/85 p-3">
        <div className="flex items-center justify-between text-xs font-bold">
          <div className="flex items-center gap-2">
            {currentCat && <MiniCatSvg cat={currentCat} size={42} />}
            <div>
              <div className="text-amber-300">
                다음: {currentCat?.name} ({currentCat?.weight}kg)
              </div>
              <div className="text-[10px] text-slate-400">
                올릴 눈금 칸을 선택하세요 (키 1~6)
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-6 gap-1.5">
          {SLOTS.map((slot, idx) => (
            <button
              key={slot}
              type="button"
              disabled={phase !== "play"}
              onClick={() => placeOnSlot(slot)}
              className={`cursor-pointer rounded-xl border py-2.5 text-xs font-black transition ${
                slot < 0
                  ? "border-sky-400/40 bg-sky-950/60 text-sky-100 hover:bg-sky-800"
                  : "border-rose-400/40 bg-rose-950/60 text-rose-100 hover:bg-rose-800"
              }`}
            >
              <div>{slot > 0 ? `+${slot}` : slot}</div>
              <div className="text-[9px] opacity-70">키 {idx + 1}</div>
            </button>
          ))}
        </div>
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-indigo-500/40 bg-slate-950 p-5 text-white shadow-2xl">
            <span className="inline-block rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
              물리 토크 균형
            </span>
            <h2 className="mt-2 text-xl font-black">관악 냥이 캣타워 시소</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              고양이 무게(1·2·3kg)와 거리(-3~+3)를 곱한 토크 합을 0에 가깝게
              유지하세요.
            </p>
            <ul className="mt-3 space-y-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs text-slate-200">
              <li>
                • <strong>완벽 수평 (토크 0):</strong> +200점 보너스!
              </li>
              <li>
                • <strong>주의:</strong> 토크가 ±8을 넘으면 시소가 기울어져
                게임이 끝납니다.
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
              ▶ 균형 시작 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
