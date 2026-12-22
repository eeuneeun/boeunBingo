"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// 비트마스크: 0=위(N), 1=오른쪽(E), 2=아래(S), 3=왼쪽(W)
type PipeKind = "straight" | "elbow" | "tee" | "source" | "goal";

type PipeTile = {
  id: number;
  kind: PipeKind;
  rot: number; // 0, 1, 2, 3 (90도 단위)
  locked?: boolean;
};

const SIZE = 4;
const STORAGE_KEY = "cat_pipe_best_stage";

const BASE_CONNECTIONS: Record<PipeKind, number[]> = {
  straight: [0, 2],
  elbow: [0, 1],
  tee: [0, 1, 3],
  source: [1],
  goal: [3],
};

function getOpenings(tile: PipeTile): Set<number> {
  const base = BASE_CONNECTIONS[tile.kind];
  return new Set(base.map((dir) => (dir + tile.rot) % 4));
}

function oppositeDir(dir: number): number {
  return (dir + 2) % 4;
}

function deltaDir(dir: number): [number, number] {
  if (dir === 0) return [-1, 0];
  if (dir === 1) return [0, 1];
  if (dir === 2) return [1, 0];
  return [0, -1];
}

function buildDeterministicBoard(): PipeTile[] {
  const layout: { kind: PipeKind; rot: number; locked?: boolean }[] = [
    { kind: "source", rot: 0, locked: true }, // (0,0) -> E(1)
    { kind: "elbow", rot: 2 }, // (0,1)
    { kind: "straight", rot: 1 }, // (0,2)
    { kind: "elbow", rot: 3 }, // (0,3)
    { kind: "elbow", rot: 0 }, // (1,0)
    { kind: "tee", rot: 1 }, // (1,1)
    { kind: "elbow", rot: 2 }, // (1,2)
    { kind: "straight", rot: 0 }, // (1,3)
    { kind: "straight", rot: 0 }, // (2,0)
    { kind: "elbow", rot: 1 }, // (2,1)
    { kind: "tee", rot: 3 }, // (2,2)
    { kind: "elbow", rot: 0 }, // (2,3)
    { kind: "elbow", rot: 1 }, // (3,0)
    { kind: "straight", rot: 1 }, // (3,1)
    { kind: "elbow", rot: 3 }, // (3,2)
    { kind: "goal", rot: 0, locked: true }, // (3,3) <- W(3)
  ];

  return layout.map((item, idx) => ({ id: idx, ...item }));
}

function buildStageBoard(stage: number): PipeTile[] {
  const base = buildDeterministicBoard();
  const pools: PipeKind[] =
    stage >= 3 ? ["straight", "elbow", "tee"] : ["straight", "elbow"];

  return base.map((tile, idx) => {
    if (tile.locked) return tile;
    const kind =
      idx === 5 || idx === 10
        ? "tee"
        : pools[Math.floor(Math.random() * pools.length)];
    const rot = Math.floor(Math.random() * 4);
    return { ...tile, kind, rot };
  });
}

function computeConnectedSet(board: PipeTile[]): {
  connected: Set<number>;
  goalReached: boolean;
} {
  const visited = new Set<number>();
  const queue: number[] = [0];
  visited.add(0);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const r = Math.floor(cur / SIZE);
    const c = cur % SIZE;
    const curOpen = getOpenings(board[cur]);

    for (const dir of curOpen) {
      const [dr, dc] = deltaDir(dir);
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) continue;
      const nIdx = nr * SIZE + nc;
      const nOpen = getOpenings(board[nIdx]);
      if (nOpen.has(oppositeDir(dir)) && !visited.has(nIdx)) {
        visited.add(nIdx);
        queue.push(nIdx);
      }
    }
  }

  return {
    connected: visited,
    goalReached: visited.has(SIZE * SIZE - 1),
  };
}

function PipeGlyph({ tile, powered }: { tile: PipeTile; powered: boolean }) {
  const openings = getOpenings(tile);
  const stroke = powered ? "#10B981" : "#64748B";

  return (
    <svg viewBox="0 0 64 64" className="h-12 w-12">
      {openings.has(0) && (
        <line
          x1="32"
          y1="0"
          x2="32"
          y2="32"
          stroke={stroke}
          strokeWidth="10"
          strokeLinecap="round"
        />
      )}
      {openings.has(1) && (
        <line
          x1="32"
          y1="32"
          x2="64"
          y2="32"
          stroke={stroke}
          strokeWidth="10"
          strokeLinecap="round"
        />
      )}
      {openings.has(2) && (
        <line
          x1="32"
          y1="32"
          x2="32"
          y2="64"
          stroke={stroke}
          strokeWidth="10"
          strokeLinecap="round"
        />
      )}
      {openings.has(3) && (
        <line
          x1="0"
          y1="32"
          x2="32"
          y2="32"
          stroke={stroke}
          strokeWidth="10"
          strokeLinecap="round"
        />
      )}
      <circle
        cx="32"
        cy="32"
        r="9"
        fill={
          tile.kind === "source"
            ? "#F59E0B"
            : tile.kind === "goal"
              ? "#EC4899"
              : "#FFFFFF"
        }
        stroke={stroke}
        strokeWidth="4"
      />
      {tile.kind === "source" && (
        <text x="32" y="37" textAnchor="middle" fontSize="14">
          🐱
        </text>
      )}
      {tile.kind === "goal" && (
        <text x="32" y="37" textAnchor="middle" fontSize="14">
          🐟
        </text>
      )}
    </svg>
  );
}

export default function CatPipe() {
  const [board, setBoard] = useState<PipeTile[]>(buildDeterministicBoard);
  const [stage, setStage] = useState(1);
  const [bestStage, setBestStage] = useState(1);
  const [moves, setMoves] = useState(0);
  const [clearedBanner, setClearedBanner] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setBestStage(Math.max(1, Number(saved) || 1));
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.07,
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

  const startStage = useCallback((nextStage: number) => {
    setStage(nextStage);
    setMoves(0);
    setClearedBanner(false);
    setBoard(buildStageBoard(nextStage));
  }, []);

  const handleRotate = useCallback(
    (id: number) => {
      if (clearedBanner) return;
      setBoard((prev) => {
        const next = prev.map((tile) =>
          tile.id === id && !tile.locked
            ? { ...tile, rot: (tile.rot + 1) % 4 }
            : tile,
        );
        const { goalReached } = computeConnectedSet(next);
        if (goalReached) {
          setClearedBanner(true);
          setBestStage((prevBest) => {
            const updated = Math.max(prevBest, stage);
            localStorage.setItem(STORAGE_KEY, String(updated));
            return updated;
          });
          [587.33, 783.99, 1046.5].forEach((f, idx) => {
            window.setTimeout(
              () => playTone(f, 0.11, "triangle", 0.13),
              idx * 65,
            );
          });
        } else {
          playTone(520, 0.05, "sine", 0.08);
        }
        return next;
      });
      setMoves((m) => m + 1);
    },
    [clearedBanner, stage, playTone],
  );

  const { connected } = computeConnectedSet(board);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>🧩 {stage}단계</span>
        <span className="text-indigo-600">↻ {moves}회</span>
        <span>👑 {bestStage}단계</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
        >
          {soundOn ? "🔊 ON" : "🔇 OFF"}
        </button>
      </div>

      {/* 파이프 보드 */}
      <div className="relative grid grid-cols-4 gap-2 rounded-3xl border-2 border-slate-900/15 bg-gradient-to-b from-slate-50 to-amber-50/70 p-3 shadow-md">
        {board.map((tile) => {
          const powered = connected.has(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              disabled={tile.locked || clearedBanner}
              onClick={() => handleRotate(tile.id)}
              className={`flex aspect-square items-center justify-center rounded-2xl border-2 transition active:scale-95 touch-manipulation ${
                powered
                  ? "border-emerald-400 bg-emerald-50/90 shadow-2xs"
                  : "border-slate-200 bg-white hover:border-amber-300"
              } ${tile.locked ? "cursor-default" : "cursor-pointer"}`}
            >
              <PipeGlyph tile={tile} powered={powered} />
            </button>
          );
        })}

        {clearedBanner && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/75 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black">🎉 {stage}단계 연결 완료!</div>
            <p className="text-xs text-slate-200">
              {moves}번 만에 고양이와 츄르 그릇을 이었어요.
            </p>
            <button
              type="button"
              onClick={() => startStage(stage + 1)}
              className="rounded-2xl bg-emerald-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-emerald-300 touch-manipulation"
            >
              ▶ 다음 단계 ({stage + 1}단계)
            </button>
          </div>
        )}
      </div>

      {/* 하단 컨트롤 */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-slate-500">
          초록색 파이프가 🐟까지 이어지면 클리어!
        </p>
        <button
          type="button"
          onClick={() => startStage(stage)}
          className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-200 touch-manipulation"
        >
          ↻ 다시 섞기
        </button>
      </div>
    </div>
  );
}
