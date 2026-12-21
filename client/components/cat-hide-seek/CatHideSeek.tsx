"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type TargetKind = "fish" | "yarn" | "bell" | "crown";

type SceneEntity = {
  id: number;
  emoji: string;
  isTarget: boolean;
  isDecoy: boolean;
  found: boolean;
  x: number; // %
  y: number; // %
  vx: number;
  vy: number;
  tilt: number;
  scale: number;
  wobblePhase: number;
};

type RingFx = {
  id: number;
  x: number;
  y: number;
  label: string;
  tone: "good" | "bad" | "fever";
};

type TargetMeta = {
  kind: TargetKind;
  label: string;
  emoji: string;
  sceneName: string;
  decoPool: string[];
};

const ROUND_SECONDS = 45;
const FEVER_SECONDS = 6;
const STORAGE_KEY = "cat_hide_seek_best";
const ENTITY_COUNT = 28;

const TARGETS: TargetMeta[] = [
  {
    kind: "fish",
    label: "생선 스낵",
    emoji: "🐟",
    sceneName: "심야 부엌",
    decoPool: ["🐱", "😺", "😸", "🐾", "🍣", "🍤", "🥛", "🧶"],
  },
  {
    kind: "yarn",
    label: "황금 털실",
    emoji: "🧶",
    sceneName: "거실 소파 밑",
    decoPool: ["🐱", "😹", "😺", "🐾", "🎀", "🧸", "🐟", "🔔"],
  },
  {
    kind: "bell",
    label: "방울 목걸이",
    emoji: "🔔",
    sceneName: "지붕 다락방",
    decoPool: ["🐱", "😽", "😸", "🐾", "✨", "🪙", "🧶", "🐟"],
  },
  {
    kind: "crown",
    label: "왕관 냥이",
    emoji: "👑",
    sceneName: "달빛 옥상",
    decoPool: ["🐱", "🙀", "😺", "🐾", "💎", "⭐", "🎀", "🐟"],
  },
];

function buildDeterministicScene(): {
  target: TargetMeta;
  entities: SceneEntity[];
} {
  const target = TARGETS[0];
  const targetSlots = new Set([4, 13, 21]);
  const decoySlots = new Set([9, 18]);

  const entities: SceneEntity[] = Array.from(
    { length: ENTITY_COUNT },
    (_, idx) => {
      const col = idx % 7;
      const row = Math.floor(idx / 7);
      const isTarget = targetSlots.has(idx);
      const isDecoy = !isTarget && decoySlots.has(idx);

      return {
        id: idx,
        emoji: isTarget
          ? target.emoji
          : isDecoy
            ? "🥒"
            : target.decoPool[idx % target.decoPool.length],
        isTarget,
        isDecoy,
        found: false,
        x: 11 + col * 13,
        y: 16 + row * 22,
        vx: 0,
        vy: 0,
        tilt: 0,
        scale: 1,
        wobblePhase: idx * 0.7,
      };
    },
  );

  return { target, entities };
}

function buildRandomScene(roundNum: number): {
  target: TargetMeta;
  entities: SceneEntity[];
} {
  const target = TARGETS[Math.floor(Math.random() * TARGETS.length)];
  const targetCount = Math.min(7, 3 + Math.floor((roundNum + 1) / 2));
  const decoyCount = Math.min(5, 2 + Math.floor(roundNum / 2));
  const driftSpeed = Math.min(0.11, 0.02 + roundNum * 0.015);

  const slots = Array.from({ length: ENTITY_COUNT }, (_, i) => i);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }

  const targetSet = new Set(slots.slice(0, targetCount));
  const decoySet = new Set(slots.slice(targetCount, targetCount + decoyCount));

  const entities: SceneEntity[] = Array.from(
    { length: ENTITY_COUNT },
    (_, idx) => {
      const col = idx % 7;
      const row = Math.floor(idx / 7);
      const jitterX = (Math.random() - 0.5) * 6.5;
      const jitterY = (Math.random() - 0.5) * 8;
      const isTarget = targetSet.has(idx);
      const isDecoy = !isTarget && decoySet.has(idx);
      const angle = Math.random() * Math.PI * 2;
      const speed =
        roundNum >= 2 ? driftSpeed * (0.5 + Math.random() * 0.8) : 0;

      return {
        id: idx,
        emoji: isTarget
          ? target.emoji
          : isDecoy
            ? "🥒"
            : target.decoPool[
                Math.floor(Math.random() * target.decoPool.length)
              ],
        isTarget,
        isDecoy,
        found: false,
        x: Math.max(9, Math.min(91, 11 + col * 13 + jitterX)),
        y: Math.max(14, Math.min(86, 16 + row * 22 + jitterY)),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        tilt: (Math.random() - 0.5) * 28,
        scale: 0.9 + Math.random() * 0.28,
        wobblePhase: Math.random() * Math.PI * 2,
      };
    },
  );

  return { target, entities };
}

export default function CatHideSeek() {
  const initial = buildDeterministicScene();

  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [round, setRound] = useState(1);
  const [target, setTarget] = useState<TargetMeta>(initial.target);
  const [entities, setEntities] = useState<SceneEntity[]>(initial.entities);
  const [spotlight, setSpotlight] = useState({ x: 50, y: 50 });
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [rings, setRings] = useState<RingFx[]>([]);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [feverLeft, setFeverLeft] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [feedback, setFeedback] = useState("");
  const [shake, setShake] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const entitiesRef = useRef<SceneEntity[]>(initial.entities);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const feverRef = useRef(0);
  const roundRef = useRef(1);
  const ringIdRef = useRef(1);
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
    }, 850);
  }, []);

  const triggerShake = useCallback(() => {
    setShake(true);
    window.setTimeout(() => setShake(false), 320);
  }, []);

  const pushRing = useCallback(
    (x: number, y: number, label: string, tone: RingFx["tone"]) => {
      const id = ringIdRef.current++;
      setRings((prev) => [...prev.slice(-8), { id, x, y, label, tone }]);
      window.setTimeout(() => {
        setRings((prev) => prev.filter((r) => r.id !== id));
      }, 640);
    },
    [],
  );

  const setupRound = useCallback((nextRound: number) => {
    const next = buildRandomScene(nextRound);
    roundRef.current = nextRound;
    entitiesRef.current = next.entities;
    setRound(nextRound);
    setTarget(next.target);
    setEntities(next.entities);
  }, []);

  const startGame = useCallback(() => {
    scoreRef.current = 0;
    comboRef.current = 0;
    feverRef.current = 0;
    setScore(0);
    setCombo(0);
    setFeverLeft(0);
    setTimeLeft(ROUND_SECONDS);
    setFeedback("");
    setRings([]);
    setSpotlight({ x: 50, y: 50 });
    setupRound(1);
    setPhase("play");
    playTone(587.33, 0.09, "triangle", 0.13);
  }, [setupRound, playTone]);

  // 타이머 & 피버 카운트다운
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          saveBest(scoreRef.current);
          setPhase("over");
          [523.25, 440, 329.63].forEach((f, idx) => {
            window.setTimeout(
              () => playTone(f, 0.13, "triangle", 0.12),
              idx * 75,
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

  // 2라운드+ 부유·흔들림 애니메이션 루프
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(40, now - last) / 16.67;
      last = now;

      if (roundRef.current >= 2) {
        const nextList = entitiesRef.current.map((item) => {
          if (item.found) return item;
          let nx = item.x + item.vx * dt;
          let ny = item.y + item.vy * dt;
          let nvx = item.vx;
          let nvy = item.vy;

          if (nx < 9 || nx > 91) {
            nvx = -nvx;
            nx = Math.max(9, Math.min(91, nx));
          }
          if (ny < 14 || ny > 86) {
            nvy = -nvy;
            ny = Math.max(14, Math.min(86, ny));
          }

          return {
            ...item,
            x: nx,
            y: ny,
            vx: nvx,
            vy: nvy,
            wobblePhase: item.wobblePhase + 0.08 * dt,
          };
        });
        entitiesRef.current = nextList;
        setEntities(nextList);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const updateSpotlight = useCallback((clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(
      0,
      Math.min(100, ((clientX - rect.left) / rect.width) * 100),
    );
    const y = Math.max(
      0,
      Math.min(100, ((clientY - rect.top) / rect.height) * 100),
    );
    setSpotlight({ x, y });
  }, []);

  const handleEntityTap = useCallback(
    (entity: SceneEntity) => {
      if (phase !== "play" || entity.found) return;

      if (entity.isDecoy) {
        comboRef.current = 0;
        feverRef.current = 0;
        setCombo(0);
        setFeverLeft(0);
        scoreRef.current = Math.max(0, scoreRef.current - 25);
        setScore(scoreRef.current);
        triggerShake();
        flashFeedback("🥒 오이 함정! 콤보 초기화 -25");
        pushRing(entity.x, entity.y, "🥒 -25", "bad");
        playTone(155, 0.2, "sawtooth", 0.13);
        return;
      }

      if (!entity.isTarget) {
        comboRef.current = 0;
        setCombo(0);
        scoreRef.current = Math.max(0, scoreRef.current - 10);
        setScore(scoreRef.current);
        triggerShake();
        flashFeedback("헛짚었어요! -10");
        pushRing(entity.x, entity.y, "MISS", "bad");
        playTone(220, 0.12, "sawtooth", 0.09);
        return;
      }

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
      const gained = (40 + (nextCombo - 1) * 12) * mult;
      scoreRef.current += gained;
      setScore(scoreRef.current);

      const updated = entitiesRef.current.map((item) =>
        item.id === entity.id ? { ...item, found: true } : item,
      );
      entitiesRef.current = updated;
      setEntities(updated);

      pushRing(
        entity.x,
        entity.y,
        mult > 1 ? `🔥 +${gained}` : `+${gained}`,
        mult > 1 ? "fever" : "good",
      );
      playTone(620 + Math.min(480, nextCombo * 50), 0.09, "triangle", 0.14);

      const remainingTargets = updated.filter(
        (item) => item.isTarget && !item.found,
      ).length;
      if (remainingTargets === 0) {
        const bonus = (100 + timeLeft * 2) * mult;
        scoreRef.current += bonus;
        setScore(scoreRef.current);
        flashFeedback(`${target.sceneName} 클리어! +${bonus}`);
        [659.25, 783.99, 1046.5].forEach((f, idx) => {
          window.setTimeout(
            () => playTone(f, 0.11, "triangle", 0.14),
            idx * 65,
          );
        });
        window.setTimeout(() => {
          setupRound(roundRef.current + 1);
        }, 420);
      } else if (startedFever) {
        flashFeedback("🔥 5콤보 피버 타임! 2배 점수!");
        [783.99, 1046.5, 1318.5].forEach((f, idx) => {
          window.setTimeout(() => playTone(f, 0.1, "sine", 0.14), idx * 55);
        });
      } else {
        flashFeedback(mult > 1 ? `🔥 피버 +${gained}` : `발견! +${gained}`);
      }
    },
    [
      phase,
      triggerShake,
      flashFeedback,
      pushRing,
      playTone,
      timeLeft,
      target.sceneName,
      setupRound,
    ],
  );

  const remaining = entities.filter(
    (item) => item.isTarget && !item.found,
  ).length;
  const spotRadius = Math.max(19, 32 - (round - 1) * 2.5);
  const darknessAlpha = Math.min(0.92, 0.66 + (round - 1) * 0.06);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-white shadow-xs">
        <span>⏱️ {timeLeft}s</span>
        <span className="text-base text-amber-300">🔦 {score}점</span>
        <span>👑 {best}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setFlashlightOn((prev) => !prev)}
            className="rounded-lg bg-slate-700 px-2 py-1 text-xs font-extrabold text-amber-200 touch-manipulation"
            title="손전등 모드 토글"
          >
            {flashlightOn ? "🔦" : "☀️"}
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((prev) => !prev)}
            className="rounded-lg bg-slate-700 px-2 py-1 text-xs font-extrabold text-white touch-manipulation"
          >
            {soundOn ? "🔊" : "🔇"}
          </button>
        </div>
      </div>

      {/* 목표 & 피버 배너 */}
      <div className="flex items-center justify-between rounded-2xl border border-amber-500/25 bg-white/95 px-3.5 py-2 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-2xl">
            {target.emoji}
          </span>
          <div>
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
              <span>{target.label} 찾기</span>
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] text-indigo-800">
                {round}R · {target.sceneName}
              </span>
            </div>
            <div className="text-[11px] font-bold text-slate-500">
              남은 목표 {remaining}개 · 🥒 조심{" "}
              {combo >= 2 ? `· 🔥 ${combo}x` : ""}
            </div>
          </div>
        </div>
        {feverLeft > 0 ? (
          <span className="animate-pulse rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-black text-white">
            FEVER {feverLeft}s
          </span>
        ) : (
          feedback && (
            <span className="text-xs font-extrabold text-pink-600">
              {feedback}
            </span>
          )
        )}
      </div>

      {/* 스포트라이트 서치 스테이지 */}
      <div
        ref={stageRef}
        onPointerMove={(e) => {
          if (phase === "play") updateSpotlight(e.clientX, e.clientY);
        }}
        onPointerDown={(e) => {
          if (phase === "play") updateSpotlight(e.clientX, e.clientY);
        }}
        className={`relative h-[60svh] min-h-[400px] max-h-[580px] w-full overflow-hidden rounded-3xl border-2 bg-gradient-to-b from-amber-50 via-rose-50 to-indigo-100 shadow-lg touch-none transition-transform ${
          feverLeft > 0
            ? "border-rose-500 ring-4 ring-rose-300/80"
            : "border-slate-900/20"
        } ${shake ? "translate-x-1 -rotate-[0.6deg]" : ""}`}
      >
        {/* 움직이는 오브젝트 군중 */}
        {entities.map((item) => {
          const wobble =
            roundRef.current >= 3 && item.isTarget && !item.found
              ? Math.sin(item.wobblePhase) * 9
              : 0;

          return (
            <button
              key={item.id}
              type="button"
              disabled={phase !== "play" || item.found}
              onPointerDown={(e) => {
                e.stopPropagation();
                updateSpotlight(e.clientX, e.clientY);
                handleEntityTap(item);
              }}
              style={{
                left: `${item.x}%`,
                top: `${item.y}%`,
                transform: `translate(-50%, -50%) rotate(${item.tilt + wobble}deg) scale(${item.scale})`,
              }}
              className={`absolute z-10 flex h-11 w-11 items-center justify-center rounded-full text-2xl transition-opacity touch-manipulation ${
                item.found
                  ? "opacity-25 ring-2 ring-emerald-400 bg-emerald-100/70 text-sm font-black text-emerald-700"
                  : "hover:scale-110 active:scale-90"
              }`}
            >
              {item.found ? "✓" : item.emoji}
            </button>
          );
        })}

        {/* 손전등 어둠 마스크 */}
        {phase === "play" && flashlightOn && (
          <div
            className="pointer-events-none absolute inset-0 z-20 transition-[background] duration-75"
            style={{
              background: `radial-gradient(circle ${spotRadius}% at ${spotlight.x}% ${spotlight.y}%, rgba(15, 23, 42, 0.04) 0%, rgba(15, 23, 42, ${darknessAlpha * 0.65}) 58%, rgba(2, 6, 23, ${darknessAlpha}) 100%)`,
            }}
          />
        )}

        {/* 판정 링 이펙트 */}
        {rings.map((r) => (
          <div
            key={r.id}
            style={{ left: `${r.x}%`, top: `${r.y}%` }}
            className={`pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 rounded-full px-2.5 py-0.5 text-xs font-black shadow-sm ${
              r.tone === "fever"
                ? "bg-rose-500 text-white"
                : r.tone === "bad"
                  ? "bg-slate-900 text-rose-300"
                  : "bg-amber-300 text-slate-950"
            }`}
          >
            {r.label}
          </div>
        ))}

        {/* 시작 / 종료 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-slate-950/78 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title"
                ? "🔦 냥 숨은그림찾기 · 스포트라이트"
                : "탐색 종료!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "손전등으로 어둠을 비춰 목표를 찾으세요! 🥒 오이는 피하고, 5콤보로 피버 2배!"
                : `최종 점수: ${score}점 · 도달 라운드: ${round}R · 최고 기록: ${best}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              {phase === "title" ? "▶ 손전등 켜기" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
