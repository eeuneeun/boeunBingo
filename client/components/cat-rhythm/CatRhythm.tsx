"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Lane = 0 | 1 | 2;
type Grade = "EXCELLENT" | "PERFECT" | "GOOD" | "SOSO" | "BAD";

type Note = {
  id: number;
  lane: Lane;
  y: number;
  emoji: string;
};

type BurstParticle = {
  id: number;
  dx: number;
  dy: number;
  color: string;
  size: number;
};

type HitBurst = {
  id: number;
  lane: Lane;
  y: number;
  grade: Grade;
  points: number;
  particles: BurstParticle[];
};

const GAME_SECONDS = 30;
const HIT_LINE_Y = 86;
const NOTE_EMOJIS = ["🐟", "🎵", "⭐"];
const LANE_KEYS = ["A / ←", "S / ↓", "D / →"];

const GRADE_CONFIG: Record<
  Grade,
  {
    label: string;
    basePoints: number;
    keepsCombo: boolean;
    badgeClass: string;
    colors: string[];
    count: number;
  }
> = {
  EXCELLENT: {
    label: "엑설런트!",
    basePoints: 50,
    keepsCombo: true,
    badgeClass: "bg-amber-300 text-slate-950 ring-2 ring-amber-500",
    colors: ["#FACC15", "#F472B6", "#38BDF8", "#FFFFFF"],
    count: 14,
  },
  PERFECT: {
    label: "퍼펙트!",
    basePoints: 35,
    keepsCombo: true,
    badgeClass: "bg-pink-500 text-white",
    colors: ["#EC4899", "#A855F7", "#FDE047"],
    count: 11,
  },
  GOOD: {
    label: "굿!",
    basePoints: 20,
    keepsCombo: true,
    badgeClass: "bg-sky-500 text-white",
    colors: ["#38BDF8", "#34D399", "#FFFFFF"],
    count: 8,
  },
  SOSO: {
    label: "소소~",
    basePoints: 10,
    keepsCombo: true,
    badgeClass: "bg-indigo-100 text-indigo-800 border border-indigo-300",
    colors: ["#818CF8", "#C4B5FD"],
    count: 5,
  },
  BAD: {
    label: "배드!",
    basePoints: 0,
    keepsCombo: false,
    badgeClass: "bg-rose-500 text-white",
    colors: ["#FB7185", "#94A3B8"],
    count: 6,
  },
};

function classifyGrade(dist: number): Grade {
  if (dist <= 3.5) return "EXCELLENT";
  if (dist <= 7.0) return "PERFECT";
  if (dist <= 11.5) return "GOOD";
  if (dist <= 16.5) return "SOSO";
  return "BAD";
}

function createParticles(grade: Grade, baseId: number): BurstParticle[] {
  const cfg = GRADE_CONFIG[grade];
  return Array.from({ length: cfg.count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / cfg.count + (Math.random() - 0.5) * 0.45;
    const distance =
      (grade === "EXCELLENT" ? 42 : grade === "PERFECT" ? 34 : 24) +
      Math.random() * 14;
    return {
      id: baseId * 100 + i,
      dx: Math.round(Math.cos(angle) * distance),
      dy: Math.round(Math.sin(angle) * distance),
      color: cfg.colors[i % cfg.colors.length],
      size: grade === "EXCELLENT" || grade === "PERFECT" ? 8 : 6,
    };
  });
}

export default function CatRhythm() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [timeLeft, setTimeLeft] = useState(GAME_SECONDS);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [notes, setNotes] = useState<Note[]>([]);
  const [bursts, setBursts] = useState<HitBurst[]>([]);
  const [hitLane, setHitLane] = useState<Lane | null>(null);
  const [judgement, setJudgement] = useState<{
    label: string;
    grade: Grade;
    pts: number;
  } | null>(null);

  const notesRef = useRef<Note[]>([]);
  const comboRef = useRef(0);
  const nextIdRef = useRef(1);
  const patternStepRef = useRef(0);

  useEffect(() => {
    const saved = localStorage.getItem("cat_rhythm_best");
    if (saved) setBest(Number(saved) || 0);
  }, []);

  const spawnBurst = useCallback(
    (lane: Lane, y: number, grade: Grade, points: number) => {
      const id = nextIdRef.current++;
      const burst: HitBurst = {
        id,
        lane,
        y,
        grade,
        points,
        particles: createParticles(grade, id),
      };
      setBursts((prev) => [...prev.slice(-10), burst]);
      setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 520);
    },
    [],
  );

  const flashJudge = useCallback((grade: Grade, pts: number) => {
    const label = GRADE_CONFIG[grade].label;
    setJudgement({ label, grade, pts });
    setTimeout(() => {
      setJudgement((prev) =>
        prev?.label === label && prev?.pts === pts ? null : prev,
      );
    }, 700);
  }, []);

  const startGame = useCallback(() => {
    notesRef.current = [];
    comboRef.current = 0;
    patternStepRef.current = 0;

    setNotes([]);
    setBursts([]);
    setCombo(0);
    setScore(0);
    setTimeLeft(GAME_SECONDS);
    setJudgement(null);
    setHitLane(null);
    setPhase("play");
  }, []);

  useEffect(() => {
    if (phase !== "play") return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setPhase("over");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase === "over" && score > best) {
      setBest(score);
      localStorage.setItem("cat_rhythm_best", String(score));
    }
  }, [phase, score, best]);

  useEffect(() => {
    if (phase !== "play") return;

    const spawnInterval = setInterval(() => {
      const step = patternStepRef.current++;
      const lane = ((step * 2 + Math.floor(Math.random() * 2)) % 3) as Lane;
      const emoji = NOTE_EMOJIS[step % NOTE_EMOJIS.length];
      notesRef.current = [
        ...notesRef.current,
        { id: nextIdRef.current++, lane, y: 5, emoji },
      ];
    }, 620);

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(40, now - last) / 16.67;
      last = now;

      const speed = 1.55;
      const moved = notesRef.current.map((n) => ({
        ...n,
        y: n.y + speed * dt,
      }));
      // 놓친 노트는 무효과로 제거만 처리
      const alive = moved.filter((n) => n.y <= 96);
      notesRef.current = alive;
      setNotes(alive);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      clearInterval(spawnInterval);
      cancelAnimationFrame(raf);
    };
  }, [phase]);

  const hitLaneAt = useCallback(
    (targetLane: Lane) => {
      if (phase !== "play") return;
      setHitLane(targetLane);
      setTimeout(() => {
        setHitLane((prev) => (prev === targetLane ? null : prev));
      }, 130);

      let bestIdx = -1;
      let bestDist = Infinity;
      notesRef.current.forEach((n, idx) => {
        if (n.lane !== targetLane) return;
        const dist = Math.abs(n.y - HIT_LINE_Y);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });

      // 판정 범위(dist <= 22) 안에 음표가 있을 때만 타격 판정 발생
      if (bestIdx === -1 || bestDist > 22) {
        return;
      }

      const hitNote = notesRef.current[bestIdx];
      const grade = classifyGrade(bestDist);
      const cfg = GRADE_CONFIG[grade];

      const nextCombo = cfg.keepsCombo ? comboRef.current + 1 : 0;
      comboRef.current = nextCombo;
      setCombo(nextCombo);

      const comboBonus = cfg.keepsCombo ? Math.floor(nextCombo / 5) * 5 : 0;
      const totalPts = cfg.basePoints + comboBonus;

      if (totalPts > 0) {
        setScore((s) => s + totalPts);
      }

      flashJudge(grade, totalPts);
      spawnBurst(targetLane, hitNote.y, grade, totalPts);

      const nextNotes = notesRef.current.filter((_, idx) => idx !== bestIdx);
      notesRef.current = nextNotes;
      setNotes(nextNotes);
    },
    [phase, flashJudge, spawnBurst],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (phase !== "play") {
        if (k === "enter" || k === " ") {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if (k === "a" || k === "arrowleft") {
        e.preventDefault();
        hitLaneAt(0);
      } else if (k === "s" || k === "arrowdown") {
        e.preventDefault();
        hitLaneAt(1);
      } else if (k === "d" || k === "arrowright") {
        e.preventDefault();
        hitLaneAt(2);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, hitLaneAt, startGame]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      <style>{`
        @keyframes rhythmParticleFly {
          0% {
            transform: translate(-50%, -50%) translate(0px, 0px) scale(1);
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) translate(var(--tx), var(--ty)) scale(0.2);
            opacity: 0;
          }
        }
        @keyframes rhythmBadgePop {
          0% {
            transform: translate(-50%, -40%) scale(0.65);
            opacity: 0;
          }
          25% {
            transform: translate(-50%, -65%) scale(1.08);
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -105%) scale(0.95);
            opacity: 0;
          }
        }
      `}</style>

      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-purple-50 px-4 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>⏱️ {timeLeft}s</span>
        <span className="text-base text-pink-600">🎶 {score}점</span>
        <span>👑 {best}점</span>
      </div>

      {/* 판정 & 콤보 */}
      <div className="flex min-h-6 items-center justify-between px-1 text-xs font-extrabold">
        {judgement ? (
          <span
            className={`rounded-full px-2.5 py-0.5 ${GRADE_CONFIG[judgement.grade].badgeClass}`}
          >
            {judgement.label} {judgement.pts > 0 ? `+${judgement.pts}` : ""}
          </span>
        ) : (
          <span className="text-slate-400">
            엑설런트 50 · 퍼펙트 35 · 굿 20 · 소소 10
          </span>
        )}
        {combo >= 2 && (
          <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-amber-950">
            🔥 {combo} COMBO
          </span>
        )}
      </div>

      {/* 세로로 넉넉히 늘린 3레인 리듬 스테이지 */}
      <div className="relative grid h-[58svh] min-h-[380px] max-h-[560px] w-full grid-cols-3 gap-2 overflow-hidden rounded-3xl border-2 border-slate-900/10 bg-gradient-to-b from-indigo-100 via-purple-50 to-pink-100 p-2.5 sm:h-96 sm:p-3 shadow-md touch-none">
        {[0, 1, 2].map((r) => {
          const idx = r as Lane;
          const active = hitLane === idx;
          const laneNotes = notes.filter((n) => n.lane === idx);
          const laneBursts = bursts.filter((b) => b.lane === idx);

          return (
            <div
              key={r}
              onPointerDown={(e) => {
                e.preventDefault();
                hitLaneAt(idx);
              }}
              className={`relative h-full cursor-pointer rounded-2xl border transition ${
                active
                  ? "border-pink-500 bg-pink-200/60"
                  : "border-white/80 bg-white/55"
              }`}
            >
              {/* 판정선 */}
              <div
                className="pointer-events-none absolute right-1.5 left-1.5 h-2 -translate-y-1/2 rounded-full bg-indigo-500/85"
                style={{ top: `${HIT_LINE_Y}%` }}
              />

              {/* 낙하 노트 */}
              {laneNotes.map((n) => (
                <div
                  key={n.id}
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl sm:text-3xl"
                  style={{ top: `${n.y}%` }}
                >
                  {n.emoji}
                </div>
              ))}

              {/* 타격 폭발 파티클 & 판정 팝업 */}
              {laneBursts.map((b) => (
                <div
                  key={b.id}
                  className="pointer-events-none absolute left-1/2 z-10"
                  style={{ top: `${b.y}%` }}
                >
                  {b.particles.map((pt) => (
                    <span
                      key={pt.id}
                      style={
                        {
                          position: "absolute",
                          width: `${pt.size}px`,
                          height: `${pt.size}px`,
                          borderRadius: "9999px",
                          backgroundColor: pt.color,
                          "--tx": `${pt.dx}px`,
                          "--ty": `${pt.dy}px`,
                          animation:
                            "rhythmParticleFly 480ms cubic-bezier(0.16, 1, 0.3, 1) forwards",
                        } as React.CSSProperties
                      }
                    />
                  ))}
                  <div
                    className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-extrabold shadow-xs ${
                      GRADE_CONFIG[b.grade].badgeClass
                    }`}
                    style={{
                      animation: "rhythmBadgePop 520ms ease-out forwards",
                    }}
                  >
                    {GRADE_CONFIG[b.grade].label}
                    {b.points > 0 ? ` +${b.points}` : ""}
                  </div>
                </div>
              ))}
            </div>
          );
        })}

        {/* 시작 / 종료 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/60 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "냥 리듬 파티!" : "리듬 파티 종료!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "판정선에 딱 맞춰 누를수록 엑설런트(50점) / 퍼펙트(35점)!"
                : `최종 점수: ${score}점 (최고 기록: ${best}점)`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              {phase === "title" ? "▶ 파티 시작" : "↻ 다시 연주"}
            </button>
          </div>
        )}
      </div>

      {/* 하단 3키 패드 */}
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((r) => {
          const idx = r as Lane;
          return (
            <button
              key={r}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                hitLaneAt(idx);
              }}
              className={`rounded-2xl py-4 text-xs sm:text-sm font-extrabold shadow-xs transition touch-manipulation ${
                hitLane === idx
                  ? "scale-95 bg-pink-500 text-white"
                  : "bg-slate-200 text-slate-800 hover:bg-slate-300"
              }`}
            >
              🐾 {LANE_KEYS[idx]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
