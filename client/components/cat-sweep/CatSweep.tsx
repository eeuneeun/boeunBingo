"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type DebrisKind = "fur" | "leaf" | "dust";
type HazardKind = "cucumber" | "cup";

type Debris = {
  id: number;
  kind: DebrisKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  points: number;
};

type Hazard = {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hitCooldown: number;
};

type WindState = {
  vx: number;
  vy: number;
  label: string;
  remaining: number;
};

type Popup = {
  id: number;
  x: number;
  y: number;
  text: string;
  good: boolean;
};

const W = 360;
const H = 360;
const CAT_R = 18;
const BIN = { x: 256, y: 258, w: 88, h: 86 };
const ROUND_SEC = 45;
const STORAGE_KEY = "cat_sweep_best";

const DEBRIS_META: Record<DebrisKind, { r: number; points: number }> = {
  fur: { r: 11, points: 100 },
  leaf: { r: 12, points: 130 },
  dust: { r: 9, points: 80 },
};

function createHazards(): Hazard[] {
  return [
    {
      id: 1,
      kind: "cucumber",
      x: 145,
      y: 120,
      vx: 42,
      vy: 24,
      r: 16,
      hitCooldown: 0,
    },
    {
      id: 2,
      kind: "cup",
      x: 215,
      y: 210,
      vx: -36,
      vy: 34,
      r: 15,
      hitCooldown: 0,
    },
    {
      id: 3,
      kind: "cucumber",
      x: 95,
      y: 265,
      vx: 30,
      vy: -38,
      r: 16,
      hitCooldown: 0,
    },
  ];
}

function createDebrisWave(startId: number, count: number): Debris[] {
  const kinds: DebrisKind[] = ["fur", "leaf", "dust"];
  return Array.from({ length: count }, (_, idx) => {
    const kind = kinds[(startId + idx) % kinds.length];
    const meta = DEBRIS_META[kind];
    return {
      id: startId + idx,
      kind,
      x: 42 + ((startId * 29 + idx * 57) % 210),
      y: 42 + ((startId * 43 + idx * 61) % 230),
      vx: 0,
      vy: 0,
      r: meta.r,
      angle: ((idx * 37) % 360) - 180,
      points: meta.points,
    };
  });
}

function pickWindGust(): WindState {
  const gusts: WindState[] = [
    { vx: -135, vy: 18, label: "← 서풍 돌풍", remaining: 3.4 },
    { vx: 125, vy: -24, label: "↗ 북동풍 돌풍", remaining: 3.2 },
    { vx: -110, vy: -52, label: "↖ 북서풍 돌풍", remaining: 3.5 },
  ];
  return gusts[Math.floor(Math.random() * gusts.length)];
}

export default function CatSweep() {
  const [phase, setPhase] = useState<Phase>("title");
  const [catPos, setCatPos] = useState({ x: 86, y: 86, facing: 1 });
  const [dashing, setDashing] = useState(false);
  const [debris, setDebris] = useState<Debris[]>(() => createDebrisWave(1, 10));
  const [hazards, setHazards] = useState<Hazard[]>(() => createHazards());
  const [wind, setWind] = useState<WindState | null>(null);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [cleaned, setCleaned] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [soundOn, setSoundOn] = useState(true);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const catRef = useRef({ x: 86, y: 86, vx: 0, vy: 0, facing: 1 });
  const keysRef = useRef<Set<string>>(new Set());
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 86,
    y: 86,
    active: false,
  });
  const debrisRef = useRef<Debris[]>(createDebrisWave(1, 10));
  const hazardsRef = useRef<Hazard[]>(createHazards());
  const windRef = useRef<WindState | null>(null);
  const windCooldownRef = useRef(2.2);
  const timeLeftRef = useRef(ROUND_SEC);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const comboTimerRef = useRef(0);
  const cleanedRef = useRef(0);
  const nextIdRef = useRef(50);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setBest(Number(saved) || 0);
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.07,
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
        // 무시
      }
    },
    [],
  );

  const pushPopup = useCallback(
    (x: number, y: number, text: string, good: boolean) => {
      const id = nextIdRef.current++;
      setPopups((prev) => [...prev, { id, x, y, text, good }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, 800);
    },
    [],
  );

  const startGame = useCallback(() => {
    const initialDebris = createDebrisWave(1, 10);
    const initialHazards = createHazards();
    catRef.current = { x: 76, y: 76, vx: 0, vy: 0, facing: 1 };
    debrisRef.current = initialDebris;
    hazardsRef.current = initialHazards;
    windRef.current = null;
    windCooldownRef.current = 2.0;
    timeLeftRef.current = ROUND_SEC;
    scoreRef.current = 0;
    comboRef.current = 0;
    comboTimerRef.current = 0;
    cleanedRef.current = 0;
    nextIdRef.current = 50;
    pointerRef.current.active = false;

    setCatPos({ x: 76, y: 76, facing: 1 });
    setDebris(initialDebris);
    setHazards(initialHazards);
    setWind(null);
    setPopups([]);
    setScore(0);
    setCombo(0);
    setCleaned(0);
    setTimeLeft(ROUND_SEC);
    setPhase("play");
    playTone(620, 0.08, "triangle", 0.11);
  }, [playTone]);

  // 키보드 입력
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === "r" || e.key === "R") && phase === "over") {
        e.preventDefault();
        startGame();
        return;
      }
      if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)
      ) {
        e.preventDefault();
      }
      keysRef.current.add(e.key.toLowerCase());
      if (e.key === "Shift") setDashing(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
      if (e.key === "Shift") setDashing(false);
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
          setBest((cur) => {
            const next = Math.max(cur, scoreRef.current);
            localStorage.setItem(STORAGE_KEY, String(next));
            return next;
          });
          setPhase("over");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // 물리 루프
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;

      const remainingSec = timeLeftRef.current;
      // 남은 시간에 따른 난이도 단계: 1(45~31s), 2(30~16s 이동 방해물), 3(15s~ 돌풍)
      const hazardSpeedScale =
        remainingSec <= 15 ? 1.55 : remainingSec <= 30 ? 1.0 : 0;

      if (remainingSec <= 15) {
        if (windRef.current) {
          const nextRemaining = windRef.current.remaining - dt;
          if (nextRemaining <= 0) {
            windRef.current = null;
            windCooldownRef.current = 2.4;
            setWind(null);
          } else {
            windRef.current = { ...windRef.current, remaining: nextRemaining };
          }
        } else {
          windCooldownRef.current -= dt;
          if (windCooldownRef.current <= 0) {
            const gust = pickWindGust();
            windRef.current = gust;
            setWind(gust);
            playTone(340, 0.16, "sine", 0.08);
          }
        }
      } else if (windRef.current) {
        windRef.current = null;
        setWind(null);
      }

      if (comboTimerRef.current > 0) {
        comboTimerRef.current = Math.max(0, comboTimerRef.current - dt);
        if (comboTimerRef.current === 0 && comboRef.current > 0) {
          comboRef.current = 0;
          setCombo(0);
        }
      }

      // 1. 고양이 이동
      const keys = keysRef.current;
      let ax = 0;
      let ay = 0;
      if (keys.has("arrowleft") || keys.has("a")) ax -= 1;
      if (keys.has("arrowright") || keys.has("d")) ax += 1;
      if (keys.has("arrowup") || keys.has("w")) ay -= 1;
      if (keys.has("arrowdown") || keys.has("s")) ay += 1;

      const isDash = keys.has("shift");
      const maxSpeed = isDash ? 310 : 210;
      const cat = { ...catRef.current };

      if (ax !== 0 || ay !== 0) {
        pointerRef.current.active = false;
        const len = Math.hypot(ax, ay);
        cat.vx = (ax / len) * maxSpeed;
        cat.vy = (ay / len) * maxSpeed;
      } else if (pointerRef.current.active) {
        const dx = pointerRef.current.x - cat.x;
        const dy = pointerRef.current.y - cat.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          const speed = Math.min(maxSpeed, dist * 7.5);
          cat.vx = (dx / dist) * speed;
          cat.vy = (dy / dist) * speed;
        } else {
          cat.vx *= 0.6;
          cat.vy *= 0.6;
        }
      } else {
        cat.vx *= 0.8;
        cat.vy *= 0.8;
      }

      cat.x = Math.max(CAT_R + 4, Math.min(W - CAT_R - 4, cat.x + cat.vx * dt));
      cat.y = Math.max(CAT_R + 4, Math.min(H - CAT_R - 4, cat.y + cat.vy * dt));
      if (Math.abs(cat.vx) > 8) {
        cat.facing = cat.vx >= 0 ? 1 : -1;
      }

      // 2. 방해물 이동 & 충돌 체크
      const nextHazards = hazardsRef.current.map((h) => {
        let hx = h.x + h.vx * hazardSpeedScale * dt;
        let hy = h.y + h.vy * hazardSpeedScale * dt;
        let hvx = h.vx;
        let hvy = h.vy;

        if (hx < h.r + 8) {
          hx = h.r + 8;
          hvx = Math.abs(hvx);
        } else if (hx > BIN.x - h.r - 6) {
          hx = BIN.x - h.r - 6;
          hvx = -Math.abs(hvx);
        }
        if (hy < h.r + 8) {
          hy = h.r + 8;
          hvy = Math.abs(hvy);
        } else if (hy > H - h.r - 8) {
          hy = H - h.r - 8;
          hvy = -Math.abs(hvy);
        }

        const cd = Math.max(0, h.hitCooldown - dt);
        const dx = cat.x - hx;
        const dy = cat.y - hy;
        const dist = Math.hypot(dx, dy);
        const minDist = CAT_R + h.r - 4;
        if (dist < minDist && cd === 0) {
          const nx = dist > 0 ? dx / dist : 1;
          const ny = dist > 0 ? dy / dist : 0;
          cat.x += nx * (minDist - dist + 8);
          cat.y += ny * (minDist - dist + 8);
          scoreRef.current = Math.max(0, scoreRef.current - 60);
          comboRef.current = 0;
          setScore(scoreRef.current);
          setCombo(0);
          pushPopup(hx, hy - 14, "-60", false);
          playTone(170, 0.14, "sawtooth", 0.1);
          return { ...h, x: hx, y: hy, vx: hvx, vy: hvy, hitCooldown: 0.75 };
        }
        return { ...h, x: hx, y: hy, vx: hvx, vy: hvy, hitCooldown: cd };
      });
      hazardsRef.current = nextHazards;

      // 3. 쓰레기 밀어내기 + 돌풍 물리 & 쓰레받기 골인
      const sweepPower = isDash ? 1.55 : 1.15;
      const activeWind = windRef.current;
      const nextDebris: Debris[] = [];
      for (const d of debrisRef.current) {
        let nx = d.x;
        let ny = d.y;
        let nvx = d.vx;
        let nvy = d.vy;

        const dx = nx - cat.x;
        const dy = ny - cat.y;
        const dist = Math.hypot(dx, dy);
        const pushR = CAT_R + d.r + 12;

        if (dist < pushR && dist > 0.01) {
          const ux = dx / dist;
          const uy = dy / dist;
          const pushStrength = (pushR - dist) * 16 * sweepPower;
          nvx += ux * pushStrength + cat.vx * 0.25;
          nvy += uy * pushStrength + cat.vy * 0.25;
        }

        if (activeWind) {
          const windScale =
            d.kind === "leaf" ? 1.35 : d.kind === "fur" ? 1.0 : 0.75;
          nvx += activeWind.vx * windScale * dt;
          nvy += activeWind.vy * windScale * dt;
        }

        nvx *= Math.pow(0.08, dt);
        nvy *= Math.pow(0.08, dt);
        nx += nvx * dt;
        ny += nvy * dt;

        if (nx < d.r + 4) {
          nx = d.r + 4;
          nvx = Math.abs(nvx) * 0.55;
        } else if (nx > W - d.r - 4) {
          nx = W - d.r - 4;
          nvx = -Math.abs(nvx) * 0.55;
        }
        if (ny < d.r + 4) {
          ny = d.r + 4;
          nvy = Math.abs(nvy) * 0.55;
        } else if (ny > H - d.r - 4) {
          ny = H - d.r - 4;
          nvy = -Math.abs(nvy) * 0.55;
        }

        const inBin =
          nx >= BIN.x &&
          nx <= BIN.x + BIN.w &&
          ny >= BIN.y &&
          ny <= BIN.y + BIN.h;

        if (inBin) {
          comboRef.current += 1;
          comboTimerRef.current = 2.6;
          cleanedRef.current += 1;
          const bonus = (comboRef.current - 1) * 20;
          const gained = d.points + bonus;
          scoreRef.current += gained;
          setScore(scoreRef.current);
          setCombo(comboRef.current);
          setCleaned(cleanedRef.current);
          pushPopup(nx, ny - 10, `+${gained}`, true);
          playTone(
            720 + Math.min(340, comboRef.current * 45),
            0.08,
            "triangle",
            0.11,
          );
        } else {
          nextDebris.push({
            ...d,
            x: nx,
            y: ny,
            vx: nvx,
            vy: nvy,
            angle: d.angle + (nvx + nvy) * 0.08 * dt,
          });
        }
      }

      if (nextDebris.length <= 3) {
        const wave = createDebrisWave(nextIdRef.current, 7);
        nextIdRef.current += 7;
        nextDebris.push(...wave);
      }

      catRef.current = cat;
      debrisRef.current = nextDebris;
      setCatPos({ x: cat.x, y: cat.y, facing: cat.facing });
      setHazards(nextHazards);
      setDebris(nextDebris);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, playTone, pushPopup]);

  const handlePointer = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (phase !== "play" || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * W;
      const y = ((e.clientY - rect.top) / rect.height) * H;
      pointerRef.current = { x, y, active: true };
    },
    [phase],
  );

  const stageLabel =
    timeLeft <= 15
      ? "3단계 · 이동+돌풍"
      : timeLeft <= 30
        ? "2단계 · 이동 방해물"
        : "1단계 · 기본";

  return (
    <div className="flex w-full flex-col items-center justify-center gap-2 overflow-hidden h-[calc(100dvh-100px)] px-3 select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[390px] items-center justify-between rounded-2xl bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-xs ring-1 ring-amber-200">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-indigo-600">{score}점</span>
        <span className="text-xs font-extrabold text-pink-600">
          {combo > 1 ? `${combo} COMBO` : `최고 ${Math.max(best, score)}`}
        </span>
        <button
          type="button"
          onClick={() => setSoundOn((p) => !p)}
          className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-extrabold text-slate-700"
        >
          {soundOn ? "소리 ON" : "소리 OFF"}
        </button>
      </div>

      {/* 한 줄 룰 & 난이도 안내 */}
      <div className="flex w-full max-w-[390px] items-center justify-between gap-2 rounded-xl bg-amber-950/90 px-3 py-1.5 text-[11px] font-bold text-amber-100">
        <span className="truncate">마우스/WASD 이동 · 쓰레받기로 골인</span>
        <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300">
          {stageLabel}
        </span>
      </div>

      {/* 중앙 게임 스테이지 */}
      <div className="relative w-full max-w-[390px] overflow-hidden rounded-3xl border-2 border-slate-900/15 bg-[#FEF9EC] shadow-lg">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === "mouse") handlePointer(e);
          }}
          onPointerDown={handlePointer}
          className="block h-auto w-full touch-none cursor-crosshair"
        >
          <defs>
            <pattern
              id="woodTile"
              width="36"
              height="36"
              patternUnits="userSpaceOnUse"
            >
              <rect width="36" height="36" fill="#FEF9EC" />
              <path
                d="M0 36 H36 M36 0 V36"
                stroke="#FDE68A"
                strokeWidth="1"
                opacity="0.6"
              />
            </pattern>
          </defs>
          <rect width={W} height={H} fill="url(#woodTile)" />

          {/* 돌풍 스트림 오버레이 */}
          {wind && (
            <g
              stroke="#38BDF8"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.5"
            >
              <path
                d="M310 68 Q220 56 120 74"
                fill="none"
                strokeDasharray="10 8"
              />
              <path
                d="M335 162 Q225 148 95 178"
                fill="none"
                strokeDasharray="14 10"
              />
              <path
                d="M295 245 Q195 232 82 260"
                fill="none"
                strokeDasharray="12 9"
              />
            </g>
          )}

          {/* 쓰레받기 구역 */}
          <g>
            <rect
              x={BIN.x}
              y={BIN.y}
              width={BIN.w}
              height={BIN.h}
              rx="14"
              fill="#D1FAE5"
              stroke="#059669"
              strokeWidth="3"
              strokeDasharray="6 4"
            />
            <path
              d={`M${BIN.x + 22} ${BIN.y + 52} L${BIN.x + 44} ${BIN.y + 26} L${BIN.x + 66} ${BIN.y + 52} Z`}
              fill="#10B981"
              opacity="0.35"
            />
            <text
              x={BIN.x + BIN.w / 2}
              y={BIN.y + 68}
              textAnchor="middle"
              fontSize="12"
              fontWeight="900"
              fill="#047857"
            >
              쓰레받기
            </text>
          </g>

          {/* 방해물: 오이 · 깨진 컵 */}
          {hazards.map((h) => (
            <g key={h.id} transform={`translate(${h.x}, ${h.y})`}>
              {h.kind === "cucumber" ? (
                <g transform="rotate(-18)">
                  <rect
                    x="-17"
                    y="-7.5"
                    width="34"
                    height="15"
                    rx="7.5"
                    fill="#4ADE80"
                    stroke="#14532D"
                    strokeWidth="2.2"
                  />
                  <circle cx="-7" cy="-2" r="1.6" fill="#14532D" />
                  <circle cx="5" cy="2" r="1.6" fill="#14532D" />
                </g>
              ) : (
                <g>
                  <path
                    d="M-10 -10 L10 -10 L7 10 L-7 10 Z"
                    fill="#E0F2FE"
                    stroke="#0369A1"
                    strokeWidth="2"
                  />
                  <path
                    d="M-5 -10 L0 -2 L4 -10"
                    fill="none"
                    stroke="#E11D48"
                    strokeWidth="2"
                  />
                </g>
              )}
            </g>
          ))}

          {/* 먼지 · 털뭉치 · 낙엽 */}
          {debris.map((d) => (
            <g
              key={d.id}
              transform={`translate(${d.x}, ${d.y}) rotate(${d.angle})`}
            >
              {d.kind === "fur" && (
                <circle
                  r={d.r}
                  fill="#CBD5E1"
                  stroke="#475569"
                  strokeWidth="1.8"
                  strokeDasharray="3 2"
                />
              )}
              {d.kind === "leaf" && (
                <path
                  d={`M-${d.r} 0 Q0 -${d.r * 1.1} ${d.r} 0 Q0 ${d.r * 1.1} -${d.r} 0 Z`}
                  fill="#FB923C"
                  stroke="#9A3412"
                  strokeWidth="1.8"
                />
              )}
              {d.kind === "dust" && (
                <circle
                  r={d.r}
                  fill="#A8A29E"
                  stroke="#44403C"
                  strokeWidth="1.5"
                  opacity="0.9"
                />
              )}
            </g>
          ))}

          {/* 청소 고양이 + 빗자루 */}
          <g
            transform={`translate(${catPos.x}, ${catPos.y}) scale(${catPos.facing}, 1)`}
          >
            <line
              x1="-2"
              y1="6"
              x2="22"
              y2="14"
              stroke="#92400E"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M18 9 L28 12 L25 22 L15 18 Z"
              fill="#FDE047"
              stroke="#78350F"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M-12 -8 L-10 -21 L-2 -12 Z"
              fill="#FDBA74"
              stroke="#7C2D12"
              strokeWidth="2"
            />
            <path
              d="M12 -8 L10 -21 L2 -12 Z"
              fill="#FDBA74"
              stroke="#7C2D12"
              strokeWidth="2"
            />
            <circle r="15" fill="#FDBA74" stroke="#7C2D12" strokeWidth="2.4" />
            <circle cx="-5" cy="-2" r="2.2" fill="#1E1B4B" />
            <circle cx="5" cy="-2" r="2.2" fill="#1E1B4B" />
            <circle cx="0" cy="3" r="2" fill="#FB7185" />
            {dashing && (
              <circle
                r="22"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeDasharray="4 4"
                opacity="0.7"
              />
            )}
          </g>

          {/* 팝업 */}
          {popups.map((pop) => (
            <text
              key={pop.id}
              x={pop.x}
              y={pop.y}
              textAnchor="middle"
              fontSize="13"
              fontWeight="900"
              fill={pop.good ? "#059669" : "#E11D48"}
            >
              {pop.text}
            </text>
          ))}
        </svg>

        {wind && phase === "play" && (
          <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-sky-950/85 px-3 py-1 text-[11px] font-black text-sky-200 shadow-sm">
            {wind.label}
          </div>
        )}

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/80 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black">
              {phase === "title" ? "냥 빗자루 청소" : "청소 마감!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "30초부터 오이·깨진 컵이 움직이고, 15초부터는 돌풍이 붑니다! 쓰레받기로 몰아넣으세요."
                : `최종 ${score}점 · 청소 ${cleaned}개 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              {phase === "title" ? "▶ 청소 시작" : "↻ 다시 도전 (R)"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
