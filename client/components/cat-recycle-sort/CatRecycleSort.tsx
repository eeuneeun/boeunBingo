"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Phase = "title" | "play" | "over";
type BinKind = "can" | "plastic" | "paper" | "glass";
type ActionMode = "shoot" | "wash" | "quarantine";

interface Palette20 {
  o: string;
  b: string;
  s: string;
  a: string;
  e: string;
  p: string;
  n: string;
  w: string;
}

interface CatProfile {
  id: string;
  name: string;
  perk: string;
  unlockStage: number; // 이 스테이지 이상 도달 시 해금
  palette: Palette20;
}

interface TrashSpec {
  id: string;
  name: string;
  bin: BinKind | "hazard";
  points: number;
  color: string;
  accent: string;
}

interface IncomingTrash {
  id: number;
  spec: TrashSpec;
  x: number;
  y: number;
  vy: number;
  dirty: boolean;
}

interface BeamEffect {
  id: number;
  x: number;
  y: number;
  tone: "emerald" | "sky" | "amber" | "rose";
  label: string;
}

interface SavedProgress {
  bestScore: number;
  maxStage: number;
  unlockedIds: string[];
}

const CAT_MATRIX_20: readonly string[] = [
  "...oo............oo.",
  "..oppo..........oppo",
  ".obbbbo........obbbbo",
  ".obbssbo......obsbbo",
  ".obssssboooooobsssbo",
  ".obbbbbbbbbbbbbbbbbo",
  ".obbbbaaaaaaaaabbbbo",
  ".obbbbaaaaaaaabbbbbo",
  ".obbwweebbbbbbeewbbo",
  ".obbwweebbbbbbeewbbo",
  ".obbbbbbbbnnbbbbbbbo",
  ".opbbbbbbpbbpbbbbbpo",
  "..obbbbbbboobbbbbbo.",
  "...obbbbbbbbbbbbbo..",
  "..obbaaaaaaaaaaabbo.",
  "..obbaaaaooooaaaabbo",
  "..obbbbaaooooaabbbbo",
  "...obbbboooooobbbbo.",
  "....oooo......oooo..",
  "....................",
];

const CAT_PROFILES: readonly CatProfile[] = [
  {
    id: "cheese",
    name: "치즈냥",
    perk: "세척 +40점",
    unlockStage: 1,
    palette: {
      o: "#3B1706",
      b: "#FDE68A",
      s: "#F59E0B",
      a: "#FEF3C7",
      e: "#1E1B4B",
      p: "#FB7185",
      n: "#F43F5E",
      w: "#FFFFFF",
    },
  },
  {
    id: "tuxedo",
    name: "턱시도냥",
    perk: "스트릭 ×1.25",
    unlockStage: 2,
    palette: {
      o: "#020617",
      b: "#1E293B",
      s: "#0F172A",
      a: "#F8FAFC",
      e: "#FACC15",
      p: "#F472B6",
      n: "#FB7185",
      w: "#FEF9C3",
    },
  },
  {
    id: "calico",
    name: "삼색냥",
    perk: "위험물 격리 +130",
    unlockStage: 3,
    palette: {
      o: "#331A0E",
      b: "#FFF7ED",
      s: "#EA580C",
      a: "#334155",
      e: "#0F172A",
      p: "#FDA4AF",
      n: "#FB7185",
      w: "#FFFFFF",
    },
  },
  {
    id: "blue",
    name: "러블루냥",
    perk: "낙하 속도 -12%",
    unlockStage: 4,
    palette: {
      o: "#0F172A",
      b: "#94A3B8",
      s: "#64748B",
      a: "#CBD5E1",
      e: "#34D399",
      p: "#F9A8D4",
      n: "#475569",
      w: "#F1F5F9",
    },
  },
  {
    id: "choco",
    name: "코코냥",
    perk: "생명 +1 시작",
    unlockStage: 5,
    palette: {
      o: "#27130A",
      b: "#78350F",
      s: "#451A03",
      a: "#D97706",
      e: "#FDE047",
      p: "#FB7185",
      n: "#92400E",
      w: "#FEF3C7",
    },
  },
];

const STAGE_THRESHOLDS: readonly number[] = [0, 1200, 2600, 4400, 6600, 9200];

function computeStage(score: number): number {
  let st = 1;
  for (let i = 1; i < STAGE_THRESHOLDS.length; i++) {
    if (score >= STAGE_THRESHOLDS[i]) st = i + 1;
  }
  return st;
}

const TRASH_POOL: readonly TrashSpec[] = [
  {
    id: "can",
    name: "알루미늄캔",
    bin: "can",
    points: 110,
    color: "#94A3B8",
    accent: "#EF4444",
  },
  {
    id: "pet",
    name: "투명페트",
    bin: "plastic",
    points: 110,
    color: "#38BDF8",
    accent: "#E0F2FE",
  },
  {
    id: "box",
    name: "택배박스",
    bin: "paper",
    points: 100,
    color: "#FBBF24",
    accent: "#B45309",
  },
  {
    id: "bottle",
    name: "유리병",
    bin: "glass",
    points: 130,
    color: "#34D399",
    accent: "#D1FAE5",
  },
  {
    id: "battery",
    name: "폐배터리",
    bin: "hazard",
    points: 120,
    color: "#FB7185",
    accent: "#FDE047",
  },
  {
    id: "oil",
    name: "폐식용유",
    bin: "hazard",
    points: 120,
    color: "#A855F7",
    accent: "#F3E8FF",
  },
];

const BINS: readonly {
  kind: BinKind;
  label: string;
  keyHint: string;
  ring: string;
  bg: string;
}[] = [
  {
    kind: "can",
    label: "캔",
    keyHint: "1",
    ring: "border-slate-300",
    bg: "bg-slate-800",
  },
  {
    kind: "plastic",
    label: "플라스틱",
    keyHint: "2",
    ring: "border-sky-400",
    bg: "bg-sky-950",
  },
  {
    kind: "paper",
    label: "종이",
    keyHint: "3",
    ring: "border-amber-400",
    bg: "bg-amber-950",
  },
  {
    kind: "glass",
    label: "유리",
    keyHint: "4",
    ring: "border-emerald-400",
    bg: "bg-emerald-950",
  },
];

const ROUND_SEC = 75;
const STORAGE_KEY = "cat_recycle_shooter_progress_v1";

function PixelCat20({
  profile,
  size = 60,
  locked = false,
}: {
  profile: CatProfile;
  size?: number;
  locked?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 20, 20);

    for (let r = 0; r < 20; r++) {
      const row = CAT_MATRIX_20[r];
      for (let c = 0; c < 20; c++) {
        const ch = row[c];
        if (ch === ".") continue;
        const color = profile.palette[ch as keyof Palette20];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(c, r, 1, 1);
      }
    }
  }, [profile]);

  return (
    <canvas
      ref={ref}
      width={20}
      height={20}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
      className={`shrink-0 rounded-xl bg-slate-950/70 p-0.5 ring-1 ring-white/15 ${
        locked ? "grayscale opacity-45" : ""
      }`}
      role="img"
      aria-label={profile.name}
    />
  );
}

function PixelTrashGlyph({
  spec,
  size = 40,
}: {
  spec: TrashSpec;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="block shrink-0"
      aria-hidden="true"
    >
      {spec.bin === "hazard" ? (
        <>
          <rect x="7" y="1" width="2" height="2" fill={spec.accent} />
          <rect x="4" y="3" width="8" height="11" fill={spec.color} />
          <rect x="6" y="6" width="4" height="5" fill="#0F172A" />
          <rect x="7" y="7" width="2" height="3" fill={spec.accent} />
        </>
      ) : (
        <>
          <rect x="5" y="1" width="6" height="2" fill={spec.accent} />
          <rect x="3" y="3" width="10" height="12" fill={spec.color} />
          <rect
            x="5"
            y="6"
            width="6"
            height="4"
            fill="#0F172A"
            opacity="0.35"
          />
        </>
      )}
    </svg>
  );
}

function SoundIcon({
  on,
  className = "h-4 w-4",
}: {
  on: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="currentColor" />
      {on ? (
        <path
          d="M16.5 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M16 9l5 6m0-6l-5 6"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function LockSvgIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="5"
        y="11"
        width="14"
        height="10"
        rx="2"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <path
        d="M8 11V7a4 4 0 0 1 8 0v4"
        stroke="currentColor"
        strokeWidth="2.2"
      />
    </svg>
  );
}

function randInt(max: number): number {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const a = new Uint32Array(1);
    window.crypto.getRandomValues(a);
    return a[0] % max;
  }
  return Math.floor(Math.random() * max);
}

export default function CatRecycleSort() {
  const [phase, setPhase] = useState<Phase>("title");
  const [selectedCatId, setSelectedCatId] = useState<string>("cheese");
  const [unlockedIds, setUnlockedIds] = useState<string[]>(["cheese"]);
  const [maxStage, setMaxStage] = useState(1);
  const [activeBin, setActiveBin] = useState<BinKind>("can");
  const [mode, setMode] = useState<ActionMode>("shoot");
  const [targets, setTargets] = useState<IncomingTrash[]>([]);
  const [beam, setBeam] = useState<BeamEffect | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [stage, setStage] = useState(1);
  const [streak, setStreak] = useState(0);
  const [lives, setLives] = useState(4);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [soundOn, setSoundOn] = useState(true);
  const [statusText, setStatusText] = useState(
    "단일 고양이 사수로 출동합니다. 스테이지를 넘기면 새 고양이가 해금돼요.",
  );

  const activeCat = useMemo(
    () => CAT_PROFILES.find((c) => c.id === selectedCatId) ?? CAT_PROFILES[0],
    [selectedCatId],
  );

  const phaseRef = useRef<Phase>("title");
  const targetsRef = useRef<IncomingTrash[]>([]);
  const scoreRef = useRef(0);
  const stageRef = useRef(1);
  const streakRef = useRef(0);
  const livesRef = useRef(4);
  const modeRef = useRef<ActionMode>("shoot");
  const activeBinRef = useRef<BinKind>("can");
  const unlockedRef = useRef<string[]>(["cheese"]);
  const spawnAccumRef = useRef(0.6);
  const nextIdRef = useRef(1);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const beamTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    activeBinRef.current = activeBin;
  }, [activeBin]);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedProgress>;
        setBest(Number(parsed.bestScore) || 0);
        const savedMax = Math.max(1, Number(parsed.maxStage) || 1);
        setMaxStage(savedMax);
        const derivedUnlocks = CAT_PROFILES.filter(
          (c) => c.unlockStage <= savedMax,
        ).map((c) => c.id);
        const merged = Array.from(
          new Set(["cheese", ...(parsed.unlockedIds ?? []), ...derivedUnlocks]),
        );
        setUnlockedIds(merged);
        unlockedRef.current = merged;
      }
    } catch {
      // ignore
    }
    return () => {
      if (beamTimerRef.current !== null)
        window.clearTimeout(beamTimerRef.current);
    };
  }, []);

  const persistProgress = useCallback(
    (nextScore: number, nextStage: number, nextUnlocked: string[]) => {
      setBest((prevBest) => {
        const bestScore = Math.max(prevBest, nextScore);
        setMaxStage((prevMax) => {
          const reachedMax = Math.max(prevMax, nextStage);
          try {
            const payload: SavedProgress = {
              bestScore,
              maxStage: reachedMax,
              unlockedIds: nextUnlocked,
            };
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
          } catch {
            // ignore
          }
          return reachedMax;
        });
        return bestScore;
      });
    },
    [],
  );

  const beep = useCallback(
    (freq: number, dur = 0.07, type: OscillatorType = "square") => {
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
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      } catch {
        // ignore
      }
    },
    [],
  );

  const showBeam = useCallback(
    (x: number, y: number, label: string, tone: BeamEffect["tone"]) => {
      if (beamTimerRef.current !== null)
        window.clearTimeout(beamTimerRef.current);
      setBeam({ id: nextIdRef.current++, x, y, label, tone });
      beamTimerRef.current = window.setTimeout(() => {
        setBeam(null);
        beamTimerRef.current = null;
      }, 650);
    },
    [],
  );

  const addScoreAndCheckStage = useCallback(
    (delta: number) => {
      const nextScore = scoreRef.current + delta;
      scoreRef.current = nextScore;
      setScore(nextScore);

      const nextStage = computeStage(nextScore);
      let nextUnlocked = unlockedRef.current;

      if (nextStage > stageRef.current) {
        stageRef.current = nextStage;
        setStage(nextStage);
        const newlyUnlocked = CAT_PROFILES.filter(
          (c) =>
            c.unlockStage <= nextStage && !unlockedRef.current.includes(c.id),
        );
        if (newlyUnlocked.length > 0) {
          nextUnlocked = Array.from(
            new Set([
              ...unlockedRef.current,
              ...newlyUnlocked.map((c) => c.id),
            ]),
          );
          unlockedRef.current = nextUnlocked;
          setUnlockedIds(nextUnlocked);
          beep(1320, 0.18, "triangle");
          setStatusText(
            `STAGE ${nextStage} 돌파! 새 고양이 해금: ${newlyUnlocked.map((c) => c.name).join(", ")}`,
          );
        }
      }

      persistProgress(nextScore, stageRef.current, nextUnlocked);
    },
    [beep, persistProgress],
  );

  const finishGame = useCallback(() => {
    phaseRef.current = "over";
    setPhase("over");
    persistProgress(scoreRef.current, stageRef.current, unlockedRef.current);
    beep(190, 0.25, "sawtooth");
  }, [beep, persistProgress]);

  const startGame = useCallback(() => {
    if (!unlockedRef.current.includes(selectedCatId)) {
      setSelectedCatId("cheese");
    }
    const chosen =
      CAT_PROFILES.find((c) => c.id === selectedCatId) ?? CAT_PROFILES[0];
    const initLives = chosen.id === "choco" ? 5 : 4;

    targetsRef.current = [];
    scoreRef.current = 0;
    stageRef.current = 1;
    streakRef.current = 0;
    livesRef.current = initLives;
    spawnAccumRef.current = 0.7;

    setTargets([]);
    setScore(0);
    setStage(1);
    setStreak(0);
    setLives(initLives);
    setTimeLeft(ROUND_SEC);
    setMode("shoot");
    setStatusText(
      `${chosen.name} 단일 출동! 스테이지를 올려 새 고양이를 해금하세요.`,
    );
    setPhase("play");
    beep(860, 0.08, "triangle");
  }, [beep, selectedCatId]);

  useEffect(() => {
    if (phase !== "play") return;
    let rafId = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      spawnAccumRef.current += dt;
      const interval = Math.max(0.65, 1.3 - (stageRef.current - 1) * 0.12);
      const speedFactor = activeCat.id === "blue" ? 0.88 : 1;

      let next = targetsRef.current.map((t) => ({
        ...t,
        y: t.y + t.vy * speedFactor * dt,
      }));

      if (spawnAccumRef.current >= interval && next.length < 6) {
        spawnAccumRef.current = 0;
        const spec = TRASH_POOL[randInt(TRASH_POOL.length)];
        next.push({
          id: nextIdRef.current++,
          spec,
          x: 16 + randInt(68),
          y: 12,
          vy: 10.5 + (stageRef.current - 1) * 1.8,
          dirty: spec.bin !== "hazard" && randInt(2) === 0,
        });
      }

      const leaked = next.filter((t) => t.y >= 84);
      next = next.filter((t) => t.y < 84);

      if (leaked.length > 0) {
        for (const l of leaked) {
          if (l.spec.bin !== "hazard") {
            livesRef.current = Math.max(0, livesRef.current - 1);
            streakRef.current = 0;
            setLives(livesRef.current);
            setStreak(0);
            beep(220, 0.14, "sawtooth");
          }
        }
        if (livesRef.current <= 0) {
          targetsRef.current = [];
          setTargets([]);
          finishGame();
          return;
        }
      }

      targetsRef.current = next;
      setTargets(next);
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeCat.id, beep, finishGame, phase]);

  useEffect(() => {
    if (phase !== "play") return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          finishGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [finishGame, phase]);

  const handleTargetClick = (targetId: number) => {
    if (phaseRef.current !== "play") return;
    const target = targetsRef.current.find((t) => t.id === targetId);
    if (!target) return;

    const currentMode = modeRef.current;

    if (currentMode === "wash") {
      if (!target.dirty) {
        setStatusText("이미 깨끗한 쓰레기예요!");
        return;
      }
      const washBonus = activeCat.id === "cheese" ? 40 : 15;
      addScoreAndCheckStage(washBonus);
      targetsRef.current = targetsRef.current.map((t) =>
        t.id === targetId ? { ...t, dirty: false } : t,
      );
      setTargets(targetsRef.current);
      beep(660, 0.08, "triangle");
      showBeam(target.x, target.y, `세척 +${washBonus}`, "sky");
      return;
    }

    if (currentMode === "quarantine") {
      targetsRef.current = targetsRef.current.filter((t) => t.id !== targetId);
      setTargets(targetsRef.current);
      if (target.spec.bin === "hazard") {
        const pts = target.spec.points + (activeCat.id === "calico" ? 130 : 0);
        streakRef.current += 1;
        setStreak(streakRef.current);
        addScoreAndCheckStage(pts);
        beep(1040, 0.08, "square");
        showBeam(target.x, target.y, `격리 +${pts}`, "amber");
      } else {
        livesRef.current = Math.max(0, livesRef.current - 1);
        streakRef.current = 0;
        setLives(livesRef.current);
        setStreak(0);
        beep(200, 0.14, "sawtooth");
        showBeam(target.x, target.y, "오격리 -1", "rose");
        if (livesRef.current <= 0) finishGame();
      }
      return;
    }

    targetsRef.current = targetsRef.current.filter((t) => t.id !== targetId);
    setTargets(targetsRef.current);

    if (target.spec.bin === activeBinRef.current) {
      if (target.dirty) {
        streakRef.current = 0;
        setStreak(0);
        addScoreAndCheckStage(Math.round(target.spec.points * 0.45));
        beep(360, 0.09, "triangle");
        showBeam(target.x, target.y, "오염 감점", "amber");
        return;
      }
      streakRef.current += 1;
      const mult = activeCat.id === "tuxedo" ? 1.25 : 1;
      const pts = Math.round(
        (target.spec.points + Math.min(120, (streakRef.current - 1) * 15)) *
          mult,
      );
      setStreak(streakRef.current);
      addScoreAndCheckStage(pts);
      beep(1180, 0.07, "square");
      showBeam(target.x, target.y, `적중 +${pts}`, "emerald");
    } else {
      livesRef.current = Math.max(0, livesRef.current - 1);
      streakRef.current = 0;
      setLives(livesRef.current);
      setStreak(0);
      beep(180, 0.15, "sawtooth");
      showBeam(target.x, target.y, "오발사 -1", "rose");
      if (livesRef.current <= 0) finishGame();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (phaseRef.current !== "play") {
        if (e.key === "Enter" || e.code === "Space") {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if (e.key === "1") {
        setMode("shoot");
        setActiveBin("can");
      } else if (e.key === "2") {
        setMode("shoot");
        setActiveBin("plastic");
      } else if (e.key === "3") {
        setMode("shoot");
        setActiveBin("paper");
      } else if (e.key === "4") {
        setMode("shoot");
        setActiveBin("glass");
      } else if (e.key === "w" || e.key === "W") {
        setMode("wash");
      } else if (e.key === "x" || e.key === "X") {
        setMode("quarantine");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [startGame]);

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-[#070E17] px-3 py-3 text-slate-100 select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[640px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/30 bg-slate-900 px-3.5 py-2 text-xs font-bold sm:text-sm">
        <div className="flex items-center gap-3">
          <span className="rounded bg-emerald-400/20 px-2 py-0.5 text-emerald-300">
            STAGE {stage}
          </span>
          <span className="text-amber-300">{timeLeft}s</span>
          <span className="text-base font-black text-white">{score}점</span>
          <span className="text-sky-300">
            {streak >= 2 ? `${streak} STREAK` : `생명 ${lives}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-slate-400 sm:inline">
            최고 {best} · 최대 STG {maxStage}
          </span>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            aria-label="효과음 전환"
            className="cursor-pointer rounded-lg bg-slate-800 p-1.5 text-emerald-200 hover:bg-slate-700"
          >
            <SoundIcon on={soundOn} className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 단일 고양이 사수 선택 (잠금/해금 표시) */}
      <div className="flex w-full max-w-[640px] flex-col gap-2 rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-slate-300">
            출동 사수 (단일 선택):{" "}
            <strong className="text-amber-300">{activeCat.name}</strong> ·{" "}
            {activeCat.perk}
          </span>
          <span className="text-slate-400">
            해금 {unlockedIds.length}/{CAT_PROFILES.length}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {CAT_PROFILES.map((p) => {
            const isUnlocked = unlockedIds.includes(p.id);
            const isSelected = p.id === activeCat.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={!isUnlocked || phase === "play"}
                onClick={() => setSelectedCatId(p.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 text-[10px] font-black transition ${
                  isSelected
                    ? "border-emerald-300 bg-emerald-400/20 text-emerald-200"
                    : isUnlocked
                      ? "cursor-pointer border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500"
                      : "cursor-not-allowed border-slate-800 bg-slate-950/60 text-slate-500"
                }`}
              >
                <PixelCat20 profile={p} size={38} locked={!isUnlocked} />
                <span className="truncate">{p.name}</span>
                {!isUnlocked ? (
                  <span className="inline-flex items-center gap-0.5 text-[9px] text-amber-300/80">
                    <LockSvgIcon className="h-2.5 w-2.5" />
                    STG {p.unlockStage}
                  </span>
                ) : (
                  <span className="text-[9px] text-emerald-300/90">해금</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setMode("wash")}
            className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-black ${
              mode === "wash"
                ? "bg-sky-400 text-slate-950"
                : "bg-slate-800 text-sky-200"
            }`}
          >
            물대포 (W)
          </button>
          <button
            type="button"
            onClick={() => setMode("quarantine")}
            className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-black ${
              mode === "quarantine"
                ? "bg-rose-400 text-slate-950"
                : "bg-slate-800 text-rose-200"
            }`}
          >
            위험물 격리 (X)
          </button>
        </div>
      </div>

      {/* 슈터 스테이지 */}
      <div className="relative h-[370px] w-full max-w-[640px] overflow-hidden rounded-3xl border-2 border-emerald-400/35 bg-gradient-to-b from-[#0C192C] via-[#10263D] to-[#0B1522] shadow-2xl">
        {targets.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleTargetClick(t.id)}
            style={{
              left: `${t.x}%`,
              top: `${t.y}%`,
              transform: "translate(-50%, -50%)",
            }}
            className="absolute z-10 flex cursor-pointer flex-col items-center rounded-2xl border border-white/20 bg-slate-950/85 px-2 py-1.5 shadow-lg transition hover:scale-105"
          >
            <PixelTrashGlyph spec={t.spec} size={38} />
            <span className="mt-0.5 text-[10px] font-bold text-white">
              {t.spec.name}
            </span>
            <span
              className={`mt-0.5 rounded px-1 text-[9px] font-black ${
                t.spec.bin === "hazard"
                  ? "bg-rose-500 text-white"
                  : t.dirty
                    ? "bg-amber-400 text-slate-950"
                    : "bg-emerald-400 text-slate-950"
              }`}
            >
              {t.spec.bin === "hazard" ? "위험" : t.dirty ? "오염" : "세척됨"}
            </span>
          </button>
        ))}

        {beam && (
          <div
            style={{
              left: `${beam.x}%`,
              top: `${beam.y}%`,
              transform: "translate(-50%, -50%)",
            }}
            className={`pointer-events-none absolute z-20 rounded-full px-2.5 py-0.5 text-xs font-black ${
              beam.tone === "emerald"
                ? "bg-emerald-400 text-slate-950"
                : beam.tone === "sky"
                  ? "bg-sky-400 text-slate-950"
                  : beam.tone === "amber"
                    ? "bg-amber-400 text-slate-950"
                    : "bg-rose-500 text-white"
            }`}
          >
            {beam.label}
          </div>
        )}

        <div className="absolute right-3 bottom-3 left-3 grid grid-cols-4 gap-2">
          {BINS.map((b) => {
            const selected = mode === "shoot" && activeBin === b.kind;
            return (
              <button
                key={b.kind}
                type="button"
                onClick={() => {
                  setMode("shoot");
                  setActiveBin(b.kind);
                }}
                className={`cursor-pointer rounded-2xl border-2 py-2 text-center text-xs font-black transition ${b.bg} ${
                  selected
                    ? `${b.ring} ring-2 ring-white/70`
                    : "border-slate-700 opacity-75"
                }`}
              >
                <div>{b.label}</div>
                <div className="text-[10px] text-slate-300">키 {b.keyHint}</div>
              </button>
            );
          })}
        </div>

        {phase !== "play" && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950/90 p-5 text-center backdrop-blur-xs">
            <PixelCat20 profile={activeCat} size={78} />
            <div className="text-2xl font-black text-white">
              {phase === "title"
                ? "냥이 분리수거 슈터"
                : "분리수거 라운드 종료!"}
            </div>
            <p className="max-w-sm text-xs text-slate-300 sm:text-sm">
              {phase === "title"
                ? "고양이 1마리를 선택해 출동하세요. 점수를 모아 스테이지를 넘기면 다음 고양이가 해금됩니다."
                : `최종 ${score}점 · 도달 STAGE ${stage} · 최고 ${best}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-emerald-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-emerald-300"
            >
              {phase === "title" ? "출동 시작" : "다시 출동"}
            </button>
          </div>
        )}
      </div>

      <p className="w-full max-w-[640px] text-xs font-medium text-emerald-200">
        {statusText}
      </p>
    </div>
  );
}
