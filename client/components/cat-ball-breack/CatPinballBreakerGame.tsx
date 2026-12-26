"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Phase = "title" | "play" | "over";

interface OrbBlock {
  id: number;
  x: number; // 0~100 (%)
  y: number; // 0~100 (%)
  r: number; // %
  hp: number;
  maxHp: number;
  kind: "orb" | "bonus_ball" | "cat_core";
  label?: string;
}

interface FlyingBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
}

const BEST_STORAGE_KEY = "cat_ball_break_best_v1";
const GUIDE_STORAGE_KEY = "cat_ball_break_hide_guide_v1";
const BALL_SPEED = 96;
const BALL_R = 2.0;

function createCatOrbWave(
  rowOffset: number,
  stage: number,
  seqStart = 1,
): OrbBlock[] {
  const hpBase = Math.max(2, stage * 2 + rowOffset);
  const cols = [15, 32.5, 50, 67.5, 85];
  const list: OrbBlock[] = [];
  let seq = seqStart;

  const catCoords: {
    c: number;
    y: number;
    kind: OrbBlock["kind"];
    label?: string;
    mult?: number;
  }[] = [
    { c: 0, y: 16 + rowOffset, kind: "cat_core", label: "귀", mult: 1.2 },
    { c: 4, y: 16 + rowOffset, kind: "cat_core", label: "귀", mult: 1.2 },
    { c: 1, y: 27 + rowOffset, kind: "cat_core", label: "눈", mult: 1.4 },
    { c: 3, y: 27 + rowOffset, kind: "cat_core", label: "눈", mult: 1.4 },
    { c: 2, y: 36 + rowOffset, kind: "cat_core", label: "코", mult: 1.6 },
    { c: 0, y: 37 + rowOffset, kind: "orb", mult: 1 },
    { c: 4, y: 37 + rowOffset, kind: "orb", mult: 1 },
  ];

  for (const item of catCoords) {
    const hp = Math.max(1, Math.round(hpBase * (item.mult ?? 1)));
    list.push({
      id: seq++,
      x: cols[item.c],
      y: item.y,
      r: 6.1,
      hp,
      maxHp: hp,
      kind: item.kind,
      label: item.label,
    });
  }

  // 추가 볼(+1) 위치도 stage/rowOffset 기반 결정론적 배치(또는 startGame/effect에서 랜덤)
  const bonusCol = cols[(stage + rowOffset) % cols.length];
  list.push({
    id: seq++,
    x: bonusCol,
    y: 47 + rowOffset,
    r: 3.6,
    hp: 1,
    maxHp: 1,
    kind: "bonus_ball",
    label: "+1",
  });

  return list;
}

export default function CatBallBreakGame() {
  const [phase, setPhase] = useState<Phase>("title");
  const [stage, setStage] = useState(1);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [ballCount, setBallCount] = useState(3);
  const [launcherX, setLauncherX] = useState(50);
  const [aimAngle, setAimAngle] = useState(-Math.PI / 2);
  const [isAiming, setIsAiming] = useState(false);
  const [isShooting, setIsShooting] = useState(false);

  const [flyingBalls, setFlyingBalls] = useState<FlyingBall[]>([]);

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef(1);
  const scoreRef = useRef(0);
  const ballCountRef = useRef(3);
  const launcherXRef = useRef(50);
  const seqRef = useRef(1);

  const [blocks, setBlocks] = useState<OrbBlock[]>([]);
  const blocksRef = useRef<OrbBlock[]>(blocks);
  const flyingRef = useRef<FlyingBall[]>([]);
  const shootQueueRef = useRef<{ vx: number; vy: number; delay: number }[]>([]);
  const nextLandedXRef = useRef<number | null>(null);
  const shootingRef = useRef(false);

  // 마운트 시 초기 블록 세팅 (렌더 중 순수성 유지)
  useEffect(() => {
    const initial = createCatOrbWave(0, 1, seqRef.current);
    seqRef.current += initial.length + 1;
    blocksRef.current = initial;
    setBlocks(initial);
  }, []);

  useEffect(() => {
    try {
      const saved = Number(
        window.localStorage.getItem(BEST_STORAGE_KEY) ?? "0",
      );
      if (Number.isFinite(saved) && saved > 0) setBest(saved);
      if (window.localStorage.getItem(GUIDE_STORAGE_KEY) !== "1") {
        setShowGuide(true);
      }
    } catch {
      setShowGuide(true);
    }
  }, []);

  const saveBest = useCallback((finalScore: number) => {
    try {
      const prev = Number(window.localStorage.getItem(BEST_STORAGE_KEY) ?? "0");
      const nextBest = Math.max(prev, finalScore);
      window.localStorage.setItem(BEST_STORAGE_KEY, String(nextBest));
      setBest(nextBest);
    } catch {
      setBest((prev) => Math.max(prev, finalScore));
    }
  }, []);

  const startGame = useCallback(() => {
    const initialBlocks = createCatOrbWave(0, 1);
    stageRef.current = 1;
    scoreRef.current = 0;
    ballCountRef.current = 3;
    launcherXRef.current = 50;
    blocksRef.current = initialBlocks;
    flyingRef.current = [];
    shootQueueRef.current = [];
    nextLandedXRef.current = null;
    shootingRef.current = false;

    setStage(1);
    setScore(0);
    setBallCount(3);
    setLauncherX(50);
    setAimAngle(-Math.PI / 2);
    setBlocks(initialBlocks);
    setFlyingBalls([]);
    setIsShooting(false);
    setPausedByGuide(false);
    setPhase("play");
  }, []);

  const openGuide = useCallback(() => {
    if (phase === "play") setPausedByGuide(true);
    setShowGuide(true);
  }, [phase]);

  const closeGuide = useCallback(() => {
    try {
      if (hideGuideAgain) window.localStorage.setItem(GUIDE_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    setShowGuide(false);
    setPausedByGuide(false);
  }, [hideGuideAgain]);

  const updateAimFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = boardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width) * 100;
      const py = ((clientY - rect.top) / rect.height) * 100;
      const dx = px - launcherXRef.current;
      const dy = Math.min(-6, py - 91);
      const raw = Math.atan2(dy, dx);
      // 너무 수평으로 꺾이지 않게 제한
      const clamped = Math.max(-Math.PI + 0.22, Math.min(-0.22, raw));
      setAimAngle(clamped);
    },
    [],
  );

  const fireVolley = useCallback(() => {
    if (phase !== "play" || pausedByGuide || shootingRef.current) return;
    const count = ballCountRef.current;
    const vx = Math.cos(aimAngle) * BALL_SPEED;
    const vy = Math.sin(aimAngle) * BALL_SPEED;

    const queue: { vx: number; vy: number; delay: number }[] = [];
    for (let i = 0; i < count; i++) {
      queue.push({ vx, vy, delay: i * 0.1 });
    }
    shootQueueRef.current = queue;
    nextLandedXRef.current = null;
    shootingRef.current = true;
    setIsShooting(true);
  }, [phase, pausedByGuide, aimAngle]);

  useEffect(() => {
    if (phase !== "play" || pausedByGuide) return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;

      // 대기 중인 볼 순차 발사
      if (shootQueueRef.current.length > 0) {
        const nextQueue: { vx: number; vy: number; delay: number }[] = [];
        for (const item of shootQueueRef.current) {
          const d = item.delay - dt;
          if (d <= 0) {
            flyingRef.current.push({
              id: now + Math.random(),
              x: launcherXRef.current,
              y: 90,
              vx: item.vx,
              vy: item.vy,
              active: true,
            });
          } else {
            nextQueue.push({ ...item, delay: d });
          }
        }
        shootQueueRef.current = nextQueue;
      }

      let curBlocks = blocksRef.current.map((b) => ({ ...b }));
      const nextFlying: FlyingBall[] = [];
      let gainedScore = 0;
      let gainedBalls = 0;

      for (const ball of flyingRef.current) {
        if (!ball.active) continue;
        const b = { ...ball };
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // 좌/우/상단 벽 반사
        if (b.x < BALL_R + 2) {
          b.x = BALL_R + 2;
          b.vx = Math.abs(b.vx);
        } else if (b.x > 98 - BALL_R) {
          b.x = 98 - BALL_R;
          b.vx = -Math.abs(b.vx);
        }
        if (b.y < BALL_R + 2) {
          b.y = BALL_R + 2;
          b.vy = Math.abs(b.vy);
        }

        // 공 모양 블록 충돌 & 파괴
        for (const blk of curBlocks) {
          if (blk.hp <= 0) continue;
          const dx = b.x - blk.x;
          const dy = b.y - blk.y;
          const dist = Math.hypot(dx, dy);
          const minDist = BALL_R + blk.r;

          if (dist < minDist && dist > 0.001) {
            if (blk.kind === "bonus_ball") {
              blk.hp = 0;
              gainedBalls += 1;
              gainedScore += 120;
              continue;
            }

            const nx = dx / dist;
            const ny = dy / dist;
            b.x = blk.x + nx * (minDist + 0.35);
            b.y = blk.y + ny * (minDist + 0.35);
            b.vx = nx * BALL_SPEED;
            b.vy = ny * BALL_SPEED;

            blk.hp -= 1;
            gainedScore += blk.hp <= 0 ? 180 : 35;
            break;
          }
        }

        // 바닥 복귀
        if (b.y >= 91) {
          if (nextLandedXRef.current === null) {
            nextLandedXRef.current = Math.max(8, Math.min(92, b.x));
          }
          continue;
        }
        nextFlying.push(b);
      }

      curBlocks = curBlocks.filter((b) => b.hp > 0);
      flyingRef.current = nextFlying;

      if (gainedScore > 0) {
        scoreRef.current += gainedScore;
        setScore(scoreRef.current);
      }
      if (gainedBalls > 0) {
        ballCountRef.current += gainedBalls;
        setBallCount(ballCountRef.current);
      }

      // 턴 종료: 블록 한 줄 하강 & 다음 웨이브
      if (
        shootingRef.current &&
        shootQueueRef.current.length === 0 &&
        nextFlying.length === 0
      ) {
        shootingRef.current = false;
        setIsShooting(false);

        if (nextLandedXRef.current !== null) {
          launcherXRef.current = nextLandedXRef.current;
          setLauncherX(nextLandedXRef.current);
        }

        const dropped = curBlocks.map((b) => ({ ...b, y: b.y + 8.5 }));
        const hitBottom = dropped.some(
          (b) => b.kind !== "bonus_ball" && b.y + b.r >= 86,
        );

        if (hitBottom) {
          blocksRef.current = dropped;
          setBlocks(dropped);
          setFlyingBalls([]);
          saveBest(scoreRef.current);
          setPhase("over");
          return;
        }

        if (dropped.filter((b) => b.kind !== "bonus_ball").length === 0) {
          const nextStage = stageRef.current + 1;
          stageRef.current = nextStage;
          setStage(nextStage);
          scoreRef.current += 400;
          setScore(scoreRef.current);
          curBlocks = createCatOrbWave(0, nextStage);
        } else {
          curBlocks = dropped;
        }
      }

      blocksRef.current = curBlocks;
      setBlocks(curBlocks);
      setFlyingBalls(nextFlying);

      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [phase, pausedByGuide, saveBest]);

  const remainingOrbs = useMemo(
    () => blocks.filter((b) => b.kind !== "bonus_ball").length,
    [blocks],
  );

  const aimEndX = launcherX + Math.cos(aimAngle) * 18;
  const aimEndY = 91 + Math.sin(aimAngle) * 18;

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-y-auto bg-black px-3 py-2 text-white select-none">
      <header className="mx-auto flex min-h-[60px] w-full max-w-md shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-bold sm:h-[76px] sm:flex-nowrap sm:px-3.5 sm:text-sm">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2.5 py-0.5 text-[#C4B2FF]">
            냥냥 볼 브레이크
          </span>
          <span className="text-cyan-300">S{stage}</span>
          <span className="font-mono text-amber-300">{score}점</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono text-xs text-[#FF7AB8]">
            볼 x{ballCount}
          </span>
          <button
            type="button"
            onClick={openGuide}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            룰
          </button>
          <span className="hidden rounded-lg bg-slate-900 px-2 py-1 font-mono text-[11px] text-emerald-300 sm:inline-block">
            BEST {Math.max(best, score)}
          </span>
        </div>
      </header>

      <main className="mx-auto mt-2 flex w-full max-w-md flex-1 flex-col gap-2">
        <div
          ref={boardRef}
          onPointerDown={(e) => {
            if (phase !== "play" || pausedByGuide || isShooting) return;
            setIsAiming(true);
            updateAimFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isAiming || phase !== "play" || pausedByGuide || isShooting)
              return;
            updateAimFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            if (!isAiming) return;
            setIsAiming(false);
            fireVolley();
          }}
          onPointerCancel={() => setIsAiming(false)}
          className="relative h-[440px] w-full touch-none overflow-hidden rounded-3xl border-2 border-[#6D3DF5]/60 bg-slate-950 sm:h-[500px]"
        >
          {/* 조준선 */}
          {phase === "play" && !isShooting && (
            <svg
              viewBox="0 0 100 100"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <line
                x1={launcherX}
                y1={91}
                x2={aimEndX}
                y2={aimEndY}
                stroke="#FDE047"
                strokeWidth="1.2"
                strokeDasharray="2.5 2.5"
              />
            </svg>
          )}

          {/* 공 모양 블록 */}
          {blocks.map((blk) => {
            const isBonus = blk.kind === "bonus_ball";
            const isCore = blk.kind === "cat_core";
            return (
              <div
                key={blk.id}
                style={{
                  left: `${blk.x}%`,
                  top: `${blk.y}%`,
                  width: `${blk.r * 2}%`,
                  aspectRatio: "1 / 1",
                }}
                className={[
                  "pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 text-[10px] font-black",
                  isBonus
                    ? "border-white bg-emerald-400 text-slate-950 shadow-[0_0_12px_rgba(52,211,153,0.9)]"
                    : isCore
                      ? "border-amber-200 bg-[#FF3D9A]/85 text-white shadow-[0_0_14px_rgba(255,61,154,0.7)]"
                      : "border-[#C4B2FF] bg-[#6D3DF5]/80 text-white",
                ].join(" ")}
              >
                {blk.label && (
                  <span className="text-[9px] leading-none">{blk.label}</span>
                )}
                {!isBonus && (
                  <span className="font-mono text-[11px]">{blk.hp}</span>
                )}
              </div>
            );
          })}

          {/* 날아가는 볼 */}
          {flyingBalls.map((b) => (
            <div
              key={b.id}
              style={{ left: `${b.x}%`, top: `${b.y}%` }}
              className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.95)]"
            />
          ))}

          {/* 발사대 */}
          <div
            style={{ left: `${launcherX}%`, top: "91%" }}
            className="pointer-events-none absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-300 bg-[#6D3DF5] text-[10px]"
          >
            🐱
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>남은 공 블록 {remainingOrbs}개</span>
          <span>최고 {Math.max(best, score)}점</span>
        </div>
      </main>

      {(phase === "title" || phase === "over") && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="text-xl font-black">
              {phase === "title" ? "냥냥 볼 브레이크" : "라인 돌파! 게임 오버"}
            </div>
            <p className="mt-2 text-xs text-slate-300">
              {phase === "title"
                ? "드래그해서 각도를 맞추고 놓으면 볼이 발사됩니다. 고양이 모양 공 블록을 깨부수세요!"
                : `스테이지 ${stage} · 최종 ${score}점 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-3 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              {phase === "title" ? "▶ 시작하기" : "↻ 다시 도전"}
            </button>
          </div>
        </div>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ballbreak-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#6D3DF5]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#C4B2FF]">
                게임 방법
              </span>
              <button
                type="button"
                onClick={closeGuide}
                className="rounded-lg px-2 py-0.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                닫기
              </button>
            </div>
            <h2
              id="ballbreak-guide-title"
              className="mt-2.5 text-xl font-black"
            >
              냥냥 볼 브레이크
            </h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
              <li>
                <strong className="text-white">조준 &amp; 발사:</strong>{" "}
                스테이지를 드래그해 각도를 맞추고 손을 떼면 볼이 연달아
                날아갑니다.
              </li>
              <li>
                <strong className="text-[#FF7AB8]">공 블록 파괴:</strong> 부딪힌
                원형 블록의 숫자가 0이 되면 깨집니다.
              </li>
              <li>
                <strong className="text-emerald-300">+1 볼:</strong> 초록 공을
                맞추면 다음 턴부터 발사 볼이 1개 늘어납니다.
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={hideGuideAgain}
                onChange={(e) => setHideGuideAgain(e.target.checked)}
                className="h-4 w-4 accent-[#6D3DF5]"
              />
              <span>다시 보지 않기</span>
            </label>
            <button
              type="button"
              onClick={closeGuide}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-2.5 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              {pausedByGuide ? "이어서 플레이" : "확인"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
