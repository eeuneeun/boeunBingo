"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type ReelState = "idle" | "cast" | "hooked" | "reeling";
type CatchKind = "gold_fish" | "mackerel" | "coin" | "boot" | "cucumber";

type FishItem = {
  id: number;
  kind: CatchKind;
  x: number; // 0 ~ 360
  y: number; // 118 ~ 310
  vx: number;
  weight: number; // 텐션 상승량
  points: number;
  size: number;
};

const W = 360;
const H = 340;
const BOAT_X = 72;
const WATER_Y = 104;
const ROUND_SEC = 45;
const STORAGE_KEY = "cat_reel_best";

const SPECS: Record<
  CatchKind,
  { weight: number; points: number; size: number; speed: number }
> = {
  gold_fish: { weight: 30, points: 240, size: 17, speed: 68 },
  mackerel: { weight: 22, points: 140, size: 16, speed: 50 },
  coin: { weight: 18, points: 190, size: 14, speed: 34 },
  boot: { weight: 46, points: -50, size: 18, speed: 16 },
  cucumber: { weight: 26, points: -80, size: 16, speed: 42 },
};

function createFishPool(): FishItem[] {
  const kinds: CatchKind[] = [
    "gold_fish",
    "mackerel",
    "coin",
    "mackerel",
    "boot",
    "cucumber",
    "gold_fish",
    "coin",
  ];
  return kinds.map((kind, i) => {
    const spec = SPECS[kind];
    const dir = i % 2 === 0 ? 1 : -1;
    return {
      id: i + 1,
      kind,
      x: 135 + ((i * 37) % 195),
      y: 135 + (i % 4) * 44,
      vx: dir * spec.speed,
      weight: spec.weight,
      points: spec.points,
      size: spec.size,
    };
  });
}

function FishGraphic({ item }: { item: FishItem }) {
  const flip = item.vx < 0 ? -1 : 1;
  return (
    <g transform={`translate(${item.x}, ${item.y}) scale(${flip}, 1)`}>
      {item.kind === "gold_fish" && (
        <g>
          <path
            d="M-18 0 L-28 -10 L-25 0 L-28 10 Z"
            fill="#FB7185"
            stroke="#881337"
            strokeWidth="1.8"
          />
          <ellipse
            cx="-2"
            cy="0"
            rx="18"
            ry="11"
            fill="#FDE047"
            stroke="#92400E"
            strokeWidth="2.2"
          />
          <circle cx="9" cy="-3" r="2.3" fill="#1E1B4B" />
          <circle cx="9.8" cy="-3.8" r="0.8" fill="#FFFFFF" />
        </g>
      )}
      {item.kind === "mackerel" && (
        <g>
          <path
            d="M-16 0 L-25 -8 L-23 0 L-25 8 Z"
            fill="#38BDF8"
            stroke="#0C4A6E"
            strokeWidth="1.8"
          />
          <ellipse
            cx="-1"
            cy="0"
            rx="16"
            ry="9"
            fill="#7DD3FC"
            stroke="#0C4A6E"
            strokeWidth="2"
          />
          <path
            d="M-5 -7 L-5 7 M2 -7 L2 7"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
          <circle cx="8" cy="-2" r="2" fill="#0F172A" />
        </g>
      )}
      {item.kind === "coin" && (
        <g>
          <circle r="13" fill="#FDE047" stroke="#B45309" strokeWidth="2.2" />
          <circle
            r="8.5"
            fill="none"
            stroke="#D97706"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
        </g>
      )}
      {item.kind === "boot" && (
        <g>
          <path
            d="M-10 -12 H6 V4 L16 8 V15 H-10 Z"
            fill="#78350F"
            stroke="#292524"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      )}
      {item.kind === "cucumber" && (
        <g>
          <rect
            x="-17"
            y="-7"
            width="34"
            height="14"
            rx="7"
            fill="#4ADE80"
            stroke="#14532D"
            strokeWidth="2"
          />
          <circle cx="-7" cy="-2" r="1.6" fill="#14532D" />
          <circle cx="6" cy="2" r="1.6" fill="#14532D" />
        </g>
      )}
    </g>
  );
}

export default function CatReel() {
  const [phase, setPhase] = useState<Phase>("title");
  const [reelState, setReelState] = useState<ReelState>("idle");
  const [lureX, setLureX] = useState(235);
  const [lureY, setLureY] = useState(195);
  const [tension, setTension] = useState(12); // 0 ~ 100
  const [fishList, setFishList] = useState<FishItem[]>(() => createFishPool());
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [caughtCount, setCaughtCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [banner, setBanner] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const holdingRef = useRef(false);
  const stateRef = useRef<ReelState>("idle");
  const lureRef = useRef({ x: 235, y: 195 });
  const hookedIdRef = useRef<number | null>(null);
  const fishRef = useRef<FishItem[]>(createFishPool());
  const tensionRef = useRef(12);
  const scoreRef = useRef(0);
  const caughtRef = useRef(0);
  const nextIdRef = useRef(100);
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

  const showBanner = useCallback((text: string) => {
    setBanner(text);
    window.setTimeout(() => {
      setBanner((prev) => (prev === text ? null : prev));
    }, 900);
  }, []);

  const finishGame = useCallback(() => {
    holdingRef.current = false;
    setBest((cur) => {
      const next = Math.max(cur, scoreRef.current);
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
    setPhase("over");
    playTone(185, 0.18, "sawtooth", 0.11);
  }, [playTone]);

  const startGame = useCallback(() => {
    const pool = createFishPool();
    fishRef.current = pool;
    lureRef.current = { x: 245, y: 170 };
    hookedIdRef.current = null;
    tensionRef.current = 10;
    scoreRef.current = 0;
    caughtRef.current = 0;
    stateRef.current = "cast";

    setFishList(pool);
    setLureX(245);
    setLureY(170);
    setTension(10);
    setScore(0);
    setCaughtCount(0);
    setTimeLeft(ROUND_SEC);
    setReelState("cast");
    setBanner(null);
    setPhase("play");
    playTone(620, 0.09, "triangle", 0.12);
  }, [playTone]);

  // 키보드 조작 (Space / Enter 감기, R 재시작)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === "r" || e.key === "R") && phase === "over") {
        e.preventDefault();
        startGame();
        return;
      }
      if (phase !== "play") return;
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        holdingRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === "Enter") {
        holdingRef.current = false;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [phase, startGame]);

  // 타이머
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          finishGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finishGame]);

  // 메인 낚시 루프
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      // 물고기 헤엄
      const nextFish = fishRef.current.map((f) => {
        if (f.id === hookedIdRef.current) return f;
        let nx = f.x + f.vx * dt;
        let nvx = f.vx;
        if (nx < 126) {
          nx = 126;
          nvx = Math.abs(nvx);
        } else if (nx > W - 24) {
          nx = W - 24;
          nvx = -Math.abs(nvx);
        }
        return { ...f, x: nx, vx: nvx };
      });
      fishRef.current = nextFish;

      const curState = stateRef.current;
      const lure = { ...lureRef.current };

      if (curState === "cast") {
        // 미끼가 천천히 하강하며 좌우 스캔
        lure.y = Math.min(H - 36, lure.y + 42 * dt);
        lure.x = 215 + Math.sin(now * 0.002) * 85;

        const hit = nextFish.find(
          (f) => Math.hypot(f.x - lure.x, f.y - lure.y) <= f.size + 12,
        );
        if (hit) {
          hookedIdRef.current = hit.id;
          stateRef.current = "reeling";
          setReelState("reeling");
          showBanner("입질! 릴을 감으세요");
          playTone(740, 0.09, "triangle", 0.12);
        }
      } else if (curState === "reeling") {
        const hooked = nextFish.find((f) => f.id === hookedIdRef.current);
        const weight = hooked ? hooked.weight : 24;

        if (holdingRef.current) {
          const pullSpeed = Math.max(46, 128 - weight * 1.15);
          lure.x +=
            (BOAT_X + 26 - lure.x) * Math.min(1, (pullSpeed / 140) * dt * 2.2);
          lure.y -= pullSpeed * dt;
          tensionRef.current = Math.min(
            100,
            tensionRef.current + (weight * 1.55 + 16) * dt,
          );
        } else {
          // 힘을 풀면 텐션이 빠지고 살짝 밀려남
          tensionRef.current = Math.max(0, tensionRef.current - 44 * dt);
          lure.y = Math.min(H - 36, lure.y + 18 * dt);
        }

        if (hooked) {
          hooked.x = lure.x;
          hooked.y = lure.y;
        }

        // 텐션 100% 도달 시 줄 끊어짐
        if (tensionRef.current >= 100) {
          hookedIdRef.current = null;
          tensionRef.current = 18;
          stateRef.current = "cast";
          setReelState("cast");
          showBanner("줄 끊어짐!");
          playTone(150, 0.2, "sawtooth", 0.12);
        } else if (lure.y <= WATER_Y + 6) {
          // 수면 도달 -> 정산
          if (hooked) {
            const nextScore = Math.max(0, scoreRef.current + hooked.points);
            scoreRef.current = nextScore;
            setScore(nextScore);
            if (hooked.points > 0) {
              caughtRef.current += 1;
              setCaughtCount(caughtRef.current);
              showBanner(`+${hooked.points}`);
              playTone(960, 0.11, "sine", 0.13);
            } else {
              showBanner(`${hooked.points}`);
              playTone(190, 0.14, "sawtooth", 0.1);
            }
            fishRef.current = fishRef.current.filter((f) => f.id !== hooked.id);
          }

          if (fishRef.current.length <= 3) {
            const kinds: CatchKind[] = [
              "gold_fish",
              "mackerel",
              "coin",
              "boot",
              "cucumber",
            ];
            const extra: FishItem[] = Array.from({ length: 4 }, (_, idx) => {
              const kind = kinds[Math.floor(Math.random() * kinds.length)];
              const spec = SPECS[kind];
              return {
                id: nextIdRef.current++,
                kind,
                x: 150 + idx * 45,
                y: 140 + ((idx * 39) % 150),
                vx: (idx % 2 === 0 ? 1 : -1) * spec.speed,
                weight: spec.weight,
                points: spec.points,
                size: spec.size,
              };
            });
            fishRef.current = [...fishRef.current, ...extra];
          }

          hookedIdRef.current = null;
          tensionRef.current = 8;
          lure.x = 245;
          lure.y = 155;
          stateRef.current = "cast";
          setReelState("cast");
        }
      }

      lureRef.current = lure;
      setLureX(lure.x);
      setLureY(lure.y);
      setTension(Math.round(tensionRef.current));
      setFishList(fishRef.current);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, playTone, showBanner]);

  const tensionTone =
    tension >= 78
      ? "bg-rose-500"
      : tension >= 48
        ? "bg-amber-400"
        : "bg-emerald-500";

  return (
    <div className="flex w-full h-[calc(100dvh-80px)] flex-col items-center justify-center gap-2.5 overflow-hidden bg-sky-50/70 px-3 select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[400px] items-center justify-between rounded-2xl bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-xs ring-1 ring-sky-200">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-indigo-600">{score}점</span>
        <span>최고 {Math.max(best, score)}</span>
        <button
          type="button"
          onClick={() => setSoundOn((p) => !p)}
          className="rounded-lg bg-sky-100 px-2 py-1 text-xs font-extrabold text-slate-700"
        >
          {soundOn ? "소리 ON" : "소리 OFF"}
        </button>
      </div>

      {/* 텐션 게이지 */}
      <div className="flex w-full max-w-[400px] items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2 text-xs font-black text-slate-700 ring-1 ring-sky-200">
        <span className="shrink-0">텐션 {tension}%</span>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full transition-[width] duration-75 ${tensionTone}`}
            style={{ width: `${tension}%` }}
          />
        </div>
      </div>

      {/* 중앙 낚시 스테이지 */}
      <div className="relative w-full max-w-[400px] overflow-hidden rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-sky-100 via-cyan-500 to-blue-900 shadow-lg">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
          {/* 수면 라인 */}
          <rect
            x="0"
            y={WATER_Y}
            width={W}
            height={H - WATER_Y}
            fill="#0284C7"
            opacity="0.35"
          />
          <line
            x1="0"
            y1={WATER_Y}
            x2={W}
            y2={WATER_Y}
            stroke="#E0F2FE"
            strokeWidth="3"
          />

          {/* 보트 & 낚시 고양이 */}
          <g transform={`translate(${BOAT_X}, ${WATER_Y - 12})`}>
            <path
              d="M-36 0 H36 L24 16 H-24 Z"
              fill="#B45309"
              stroke="#451A03"
              strokeWidth="2.4"
            />
            <path
              d="M-12 -14 L-8 -28 L0 -18 Z"
              fill="#FDBA74"
              stroke="#7C2D12"
              strokeWidth="1.8"
            />
            <path
              d="M12 -14 L8 -28 L0 -18 Z"
              fill="#FDBA74"
              stroke="#7C2D12"
              strokeWidth="1.8"
            />
            <circle
              cy="-10"
              r="14"
              fill="#FDBA74"
              stroke="#7C2D12"
              strokeWidth="2.2"
            />
            <circle cx="-5" cy="-12" r="2" fill="#1E1B4B" />
            <circle cx="5" cy="-12" r="2" fill="#1E1B4B" />
            <line
              x1="12"
              y1="-8"
              x2="46"
              y2="-38"
              stroke="#451A03"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>

          {/* 낚싯줄 */}
          <line
            x1={BOAT_X + 46}
            y1={WATER_Y - 50}
            x2={lureX}
            y2={lureY}
            stroke={tension >= 78 ? "#FDA4AF" : "#F8FAFC"}
            strokeWidth={tension >= 78 ? "2.4" : "1.6"}
          />

          {/* 물고기/경품 */}
          {fishList.map((item) => (
            <FishGraphic key={item.id} item={item} />
          ))}

          {/* 미끼 */}
          <circle
            cx={lureX}
            cy={lureY}
            r="5.5"
            fill="#FB7185"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
        </svg>

        {banner && phase === "play" && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-slate-950/80 px-4 py-1 text-xs font-black text-amber-300 shadow-sm">
            {banner}
          </div>
        )}

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/78 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black">
              {phase === "title" ? "냥 낚시 대작전" : "출항 종료!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "입질이 오면 Space 또는 버튼을 꾹 눌러 끌어올리세요! 텐션 100%가 되면 줄이 끊어집니다."
                : `최종 ${score}점 · 낚음 ${caughtCount}마리 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              {phase === "title" ? "▶ 낚시 시작" : "↻ 다시 도전 (R)"}
            </button>
          </div>
        )}
      </div>

      {/* 하단 홀드 버튼 */}
      <button
        type="button"
        disabled={phase !== "play"}
        onPointerDown={() => {
          holdingRef.current = true;
        }}
        onPointerUp={() => {
          holdingRef.current = false;
        }}
        onPointerLeave={() => {
          holdingRef.current = false;
        }}
        className="w-full max-w-[400px] rounded-2xl border-2 border-indigo-700 bg-indigo-600 py-3.5 text-base font-black text-white shadow-sm transition active:scale-95 disabled:opacity-50 touch-manipulation"
      >
        {reelState === "reeling"
          ? "🎣 꾹 눌러서 감기! (Space)"
          : "⏳ 입질 대기 중..."}
      </button>
    </div>
  );
}
