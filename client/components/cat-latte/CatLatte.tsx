"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Topping = "🥛" | "🐾" | "💖" | "⭐";

type CraftedCup = {
  id: number;
  toppings: [Topping, Topping, Topping];
  pts: number;
  grade: "완벽" | "굿" | "아쉬움";
};

const TOPPINGS: Topping[] = ["🥛", "🐾", "💖", "⭐"];
const DEFAULT_ORDER: [Topping, Topping, Topping] = ["🥛", "🐾", "💖"];
const SYRUP_COLORS: Record<
  Topping,
  { stroke: string; accent: string; glow: string; label: string }
> = {
  "🥛": {
    stroke: "#FEF9C3",
    accent: "#FFFBEB",
    glow: "rgba(254, 240, 138, 0.9)",
    label: "바닐라",
  },
  "🐾": {
    stroke: "#D97706",
    accent: "#FDE68A",
    glow: "rgba(217, 119, 6, 0.72)",
    label: "카라멜",
  },
  "💖": {
    stroke: "#F43F5E",
    accent: "#FECDD3",
    glow: "rgba(244, 63, 94, 0.75)",
    label: "딸기",
  },
  "⭐": {
    stroke: "#EAB308",
    accent: "#FEF08A",
    glow: "rgba(234, 179, 8, 0.85)",
    label: "허니",
  },
};

const ROUND_SECONDS = 35;
const STORAGE_KEY = "cat_latte_best";

const DRIZZLE_PATHS = [
  "M 70 70 C 52 54, 42 78, 62 88 C 86 99, 102 68, 84 48 C 66 28, 38 44, 36 70",
  "M 28 54 Q 52 24, 76 42 T 112 68 Q 92 104, 58 104 Q 32 102, 26 78",
  "M 20 70 C 24 28, 66 14, 102 32 C 124 44, 124 88, 98 112 C 72 132, 34 118, 24 92",
];

function randomOrder(): [Topping, Topping, Topping] {
  return [
    TOPPINGS[Math.floor(Math.random() * TOPPINGS.length)],
    TOPPINGS[Math.floor(Math.random() * TOPPINGS.length)],
    TOPPINGS[Math.floor(Math.random() * TOPPINGS.length)],
  ];
}

function MiniLatteArt({ toppings }: { toppings: Topping[] }) {
  return (
    <div className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-amber-900/20 bg-gradient-to-br from-amber-600 via-amber-700 to-amber-900 shadow-inner">
      <svg
        viewBox="0 0 140 140"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {toppings.map((topping, idx) => {
          const style = SYRUP_COLORS[topping];
          const pathD = DRIZZLE_PATHS[idx] ?? DRIZZLE_PATHS[0];
          const rot = idx * 42;
          return (
            <g key={`${topping}-${idx}`} transform={`rotate(${rot} 70 70)`}>
              <path
                d={pathD}
                fill="none"
                stroke={style.stroke}
                strokeWidth={idx === 2 ? 9 : 8}
                strokeLinecap="round"
              />
              <circle cx="36" cy="70" r={5} fill={style.accent} />
            </g>
          );
        })}
      </svg>
      <span className="relative z-10 text-xs leading-none">🐱</span>
    </div>
  );
}

export default function CatLatte() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [gauge, setGauge] = useState(50);
  const [steamLocked, setSteamLocked] = useState(false);
  const [targetScore, setTargetScore] = useState(65);
  const [order, setOrder] =
    useState<[Topping, Topping, Topping]>(DEFAULT_ORDER);
  const [placed, setPlaced] = useState<Topping[]>([]);
  const [cupCompleteBurst, setCupCompleteBurst] = useState(false);
  const [gallery, setGallery] = useState<CraftedCup[]>([]);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [cupsMade, setCupsMade] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [feedback, setFeedback] = useState("");
  const [soundOn, setSoundOn] = useState(true);

  const gaugeRef = useRef(50);
  const dirRef = useRef<1 | -1>(1);
  const scoreRef = useRef(0);
  const cupIdRef = useRef(1);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setBest(Number(saved) || 0);
    setOrder(randomOrder());
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.08,
      type: OscillatorType = "triangle",
      gainPeak = 0.13,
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
    }, 700);
  }, []);

  const nextCup = useCallback(() => {
    setSteamLocked(false);
    setCupCompleteBurst(false);
    setPlaced([]);
    setOrder(randomOrder());
    setTargetScore(52 + Math.floor(Math.random() * 28));
    dirRef.current = Math.random() > 0.5 ? 1 : -1;
    gaugeRef.current = 18;
    setGauge(18);
  }, []);

  const startGame = useCallback(() => {
    scoreRef.current = 0;
    cupIdRef.current = 1;
    setScore(0);
    setCupsMade(0);
    setCombo(0);
    setGallery([]);
    setTimeLeft(ROUND_SECONDS);
    setFeedback("");
    nextCup();
    setPhase("play");
    playTone(523.25, 0.09, "triangle", 0.13);
  }, [nextCup, playTone]);

  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          saveBest(scoreRef.current);
          setPhase("over");
          [587.33, 440, 329.63].forEach((f, idx) => {
            window.setTimeout(
              () => playTone(f, 0.14, "triangle", 0.12),
              idx * 80,
            );
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, saveBest, playTone]);

  useEffect(() => {
    if (phase !== "play" || steamLocked) return;

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(35, now - last) / 16.67;
      last = now;

      const speed = 1.45 + Math.min(1.6, cupsMade * 0.12);
      let nextG = gaugeRef.current + dirRef.current * speed * dt;
      if (nextG >= 96) {
        nextG = 96;
        dirRef.current = -1;
      } else if (nextG <= 4) {
        nextG = 4;
        dirRef.current = 1;
      }
      gaugeRef.current = nextG;
      setGauge(nextG);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, steamLocked, cupsMade]);

  const lockSteam = useCallback(() => {
    if (phase !== "play" || steamLocked) return;
    const diff = Math.abs(gaugeRef.current - targetScore);
    setSteamLocked(true);

    if (diff <= 14) {
      flashFeedback(diff <= 6 ? "완벽 스팀!" : "굿 스팀!");
      playTone(diff <= 6 ? 880 : 698.46, 0.1, "triangle", 0.15);
    } else {
      flashFeedback("온도가 살짝 아쉬워요!");
      playTone(250, 0.12, "sawtooth", 0.09);
    }
  }, [phase, steamLocked, targetScore, flashFeedback, playTone]);

  const addTopping = useCallback(
    (item: Topping) => {
      if (phase !== "play" || !steamLocked || cupCompleteBurst) return;
      const step = placed.length;
      const expected = order[step];

      if (item !== expected) {
        setCombo(0);
        flashFeedback("주문과 다른 토핑!");
        playTone(195, 0.16, "sawtooth", 0.11);
        nextCup();
        return;
      }

      const nextPlaced = [...placed, item];
      setPlaced(nextPlaced);
      playTone(587.33 + step * 110, 0.08, "triangle", 0.13);

      if (nextPlaced.length === 3) {
        setCupCompleteBurst(true);
        const diff = Math.abs(gaugeRef.current - targetScore);
        const grade: CraftedCup["grade"] =
          diff <= 6 ? "완벽" : diff <= 14 ? "굿" : "아쉬움";
        const tempBonus = Math.max(0, 20 - Math.round(diff));
        const nextCombo = combo + 1;
        const gained = 100 + tempBonus * 3 + (nextCombo - 1) * 25;
        const nextScore = score + gained;

        const finishedCup: CraftedCup = {
          id: cupIdRef.current++,
          toppings: [...order] as [Topping, Topping, Topping],
          pts: gained,
          grade,
        };

        scoreRef.current = nextScore;
        setScore(nextScore);
        setCombo(nextCombo);
        setCupsMade((c) => c + 1);
        setGallery((prev) => [finishedCup, ...prev].slice(0, 12));
        flashFeedback(`라떼 완성! +${gained}점`);
        [659.25, 783.99, 1046.5].forEach((f, idx) => {
          window.setTimeout(
            () => playTone(f, 0.11, "triangle", 0.14),
            idx * 60,
          );
        });

        window.setTimeout(() => {
          nextCup();
        }, 620);
      }
    },
    [
      phase,
      steamLocked,
      cupCompleteBurst,
      placed,
      order,
      flashFeedback,
      playTone,
      nextCup,
      targetScore,
      combo,
      score,
    ],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (
        (phase === "title" || phase === "over") &&
        (e.key === " " || e.key === "Enter")
      ) {
        e.preventDefault();
        startGame();
        return;
      }
      if (phase !== "play") return;
      if (!steamLocked && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        lockSteam();
      } else if (steamLocked && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        addTopping(TOPPINGS[Number(e.key) - 1]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, steamLocked, startGame, lockSteam, addTopping]);

  const completionPct = Math.round((placed.length / 3) * 100);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>⏱️ {timeLeft}s</span>
        <span className="text-base text-amber-800">☕ {score}점</span>
        <span>👑 {best}점</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
        >
          {soundOn ? "🔊 ON" : "🔇 OFF"}
        </button>
      </div>

      {/* 큼직한 순서 레시피 보드 */}
      <div className="rounded-2xl border border-amber-900/10 bg-white/90 p-2.5 shadow-2xs">
        <div className="mb-1.5 flex items-center justify-between px-0.5 text-[11px] font-extrabold">
          <span className="text-amber-900">
            {!steamLocked
              ? "📋 주문 레시피 (스팀 후 순서대로)"
              : `📋 지금 ${placed.length + 1}번째 토핑을 올려주세요`}
          </span>
          {feedback ? (
            <span className="text-pink-600">{feedback}</span>
          ) : combo >= 2 ? (
            <span className="rounded-full bg-amber-200 px-2 py-0.5 text-amber-950">
              🔥 {combo}x
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {order.map((topping, idx) => {
            const isDone = idx < placed.length;
            const isCurrent =
              steamLocked && !cupCompleteBurst && idx === placed.length;
            const info = SYRUP_COLORS[topping];

            return (
              <div
                key={`${topping}-${idx}`}
                className={`flex items-center justify-between rounded-xl border-2 px-2.5 py-2 transition ${
                  isDone
                    ? "border-emerald-500 bg-emerald-50 text-emerald-950"
                    : isCurrent
                      ? "scale-[1.03] border-pink-500 bg-amber-50 ring-2 ring-pink-300"
                      : "border-slate-200 bg-slate-50/80 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/10 text-[11px] font-black">
                    {idx + 1}
                  </span>
                  <span className="text-xl leading-none">{topping}</span>
                </div>
                <span className="text-[11px] font-black">
                  {isDone ? "✓" : info.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 스테이지 */}
      <div className="relative flex h-[58svh] min-h-[380px] max-h-[560px] w-full flex-col items-center justify-between rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-amber-100 via-orange-50 to-rose-100 p-4 shadow-md sm:h-96">
        {/* 상단 미니 갤러리 스트립 */}
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {gallery.slice(0, 5).map((cup) => (
              <div
                key={cup.id}
                className="flex shrink-0 flex-col items-center rounded-xl bg-white/80 p-1 shadow-2xs"
                title={`${cup.grade} · +${cup.pts}점`}
              >
                <MiniLatteArt toppings={cup.toppings} />
                <span className="mt-0.5 text-[9px] font-black text-amber-900">
                  +{cup.pts}
                </span>
              </div>
            ))}
            {gallery.length === 0 && (
              <span className="text-[11px] font-bold text-slate-500">
                완성한 라떼가 이곳에 진열돼요!
              </span>
            )}
          </div>
          <span className="shrink-0 text-xs font-extrabold text-slate-600">
            완성 {cupsMade}잔
          </span>
        </div>

        {/* 고양이 라떼 컵 + 멀티 레이어 시럽 드리즐 */}
        <div
          className={`relative flex h-44 w-44 items-center justify-center rounded-full border-4 border-amber-900/20 bg-white shadow-inner transition-transform duration-300 sm:h-48 sm:w-48 ${
            cupCompleteBurst ? "scale-105 ring-4 ring-amber-300" : ""
          }`}
        >
          <div className="relative flex h-36 w-36 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-amber-600 via-amber-700 to-amber-900 shadow-inner sm:h-40 sm:w-40">
            <svg
              viewBox="0 0 140 140"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <filter
                  id="syrupGlow"
                  x="-25%"
                  y="-25%"
                  width="150%"
                  height="150%"
                >
                  <feGaussianBlur stdDeviation="2.4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <circle
                cx="70"
                cy="70"
                r="62"
                fill="none"
                stroke="rgba(255, 251, 235, 0.35)"
                strokeWidth="3"
                strokeDasharray="6 6"
              />

              {placed.map((topping, idx) => {
                const style = SYRUP_COLORS[topping];
                const pathD = DRIZZLE_PATHS[idx] ?? DRIZZLE_PATHS[0];
                const rot = idx * 42;

                return (
                  <g
                    key={`${topping}-${idx}`}
                    transform={`rotate(${rot} 70 70)`}
                    filter="url(#syrupGlow)"
                  >
                    <path
                      d={pathD}
                      fill="none"
                      stroke={style.glow}
                      strokeWidth={idx === 2 ? 11 : 9}
                      strokeLinecap="round"
                    />
                    <path
                      d={pathD}
                      fill="none"
                      stroke={style.stroke}
                      strokeWidth={idx === 2 ? 6.5 : 5.5}
                      strokeLinecap="round"
                    />
                    <path
                      d={pathD}
                      fill="none"
                      stroke={style.accent}
                      strokeWidth="2"
                      strokeDasharray="10 14"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="36"
                      cy="70"
                      r={idx === 0 ? 5.5 : 4.2}
                      fill={style.accent}
                    />
                  </g>
                );
              })}
            </svg>

            <div className="relative z-10 flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-amber-100/70 bg-amber-800/75 text-white backdrop-blur-[1px]">
              <span className="text-3xl leading-none">🐱</span>
              <div className="mt-1 flex gap-0.5 text-xs">
                {placed.map((p, idx) => (
                  <span key={idx}>{p}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 완성도 진행 바 + 스팀 게이지 */}
        <div className="flex w-full flex-col gap-2">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/85">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-pink-500 to-emerald-500 transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>

          <div className="relative h-5 w-full overflow-hidden rounded-full border border-slate-900/20 bg-white">
            <div
              className="absolute top-0 bottom-0 -translate-x-1/2 bg-emerald-300/80"
              style={{ left: `${targetScore}%`, width: "28%" }}
            />
            <div
              className="absolute top-0 bottom-0 w-3 -translate-x-1/2 rounded-full bg-pink-600 shadow-xs"
              style={{ left: `${gauge}%` }}
            />
          </div>
        </div>

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-900/72 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "냥 라떼 아트!" : "카페 영업 종료!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "초록 스팀 구간에서 멈춘 뒤 레시피 순서대로 토핑 3개를 올려보세요!"
                : `최종 점수: ${score}점 · 완성: ${cupsMade}잔 (최고: ${best}점)`}
            </p>

            {/* 종료 화면 미니 라떼 갤러리 */}
            {phase === "over" && gallery.length > 0 && (
              <div className="w-full max-w-xs rounded-2xl bg-white/12 p-2.5">
                <div className="mb-1.5 text-[11px] font-bold text-amber-200">
                  오늘의 라떼 갤러리
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {gallery.slice(0, 8).map((cup) => (
                    <div
                      key={cup.id}
                      className="flex flex-col items-center rounded-xl bg-white/15 p-1.5"
                    >
                      <MiniLatteArt toppings={cup.toppings} />
                      <span className="mt-1 text-[9px] font-black text-amber-200">
                        {cup.grade} · +{cup.pts}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              {phase === "title" ? "▶ 영업 시작" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      {/* 하단 액션 패드 */}
      {!steamLocked ? (
        <button
          type="button"
          disabled={phase !== "play"}
          onPointerDown={(e) => {
            e.preventDefault();
            lockSteam();
          }}
          className="w-full rounded-2xl bg-amber-600 py-3.5 text-sm font-extrabold text-white shadow-xs active:scale-98 touch-manipulation disabled:bg-slate-400"
        >
          🔥 스팀 멈추기! (SPACE)
        </button>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {TOPPINGS.map((t, i) => (
            <button
              key={t}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                addTopping(t);
              }}
              className="flex flex-col items-center justify-center rounded-2xl bg-indigo-600 py-2.5 text-white shadow-xs active:scale-95 touch-manipulation"
            >
              <span className="text-lg leading-none">{t}</span>
              <span className="mt-0.5 text-[10px] font-black">
                {i + 1} · {SYRUP_COLORS[t].label}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
