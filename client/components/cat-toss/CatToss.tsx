"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";

type Projectile = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: "churu" | "bread";
  angle: number;
};

type Basket = {
  x: number;
  y: number;
  w: number;
  vx: number;
  coat: "cheese" | "black" | "calico";
  points: number;
};

type Popup = {
  id: number;
  x: number;
  y: number;
  text: string;
  good: boolean;
};

const W = 360;
const H = 340;
const LAUNCH_X = 54;
const LAUNCH_Y = 278;
const GRAVITY = 520;
const ROUND_SEC = 40;
const STORAGE_KEY = "cat_toss_best";

const COAT_STYLE = {
  cheese: { body: "#FDBA74", stroke: "#7C2D12", rim: "#EA580C" },
  black: { body: "#334155", stroke: "#020617", rim: "#64748B" },
  calico: { body: "#FFFBEB", stroke: "#451A03", rim: "#FB7185" },
} as const;

export default function CatToss() {
  const [phase, setPhase] = useState<Phase>("title");
  const [angleDeg, setAngleDeg] = useState(46); // 20 ~ 72
  const [power, setPower] = useState(74); // 45 ~ 100
  const [aiming, setAiming] = useState(false);
  const [releaseToFire, setReleaseToFire] = useState(true);
  const [proj, setProj] = useState<Projectile | null>(null);
  const [basket, setBasket] = useState<Basket>({
    x: 265,
    y: 205,
    w: 66,
    vx: 68,
    coat: "cheese",
    points: 120,
  });
  const [popups, setPopups] = useState<Popup[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [soundOn, setSoundOn] = useState(true);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const projRef = useRef<Projectile | null>(null);
  const basketRef = useRef<Basket>(basket);
  const aimRef = useRef({ angleDeg: 46, power: 74 });
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const popupIdRef = useRef(1);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    aimRef.current = { angleDeg, power };
  }, [angleDeg, power]);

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

  const pushPopup = useCallback(
    (x: number, y: number, text: string, good: boolean) => {
      const id = popupIdRef.current++;
      setPopups((prev) => [...prev, { id, x, y, text, good }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, 850);
    },
    [],
  );

  const rollBasket = useCallback((currentScore: number): Basket => {
    const coats: Basket["coat"][] = ["cheese", "black", "calico"];
    const coat = coats[Math.floor(Math.random() * coats.length)];
    const y = 128 + Math.random() * 112;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const speed = 56 + Math.min(85, currentScore * 0.08) + Math.random() * 24;
    const w = coat === "calico" ? 56 : 66;
    const points = coat === "calico" ? 200 : coat === "black" ? 150 : 120;
    return {
      x: 195 + Math.random() * 110,
      y,
      w,
      vx: dir * speed,
      coat,
      points,
    };
  }, []);

  const startGame = useCallback(() => {
    const initial = rollBasket(0);
    projRef.current = null;
    basketRef.current = initial;
    scoreRef.current = 0;
    comboRef.current = 0;
    dragStartRef.current = null;

    setProj(null);
    setBasket(initial);
    setPopups([]);
    setScore(0);
    setCombo(0);
    setTimeLeft(ROUND_SEC);
    setAiming(false);
    setPhase("play");
    playTone(587.33, 0.09, "triangle", 0.12);
  }, [playTone, rollBasket]);

  const fire = useCallback(() => {
    if (phase !== "play" || projRef.current) return;
    const { angleDeg: curAngle, power: curPower } = aimRef.current;
    const rad = (curAngle * Math.PI) / 180;
    const speed = curPower * 5.6;
    const nextProj: Projectile = {
      x: LAUNCH_X,
      y: LAUNCH_Y,
      vx: Math.cos(rad) * speed,
      vy: -Math.sin(rad) * speed,
      kind: Math.random() < 0.5 ? "churu" : "bread",
      angle: -curAngle,
    };
    projRef.current = nextProj;
    setProj(nextProj);
    setAiming(false);
    dragStartRef.current = null;
    playTone(460, 0.07, "sine", 0.1);
  }, [phase, playTone]);

  const updateAimFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const svgX = ((clientX - rect.left) / rect.width) * W;
      const svgY = ((clientY - rect.top) / rect.height) * H;

      const dx = Math.max(12, svgX - LAUNCH_X);
      const dy = Math.max(8, LAUNCH_Y - svgY);

      const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const clampedAngle = Math.max(20, Math.min(72, Math.round(deg)));

      const dist = Math.hypot(dx, dy);
      const rawPower = 45 + (dist / 260) * 55;
      const clampedPower = Math.max(45, Math.min(100, Math.round(rawPower)));

      aimRef.current = { angleDeg: clampedAngle, power: clampedPower };
      setAngleDeg(clampedAngle);
      setPower(clampedPower);
    },
    [],
  );

  // 키보드 조작
  useEffect(() => {
    if (phase !== "play") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        setAngleDeg((a) => Math.min(72, a + 3));
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        setAngleDeg((a) => Math.max(20, a - 3));
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        setPower((p) => Math.min(100, p + 4));
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        setPower((p) => Math.max(45, p - 4));
      } else if (e.code === "Space" || e.key === "Enter") {
        if (e.repeat) return;
        e.preventDefault();
        fire();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, fire]);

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

      const b = { ...basketRef.current };
      b.x += b.vx * dt;
      const halfW = b.w / 2;
      if (b.x - halfW < 150) {
        b.x = 150 + halfW;
        b.vx = Math.abs(b.vx);
      } else if (b.x + halfW > W - 18) {
        b.x = W - 18 - halfW;
        b.vx = -Math.abs(b.vx);
      }
      basketRef.current = b;
      setBasket(b);

      const p = projRef.current;
      if (p) {
        const next: Projectile = {
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          vy: p.vy + GRAVITY * dt,
          angle: p.angle + 380 * dt,
        };

        const hitX = Math.abs(next.x - b.x) <= halfW * 0.72;
        const hitY = Math.abs(next.y - b.y) <= 16 && next.vy > 0;

        if (hitX && hitY) {
          const nextCombo = comboRef.current + 1;
          comboRef.current = nextCombo;
          setCombo(nextCombo);

          const bonus = (nextCombo - 1) * 25;
          const gained = b.points + bonus;
          scoreRef.current += gained;
          setScore(scoreRef.current);

          pushPopup(b.x, b.y - 26, `+${gained}`, true);
          playTone(760 + Math.min(360, nextCombo * 45), 0.1, "triangle", 0.13);

          projRef.current = null;
          setProj(null);

          const freshBasket = rollBasket(scoreRef.current);
          basketRef.current = freshBasket;
          setBasket(freshBasket);
        } else if (next.x > W + 24 || next.y > H + 24) {
          comboRef.current = 0;
          setCombo(0);
          pushPopup(
            Math.min(W - 40, Math.max(40, next.x)),
            H - 28,
            "MISS",
            false,
          );
          playTone(190, 0.1, "sawtooth", 0.08);
          projRef.current = null;
          setProj(null);
        } else {
          projRef.current = next;
          setProj(next);
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, playTone, pushPopup, rollBasket]);

  const previewDots = (() => {
    if (proj) return [];
    const rad = (angleDeg * Math.PI) / 180;
    const speed = power * 5.6;
    const vx = Math.cos(rad) * speed;
    const vy = -Math.sin(rad) * speed;
    return [0.12, 0.24, 0.36, 0.48, 0.6].map((t) => ({
      x: LAUNCH_X + vx * t,
      y: LAUNCH_Y + vy * t + 0.5 * GRAVITY * t * t,
    }));
  })();

  const coat = COAT_STYLE[basket.coat];
  const aimRad = (angleDeg * Math.PI) / 180;
  const aimLen = 28 + (power - 45) * 0.55;
  const aimTipX = LAUNCH_X + Math.cos(aimRad) * aimLen;
  const aimTipY = LAUNCH_Y - Math.sin(aimRad) * aimLen;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 overflow-hidden bg-amber-50/60 px-3 select-none">
      {/* HUD */}
      <div className="flex h-[76px] w-full max-w-[400px] items-center justify-between rounded-2xl bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-xs ring-1 ring-amber-200">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-indigo-600">{score}점</span>
        <span className="text-pink-600">
          {combo > 0 ? `${combo} COMBO` : `최고 ${Math.max(best, score)}`}
        </span>
        <button
          type="button"
          onClick={() => setSoundOn((p) => !p)}
          className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-extrabold text-slate-700"
        >
          {soundOn ? "소리 ON" : "소리 OFF"}
        </button>
      </div>

      {/* 중앙 스테이지 */}
      <div className="relative w-full max-w-[400px] overflow-hidden rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-sky-100 via-amber-50 to-orange-100 shadow-lg">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full touch-none cursor-crosshair"
          onPointerDown={(e) => {
            if (phase !== "play" || projRef.current) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragStartRef.current = { x: e.clientX, y: e.clientY };
            setAiming(true);
            updateAimFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!aiming || phase !== "play" || projRef.current) return;
            updateAimFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            const start = dragStartRef.current;
            dragStartRef.current = null;
            if (!aiming) return;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            setAiming(false);

            const moved = start
              ? Math.hypot(e.clientX - start.x, e.clientY - start.y)
              : 0;

            if (
              releaseToFire &&
              moved >= 8 &&
              phase === "play" &&
              !projRef.current
            ) {
              fire();
            }
          }}
          onPointerCancel={() => {
            dragStartRef.current = null;
            setAiming(false);
          }}
        >
          <rect x="0" y={H - 26} width={W} height="26" fill="#FDE68A" />

          {phase === "play" && !proj && (
            <line
              x1={LAUNCH_X}
              y1={LAUNCH_Y}
              x2={aimTipX}
              y2={aimTipY}
              stroke={aiming ? "#FF3D9A" : "#6D3DF5"}
              strokeWidth={aiming ? 3 : 2}
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
          )}

          {phase === "play" &&
            previewDots.map((d, idx) => (
              <circle
                key={idx}
                cx={d.x}
                cy={d.y}
                r={3.2 - idx * 0.4}
                fill="#6D3DF5"
                opacity={0.65 - idx * 0.1}
              />
            ))}

          <g transform={`translate(${LAUNCH_X}, ${LAUNCH_Y})`}>
            <path
              d="M-16 -10 L-12 -24 L-3 -14 Z"
              fill="#FDBA74"
              stroke="#7C2D12"
              strokeWidth="2"
            />
            <path
              d="M16 -10 L12 -24 L3 -14 Z"
              fill="#FDBA74"
              stroke="#7C2D12"
              strokeWidth="2"
            />
            <circle r="19" fill="#FDBA74" stroke="#7C2D12" strokeWidth="2.4" />
            <circle cx="-6" cy="-2" r="2.4" fill="#1E1B4B" />
            <circle cx="6" cy="-2" r="2.4" fill="#1E1B4B" />
            <circle cx="0" cy="4" r="2.3" fill="#FB7185" />
          </g>

          <g transform={`translate(${basket.x}, ${basket.y})`}>
            <path
              d={`M${-basket.w / 2} -6 L${basket.w / 2} -6 L${basket.w / 2 - 8} 18 L${-basket.w / 2 + 8} 18 Z`}
              fill={coat.body}
              stroke={coat.stroke}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <rect
              x={-basket.w / 2 - 3}
              y="-11"
              width={basket.w + 6}
              height="7"
              rx="3"
              fill={coat.rim}
              stroke={coat.stroke}
              strokeWidth="2"
            />
          </g>

          {proj && (
            <g
              transform={`translate(${proj.x}, ${proj.y}) rotate(${proj.angle})`}
            >
              {proj.kind === "churu" ? (
                <rect
                  x="-15"
                  y="-6"
                  width="30"
                  height="12"
                  rx="4"
                  fill="#FB7185"
                  stroke="#881337"
                  strokeWidth="2"
                />
              ) : (
                <path
                  d="M-13 0 C-13 -9, 3 -10, 9 -3 L16 -9 L13 0 L16 9 L9 3 C3 10, -13 9, -13 0 Z"
                  fill="#F59E0B"
                  stroke="#7C2D12"
                  strokeWidth="2"
                />
              )}
            </g>
          )}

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

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/78 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black">
              {phase === "title" ? "냥 츄르 던지기" : "라운드 종료!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "화면을 드래그해서 떼면 바로 발사됩니다. 슬라이더와 Space키도 지원해요!"
                : `최종 ${score}점 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="touch-manipulation rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300"
            >
              {phase === "title" ? "▶ 던지기 시작" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      {/* 컨트롤 */}
      <div className="flex w-full max-w-[400px] flex-col gap-2 rounded-2xl bg-white p-3 shadow-xs ring-1 ring-amber-200">
        <div className="grid grid-cols-2 gap-3 text-xs font-bold text-slate-700">
          <label className="flex flex-col gap-1">
            <span>각도 {angleDeg}°</span>
            <input
              type="range"
              min={20}
              max={72}
              value={angleDeg}
              onChange={(e) => setAngleDeg(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span>파워 {power}%</span>
            <input
              type="range"
              min={45}
              max={100}
              value={power}
              onChange={(e) => setPower(Number(e.target.value))}
            />
          </label>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700">
          <span>마우스/터치 떼면 바로 발사</span>
          <input
            type="checkbox"
            checked={releaseToFire}
            onChange={(e) => setReleaseToFire(e.target.checked)}
            className="h-3.5 w-3.5 accent-indigo-600"
          />
        </label>

        <button
          type="button"
          disabled={phase !== "play" || Boolean(proj)}
          onClick={fire}
          className="w-full touch-manipulation rounded-2xl border-2 border-indigo-700 bg-indigo-600 py-3 text-sm font-black text-white transition active:scale-95 disabled:opacity-50"
        >
          {proj ? "날아가는 중..." : "🚀 던지기 (Space / 드래그)"}
        </button>
      </div>
    </div>
  );
}
