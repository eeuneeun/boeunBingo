"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Brick = {
  id: number;
  x: number; // % 단위
  y: number; // % 단위
  w: number; // % 단위
  h: number; // % 단위
  color: string;
  alive: boolean;
  pts: number;
};

const BRICK_COLORS = [
  { color: "#FF5C8A", pts: 30 },
  { color: "#FFC83D", pts: 25 },
  { color: "#38BDF8", pts: 20 },
  { color: "#A78BFA", pts: 15 },
];

const ROWS = 4;
const COLS = 5;
const PADDLE_W = 24;
const PADDLE_Y = 90;
const BALL_R = 2.2;

function createBricks(): Brick[] {
  const gapX = 2;
  const gapY = 2.2;
  const marginX = 4;
  const topY = 8;
  const w = (100 - marginX * 2 - gapX * (COLS - 1)) / COLS;
  const h = 6.2;

  const list: Brick[] = [];
  let id = 1;
  for (let r = 0; r < ROWS; r++) {
    const theme = BRICK_COLORS[r % BRICK_COLORS.length];
    for (let c = 0; c < COLS; c++) {
      list.push({
        id: id++,
        x: marginX + c * (w + gapX),
        y: topY + r * (h + gapY),
        w,
        h,
        color: theme.color,
        alive: true,
        pts: theme.pts,
      });
    }
  }
  return list;
}

export default function CatBrick() {
  const [phase, setPhase] = useState<"title" | "play" | "won" | "over">(
    "title",
  );
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [hp, setHp] = useState(3);
  const [combo, setCombo] = useState(0);
  const [soundOn, setSoundOn] = useState(true);

  const [paddleX, setPaddleX] = useState(50 - PADDLE_W / 2);
  const [ball, setBall] = useState({ x: 50, y: 78 });
  const [bricks, setBricks] = useState<Brick[]>(() => createBricks());

  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundOnRef = useRef(true);

  const paddleXRef = useRef(50 - PADDLE_W / 2);
  const moveDirRef = useRef<-1 | 0 | 1>(0);
  const ballRef = useRef({ x: 50, y: 78, vx: 0.72, vy: -0.95 });
  const bricksRef = useRef<Brick[]>(bricks);
  const hpRef = useRef(3);
  const comboRef = useRef(0);
  const scoreRef = useRef(0);

  useEffect(() => {
    const saved = localStorage.getItem("cat_brick_best");
    if (saved) setBest(Number(saved) || 0);
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  // Web Audio API로 효과음 재생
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

  const playWinSound = useCallback(() => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => playTone(f, 0.14, "sine", 0.15), i * 85);
    });
  }, [playTone]);

  const playLoseSound = useCallback(() => {
    [320, 250, 190].forEach((f, i) => {
      setTimeout(() => playTone(f, 0.16, "sawtooth", 0.09), i * 95);
    });
  }, [playTone]);

  const saveBest = useCallback((finalScore: number) => {
    setBest((prev) => {
      const next = Math.max(prev, finalScore);
      localStorage.setItem("cat_brick_best", String(next));
      return next;
    });
  }, []);

  const startGame = useCallback(() => {
    const freshBricks = createBricks();
    bricksRef.current = freshBricks;
    paddleXRef.current = 50 - PADDLE_W / 2;
    ballRef.current = {
      x: 50,
      y: 78,
      vx: (Math.random() > 0.5 ? 1 : -1) * 0.72,
      vy: -0.95,
    };
    hpRef.current = 3;
    comboRef.current = 0;
    scoreRef.current = 0;

    setBricks(freshBricks);
    setPaddleX(paddleXRef.current);
    setBall({ x: 50, y: 78 });
    setHp(3);
    setCombo(0);
    setScore(0);
    setPhase("play");
    playTone(440, 0.09, "triangle", 0.14);
  }, [playTone]);

  const updatePaddleFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rel = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(2, Math.min(98 - PADDLE_W, rel - PADDLE_W / 2));
    paddleXRef.current = clamped;
    setPaddleX(clamped);
  }, []);

  // 게임 메인 루프
  useEffect(() => {
    if (phase !== "play") return;

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(35, now - last) / 16.67;
      last = now;

      // 키보드/버튼 패들 이동
      if (moveDirRef.current !== 0) {
        const nextP = Math.max(
          2,
          Math.min(
            98 - PADDLE_W,
            paddleXRef.current + moveDirRef.current * 2.1 * dt,
          ),
        );
        paddleXRef.current = nextP;
        setPaddleX(nextP);
      }

      // 공 이동
      const b = ballRef.current;
      let nx = b.x + b.vx * dt;
      let ny = b.y + b.vy * dt;
      let nvx = b.vx;
      let nvy = b.vy;

      // 좌우 벽 반사
      if (nx <= BALL_R) {
        nx = BALL_R;
        nvx = Math.abs(nvx);
        playTone(280, 0.04, "sine", 0.07);
      } else if (nx >= 100 - BALL_R) {
        nx = 100 - BALL_R;
        nvx = -Math.abs(nvx);
        playTone(280, 0.04, "sine", 0.07);
      }

      // 천장 반사
      if (ny <= BALL_R) {
        ny = BALL_R;
        nvy = Math.abs(nvy);
        playTone(300, 0.04, "sine", 0.07);
      }

      // 패들 반사
      const pLeft = paddleXRef.current;
      const pRight = pLeft + PADDLE_W;
      if (
        nvy > 0 &&
        ny >= PADDLE_Y - BALL_R &&
        ny <= PADDLE_Y + 3.5 &&
        nx >= pLeft - 1 &&
        nx <= pRight + 1
      ) {
        ny = PADDLE_Y - BALL_R;
        const hitPos = (nx - (pLeft + PADDLE_W / 2)) / (PADDLE_W / 2); // -1 ~ 1
        nvx = Math.max(-1.35, Math.min(1.35, hitPos * 1.15));
        nvy = -Math.abs(nvy);
        comboRef.current = 0;
        setCombo(0);
        playTone(360, 0.07, "triangle", 0.12);
      }

      // 벽돌 충돌 체크
      let hitAny = false;
      const nextBricks = bricksRef.current.map((brk) => {
        if (!brk.alive || hitAny) return brk;
        const hitX = nx + BALL_R >= brk.x && nx - BALL_R <= brk.x + brk.w;
        const hitY = ny + BALL_R >= brk.y && ny - BALL_R <= brk.y + brk.h;
        if (hitX && hitY) {
          hitAny = true;
          nvy = -nvy;
          comboRef.current += 1;
          const gained = brk.pts + (comboRef.current - 1) * 5;
          scoreRef.current += gained;
          setScore(scoreRef.current);
          setCombo(comboRef.current);

          const pitch = Math.min(980, 420 + comboRef.current * 45);
          playTone(pitch, 0.09, "triangle", 0.16);
          return { ...brk, alive: false };
        }
        return brk;
      });

      if (hitAny) {
        bricksRef.current = nextBricks;
        setBricks(nextBricks);
        if (nextBricks.every((brk) => !brk.alive)) {
          saveBest(scoreRef.current);
          setPhase("won");
          playWinSound();
          return;
        }
      }

      // 바닥 낙하 처리
      if (ny >= 100 + BALL_R) {
        comboRef.current = 0;
        setCombo(0);
        hpRef.current = Math.max(0, hpRef.current - 1);
        setHp(hpRef.current);

        if (hpRef.current <= 0) {
          saveBest(scoreRef.current);
          setPhase("over");
          playLoseSound();
          return;
        }

        playTone(180, 0.18, "sawtooth", 0.1);
        ballRef.current = {
          x: 50,
          y: 76,
          vx: (Math.random() > 0.5 ? 1 : -1) * 0.72,
          vy: -0.95,
        };
        setBall({ x: 50, y: 76 });
        raf = requestAnimationFrame(tick);
        return;
      }

      ballRef.current = { x: nx, y: ny, vx: nvx, vy: nvy };
      setBall({ x: nx, y: ny });
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, playTone, playWinSound, playLoseSound, saveBest]);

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
      if (k === "arrowleft" || k === "a") {
        e.preventDefault();
        moveDirRef.current = -1;
      } else if (k === "arrowright" || k === "d") {
        e.preventDefault();
        moveDirRef.current = 1;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        ((k === "arrowleft" || k === "a") && moveDirRef.current === -1) ||
        ((k === "arrowright" || k === "d") && moveDirRef.current === 1)
      ) {
        moveDirRef.current = 0;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [phase, startGame]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>{"❤️".repeat(hp) || "💔"}</span>
        <span className="text-base text-pink-600">🧱 {score}점</span>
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

      {/* 콤보 안내 */}
      <div className="flex min-h-6 items-center justify-between px-1 text-xs font-bold">
        <span className="text-slate-500">
          드래그 또는 좌우 버튼으로 패들 이동
        </span>
        {combo >= 2 && (
          <span className="rounded-full bg-pink-100 px-2.5 py-0.5 font-extrabold text-pink-700">
            🔥 {combo} COMBO
          </span>
        )}
      </div>

      {/* 세로로 넉넉한 벽돌 깨기 스테이지 */}
      <div
        ref={stageRef}
        onPointerMove={(e) => {
          if (phase === "play") updatePaddleFromClientX(e.clientX);
        }}
        onPointerDown={(e) => {
          if (phase === "play") updatePaddleFromClientX(e.clientX);
        }}
        className="relative h-[58svh] min-h-[380px] max-h-[560px] w-full overflow-hidden rounded-3xl border-2 border-slate-900/10 bg-gradient-to-b from-indigo-100 via-purple-50 to-amber-100 shadow-md sm:h-96 touch-none"
      >
        {/* 벽돌들 */}
        {bricks.map((brk) =>
          brk.alive ? (
            <div
              key={brk.id}
              className="pointer-events-none absolute rounded-lg border border-slate-900/40 shadow-2xs"
              style={{
                left: `${brk.x}%`,
                top: `${brk.y}%`,
                width: `${brk.w}%`,
                height: `${brk.h}%`,
                backgroundColor: brk.color,
              }}
            />
          ) : null,
        )}

        {/* 털실 공 */}
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-lg sm:text-xl"
          style={{ left: `${ball.x}%`, top: `${ball.y}%` }}
        >
          🧶
        </div>

        {/* 고양이 패들 */}
        <div
          className="pointer-events-none absolute flex h-4 items-center justify-center rounded-full border-2 border-slate-900 bg-indigo-500 text-[10px] font-bold text-white shadow-xs"
          style={{
            left: `${paddleX}%`,
            top: `${PADDLE_Y}%`,
            width: `${PADDLE_W}%`,
          }}
        >
          🐾
        </div>

        {/* 시작 / 승리 / 종료 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/60 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title"
                ? "냥 벽돌 깨기!"
                : phase === "won"
                  ? "🎉 모든 벽돌 클리어!"
                  : "게임 오버!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "효과음과 함께 털실 공을 튕겨 벽돌을 모두 깨보세요!"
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

      {/* 모바일용 좌우 이동 버튼 */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveDirRef.current = -1;
          }}
          onPointerUp={() => {
            if (moveDirRef.current === -1) moveDirRef.current = 0;
          }}
          onPointerLeave={() => {
            if (moveDirRef.current === -1) moveDirRef.current = 0;
          }}
          onPointerCancel={() => {
            if (moveDirRef.current === -1) moveDirRef.current = 0;
          }}
          className="rounded-2xl bg-slate-200 py-3.5 text-sm font-extrabold text-slate-800 active:bg-slate-300 touch-manipulation"
        >
          ◀ 왼쪽 (A / ←)
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveDirRef.current = 1;
          }}
          onPointerUp={() => {
            if (moveDirRef.current === 1) moveDirRef.current = 0;
          }}
          onPointerLeave={() => {
            if (moveDirRef.current === 1) moveDirRef.current = 0;
          }}
          onPointerCancel={() => {
            if (moveDirRef.current === 1) moveDirRef.current = 0;
          }}
          className="rounded-2xl bg-slate-200 py-3.5 text-sm font-extrabold text-slate-800 active:bg-slate-300 touch-manipulation"
        >
          오른쪽 (D / →) ▶
        </button>
      </div>
    </div>
  );
}
