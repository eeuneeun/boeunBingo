"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type Lane = 1 | 2 | 3;
type TargetKind = "gold_fish" | "coin" | "cucumber" | "boot";

interface TargetEntity {
  id: number;
  kind: TargetKind;
  lane: Lane;
  x: number;
  hp: number;
  maxHp: number;
  speed: number;
  points: number;
  tensionCost: number;
}

interface BeamPulse {
  id: number;
  lane: Lane;
  x: number;
  age: number;
}

const W = 360;
const H = 290;
const LANES: Lane[] = [1, 2, 3];
const LANE_Y: Record<Lane, number> = { 1: 78, 2: 150, 3: 222 };
const ROUND_SEC = 50;
const STORAGE_KEY = "cat_laser_reel_best_v1";
const GUIDE_HIDE_KEY = "cat_laser_reel_hide_guide_v1";

function createDeterministicInitialTargets(): TargetEntity[] {
  return [
    {
      id: 1,
      kind: "gold_fish",
      lane: 2,
      x: 310,
      hp: 2,
      maxHp: 2,
      speed: 44,
      points: 220,
      tensionCost: 22,
    },
    {
      id: 2,
      kind: "cucumber",
      lane: 1,
      x: 340,
      hp: 1,
      maxHp: 1,
      speed: 54,
      points: -60,
      tensionCost: 14,
    },
    {
      id: 3,
      kind: "coin",
      lane: 3,
      x: 355,
      hp: 1,
      maxHp: 1,
      speed: 48,
      points: 150,
      tensionCost: 16,
    },
  ];
}

function TargetGlyph({ entity }: { entity: TargetEntity }) {
  const y = LANE_Y[entity.lane];
  const isTrash = entity.kind === "cucumber" || entity.kind === "boot";

  return (
    <g transform={`translate(${entity.x}, ${y})`}>
      <circle
        r="20"
        fill={isTrash ? "#14532D" : "#1E1B4B"}
        fillOpacity="0.45"
        stroke={isTrash ? "#4ADE80" : "#FDE047"}
        strokeWidth="1.6"
        strokeDasharray={isTrash ? "4 3" : undefined}
      />
      <text
        x="0"
        y="7"
        textAnchor="middle"
        fontSize="22"
        className="select-none"
      >
        {entity.kind === "gold_fish"
          ? "🐠"
          : entity.kind === "coin"
            ? "🪙"
            : entity.kind === "cucumber"
              ? "🥒"
              : "🥾"}
      </text>
      {entity.maxHp > 1 && (
        <rect
          x="-16"
          y="-28"
          width={32 * (entity.hp / entity.maxHp)}
          height="4"
          rx="2"
          fill="#38BDF8"
        />
      )}
    </g>
  );
}

export default function CatLaserReelDefense() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [activeLane, setActiveLane] = useState<Lane>(2);
  const [reservedLanes, setReservedLanes] = useState<Lane[]>([]);
  const [targets, setTargets] = useState<TargetEntity[]>(() =>
    createDeterministicInitialTargets(),
  );
  const [pulses, setPulses] = useState<BeamPulse[]>([]);
  const [tension, setTension] = useState(10);
  const [shieldHp, setShieldHp] = useState(3);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [firingVisual, setFiringVisual] = useState(false);

  const phaseRef = useRef<Phase>("title");
  const activeLaneRef = useRef<Lane>(2);
  const reservedRef = useRef<Lane[]>([]);
  const targetsRef = useRef<TargetEntity[]>(
    createDeterministicInitialTargets(),
  );
  const pulsesRef = useRef<BeamPulse[]>([]);
  const holdingFireRef = useRef(false);
  const fireCooldownRef = useRef(0);
  const spawnAccRef = useRef(0);
  const dwellRef = useRef(0);
  const tensionRef = useRef(10);
  const brokenUntilRef = useRef(0);
  const shieldRef = useRef(3);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const nextIdRef = useRef(100);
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

      // 로컬에서 자동 닫힘 때문에 시작이 막히는 걸 피하려면
      // 저장된 값이 "1"이더라도 체크박스 상태만 반영하고 팝업은 유지할 수 있습니다.
      const hidden = window.localStorage.getItem(GUIDE_HIDE_KEY) === "1";
      if (active && hidden) {
        setDontShowGuide(true);
        setShowGuideModal(true);
      }
    } catch {
      // ignore
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const setBeamHolding = useCallback((holding: boolean) => {
    if (
      holding &&
      (phaseRef.current !== "play" ||
        performance.now() < brokenUntilRef.current)
    ) {
      holdingFireRef.current = false;
      setFiringVisual(false);
      return;
    }
    holdingFireRef.current = holding;
    setFiringVisual(holding);
  }, []);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.08,
      type: OscillatorType = "triangle",
      gainPeak = 0.1,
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
    }, 900);
  }, []);

  const finishGame = useCallback(() => {
    holdingFireRef.current = false;
    setFiringVisual(false);
    phaseRef.current = "over";
    setPhase("over");
    setBest((cur) => {
      const next = Math.max(cur, scoreRef.current);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
    playTone(180, 0.2, "sawtooth", 0.11);
  }, [playTone]);

  const toggleReserveLane = useCallback(
    (lane: Lane) => {
      if (phaseRef.current !== "play") return;
      const exists = reservedRef.current.includes(lane);
      const next = exists
        ? reservedRef.current.filter((l) => l !== lane)
        : [...reservedRef.current, lane];
      reservedRef.current = next;
      setReservedLanes(next);
      activeLaneRef.current = lane;
      setActiveLane(lane);
      dwellRef.current = 0.55;
      playTone(exists ? 390 : 620, 0.05, "sine", 0.07);
    },
    [playTone],
  );

  const stepLane = useCallback(
    (delta: -1 | 1) => {
      if (phaseRef.current !== "play") return;
      const currentIdx = LANES.indexOf(activeLaneRef.current);
      const nextIdx = Math.min(
        LANES.length - 1,
        Math.max(0, currentIdx + delta),
      );
      const nextLane = LANES[nextIdx];
      if (nextLane === activeLaneRef.current) return;
      activeLaneRef.current = nextLane;
      setActiveLane(nextLane);
      if (!reservedRef.current.includes(nextLane)) {
        reservedRef.current = [...reservedRef.current, nextLane];
        setReservedLanes(reservedRef.current);
      }
      dwellRef.current = 0.55;
      playTone(580 + nextIdx * 65, 0.045, "sine", 0.065);
    },
    [playTone],
  );

  const ejectTrashInLane = useCallback(() => {
    if (phaseRef.current !== "play") return;
    const lane = activeLaneRef.current;
    const idx = targetsRef.current.findIndex(
      (t) => t.lane === lane && (t.kind === "cucumber" || t.kind === "boot"),
    );
    if (idx === -1) {
      showToast("현재 레인에 버릴 쓰레기가 없어요!");
      return;
    }
    targetsRef.current = targetsRef.current.filter((_, i) => i !== idx);
    setTargets(targetsRef.current);
    tensionRef.current = Math.max(0, tensionRef.current - 26);
    setTension(Math.round(tensionRef.current));
    scoreRef.current += 25;
    setScore(scoreRef.current);
    showToast("쓰레기 투척! +25점 & 텐션 완화");
    playTone(520, 0.08, "triangle", 0.1);
  }, [playTone, showToast]);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore
    }

    const initial = createDeterministicInitialTargets();
    targetsRef.current = initial;
    pulsesRef.current = [];
    reservedRef.current = [];
    activeLaneRef.current = 2;
    holdingFireRef.current = false;
    fireCooldownRef.current = 0;
    spawnAccRef.current = 0;
    dwellRef.current = 0;
    tensionRef.current = 10;
    brokenUntilRef.current = 0;
    shieldRef.current = 3;
    scoreRef.current = 0;
    comboRef.current = 0;

    phaseRef.current = "play";
    setPhase("play");
    setShowGuideModal(false);
    setFiringVisual(false);
    setTargets(initial);
    setPulses([]);
    setReservedLanes([]);
    setActiveLane(2);
    setTension(10);
    setShieldHp(3);
    setScore(0);
    setCombo(0);
    setTimeLeft(ROUND_SEC);
    setToast(null);
    playTone(680, 0.09, "triangle", 0.12);
  }, [dontShowGuide, playTone]);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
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
      if (e.repeat || isTypingTarget(e.target)) return;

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
        setSoundOn((prev) => !prev);
        return;
      }
      if (e.key === "h" || e.key === "H" || e.key === "?") {
        e.preventDefault();
        setBeamHolding(false);
        setShowGuideModal(true);
        return;
      }
      if (phaseRef.current !== "play") return;

      if (e.key === "1") {
        e.preventDefault();
        toggleReserveLane(1);
      } else if (e.key === "2") {
        e.preventDefault();
        toggleReserveLane(2);
      } else if (e.key === "3") {
        e.preventDefault();
        toggleReserveLane(3);
      } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        stepLane(-1);
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        stepLane(1);
      } else if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        setBeamHolding(true);
      } else if (e.key === "x" || e.key === "X" || e.key === "Backspace") {
        e.preventDefault();
        ejectTrashInLane();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === "Enter") setBeamHolding(false);
    };
    const onBlur = () => setBeamHolding(false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [
    showGuideModal,
    startGame,
    toggleReserveLane,
    stepLane,
    ejectTrashInLane,
    setBeamHolding,
  ]);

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
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      spawnAccRef.current += dt;
      if (spawnAccRef.current >= 1.35) {
        spawnAccRef.current = 0;
        if (targetsRef.current.length < 7) {
          const r = Math.random();
          const kind: TargetKind =
            r < 0.34
              ? "gold_fish"
              : r < 0.62
                ? "coin"
                : r < 0.82
                  ? "cucumber"
                  : "boot";
          const lane = LANES[Math.floor(Math.random() * LANES.length)];
          const spec =
            kind === "gold_fish"
              ? { hp: 2, speed: 48, points: 220, tensionCost: 22 }
              : kind === "coin"
                ? { hp: 1, speed: 56, points: 150, tensionCost: 16 }
                : kind === "cucumber"
                  ? { hp: 1, speed: 60, points: -60, tensionCost: 14 }
                  : { hp: 1, speed: 40, points: -50, tensionCost: 18 };
          targetsRef.current = [
            ...targetsRef.current,
            {
              id: nextIdRef.current++,
              kind,
              lane,
              x: W - 18,
              hp: spec.hp,
              maxHp: spec.hp,
              speed: spec.speed,
              points: spec.points,
              tensionCost: spec.tensionCost,
            },
          ];
        }
      }

      if (dwellRef.current > 0)
        dwellRef.current = Math.max(0, dwellRef.current - dt);

      const isBroken = now < brokenUntilRef.current;
      if (isBroken) {
        if (holdingFireRef.current) {
          holdingFireRef.current = false;
          setFiringVisual(false);
        }
        tensionRef.current = Math.max(0, tensionRef.current - 50 * dt);
      } else if (!holdingFireRef.current) {
        tensionRef.current = Math.max(0, tensionRef.current - 26 * dt);
      }

      fireCooldownRef.current = Math.max(0, fireCooldownRef.current - dt);
      if (holdingFireRef.current && !isBroken && fireCooldownRef.current <= 0) {
        fireCooldownRef.current = 0.24;
        const lane = activeLaneRef.current;
        const candidate = targetsRef.current.find((t) => t.lane === lane);
        if (candidate) {
          tensionRef.current = Math.min(
            100,
            tensionRef.current + candidate.tensionCost,
          );
          pulsesRef.current = [
            ...pulsesRef.current,
            { id: nextIdRef.current++, lane, x: candidate.x, age: 0 },
          ];
          playTone(760, 0.06, "triangle", 0.09);

          if (tensionRef.current >= 100) {
            brokenUntilRef.current = now + 1200;
            holdingFireRef.current = false;
            setFiringVisual(false);
            comboRef.current = 0;
            setCombo(0);
            scoreRef.current = Math.max(0, scoreRef.current - 60);
            setScore(scoreRef.current);
            showToast("텐션 100% 파단! -60점");
            playTone(150, 0.2, "sawtooth", 0.12);
          } else {
            const nextHp = candidate.hp - 1;
            if (nextHp <= 0) {
              targetsRef.current = targetsRef.current.filter(
                (t) => t.id !== candidate.id,
              );
              const isTrash =
                candidate.kind === "cucumber" || candidate.kind === "boot";
              if (isTrash) {
                comboRef.current = 0;
                setCombo(0);
                scoreRef.current = Math.max(
                  0,
                  scoreRef.current + candidate.points,
                );
                showToast(`쓰레기 명중! ${candidate.points}점 (X로 버리세요)`);
              } else {
                comboRef.current += 1;
                setCombo(comboRef.current);
                const bonus = Math.min(120, (comboRef.current - 1) * 25);
                scoreRef.current += candidate.points + bonus;
                showToast(`포획! +${candidate.points + bonus}`);
              }
              setScore(scoreRef.current);
              reservedRef.current = reservedRef.current.filter(
                (l) => l !== lane,
              );
              setReservedLanes(reservedRef.current);
            } else {
              targetsRef.current = targetsRef.current.map((t) =>
                t.id === candidate.id ? { ...t, hp: nextHp } : t,
              );
            }
          }
        }
      }

      const survived: TargetEntity[] = [];
      let lostShield = 0;
      for (const t of targetsRef.current) {
        const nx = t.x - t.speed * dt;
        if (nx <= 66) {
          if (t.kind !== "cucumber" && t.kind !== "boot") lostShield += 1;
        } else {
          survived.push({ ...t, x: nx });
        }
      }
      targetsRef.current = survived;

      if (lostShield > 0) {
        shieldRef.current = Math.max(0, shieldRef.current - lostShield);
        setShieldHp(shieldRef.current);
        comboRef.current = 0;
        setCombo(0);
        showToast("츄르 창고 방어 실패!");
        playTone(190, 0.14, "sawtooth", 0.1);
        if (shieldRef.current <= 0) {
          finishGame();
          return;
        }
      }

      pulsesRef.current = pulsesRef.current
        .map((p) => ({ ...p, age: p.age + dt }))
        .filter((p) => p.age < 0.22);
      setTargets(targetsRef.current);
      setPulses(pulsesRef.current);
      setTension(Math.round(tensionRef.current));

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, finishGame, playTone, showToast]);

  const tensionBarTone =
    tension >= 78
      ? "bg-rose-500"
      : tension >= 48
        ? "bg-amber-400"
        : "bg-emerald-500";

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2 overflow-y-auto bg-slate-950 px-3 py-2 text-white select-none">
      <div className="flex w-full max-w-[420px] items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-bold">
        <span>⏱ {timeLeft}s</span>
        <span className="text-sm font-black text-amber-300">{score}점</span>
        <span className="text-rose-300">🛡️ {shieldHp}</span>
        <span>
          {combo >= 2 ? `🔥${combo}` : `최고 ${Math.max(best, score)}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setBeamHolding(false);
              setShowGuideModal(true);
            }}
            className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
          >
            규칙 (H)
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="rounded-lg bg-[#6D3DF5]/30 px-2 py-1 text-[11px] text-[#C4B2FF]"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      <div className="flex w-full max-w-[420px] items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-bold">
        <span className="shrink-0 text-slate-300">텐션 {tension}%</span>
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full transition-[width] duration-75 ${tensionBarTone}`}
            style={{ width: `${tension}%` }}
          />
        </div>
      </div>

      <div className="relative w-full max-w-[420px] overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-r from-[#120826] via-slate-950 to-sky-950 shadow-xl">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
          {LANES.map((lane) => {
            const y = LANE_Y[lane];
            const isActive = activeLane === lane;
            const isReserved = reservedLanes.includes(lane);
            return (
              <g key={lane}>
                <line
                  x1="66"
                  y1={y}
                  x2={W}
                  y2={y}
                  stroke={
                    isActive ? "#7DF9FF" : isReserved ? "#FDE047" : "#334155"
                  }
                  strokeWidth={isActive ? "2.4" : "1.2"}
                  strokeDasharray={isActive ? undefined : "6 6"}
                  opacity={isActive ? 0.9 : 0.55}
                />
                <text
                  x="22"
                  y={y + 5}
                  fill={isReserved ? "#FDE047" : "#94A3B8"}
                  fontSize="13"
                  fontWeight="bold"
                >
                  {lane}F
                </text>
              </g>
            );
          })}

          <rect
            x="44"
            y="36"
            width="22"
            height="218"
            rx="8"
            fill="#6D3DF5"
            fillOpacity="0.35"
            stroke="#C4B2FF"
            strokeWidth="1.6"
          />

          {phase === "play" && firingVisual && (
            <line
              x1="66"
              y1={LANE_Y[activeLane]}
              x2={W}
              y2={LANE_Y[activeLane]}
              stroke="#7DF9FF"
              strokeWidth="4"
              opacity="0.7"
            />
          )}

          {targets.map((t) => (
            <TargetGlyph key={t.id} entity={t} />
          ))}

          {pulses.map((p) => (
            <circle
              key={p.id}
              cx={p.x}
              cy={LANE_Y[p.lane]}
              r={12 + p.age * 70}
              fill="none"
              stroke="#FFE37A"
              strokeWidth="2.5"
              opacity={Math.max(0, 1 - p.age * 4)}
            />
          ))}
        </svg>

        {toast && phase === "play" && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full border border-amber-300/40 bg-slate-950/90 px-3.5 py-1 text-xs font-bold text-amber-200">
            {toast}
          </div>
        )}

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-950/75 p-5 text-center">
            <div className="text-lg font-black">냥 레이저 릴 디펜스</div>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 게임 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/85 p-5 text-center">
            <div className="text-xl font-black">운행 종료!</div>
            <p className="text-xs text-slate-300">
              최종 {score}점 · 최고 {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 도전 (R)
            </button>
          </div>
        )}
      </div>

      <div className="grid w-full max-w-[420px] grid-cols-5 gap-1.5">
        {LANES.map((lane) => {
          const active = activeLane === lane;
          return (
            <button
              key={lane}
              type="button"
              disabled={phase !== "play"}
              onClick={() => toggleReserveLane(lane)}
              className={`rounded-xl border py-2.5 text-xs font-black transition ${
                active
                  ? "border-amber-300 bg-amber-300 text-slate-950"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              {lane}F ({lane})
            </button>
          );
        })}

        <button
          type="button"
          disabled={phase !== "play"}
          onPointerDown={() => setBeamHolding(true)}
          onPointerUp={() => setBeamHolding(false)}
          onPointerLeave={() => setBeamHolding(false)}
          onPointerCancel={() => setBeamHolding(false)}
          className={`rounded-xl py-2.5 text-xs font-black text-white transition ${
            firingVisual
              ? "bg-[#8B5CF6] ring-2 ring-[#7DF9FF]"
              : "bg-[#6D3DF5] hover:bg-[#5b2ee0]"
          }`}
        >
          릴 빔 (Space)
        </button>

        <button
          type="button"
          disabled={phase !== "play"}
          onClick={ejectTrashInLane}
          className="rounded-xl bg-[#FF3D9A] py-2.5 text-xs font-black text-white hover:bg-[#e52e86]"
        >
          투척 (X)
        </button>
      </div>

      <div className="w-full max-w-[420px] text-center text-[11px] text-slate-400">
        PC 키보드: <strong className="text-slate-200">1·2·3</strong> /{" "}
        <strong className="text-slate-200">↑↓(W·S)</strong> 레인 ·{" "}
        <strong className="text-slate-200">Space</strong> 홀드 빔 ·{" "}
        <strong className="text-slate-200">X</strong> 투척 ·{" "}
        <strong className="text-slate-200">M</strong> 소리 ·{" "}
        <strong className="text-slate-200">R</strong> 재시작
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <span className="inline-block rounded-full bg-[#6D3DF5]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#C4B2FF]">
              신작 규칙
            </span>
            <h2 className="mt-2 text-xl font-black">냥 레이저 릴 디펜스</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              레인 예약 정차, 레이저 릴링, 쓰레기 투척을 조합해 츄르 창고를
              지키세요.
            </p>
            <ul className="mt-3 space-y-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs text-slate-200">
              <li>
                • <strong>1~3F 예약 정차 (1·2·3 / ↑·↓):</strong> 빔 레인을
                고정해 포획 타이밍을 확보합니다.
              </li>
              <li>
                • <strong>릴 빔 (Space / 홀드):</strong> 황금붕어·코인을
                격파·회수하되 텐션 100% 시 줄 파단(-60점).
              </li>
              <li>
                • <strong>투척 (X):</strong> 오이·장화는 쏘지 말고 버려 +25점
                &amp; 텐션을 낮추세요.
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={dontShowGuide}
                onChange={(e) => setDontShowGuide(e.target.checked)}
                className="h-4 w-4 accent-[#6D3DF5]"
              />
              <span>다음부터 시작 시 자동으로 닫기</span>
            </label>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 게임 시작 (Enter / Space)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
