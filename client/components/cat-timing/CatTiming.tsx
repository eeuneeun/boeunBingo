"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type BurstItem = {
  id: number;
  emoji: string;
  dx: number;
  dy: number;
  rot: number;
  scale: number;
  durationMs: number;
};

const TARGET_CENTER = 50; // % (0 = 상단, 100 = 하단)
const GOOD_HALF_SPAN = 16; // 그린 존 반폭 (%)
const PERFECT_HALF_SPAN = 6.5; // 황금 퍼펙트 존 반폭 (%)
const FEVER_DURATION_MS = 8000; // 피버 지속 시간 (8초)
const PERFECT_EMOJIS = [
  "⭐",
  "💖",
  "💛",
  "⭐",
  "💖",
  "✨",
  "⭐",
  "💖",
  "💛",
  "⭐",
];
const GOOD_EMOJIS = ["🐾", "🎵", "🎶", "🐾", "🎵", "🎶"];

function createPerfectBurst(baseId: number): BurstItem[] {
  return PERFECT_EMOJIS.map((emoji, idx) => {
    const angle = (Math.PI * 2 * idx) / PERFECT_EMOJIS.length - Math.PI / 2;
    const radius = 54 + (idx % 3) * 16;
    return {
      id: baseId * 100 + idx,
      emoji,
      dx: Math.round(Math.cos(angle) * radius),
      dy: Math.round(Math.sin(angle) * radius),
      rot: Math.round((idx % 2 === 0 ? 1 : -1) * (25 + idx * 12)),
      scale: 1.25,
      durationMs: 620,
    };
  });
}

function createGoodBurst(baseId: number): BurstItem[] {
  return GOOD_EMOJIS.map((emoji, idx) => {
    const angle = (Math.PI * 2 * idx) / GOOD_EMOJIS.length - Math.PI / 3;
    const radius = 28 + (idx % 2) * 10;
    return {
      id: baseId * 100 + idx,
      emoji,
      dx: Math.round(Math.cos(angle) * radius),
      dy: Math.round(Math.sin(angle) * radius) - 6,
      rot: Math.round((idx % 2 === 0 ? 1 : -1) * 14),
      scale: 0.95,
      durationMs: 460,
    };
  });
}

export default function CatTiming() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [cursorY, setCursorY] = useState(15);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [hp, setHp] = useState(3);
  const [combo, setCombo] = useState(0);
  const [round, setRound] = useState(1);
  const [statusBadge, setStatusBadge] = useState<string>("");
  const [soundOn, setSoundOn] = useState(true);
  const [particles, setParticles] = useState<BurstItem[]>([]);
  const [zoneFlash, setZoneFlash] = useState(false);

  // 피버 상태
  const [feverGauge, setFeverGauge] = useState(0); // 0 ~ 100
  const [feverActive, setFeverActive] = useState(false);
  const [feverTimeLeft, setFeverTimeLeft] = useState(0); // 초 단위 표시용

  const cursorYRef = useRef(15);
  const dirRef = useRef<1 | -1>(1);
  const hpRef = useRef(3);
  const comboRef = useRef(0);
  const scoreRef = useRef(0);
  const roundRef = useRef(1);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const burstSeqRef = useRef(1);

  const feverGaugeRef = useRef(0);
  const feverActiveRef = useRef(false);
  const feverEndAtRef = useRef(0);

  useEffect(() => {
    const saved = localStorage.getItem("cat_timing_best");
    if (saved) setBest(Number(saved) || 0);
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.09,
      type: OscillatorType = "triangle",
      gainPeak = 0.14,
    ) => {
      if (!soundOnRef.current || typeof window === "undefined") return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }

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
        // 오디오 재생 불가 환경 무시
      }
    },
    [],
  );

  const playFeverSound = useCallback(() => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => playTone(f, 0.12, "triangle", 0.16), i * 65);
    });
  }, [playTone]);

  const flashBadge = useCallback((msg: string) => {
    setStatusBadge(msg);
    setTimeout(() => {
      setStatusBadge((prev) => (prev === msg ? "" : prev));
    }, 800);
  }, []);

  const spawnBurst = useCallback((kind: "perfect" | "good") => {
    const batchId = burstSeqRef.current++;
    const items =
      kind === "perfect"
        ? createPerfectBurst(batchId)
        : createGoodBurst(batchId);
    const maxDuration = kind === "perfect" ? 650 : 490;

    setParticles((prev) => [...prev.slice(-24), ...items]);
    if (kind === "perfect") {
      setZoneFlash(true);
      setTimeout(() => {
        setZoneFlash(false);
      }, 220);
    }

    setTimeout(() => {
      const ids = new Set(items.map((it) => it.id));
      setParticles((prev) => prev.filter((it) => !ids.has(it.id)));
    }, maxDuration);
  }, []);

  const saveBest = useCallback((val: number) => {
    setBest((prev) => {
      const next = Math.max(prev, val);
      localStorage.setItem("cat_timing_best", String(next));
      return next;
    });
  }, []);

  const startGame = useCallback(() => {
    cursorYRef.current = 12;
    dirRef.current = 1;
    hpRef.current = 3;
    comboRef.current = 0;
    scoreRef.current = 0;
    roundRef.current = 1;
    feverGaugeRef.current = 0;
    feverActiveRef.current = false;
    feverEndAtRef.current = 0;

    setCursorY(12);
    setHp(3);
    setCombo(0);
    setScore(0);
    setRound(1);
    setFeverGauge(0);
    setFeverActive(false);
    setFeverTimeLeft(0);
    setStatusBadge("");
    setParticles([]);
    setZoneFlash(false);
    setPhase("play");
    playTone(440, 0.09, "triangle", 0.13);
  }, [playTone]);

  // 커서 왕복 + 피버 타이머 루프
  useEffect(() => {
    if (phase !== "play") return;

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(35, now - last) / 16.67;
      last = now;

      if (feverActiveRef.current) {
        const remain = feverEndAtRef.current - now;
        if (remain <= 0) {
          feverActiveRef.current = false;
          feverGaugeRef.current = 0;
          setFeverActive(false);
          setFeverGauge(0);
          setFeverTimeLeft(0);
          flashBadge("피버 타임 종료!");
        } else {
          const pct = Math.max(
            0,
            Math.min(100, (remain / FEVER_DURATION_MS) * 100),
          );
          feverGaugeRef.current = pct;
          setFeverGauge(pct);
          setFeverTimeLeft(Math.ceil(remain / 1000));
        }
      }

      const speed = 1.25 + Math.min(2.1, (roundRef.current - 1) * 0.18);
      let nextY = cursorYRef.current + dirRef.current * speed * dt;

      if (nextY >= 92) {
        nextY = 92;
        dirRef.current = -1;
      } else if (nextY <= 8) {
        nextY = 8;
        dirRef.current = 1;
      }

      cursorYRef.current = nextY;
      setCursorY(nextY);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, flashBadge]);

  // 타이밍 판정
  const triggerCatch = useCallback(() => {
    if (phase !== "play") return;

    const dist = Math.abs(cursorYRef.current - TARGET_CENTER);
    const multiplier = feverActiveRef.current ? 2 : 1;

    if (dist <= PERFECT_HALF_SPAN) {
      const nextCombo = comboRef.current + 1;
      comboRef.current = nextCombo;
      setCombo(nextCombo);

      const baseGained = 40 + (nextCombo - 1) * 10;
      const gained = baseGained * multiplier;
      scoreRef.current += gained;
      setScore(scoreRef.current);

      const nextRound = Math.floor(scoreRef.current / 150) + 1;
      roundRef.current = nextRound;
      setRound(nextRound);

      if (!feverActiveRef.current) {
        const nextGauge = Math.min(100, feverGaugeRef.current + 34);
        feverGaugeRef.current = nextGauge;
        setFeverGauge(nextGauge);
        if (nextGauge >= 100) {
          feverActiveRef.current = true;
          feverEndAtRef.current = performance.now() + FEVER_DURATION_MS;
          setFeverActive(true);
          setFeverTimeLeft(Math.ceil(FEVER_DURATION_MS / 1000));
          flashBadge(`🔥 FEVER x2! +${gained}`);
          playFeverSound();
        } else {
          flashBadge(`✨ PERFECT! +${gained}`);
          playTone(880 + Math.min(440, nextCombo * 40), 0.11, "triangle", 0.16);
        }
      } else {
        flashBadge(`🔥 PERFECT x2! +${gained}`);
        playTone(980 + Math.min(440, nextCombo * 40), 0.11, "triangle", 0.17);
      }

      spawnBurst("perfect");
    } else if (dist <= GOOD_HALF_SPAN) {
      const nextCombo = comboRef.current + 1;
      comboRef.current = nextCombo;
      setCombo(nextCombo);

      const baseGained = 20 + (nextCombo - 1) * 5;
      const gained = baseGained * multiplier;
      scoreRef.current += gained;
      setScore(scoreRef.current);

      const nextRound = Math.floor(scoreRef.current / 150) + 1;
      roundRef.current = nextRound;
      setRound(nextRound);

      if (!feverActiveRef.current) {
        const nextGauge = Math.min(100, feverGaugeRef.current + 20);
        feverGaugeRef.current = nextGauge;
        setFeverGauge(nextGauge);
        if (nextGauge >= 100) {
          feverActiveRef.current = true;
          feverEndAtRef.current = performance.now() + FEVER_DURATION_MS;
          setFeverActive(true);
          setFeverTimeLeft(Math.ceil(FEVER_DURATION_MS / 1000));
          flashBadge(`🔥 FEVER x2! +${gained}`);
          playFeverSound();
        } else {
          flashBadge(`🐾 GOOD! +${gained}`);
          playTone(620, 0.09, "sine", 0.13);
        }
      } else {
        flashBadge(`🔥 GOOD x2! +${gained}`);
        playTone(720, 0.09, "sine", 0.14);
      }

      spawnBurst("good");
    } else {
      comboRef.current = 0;
      setCombo(0);

      feverGaugeRef.current = 0;
      feverActiveRef.current = false;
      feverEndAtRef.current = 0;
      setFeverGauge(0);
      setFeverActive(false);
      setFeverTimeLeft(0);

      hpRef.current = Math.max(0, hpRef.current - 1);
      setHp(hpRef.current);
      flashBadge("💨 MISS! 체력 -1");
      playTone(210, 0.18, "sawtooth", 0.11);

      if (hpRef.current <= 0) {
        saveBest(scoreRef.current);
        setPhase("over");
      }
    }
  }, [phase, flashBadge, spawnBurst, playTone, playFeverSound, saveBest]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (phase === "play") triggerCatch();
        else startGame();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, triggerCatch, startGame]);

  const goodTop = TARGET_CENTER - GOOD_HALF_SPAN;
  const goodHeight = GOOD_HALF_SPAN * 2;
  const perfectTop = TARGET_CENTER - PERFECT_HALF_SPAN;
  const perfectHeight = PERFECT_HALF_SPAN * 2;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 판정 파티클 애니메이션 */}
      <style>{`
        @keyframes timingBurstFly {
          0% {
            transform: translate(-50%, -50%) translate(0px, 0px) scale(0.5) rotate(0deg);
            opacity: 1;
          }
          65% {
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) translate(var(--bx), var(--by)) scale(var(--bscale)) rotate(var(--brot));
            opacity: 0;
          }
        }
      `}</style>

      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>{"❤️".repeat(hp) || "💔"}</span>
        <span className="text-base text-indigo-600">🎯 {score}점</span>
        <span>👑 {best}점</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
          title="효과음 켜기/끄기"
        >
          {soundOn ? "🔊 ON" : "🔇 OFF"}
        </button>
      </div>

      {/* 피버 게이지 바 */}
      <div className="flex flex-col gap-1 px-1">
        <div className="flex items-center justify-between text-[11px] font-extrabold">
          <span className={feverActive ? "text-pink-600" : "text-slate-600"}>
            {feverActive
              ? `🔥 FEVER TIME! 점수 2배 (${feverTimeLeft}s)`
              : "FEVER 게이지"}
          </span>
          <span className={feverActive ? "text-amber-600" : "text-slate-500"}>
            {feverActive ? "x2" : `${Math.round(feverGauge)}%`}
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full transition-all duration-100 ${
              feverActive
                ? "bg-gradient-to-r from-amber-400 via-pink-500 to-purple-500"
                : "bg-gradient-to-r from-sky-400 to-amber-400"
            }`}
            style={{ width: `${feverGauge}%` }}
          />
        </div>
      </div>

      {/* 라운드 & 콤보 & 판정 */}
      <div className="flex min-h-6 items-center justify-between px-1 text-xs font-extrabold">
        <span className="text-slate-600">LV.{round}</span>
        {statusBadge && <span className="text-pink-600">{statusBadge}</span>}
        {combo >= 2 && (
          <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-amber-950">
            🔥 {combo} COMBO
          </span>
        )}
      </div>

      {/* 세로로 넉넉한 타이밍 레일 스테이지 */}
      <div
        className={`relative flex h-[58svh] min-h-[380px] max-h-[560px] w-full flex-col items-center justify-center overflow-hidden rounded-3xl border-2 p-4 shadow-md transition sm:h-96 ${
          feverActive
            ? "border-pink-400 bg-gradient-to-b from-amber-200 via-pink-100 to-purple-200 ring-2 ring-amber-300"
            : "border-slate-900/10 bg-gradient-to-b from-sky-100 via-indigo-50 to-amber-100"
        }`}
      >
        {/* 세로 트랙 */}
        <div className="relative h-full w-24 rounded-full border-2 border-slate-900/15 bg-white/80 shadow-inner">
          {/* GOOD 영역 */}
          <div
            className="pointer-events-none absolute right-1 left-1 rounded-2xl bg-emerald-300/65"
            style={{ top: `${goodTop}%`, height: `${goodHeight}%` }}
          />

          {/* PERFECT 황금 영역 */}
          <div
            className={`pointer-events-none absolute right-0.5 left-0.5 flex items-center justify-center rounded-xl border-2 border-amber-500 text-[10px] font-black text-amber-950 transition duration-150 ${
              zoneFlash || feverActive
                ? "scale-105 bg-amber-200 ring-4 ring-pink-300/80"
                : "bg-amber-300/90"
            }`}
            style={{ top: `${perfectTop}%`, height: `${perfectHeight}%` }}
          >
            {feverActive ? "츄르 x2" : "츄르존"}
          </div>

          {/* PERFECT(별·하트) / GOOD(발바닥·음표) 파티클 */}
          <div
            className="pointer-events-none absolute left-1/2 z-20"
            style={{ top: `${TARGET_CENTER}%` }}
          >
            {particles.map((pt) => (
              <span
                key={pt.id}
                style={
                  {
                    position: "absolute",
                    fontSize: pt.scale >= 1.1 ? "1.15rem" : "0.95rem",
                    lineHeight: 1,
                    "--bx": `${pt.dx}px`,
                    "--by": `${pt.dy}px`,
                    "--brot": `${pt.rot}deg`,
                    "--bscale": String(pt.scale),
                    animation: `timingBurstFly ${pt.durationMs}ms cubic-bezier(0.16, 1, 0.3, 1) forwards`,
                  } as React.CSSProperties
                }
              >
                {pt.emoji}
              </span>
            ))}
          </div>

          {/* 움직이는 고양이 커서 */}
          <div
            className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 text-3xl sm:text-4xl drop-shadow-xs"
            style={{ top: `${cursorY}%` }}
          >
            🐱
          </div>
        </div>

        {/* 시작 / 종료 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/60 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "냥 타이밍 캣치!" : "도전 종료!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "연속 성공으로 피버 게이지를 채우면 8초 동안 점수 2배!"
                : `최종 점수: ${score}점 (최고 기록: ${best}점)`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              {phase === "title" ? "▶ 게임 시작" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      {/* 하단 낚아채기 버튼 */}
      {phase === "play" ? (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            triggerCatch();
          }}
          className={`w-full rounded-2xl py-4 text-base font-extrabold text-white shadow-md active:scale-98 touch-manipulation ${
            feverActive
              ? "bg-gradient-to-r from-amber-500 via-pink-500 to-purple-600"
              : "bg-indigo-600"
          }`}
        >
          {feverActive
            ? "🔥 지금 낚아채기! x2 (SPACE)"
            : "🎣 지금 낚아채기! (SPACE)"}
        </button>
      ) : (
        <button
          type="button"
          onClick={startGame}
          className="w-full rounded-2xl bg-slate-800 py-3.5 text-sm font-extrabold text-white shadow-sm touch-manipulation"
        >
          {phase === "title" ? "▶ 바로 시작" : "↻ 한 판 더"}
        </button>
      )}
    </div>
  );
}
