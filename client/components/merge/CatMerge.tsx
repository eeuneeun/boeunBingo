"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./CatMerge.css";

const N = 4;
const GAP = 2.5; // 보드 폭 대비 %
const CELL = (100 - GAP * (N + 1)) / N; // 22.5
const BEST_KEY = "boeun-catmerge-best";
const WIN_VALUE = 2048;

type Dir = "left" | "right" | "up" | "down";

interface Tile {
  id: number;
  value: number;
  r: number;
  c: number;
  isNew?: boolean;
  merged?: boolean;
  dying?: boolean;
}

interface Game {
  tiles: Tile[];
  score: number;
  nextId: number;
  over: boolean;
  won: boolean;
  keepGoing: boolean;
  prev: Game | null;
}

/* ───────────── 고양이 단계 ───────────── */

interface Level {
  name: string;
  bg: string;
  fur: string;
  body: string;
  scarf: string;
  line: string;
  eye?: string;
  crown?: boolean;
}

// 2, 4, 8 ... 2048 순서
const LEVELS: Level[] = [
  {
    name: "아기냥",
    bg: "#F1ECFF",
    fur: "#E9E0FF",
    body: "#B9A4FF",
    scarf: "#FFB3D6",
    line: "#1A1240",
  },
  {
    name: "새끼냥",
    bg: "#E6DEFF",
    fur: "#D8CBFF",
    body: "#9C7DFF",
    scarf: "#FF8FC4",
    line: "#1A1240",
  },
  {
    name: "길냥이",
    bg: "#DCE6FF",
    fur: "#B9C3D6",
    body: "#6B7A99",
    scarf: "#5B8CFF",
    line: "#1A1240",
  },
  {
    name: "치즈냥",
    bg: "#FFE9C7",
    fur: "#FFB95C",
    body: "#E08A1E",
    scarf: "#FF5A5A",
    line: "#1A1240",
  },
  {
    name: "삼색냥",
    bg: "#FFE0E0",
    fur: "#FFF3E6",
    body: "#FF9F5A",
    scarf: "#2B1B6B",
    line: "#1A1240",
  },
  {
    name: "턱시도",
    bg: "#D8D4F0",
    fur: "#3A3A63",
    body: "#FFFFFF",
    scarf: "#FF3D9A",
    line: "#0B0820",
    eye: "#FFD84D",
  },
  {
    name: "샴냥",
    bg: "#F5E6DA",
    fur: "#F3DFC6",
    body: "#7A5A44",
    scarf: "#3D7BFF",
    line: "#1A1240",
  },
  {
    name: "깜냥이",
    bg: "#CFC6F5",
    fur: "#4B3F7A",
    body: "#2B1B6B",
    scarf: "#FF3D9A",
    line: "#0B0820",
    eye: "#FFD84D",
  },
  {
    name: "호랑이",
    bg: "#FFD8A8",
    fur: "#FF9A2E",
    body: "#C2550F",
    scarf: "#FFFFFF",
    line: "#1A1240",
  },
  {
    name: "백호",
    bg: "#C9F0FF",
    fur: "#FFFFFF",
    body: "#5BA7FF",
    scarf: "#6D3DF5",
    line: "#1A1240",
    crown: true,
  },
  {
    name: "전설냥",
    bg: "#FFD84D",
    fur: "#FFF6C9",
    body: "#6D3DF5",
    scarf: "#FF3D9A",
    line: "#1A1240",
    crown: true,
  },
];

const levelOf = (value: number): Level =>
  LEVELS[Math.min(LEVELS.length - 1, Math.max(0, Math.log2(value) - 1))];

// 16×16 도트 고양이 (K 윤곽, L 털, W 눈빛, E 눈·입, N 코, P 몸, R 목도리, Y 왕관)
const CAT_ROWS = [
  "................",
  "..KK........KK..",
  ".KLLK......KLLK.",
  ".KLLLKKKKKKLLLK.",
  "KLLLLLLLLLLLLLLK",
  "KLLLLLLLLLLLLLLK",
  "KLLWELLLLLLWELLK",
  "KLLEELLLLLLEELLK",
  "KLLLLLLNNLLLLLLK",
  "KLLLLLMLLMLLLLLK",
  "KLLLLLLMMLLLLLLK",
  ".KLLLLLLLLLLLLK.",
  "..KKKKKKKKKKKK..",
  "..KRRRRRRRRRRK..",
  "...KPPPPPPPPK...",
  "....KKKKKKKK....",
];
const CROWN_ROW1 = "..KK.Y.YY.Y.KK..";
const CROWN_ROW2 = ".KLLKYYYYYYKLLK.";

interface PixelRect {
  x: number;
  y: number;
  w: number;
  fill: string;
}

const rectCache = new Map<string, PixelRect[]>();

function buildRects(lv: Level): PixelRect[] {
  const hit = rectCache.get(lv.name);
  if (hit) return hit;

  const rows = [...CAT_ROWS];
  if (lv.crown) {
    rows[1] = CROWN_ROW1.padEnd(16, ".").slice(0, 16);
    rows[2] = CROWN_ROW2.padEnd(16, ".").slice(0, 16);
  }
  const color: Record<string, string> = {
    K: lv.line,
    L: lv.fur,
    W: "#FFFFFF",
    E: lv.eye ?? lv.line,
    M: lv.eye ?? lv.line,
    N: "#FF3D9A",
    P: lv.body,
    R: lv.scarf,
    Y: "#FFC83D",
  };

  const out: PixelRect[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x++;
        continue;
      }
      const s = x;
      while (x < row.length && row[x] === ch) x++;
      out.push({ x: s, y, w: x - s, fill: color[ch] });
    }
  });
  rectCache.set(lv.name, out);
  return out;
}

function CatFace({ level }: { level: Level }) {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {buildRects(level).map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}

/* ───────────── 게임 로직 ───────────── */

function spawn(
  tiles: Tile[],
  nextId: number,
): { tiles: Tile[]; nextId: number } {
  const used = new Set(tiles.filter((t) => !t.dying).map((t) => t.r * N + t.c));
  const empty: number[] = [];
  for (let i = 0; i < N * N; i++) if (!used.has(i)) empty.push(i);
  if (empty.length === 0) return { tiles, nextId };

  const cell = empty[(Math.random() * empty.length) | 0];
  const t: Tile = {
    id: nextId,
    value: Math.random() < 0.9 ? 2 : 4,
    r: Math.floor(cell / N),
    c: cell % N,
    isNew: true,
  };
  return { tiles: [...tiles, t], nextId: nextId + 1 };
}

function canMove(tiles: Tile[]): boolean {
  const alive = tiles.filter((t) => !t.dying);
  if (alive.length < N * N) return true;
  const v: number[][] = Array.from({ length: N }, () => Array(N).fill(0));
  alive.forEach((t) => (v[t.r][t.c] = t.value));
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (c + 1 < N && v[r][c] === v[r][c + 1]) return true;
      if (r + 1 < N && v[r][c] === v[r + 1][c]) return true;
    }
  }
  return false;
}

function createGame(): Game {
  let s = spawn([], 1);
  s = spawn(s.tiles, s.nextId);
  return {
    tiles: s.tiles,
    score: 0,
    nextId: s.nextId,
    over: false,
    won: false,
    keepGoing: false,
    prev: null,
  };
}

const EMPTY_GAME: Game = {
  tiles: [],
  score: 0,
  nextId: 1,
  over: false,
  won: false,
  keepGoing: false,
  prev: null,
};

/** 진행 방향의 벽에서부터 바깥쪽으로 이어지는 한 줄의 칸 좌표 */
function lineCells(dir: Dir, i: number): [number, number][] {
  return Array.from({ length: N }, (_, k): [number, number] => {
    if (dir === "left") return [i, k];
    if (dir === "right") return [i, N - 1 - k];
    if (dir === "up") return [k, i];
    return [N - 1 - k, i];
  });
}

/** 움직임이 없으면 null */
function move(g: Game, dir: Dir): Game | null {
  const grid: (Tile | null)[][] = Array.from({ length: N }, () =>
    Array(N).fill(null),
  );
  g.tiles.filter((t) => !t.dying).forEach((t) => (grid[t.r][t.c] = t));

  let nextId = g.nextId;
  let score = g.score;
  let changed = false;
  const alive: Tile[] = [];
  const dying: Tile[] = [];

  for (let i = 0; i < N; i++) {
    const cells = lineCells(dir, i);
    const line = cells
      .map(([r, c]) => grid[r][c])
      .filter((t): t is Tile => t !== null);

    let k = 0;
    for (let j = 0; j < line.length; j++) {
      const t = line[j];
      const nx = line[j + 1];
      const [r, c] = cells[k];

      if (nx && nx.value === t.value) {
        const value = t.value * 2;
        dying.push({ id: t.id, value: t.value, r, c, dying: true });
        dying.push({ id: nx.id, value: nx.value, r, c, dying: true });
        alive.push({ id: nextId++, value, r, c, merged: true });
        score += value;
        changed = true;
        j++;
      } else {
        if (t.r !== r || t.c !== c) changed = true;
        alive.push({ id: t.id, value: t.value, r, c });
      }
      k++;
    }
  }

  if (!changed) return null;

  const sp = spawn(alive, nextId);
  const reached = sp.tiles.some((t) => t.value >= WIN_VALUE);

  return {
    tiles: [...sp.tiles, ...dying],
    score,
    nextId: sp.nextId,
    over: !canMove(sp.tiles),
    won: g.won || reached,
    keepGoing: g.keepGoing,
    // 되돌리기용 스냅샷 (애니메이션 표시는 모두 제거)
    prev: {
      ...g,
      tiles: g.tiles
        .filter((t) => !t.dying)
        .map((t) => ({ id: t.id, value: t.value, r: t.r, c: t.c })),
      prev: null,
    },
  };
}

const KEY_DIR: Record<string, Dir> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  KeyA: "left",
  KeyD: "right",
  KeyW: "up",
  KeyS: "down",
};

const pos = (i: number) => GAP + i * (CELL + GAP);

/* ───────────── 컴포넌트 ───────────── */

interface Props {
  /** 지정하지 않으면 OS 다크모드 설정을 따라갑니다 */
  theme?: "light" | "dark";
}

export default function CatMerge({ theme }: Props) {
  const [g, setG] = useState<Game>(EMPTY_GAME);
  const [best, setBest] = useState(0);
  const bestRef = useRef(0);
  const startRef = useRef<{ x: number; y: number } | null>(null);

  // 서버/클라이언트 렌더 불일치를 피하려고 첫 판은 마운트 후에 만들기
  useEffect(() => {
    setG(createGame());
    try {
      const saved = Number(localStorage.getItem(BEST_KEY)) || 0;
      bestRef.current = saved;
      setBest(saved);
    } catch {
      /* 저장소를 못 쓰면 이번 방문에만 기록 */
    }
  }, []);

  useEffect(() => {
    if (g.score > bestRef.current) {
      bestRef.current = g.score;
      setBest(g.score);
      try {
        localStorage.setItem(BEST_KEY, String(g.score));
      } catch {
        /* 무시 */
      }
    }
  }, [g.score]);

  const doMove = useCallback((dir: Dir) => {
    setG((prev) => {
      if (prev.over || (prev.won && !prev.keepGoing)) return prev;
      return move(prev, dir) ?? prev;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEY_DIR[e.code];
      if (!dir || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
      )
        return;
      e.preventDefault();
      doMove(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doMove]);

  const newGame = () => setG(createGame());
  const undo = () => setG((p) => (p.prev ? { ...p.prev, prev: null } : p));
  const keepGoing = () => setG((p) => ({ ...p, keepGoing: true }));

  const topValue = g.tiles.reduce(
    (m, t) => (t.dying ? m : Math.max(m, t.value)),
    0,
  );
  const showWin = g.won && !g.keepGoing && !g.over;

  return (
    <div className="cm-root" data-theme={theme}>
      <div className="cm-head">
        <div>
          <h1 className="cm-title">고양이 합치기</h1>
          <p className="cm-sub">같은 고양이 둘을 합쳐 전설냥까지 키워요.</p>
        </div>
        <div className="cm-scores">
          <div className="cm-score">
            <small>점수</small>
            <b>{g.score}</b>
          </div>
          <div className="cm-score">
            <small>최고</small>
            <b>{best}</b>
          </div>
        </div>
      </div>

      <div className="cm-bar">
        <button type="button" onClick={newGame}>
          새 게임
        </button>
        <button type="button" onClick={undo} disabled={!g.prev}>
          한 칸 되돌리기
        </button>
      </div>

      <div className="cm-stage">
        <div
          className="cm-board"
          onPointerDown={(e) => {
            startRef.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={(e) => {
            const s = startRef.current;
            startRef.current = null;
            if (!s) return;
            const dx = e.clientX - s.x;
            const dy = e.clientY - s.y;
            const ax = Math.abs(dx);
            const ay = Math.abs(dy);
            if (Math.max(ax, ay) < 24) return;
            doMove(
              ax > ay ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up",
            );
          }}
          onPointerCancel={() => {
            startRef.current = null;
          }}
        >
          {Array.from({ length: N * N }, (_, i) => (
            <div
              key={i}
              className="cm-cell"
              style={{
                left: `${pos(i % N)}%`,
                top: `${pos(Math.floor(i / N))}%`,
              }}
            />
          ))}

          {g.tiles.map((t) => {
            const lv = levelOf(t.value);
            return (
              <div
                key={t.id}
                className={`cm-tile${t.dying ? " cm-dying" : ""}`}
                style={{
                  left: `${pos(t.c)}%`,
                  top: `${pos(t.r)}%`,
                  zIndex: t.dying ? 1 : t.merged ? 3 : 2,
                }}
              >
                <div
                  className={`cm-face${t.isNew ? " cm-new" : ""}${t.merged ? " cm-pop" : ""}`}
                  style={{ background: lv.bg }}
                  title={`${lv.name} (${t.value})`}
                >
                  <CatFace level={lv} />
                  <span className="cm-num">{t.value}</span>
                </div>
              </div>
            );
          })}
        </div>

        {g.over && (
          <div className="cm-overlay">
            <div className="cm-panel">
              <h2 className="cm-panelTitle">더 합칠 수 없어요</h2>
              <p className="cm-panelText">
                {g.score}점 · 가장 큰 고양이는 {levelOf(topValue || 2).name}
              </p>
              <button type="button" className="cm-btn" onClick={newGame}>
                다시 하기
              </button>
            </div>
          </div>
        )}

        {showWin && (
          <div className="cm-overlay">
            <div className="cm-panel">
              <h2 className="cm-panelTitle">전설냥이 태어났어요!</h2>
              <p className="cm-panelText">{g.score}점으로 2048을 만들었어요.</p>
              <div className="cm-panelRow">
                <button type="button" className="cm-btn" onClick={keepGoing}>
                  계속하기
                </button>
                <button
                  type="button"
                  className="cm-btn cm-btn2"
                  onClick={newGame}
                >
                  새 게임
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <p className="cm-help">
        방향키 · WASD · 화면 스와이프로 모든 고양이를 한 방향으로 밀어요.
      </p>

      <section aria-labelledby="cm-evo" className="cm-evo">
        <h2 id="cm-evo" className="cm-evoTitle">
          진화 순서
        </h2>
        <ol className="cm-legend">
          {LEVELS.map((lv, i) => (
            <li key={lv.name} style={{ background: lv.bg }}>
              <CatFace level={lv} />
              <span className="cm-legendName">{lv.name}</span>
              <span className="cm-legendVal">{2 ** (i + 1)}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
