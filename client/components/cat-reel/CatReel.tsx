"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type ReelState = "idle" | "cast" | "snagged" | "reeling" | "broken";
type CatchKind = "gold_fish" | "mackerel" | "coin" | "boot" | "cucumber";

type FishItem = {
  id: number;
  kind: CatchKind;
  x: number;
  y: number;
  vx: number;
  weight: number;
  points: number;
  size: number;
};

const W = 360;
const H = 340;
const BOAT_X = 72;
const WATER_Y = 104;
const ROUND_SEC = 45;
const HOOK_REACTION_SEC = 2.2;
const STORAGE_KEY = "cat_reel_best";
const GUIDE_HIDE_KEY = "cat_reel_hide_guide_v1";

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
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);
  const [reelState, setReelState] = useState<ReelState>("idle");
  const [hookedKind, setHookedKind] = useState<CatchKind | null>(null);
  const [hookTimerRatio, setHookTimerRatio] = useState(1);
  const [lureX, setLureX] = useState(235);
  const [lureY, setLureY] = useState(195);
  const [tension, setTension] = useState(12);
  const [fishList, setFishList] = useState<FishItem[]>(() => createFishPool());
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [caughtCount, setCaughtCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [banner, setBanner] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const holdingRef = useRef(false);
  const hasPulledHookRef = useRef(false);
  const hookDeadlineRef = useRef(0);
  const stateRef = useRef<ReelState>("idle");
  const lureRef = useRef({ x: 235, y: 195 });
  const hookedIdRef = useRef<number | null>(null);
  const snagPullsRef = useRef(0);
  const brokenUntilRef = useRef(0);
  const fishRef = useRef<FishItem[]>(createFishPool());
  const tensionRef = useRef(12);
  const scoreRef = useRef(0);
  const caughtRef = useRef(0);
  const comboRef = useRef(0);
  const nextIdRef = useRef(100);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setBest(Number(saved) || 0);
      if (window.localStorage.getItem(GUIDE_HIDE_KEY) === "1") {
        setDontShowGuide(true);
        setShowGuideModal(false);
      }
    } catch {
      // 무시
    }
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = null;
      }
    };
  }, []);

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
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    setBanner(text);
    bannerTimerRef.current = window.setTimeout(() => {
      setBanner(null);
      bannerTimerRef.current = null;
    }, 950);
  }, []);

  const finishGame = useCallback(() => {
    holdingRef.current = false;
    setBest((cur) => {
      const next = Math.max(cur, scoreRef.current);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // 무시
      }
      return next;
    });
    setPhase("over");
    playTone(185, 0.18, "sawtooth", 0.11);
  }, [playTone]);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) {
        window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      } else {
        window.localStorage.removeItem(GUIDE_HIDE_KEY);
      }
    } catch {
      // 무시
    }

    const pool = createFishPool();
    fishRef.current = pool;
    lureRef.current = { x: 245, y: 155 };
    hookedIdRef.current = null;
    hasPulledHookRef.current = false;
    hookDeadlineRef.current = 0;
    snagPullsRef.current = 0;
    brokenUntilRef.current = 0;
    tensionRef.current = 10;
    scoreRef.current = 0;
    caughtRef.current = 0;
    comboRef.current = 0;
    stateRef.current = "cast";

    setShowGuideModal(false);
    setFishList(pool);
    setHookedKind(null);
    setHookTimerRatio(1);
    setLureX(245);
    setLureY(155);
    setTension(10);
    setScore(0);
    setCaughtCount(0);
    setCombo(0);
    setTimeLeft(ROUND_SEC);
    setReelState("cast");
    setBanner(null);
    setPhase("play");
    playTone(620, 0.09, "triangle", 0.12);
  }, [dontShowGuide, playTone]);

  const castAgainFromSnag = useCallback(() => {
    if (phase !== "play" || stateRef.current !== "snagged") return;
    snagPullsRef.current += 1;
    tensionRef.current = Math.min(100, tensionRef.current + 14);
    if (tensionRef.current >= 100) {
      holdingRef.current = false;
      hookedIdRef.current = null;
      setHookedKind(null);
      brokenUntilRef.current = performance.now() + 1200;
      stateRef.current = "broken";
      setReelState("broken");
      comboRef.current = 0;
      setCombo(0);
      scoreRef.current = Math.max(0, scoreRef.current - 60);
      setScore(scoreRef.current);
      showBanner("줄 끊어짐! -60점");
      playTone(150, 0.22, "sawtooth", 0.13);
      return;
    }

    if (snagPullsRef.current >= 2) {
      snagPullsRef.current = 0;
      lureRef.current = { x: 240, y: 145 };
      stateRef.current = "cast";
      setReelState("cast");
      showBanner("바닥 탈출! 재투척");
      playTone(680, 0.08, "triangle", 0.1);
    } else {
      showBanner("한 번 더 당겨서 빼내세요!");
      playTone(420, 0.06, "sine", 0.08);
    }
  }, [phase, playTone, showBanner]);

  const discardHookedTrash = useCallback(() => {
    if (phase !== "play") return;
    const hooked = fishRef.current.find((f) => f.id === hookedIdRef.current);
    const isTrash = hooked?.kind === "boot" || hooked?.kind === "cucumber";
    if (!hooked || !isTrash) {
      showBanner("오이나 장화가 걸렸을 때만 버릴 수 있어요!");
      return;
    }

    fishRef.current = fishRef.current.filter((f) => f.id !== hooked.id);
    hookedIdRef.current = null;
    hasPulledHookRef.current = false;
    setHookedKind(null);
    tensionRef.current = Math.max(5, tensionRef.current - 28);
    lureRef.current = { x: 245, y: 150 };
    stateRef.current = "cast";
    setReelState("cast");
    scoreRef.current += 15;
    setScore(scoreRef.current);
    showBanner("쓰레기 투척! +15점");
    playTone(540, 0.08, "triangle", 0.1);
  }, [phase, playTone, showBanner]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showGuideModal) {
        if (e.key === "Enter" || e.code === "Space") {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if ((e.key === "r" || e.key === "R") && phase === "over") {
        e.preventDefault();
        startGame();
        return;
      }
      if (phase !== "play") return;
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        if (stateRef.current === "snagged") {
          castAgainFromSnag();
        } else if (stateRef.current === "reeling") {
          holdingRef.current = true;
          hasPulledHookRef.current = true;
        }
      } else if (e.key === "x" || e.key === "X" || e.key === "Backspace") {
        e.preventDefault();
        discardHookedTrash();
      } else if (e.key === "d" || e.key === "D") {
        e.preventDefault();
        castAgainFromSnag();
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
  }, [phase, showGuideModal, startGame, castAgainFromSnag, discardHookedTrash]);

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

  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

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

      let curState = stateRef.current;
      const lure = { ...lureRef.current };

      if (curState === "broken") {
        tensionRef.current = Math.max(0, tensionRef.current - 55 * dt);
        lure.y = Math.max(WATER_Y + 14, lure.y - 120 * dt);
        if (now >= brokenUntilRef.current) {
          curState = "cast";
          stateRef.current = "cast";
          setReelState("cast");
          lure.x = 240;
          lure.y = 148;
          tensionRef.current = 12;
        }
      } else if (curState === "cast") {
        lure.y = lure.y + 48 * dt;
        lure.x = 215 + Math.sin(now * 0.002) * 85;

        if (lure.y >= H - 28) {
          lure.y = H - 28;
          snagPullsRef.current = 0;
          stateRef.current = "snagged";
          setReelState("snagged");
          showBanner("바닥 걸림! 빼내기(D)로 탈출");
        } else {
          const hit = nextFish.find(
            (f) => Math.hypot(f.x - lure.x, f.y - lure.y) <= f.size + 13,
          );
          if (hit) {
            hookedIdRef.current = hit.id;
            hasPulledHookRef.current = false;
            hookDeadlineRef.current = now + HOOK_REACTION_SEC * 1000;
            setHookedKind(hit.kind);
            setHookTimerRatio(1);
            stateRef.current = "reeling";
            setReelState("reeling");
            showBanner("입질! 2.2초 안에 당기세요!");
            playTone(740, 0.09, "triangle", 0.12);
          }
        }
      } else if (curState === "reeling") {
        const hooked = nextFish.find((f) => f.id === hookedIdRef.current);
        const weight = hooked ? hooked.weight : 24;

        if (!hasPulledHookRef.current) {
          const remain = Math.max(0, hookDeadlineRef.current - now);
          setHookTimerRatio(remain / (HOOK_REACTION_SEC * 1000));

          if (now >= hookDeadlineRef.current) {
            // 입질 후 당기지 않으면 줄 끊고 도망
            holdingRef.current = false;
            if (hooked) {
              fishRef.current = fishRef.current.filter(
                (f) => f.id !== hooked.id,
              );
            }
            hookedIdRef.current = null;
            hasPulledHookRef.current = false;
            setHookedKind(null);
            setHookTimerRatio(0);
            brokenUntilRef.current = now + 1100;
            stateRef.current = "broken";
            setReelState("broken");
            comboRef.current = 0;
            setCombo(0);
            scoreRef.current = Math.max(0, scoreRef.current - 25);
            setScore(scoreRef.current);
            showBanner("놓쳤어요! 줄 끊고 도망 (-25점)");
            playTone(170, 0.2, "sawtooth", 0.12);
            lureRef.current = lure;
            setLureX(lure.x);
            setLureY(lure.y);
            setFishList(fishRef.current);
            raf = requestAnimationFrame(tick);
            return;
          }
        } else {
          setHookTimerRatio(1);
        }

        if (holdingRef.current) {
          const pullSpeed = Math.max(46, 128 - weight * 1.15);
          lure.x +=
            (BOAT_X + 26 - lure.x) * Math.min(1, (pullSpeed / 140) * dt * 2.2);
          lure.y -= pullSpeed * dt;
          tensionRef.current = Math.min(
            100,
            tensionRef.current + (weight * 1.65 + 18) * dt,
          );
        } else {
          tensionRef.current = Math.max(0, tensionRef.current - 44 * dt);
          lure.y = Math.min(H - 28, lure.y + 18 * dt);
        }

        if (hooked) {
          hooked.x = lure.x;
          hooked.y = lure.y;
        }

        if (tensionRef.current >= 100) {
          holdingRef.current = false;
          hookedIdRef.current = null;
          hasPulledHookRef.current = false;
          setHookedKind(null);
          brokenUntilRef.current = now + 1200;
          stateRef.current = "broken";
          setReelState("broken");
          comboRef.current = 0;
          setCombo(0);
          scoreRef.current = Math.max(0, scoreRef.current - 60);
          setScore(scoreRef.current);
          showBanner("줄 끊어짐! -60점");
          playTone(150, 0.22, "sawtooth", 0.13);
        } else if (lure.y <= WATER_Y + 6) {
          if (hooked) {
            const isTrash =
              hooked.kind === "boot" || hooked.kind === "cucumber";
            if (isTrash) {
              comboRef.current = 0;
              setCombo(0);
            } else {
              comboRef.current += 1;
              setCombo(comboRef.current);
              caughtRef.current += 1;
              setCaughtCount(caughtRef.current);
            }
            const comboBonus = isTrash
              ? 0
              : Math.floor(
                  hooked.points * Math.min(0.5, comboRef.current * 0.08),
                );
            const delta = hooked.points + comboBonus;
            scoreRef.current = Math.max(0, scoreRef.current + delta);
            setScore(scoreRef.current);
            showBanner(delta >= 0 ? `+${delta}` : `${delta}`);
            playTone(
              delta >= 0 ? 960 : 190,
              0.12,
              delta >= 0 ? "sine" : "sawtooth",
              0.12,
            );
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
          hasPulledHookRef.current = false;
          setHookedKind(null);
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

  const canDiscard =
    phase === "play" && (hookedKind === "boot" || hookedKind === "cucumber");

  return (
    <div className="flex h-[calc(100dvh-80px)] w-full flex-col items-center gap-2 overflow-hidden bg-sky-50/70 px-3 select-none">
      <div className="flex w-full max-w-[400px] items-center justify-between rounded-2xl bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-xs ring-1 ring-sky-200">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-indigo-600">{score}점</span>
        <span>
          {combo >= 2 ? `🔥${combo}` : `최고 ${Math.max(best, score)}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
          >
            규칙
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="rounded-lg bg-sky-100 px-2 py-1 text-xs font-extrabold text-slate-700"
          >
            {soundOn ? "소리 ON" : "소리 OFF"}
          </button>
        </div>
      </div>

      <div className="flex w-full max-w-[400px] items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2 text-xs font-black text-slate-700 ring-1 ring-sky-200">
        <span className="shrink-0">텐션 {tension}%</span>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full transition-[width] duration-75 ${tensionTone}`}
            style={{ width: `${tension}%` }}
          />
        </div>
      </div>

      <div className="relative w-full max-w-[400px] overflow-hidden rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-sky-100 via-cyan-500 to-blue-900 shadow-lg">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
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

          <line
            x1={BOAT_X + 46}
            y1={WATER_Y - 50}
            x2={lureX}
            y2={lureY}
            stroke={
              reelState === "broken"
                ? "#FB7185"
                : tension >= 78
                  ? "#FDA4AF"
                  : "#F8FAFC"
            }
            strokeDasharray={reelState === "broken" ? "6 5" : undefined}
            strokeWidth={tension >= 78 ? "2.4" : "1.6"}
          />

          {fishList.map((item) => (
            <FishGraphic key={item.id} item={item} />
          ))}

          <circle
            cx={lureX}
            cy={lureY}
            r="5.5"
            fill="#FB7185"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
        </svg>

        {reelState === "reeling" &&
          !hasPulledHookRef.current &&
          phase === "play" && (
            <div className="pointer-events-none absolute top-11 left-1/2 w-40 -translate-x-1/2 overflow-hidden rounded-full bg-slate-950/75 p-0.5">
              <div
                className="h-1.5 rounded-full bg-amber-300 transition-[width] duration-75"
                style={{ width: `${Math.round(hookTimerRatio * 100)}%` }}
              />
            </div>
          )}

        {banner && phase === "play" && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-slate-950/80 px-4 py-1 text-xs font-black text-amber-300 shadow-sm">
            {banner}
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/78 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black">출항 종료!</div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              최종 {score}점 · 낚음 {caughtCount}마리 · 최고{" "}
              {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              ↻ 다시 도전 (R)
            </button>
          </div>
        )}
      </div>

      <div className="grid w-full max-w-[400px] grid-cols-5 gap-1.5">
        <button
          type="button"
          disabled={
            phase !== "play" ||
            reelState === "broken" ||
            reelState === "snagged"
          }
          onPointerDown={() => {
            if (stateRef.current === "reeling") {
              holdingRef.current = true;
              hasPulledHookRef.current = true;
            }
          }}
          onPointerUp={() => {
            holdingRef.current = false;
          }}
          onPointerLeave={() => {
            holdingRef.current = false;
          }}
          className="col-span-3 rounded-2xl border-2 border-indigo-700 bg-indigo-600 py-3 text-sm font-black text-white shadow-sm transition active:scale-95 disabled:opacity-50 touch-manipulation"
        >
          {reelState === "broken"
            ? "💥 줄 복구 중..."
            : reelState === "reeling"
              ? "🎣 꾹 눌러 감기 (Space)"
              : "⏳ 입질 대기 중"}
        </button>

        <button
          type="button"
          disabled={phase !== "play" || reelState !== "snagged"}
          onClick={castAgainFromSnag}
          className="rounded-2xl border border-sky-600 bg-sky-500 py-3 text-xs font-black text-white active:scale-95 disabled:opacity-40 touch-manipulation"
        >
          빼내기 (D)
        </button>

        <button
          type="button"
          disabled={!canDiscard}
          onClick={discardHookedTrash}
          className="rounded-2xl border border-amber-500 bg-amber-400 py-3 text-xs font-black text-slate-950 active:scale-95 disabled:opacity-40 touch-manipulation"
        >
          버리기 (X)
        </button>
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-sky-200 bg-white p-5 text-slate-900 shadow-2xl">
            <span className="inline-block rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-black text-sky-800">
              게임 규칙
            </span>
            <h2 className="mt-2 text-xl font-black">냥 루어 낚시 대작전</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              입질이 오면 <strong>2.2초 안에 Space·버튼</strong>을 꾹 눌러
              끌어올리세요.
            </p>

            <ul className="mt-3 space-y-2 rounded-2xl bg-sky-50 p-3 text-xs font-semibold text-slate-800">
              <li>
                • <strong>입질 반응 실패:</strong> 2.2초 내 당기지 않으면 줄을
                끊고 도망(-25점)갑니다.
              </li>
              <li>
                • <strong>텐션 100% 패널티:</strong> 줄이 끊어지며{" "}
                <strong>-60점</strong>, 콤보 초기화, 1.2초 복구 대기.
              </li>
              <li>
                • <strong>빼내기 (D):</strong> 바닥 걸림 시 2회 눌러 재투척.
              </li>
              <li>
                • <strong>버리기 (X):</strong> 오이·장화 투척 시 +15점 &amp;
                텐션 완화.
              </li>
            </ul>

            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={dontShowGuide}
                onChange={(e) => setDontShowGuide(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>다음부터 시작 시 자동으로 닫기</span>
            </label>

            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              ▶ 낚시 시작
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
