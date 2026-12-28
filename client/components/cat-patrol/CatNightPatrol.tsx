"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type Dir = "up" | "down" | "left" | "right";

interface Pos {
  x: number;
  y: number;
}

interface PatrolGuard {
  id: number;
  pos: Pos;
  dir: Dir;
  axis: "h" | "v";
}

const GRID = 5;
const ROUND_SEC = 65;
const STORAGE_KEY = "cat_night_patrol_best_v1";
const GUIDE_HIDE_KEY = "cat_night_patrol_hide_guide_v1";

const HOME_POS: Pos = { x: 4, y: 4 };

function samePos(a: Pos, b: Pos) {
  return a.x === b.x && a.y === b.y;
}

function createInitialRescues(): Pos[] {
  return [
    { x: 2, y: 0 },
    { x: 0, y: 2 },
    { x: 3, y: 2 },
  ];
}

function createInitialGuards(): PatrolGuard[] {
  return [
    { id: 1, pos: { x: 2, y: 1 }, dir: "right", axis: "h" },
    { id: 2, pos: { x: 1, y: 3 }, dir: "up", axis: "v" },
  ];
}

function getSeenCells(guard: PatrolGuard): Pos[] {
  const cells: Pos[] = [{ ...guard.pos }];
  const step =
    guard.dir === "right"
      ? { dx: 1, dy: 0 }
      : guard.dir === "left"
        ? { dx: -1, dy: 0 }
        : guard.dir === "down"
          ? { dx: 0, dy: 1 }
          : { dx: 0, dy: -1 };

  const next: Pos = { x: guard.pos.x + step.dx, y: guard.pos.y + step.dy };
  if (next.x >= 0 && next.x < GRID && next.y >= 0 && next.y < GRID) {
    cells.push(next);
  }
  return cells;
}

function stepGuard(guard: PatrolGuard): PatrolGuard {
  if (guard.axis === "h") {
    const nx = guard.pos.x + (guard.dir === "right" ? 1 : -1);
    if (nx < 0 || nx >= GRID) {
      const nextDir: Dir = guard.dir === "right" ? "left" : "right";
      const bouncedX = guard.pos.x + (nextDir === "right" ? 1 : -1);
      return {
        ...guard,
        dir: nextDir,
        pos: { x: Math.max(0, Math.min(GRID - 1, bouncedX)), y: guard.pos.y },
      };
    }
    return { ...guard, pos: { x: nx, y: guard.pos.y } };
  }

  const ny = guard.pos.y + (guard.dir === "down" ? 1 : -1);
  if (ny < 0 || ny >= GRID) {
    const nextDir: Dir = guard.dir === "down" ? "up" : "down";
    const bouncedY = guard.pos.y + (nextDir === "down" ? 1 : -1);
    return {
      ...guard,
      dir: nextDir,
      pos: { x: guard.pos.x, y: Math.max(0, Math.min(GRID - 1, bouncedY)) },
    };
  }
  return { ...guard, pos: { x: guard.pos.x, y: ny } };
}

export default function CatNightPatrol() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [player, setPlayer] = useState<Pos>({ x: 0, y: 0 });
  const [rescues, setRescues] = useState<Pos[]>(() => createInitialRescues());
  const [guards, setGuards] = useState<PatrolGuard[]>(() =>
    createInitialGuards(),
  );
  const [stageCleared, setStageCleared] = useState(0);
  const [stealthHp, setStealthHp] = useState(3);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [turns, setTurns] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const phaseRef = useRef<Phase>("title");
  const playerRef = useRef<Pos>({ x: 0, y: 0 });
  const rescuesRef = useRef<Pos[]>(createInitialRescues());
  const guardsRef = useRef<PatrolGuard[]>(createInitialGuards());
  const stageRef = useRef(0);
  const hpRef = useRef(3);
  const scoreRef = useRef(0);
  const turnsRef = useRef(0);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    let active = true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (active && saved) setBest(Number(saved) || 0);
      const hidden = window.localStorage.getItem(GUIDE_HIDE_KEY) === "1";
      if (active && hidden) {
        setDontShowGuide(true);
        setShowGuideModal(true);
      }
    } catch {
      // ignore
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.07,
      type: OscillatorType = "sine",
      gainPeak = 0.09,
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
        // ignore
      }
    },
    [],
  );

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null)
      window.clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1050);
  }, []);

  const finishGame = useCallback(() => {
    phaseRef.current = "over";
    setPhase("over");
    setBest((cur) => {
      const next = Math.max(cur, scoreRef.current);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
    playTone(185, 0.22, "sawtooth", 0.1);
  }, [playTone]);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore
    }

    const startPos: Pos = { x: 0, y: 0 };
    const initRescues = createInitialRescues();
    const initGuards = createInitialGuards();

    playerRef.current = startPos;
    rescuesRef.current = initRescues;
    guardsRef.current = initGuards;
    stageRef.current = 0;
    hpRef.current = 3;
    scoreRef.current = 0;
    turnsRef.current = 0;

    phaseRef.current = "play";
    setPhase("play");
    setShowGuideModal(false);
    setPlayer(startPos);
    setRescues(initRescues);
    setGuards(initGuards);
    setStageCleared(0);
    setStealthHp(3);
    setScore(0);
    setTurns(0);
    setTimeLeft(ROUND_SEC);
    setToast(null);
    playTone(620, 0.08, "triangle", 0.1);
  }, [dontShowGuide, playTone]);

  const advanceTurn = useCallback(
    (delta: Pos | null) => {
      if (phaseRef.current !== "play") return;

      const cur = playerRef.current;
      const nextPos: Pos = delta
        ? {
            x: Math.max(0, Math.min(GRID - 1, cur.x + delta.x)),
            y: Math.max(0, Math.min(GRID - 1, cur.y + delta.y)),
          }
        : cur;

      playerRef.current = nextPos;
      setPlayer(nextPos);

      turnsRef.current += 1;
      setTurns(turnsRef.current);

      // 구조 대상 확인
      const remaining = rescuesRef.current.filter((r) => !samePos(r, nextPos));
      if (remaining.length < rescuesRef.current.length) {
        rescuesRef.current = remaining;
        setRescues(remaining);
        scoreRef.current += 140;
        setScore(scoreRef.current);
        showToast("길냥이 구조! +140점 (보금자리로 이동하세요)");
        playTone(820, 0.09, "triangle", 0.1);
      }

      // 경비 1턴 이동
      const movedGuards = guardsRef.current.map(stepGuard);
      guardsRef.current = movedGuards;
      setGuards(movedGuards);

      // 시야/충돌 판정
      const spotted = movedGuards.some((g) =>
        getSeenCells(g).some((cell) => samePos(cell, nextPos)),
      );
      if (spotted) {
        const nextHp = Math.max(0, hpRef.current - 1);
        hpRef.current = nextHp;
        setStealthHp(nextHp);
        scoreRef.current = Math.max(0, scoreRef.current - 50);
        setScore(scoreRef.current);
        showToast("순찰 불빛에 발각! -50점");
        playTone(170, 0.16, "sawtooth", 0.11);
        if (nextHp <= 0) {
          finishGame();
          return;
        }
      } else if (delta) {
        playTone(430, 0.04, "sine", 0.05);
      }

      // 모든 구조 완료 후 보금자리 복귀 시 다음 구역
      if (rescuesRef.current.length === 0 && samePos(nextPos, HOME_POS)) {
        const nextStage = stageRef.current + 1;
        stageRef.current = nextStage;
        setStageCleared(nextStage);
        const bonus = 260 + nextStage * 60;
        scoreRef.current += bonus;
        setScore(scoreRef.current);

        const resetPos: Pos = { x: 0, y: 0 };
        const nextRescues = createInitialRescues();
        const nextGuards: PatrolGuard[] = [
          ...createInitialGuards(),
          {
            id: 3,
            pos: { x: 3, y: nextStage % 2 === 0 ? 4 : 0 },
            dir: nextStage % 2 === 0 ? "left" : "down",
            axis: nextStage % 2 === 0 ? "h" : "v",
          },
        ];

        playerRef.current = resetPos;
        rescuesRef.current = nextRescues;
        guardsRef.current = nextGuards;
        setPlayer(resetPos);
        setRescues(nextRescues);
        setGuards(nextGuards);
        showToast(`구역 ${nextStage} 완료! +${bonus}점`);
        playTone(940, 0.14, "triangle", 0.12);
      }
    },
    [finishGame, playTone, showToast],
  );

  // 키보드 조작
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isTyping(e.target)) return;

      if (showGuideModal) {
        if (e.key === "Enter" || e.code === "Space" || e.key === "Escape") {
          e.preventDefault();
          startGame();
        }
        return;
      }

      if ((e.key === "r" || e.key === "R") && phaseRef.current === "over") {
        e.preventDefault();
        startGame();
        return;
      }
      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        setSoundOn((p) => !p);
        return;
      }
      if (e.key === "h" || e.key === "H" || e.key === "?") {
        e.preventDefault();
        setShowGuideModal(true);
        return;
      }
      if (phaseRef.current !== "play") return;

      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        advanceTurn({ x: 0, y: -1 });
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        advanceTurn({ x: 0, y: 1 });
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        advanceTurn({ x: -1, y: 0 });
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        advanceTurn({ x: 1, y: 0 });
      } else if (e.code === "Space" || e.key === ".") {
        e.preventDefault();
        advanceTurn(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showGuideModal, startGame, advanceTurn]);

  // 라운드 타이머
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          finishGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finishGame]);

  const seenSet = new Set<string>();
  for (const g of guards) {
    for (const c of getSeenCells(g)) seenSet.add(`${c.x},${c.y}`);
  }

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-indigo-950 px-3 py-3 text-slate-100 select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[420px] items-center justify-between rounded-2xl border border-indigo-800 bg-slate-950/90 px-3.5 py-2 text-xs font-bold">
        <span>⏱ {timeLeft}s</span>
        <span className="text-sm font-black text-amber-300">{score}점</span>
        <span>{"🐾".repeat(Math.max(0, stealthHp)) || "💫"}</span>
        <span>
          구역 {stageCleared} · {turns}턴
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="rounded-lg bg-indigo-900 px-2 py-1 text-[11px] text-indigo-100"
          >
            규칙 (H)
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-slate-200"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 5x5 골목 그리드 */}
      <div className="relative w-full max-w-[420px] rounded-3xl border border-indigo-800/80 bg-slate-950 p-3 shadow-xl">
        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: GRID * GRID }, (_, idx) => {
            const x = idx % GRID;
            const y = Math.floor(idx / GRID);
            const isPlayer = samePos(player, { x, y });
            const isHome = samePos(HOME_POS, { x, y });
            const isRescue = rescues.some((r) => samePos(r, { x, y }));
            const guardHere = guards.find((g) => samePos(g.pos, { x, y }));
            const isSeen = seenSet.has(`${x},${y}`);

            const dx = Math.abs(x - player.x);
            const dy = Math.abs(y - player.y);
            const adjacent = phase === "play" && dx + dy === 1;

            return (
              <button
                key={`${x}-${y}`}
                type="button"
                disabled={!adjacent}
                onClick={() =>
                  advanceTurn({ x: x - player.x, y: y - player.y })
                }
                className={`flex h-14 flex-col items-center justify-center rounded-2xl border text-lg transition ${
                  isPlayer
                    ? "border-amber-300 bg-amber-400/25 shadow-inner"
                    : guardHere
                      ? "border-rose-500 bg-rose-950/80"
                      : isSeen
                        ? "border-amber-500/50 bg-amber-500/15"
                        : isHome
                          ? "border-emerald-400/70 bg-emerald-950/60"
                          : adjacent
                            ? "cursor-pointer border-indigo-500/60 bg-indigo-900/40 hover:bg-indigo-800/50"
                            : "border-slate-800 bg-slate-900/70"
                }`}
              >
                <span>
                  {isPlayer
                    ? "🐈‍⬛"
                    : guardHere
                      ? "🚨"
                      : isRescue
                        ? "🐱"
                        : isHome
                          ? "🏠"
                          : isSeen
                            ? "🔦"
                            : ""}
                </span>
                {isHome && !isPlayer && (
                  <span className="text-[9px] font-bold text-emerald-300">
                    {rescues.length === 0 ? "OPEN" : "HOME"}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {toast && phase === "play" && (
          <div className="mt-2.5 rounded-xl border border-indigo-700 bg-indigo-950/95 px-3 py-1.5 text-center text-xs font-bold text-amber-200">
            {toast}
          </div>
        )}

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/80 p-5 text-center">
            <div className="text-lg font-black">관악 골목 야간순찰</div>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 순찰 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/88 p-5 text-center">
            <div className="text-xl font-black">순찰 종료!</div>
            <p className="text-xs text-slate-300">
              최종 {score}점 · 구역 {stageCleared} · 최고{" "}
              {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 순찰 (R)
            </button>
          </div>
        )}
      </div>

      {/* 방향 패드 + 대기 */}
      <div className="grid w-full max-w-[420px] grid-cols-3 gap-1.5 text-xs font-black">
        <div />
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={() => advanceTurn({ x: 0, y: -1 })}
          className="rounded-xl border border-indigo-700 bg-indigo-900/70 py-2.5 disabled:opacity-40"
        >
          ▲ (W)
        </button>
        <div />
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={() => advanceTurn({ x: -1, y: 0 })}
          className="rounded-xl border border-indigo-700 bg-indigo-900/70 py-2.5 disabled:opacity-40"
        >
          ◀ (A)
        </button>
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={() => advanceTurn(null)}
          className="rounded-xl border border-amber-400/60 bg-amber-400/20 py-2.5 text-amber-200 disabled:opacity-40"
        >
          대기 (Space)
        </button>
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={() => advanceTurn({ x: 1, y: 0 })}
          className="rounded-xl border border-indigo-700 bg-indigo-900/70 py-2.5 disabled:opacity-40"
        >
          ▶ (D)
        </button>
        <div />
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={() => advanceTurn({ x: 0, y: 1 })}
          className="rounded-xl border border-indigo-700 bg-indigo-900/70 py-2.5 disabled:opacity-40"
        >
          ▼ (S)
        </button>
        <div />
      </div>

      <div className="w-full max-w-[420px] text-center text-[11px] text-indigo-300/80">
        PC 키보드: <strong>WASD / ↑↓←→</strong> 이동 · <strong>Space</strong>{" "}
        대기 · <strong>M</strong> 소리 · <strong>R</strong> 재시작
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-indigo-700 bg-slate-950 p-5 text-white shadow-2xl">
            <span className="inline-block rounded-full bg-indigo-500/25 px-2.5 py-0.5 text-[11px] font-bold text-indigo-200">
              신작 스텔스 퍼즐
            </span>
            <h2 className="mt-2 text-xl font-black">관악 골목 야간순찰</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              불빛(🔦)을 피해 길냥이 3마리를 구조하고 보금자리(🏠)로 복귀하세요.
            </p>
            <ul className="mt-3 space-y-2 rounded-2xl border border-indigo-900 bg-indigo-950/60 p-3 text-xs text-slate-200">
              <li>
                • <strong>이동 (WASD / 방향키 / 인접 칸):</strong> 한 칸 움직일
                때마다 순찰대가 1칸 이동합니다.
              </li>
              <li>
                • <strong>대기 (Space):</strong> 제자리에서 불빛 흐름을
                읽습니다.
              </li>
              <li>
                • <strong>복귀:</strong> 길냥이를 모두 구조한 뒤 우측 하단
                보금자리로 들어가면 다음 구역!
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={dontShowGuide}
                onChange={(e) => setDontShowGuide(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              <span>다음부터 시작 시 자동으로 닫기</span>
            </label>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 순찰 시작 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
