"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type IngredientKind = "herb" | "berry" | "churu";

interface Pos {
  r: number;
  c: number;
}

interface IngredientNode {
  id: string;
  r: number;
  c: number;
  kind: IngredientKind;
}

interface StageSpec {
  name: string;
  rows: number;
  cols: number;
  turns: number;
  start: Pos;
  cauldron: Pos;
  walls: Pos[];
  hazards: Pos[];
  nodes: IngredientNode[];
  targetOrder: IngredientKind[];
}

interface HistorySnap {
  player: Pos;
  turnsLeft: number;
  collected: IngredientKind[];
  remainingNodes: IngredientNode[];
}

const BEST_KEY = "cat_potion_lab_best_v1";
const GUIDE_KEY = "cat_potion_lab_hide_guide_v1";

const STAGES: StageSpec[] = [
  {
    name: "1공방 · 라떼처방",
    rows: 5,
    cols: 5,
    turns: 16,
    start: { r: 0, c: 0 },
    cauldron: { r: 4, c: 4 },
    walls: [
      { r: 1, c: 2 },
      { r: 2, c: 2 },
      { r: 3, c: 1 },
    ],
    hazards: [
      { r: 2, c: 0 },
      { r: 3, c: 3 },
    ],
    nodes: [
      { id: "n1", r: 0, c: 3, kind: "herb" },
      { id: "n2", r: 2, c: 4, kind: "berry" },
      { id: "n3", r: 4, c: 1, kind: "churu" },
    ],
    targetOrder: ["herb", "berry", "churu"],
  },
  {
    name: "2공방 · 야간블렌드",
    rows: 5,
    cols: 5,
    turns: 18,
    start: { r: 4, c: 0 },
    cauldron: { r: 0, c: 4 },
    walls: [
      { r: 1, c: 1 },
      { r: 2, c: 3 },
      { r: 3, c: 2 },
    ],
    hazards: [
      { r: 1, c: 3 },
      { r: 3, c: 0 },
      { r: 2, c: 1 },
    ],
    nodes: [
      { id: "m1", r: 4, c: 3, kind: "berry" },
      { id: "m2", r: 2, c: 2, kind: "herb" },
      { id: "m3", r: 0, c: 1, kind: "churu" },
      { id: "m4", r: 1, c: 4, kind: "herb" },
    ],
    targetOrder: ["berry", "herb", "churu", "herb"],
  },
];

// 16x16 도트 매트릭스 렌더러 (0: 투명, 1~5: 팔레트)
function PixelMatrix({
  rows,
  palette,
  className = "h-8 w-8",
}: {
  rows: string[];
  palette: Record<string, string>;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {rows.map((line, y) =>
        line.split("").map((ch, x) => {
          if (ch === ".") return null;
          const fill = palette[ch];
          if (!fill) return null;
          return (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width={1}
              height={1}
              fill={fill}
            />
          );
        }),
      )}
    </svg>
  );
}

const CAT_PIXELS = [
  "..11........11..",
  ".1221......1221.",
  ".12321....12321.",
  ".12332222223321.",
  "..1233333333321.",
  "..1333333333331.",
  "..1344333334431.",
  "..1355333335531.",
  "..1333322233331.",
  "..1332235322331.",
  ".113333333333311",
  ".123333333333321",
  "..11222222222211",
  "...123333333321.",
  "...112222222211.",
  "....11......11..",
];

const CAT_PALETTE = {
  "1": "#1E1035",
  "2": "#6D3DF5",
  "3": "#FF3D9A",
  "4": "#FFFFFF",
  "5": "#FDE047",
};

const CAULDRON_PIXELS = [
  ".....111111.....",
  "....12222221....",
  "...1233333321...",
  "..111111111111..",
  "..144444444441..",
  ".14554444445541.",
  ".14444444444441.",
  ".14444444444441.",
  "..144444444441..",
  "...1111111111...",
  "....11....11....",
  "................",
  "................",
  "................",
  "................",
  "................",
];

const CAULDRON_PALETTE = {
  "1": "#18102A",
  "2": "#FF3D9A",
  "3": "#FDE047",
  "4": "#4C1D95",
  "5": "#A78BFA",
};

const HAZARD_PIXELS = [
  ".......11.......",
  "......1221......",
  "..11..1221..11..",
  ".1331.1221.1331.",
  "..133112211331..",
  "...1122222211...",
  "111223333322111.",
  "1222334444332221",
  "1222334444332221",
  "111223333322111.",
  "...1122222211...",
  "..133112211331..",
  ".1331.1221.1331.",
  "..11..1221..11..",
  "......1221......",
  ".......11.......",
];

const HAZARD_PALETTE = {
  "1": "#4C0519",
  "2": "#E11D48",
  "3": "#FB7185",
  "4": "#FFE4E6",
};

const NODE_PIXELS = [
  ".....111111.....",
  ".....122221.....",
  ".....112211.....",
  "....13333331....",
  "...1344333331...",
  "..134433333331..",
  "..133333333331..",
  "..133333333331..",
  "..133333333331..",
  "...1333333331...",
  "....11111111....",
  "................",
  "................",
  "................",
  "................",
  "................",
];

const NODE_PALETTES: Record<IngredientKind, Record<string, string>> = {
  herb: { "1": "#064E3B", "2": "#A7F3D0", "3": "#10B981", "4": "#ECFDF5" },
  berry: { "1": "#500724", "2": "#FBCFE8", "3": "#FF3D9A", "4": "#FDF2F8" },
  churu: { "1": "#451A03", "2": "#FEF08A", "3": "#F59E0B", "4": "#FFFBEB" },
};

const KIND_LABEL: Record<IngredientKind, string> = {
  herb: "민트",
  berry: "베리",
  churu: "츄르",
};

export default function CatPotionLabGame() {
  const [phase, setPhase] = useState<Phase>("title");
  const [stageIdx, setStageIdx] = useState(0);
  const [player, setPlayer] = useState<Pos>(STAGES[0].start);
  const [turnsLeft, setTurnsLeft] = useState(STAGES[0].turns);
  const [collected, setCollected] = useState<IngredientKind[]>([]);
  const [nodes, setNodes] = useState<IngredientNode[]>(STAGES[0].nodes);
  const [history, setHistory] = useState<HistorySnap[]>([]);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [statusMsg, setStatusMsg] = useState(
    "레시피 순서대로 원료를 모아 가마로!",
  );

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const scoreRef = useRef(0);
  const stage = STAGES[stageIdx % STAGES.length];

  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(BEST_KEY) ?? "0");
      if (Number.isFinite(saved) && saved > 0) setBest(saved);
      if (window.localStorage.getItem(GUIDE_KEY) !== "1") setShowGuide(true);
    } catch {
      setShowGuide(true);
    }
  }, []);

  const saveBest = useCallback((finalScore: number) => {
    try {
      const prev = Number(window.localStorage.getItem(BEST_KEY) ?? "0");
      const next = Math.max(prev, finalScore);
      window.localStorage.setItem(BEST_KEY, String(next));
      setBest(next);
    } catch {
      setBest((prev) => Math.max(prev, finalScore));
    }
  }, []);

  const loadStage = useCallback((idx: number) => {
    const next = STAGES[idx % STAGES.length];
    setStageIdx(idx);
    setPlayer(next.start);
    setTurnsLeft(next.turns);
    setCollected([]);
    setNodes(next.nodes.map((n) => ({ ...n })));
    setHistory([]);
    setStatusMsg("레시피 순서대로 원료를 모아 가마로!");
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
      if (hideGuideAgain) window.localStorage.setItem(GUIDE_KEY, "1");
    } catch {
      // ignore
    }
    setShowGuide(false);
    setPausedByGuide(false);
  }, [hideGuideAgain]);

  const undoMove = useCallback(() => {
    if (phase !== "play" || pausedByGuide || history.length === 0) return;
    const prev = history[history.length - 1];
    setPlayer(prev.player);
    setTurnsLeft(prev.turnsLeft);
    setCollected(prev.collected);
    setNodes(prev.remainingNodes);
    setHistory((h) => h.slice(0, -1));
    setStatusMsg("한 수 되돌렸습니다.");
  }, [history, pausedByGuide, phase]);

  const tryMove = useCallback(
    (dr: number, dc: number) => {
      if (phase !== "play" || pausedByGuide) return;
      const nr = player.r + dr;
      const nc = player.c + dc;
      if (nr < 0 || nr >= stage.rows || nc < 0 || nc >= stage.cols) return;
      if (stage.walls.some((w) => w.r === nr && w.c === nc)) return;

      if (stage.hazards.some((h) => h.r === nr && h.c === nc)) {
        saveBest(scoreRef.current);
        setStatusMsg("독초 함정에 닿아 조제가 실패했습니다.");
        setPhase("over");
        return;
      }

      const nextTurns = turnsLeft - 1;
      const hitNodeIdx = nodes.findIndex((n) => n.r === nr && n.c === nc);
      let nextCollected = collected;
      let nextNodes = nodes;

      if (hitNodeIdx !== -1) {
        const picked = nodes[hitNodeIdx];
        const expected = stage.targetOrder[collected.length];
        if (picked.kind !== expected) {
          saveBest(scoreRef.current);
          setStatusMsg(`순서 오류! 다음 원료는 ${KIND_LABEL[expected]}입니다.`);
          setPhase("over");
          return;
        }
        nextCollected = [...collected, picked.kind];
        nextNodes = nodes.filter((_, i) => i !== hitNodeIdx);
      }

      setHistory((h) => [
        ...h,
        { player, turnsLeft, collected, remainingNodes: nodes },
      ]);
      setPlayer({ r: nr, c: nc });
      setTurnsLeft(nextTurns);
      setCollected(nextCollected);
      setNodes(nextNodes);

      const atCauldron = nr === stage.cauldron.r && nc === stage.cauldron.c;
      const recipeDone = nextCollected.length === stage.targetOrder.length;

      if (atCauldron && recipeDone) {
        const gained = 320 + nextTurns * 35 + (stageIdx + 1) * 120;
        const nextScore = scoreRef.current + gained;
        scoreRef.current = nextScore;
        setScore(nextScore);
        saveBest(nextScore);
        loadStage(stageIdx + 1);
        setStatusMsg(`레시피 완성! +${gained}점`);
        return;
      }

      if (nextTurns <= 0) {
        saveBest(scoreRef.current);
        setStatusMsg("턴이 모두 소진되었습니다.");
        setPhase("over");
      }
    },
    [
      collected,
      loadStage,
      nodes,
      pausedByGuide,
      phase,
      player,
      saveBest,
      stage,
      stageIdx,
      turnsLeft,
    ],
  );

  useEffect(() => {
    if (showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== "play") return;
      const k = e.key.toLowerCase();
      if (e.key === "ArrowUp" || k === "w") {
        e.preventDefault();
        tryMove(-1, 0);
      } else if (e.key === "ArrowDown" || k === "s") {
        e.preventDefault();
        tryMove(1, 0);
      } else if (e.key === "ArrowLeft" || k === "a") {
        e.preventDefault();
        tryMove(0, -1);
      } else if (e.key === "ArrowRight" || k === "d") {
        e.preventDefault();
        tryMove(0, 1);
      } else if (k === "z") {
        e.preventDefault();
        undoMove();
      } else if (k === "r") {
        e.preventDefault();
        loadStage(stageIdx);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [loadStage, phase, showGuide, stageIdx, tryMove, undoMove]);

  return (
    <div className="flex w-full flex-col overflow-hidden bg-black px-3 py-1.5 text-white select-none">
      <div className="mx-auto flex max-h-full w-full max-w-sm flex-col gap-1.5 rounded-3xl border-2 border-[#6D3DF5]/65 bg-slate-950 p-2.5">
        <header className="flex h-[50px] shrink-0 items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-black/70 px-3 text-xs font-bold sm:h-[54px] sm:text-sm">
          <div className="flex items-center gap-1.5">
            <span className="rounded-md bg-[#6D3DF5]/25 px-2 py-0.5 text-[#D6C8FF]">
              냥약국
            </span>
            <span className="text-cyan-300">S{stageIdx + 1}</span>
            <span className="font-mono text-amber-300">{score}점</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs text-[#FF7AB8]">
              {turnsLeft}턴
            </span>
            <button
              type="button"
              onClick={openGuide}
              className="rounded-lg border border-slate-700 px-2 py-0.5 text-xs font-bold text-slate-100 hover:bg-slate-800"
            >
              룰
            </button>
          </div>
        </header>

        {/* 주문 레시피 바 */}
        <div className="flex shrink-0 items-center justify-between gap-1.5 rounded-xl border border-[#6D3DF5]/40 bg-[#6D3DF5]/12 px-2.5 py-1.5 text-[11px] font-bold">
          <span className="truncate text-[#EFE9FF]">
            {pausedByGuide ? "일시정지" : statusMsg}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            {stage.targetOrder.map((kind, i) => {
              const done = i < collected.length;
              const current = i === collected.length;
              return (
                <span
                  key={`${kind}-${i}`}
                  className={[
                    "rounded px-1.5 py-0.5 font-mono text-[10px]",
                    done
                      ? "bg-emerald-400 text-slate-950"
                      : current
                        ? "bg-amber-300 text-slate-950"
                        : "bg-slate-800 text-slate-300",
                  ].join(" ")}
                >
                  {KIND_LABEL[kind]}
                </span>
              );
            })}
          </div>
        </div>

        {/* 픽셀아트 공방 보드 */}
        <div
          className="mx-auto grid aspect-square max-h-[296px] min-h-0 w-full max-w-[336px] flex-1 gap-1 rounded-2xl border border-slate-800 bg-[#0d081d] p-2 sm:max-h-[332px]"
          style={{
            gridTemplateColumns: `repeat(${stage.cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${stage.rows}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: stage.rows * stage.cols }, (_, idx) => {
            const r = Math.floor(idx / stage.cols);
            const c = idx % stage.cols;
            const isWall = stage.walls.some((w) => w.r === r && w.c === c);
            const isHazard = stage.hazards.some((h) => h.r === r && h.c === c);
            const isCauldron = stage.cauldron.r === r && stage.cauldron.c === c;
            const node = nodes.find((n) => n.r === r && n.c === c);
            const isPlayer = player.r === r && player.c === c;

            return (
              <div
                key={`${r}-${c}`}
                className={[
                  "flex items-center justify-center rounded-lg border",
                  isWall
                    ? "border-slate-700 bg-slate-800/95"
                    : isCauldron
                      ? "border-amber-300/70 bg-amber-950/35"
                      : "border-slate-800/80 bg-slate-950/90",
                ].join(" ")}
              >
                {isPlayer ? (
                  <PixelMatrix
                    rows={CAT_PIXELS}
                    palette={CAT_PALETTE}
                    className="h-8 w-8 sm:h-9 sm:w-9"
                  />
                ) : node ? (
                  <PixelMatrix
                    rows={NODE_PIXELS}
                    palette={NODE_PALETTES[node.kind]}
                    className="h-7 w-7 sm:h-8 sm:w-8"
                  />
                ) : isHazard ? (
                  <PixelMatrix
                    rows={HAZARD_PIXELS}
                    palette={HAZARD_PALETTE}
                    className="h-7 w-7 sm:h-8 sm:w-8"
                  />
                ) : isCauldron ? (
                  <PixelMatrix
                    rows={CAULDRON_PIXELS}
                    palette={CAULDRON_PALETTE}
                    className="h-8 w-8 sm:h-9 sm:w-9"
                  />
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="grid shrink-0 grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => tryMove(0, -1)}
            className="rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-white hover:border-[#6D3DF5]"
          >
            LEFT
          </button>
          <button
            type="button"
            onClick={() => tryMove(-1, 0)}
            className="rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-white hover:border-[#6D3DF5]"
          >
            UP
          </button>
          <button
            type="button"
            onClick={() => tryMove(1, 0)}
            className="rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-white hover:border-[#6D3DF5]"
          >
            DOWN
          </button>
          <button
            type="button"
            onClick={() => tryMove(0, 1)}
            className="rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-black text-white hover:border-[#6D3DF5]"
          >
            RIGHT
          </button>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={undoMove}
            className="rounded-xl border border-slate-700 bg-slate-900 py-1.5 text-xs font-black text-slate-200 disabled:opacity-40"
          >
            되돌리기 (Z)
          </button>
          <button
            type="button"
            onClick={() => loadStage(stageIdx)}
            className="rounded-xl border border-slate-700 bg-slate-900 py-1.5 text-xs font-black text-slate-200 hover:border-slate-500"
          >
            초기화 (R)
          </button>
        </div>
      </div>

      {(phase === "title" || phase === "over") && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="mx-auto mb-2 flex justify-center">
              <PixelMatrix
                rows={CAT_PIXELS}
                palette={CAT_PALETTE}
                className="h-14 w-14"
              />
            </div>
            <div className="text-xl font-black">
              {phase === "title" ? "냥냥 약국 조제" : "조제 종료"}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {phase === "title"
                ? "레시피 순서대로 약병을 줍고 독초를 피해 가마에 도달하세요!"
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
          aria-labelledby="potion-guide-title"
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
            <h2 id="potion-guide-title" className="mt-2.5 text-xl font-black">
              냥냥 약국 조제
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-200">
              <li>
                <strong className="text-amber-300">순서 수집:</strong> 상단
                레시피 칩 순서(민트→베리→츄르 등)대로 원료를 수집하세요.
              </li>
              <li>
                <strong className="text-rose-400">독초 주의:</strong> 붉은 가시
                독초를 밟거나 순서가 틀리면 즉시 종료됩니다.
              </li>
              <li>
                <strong className="text-emerald-300">완성:</strong> 원료를 모두
                모은 뒤 가마 칸에 들어가면 클리어!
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
