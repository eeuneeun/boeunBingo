"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Bumper = {
  id: number;
  x: number; // % (0 ~ 100)
  y: number; // % (0 ~ 100)
  r: number; // % 반지름
  emoji: string;
  pts: number;
  colorClass: string;
  ringColor: string;
};

type FlipperSpark = {
  id: number;
  dx: number;
  dy: number;
  glyph: string;
  color: string;
  scale: number;
};

type FlipperBurst = {
  id: number;
  x: number; // %
  y: number; // %
  sparks: FlipperSpark[];
};

type BumperWave = {
  id: number;
  x: number; // %
  y: number; // %
  size: number; // % (지름)
  color: string;
};

const BUMPERS: Bumper[] = [
  {
    id: 1,
    x: 26,
    y: 20,
    r: 7.5,
    emoji: "🐟",
    pts: 30,
    colorClass: "bg-pink-300 border-pink-700",
    ringColor: "#F472B6",
  },
  {
    id: 2,
    x: 74,
    y: 20,
    r: 7.5,
    emoji: "🍣",
    pts: 30,
    colorClass: "bg-amber-300 border-amber-700",
    ringColor: "#FBBF24",
  },
  {
    id: 3,
    x: 50,
    y: 36,
    r: 8.5,
    emoji: "⭐",
    pts: 50,
    colorClass: "bg-sky-300 border-sky-700",
    ringColor: "#38BDF8",
  },
  {
    id: 4,
    x: 24,
    y: 52,
    r: 6.5,
    emoji: "🧶",
    pts: 20,
    colorClass: "bg-violet-300 border-violet-700",
    ringColor: "#A78BFA",
  },
  {
    id: 5,
    x: 76,
    y: 52,
    r: 6.5,
    emoji: "🧀",
    pts: 20,
    colorClass: "bg-emerald-300 border-emerald-700",
    ringColor: "#34D399",
  },
  {
    id: 6,
    x: 50,
    y: 66,
    r: 6.5,
    emoji: "🐾",
    pts: 40,
    colorClass: "bg-rose-300 border-rose-700",
    ringColor: "#FB7185",
  },
];

const GRAVITY = 0.032;
const BALL_R = 2.6;
const FLIPPER_Y = 86;

// 핀(플리퍼) 가로 범위 (%): 왼쪽 6~47%, 오른쪽 53~94% (나머지 영역은 FAIL 구간)
const LEFT_PIN_MIN = 3;
const LEFT_PIN_MAX = 44;
const RIGHT_PIN_MIN = 56;
const RIGHT_PIN_MAX = 97;

const SPARK_GLYPHS = ["✨", "⭐", "💛", "💖"];
const SPARK_COLORS = ["#FACC15", "#F472B6", "#38BDF8", "#A78BFA"];

function createFlipperSparks(baseId: number, powered: boolean): FlipperSpark[] {
  const count = powered ? 10 : 6;
  const maxRadius = powered ? 48 : 28;
  return Array.from({ length: count }, (_, idx) => {
    const angle =
      -Math.PI * 0.92 + (Math.PI * 0.84 * idx) / Math.max(1, count - 1);
    const radius = maxRadius * (0.65 + (idx % 3) * 0.18);
    return {
      id: baseId * 100 + idx,
      dx: Math.round(Math.cos(angle) * radius),
      dy: Math.round(Math.sin(angle) * radius) - (powered ? 8 : 2),
      glyph: SPARK_GLYPHS[idx % SPARK_GLYPHS.length],
      color: SPARK_COLORS[idx % SPARK_COLORS.length],
      scale: powered ? 1.15 : 0.88,
    };
  });
}

export default function CatPinball() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [hp, setHp] = useState(3);
  const [combo, setCombo] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [failMsg, setFailMsg] = useState("");

  const [ball, setBall] = useState({ x: 50, y: 14 });
  const [leftFlip, setLeftFlip] = useState(false);
  const [rightFlip, setRightFlip] = useState(false);
  const [hitBumperId, setHitBumperId] = useState<number | null>(null);
  const [bursts, setBursts] = useState<FlipperBurst[]>([]);
  const [waves, setWaves] = useState<BumperWave[]>([]);

  const ballRef = useRef({ x: 50, y: 14, vx: 0.48, vy: -0.25 });
  const leftFlipRef = useRef(false);
  const rightFlipRef = useRef(false);
  const hpRef = useRef(3);
  const comboRef = useRef(0);
  const scoreRef = useRef(0);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const burstIdRef = useRef(1);
  const waveIdRef = useRef(1);

  useEffect(() => {
    const saved = localStorage.getItem("cat_pinball_best");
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
      gainPeak = 0.14,
    ) => {
      if (!soundOnRef.current || typeof window === "undefined") return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }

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
        // 오디오 재생 불가 환경 무시
      }
    },
    [],
  );

  const flashFail = useCallback((msg: string) => {
    setFailMsg(msg);
    setTimeout(() => {
      setFailMsg((prev) => (prev === msg ? "" : prev));
    }, 800);
  }, []);

  const spawnFlipperBurst = useCallback(
    (x: number, y: number, powered: boolean) => {
      const id = burstIdRef.current++;
      const item: FlipperBurst = {
        id,
        x,
        y,
        sparks: createFlipperSparks(id, powered),
      };
      setBursts((prev) => [...prev.slice(-8), item]);
      setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 520);
    },
    [],
  );

  const spawnBumperWave = useCallback((bmp: Bumper) => {
    const id = waveIdRef.current++;
    const wave: BumperWave = {
      id,
      x: bmp.x,
      y: bmp.y,
      size: bmp.r * 2,
      color: bmp.ringColor,
    };
    setWaves((prev) => [...prev.slice(-8), wave]);
    setTimeout(() => {
      setWaves((prev) => prev.filter((w) => w.id !== id));
    }, 460);
  }, []);

  const saveBest = useCallback((val: number) => {
    setBest((prev) => {
      const next = Math.max(prev, val);
      localStorage.setItem("cat_pinball_best", String(next));
      return next;
    });
  }, []);

  const launchBall = useCallback((initialComboReset = true) => {
    const dir = Math.random() > 0.5 ? 1 : -1;
    ballRef.current = { x: 50, y: 12, vx: dir * 0.54, vy: -0.1 };
    setBall({ x: 50, y: 12 });
    if (initialComboReset) {
      comboRef.current = 0;
      setCombo(0);
    }
  }, []);

  const startGame = useCallback(() => {
    hpRef.current = 3;
    comboRef.current = 0;
    scoreRef.current = 0;
    leftFlipRef.current = false;
    rightFlipRef.current = false;

    setHp(3);
    setCombo(0);
    setScore(0);
    setFailMsg("");
    setLeftFlip(false);
    setRightFlip(false);
    setHitBumperId(null);
    setBursts([]);
    setWaves([]);
    launchBall(true);
    setPhase("play");
    playTone(523.25, 0.09, "triangle", 0.14);
  }, [launchBall, playTone]);

  const setLeft = useCallback(
    (pressed: boolean) => {
      leftFlipRef.current = pressed;
      setLeftFlip(pressed);
      if (pressed && phase === "play") {
        playTone(350, 0.05, "sine", 0.09);
      }
    },
    [phase, playTone],
  );

  const setRight = useCallback(
    (pressed: boolean) => {
      rightFlipRef.current = pressed;
      setRightFlip(pressed);
      if (pressed && phase === "play") {
        playTone(390, 0.05, "sine", 0.09);
      }
    },
    [phase, playTone],
  );

  // 핀볼 물리 루프
  useEffect(() => {
    if (phase !== "play") return;

    let raf = 0;
    let last = performance.now();

    const triggerFail = () => {
      comboRef.current = 0;
      setCombo(0);
      hpRef.current = Math.max(0, hpRef.current - 1);
      setHp(hpRef.current);
      flashFail("FAIL! 체력 -1");

      if (hpRef.current <= 0) {
        saveBest(scoreRef.current);
        setPhase("over");
        playTone(210, 0.2, "sawtooth", 0.12);
        return true;
      }

      playTone(240, 0.14, "sawtooth", 0.1);
      launchBall(false);
      return false;
    };

    const tick = (now: number) => {
      const dt = Math.min(35, now - last) / 16.67;
      last = now;

      const b = ballRef.current;
      let nx = b.x + b.vx * dt;
      let ny = b.y + b.vy * dt;
      let nvx = b.vx;
      let nvy = b.vy + GRAVITY * dt;

      // 좌우 벽 & 천장 반사
      if (nx <= BALL_R + 1) {
        nx = BALL_R + 1;
        nvx = Math.abs(nvx) * 0.96;
        playTone(260, 0.04, "sine", 0.07);
      } else if (nx >= 99 - BALL_R) {
        nx = 99 - BALL_R;
        nvx = -Math.abs(nvx) * 0.96;
        playTone(260, 0.04, "sine", 0.07);
      }

      if (ny <= BALL_R + 1.5) {
        ny = BALL_R + 1.5;
        nvy = Math.abs(nvy) * 0.92;
        playTone(310, 0.04, "sine", 0.07);
      }

      // 범퍼 충돌 체크 + 링 파동 이펙트
      for (const bmp of BUMPERS) {
        const dx = nx - bmp.x;
        const dy = ny - bmp.y;
        const dist = Math.hypot(dx, dy);
        const minDist = BALL_R + bmp.r;

        if (dist < minDist && dist > 0.001) {
          const ux = dx / dist;
          const uy = dy / dist;
          nx = bmp.x + ux * (minDist + 0.4);
          ny = bmp.y + uy * (minDist + 0.4);

          const speed = Math.max(
            1.2,
            Math.min(1.9, Math.hypot(nvx, nvy) * 1.12),
          );
          nvx = ux * speed;
          nvy = uy * speed;

          comboRef.current += 1;
          const nextCombo = comboRef.current;
          setCombo(nextCombo);

          const gained = bmp.pts + Math.floor(nextCombo / 3) * 10;
          scoreRef.current += gained;
          setScore(scoreRef.current);

          setHitBumperId(bmp.id);
          spawnBumperWave(bmp);
          setTimeout(() => {
            setHitBumperId((cur) => (cur === bmp.id ? null : cur));
          }, 160);

          playTone(
            Math.min(1040, 480 + nextCombo * 45),
            0.09,
            "triangle",
            0.16,
          );
          break;
        }
      }

      // 왼쪽 긴 핀 판정 (x: LEFT_PIN_MIN ~ LEFT_PIN_MAX)
      if (
        nvy > 0 &&
        ny >= FLIPPER_Y - 3.5 &&
        ny <= FLIPPER_Y + 4 &&
        nx >= LEFT_PIN_MIN &&
        nx <= LEFT_PIN_MAX
      ) {
        ny = FLIPPER_Y - 3.7;
        const powered = leftFlipRef.current;
        nvy = powered ? -2.35 : -1.5;
        nvx = Math.max(-1.45, Math.min(1.45, (nx - 26) * 0.05 + 0.42));
        spawnFlipperBurst(nx, ny, powered);
        playTone(powered ? 620 : 420, 0.08, "triangle", 0.14);
      }
      // 오른쪽 긴 핀 판정 (x: RIGHT_PIN_MIN ~ RIGHT_PIN_MAX)
      else if (
        nvy > 0 &&
        ny >= FLIPPER_Y - 3.5 &&
        ny <= FLIPPER_Y + 4 &&
        nx >= RIGHT_PIN_MIN &&
        nx <= RIGHT_PIN_MAX
      ) {
        ny = FLIPPER_Y - 3.7;
        const powered = rightFlipRef.current;
        nvy = powered ? -2.35 : -1.5;
        nvx = Math.max(-1.45, Math.min(1.45, (nx - 74) * 0.05 - 0.42));
        spawnFlipperBurst(nx, ny, powered);
        playTone(powered ? 660 : 440, 0.08, "triangle", 0.14);
      }
      // 핀을 벗어난 영역으로 내려가면 즉시 FAIL 처리
      else if (nvy > 0 && ny >= FLIPPER_Y + 4) {
        const isOutOfPins =
          nx < LEFT_PIN_MIN ||
          (nx > LEFT_PIN_MAX && nx < RIGHT_PIN_MIN) ||
          nx > RIGHT_PIN_MAX;
        if (isOutOfPins || ny >= 98) {
          const isOver = triggerFail();
          if (isOver) return;
          raf = requestAnimationFrame(tick);
          return;
        }
      }

      ballRef.current = { x: nx, y: ny, vx: nvx, vy: nvy };
      setBall({ x: nx, y: ny });
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [
    phase,
    playTone,
    saveBest,
    launchBall,
    spawnFlipperBurst,
    spawnBumperWave,
    flashFail,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (phase !== "play") {
        if (!e.repeat && (k === "enter" || k === " ")) {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if (k === "a" || k === "arrowleft") {
        e.preventDefault();
        setLeft(true);
      } else if (k === "d" || k === "arrowright") {
        e.preventDefault();
        setRight(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "a" || k === "arrowleft") setLeft(false);
      else if (k === "d" || k === "arrowright") setRight(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [phase, startGame, setLeft, setRight]);

  return (
    <div className="mx-auto flex h-[85dvh] max-h-[85dvh] w-full max-w-md flex-col gap-2 overflow-hidden px-2.5 py-2 sm:gap-2.5 sm:px-3 sm:py-3 select-none">
      {/* 파티클 & 링 파동 애니메이션 */}
      <style>{`
        @keyframes pinballSparkFly {
          0% {
            transform: translate(-50%, -50%) translate(0px, 0px) scale(0.5);
            opacity: 1;
          }
          70% {
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) translate(var(--sx), var(--sy)) scale(var(--sscale));
            opacity: 0;
          }
        }
        @keyframes pinballRingPulse {
          0% {
            transform: translate(-50%, -50%) scale(0.95);
            opacity: 0.95;
          }
          100% {
            transform: translate(-50%, -50%) scale(2.15);
            opacity: 0;
          }
        }
      `}</style>

      {/* 상단 HUD */}
      <div className="flex shrink-0 items-center justify-between rounded-2xl bg-indigo-50 px-3.5 py-2 text-sm font-bold text-slate-800 shadow-xs">
        <span>{"❤️".repeat(hp) || "💔"}</span>
        <span className="text-base text-pink-600">🎱 {score}점</span>
        <span>👑 {best}점</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
          title="효과음 켜기/끄기"
        >
          {soundOn ? "🔊 ON" : "🔇 OFF"}
        </button>
      </div>

      {/* 콤보 & FAIL 안내 */}
      <div className="flex min-h-5 shrink-0 items-center justify-between px-1 text-xs font-extrabold">
        {failMsg ? (
          <span className="text-rose-600">{failMsg}</span>
        ) : (
          <span className="text-slate-500">
            핀을 벗어난 공은 FAIL 처리돼요!
          </span>
        )}
        {combo >= 2 && (
          <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-amber-950">
            🔥 {combo} COMBO
          </span>
        )}
      </div>

      {/* 디바이스 세로 최대 길이 핀볼 보드 스테이지 */}
      <div className="relative min-h-0 w-full flex-1 overflow-hidden rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-indigo-100 via-purple-50 to-pink-100 shadow-md touch-none">
        {/* 범퍼 충돌 링 파동 */}
        {waves.map((w) => (
          <div
            key={w.id}
            className="pointer-events-none absolute rounded-full border-[3px]"
            style={{
              left: `${w.x}%`,
              top: `${w.y}%`,
              width: `${w.size}%`,
              aspectRatio: "1 / 1",
              borderColor: w.color,
              boxShadow: `0 0 12px ${w.color}`,
              animation:
                "pinballRingPulse 440ms cubic-bezier(0.16, 1, 0.3, 1) forwards",
            }}
          />
        ))}

        {/* 범퍼들 */}
        {BUMPERS.map((bmp) => {
          const bumped = hitBumperId === bmp.id;
          return (
            <div
              key={bmp.id}
              className={`pointer-events-none absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-lg sm:text-xl shadow-xs transition-transform duration-100 ${
                bmp.colorClass
              } ${bumped ? "scale-125 ring-4 ring-white" : "scale-100"}`}
              style={{
                left: `${bmp.x}%`,
                top: `${bmp.y}%`,
                width: `${bmp.r * 2}%`,
                aspectRatio: "1 / 1",
              }}
            >
              {bmp.emoji}
            </div>
          );
        })}

        {/* 플리퍼 반짝임 파티클 */}
        {bursts.map((b) => (
          <div
            key={b.id}
            className="pointer-events-none absolute z-30"
            style={{ left: `${b.x}%`, top: `${b.y}%` }}
          >
            {b.sparks.map((sp) => (
              <span
                key={sp.id}
                style={
                  {
                    position: "absolute",
                    fontSize: "0.95rem",
                    lineHeight: 1,
                    color: sp.color,
                    textShadow: "0 0 6px rgba(255,255,255,0.9)",
                    "--sx": `${sp.dx}px`,
                    "--sy": `${sp.dy}px`,
                    "--sscale": String(sp.scale),
                    animation:
                      "pinballSparkFly 480ms cubic-bezier(0.16, 1, 0.3, 1) forwards",
                  } as React.CSSProperties
                }
              >
                {sp.glyph}
              </span>
            ))}
          </div>
        ))}

        {/* 츄르 볼 */}
        <div
          className="pointer-events-none absolute z-20 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-slate-900 bg-white text-xs shadow-xs"
          style={{ left: `${ball.x}%`, top: `${ball.y}%` }}
        >
          🍥
        </div>

        {/* 핀 밖 FAIL 표시 구간 (하단 위험선) */}
        <div
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-2 bg-rose-400/35"
          aria-hidden="true"
        />

        {/* 왼쪽 핀 실제 충돌 영역(히트존) 가이드 */}
        <div
          className="pointer-events-none absolute rounded-xl bg-indigo-400/20"
          style={{
            left: `${LEFT_PIN_MIN}%`,
            width: `${LEFT_PIN_MAX - LEFT_PIN_MIN}%`,
            top: `${FLIPPER_Y - 3.5}%`,
            height: "7.5%",
            backgroundColor: "unset !important",
          }}
          aria-hidden="true"
        />

        {/* 오른쪽 핀 실제 충돌 영역(히트존) 가이드 */}
        <div
          className="pointer-events-none absolute rounded-xl bg-pink-400/20"
          style={{
            left: `${RIGHT_PIN_MIN}%`,
            width: `${RIGHT_PIN_MAX - RIGHT_PIN_MIN}%`,
            top: `${FLIPPER_Y - 3.5}%`,
            height: "7.5%",
            backgroundColor: "unset !important",
          }}
          aria-hidden="true"
        />

        {/* 왼쪽 플리퍼 (실제 판정 영역과 폭·높이 일치) */}
        <div
          className={`pointer-events-none absolute origin-left rounded-full border-2 border-slate-900 bg-indigo-600 shadow-xs transition-transform duration-75 ${
            leftFlip ? "brightness-110" : ""
          }`}
          style={{
            left: `${LEFT_PIN_MIN}%`,
            width: `${LEFT_PIN_MAX - LEFT_PIN_MIN}%`,
            top: `${FLIPPER_Y - 1.75}%`,
            height: "3.5%",
            transform: leftFlip
              ? "translateY(-18%) rotate(-12deg)"
              : "rotate(0deg)",
          }}
        />

        {/* 오른쪽 플리퍼 (실제 판정 영역과 폭·높이 일치) */}
        <div
          className={`pointer-events-none absolute origin-right rounded-full border-2 border-slate-900 bg-pink-500 shadow-xs transition-transform duration-75 ${
            rightFlip ? "brightness-110" : ""
          }`}
          style={{
            left: `${RIGHT_PIN_MIN}%`,
            width: `${RIGHT_PIN_MAX - RIGHT_PIN_MIN}%`,
            top: `${FLIPPER_Y - 1.75}%`,
            height: "3.5%",
            transform: rightFlip
              ? "translateY(-18%) rotate(12deg)"
              : "rotate(0deg)",
          }}
        />

        {/* 시작 / 종료 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-slate-900/60 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "냥 핀볼 랜드!" : "핀볼 게임 종료!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "긴 좌우 플리퍼로 볼을 튕겨 올리고, 핀 밖으로 떨어지지 않게 지켜요!"
                : `최종 점수: ${score}점 (최고 기록: ${best}점)`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-pink-500 px-6 py-3 text-sm font-extrabold text-white shadow-md hover:bg-pink-600 touch-manipulation"
            >
              {phase === "title" ? "▶ 게임 시작" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      {/* 좌우 플리퍼 조작 버튼 */}
      <div className="grid shrink-0 grid-cols-2 gap-2 pb-1">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            setLeft(true);
          }}
          onPointerUp={() => setLeft(false)}
          onPointerLeave={() => setLeft(false)}
          onPointerCancel={() => setLeft(false)}
          className={`rounded-2xl py-4 text-sm font-extrabold transition touch-manipulation ${
            leftFlip
              ? "scale-95 bg-indigo-600 text-white"
              : "bg-slate-200 text-slate-800 hover:bg-slate-300"
          }`}
        >
          ◀ 왼쪽 플리퍼 (A / ←)
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            setRight(true);
          }}
          onPointerUp={() => setRight(false)}
          onPointerLeave={() => setRight(false)}
          onPointerCancel={() => setRight(false)}
          className={`rounded-2xl py-4 text-sm font-extrabold transition touch-manipulation ${
            rightFlip
              ? "scale-95 bg-pink-500 text-white"
              : "bg-slate-200 text-slate-800 hover:bg-slate-300"
          }`}
        >
          오른쪽 플리퍼 (D / →) ▶
        </button>
      </div>
    </div>
  );
}
