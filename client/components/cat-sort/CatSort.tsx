"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type LaneKind = "churu" | "yarn" | "cucumber";

type Parcel = {
  id: number;
  kind: LaneKind;
  emoji: string;
  label: string;
  isGolden: boolean;
  progress: number; // 0 (위) ~ 100 (분류 라인)
  speed: number;
};

const ROUND_SECONDS = 45;
const FEVER_SECONDS = 6;
const SWIPE_THRESHOLD = 28;
const STORAGE_KEY = "cat_sort_best";

const PARCEL_POOL: { kind: LaneKind; emoji: string; label: string }[] = [
  { kind: "churu", emoji: "🐟", label: "츄르박스" },
  { kind: "churu", emoji: "🥛", label: "우유팩" },
  { kind: "yarn", emoji: "🧶", label: "털실공" },
  { kind: "yarn", emoji: "🎀", label: "리본상자" },
  { kind: "cucumber", emoji: "🥒", label: "오이택배" },
];

const INITIAL_PARCEL: Parcel = {
  id: 0,
  kind: "churu",
  emoji: "🐟",
  label: "츄르박스",
  isGolden: false,
  progress: 28,
  speed: 0.45,
};

function makeRandomParcel(id: number, elapsedSec: number): Parcel {
  const base = PARCEL_POOL[Math.floor(Math.random() * PARCEL_POOL.length)];
  const isGolden = Math.random() < 0.14;
  const speedBoost = Math.min(0.85, elapsedSec * 0.015);
  return {
    id,
    kind: base.kind,
    emoji: isGolden ? "✨" : base.emoji,
    label: isGolden ? "황금택배" : base.label,
    isGolden,
    progress: 4,
    speed: 0.42 + speedBoost + Math.random() * 0.18,
  };
}

export default function CatSort() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [queue, setQueue] = useState<Parcel[]>([INITIAL_PARCEL]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [feverLeft, setFeverLeft] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [feedback, setFeedback] = useState("");
  const [shake, setShake] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [swipeHint, setSwipeHint] = useState<LaneKind | null>(null);

  const queueRef = useRef<Parcel[]>([INITIAL_PARCEL]);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const feverRef = useRef(0);
  const elapsedRef = useRef(0);
  const parcelIdRef = useRef(1);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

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
      duration = 0.07,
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

  const saveBest = useCallback((val: number) => {
    setBest((prev) => {
      const next = Math.max(prev, val);
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const flashFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((cur) => (cur === msg ? "" : cur));
    }, 750);
  }, []);

  const triggerShake = useCallback(() => {
    setShake(true);
    window.setTimeout(() => setShake(false), 280);
  }, []);

  const startGame = useCallback(() => {
    const first = makeRandomParcel(parcelIdRef.current++, 0);
    const second = makeRandomParcel(parcelIdRef.current++, 0);
    const initialQueue = [first, second];
    queueRef.current = initialQueue;
    scoreRef.current = 0;
    comboRef.current = 0;
    feverRef.current = 0;
    elapsedRef.current = 0;
    swipeStartRef.current = null;

    setQueue(initialQueue);
    setScore(0);
    setCombo(0);
    setFeverLeft(0);
    setTimeLeft(ROUND_SECONDS);
    setFeedback("");
    setSwipeHint(null);
    setPhase("play");
    playTone(587.33, 0.08, "triangle", 0.12);
  }, [playTone]);

  const sortFront = useCallback(
    (choice: LaneKind) => {
      if (phase !== "play") return;
      const current = queueRef.current;
      if (current.length === 0) return;

      const [front, ...rest] = current;
      const isCorrect = front.isGolden || front.kind === choice;

      if (!isCorrect) {
        comboRef.current = 0;
        feverRef.current = 0;
        setCombo(0);
        setFeverLeft(0);
        scoreRef.current = Math.max(0, scoreRef.current - 20);
        setScore(scoreRef.current);
        triggerShake();
        flashFeedback(`오분류! ${front.label} → -20`);
        playTone(180, 0.14, "sawtooth", 0.11);
      } else {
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
        const basePts = front.isGolden ? 70 : 30;
        const gained = (basePts + Math.min(40, (nextCombo - 1) * 5)) * mult;
        scoreRef.current += gained;
        setScore(scoreRef.current);

        if (startedFever) {
          flashFeedback(`🔥 5콤보 피버! +${gained}`);
          [783.99, 1046.5, 1318.5].forEach((f, idx) => {
            window.setTimeout(() => playTone(f, 0.09, "sine", 0.12), idx * 50);
          });
        } else {
          flashFeedback(
            front.isGolden ? `✨ 황금 택배 +${gained}` : `분류 완료 +${gained}`,
          );
          playTone(680 + Math.min(360, nextCombo * 30), 0.06, "triangle", 0.11);
        }
      }

      const nextList =
        rest.length >= 2
          ? rest
          : [
              ...rest,
              makeRandomParcel(parcelIdRef.current++, elapsedRef.current),
            ];
      queueRef.current = nextList;
      setQueue(nextList);
    },
    [phase, triggerShake, flashFeedback, playTone],
  );

  // 벨트 영역 스와이프 제스처 (좌: 츄르, 우: 털실, 아래: 오이폐기)
  const handleBeltPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (phase !== "play") return;
      e.currentTarget.setPointerCapture(e.pointerId);
      swipeStartRef.current = { x: e.clientX, y: e.clientY };
      setSwipeHint(null);
    },
    [phase],
  );

  const handleBeltPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const start = swipeStartRef.current;
      if (!start || phase !== "play") return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (Math.max(absX, absY) < SWIPE_THRESHOLD) {
        setSwipeHint(null);
        return;
      }

      if (absX >= absY) {
        setSwipeHint(dx < 0 ? "churu" : "yarn");
      } else if (dy > 0) {
        setSwipeHint("cucumber");
      } else {
        setSwipeHint(null);
      }
    },
    [phase],
  );

  const handleBeltPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const start = swipeStartRef.current;
      swipeStartRef.current = null;
      setSwipeHint(null);

      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (!start || phase !== "play") return;

      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (Math.max(absX, absY) < SWIPE_THRESHOLD) return;

      if (absX >= absY) {
        sortFront(dx < 0 ? "churu" : "yarn");
      } else if (dy > 0) {
        sortFront("cucumber");
      }
    },
    [phase, sortFront],
  );

  // 키보드 단축키: ← 츄르, ↓ 오이 폐기, → 털실
  useEffect(() => {
    if (phase !== "play") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "1") {
        e.preventDefault();
        sortFront("churu");
      } else if (e.key === "ArrowDown" || e.key === "2") {
        e.preventDefault();
        sortFront("cucumber");
      } else if (e.key === "ArrowRight" || e.key === "3") {
        e.preventDefault();
        sortFront("yarn");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, sortFront]);

  // 타이머
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      elapsedRef.current += 1;
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          saveBest(scoreRef.current);
          setPhase("over");
          [523.25, 440, 329.63].forEach((f, idx) => {
            window.setTimeout(
              () => playTone(f, 0.12, "triangle", 0.12),
              idx * 70,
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

  // 벨트 진행 루프 (끝까지 밀리면 패널티 후 교체)
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(40, now - last) / 16.67;
      last = now;

      let missed = false;
      const moved = queueRef.current.map((item, idx) => {
        if (idx > 0) return item;
        const nextP = item.progress + item.speed * dt;
        if (nextP >= 100) {
          missed = true;
          return item;
        }
        return { ...item, progress: nextP };
      });

      if (missed) {
        comboRef.current = 0;
        setCombo(0);
        scoreRef.current = Math.max(0, scoreRef.current - 15);
        setScore(scoreRef.current);
        triggerShake();
        flashFeedback("벨트 끝 탈락! -15");
        playTone(210, 0.12, "sawtooth", 0.09);

        const withoutFront = moved.slice(1);
        const replenished =
          withoutFront.length >= 2
            ? withoutFront
            : [
                ...withoutFront,
                makeRandomParcel(parcelIdRef.current++, elapsedRef.current),
              ];
        queueRef.current = replenished;
        setQueue(replenished);
      } else {
        queueRef.current = moved;
        setQueue(moved);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, triggerShake, flashFeedback, playTone]);

  const frontParcel = queue[0] ?? INITIAL_PARCEL;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>⏱️ {timeLeft}s</span>
        <span className="text-base text-indigo-600">📦 {score}점</span>
        <span>👑 {best}</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
        >
          {soundOn ? "🔊 ON" : "🔇 OFF"}
        </button>
      </div>

      {/* 벨트 스테이지 (좌·우·아래 스와이프 지원) */}
      <div
        onPointerDown={handleBeltPointerDown}
        onPointerMove={handleBeltPointerMove}
        onPointerUp={handleBeltPointerUp}
        onPointerCancel={handleBeltPointerUp}
        className={`relative flex h-64 flex-col justify-between overflow-hidden rounded-3xl border-2 bg-gradient-to-b from-slate-800 to-slate-900 p-4 text-white shadow-md touch-none transition-transform ${
          feverLeft > 0
            ? "border-rose-400 ring-4 ring-rose-300/70"
            : "border-slate-900/20"
        } ${shake ? "translate-x-1 -rotate-[0.6deg]" : ""}`}
      >
        <div className="flex items-center justify-between text-xs font-extrabold">
          <span className="rounded-full bg-white/15 px-2.5 py-1">
            {combo >= 2 ? `🔥 ${combo}콤보` : "컨베이어 벨트"}
          </span>
          {feverLeft > 0 ? (
            <span className="animate-pulse rounded-full bg-rose-500 px-2.5 py-1">
              FEVER {feverLeft}s
            </span>
          ) : (
            <span className="text-amber-300">
              {feedback || "✨ 황금택배는 아무데나!"}
            </span>
          )}
        </div>

        {/* 스와이프 방향 피드백 배지 */}
        {swipeHint && (
          <div className="pointer-events-none absolute inset-x-0 top-12 z-20 flex justify-center">
            <span className="rounded-full bg-amber-300 px-3 py-1 text-xs font-black text-slate-950 shadow-sm">
              {swipeHint === "churu"
                ? "← 츄르칸 스와이프"
                : swipeHint === "yarn"
                  ? "→ 털실칸 스와이프"
                  : "↓ 오이폐기 스와이프"}
            </span>
          </div>
        )}

        {/* 중앙 레일 */}
        <div className="relative mx-auto h-40 w-36 rounded-2xl border-2 border-dashed border-amber-300/50 bg-slate-950/60">
          {queue.slice(0, 3).map((parcel, idx) => (
            <div
              key={parcel.id}
              style={{ top: `${Math.min(82, parcel.progress * 0.82)}%` }}
              className={`absolute left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-2xl border px-3 py-1.5 shadow-md ${
                idx === 0
                  ? parcel.isGolden
                    ? "z-20 scale-110 border-amber-300 bg-amber-100 text-slate-950"
                    : "z-20 scale-105 border-white bg-white text-slate-900"
                  : "z-10 scale-90 border-white/30 bg-white/80 text-slate-700 opacity-75"
              }`}
            >
              <span className="text-2xl leading-none">{parcel.emoji}</span>
              <span className="mt-0.5 text-[10px] font-black">
                {parcel.label}
              </span>
            </div>
          ))}
        </div>

        <div className="text-center text-[11px] font-bold text-slate-300">
          현재 택배: <span className="text-amber-300">{frontParcel.label}</span>{" "}
          · 스와이프 / 키보드 ← ↓ →
        </div>

        {phase !== "play" && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950/80 p-5 text-center backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "📦 냥 택배 분류" : "배송 마감!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "츄르는 왼쪽, 오이는 아래 폐기, 털실은 오른쪽으로! 스와이프나 버튼으로 분류하세요."
                : `최종 점수: ${score}점 · 최고 기록: ${best}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              {phase === "title" ? "▶ 분류 시작" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      {/* 3방향 분류 버튼 */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={() => sortFront("churu")}
          className="flex flex-col items-center gap-1 rounded-2xl border-2 border-sky-400 bg-sky-100 py-3.5 text-sky-950 shadow-2xs transition active:scale-95 disabled:opacity-50 touch-manipulation"
        >
          <span className="text-xl">🐟</span>
          <span className="text-xs font-black">← 츄르칸</span>
        </button>
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={() => sortFront("cucumber")}
          className="flex flex-col items-center gap-1 rounded-2xl border-2 border-rose-400 bg-rose-100 py-3.5 text-rose-950 shadow-2xs transition active:scale-95 disabled:opacity-50 touch-manipulation"
        >
          <span className="text-xl">🥒</span>
          <span className="text-xs font-black">↓ 오이폐기</span>
        </button>
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={() => sortFront("yarn")}
          className="flex flex-col items-center gap-1 rounded-2xl border-2 border-amber-400 bg-amber-100 py-3.5 text-amber-950 shadow-2xs transition active:scale-95 disabled:opacity-50 touch-manipulation"
        >
          <span className="text-xl">🧶</span>
          <span className="text-xs font-black">→ 털실칸</span>
        </button>
      </div>
    </div>
  );
}
