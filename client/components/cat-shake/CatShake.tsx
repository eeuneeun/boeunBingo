"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";

type Popup = {
  id: number;
  text: string;
  good: boolean;
};

const ROUND_SEC = 40;
const STORAGE_KEY = "cat_shake_best";

export default function CatShake() {
  const [phase, setPhase] = useState<Phase>("title");
  const [foam, setFoam] = useState(18); // 0 ~ 100
  const [shaking, setShaking] = useState(false);
  const [tiltDeg, setTiltDeg] = useState(0);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [served, setServed] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [soundOn, setSoundOn] = useState(true);

  const holdingRef = useRef(false);
  const foamRef = useRef(18);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const servedRef = useRef(0);
  const popupIdRef = useRef(1);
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

  const pushPopup = useCallback((text: string, good: boolean) => {
    const id = popupIdRef.current++;
    setPopups((prev) => [...prev.slice(-4), { id, text, good }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 750);
  }, []);

  const startGame = useCallback(() => {
    holdingRef.current = false;
    foamRef.current = 18;
    scoreRef.current = 0;
    comboRef.current = 0;
    servedRef.current = 0;

    setFoam(18);
    setShaking(false);
    setTiltDeg(0);
    setPopups([]);
    setScore(0);
    setCombo(0);
    setServed(0);
    setTimeLeft(ROUND_SEC);
    setPhase("play");
    playTone(620, 0.09, "triangle", 0.12);
  }, [playTone]);

  const pulseShake = useCallback(() => {
    if (phase !== "play") return;
    foamRef.current = Math.min(100, foamRef.current + 9.5);
    setFoam(Math.round(foamRef.current));
    playTone(460 + foamRef.current * 4, 0.045, "sine", 0.07);
  }, [phase, playTone]);

  const serveDrink = useCallback(() => {
    if (phase !== "play") return;
    const f = foamRef.current;
    holdingRef.current = false;
    setShaking(false);

    if (f >= 74 && f <= 95) {
      const nextCombo = comboRef.current + 1;
      comboRef.current = nextCombo;
      servedRef.current += 1;
      const gained = 200 + (nextCombo - 1) * 55 + (f >= 83 && f <= 90 ? 70 : 0);
      scoreRef.current += gained;
      setCombo(nextCombo);
      setServed(servedRef.current);
      setScore(scoreRef.current);
      pushPopup(
        f >= 83 && f <= 90 ? `PERFECT +${gained}` : `SERVE +${gained}`,
        true,
      );
      playTone(840 + Math.min(320, nextCombo * 45), 0.12, "triangle", 0.13);
    } else if (f < 74) {
      comboRef.current = 0;
      setCombo(0);
      pushPopup("거품 부족", false);
      playTone(230, 0.1, "sawtooth", 0.08);
    } else {
      comboRef.current = 0;
      setCombo(0);
      scoreRef.current = Math.max(0, scoreRef.current - 90);
      setScore(scoreRef.current);
      pushPopup("넘침! -90", false);
      playTone(165, 0.16, "sawtooth", 0.1);
    }

    foamRef.current = 16;
    setFoam(16);
  }, [phase, pushPopup, playTone]);

  // 키보드 조작
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === "r" || e.key === "R") && phase === "over") {
        e.preventDefault();
        startGame();
        return;
      }
      if (phase !== "play") return;
      if (e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) pulseShake();
        holdingRef.current = true;
        setShaking(true);
      } else if (e.key === "Enter" || e.key.toLowerCase() === "s") {
        if (e.repeat) return;
        e.preventDefault();
        serveDrink();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        holdingRef.current = false;
        setShaking(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [phase, pulseShake, serveDrink, startGame]);

  // 타이머
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          holdingRef.current = false;
          setShaking(false);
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

  // 거품 상승 & 감쇠 루프
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      let f = foamRef.current;
      if (holdingRef.current) {
        f += 34 * dt;
        setTiltDeg(Math.sin(now * 0.045) * 14);
      } else {
        f -= 11 * dt;
        setTiltDeg(0);
      }

      if (f >= 100) {
        holdingRef.current = false;
        setShaking(false);
        comboRef.current = 0;
        setCombo(0);
        scoreRef.current = Math.max(0, scoreRef.current - 120);
        setScore(scoreRef.current);
        pushPopup("폭발! -120", false);
        playTone(150, 0.2, "sawtooth", 0.12);
        f = 16;
      } else if (f < 0) {
        f = 0;
      }

      foamRef.current = f;
      setFoam(Math.round(f));

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, playTone, pushPopup]);

  const zoneTone =
    foam > 95 ? "bg-rose-500" : foam >= 74 ? "bg-emerald-500" : "bg-amber-400";
  const fillHeight = Math.max(12, Math.min(132, (foam / 100) * 132));

  return (
    <div className="flex w-full flex-col items-center justify-center gap-2.5 overflow-hidden bg-amber-50/75 px-3 select-none h-[calc(100dvh-140px)]">
      {/* HUD */}
      <div className="flex w-full max-w-[390px] items-center justify-between rounded-2xl bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-xs ring-1 ring-amber-200">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-indigo-600">{score}점</span>
        <span className="text-xs font-extrabold text-pink-600">
          {combo > 1 ? `${combo} COMBO` : `완성 ${served}잔`}
        </span>
        <button
          type="button"
          onClick={() => setSoundOn((p) => !p)}
          className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-extrabold text-slate-700"
        >
          {soundOn ? "소리 ON" : "소리 OFF"}
        </button>
      </div>

      {/* 중앙 셰이커 스테이지 */}
      <div className="relative flex w-full max-w-[390px] flex-col items-center justify-center rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-amber-50 to-orange-100/80 p-4 shadow-lg">
        {/* 목표 존 게이지 */}
        <div className="mb-2 flex w-full items-center gap-2 text-xs font-black text-slate-700">
          <span className="shrink-0">거품 {foam}%</span>
          <div className="relative h-3.5 flex-1 overflow-hidden rounded-full bg-slate-200">
            <div
              className="absolute top-0 bottom-0 left-[74%] w-[21%] bg-emerald-500/25"
              aria-hidden="true"
            />
            <div
              className={`h-full transition-[width] duration-75 ${zoneTone}`}
              style={{ width: `${foam}%` }}
            />
          </div>
          <span className="shrink-0 text-emerald-700">74~95%</span>
        </div>

        {/* SVG 셰이커 */}
        <svg viewBox="0 0 260 220" className="h-[210px] w-full max-w-[280px]">
          <g transform={`translate(130, 118) rotate(${tiltDeg})`}>
            {/* 컵 외곽 클립 */}
            <defs>
              <clipPath id="cupClip">
                <path d="M-46 -56 L46 -56 L36 68 Q34 80 20 80 L-20 80 Q-34 80 -36 68 Z" />
              </clipPath>
            </defs>
            <g clipPath="url(#cupClip)">
              <rect x="-52" y="-60" width="104" height="146" fill="#FEF3C7" />
              <rect
                x="-52"
                y={80 - fillHeight}
                width="104"
                height={fillHeight + 8}
                fill={foam >= 74 ? "#F59E0B" : "#D97706"}
              />
              <rect
                x="-52"
                y={80 - fillHeight - 10}
                width="104"
                height="14"
                fill="#FFFBEB"
                opacity="0.92"
              />
            </g>
            <path
              d="M-46 -56 L46 -56 L36 68 Q34 80 20 80 L-20 80 Q-34 80 -36 68 Z"
              fill="none"
              stroke="#451A03"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {/* 고양이 뚜껑 */}
            <path
              d="M-34 -56 L-28 -78 L-10 -60 Z"
              fill="#FDBA74"
              stroke="#451A03"
              strokeWidth="3"
            />
            <path
              d="M34 -56 L28 -78 L10 -60 Z"
              fill="#FDBA74"
              stroke="#451A03"
              strokeWidth="3"
            />
            <rect
              x="-52"
              y="-66"
              width="104"
              height="14"
              rx="7"
              fill="#FDBA74"
              stroke="#451A03"
              strokeWidth="3.5"
            />
            <circle cx="-14" cy="-59" r="3" fill="#1E1B4B" />
            <circle cx="14" cy="-59" r="3" fill="#1E1B4B" />
          </g>
        </svg>

        {/* 팝업 */}
        <div className="pointer-events-none flex min-h-6 items-center justify-center gap-2">
          {popups.map((p) => (
            <span
              key={p.id}
              className={`rounded-full px-2.5 py-0.5 text-xs font-black text-white shadow-xs ${
                p.good ? "bg-emerald-500" : "bg-rose-500"
              }`}
            >
              {p.text}
            </span>
          ))}
        </div>

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/82 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black text-amber-300">
              {phase === "title" ? "냥냥 라떼 셰이크" : "영업 종료!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "Space(또는 홀드)로 흔들어 거품을 74~95%까지 채운 뒤 서빙(S/Enter)하세요! 100%가 되면 폭발합니다."
                : `최종 ${score}점 · 완성 ${served}잔 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              {phase === "title" ? "▶ 셰이크 시작" : "↻ 다시 도전 (R)"}
            </button>
          </div>
        )}
      </div>

      {/* 하단 조작 패드 */}
      <div className="grid w-full max-w-[390px] grid-cols-2 gap-2">
        <button
          type="button"
          disabled={phase !== "play"}
          onPointerDown={() => {
            pulseShake();
            holdingRef.current = true;
            setShaking(true);
          }}
          onPointerUp={() => {
            holdingRef.current = false;
            setShaking(false);
          }}
          onPointerLeave={() => {
            holdingRef.current = false;
            setShaking(false);
          }}
          className={`rounded-2xl border-2 py-3.5 text-sm font-black transition active:scale-95 disabled:opacity-50 touch-manipulation ${
            shaking
              ? "border-amber-300 bg-amber-500 text-slate-950"
              : "border-amber-600 bg-amber-400 text-slate-950"
          }`}
        >
          🧋 흔들기 (Space)
        </button>
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={serveDrink}
          className="rounded-2xl border-2 border-indigo-700 bg-indigo-600 py-3.5 text-sm font-black text-white shadow-sm transition active:scale-95 disabled:opacity-50 touch-manipulation"
        >
          ✨ 서빙 (S)
        </button>
      </div>
    </div>
  );
}
