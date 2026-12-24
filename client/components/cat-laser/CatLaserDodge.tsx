"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";

interface LaserBeam {
  id: number;
  axis: "x" | "y"; // x: 세로 빔(좌우 이동), y: 가로 빔(상하 이동)
  pos: number; // 0 ~ 100 (%)
  telegraph: number; // 경고 남은 시간(초)
  active: number; // 발사 남은 시간(초)
  nearMissed: boolean;
}

interface TreatPickup {
  id: number;
  x: number;
  y: number;
  ttl: number;
}

const MAX_HP = 100;
const STORAGE_KEY = "cat_laser_best_v1";

export default function CatLaserDodge() {
  const [phase, setPhase] = useState<Phase>("title");
  const [catPos, setCatPos] = useState({ x: 50, y: 74 });
  const [beams, setBeams] = useState<LaserBeam[]>([]);
  const [pickups, setPickups] = useState<TreatPickup[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hp, setHp] = useState(MAX_HP);
  const [surviveSec, setSurviveSec] = useState(0);
  const [hitFlash, setHitFlash] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const catRef = useRef({ x: 50, y: 74 });
  const beamsRef = useRef<LaserBeam[]>([]);
  const pickupsRef = useRef<TreatPickup[]>([]);
  const keysRef = useRef<Record<string, boolean>>({});
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const hpRef = useRef(MAX_HP);
  const surviveRef = useRef(0);
  const nextIdRef = useRef(1);
  const beamTimerRef = useRef(0.7);
  const pickupTimerRef = useRef(2.4);
  const invulnRef = useRef(0);

  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(STORAGE_KEY) ?? "0");
      if (Number.isFinite(saved) && saved > 0) setBest(saved);
    } catch {
      // ignore
    }
  }, []);

  const finishGame = useCallback(() => {
    const finalScore = scoreRef.current;
    try {
      const prev = Number(window.localStorage.getItem(STORAGE_KEY) ?? "0");
      const nextBest = Math.max(prev, finalScore);
      window.localStorage.setItem(STORAGE_KEY, String(nextBest));
      setBest(nextBest);
    } catch {
      setBest((prev) => Math.max(prev, finalScore));
    }
    setPhase("over");
  }, []);

  const startGame = useCallback(() => {
    nextIdRef.current = 1;
    beamTimerRef.current = 0.65;
    pickupTimerRef.current = 2.2;
    invulnRef.current = 0;

    catRef.current = { x: 50, y: 74 };
    beamsRef.current = [];
    pickupsRef.current = [];
    scoreRef.current = 0;
    comboRef.current = 0;
    hpRef.current = MAX_HP;
    surviveRef.current = 0;

    setCatPos({ x: 50, y: 74 });
    setBeams([]);
    setPickups([]);
    setScore(0);
    setCombo(0);
    setHp(MAX_HP);
    setSurviveSec(0);
    setHitFlash(false);
    setPhase("play");
  }, []);

  useEffect(() => {
    if (phase !== "play") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        [
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
          "w",
          "a",
          "s",
          "d",
        ].includes(k)
      ) {
        e.preventDefault();
        keysRef.current[k] = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      surviveRef.current += dt;
      invulnRef.current = Math.max(0, invulnRef.current - dt);

      // 이동 (키보드)
      const k = keysRef.current;
      const dx = (k.arrowright || k.d ? 1 : 0) - (k.arrowleft || k.a ? 1 : 0);
      const dy = (k.arrowdown || k.s ? 1 : 0) - (k.arrowup || k.w ? 1 : 0);
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        const nx = Math.max(
          8,
          Math.min(92, catRef.current.x + (dx / len) * 68 * dt),
        );
        const ny = Math.max(
          12,
          Math.min(92, catRef.current.y + (dy / len) * 68 * dt),
        );
        catRef.current = { x: nx, y: ny };
        setCatPos({ x: nx, y: ny });
      }

      // 레이저 스폰 (생존 시간이 늘수록 주기 단축)
      beamTimerRef.current -= dt;
      if (beamTimerRef.current <= 0) {
        const diff = Math.min(1, surviveRef.current / 45);
        beamTimerRef.current = Math.max(0.32, 0.85 - diff * 0.48);
        const axis: "x" | "y" = Math.random() < 0.58 ? "x" : "y";
        const pos =
          axis === "x"
            ? Math.max(
                14,
                Math.min(86, catRef.current.x + (Math.random() - 0.5) * 44),
              )
            : Math.max(18, Math.min(88, 28 + Math.random() * 60));

        beamsRef.current = [
          ...beamsRef.current.slice(-6),
          {
            id: nextIdRef.current++,
            axis,
            pos,
            telegraph: 0.72 - diff * 0.2,
            active: 0.34,
            nearMissed: false,
          },
        ];
      }

      // 츄르 코인 스폰
      pickupTimerRef.current -= dt;
      if (pickupTimerRef.current <= 0) {
        pickupTimerRef.current = 3.1;
        pickupsRef.current = [
          ...pickupsRef.current.slice(-2),
          {
            id: nextIdRef.current++,
            x: 16 + Math.random() * 68,
            y: 22 + Math.random() * 62,
            ttl: 5.5,
          },
        ];
      }

      let hpDelta = 0;
      let scoreDelta = Math.round(45 * dt * 10) / 10;
      let comboDelta = 0;
      let hitNow = false;

      const nextBeams: LaserBeam[] = [];
      for (const b of beamsRef.current) {
        const copy = { ...b };
        if (copy.telegraph > 0) {
          copy.telegraph -= dt;
          nextBeams.push(copy);
          continue;
        }
        copy.active -= dt;
        if (copy.active <= 0) {
          scoreDelta += 35;
          continue;
        }

        const coord = copy.axis === "x" ? catRef.current.x : catRef.current.y;
        const dist = Math.abs(coord - copy.pos);

        if (dist <= 5.5 && invulnRef.current <= 0) {
          hpDelta -= 25;
          invulnRef.current = 0.65;
          comboRef.current = 0;
          hitNow = true;
        } else if (!copy.nearMissed && dist > 5.5 && dist <= 11.5) {
          copy.nearMissed = true;
          comboDelta += 1;
          scoreDelta += 120;
        }

        nextBeams.push(copy);
      }

      const nextPickups: TreatPickup[] = [];
      for (const p of pickupsRef.current) {
        const copy = { ...p, ttl: p.ttl - dt };
        if (copy.ttl <= 0) continue;
        if (
          Math.hypot(copy.x - catRef.current.x, copy.y - catRef.current.y) <= 9
        ) {
          scoreDelta += 250;
          hpDelta += 8;
          comboDelta += 1;
          continue;
        }
        nextPickups.push(copy);
      }

      beamsRef.current = nextBeams;
      pickupsRef.current = nextPickups;
      setBeams(nextBeams);
      setPickups(nextPickups);

      if (comboDelta > 0) {
        comboRef.current += comboDelta;
        setCombo(comboRef.current);
      } else if (hitNow) {
        setCombo(0);
      }

      scoreRef.current = Math.round(scoreRef.current + scoreDelta);
      setScore(scoreRef.current);
      setSurviveSec(Math.floor(surviveRef.current));

      if (hitNow) {
        setHitFlash(true);
        window.setTimeout(() => setHitFlash(false), 180);
      }

      if (hpDelta !== 0) {
        const nextHp = Math.max(0, Math.min(MAX_HP, hpRef.current + hpDelta));
        hpRef.current = nextHp;
        setHp(nextHp);
        if (nextHp <= 0) {
          finishGame();
          return;
        }
      }

      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [phase, finishGame]);

  const moveByPointer = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el || phase !== "play") return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(
      8,
      Math.min(92, ((clientX - rect.left) / rect.width) * 100),
    );
    const y = Math.max(
      12,
      Math.min(92, ((clientY - rect.top) / rect.height) * 100),
    );
    catRef.current = { x, y };
    setCatPos({ x, y });
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 overflow-hidden bg-black px-3 text-white select-none">
      <header className="flex h-[76px] w-full max-w-[420px] shrink-0 items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 px-3.5 text-sm font-bold">
        <span className="text-cyan-300">⏱ {surviveSec}s</span>
        <span className="font-mono text-amber-300">{score}점</span>
        <span className="text-[#FF7AB8]">
          {combo > 0 ? `${combo} 스침` : `최고 ${Math.max(best, score)}`}
        </span>
        <span className="font-mono text-xs text-slate-200">HP {hp}</span>
      </header>

      <div
        ref={stageRef}
        onPointerDown={(e) => moveByPointer(e.clientX, e.clientY)}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === "touch") {
            moveByPointer(e.clientX, e.clientY);
          }
        }}
        className={[
          "relative h-full max-h-[540px] w-full max-w-[420px] touch-none overflow-hidden rounded-3xl border bg-slate-950 transition-colors",
          hitFlash ? "border-rose-500 bg-rose-950/30" : "border-slate-800",
        ].join(" ")}
      >
        {beams.map((b) => {
          const firing = b.telegraph <= 0;
          const style: React.CSSProperties =
            b.axis === "x"
              ? {
                  left: `${b.pos}%`,
                  top: 0,
                  bottom: 0,
                  width: firing ? "26px" : "2px",
                  transform: "translateX(-50%)",
                }
              : {
                  top: `${b.pos}%`,
                  left: 0,
                  right: 0,
                  height: firing ? "26px" : "2px",
                  transform: "translateY(-50%)",
                };

          return (
            <div
              key={b.id}
              style={style}
              className={[
                "pointer-events-none absolute transition-all duration-75",
                firing
                  ? "bg-[#FF3D9A] shadow-[0_0_24px_rgba(255,61,154,0.95)]"
                  : "border-dashed border-amber-300/70 bg-amber-300/35",
              ].join(" ")}
            />
          );
        })}

        {pickups.map((p) => (
          <div
            key={p.id}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            className="pointer-events-none absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white bg-amber-300 text-xs font-black text-slate-950 shadow-[0_0_14px_rgba(253,224,71,0.8)]"
          >
            츄
          </div>
        ))}

        <div
          style={{ left: `${catPos.x}%`, top: `${catPos.y}%` }}
          className="pointer-events-none absolute z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#C4B2FF] bg-[#6D3DF5] text-lg shadow-[0_0_18px_rgba(109,61,245,0.8)]"
        >
          🐱
        </div>

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/80 p-5 text-center backdrop-blur-xs">
            <div className="text-xl font-black">
              {phase === "title" ? "냥냥 레이저 피하기" : "HP 소진!"}
            </div>
            <p className="max-w-xs text-xs text-slate-300">
              {phase === "title"
                ? "경고선 뒤 발사되는 레이저를 피하고 츄르를 먹으며 버티세요."
                : `${surviveSec}초 생존 · 최종 ${score}점 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-[#6D3DF5] px-6 py-3 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              {phase === "title" ? "▶ 시작하기" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
