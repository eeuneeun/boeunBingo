"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type CellKind = "empty" | "wall" | "hazard" | "switch" | "goal";

interface Pos {
  r: number;
  c: number;
}

interface StageSpec {
  moves: number;
  start: Pos;
  goal: Pos;
  switches: Pos[];
  hazards: Pos[];
  walls: Pos[];
}

const GRID_SIZE = 4;
const BEST_STORAGE_KEY = "cat_yarn_weave_best_v1";
const GUIDE_STORAGE_KEY = "cat_yarn_weave_hide_guide_v1";

const STAGES: StageSpec[] = [
  {
    moves: 11,
    start: { r: 0, c: 0 },
    goal: { r: 3, c: 3 },
    switches: [{ r: 1, c: 2 }],
    hazards: [{ r: 2, c: 1 }],
    walls: [
      { r: 0, c: 2 },
      { r: 2, c: 2 },
    ],
  },
  {
    moves: 13,
    start: { r: 3, c: 0 },
    goal: { r: 0, c: 3 },
    switches: [
      { r: 2, c: 1 },
      { r: 1, c: 3 },
    ],
    hazards: [
      { r: 1, c: 1 },
      { r: 2, c: 2 },
    ],
    walls: [
      { r: 0, c: 1 },
      { r: 3, c: 2 },
    ],
  },
  {
    moves: 14,
    start: { r: 0, c: 3 },
    goal: { r: 3, c: 0 },
    switches: [
      { r: 0, c: 1 },
      { r: 2, c: 2 },
    ],
    hazards: [
      { r: 1, c: 2 },
      { r: 2, c: 0 },
    ],
    walls: [
      { r: 1, c: 1 },
      { r: 3, c: 2 },
    ],
  },
];

function posKey(p: Pos) {
  return `${p.r},${p.c}`;
}

function CatSvg({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M9 20 L14 7 L23 16 Z"
        fill="#FF3D9A"
        stroke="#FDE047"
        strokeWidth="2"
      />
      <path
        d="M39 20 L34 7 L25 16 Z"
        fill="#FF3D9A"
        stroke="#FDE047"
        strokeWidth="2"
      />
      <circle
        cx="24"
        cy="28"
        r="14"
        fill="#6D3DF5"
        stroke="#EFE9FF"
        strokeWidth="2.2"
      />
      <circle cx="19" cy="26" r="2.2" fill="#FFFFFF" />
      <circle cx="29" cy="26" r="2.2" fill="#FFFFFF" />
      <polygon points="24,30 21.5,34 26.5,34" fill="#FF7AB8" />
    </svg>
  );
}

function YarnGoalSvg({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 48 48" className="h-7 w-7" aria-hidden="true">
      <circle
        cx="24"
        cy="24"
        r="14"
        fill={active ? "#FF3D9A" : "#312E81"}
        stroke={active ? "#FDE047" : "#A5B4FC"}
        strokeWidth="2.4"
      />
      <path
        d="M14 20 Q24 12 34 21 M13 28 Q24 37 35 27 M19 12 Q28 24 18 36"
        fill="none"
        stroke={active ? "#FEF08A" : "#C4B2FF"}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SwitchSvg({ pressed }: { pressed: boolean }) {
  return (
    <svg viewBox="0 0 48 48" className="h-6 w-6" aria-hidden="true">
      <polygon
        points="24,8 40,24 24,40 8,24"
        fill={pressed ? "#10B981" : "#1E293B"}
        stroke={pressed ? "#A7F3D0" : "#FDE047"}
        strokeWidth="2.5"
      />
      <circle cx="24" cy="24" r="5" fill={pressed ? "#ECFDF5" : "#FDE047"} />
    </svg>
  );
}

function HazardSvg() {
  return (
    <svg viewBox="0 0 48 48" className="h-6 w-6" aria-hidden="true">
      <polygon
        points="24,5 29,18 43,19 32,28 36,42 24,34 12,42 16,28 5,19 19,18"
        fill="#E11D48"
        stroke="#FDA4AF"
        strokeWidth="2"
      />
      <circle cx="24" cy="24" r="4" fill="#FFE4E6" />
    </svg>
  );
}

export default function CatYarnWeaveGame() {
  const [phase, setPhase] = useState<Phase>("title");
  const [stageIdx, setStageIdx] = useState(0);
  const [pos, setPos] = useState<Pos>(STAGES[0].start);
  const [movesLeft, setMovesLeft] = useState(STAGES[0].moves);
  const [activated, setActivated] = useState<string[]>([]);
  const [trail, setTrail] = useState<string[]>([posKey(STAGES[0].start)]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [statusMsg, setStatusMsg] = useState(
    "스위치를 모두 밟고 방적기에 도달하세요.",
  );

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const scoreRef = useRef(0);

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
      const next = Math.max(prev, finalScore);
      window.localStorage.setItem(BEST_STORAGE_KEY, String(next));
      setBest(next);
    } catch {
      setBest((prev) => Math.max(prev, finalScore));
    }
  }, []);

  const loadStage = useCallback((index: number) => {
    const spec = STAGES[index % STAGES.length];
    setStageIdx(index);
    setPos(spec.start);
    setMovesLeft(spec.moves);
    setActivated([]);
    setTrail([posKey(spec.start)]);
    setStatusMsg("스위치를 모두 밟고 방적기에 도달하세요.");
  }, []);

  const startGame = useCallback(() => {
    scoreRef.current = 0;
    setScore(0);
    setPausedByGuide(false);
    loadStage(0);
    setPhase("play");
  }, [loadStage]);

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

  const stepMove = useCallback(
    (dr: number, dc: number) => {
      if (phase !== "play" || pausedByGuide) return;
      const spec = STAGES[stageIdx % STAGES.length];
      const nr = pos.r + dr;
      const nc = pos.c + dc;
      if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) return;

      const isWall = spec.walls.some((w) => w.r === nr && w.c === nc);
      if (isWall) {
        setStatusMsg("벽에 막혔어요. 다른 경로를 선택하세요.");
        return;
      }

      const isHazard = spec.hazards.some((h) => h.r === nr && h.c === nc);
      if (isHazard) {
        saveBest(scoreRef.current);
        setStatusMsg("가시 함정에 걸렸습니다.");
        setPhase("over");
        return;
      }

      const nextMoves = movesLeft - 1;
      const nextPos = { r: nr, c: nc };
      const key = posKey(nextPos);
      const nextTrail = trail.includes(key) ? trail : [...trail, key];

      const isSwitch = spec.switches.some((s) => s.r === nr && s.c === nc);
      const nextActivated =
        isSwitch && !activated.includes(key) ? [...activated, key] : activated;

      const allSwitchesDone = nextActivated.length >= spec.switches.length;
      const reachedGoal = nr === spec.goal.r && nc === spec.goal.c;

      setPos(nextPos);
      setMovesLeft(nextMoves);
      setActivated(nextActivated);
      setTrail(nextTrail);

      if (reachedGoal && allSwitchesDone) {
        const gained = 300 + nextMoves * 45 + (stageIdx + 1) * 100;
        const nextScore = scoreRef.current + gained;
        scoreRef.current = nextScore;
        setScore(nextScore);
        saveBest(nextScore);
        const nextIdx = stageIdx + 1;
        loadStage(nextIdx);
        setStatusMsg(`스테이지 클리어! +${gained}점`);
        return;
      }

      if (reachedGoal && !allSwitchesDone) {
        setStatusMsg("방적기 잠금 해제에는 스위치 활성화를 먼저 마치세요.");
      }

      if (nextMoves <= 0) {
        saveBest(scoreRef.current);
        setStatusMsg("이동 횟수가 모두 소진되었습니다.");
        setPhase("over");
      }
    },
    [
      activated,
      loadStage,
      movesLeft,
      pausedByGuide,
      phase,
      pos,
      saveBest,
      stageIdx,
      trail,
    ],
  );

  useEffect(() => {
    if (showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== "play") return;
      if (e.key === "ArrowUp" || e.key.toLowerCase() === "w") {
        e.preventDefault();
        stepMove(-1, 0);
      } else if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") {
        e.preventDefault();
        stepMove(1, 0);
      } else if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
        e.preventDefault();
        stepMove(0, -1);
      } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
        e.preventDefault();
        stepMove(0, 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, pausedByGuide, showGuide, stepMove]);

  const spec = STAGES[stageIdx % STAGES.length];
  const allSwitchesDone = activated.length >= spec.switches.length;

  return (
    <div className="flex w-full flex-col overflow-hidden bg-black px-3 py-1.5 text-white select-none">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-1.5 rounded-3xl border-2 border-[#6D3DF5]/65 bg-slate-950 p-2.5">
        <header className="flex h-[52px] shrink-0 items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-black/70 px-3 text-xs font-bold sm:h-[58px] sm:text-sm">
          <div className="flex items-center gap-1.5">
            <span className="rounded-md bg-[#6D3DF5]/25 px-2 py-0.5 text-[#D6C8FF]">
              털실 방적소
            </span>
            <span className="text-cyan-300">S{stageIdx + 1}</span>
            <span className="font-mono text-amber-300">{score}점</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs text-[#FF7AB8]">
              {movesLeft}턴
            </span>
            <button
              type="button"
              onClick={openGuide}
              className="rounded-lg border border-slate-700 px-2.5 py-0.5 text-xs font-bold text-slate-100 hover:bg-slate-800"
            >
              룰
            </button>
            <span className="hidden rounded-lg bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-emerald-300 sm:inline-block">
              BEST {Math.max(best, score)}
            </span>
          </div>
        </header>

        <div className="rounded-xl border border-[#6D3DF5]/40 bg-[#6D3DF5]/12 px-2.5 py-1.5 text-center text-xs font-extrabold text-[#EFE9FF]">
          {pausedByGuide ? "룰 확인 중 (일시정지)" : statusMsg}
        </div>

        <div className="mx-auto grid aspect-square max-h-[296px] w-full max-w-[336px] grid-cols-4 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-2 sm:max-h-[340px]">
          {Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, idx) => {
            const r = Math.floor(idx / GRID_SIZE);
            const c = idx % GRID_SIZE;
            const key = posKey({ r, c });

            const isCat = pos.r === r && pos.c === c;
            const isGoal = spec.goal.r === r && spec.goal.c === c;
            const isSwitch = spec.switches.some((s) => s.r === r && s.c === c);
            const isPressed = activated.includes(key);
            const isHazard = spec.hazards.some((h) => h.r === r && h.c === c);
            const isWall = spec.walls.some((w) => w.r === r && w.c === c);
            const isTrail = trail.includes(key);

            let kind: CellKind = "empty";
            if (isWall) kind = "wall";
            else if (isHazard) kind = "hazard";
            else if (isGoal) kind = "goal";
            else if (isSwitch) kind = "switch";

            return (
              <div
                key={key}
                className={[
                  "flex items-center justify-center rounded-xl border transition",
                  kind === "wall"
                    ? "border-slate-700 bg-slate-800/90"
                    : isTrail
                      ? "border-[#FF3D9A]/60 bg-[#6D3DF5]/20"
                      : "border-slate-800 bg-slate-950",
                ].join(" ")}
              >
                {isCat ? (
                  <CatSvg className="h-7 w-7 sm:h-8 sm:w-8" />
                ) : kind === "goal" ? (
                  <YarnGoalSvg active={allSwitchesDone} />
                ) : kind === "switch" ? (
                  <SwitchSvg pressed={isPressed} />
                ) : kind === "hazard" ? (
                  <HazardSvg />
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="grid shrink-0 grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => stepMove(0, -1)}
            className="rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-white hover:border-[#6D3DF5]"
          >
            LEFT
          </button>
          <button
            type="button"
            onClick={() => stepMove(-1, 0)}
            className="rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-white hover:border-[#6D3DF5]"
          >
            UP
          </button>
          <button
            type="button"
            onClick={() => stepMove(1, 0)}
            className="rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-white hover:border-[#6D3DF5]"
          >
            DOWN
          </button>
          <button
            type="button"
            onClick={() => stepMove(0, 1)}
            className="rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-white hover:border-[#6D3DF5]"
          >
            RIGHT
          </button>
        </div>
      </div>

      {(phase === "title" || phase === "over") && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="mx-auto mb-2 flex justify-center">
              <CatSvg className="h-11 w-11" />
            </div>
            <div className="text-xl font-black">
              {phase === "title" ? "냥냥 털실 방적소" : "라운드 종료"}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {phase === "title"
                ? "제한된 턴 안에 다이아몬드 스위치를 모두 활성화한 뒤 털실 방적기에 도달하세요."
                : `최종 ${score}점 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-2.5 text-sm font-black text-white hover:bg-[#5b2ee0]"
            >
              {phase === "title" ? "시작하기" : "다시 도전"}
            </button>
          </div>
        </div>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="yarn-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#6D3DF5]/25 px-3 py-0.5 text-xs font-bold text-[#D6C8FF]">
                게임 방법
              </span>
              <button
                type="button"
                onClick={closeGuide}
                className="rounded-lg px-2.5 py-1 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                닫기
              </button>
            </div>
            <h2 id="yarn-guide-title" className="mt-2.5 text-xl font-black">
              냥냥 털실 방적소
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-200">
              <li>
                <strong className="text-white">이동:</strong> 방향키, WASD 또는
                하단 4버튼으로 한 칸씩 이동합니다.
              </li>
              <li>
                <strong className="text-emerald-300">스위치:</strong> 다이아몬드
                스위치를 모두 밟아야 털실 방적기가 활성화됩니다.
              </li>
              <li>
                <strong className="text-rose-400">함정:</strong> 붉은 별 함정을
                밟거나 턴이 소진되면 종료됩니다.
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-200">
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
