"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type Lane = 0 | 1 | 2;
type SignKind = "cat" | "churu" | "bread";

type SignItem = {
  id: number;
  lane: Lane;
  kind: SignKind;
  x: number; // 0 ~ 360
  speed: number;
  dir: 1 | -1;
};

type Burst = {
  id: number;
  lane: Lane;
  x: number;
  label: string;
  good: boolean;
};

const W = 360;
const H = 240;
const GATE_X = 180;
const LANE_Y = [54, 120, 186] as const;
const LANE_KEYS = ["1", "2", "3"] as const;
const ROUND_SEC = 45;
const STORAGE_KEY = "cat_marquee_best";

function SignIcon({ kind }: { kind: SignKind }) {
  if (kind === "cat") {
    return (
      <g>
        <path
          d="M-12 -6 L-10 -18 L-2 -10 Z"
          fill="#FDBA74"
          stroke="#1E1B4B"
          strokeWidth="2"
        />
        <path
          d="M12 -6 L10 -18 L2 -10 Z"
          fill="#FDBA74"
          stroke="#1E1B4B"
          strokeWidth="2"
        />
        <ellipse
          cx="0"
          cy="2"
          rx="14"
          ry="11"
          fill="#FDBA74"
          stroke="#1E1B4B"
          strokeWidth="2.2"
        />
        <circle cx="-5" cy="1" r="2" fill="#1E1B4B" />
        <circle cx="5" cy="1" r="2" fill="#1E1B4B" />
        <circle cx="0" cy="5" r="1.8" fill="#FB7185" />
      </g>
    );
  }
  if (kind === "churu") {
    return (
      <g>
        <rect
          x="-17"
          y="-8"
          width="34"
          height="16"
          rx="5"
          fill="#FB7185"
          stroke="#1E1B4B"
          strokeWidth="2.2"
        />
        <rect
          x="-12"
          y="-4"
          width="20"
          height="8"
          rx="2.5"
          fill="#FFF1F2"
          opacity="0.88"
        />
        <rect
          x="10"
          y="-8"
          width="7"
          height="16"
          rx="2"
          fill="#FDE047"
          stroke="#1E1B4B"
          strokeWidth="1.8"
        />
      </g>
    );
  }
  return (
    <g>
      <path
        d="M-15 0 C-15 -10, 4 -12, 11 -3 L19 -10 L16 0 L19 10 L11 3 C4 12, -15 10, -15 0 Z"
        fill="#F59E0B"
        stroke="#1E1B4B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="-7" cy="-2" r="2" fill="#1E1B4B" />
    </g>
  );
}

export default function CatMarquee() {
  const [phase, setPhase] = useState<Phase>("title");
  const [signs, setSigns] = useState<SignItem[]>([]);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [flashLane, setFlashLane] = useState<Lane | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [soundOn, setSoundOn] = useState(true);

  const signsRef = useRef<SignItem[]>([]);
  const spawnAccRef = useRef([0.5, 1.1, 0.2]);
  const nextIdRef = useRef(1);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const timeLeftRef = useRef(ROUND_SEC);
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

  const pushBurst = useCallback(
    (lane: Lane, x: number, label: string, good: boolean) => {
      const id = nextIdRef.current++;
      setBursts((prev) => [...prev.slice(-8), { id, lane, x, label, good }]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 520);
    },
    [],
  );

  const startGame = useCallback(() => {
    signsRef.current = [];
    spawnAccRef.current = [0.65, 1.15, 0.35];
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    timeLeftRef.current = ROUND_SEC;

    setSigns([]);
    setBursts([]);
    setFlashLane(null);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setTimeLeft(ROUND_SEC);
    setPhase("play");
    playTone(659.25, 0.09, "triangle", 0.12);
  }, [playTone]);

  const cutLane = useCallback(
    (lane: Lane) => {
      if (phase !== "play") return;
      setFlashLane(lane);
      window.setTimeout(() => {
        setFlashLane((cur) => (cur === lane ? null : cur));
      }, 130);

      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < signsRef.current.length; i += 1) {
        const s = signsRef.current[i];
        if (s.lane !== lane) continue;
        const d = Math.abs(s.x - GATE_X);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1 && bestDist <= 38) {
        const target = signsRef.current[bestIdx];
        signsRef.current = signsRef.current.filter((_, idx) => idx !== bestIdx);
        setSigns(signsRef.current);

        const isPerfect = bestDist <= 14;
        const nextCombo = comboRef.current + 1;
        comboRef.current = nextCombo;
        if (nextCombo > maxComboRef.current) {
          maxComboRef.current = nextCombo;
          setMaxCombo(nextCombo);
        }

        const mult = nextCombo >= 10 ? 2 : 1;
        const gained = (isPerfect ? 150 : 90) * mult;
        scoreRef.current += gained;
        setScore(scoreRef.current);
        setCombo(nextCombo);

        pushBurst(
          lane,
          target.x,
          isPerfect ? `PERFECT +${gained}` : `CUT +${gained}`,
          true,
        );
        playTone(
          580 + lane * 120 + (isPerfect ? 220 : 0),
          0.08,
          "triangle",
          0.12,
        );
      } else {
        comboRef.current = 0;
        setCombo(0);
        pushBurst(lane, GATE_X, "MISS", false);
        playTone(185, 0.1, "sawtooth", 0.08);
      }
    },
    [phase, pushBurst, playTone],
  );

  // 키보드 조작
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === "r" || e.key === "R") && phase === "over") {
        e.preventDefault();
        startGame();
        return;
      }
      if (phase !== "play" || e.repeat) return;
      if (e.key === "1" || e.key.toLowerCase() === "d") cutLane(0);
      else if (e.key === "2" || e.key.toLowerCase() === "f") cutLane(1);
      else if (e.key === "3" || e.key.toLowerCase() === "j") cutLane(2);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, cutLane, startGame]);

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

  // 전광판 스크롤 루프
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      const elapsed = ROUND_SEC - timeLeftRef.current;
      const kinds: SignKind[] = ["cat", "churu", "bread"];
      const dirs: (1 | -1)[] = [1, -1, 1];

      const nextSigns: SignItem[] = [];
      for (const s of signsRef.current) {
        const nx = s.x + s.dir * s.speed * dt;
        const escaped = s.dir === 1 ? nx > W + 28 : nx < -28;
        if (escaped) {
          comboRef.current = 0;
          setCombo(0);
          pushBurst(s.lane, GATE_X, "PASS", false);
        } else {
          nextSigns.push({ ...s, x: nx });
        }
      }

      for (let lane = 0 as Lane; lane < 3; lane = (lane + 1) as Lane) {
        spawnAccRef.current[lane] += dt;
        const interval = Math.max(0.95, 1.85 - elapsed * 0.015);
        if (spawnAccRef.current[lane] >= interval) {
          spawnAccRef.current[lane] = 0;
          const dir = dirs[lane];
          nextSigns.push({
            id: nextIdRef.current++,
            lane,
            kind: kinds[(nextIdRef.current + lane) % kinds.length],
            x: dir === 1 ? -22 : W + 22,
            speed: 96 + elapsed * 1.15 + lane * 12,
            dir,
          });
        }
      }

      signsRef.current = nextSigns;
      setSigns(nextSigns);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, pushBurst]);

  const isFever = combo >= 10;

  return (
    <div className="flex w-full flex-col items-center justify-center gap-2.5 overflow-hidden bg-slate-950 px-3 text-white select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[390px] items-center justify-between rounded-2xl bg-slate-900 px-3.5 py-2 text-sm font-bold ring-1 ring-fuchsia-500/35">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-amber-300">{score}점</span>
        <span
          className={isFever ? "text-pink-400 font-black" : "text-cyan-300"}
        >
          {combo} COMBO {isFever ? "2X" : ""}
        </span>
        <button
          type="button"
          onClick={() => setSoundOn((p) => !p)}
          className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-extrabold text-slate-200"
        >
          {soundOn ? "소리 ON" : "소리 OFF"}
        </button>
      </div>

      {/* 중앙 전광판 스테이지 */}
      <div
        className={`relative w-full max-w-[390px] overflow-hidden rounded-3xl border-2 shadow-xl ${
          isFever
            ? "border-pink-400 ring-2 ring-pink-500/40"
            : "border-cyan-400/40"
        }`}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full bg-[#090D24]"
        >
          {/* 판정 게이트 수직 라인 */}
          <rect
            x={GATE_X - 20}
            y="12"
            width="40"
            height={H - 24}
            rx="12"
            fill="#FDE047"
            opacity="0.1"
          />
          <line
            x1={GATE_X}
            y1="10"
            x2={GATE_X}
            y2={H - 10}
            stroke="#FDE047"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />

          {/* 3개 레인 */}
          {LANE_Y.map((y, idx) => {
            const lane = idx as Lane;
            const active = flashLane === lane;
            return (
              <g key={y}>
                <rect
                  x="10"
                  y={y - 26}
                  width={W - 20}
                  height="52"
                  rx="14"
                  fill={active ? "#312E81" : "#11183A"}
                  stroke={active ? "#F472B6" : "#334155"}
                  strokeWidth={active ? "2.4" : "1.4"}
                />
                <circle
                  cx={GATE_X}
                  cy={y}
                  r="22"
                  fill="none"
                  stroke="#FDE047"
                  strokeWidth="2"
                  opacity="0.7"
                />
              </g>
            );
          })}

          {/* 흐르는 간판 아이콘 */}
          {signs.map((s) => (
            <g key={s.id} transform={`translate(${s.x}, ${LANE_Y[s.lane]})`}>
              <SignIcon kind={s.kind} />
            </g>
          ))}

          {/* 판정 버스트 */}
          {bursts.map((b) => (
            <text
              key={b.id}
              x={b.x}
              y={LANE_Y[b.lane] - 28}
              textAnchor="middle"
              fontSize="11"
              fontWeight="900"
              fill={b.good ? "#FDE047" : "#FB7185"}
            >
              {b.label}
            </text>
          ))}
        </svg>

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/84 p-5 text-center backdrop-blur-[2px]">
            <div className="text-xl font-black text-amber-300">
              {phase === "title" ? "냥 야시장 전광판" : "방송 종료!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "1 · 2 · 3 (또는 D · F · J) 키나 패드로 간판이 중앙 게이트에 겹칠 때 컷하세요! 10콤보부터 2배."
                : `최종 ${score}점 · 최대 ${maxCombo}콤보 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              {phase === "title" ? "▶ 전광판 시작" : "↻ 다시 도전 (R)"}
            </button>
          </div>
        )}
      </div>

      {/* 하단 3채널 컷 패드 */}
      <div className="grid w-full max-w-[390px] grid-cols-3 gap-2">
        {LANE_KEYS.map((label, idx) => {
          const lane = idx as Lane;
          const active = flashLane === lane;
          return (
            <button
              key={label}
              type="button"
              disabled={phase !== "play"}
              onPointerDown={() => cutLane(lane)}
              className={`rounded-2xl border-2 py-3.5 text-sm font-black transition active:scale-95 disabled:opacity-50 touch-manipulation ${
                active
                  ? "border-amber-300 bg-fuchsia-600 text-white"
                  : "border-indigo-500/60 bg-slate-900 text-amber-300"
              }`}
            >
              {label} · 컷
            </button>
          );
        })}
      </div>
    </div>
  );
}
