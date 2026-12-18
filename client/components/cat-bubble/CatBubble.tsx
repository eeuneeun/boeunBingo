"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type BubbleKind = 0 | 1 | 2 | 3;

type PlacedBubble = {
  id: number;
  x: number; // % (0 ~ 100)
  y: number; // % (0 ~ 100)
  kind: BubbleKind;
};

type PopFx = {
  id: number;
  x: number;
  y: number;
  emoji: string;
};

const BUBBLE_STYLES: Record<
  BubbleKind,
  { emoji: string; bg: string; border: string; tone: number }
> = {
  0: {
    emoji: "🍓",
    bg: "bg-rose-200",
    border: "border-rose-600",
    tone: 523.25,
  },
  1: {
    emoji: "🍋",
    bg: "bg-amber-200",
    border: "border-amber-600",
    tone: 587.33,
  },
  2: { emoji: "🫐", bg: "bg-sky-200", border: "border-sky-600", tone: 659.25 },
  3: {
    emoji: "🍇",
    bg: "bg-violet-200",
    border: "border-violet-600",
    tone: 783.99,
  },
};

const COLS = 6;
const BUBBLE_R = 6.2; // % 반지름
const INITIAL_SHOTS = 18;
const LAUNCH_X = 50;
const LAUNCH_Y = 88;
const GRID_START_Y = 12;
const ROW_STEP_Y = 9.8;

function buildInitialBubbles(): PlacedBubble[] {
  const list: PlacedBubble[] = [];
  let id = 1;
  const colSpan = 100 / COLS;

  for (let r = 0; r < 3; r++) {
    const offset = r % 2 === 1 ? colSpan * 0.22 : 0;
    const countInRow = r % 2 === 1 ? COLS - 1 : COLS;
    const baseMargin = (100 - (countInRow - 1) * colSpan) / 2;

    for (let c = 0; c < countInRow; c++) {
      const kind = ((r * 2 + c) % 4) as BubbleKind;
      list.push({
        id: id++,
        x: Math.max(8, Math.min(92, baseMargin + c * colSpan + offset * 0.2)),
        y: GRID_START_Y + r * ROW_STEP_Y,
        kind,
      });
    }
  }
  return list;
}

function randomKind(): BubbleKind {
  return Math.floor(Math.random() * 4) as BubbleKind;
}

function shuffleInitialBubbles(base: PlacedBubble[]): PlacedBubble[] {
  const shift = Math.floor(Math.random() * 4);
  return base.map((item, idx) => ({
    ...item,
    kind: ((item.kind +
      shift +
      ((idx * 3 + Math.floor(Math.random() * 4)) % 4)) %
      4) as BubbleKind,
  }));
}

export default function CatBubble() {
  const [phase, setPhase] = useState<"title" | "play" | "won" | "over">(
    "title",
  );
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [shotsLeft, setShotsLeft] = useState(INITIAL_SHOTS);
  const [combo, setCombo] = useState(0);
  const [soundOn, setSoundOn] = useState(true);

  const [aimAngle, setAimAngle] = useState(-Math.PI / 2); // -PI ~ 0 (위쪽)
  const [bubbles, setBubbles] = useState<PlacedBubble[]>(buildInitialBubbles);
  const [currentKind, setCurrentKind] = useState<BubbleKind>(0);
  const [nextKind, setNextKind] = useState<BubbleKind>(1);
  const [flyingBall, setFlyingBall] = useState<{
    x: number;
    y: number;
    kind: BubbleKind;
  } | null>(null);
  const [popFxs, setPopFxs] = useState<PopFx[]>([]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundOnRef = useRef(true);
  const mountedRef = useRef(false);

  const aimAngleRef = useRef(-Math.PI / 2);
  const bubblesRef = useRef<PlacedBubble[]>(bubbles);
  const currentKindRef = useRef<BubbleKind>(0);
  const nextKindRef = useRef<BubbleKind>(1);
  const flyingRef = useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    kind: BubbleKind;
  } | null>(null);
  const shotsRef = useRef(INITIAL_SHOTS);
  const comboRef = useRef(0);
  const scoreRef = useRef(0);
  const nextIdRef = useRef(500);

  useEffect(() => {
    const saved = localStorage.getItem("cat_bubble_best");
    if (saved) setBest(Number(saved) || 0);

    if (!mountedRef.current) {
      mountedRef.current = true;
      const shuffled = shuffleInitialBubbles(bubblesRef.current);
      const k1 = randomKind();
      const k2 = randomKind();
      bubblesRef.current = shuffled;
      currentKindRef.current = k1;
      nextKindRef.current = k2;
      setBubbles(shuffled);
      setCurrentKind(k1);
      setNextKind(k2);
    }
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

  const playPopChord = useCallback(
    (popCount: number, currentCombo: number) => {
      const baseFreq = BUBBLE_STYLES[currentKindRef.current].tone;
      const boost = Math.min(360, (currentCombo - 1) * 45 + popCount * 18);
      [baseFreq + boost, (baseFreq + boost) * 1.25].forEach((f, idx) => {
        setTimeout(() => playTone(f, 0.11, "triangle", 0.15), idx * 55);
      });
    },
    [playTone],
  );

  const spawnPopFx = useCallback((targets: PlacedBubble[]) => {
    const created: PopFx[] = targets.map((t, idx) => ({
      id: nextIdRef.current + idx,
      x: t.x,
      y: t.y,
      emoji: idx % 2 === 0 ? "✨" : "💥",
    }));
    nextIdRef.current += targets.length + 1;
    setPopFxs((prev) => [...prev.slice(-24), ...created]);
    setTimeout(() => {
      const ids = new Set(created.map((c) => c.id));
      setPopFxs((prev) => prev.filter((c) => !ids.has(c.id)));
    }, 460);
  }, []);

  const saveBest = useCallback((val: number) => {
    setBest((prev) => {
      const next = Math.max(prev, val);
      localStorage.setItem("cat_bubble_best", String(next));
      return next;
    });
  }, []);

  const startGame = useCallback(() => {
    const fresh = shuffleInitialBubbles(buildInitialBubbles());
    const k1 = randomKind();
    const k2 = randomKind();

    bubblesRef.current = fresh;
    currentKindRef.current = k1;
    nextKindRef.current = k2;
    flyingRef.current = null;
    shotsRef.current = INITIAL_SHOTS;
    comboRef.current = 0;
    scoreRef.current = 0;
    aimAngleRef.current = -Math.PI / 2;

    setBubbles(fresh);
    setCurrentKind(k1);
    setNextKind(k2);
    setFlyingBall(null);
    setShotsLeft(INITIAL_SHOTS);
    setCombo(0);
    setScore(0);
    setAimAngle(-Math.PI / 2);
    setPopFxs([]);
    setPhase("play");
    playTone(523.25, 0.09, "triangle", 0.13);
  }, [playTone]);

  const updateAimFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width) * 100;
      const py = ((clientY - rect.top) / rect.height) * 100;

      const dx = px - LAUNCH_X;
      const dy = Math.min(-6, py - LAUNCH_Y);
      let angle = Math.atan2(dy, dx);
      // 너무 수평으로 쏘지 않도록 각도 제한 (-162도 ~ -18도)
      const minAngle = (-162 * Math.PI) / 180;
      const maxAngle = (-18 * Math.PI) / 180;
      angle = Math.max(minAngle, Math.min(maxAngle, angle));

      aimAngleRef.current = angle;
      setAimAngle(angle);
    },
    [],
  );

  const fireBubble = useCallback(() => {
    if (phase !== "play" || flyingRef.current || shotsRef.current <= 0) return;

    const speed = 2.35;
    const angle = aimAngleRef.current;
    const kind = currentKindRef.current;

    const ball = {
      x: LAUNCH_X,
      y: LAUNCH_Y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      kind,
    };

    flyingRef.current = ball;
    setFlyingBall({ x: ball.x, y: ball.y, kind: ball.kind });

    const nextShots = shotsRef.current - 1;
    shotsRef.current = nextShots;
    setShotsLeft(nextShots);

    const upcoming = nextKindRef.current;
    const following = randomKind();
    currentKindRef.current = upcoming;
    nextKindRef.current = following;
    setCurrentKind(upcoming);
    setNextKind(following);

    playTone(390, 0.06, "sine", 0.11);
  }, [phase, playTone]);

  // 버블 비행 & 매칭/낙하 판정 루프
  useEffect(() => {
    if (phase !== "play") return;

    let raf = 0;
    let last = performance.now();

    const settleBubble = (landX: number, landY: number, kind: BubbleKind) => {
      const clampedX = Math.max(8, Math.min(92, landX));
      const clampedY = Math.max(8, Math.min(78, landY));

      const placed: PlacedBubble = {
        id: nextIdRef.current++,
        x: clampedX,
        y: clampedY,
        kind,
      };

      const withPlaced = [...bubblesRef.current, placed];
      const neighborDist = BUBBLE_R * 2.45;

      // 같은 종류의 연결된 버블 BFS 탐색
      const visited = new Set<number>([placed.id]);
      const queue: PlacedBubble[] = [placed];
      const matched: PlacedBubble[] = [placed];

      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const cand of withPlaced) {
          if (visited.has(cand.id) || cand.kind !== kind) continue;
          if (Math.hypot(cur.x - cand.x, cur.y - cand.y) <= neighborDist) {
            visited.add(cand.id);
            queue.push(cand);
            matched.push(cand);
          }
        }
      }

      let remaining = withPlaced;
      let poppedTotal: PlacedBubble[] = [];

      if (matched.length >= 3) {
        const matchedIds = new Set(matched.map((m) => m.id));
        remaining = withPlaced.filter((b) => !matchedIds.has(b.id));
        poppedTotal = [...matched];

        // 상단 행(y <= 16)에 연결되지 않은 공중 부양 버블 낙하 제거
        const attachedIds = new Set<number>();
        const dropQueue: PlacedBubble[] = remaining.filter((b) => b.y <= 16);
        dropQueue.forEach((d) => attachedIds.add(d.id));

        while (dropQueue.length > 0) {
          const cur = dropQueue.shift()!;
          for (const cand of remaining) {
            if (attachedIds.has(cand.id)) continue;
            if (Math.hypot(cur.x - cand.x, cur.y - cand.y) <= neighborDist) {
              attachedIds.add(cand.id);
              dropQueue.push(cand);
            }
          }
        }

        const floating = remaining.filter((b) => !attachedIds.has(b.id));
        if (floating.length > 0) {
          const floatIds = new Set(floating.map((f) => f.id));
          remaining = remaining.filter((b) => !floatIds.has(b.id));
          poppedTotal = [...poppedTotal, ...floating];
        }

        const nextCombo = comboRef.current + 1;
        comboRef.current = nextCombo;
        setCombo(nextCombo);

        const gained = poppedTotal.length * 25 + (nextCombo - 1) * 15;
        scoreRef.current += gained;
        setScore(scoreRef.current);

        spawnPopFx(poppedTotal);
        playPopChord(poppedTotal.length, nextCombo);
      } else {
        comboRef.current = 0;
        setCombo(0);
      }

      bubblesRef.current = remaining;
      setBubbles(remaining);

      if (remaining.length === 0) {
        const bonus = shotsRef.current * 30;
        const finalScore = scoreRef.current + bonus;
        scoreRef.current = finalScore;
        setScore(finalScore);
        saveBest(finalScore);
        setPhase("won");
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          setTimeout(() => playTone(f, 0.13, "triangle", 0.15), i * 80);
        });
        return;
      }

      if (shotsRef.current <= 0) {
        saveBest(scoreRef.current);
        setPhase("over");
        [310, 240, 180].forEach((f, i) => {
          setTimeout(() => playTone(f, 0.16, "sawtooth", 0.1), i * 95);
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(35, now - last) / 16.67;
      last = now;

      const ball = flyingRef.current;
      if (ball) {
        let nx = ball.x + ball.vx * dt;
        let ny = ball.y + ball.vy * dt;
        let nvx = ball.vx;
        const nvy = ball.vy;

        // 좌우 벽 반사
        if (nx <= BUBBLE_R + 1.5) {
          nx = BUBBLE_R + 1.5;
          nvx = Math.abs(nvx);
          playTone(280, 0.04, "sine", 0.07);
        } else if (nx >= 98.5 - BUBBLE_R) {
          nx = 98.5 - BUBBLE_R;
          nvx = -Math.abs(nvx);
          playTone(280, 0.04, "sine", 0.07);
        }

        // 천장 또는 기존 버블 충돌 판정
        let collided = ny <= BUBBLE_R + 3;
        if (!collided) {
          for (const target of bubblesRef.current) {
            if (Math.hypot(nx - target.x, ny - target.y) <= BUBBLE_R * 1.92) {
              collided = true;
              break;
            }
          }
        }

        if (collided) {
          flyingRef.current = null;
          setFlyingBall(null);
          settleBubble(nx, ny, ball.kind);
        } else {
          ball.x = nx;
          ball.y = ny;
          ball.vx = nvx;
          ball.vy = nvy;
          setFlyingBall({ x: nx, y: ny, kind: ball.kind });
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, playTone, playPopChord, spawnPopFx, saveBest]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (phase !== "play") {
        if (k === " " || k === "enter") {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if (k === "arrowleft" || k === "a") {
        e.preventDefault();
        const next = Math.max(
          (-162 * Math.PI) / 180,
          aimAngleRef.current - 0.14,
        );
        aimAngleRef.current = next;
        setAimAngle(next);
      } else if (k === "arrowright" || k === "d") {
        e.preventDefault();
        const next = Math.min(
          (-18 * Math.PI) / 180,
          aimAngleRef.current + 0.14,
        );
        aimAngleRef.current = next;
        setAimAngle(next);
      } else if (k === " " || k === "enter") {
        e.preventDefault();
        fireBubble();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, startGame, fireBubble]);

  const aimTipX = LAUNCH_X + Math.cos(aimAngle) * 16;
  const aimTipY = LAUNCH_Y + Math.sin(aimAngle) * 16;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-sky-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>🎯 {shotsLeft}발</span>
        <span className="text-base text-pink-600">🫧 {score}점</span>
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

      {/* 안내 & 콤보 */}
      <div className="flex min-h-6 items-center justify-between px-1 text-xs font-extrabold">
        <span className="text-slate-500">같은 버블 3개 이상 연결하면 팡!</span>
        {combo >= 2 && (
          <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-amber-950">
            🔥 {combo} COMBO
          </span>
        )}
      </div>

      {/* 세로로 넉넉한 버블슈터 스테이지 */}
      <div
        ref={stageRef}
        onPointerMove={(e) => {
          if (phase === "play") updateAimFromClient(e.clientX, e.clientY);
        }}
        onPointerDown={(e) => {
          if (phase !== "play") return;
          updateAimFromClient(e.clientX, e.clientY);
          fireBubble();
        }}
        className="relative h-[58svh] min-h-[380px] max-h-[560px] w-full overflow-hidden rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-sky-100 via-indigo-50 to-pink-100 shadow-md sm:h-96 touch-none"
      >
        {/* 배치된 버블들 */}
        {bubbles.map((b) => {
          const st = BUBBLE_STYLES[b.kind];
          return (
            <div
              key={b.id}
              className={`pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-base sm:text-lg shadow-2xs ${st.bg} ${st.border}`}
              style={{
                left: `${b.x}%`,
                top: `${b.y}%`,
                width: `${BUBBLE_R * 2}%`,
                aspectRatio: "1 / 1",
              }}
            >
              {st.emoji}
            </div>
          );
        })}

        {/* 발사 중인 버블 */}
        {flyingBall && (
          <div
            className={`pointer-events-none absolute z-20 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-base sm:text-lg shadow-xs ${
              BUBBLE_STYLES[flyingBall.kind].bg
            } ${BUBBLE_STYLES[flyingBall.kind].border}`}
            style={{
              left: `${flyingBall.x}%`,
              top: `${flyingBall.y}%`,
              width: `${BUBBLE_R * 2}%`,
              aspectRatio: "1 / 1",
            }}
          >
            {BUBBLE_STYLES[flyingBall.kind].emoji}
          </div>
        )}

        {/* 팝 이펙트 */}
        {popFxs.map((fx) => (
          <div
            key={fx.id}
            className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 text-lg animate-ping"
            style={{ left: `${fx.x}%`, top: `${fx.y}%` }}
          >
            {fx.emoji}
          </div>
        ))}

        {/* 조준 가이드 점 */}
        {phase === "play" && !flyingBall && (
          <>
            <div
              className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/60"
              style={{
                left: `${LAUNCH_X + Math.cos(aimAngle) * 8}%`,
                top: `${LAUNCH_Y + Math.sin(aimAngle) * 8}%`,
              }}
            />
            <div
              className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-pink-500/80"
              style={{ left: `${aimTipX}%`, top: `${aimTipY}%` }}
            />
          </>
        )}

        {/* 다음 버블 미리보기(좌하단) */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-2xl bg-white/85 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-700 shadow-2xs">
          <span>NEXT</span>
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full border ${
              BUBBLE_STYLES[nextKind].bg
            } ${BUBBLE_STYLES[nextKind].border}`}
          >
            {BUBBLE_STYLES[nextKind].emoji}
          </span>
        </div>

        {/* 발사대 고양이 & 현재 버블 */}
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${LAUNCH_X}%`, top: `${LAUNCH_Y}%` }}
        >
          {!flyingBall && (
            <div
              className={`flex items-center justify-center rounded-full border-2 text-base sm:text-lg shadow-xs ${
                BUBBLE_STYLES[currentKind].bg
              } ${BUBBLE_STYLES[currentKind].border}`}
              style={{
                width: `${BUBBLE_R * 2}%`,
                minWidth: "2.4rem",
                aspectRatio: "1 / 1",
              }}
            >
              {BUBBLE_STYLES[currentKind].emoji}
            </div>
          )}
          <span className="mt-0.5 text-xl">🐱</span>
        </div>

        {/* 시작 / 클리어 / 종료 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-slate-900/60 p-4 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title"
                ? "냥 버블 슈터!"
                : phase === "won"
                  ? "🎉 모든 버블 클리어!"
                  : "발사 횟수 소진!"}
            </div>
            <p className="text-xs text-slate-200">
              {phase === "title"
                ? "조준해서 같은 과일·고양이 버블 3개 이상을 터뜨려 보세요!"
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

      {/* 하단 발사 버튼 */}
      {phase === "play" ? (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            fireBubble();
          }}
          className="w-full rounded-2xl bg-indigo-600 py-3.5 text-sm font-extrabold text-white shadow-md active:scale-98 touch-manipulation"
        >
          🫧 버블 발사! (SPACE)
        </button>
      ) : (
        <button
          type="button"
          onClick={startGame}
          className="w-full rounded-2xl bg-slate-800 py-3.5 text-sm font-extrabold text-white shadow-sm touch-manipulation"
        >
          {phase === "title" ? "▶ 바로 시작" : "↻ 한 판 더"}
        </button>
      )}
    </div>
  );
}
