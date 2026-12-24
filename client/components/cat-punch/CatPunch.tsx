"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type TreatKind = "fish" | "can" | "churu" | "bomb";
export type GradeRank = "S" | "A" | "B" | "C" | "D";

export interface TreatOrb {
  id: number;
  kind: TreatKind;
  x: number; // 0(좌측 진입) -> 100(고양이 앞)
  speed: number;
}

interface FloatingEffect {
  id: number;
  x: number;
  label: string;
  tone: "perfect" | "great" | "bonus" | "danger";
}

interface GameStats {
  fishHits: number;
  canHits: number;
  churuHits: number;
  perfectCount: number;
  greatCount: number;
  bombHits: number;
  missCount: number;
  empUsed: number;
  totalSwings: number;
}

export interface CatPunchGameProps {
  storageKey?: string;
  bestScoreStorageKey?: string;
}

const INTRO_STORAGE_KEY = "cat_punch_hide_intro_v3";
const BEST_SCORE_STORAGE_KEY = "cat_punch_best_score_v1";
const MAX_HP = 100;
const PUNCH_ZONE_MIN = 72;
const PUNCH_ZONE_MAX = 96;
const PERFECT_MIN = 81;
const PERFECT_MAX = 92;

const MISS_DAMAGE: Record<Exclude<TreatKind, "bomb">, number> = {
  fish: 12,
  can: 18,
  churu: 10,
};
const BOMB_DAMAGE = 25;

const EMPTY_STATS: GameStats = {
  fishHits: 0,
  canHits: 0,
  churuHits: 0,
  perfectCount: 0,
  greatCount: 0,
  bombHits: 0,
  missCount: 0,
  empUsed: 0,
  totalSwings: 0,
};

function getGrade(score: number): {
  rank: GradeRank;
  label: string;
  color: string;
} {
  if (score >= 4500) {
    return {
      rank: "S",
      label: "전설의 냥펀치",
      color: "text-amber-300 border-amber-300/70 bg-amber-400/15",
    };
  }
  if (score >= 2800) {
    return {
      rank: "A",
      label: "고수 집사",
      color: "text-[#FF7AB8] border-[#FF3D9A]/70 bg-[#FF3D9A]/15",
    };
  }
  if (score >= 1500) {
    return {
      rank: "B",
      label: "날쌘 앞발",
      color: "text-cyan-300 border-cyan-300/70 bg-cyan-400/15",
    };
  }
  if (score >= 600) {
    return {
      rank: "C",
      label: "연습생",
      color: "text-[#C4B2FF] border-[#6D3DF5]/70 bg-[#6D3DF5]/15",
    };
  }
  return {
    rank: "D",
    label: "졸린 냥이",
    color: "text-slate-300 border-slate-600 bg-slate-800/70",
  };
}

function CatMascot({ punching, hp }: { punching: boolean; hp: number }) {
  return (
    <svg
      viewBox="0 0 88 88"
      className={[
        "h-20 w-20 transition-transform duration-100",
        punching ? "-translate-x-2 scale-105" : "",
      ].join(" ")}
      aria-hidden="true"
    >
      <path
        d="M24 34 L30 12 L44 27 Z"
        fill="#6D3DF5"
        stroke="#120826"
        strokeWidth="3"
      />
      <path
        d="M64 34 L58 12 L44 27 Z"
        fill="#6D3DF5"
        stroke="#120826"
        strokeWidth="3"
      />
      <circle
        cx="44"
        cy="48"
        r="24"
        fill="#6D3DF5"
        stroke="#120826"
        strokeWidth="3"
      />
      {hp > 0 ? (
        <>
          <circle cx="36" cy="46" r="3.4" fill="#FFFFFF" />
          <circle cx="52" cy="46" r="3.4" fill="#FFFFFF" />
          <circle cx="35.3" cy="46" r="1.6" fill="#120826" />
          <circle cx="51.3" cy="46" r="1.6" fill="#120826" />
        </>
      ) : (
        <>
          <path
            d="M32 43 L40 49 M40 43 L32 49"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
          <path
            d="M48 43 L56 49 M56 43 L48 49"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
        </>
      )}
      <polygon points="44,50 40.5,54.5 47.5,54.5" fill="#FFE37A" />
      <g
        style={{
          transform: punching
            ? "translate(-18px, 2px) rotate(-14deg)"
            : "translate(0px, 0px)",
          transition: "transform 90ms ease-out",
        }}
      >
        <ellipse
          cx="18"
          cy="58"
          rx="11"
          ry="9"
          fill="#FFE37A"
          stroke="#120826"
          strokeWidth="2.8"
        />
        <circle cx="14" cy="57" r="1.6" fill="#FF3D9A" />
        <circle cx="18" cy="55" r="1.6" fill="#FF3D9A" />
        <circle cx="22" cy="57" r="1.6" fill="#FF3D9A" />
      </g>
    </svg>
  );
}

export default function CatPunchGame({
  storageKey = INTRO_STORAGE_KEY,
  bestScoreStorageKey = BEST_SCORE_STORAGE_KEY,
}: CatPunchGameProps) {
  const [orbs, setOrbs] = useState<TreatOrb[]>([]);
  const [effects, setEffects] = useState<FloatingEffect[]>([]);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [hp, setHp] = useState(MAX_HP);
  const [empCharges, setEmpCharges] = useState(1);
  const [stats, setStats] = useState<GameStats>(EMPTY_STATS);
  const [punching, setPunching] = useState(false);
  const [zoneFlash, setZoneFlash] = useState<"hit" | "miss" | null>(null);
  const [empWave, setEmpWave] = useState(false);
  const [shake, setShake] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isGameOver, setIsGameOver] = useState(false);
  const [showIntroModal, setShowIntroModal] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const nextIdRef = useRef(1);
  const spawnAccumRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const comboStreakForEmpRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const gameOverRecordedRef = useRef(false);
  const orbsRef = useRef<TreatOrb[]>([]);
  const hpRef = useRef(MAX_HP);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);

  useEffect(() => {
    orbsRef.current = orbs;
  }, [orbs]);

  useEffect(() => {
    hpRef.current = hp;
  }, [hp]);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    comboRef.current = combo;
  }, [combo]);

  const syncOrbs = useCallback((next: TreatOrb[]) => {
    orbsRef.current = next;
    setOrbs(next);
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const spawnEffect = useCallback(
    (x: number, label: string, tone: FloatingEffect["tone"]) => {
      const id = nextIdRef.current++;
      setEffects((prev) => [...prev.slice(-7), { id, x, label, tone }]);
      scheduleTimeout(() => {
        setEffects((prev) => prev.filter((item) => item.id !== id));
      }, 650);
    },
    [scheduleTimeout],
  );

  const triggerShake = useCallback(() => {
    setShake(true);
    scheduleTimeout(() => setShake(false), 260);
  }, [scheduleTimeout]);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(storageKey) !== "1") {
        setShowIntroModal(true);
      }
      const savedBest = Number(
        window.localStorage.getItem(bestScoreStorageKey) ?? "0",
      );
      if (Number.isFinite(savedBest) && savedBest > 0) {
        setBestScore(savedBest);
      }
    } catch {
      setShowIntroModal(true);
    }
  }, [storageKey, bestScoreStorageKey]);

  useEffect(() => {
    if (!isGameOver || gameOverRecordedRef.current) return;
    gameOverRecordedRef.current = true;

    try {
      const prevBest = Number(
        window.localStorage.getItem(bestScoreStorageKey) ?? "0",
      );
      const currentScore = scoreRef.current;
      if (currentScore > prevBest) {
        window.localStorage.setItem(bestScoreStorageKey, String(currentScore));
        setBestScore(currentScore);
        setIsNewBest(true);
      } else {
        setBestScore(prevBest);
        setIsNewBest(false);
      }
    } catch {
      setBestScore((prev) => Math.max(prev, scoreRef.current));
    }
  }, [isGameOver, bestScoreStorageKey]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const applyHpDelta = useCallback(
    (delta: number) => {
      const nextHp = Math.max(0, Math.min(MAX_HP, hpRef.current + delta));
      hpRef.current = nextHp;
      setHp(nextHp);
      if (nextHp <= 0) {
        setIsGameOver(true);
        syncOrbs([]);
      }
    },
    [syncOrbs],
  );

  const resetGame = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    nextIdRef.current = 1;
    spawnAccumRef.current = 0;
    lastFrameRef.current = null;
    comboStreakForEmpRef.current = 0;
    gameOverRecordedRef.current = false;
    orbsRef.current = [];
    hpRef.current = MAX_HP;
    scoreRef.current = 0;
    comboRef.current = 0;
    setOrbs([]);
    setEffects([]);
    setScore(0);
    setIsNewBest(false);
    setCombo(0);
    setMaxCombo(0);
    setHp(MAX_HP);
    setEmpCharges(1);
    setStats(EMPTY_STATS);
    setPunching(false);
    setZoneFlash(null);
    setEmpWave(false);
    setShake(false);
    setFeedback(null);
    setIsGameOver(false);
  }, []);

  const handleStartGame = useCallback(() => {
    try {
      if (dontShowAgain) {
        window.localStorage.setItem(storageKey, "1");
      }
    } catch {
      // ignore
    }
    lastFrameRef.current = null;
    setShowIntroModal(false);
  }, [dontShowAgain, storageKey]);

  const triggerPunch = useCallback(() => {
    if (showIntroModal || isGameOver || hpRef.current <= 0) return;

    setPunching(true);
    scheduleTimeout(() => setPunching(false), 140);
    setStats((s) => ({ ...s, totalSwings: s.totalSwings + 1 }));

    const currentOrbs = orbsRef.current;
    const targetIdx = currentOrbs.findIndex(
      (o) => o.x >= PUNCH_ZONE_MIN && o.x <= PUNCH_ZONE_MAX,
    );

    if (targetIdx === -1) {
      comboRef.current = 0;
      setCombo(0);
      comboStreakForEmpRef.current = 0;
      setZoneFlash("miss");
      scheduleTimeout(() => setZoneFlash(null), 180);
      setFeedback("허탕! 펀치존에 들어올 때 치세요");
      spawnEffect(84, "WHIFF", "great");
      return;
    }

    const hitOrb = currentOrbs[targetIdx];
    const nextOrbs = currentOrbs.filter((_, idx) => idx !== targetIdx);
    syncOrbs(nextOrbs);

    if (hitOrb.kind === "bomb") {
      comboRef.current = 0;
      setCombo(0);
      comboStreakForEmpRef.current = 0;
      setZoneFlash("miss");
      scheduleTimeout(() => setZoneFlash(null), 220);
      triggerShake();
      setStats((s) => ({ ...s, bombHits: s.bombHits + 1 }));
      setFeedback(`폭탄을 쳐버렸어요! HP -${BOMB_DAMAGE}`);
      spawnEffect(hitOrb.x, `BOOM -${BOMB_DAMAGE}`, "danger");
      applyHpDelta(-BOMB_DAMAGE);
      return;
    }

    const isPerfect = hitOrb.x >= PERFECT_MIN && hitOrb.x <= PERFECT_MAX;
    const basePoints =
      hitOrb.kind === "churu" ? 300 : hitOrb.kind === "can" ? 200 : 100;
    const mult = Math.max(1, comboRef.current + 1) * (isPerfect ? 1.5 : 1);
    const gain = Math.round(basePoints * mult);
    const heal = hitOrb.kind === "churu" ? 6 : isPerfect ? 2 : 0;

    if (heal > 0) {
      applyHpDelta(heal);
    }

    setStats((s) => ({
      ...s,
      fishHits: s.fishHits + (hitOrb.kind === "fish" ? 1 : 0),
      canHits: s.canHits + (hitOrb.kind === "can" ? 1 : 0),
      churuHits: s.churuHits + (hitOrb.kind === "churu" ? 1 : 0),
      perfectCount: s.perfectCount + (isPerfect ? 1 : 0),
      greatCount: s.greatCount + (isPerfect ? 0 : 1),
    }));

    const updatedCombo = comboRef.current + 1;
    comboRef.current = updatedCombo;
    setCombo(updatedCombo);
    setMaxCombo((m) => Math.max(m, updatedCombo));

    comboStreakForEmpRef.current += 1;
    if (hitOrb.kind === "churu" || comboStreakForEmpRef.current >= 5) {
      comboStreakForEmpRef.current = 0;
      setEmpCharges((e) => Math.min(3, e + 1));
      setFeedback(
        hitOrb.kind === "churu"
          ? "황금 츄르! EMP 충전 + HP 회복"
          : "5연속 펀치! EMP 충전!",
      );
    } else {
      setFeedback(
        isPerfect
          ? `PERFECT! +${gain}`
          : hitOrb.kind === "can"
            ? `통조림 컷! +${gain}`
            : `생선 컷! +${gain}`,
      );
    }

    setZoneFlash("hit");
    scheduleTimeout(() => setZoneFlash(null), 180);
    spawnEffect(
      hitOrb.x,
      isPerfect ? `PERFECT +${gain}` : `+${gain}`,
      hitOrb.kind === "churu" ? "bonus" : isPerfect ? "perfect" : "great",
    );
    scoreRef.current += gain;
    setScore(scoreRef.current);
  }, [
    showIntroModal,
    isGameOver,
    scheduleTimeout,
    spawnEffect,
    triggerShake,
    applyHpDelta,
    syncOrbs,
  ]);

  const triggerEmp = useCallback(() => {
    if (showIntroModal || isGameOver || hpRef.current <= 0 || empCharges <= 0)
      return;
    setEmpCharges((e) => e - 1);
    setStats((s) => ({ ...s, empUsed: s.empUsed + 1 }));
    setEmpWave(true);
    scheduleTimeout(() => setEmpWave(false), 420);

    const remainingCount = orbsRef.current.length;
    const bonus = remainingCount * 80;
    scoreRef.current += bonus;
    setScore(scoreRef.current);
    syncOrbs([]);
    spawnEffect(50, `EMP +${bonus}`, "bonus");
    setFeedback("냥냥 EMP 파동으로 화면 정리!");
  }, [
    showIntroModal,
    isGameOver,
    empCharges,
    scheduleTimeout,
    spawnEffect,
    syncOrbs,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter" || e.code === "ArrowRight") {
        if (showIntroModal || isGameOver) return;
        e.preventDefault();
        triggerPunch();
      } else if (e.key === "e" || e.key === "E") {
        triggerEmp();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showIntroModal, isGameOver, triggerPunch, triggerEmp]);

  useEffect(() => {
    if (showIntroModal || isGameOver || hpRef.current <= 0) return;

    let rafId = 0;
    const step = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      spawnAccumRef.current += dt;
      const spawnInterval = Math.max(0.55, 1.12 - scoreRef.current / 6000);

      let spawned: TreatOrb | null = null;
      if (spawnAccumRef.current >= spawnInterval) {
        spawnAccumRef.current = 0;
        const roll = Math.random();
        let kind: TreatKind = "fish";
        let speed = 45;
        if (roll < 0.16) {
          kind = "bomb";
          speed = 38;
        } else if (roll < 0.28) {
          kind = "churu";
          speed = 54;
        } else if (roll < 0.52) {
          kind = "can";
          speed = 35;
        }
        spawned = {
          id: nextIdRef.current++,
          kind,
          x: 4,
          speed,
        };
      }

      const missedList: Array<{
        kind: Exclude<TreatKind, "bomb">;
        damage: number;
      }> = [];
      const moved: TreatOrb[] = [];

      for (const orb of orbsRef.current) {
        const nx = orb.x + orb.speed * dt;
        if (nx >= 100) {
          if (orb.kind !== "bomb") {
            missedList.push({ kind: orb.kind, damage: MISS_DAMAGE[orb.kind] });
          }
        } else {
          moved.push({ ...orb, x: nx });
        }
      }
      if (spawned) moved.push(spawned);
      syncOrbs(moved);

      if (missedList.length > 0) {
        const missedDamage = missedList.reduce(
          (sum, item) => sum + item.damage,
          0,
        );
        const lastKind = missedList[missedList.length - 1].kind;
        const kindLabel =
          lastKind === "can"
            ? "캔"
            : lastKind === "churu"
              ? "황금 츄르"
              : "생선";

        comboRef.current = 0;
        setCombo(0);
        comboStreakForEmpRef.current = 0;
        triggerShake();
        setStats((s) => ({ ...s, missCount: s.missCount + missedList.length }));
        setFeedback(`${kindLabel}을 놓쳤어요! MISS! HP -${missedDamage}`);
        spawnEffect(92, `MISS! -${missedDamage}`, "danger");
        applyHpDelta(-missedDamage);
      }

      if (hpRef.current > 0) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    showIntroModal,
    isGameOver,
    triggerShake,
    spawnEffect,
    applyHpDelta,
    syncOrbs,
  ]);

  const grade = useMemo(() => getGrade(score), [score]);
  const hpPercent = Math.max(0, Math.min(100, (hp / MAX_HP) * 100));

  const totalHits = stats.fishHits + stats.canHits + stats.churuHits;
  const accuracy =
    stats.totalSwings > 0
      ? Math.round((totalHits / stats.totalSwings) * 100)
      : 0;

  const hasOrbInZone = useMemo(
    () => orbs.some((o) => o.x >= PUNCH_ZONE_MIN && o.x <= PUNCH_ZONE_MAX),
    [orbs],
  );

  const orbStyle = (kind: TreatKind) => {
    if (kind === "bomb") {
      return "h-11 w-11 border-2 border-rose-300 bg-rose-600 text-white shadow-[0_0_16px_rgba(244,63,94,0.75)]";
    }
    if (kind === "churu") {
      return "h-11 w-11 border-2 border-white bg-amber-300 text-slate-950 shadow-[0_0_18px_rgba(253,224,71,0.85)]";
    }
    if (kind === "can") {
      return "h-12 w-12 border-2 border-amber-200 bg-[#FF3D9A] text-white shadow-[0_0_16px_rgba(255,61,154,0.65)]";
    }
    return "h-10 w-10 border-2 border-white bg-cyan-300 text-slate-950 shadow-[0_0_14px_rgba(103,232,249,0.7)]";
  };

  const orbLabel = (kind: TreatKind) => {
    if (kind === "bomb") return "💣";
    if (kind === "churu") return "츄";
    if (kind === "can") return "캔";
    return "🐟";
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-black px-3 py-2.5 text-white sm:px-5">
      <header className="mx-auto flex h-[76px] w-full max-w-2xl shrink-0 items-center justify-between gap-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2.5 py-0.5 font-semibold text-[#C4B2FF]">
            냥냥펀치
          </span>
          <span
            className={`rounded-md border px-2 py-0.5 text-xs font-black ${grade.color}`}
          >
            {grade.rank}
          </span>
          <div
            className="flex items-center gap-1.5"
            aria-label={`남은 체력 ${hp} / ${MAX_HP}`}
          >
            <div className="h-3 w-20 overflow-hidden rounded-full bg-slate-800 ring-1 ring-slate-700 sm:w-24">
              <div
                className={[
                  "h-full transition-all duration-200",
                  hpPercent <= 30
                    ? "bg-rose-500"
                    : hpPercent <= 60
                      ? "bg-amber-400"
                      : "bg-[#FF3D9A]",
                ].join(" ")}
                style={{ width: `${hpPercent}%` }}
              />
            </div>
            <span className="w-8 font-mono text-[11px] text-slate-300">
              {hp}
            </span>
          </div>
          <span className="hidden text-xs text-slate-300 sm:inline">
            <strong className="text-cyan-300">x{Math.max(1, combo)}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={empCharges <= 0 || isGameOver}
            onClick={triggerEmp}
            className={[
              "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
              empCharges > 0
                ? "bg-[#FF3D9A] text-white hover:bg-[#e62d88]"
                : "bg-slate-900 text-slate-500 ring-1 ring-slate-800",
            ].join(" ")}
          >
            EMP {empCharges}
          </button>
          <button
            type="button"
            onClick={() => setShowIntroModal(true)}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
          >
            룰
          </button>
          <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs text-amber-300">
            {score}
          </span>
        </div>
      </header>

      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-4">
        <div
          role="button"
          tabIndex={0}
          onClick={triggerPunch}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              triggerPunch();
            }
          }}
          className={[
            "relative flex h-48 w-full max-w-2xl cursor-pointer items-center overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 px-4 select-none transition-transform",
            shake ? "translate-x-[-6px] border-rose-500/80" : "",
          ].join(" ")}
          aria-label="레인 터치로 냥냥펀치"
        >
          {empWave && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30 animate-pulse bg-gradient-to-r from-cyan-400/20 via-[#FF3D9A]/35 to-amber-300/25"
            />
          )}

          <div
            aria-hidden="true"
            className={[
              "pointer-events-none absolute top-0 bottom-0 flex items-start justify-center rounded-r-xl border-x pt-2 text-[11px] font-bold transition-colors",
              zoneFlash === "hit"
                ? "border-emerald-300 bg-emerald-400/25 text-emerald-200"
                : zoneFlash === "miss"
                  ? "border-rose-400 bg-rose-500/25 text-rose-200"
                  : hasOrbInZone
                    ? "border-amber-300 bg-amber-300/20 text-amber-200"
                    : "border-[#6D3DF5]/60 bg-[#6D3DF5]/10 text-[#C4B2FF]",
            ].join(" ")}
            style={{
              left: `${PUNCH_ZONE_MIN}%`,
              width: `${PUNCH_ZONE_MAX - PUNCH_ZONE_MIN}%`,
            }}
          >
            펀치존
          </div>

          <div className="pointer-events-none absolute right-2 z-20">
            <CatMascot punching={punching} hp={hp} />
          </div>

          {orbs.map((orb) => {
            const inZone = orb.x >= PUNCH_ZONE_MIN && orb.x <= PUNCH_ZONE_MAX;
            return (
              <div
                key={orb.id}
                className={[
                  "pointer-events-none absolute z-10 flex -translate-x-1/2 items-center justify-center rounded-full text-xs font-extrabold transition-transform",
                  orbStyle(orb.kind),
                  inZone ? "scale-110 ring-2 ring-amber-300" : "",
                ].join(" ")}
                style={{ left: `${orb.x}%` }}
              >
                {orbLabel(orb.kind)}
              </div>
            );
          })}

          {effects.map((fx) => (
            <div
              key={fx.id}
              className={[
                "pointer-events-none absolute top-9 z-30 -translate-x-1/2 rounded-full px-2 py-0.5 text-[11px] font-black tracking-tight",
                fx.tone === "bonus"
                  ? "bg-amber-300 text-slate-950"
                  : fx.tone === "perfect"
                    ? "bg-cyan-300 text-slate-950"
                    : fx.tone === "danger"
                      ? "bg-rose-600 text-white"
                      : "bg-[#6D3DF5] text-white",
              ].join(" ")}
              style={{ left: `${fx.x}%` }}
            >
              {fx.label}
            </div>
          ))}

          {feedback && !isGameOver && (
            <div className="pointer-events-none absolute top-3 left-4 z-30 rounded-full bg-slate-900/90 px-3 py-0.5 text-xs text-amber-200 ring-1 ring-slate-700">
              {feedback}
            </div>
          )}
        </div>

        <div className="flex w-full max-w-2xl items-center gap-3">
          <button
            type="button"
            disabled={isGameOver || showIntroModal}
            onClick={triggerPunch}
            className="flex-1 rounded-2xl bg-[#6D3DF5] py-4 text-base font-bold text-white shadow-lg transition hover:bg-[#5b2ee0] active:scale-[0.99] disabled:opacity-40"
          >
            냥냥펀치 (레인 탭 / Space)
          </button>
          <button
            type="button"
            onClick={resetGame}
            className="rounded-2xl border border-slate-700 bg-slate-900 px-5 py-4 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            재시작
          </button>
        </div>
      </div>

      {showIntroModal && !isGameOver && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <span className="inline-block rounded-full bg-[#6D3DF5]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#C4B2FF]">
              게임 방법
            </span>
            <h2 className="mt-2 text-xl font-bold">냥냥펀치</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              펀치존에 들어오는 간식을 쳐내고 <strong>💣 폭탄</strong>은
              피하세요.
            </p>
            <ul className="mt-3 space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs text-slate-200">
              <li>• 간식 통과(MISS!): 생선 -12 / 캔 -18 / 츄 -10</li>
              <li>• 💣 폭탄 펀치: HP -25 (헛스윙은 HP 차감 없음)</li>
              <li>• PERFECT 적중 시 HP +2, 황금 츄르 시 HP +6 회복</li>
              <li>• HP 100이 모두 깎이면 게임 오버됩니다.</li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
                className="h-4 w-4 accent-[#6D3DF5]"
              />
              <span>다시 보지 않기</span>
            </label>
            <button
              type="button"
              onClick={handleStartGame}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-2.5 text-sm font-semibold hover:bg-[#5b2ee0]"
            >
              게임 시작
            </button>
          </div>
        </div>
      )}

      {isGameOver && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`rounded-md border px-2.5 py-0.5 text-xs font-black ${grade.color}`}
              >
                {grade.rank}등급 · {grade.label}
              </span>
              {isNewBest && (
                <span className="rounded-md bg-amber-300 px-2 py-0.5 text-[10px] font-black text-slate-950">
                  NEW BEST
                </span>
              )}
            </div>

            <h2 className="mt-2.5 text-xl font-bold">게임 오버</h2>
            <p className="mt-1 text-xs text-slate-400">
              HP가 모두 소진되어 기록이 집계되었습니다.
            </p>

            <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900/75 p-3 text-center">
              <div>
                <div className="text-[11px] text-slate-400">최종 점수</div>
                <div className="mt-0.5 font-mono text-base font-extrabold text-amber-300">
                  {score}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">최대 콤보</div>
                <div className="mt-0.5 font-mono text-base font-extrabold text-cyan-300">
                  x{Math.max(1, maxCombo)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">최고 기록</div>
                <div className="mt-0.5 font-mono text-base font-extrabold text-[#C4B2FF]">
                  {Math.max(bestScore, score)}
                </div>
              </div>
            </div>

            <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>격파 노트 (🐟 / 캔 / 츄)</span>
                <span className="font-mono text-white">
                  {stats.fishHits} / {stats.canHits} / {stats.churuHits}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>판정 (PERFECT / GREAT)</span>
                <span className="font-mono text-cyan-300">
                  {stats.perfectCount} / {stats.greatCount}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>
                  명중률 ({totalHits}/{stats.totalSwings})
                </span>
                <span className="font-mono text-amber-200">{accuracy}%</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>놓침 / 폭탄 피격</span>
                <span className="font-mono text-[#FF7AB8]">
                  {stats.missCount} / {stats.bombHits}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>EMP 사용</span>
                <span className="font-mono text-white">{stats.empUsed}회</span>
              </div>
            </div>

            <button
              type="button"
              onClick={resetGame}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-2.5 text-sm font-semibold text-white hover:bg-[#5b2ee0]"
            >
              다시 도전
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
