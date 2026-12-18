"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type LaneKind = "pot" | "bone" | "crack";
type SkyTheme = "day" | "sunset" | "night";

type RoadItem = {
  id: number;
  kind: LaneKind;
  x: number; // 22 ~ 78 (%)
  y: number; // -12 (위에서 진입) ~ 108 (아래로 통과)
  passed: boolean;
};

type RingFx = {
  id: number;
  x: number;
  y: number;
  label: string;
};

const STORAGE_KEY = "dog_wall_best";
const DOG_Y = 78;
const MIN_X = 20;
const MAX_X = 80;

const SKY_THEMES: Record<
  SkyTheme,
  {
    label: string;
    badge: string;
    frameBg: string;
    railBg: string;
    accent: string;
    stars: boolean;
  }
> = {
  day: {
    label: "☀️ 낮",
    badge: "bg-sky-100 text-sky-900",
    frameBg: "bg-gradient-to-b from-sky-200 via-amber-50 to-amber-100",
    railBg: "from-amber-600 via-amber-700 to-amber-800",
    accent: "text-amber-900",
    stars: false,
  },
  sunset: {
    label: "🌅 노을",
    badge: "bg-orange-100 text-orange-950",
    frameBg: "bg-gradient-to-b from-rose-300 via-orange-100 to-amber-200",
    railBg: "from-orange-700 via-amber-800 to-stone-900",
    accent: "text-orange-950",
    stars: false,
  },
  night: {
    label: "🌙 밤",
    badge: "bg-indigo-900 text-indigo-100",
    frameBg: "bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900",
    railBg: "from-slate-800 via-indigo-950 to-slate-950",
    accent: "text-indigo-100",
    stars: true,
  },
};

function getSkyTheme(score: number): SkyTheme {
  if (score >= 600) return "night";
  if (score >= 250) return "sunset";
  return "day";
}

export default function DogWall() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [dogX, setDogX] = useState(50);
  const [jumpLift, setJumpLift] = useState(0); // 0 ~ 1
  const [roadSlope, setRoadSlope] = useState(0); // -1(좌경사) ~ +1(우경사)
  const [scrollPx, setScrollPx] = useState(0);
  const [items, setItems] = useState<RoadItem[]>([]);
  const [rings, setRings] = useState<RingFx[]>([]);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hp, setHp] = useState(3);
  const [feedback, setFeedback] = useState("");
  const [soundOn, setSoundOn] = useState(true);

  const dogXRef = useRef(50);
  const jumpRef = useRef(0);
  const jumpVelRef = useRef(0);
  const slopeRef = useRef(0);
  const targetSlopeRef = useRef(0);
  const scrollRef = useRef(0);
  const itemsRef = useRef<RoadItem[]>([]);
  const spawnAccRef = useRef(0);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const hpRef = useRef(3);
  const themeRef = useRef<SkyTheme>("day");
  const holdDirRef = useRef<-1 | 0 | 1>(0);
  const nextIdRef = useRef(1);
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
    }, 800);
  }, []);

  const pushRing = useCallback((x: number, y: number, label: string) => {
    const id = nextIdRef.current++;
    setRings((prev) => [...prev.slice(-6), { id, x, y, label }]);
    window.setTimeout(() => {
      setRings((prev) => prev.filter((r) => r.id !== id));
    }, 480);
  }, []);

  const syncTheme = useCallback(
    (nextScore: number) => {
      const next = getSkyTheme(nextScore);
      if (next !== themeRef.current) {
        themeRef.current = next;
        flashFeedback(`${SKY_THEMES[next].label} 하늘 전환!`);
        const seq =
          next === "night" ? [659.25, 587.33, 440] : [523.25, 659.25, 783.99];
        seq.forEach((f, i) =>
          window.setTimeout(() => playTone(f, 0.1, "sine", 0.11), i * 70),
        );
      }
    },
    [flashFeedback, playTone],
  );

  const startGame = useCallback(() => {
    dogXRef.current = 50;
    jumpRef.current = 0;
    jumpVelRef.current = 0;
    slopeRef.current = 0;
    targetSlopeRef.current = 0.45;
    scrollRef.current = 0;
    itemsRef.current = [];
    spawnAccRef.current = 420;
    scoreRef.current = 0;
    comboRef.current = 0;
    hpRef.current = 3;
    themeRef.current = "day";
    holdDirRef.current = 0;

    setDogX(50);
    setJumpLift(0);
    setRoadSlope(0);
    setScrollPx(0);
    setItems([]);
    setRings([]);
    setScore(0);
    setCombo(0);
    setHp(3);
    setFeedback("경사 반대 방향으로 균형을 잡으세요!");
    setPhase("play");
    playTone(587.33, 0.09, "triangle", 0.12);
  }, [playTone]);

  const triggerJump = useCallback(() => {
    if (phase !== "play") return;
    if (jumpRef.current <= 0.02) {
      jumpVelRef.current = 0.11;
      playTone(740, 0.08, "triangle", 0.12);
    }
  }, [phase, playTone]);

  const nudgeX = useCallback(
    (dir: -1 | 1, amount = 5.5) => {
      if (phase !== "play") return;
      dogXRef.current = Math.max(
        MIN_X - 4,
        Math.min(MAX_X + 4, dogXRef.current + dir * amount),
      );
      setDogX(dogXRef.current);
      playTone(430 + dir * 45, 0.04, "sine", 0.06);
    },
    [phase, playTone],
  );

  useEffect(() => {
    if (phase !== "play") return;

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dtMs = Math.min(40, now - last);
      const dt = dtMs / 16.67;
      last = now;

      const speed = 0.92 + Math.min(0.85, scoreRef.current / 950);
      scrollRef.current = (scrollRef.current + speed * 3.4 * dt) % 80;
      setScrollPx(scrollRef.current);

      // 점프 물리
      if (jumpRef.current > 0 || jumpVelRef.current > 0) {
        jumpRef.current += jumpVelRef.current * dt;
        jumpVelRef.current -= 0.0085 * dt;
        if (jumpRef.current <= 0) {
          jumpRef.current = 0;
          jumpVelRef.current = 0;
        }
        setJumpLift(Math.min(1, jumpRef.current));
      }

      // 길 경사도 변화
      if (Math.random() < 0.014) {
        targetSlopeRef.current = (Math.random() * 2 - 1) * 0.92;
      }
      slopeRef.current +=
        (targetSlopeRef.current - slopeRef.current) * 0.035 * dt;
      setRoadSlope(slopeRef.current);

      // 경사에 따른 횡이동 + 수동 입력
      const grip = jumpRef.current > 0.25 ? 0.35 : 1;
      const slopePull = slopeRef.current * 0.42 * grip * dt;
      const manualPull = holdDirRef.current * 0.92 * dt;
      dogXRef.current += slopePull + manualPull;

      let lostHp = 0;
      if (dogXRef.current < MIN_X || dogXRef.current > MAX_X) {
        lostHp += 1;
        comboRef.current = 0;
        setCombo(0);
        dogXRef.current = 50;
        slopeRef.current = 0;
        flashFeedback("담벼락 이탈! 중앙 복귀");
        playTone(175, 0.22, "sawtooth", 0.12);
        pushRing(50, DOG_Y - 6, "💥");
      }
      setDogX(dogXRef.current);

      // 장애물/간식 스크롤 & 충돌
      spawnAccRef.current += dtMs;
      const nextItems: RoadItem[] = [];

      for (const item of itemsRef.current) {
        const ny = item.y + speed * 0.95 * dt;
        if (ny > 112) continue;

        const dx = Math.abs(item.x - dogXRef.current);
        const dy = Math.abs(ny - DOG_Y);

        if (!item.passed && dy < 7.5 && dx < 10.5) {
          item.passed = true;
          if (item.kind === "bone") {
            comboRef.current += 1;
            const gained = 40 + (comboRef.current - 1) * 10;
            scoreRef.current += gained;
            setCombo(comboRef.current);
            setScore(scoreRef.current);
            syncTheme(scoreRef.current);
            flashFeedback(`🦴 +${gained}`);
            playTone(880, 0.09, "triangle", 0.13);
            pushRing(item.x, ny - 5, `+${gained}`);
            continue;
          }

          const jumpedOver = item.kind === "crack" && jumpRef.current > 0.25;
          if (!jumpedOver) {
            lostHp += 1;
            comboRef.current = 0;
            setCombo(0);
            flashFeedback(item.kind === "crack" ? "틈에 빠짐!" : "화분 충돌!");
            playTone(185, 0.2, "sawtooth", 0.12);
            pushRing(item.x, ny - 5, "💢");
            continue;
          }
        }

        if (!item.passed && ny > DOG_Y + 8) {
          item.passed = true;
          if (item.kind !== "bone") {
            comboRef.current += 1;
            const gained = 25 + (comboRef.current - 1) * 5;
            scoreRef.current += gained;
            setCombo(comboRef.current);
            setScore(scoreRef.current);
            syncTheme(scoreRef.current);
            pushRing(item.x, DOG_Y - 10, `+${gained}`);
          }
        }

        nextItems.push({ ...item, y: ny });
      }

      if (spawnAccRef.current >= 940) {
        spawnAccRef.current = 0;
        const r = Math.random();
        const kind: LaneKind = r > 0.66 ? "bone" : r > 0.36 ? "pot" : "crack";
        const x = MIN_X + 7 + Math.random() * (MAX_X - MIN_X - 14);
        nextItems.push({
          id: nextIdRef.current++,
          kind,
          x,
          y: -10,
          passed: false,
        });
      }

      itemsRef.current = nextItems;
      setItems(nextItems);

      if (lostHp > 0) {
        hpRef.current = Math.max(0, hpRef.current - lostHp);
        setHp(hpRef.current);
        if (hpRef.current <= 0) {
          saveBest(scoreRef.current);
          setPhase("over");
          return;
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, flashFeedback, playTone, pushRing, saveBest, syncTheme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        (phase === "title" || phase === "over") &&
        (k === " " || k === "enter")
      ) {
        e.preventDefault();
        startGame();
        return;
      }
      if (phase !== "play") return;
      if (k === "arrowleft" || k === "a") {
        e.preventDefault();
        holdDirRef.current = -1;
      } else if (k === "arrowright" || k === "d") {
        e.preventDefault();
        holdDirRef.current = 1;
      } else if (!e.repeat && (k === " " || k === "arrowup" || k === "w")) {
        e.preventDefault();
        triggerJump();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((k === "arrowleft" || k === "a") && holdDirRef.current === -1)
        holdDirRef.current = 0;
      if ((k === "arrowright" || k === "d") && holdDirRef.current === 1)
        holdDirRef.current = 0;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [phase, startGame, triggerJump]);

  const theme = SKY_THEMES[getSkyTheme(score)];
  const slopeDeg = roadSlope * 14;
  const counterHint =
    Math.abs(roadSlope) < 0.18
      ? "⚖️ 수평"
      : roadSlope > 0
        ? "◀ 좌측 보정"
        : "우측 보정 ▶";

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>{"❤️".repeat(hp) || "💔"}</span>
        <span className="text-base text-indigo-600">🦴 {score}점</span>
        <span>👑 {best}점</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
        >
          {soundOn ? "🔊 ON" : "🔇 OFF"}
        </button>
      </div>

      {/* 경사도 인디케이터 */}
      <div className="flex flex-col gap-1 px-1">
        <div className="flex items-center justify-between text-[11px] font-extrabold">
          <div className="flex items-center gap-1.5">
            <span className={`rounded-full px-2 py-0.5 ${theme.badge}`}>
              {theme.label}
            </span>
            <span className="text-slate-700">
              {counterHint} {combo >= 2 ? `· 🔥 ${combo}x` : ""}
            </span>
          </div>
          {feedback && <span className="text-pink-600">{feedback}</span>}
        </div>
        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div className="absolute top-0 bottom-0 left-1/2 w-8 -translate-x-1/2 bg-emerald-400/80" />
          <div
            className="absolute top-0 bottom-0 w-3.5 -translate-x-1/2 rounded-full bg-rose-500 transition-transform duration-75"
            style={{ left: `${50 + roadSlope * 42}%` }}
          />
        </div>
      </div>

      {/* 강아지 머리 위 직진 뷰 스테이지 */}
      <div
        onPointerDown={(e) => {
          if (phase !== "play") return;
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = (e.clientX - rect.left) / rect.width;
          nudgeX(ratio < 0.5 ? -1 : 1, 7.5);
        }}
        className={`relative h-[58svh] min-h-[380px] max-h-[560px] w-full overflow-hidden rounded-3xl border-2 border-slate-900/15 shadow-md transition-colors duration-1000 sm:h-96 touch-manipulation ${theme.frameBg}`}
      >
        {theme.stars && (
          <div className="pointer-events-none absolute inset-0 text-xs text-amber-100/80">
            <span className="absolute top-6 left-8">✦</span>
            <span className="absolute top-14 right-10">✧</span>
            <span className="absolute top-28 left-14">✦</span>
          </div>
        )}

        {/* 기울어지는 직진 담벼락 레인 */}
        <div
          className={`absolute top-[-12%] bottom-[-12%] left-[16%] right-[16%] overflow-hidden rounded-2xl border-x-4 border-amber-950/40 bg-gradient-to-b shadow-inner transition-transform duration-100 ${theme.railBg}`}
          style={{
            transform: `rotate(${slopeDeg}deg)`,
            backgroundPositionY: `${scrollPx}px`,
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(255,255,255,0.16) 0 2px, transparent 2px 40px)",
          }}
        >
          {/* 중앙 밸런스 라인 */}
          <div className="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-amber-100/55" />
        </div>

        {/* 장애물 & 뼈다귀 */}
        {items.map((item) => (
          <div
            key={item.id}
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 text-2xl sm:text-3xl"
            style={{ left: `${item.x}%`, top: `${item.y}%` }}
          >
            {item.kind === "bone" ? "🦴" : item.kind === "crack" ? "🕳️" : "🪴"}
          </div>
        ))}

        {/* 판정 피드백 */}
        {rings.map((r) => (
          <div
            key={r.id}
            className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/95 px-2 py-0.5 text-xs font-black text-pink-600 shadow-xs"
            style={{ left: `${r.x}%`, top: `${r.y}%` }}
          >
            {r.label}
          </div>
        ))}

        {/* 오버헤드 강아지(정수리·귀 시점) */}
        <div
          className="pointer-events-none absolute z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-transform duration-75"
          style={{
            left: `${dogX}%`,
            top: `${DOG_Y - jumpLift * 10}%`,
            transform: `translate(-50%, -50%) scale(${1 + jumpLift * 0.25}) rotate(${-roadSlope * 16}deg)`,
          }}
        >
          <span className="text-4xl drop-shadow-md">🐶</span>
          <span className="-mt-1 h-2.5 w-9 rounded-full bg-slate-950/35 blur-[1px]" />
        </div>

        {phase !== "play" && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-900/68 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "담벼락 멍멍이 · 오버헤드!" : "산책 종료!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "머리 위 시점으로 직진! 기울어지는 담벼락에서 좌우 균형을 잡고 🪴·🕳️를 피하세요."
                : `최종 점수: ${score}점 · 최고 기록: ${best}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              {phase === "title" ? "▶ 산책 시작" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      {/* 하단 밸런스 & 점프 패드 */}
      <div className="grid grid-cols-4 gap-2">
        <button
          type="button"
          disabled={phase !== "play"}
          onPointerDown={(e) => {
            e.preventDefault();
            holdDirRef.current = -1;
            nudgeX(-1, 3.5);
          }}
          onPointerUp={() => {
            if (holdDirRef.current === -1) holdDirRef.current = 0;
          }}
          onPointerLeave={() => {
            if (holdDirRef.current === -1) holdDirRef.current = 0;
          }}
          className="rounded-2xl bg-slate-700 py-3 text-xs font-extrabold text-white active:scale-95 touch-manipulation disabled:bg-slate-400"
        >
          ◀ 좌측
        </button>
        <button
          type="button"
          disabled={phase !== "play"}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerJump();
          }}
          className="col-span-2 rounded-2xl bg-amber-600 py-3 text-sm font-extrabold text-white active:scale-98 touch-manipulation disabled:bg-slate-400"
        >
          🐾 점프! (SPACE)
        </button>
        <button
          type="button"
          disabled={phase !== "play"}
          onPointerDown={(e) => {
            e.preventDefault();
            holdDirRef.current = 1;
            nudgeX(1, 3.5);
          }}
          onPointerUp={() => {
            if (holdDirRef.current === 1) holdDirRef.current = 0;
          }}
          onPointerLeave={() => {
            if (holdDirRef.current === 1) holdDirRef.current = 0;
          }}
          className="rounded-2xl bg-slate-700 py-3 text-xs font-extrabold text-white active:scale-95 touch-manipulation disabled:bg-slate-400"
        >
          우측 ▶
        </button>
      </div>
    </div>
  );
}
