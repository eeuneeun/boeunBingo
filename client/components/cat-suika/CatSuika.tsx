"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type CatBall = {
  id: number;
  level: number; // 0 ~ 6
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number; // 만들어진 뒤 흐른 시간(초). 방금 떨어뜨린 냥이는 잠시 봐줘요
  overTime: number; // 선 위에 머문 시간(초)
};

const BOARD_W = 320;
const BOARD_H = 400;
const GRAVITY = 720;
const DANGER_Y = 74;
/** 방금 떨어뜨리거나 합쳐진 냥이는 이 시간 동안은 선 위에 있어도 봐준다 (아직 떨어지는 중이니까) */
const DROP_GRACE = 1.2;
/** 봐주는 시간이 지난 냥이가 선 위에 이만큼 머물면 게임 오버 (순간적으로 튀는 것은 봐준다) */
const OVER_HOLD = 0.5;
const STORAGE_KEY = "cat_suika_best";

const LEVELS = [
  { name: "먼지냥", r: 16, fill: "#CBD5E1", stroke: "#475569", score: 10 },
  { name: "밀크냥", r: 21, fill: "#FEF3C7", stroke: "#B45309", score: 25 },
  { name: "치즈냥", r: 27, fill: "#FDBA74", stroke: "#C2410C", score: 50 },
  { name: "깜냥이", r: 34, fill: "#334155", stroke: "#0F172A", score: 90 },
  { name: "삼색이", r: 41, fill: "#FDE68A", stroke: "#92400E", score: 150 },
  { name: "회색냥", r: 49, fill: "#94A3B8", stroke: "#1E293B", score: 230 },
  { name: "왕냥이", r: 58, fill: "#FB7185", stroke: "#9F1239", score: 400 },
] as const;

export default function CatSuika() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [balls, setBalls] = useState<CatBall[]>([]);
  const [dropX, setDropX] = useState(BOARD_W / 2);
  const [currentLevel, setCurrentLevel] = useState(0);
  const [nextLevel, setNextLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [canDrop, setCanDrop] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  /** 0이면 안전, 1이 되면 게임 오버 (위험선 표시에 쓴다) */
  const [danger, setDanger] = useState(0);

  const ballsRef = useRef<CatBall[]>([]);
  const nextIdRef = useRef(1);
  const scoreRef = useRef(0);
  const canDropRef = useRef(true);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);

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

  const saveBest = useCallback((val: number) => {
    setBest((prev) => {
      const next = Math.max(prev, val);
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const startGame = useCallback(() => {
    ballsRef.current = [];
    scoreRef.current = 0;
    canDropRef.current = true;
    setBalls([]);
    setScore(0);
    setCurrentLevel(0);
    setNextLevel(1);
    setDropX(BOARD_W / 2);
    setCanDrop(true);
    setDanger(0);
    setPhase("play");
    playTone(587.33, 0.08, "triangle", 0.12);
  }, [playTone]);

  const handleMovePointer = useCallback(
    (clientX: number) => {
      const el = boardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scaleX = BOARD_W / rect.width;
      const r = LEVELS[currentLevel].r;
      const rawX = (clientX - rect.left) * scaleX;
      setDropX(Math.max(r + 4, Math.min(BOARD_W - r - 4, rawX)));
    },
    [currentLevel],
  );

  const handleDrop = useCallback(() => {
    if (phase !== "play" || !canDropRef.current) return;
    const lv = currentLevel;
    const r = LEVELS[lv].r;
    const x = Math.max(r + 4, Math.min(BOARD_W - r - 4, dropX));

    const newBall: CatBall = {
      id: nextIdRef.current++,
      level: lv,
      x,
      y: 32,
      vx: 0,
      vy: 40,
      r,
      age: 0,
      overTime: 0,
    };

    ballsRef.current = [...ballsRef.current, newBall];
    setBalls(ballsRef.current);

    canDropRef.current = false;
    setCanDrop(false);
    playTone(440 + lv * 50, 0.06, "sine", 0.09);

    const upcoming = Math.floor(Math.random() * 3); // 0~2 레벨만 드롭
    setCurrentLevel(nextLevel);
    setNextLevel(upcoming);

    window.setTimeout(() => {
      canDropRef.current = true;
      setCanDrop(true);
    }, 360);
  }, [phase, currentLevel, nextLevel, dropX, playTone]);

  // 물리 & 머지 루프
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;

      let list = ballsRef.current.map((b) => ({
        ...b,
        vy: b.vy + GRAVITY * dt,
        x: b.x + b.vx * dt,
        y: b.y + b.vy * dt,
        vx: b.vx * 0.992,
        age: b.age + dt,
      }));

      // 벽 & 바닥 충돌
      for (const b of list) {
        if (b.x - b.r < 0) {
          b.x = b.r;
          b.vx = Math.abs(b.vx) * 0.45;
        }
        if (b.x + b.r > BOARD_W) {
          b.x = BOARD_W - b.r;
          b.vx = -Math.abs(b.vx) * 0.45;
        }
        if (b.y + b.r > BOARD_H) {
          b.y = BOARD_H - b.r;
          b.vy = -Math.abs(b.vy) * 0.25;
          b.vx *= 0.88;
        }
      }

      // 공끼리 충돌 & 같은 레벨 합치기
      const mergedIds = new Set<number>();
      const spawned: CatBall[] = [];

      for (let i = 0; i < list.length; i += 1) {
        if (mergedIds.has(list[i].id)) continue;
        for (let j = i + 1; j < list.length; j += 1) {
          if (mergedIds.has(list[j].id)) continue;
          const a = list[i];
          const b = list[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const minDist = a.r + b.r;

          if (dist < minDist) {
            if (a.level === b.level && a.level < LEVELS.length - 1) {
              mergedIds.add(a.id);
              mergedIds.add(b.id);
              const nextLv = a.level + 1;
              spawned.push({
                id: nextIdRef.current++,
                level: nextLv,
                x: (a.x + b.x) / 2,
                y: (a.y + b.y) / 2,
                vx: (a.vx + b.vx) * 0.3,
                vy: -90,
                r: LEVELS[nextLv].r,
                age: 0,
                overTime: 0,
              });
              scoreRef.current += LEVELS[nextLv].score;
              setScore(scoreRef.current);
              playTone(520 + nextLv * 90, 0.09, "triangle", 0.12);
              break;
            }

            const overlap = (minDist - dist) / 2;
            const nx = dx / dist;
            const ny = dy / dist;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const relNormal = rvx * nx + rvy * ny;
            if (relNormal < 0) {
              const impulse = relNormal * 0.55;
              a.vx += nx * impulse;
              a.vy += ny * impulse;
              b.vx -= nx * impulse;
              b.vy -= ny * impulse;
            }
          }
        }
      }

      if (mergedIds.size > 0) {
        list = [...list.filter((b) => !mergedIds.has(b.id)), ...spawned];
      }

      // 위험선 검사: 냥이의 윗부분이 선을 넘은 채로 OVER_HOLD초 머물면 게임 오버.
      // 방금 떨어뜨렸거나 합쳐진 냥이는 DROP_GRACE초 동안 봐준다.
      let overflow = false;
      let worst = 0;
      for (const b of list) {
        const above = b.y - b.r < DANGER_Y;
        if (above && b.age > DROP_GRACE) {
          b.overTime += dt;
          worst = Math.max(worst, b.overTime / OVER_HOLD);
          if (b.overTime >= OVER_HOLD) overflow = true;
        } else {
          b.overTime = 0;
        }
      }

      ballsRef.current = list;
      setBalls(list);
      setDanger(Math.min(1, worst));

      if (overflow) {
        saveBest(scoreRef.current);
        setPhase("over");
        playTone(190, 0.18, "sawtooth", 0.11);
        return;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, playTone, saveBest]);

  const curMeta = LEVELS[currentLevel];
  const nextMeta = LEVELS[nextLevel];
  // 키보드 조작: ←/→ (또는 A/D) 이동, Space/↓/Enter 드롭, R 재시작
  useEffect(() => {
    if (phase === "title") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "r" || e.key === "R") {
        if (phase === "over") {
          e.preventDefault();
          startGame();
        }
        return;
      }

      if (phase !== "play") return;

      const r = LEVELS[currentLevel].r;
      const step = 18;

      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        setDropX((prev) => Math.max(r + 4, prev - step));
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        setDropX((prev) => Math.min(BOARD_W - r - 4, prev + step));
      } else if (e.key === " " || e.key === "ArrowDown" || e.key === "Enter") {
        if (e.repeat) return;
        e.preventDefault();
        handleDrop();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, currentLevel, handleDrop, startGame]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span className="text-base font-black text-indigo-600">
          점수 {score}
        </span>
        <span>최고 {best}</span>
        <span className="flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-black">
          다음:
          <span
            className="inline-block h-3.5 w-3.5 rounded-full border"
            style={{
              backgroundColor: nextMeta.fill,
              borderColor: nextMeta.stroke,
            }}
          />
          {nextMeta.name}
        </span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
        >
          {soundOn ? "소리 ON" : "소리 OFF"}
        </button>
      </div>

      {/* 보드 */}
      <div
        ref={boardRef}
        onPointerMove={(e) => handleMovePointer(e.clientX)}
        onPointerDown={(e) => handleMovePointer(e.clientX)}
        onPointerUp={handleDrop}
        className="relative mx-auto w-full max-w-[340px] overflow-hidden rounded-3xl border-4 border-amber-900/20 bg-gradient-to-b from-amber-50 to-orange-50 shadow-md touch-none"
      >
        <svg
          viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
          className="block h-auto w-full"
        >
          {/* 위험선: 냥이가 넘어오면 붉게 깜빡이며 굵어진다 */}
          {danger > 0 && (
            <rect
              x="0"
              y="0"
              width={BOARD_W}
              height={DANGER_Y}
              fill="#F43F5E"
              opacity={0.08 + 0.2 * danger}
            />
          )}
          <line
            x1="0"
            y1={DANGER_Y}
            x2={BOARD_W}
            y2={DANGER_Y}
            stroke="#F43F5E"
            strokeWidth={2 + 2.5 * danger}
            strokeDasharray="6 6"
            opacity={0.7 + 0.3 * danger}
            className={danger > 0 ? "animate-pulse" : undefined}
          />
          {danger > 0 && (
            <text
              x={BOARD_W - 8}
              y={DANGER_Y - 8}
              textAnchor="end"
              fontSize="12"
              fontWeight="900"
              fill="#E11D48"
            >
              선을 넘었어요!
            </text>
          )}

          {/* 드롭 가이드 & 대기 고양이 */}
          {phase === "play" && canDrop && (
            <g opacity="0.9">
              <line
                x1={dropX}
                y1={32}
                x2={dropX}
                y2={BOARD_H}
                stroke="#94A3B8"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <circle
                cx={dropX}
                cy={32}
                r={curMeta.r}
                fill={curMeta.fill}
                stroke={curMeta.stroke}
                strokeWidth="2.5"
              />
              <text
                x={dropX - 5}
                y={34}
                fontSize={Math.max(8, curMeta.r * 0.35)}
              >
                •
              </text>
              <text
                x={dropX + 2}
                y={34}
                fontSize={Math.max(8, curMeta.r * 0.35)}
              >
                •
              </text>
            </g>
          )}

          {/* 고양이 구슬들 */}
          {balls.map((b) => {
            const meta = LEVELS[b.level];
            const isDark = b.level === 3;
            const eyeColor = isDark ? "#FDE047" : "#0F172A";
            return (
              <g key={b.id} transform={`translate(${b.x}, ${b.y})`}>
                {/* 귀 */}
                <polygon
                  points={`${-b.r * 0.72},${-b.r * 0.45} ${-b.r * 0.45},${-b.r * 1.1} ${-b.r * 0.1},${-b.r * 0.8}`}
                  fill={meta.fill}
                  stroke={meta.stroke}
                  strokeWidth="2"
                />
                <polygon
                  points={`${b.r * 0.72},${-b.r * 0.45} ${b.r * 0.45},${-b.r * 1.1} ${b.r * 0.1},${-b.r * 0.8}`}
                  fill={meta.fill}
                  stroke={meta.stroke}
                  strokeWidth="2"
                />
                {/* 몸통 */}
                <circle
                  r={b.r}
                  fill={meta.fill}
                  stroke={meta.stroke}
                  strokeWidth="2.5"
                />
                {/* 눈 */}
                <circle
                  cx={-b.r * 0.28}
                  cy={-b.r * 0.08}
                  r={Math.max(2, b.r * 0.1)}
                  fill={eyeColor}
                />
                <circle
                  cx={b.r * 0.28}
                  cy={-b.r * 0.08}
                  r={Math.max(2, b.r * 0.1)}
                  fill={eyeColor}
                />
                {/* 코/입 */}
                <circle
                  cx="0"
                  cy={b.r * 0.12}
                  r={Math.max(1.8, b.r * 0.08)}
                  fill="#FB7185"
                />
                {b.level >= 2 && (
                  <text
                    y={b.r * 0.56}
                    textAnchor="middle"
                    fontSize={Math.max(9, b.r * 0.28)}
                    fontWeight="800"
                    fill={isDark ? "#F8FAFC" : "#1E293B"}
                  >
                    {meta.name}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/78 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black">
              {phase === "title" ? "냥 합치기" : "선을 넘었어요!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "좌우로 움직여 고양이 구슬을 떨어뜨리고, 같은 고양이끼리 합쳐 왕냥이를 만들어보세요! 냥이가 빨간 선 위로 올라오면 게임 오버예요."
                : `최종 점수: ${score}점 · 최고 기록: ${best}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              {phase === "title" ? "▶ 시작하기" : "↻ 다시 도전"}
            </button>
          </div>
        )}
      </div>

      {/* 키보드 가이드 */}
      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 px-1">
        <span>마우스·터치 드롭</span>
        <span>키보드: ← → / A D 이동 · Space 드롭</span>
      </div>

      {/* 하단 진화 가이드 */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-white px-3 py-2 text-[11px] font-bold text-slate-600 shadow-2xs">
        {LEVELS.map((lv, idx) => (
          <span key={lv.name} className="flex items-center gap-1">
            <span
              className="inline-block h-3 w-3 rounded-full border"
              style={{ backgroundColor: lv.fill, borderColor: lv.stroke }}
            />
            {lv.name}
            {idx < LEVELS.length - 1 && (
              <span className="text-slate-300">→</span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
