"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./CatWhack.css";

const DURATION = 30_000; // 한 판 30초
const TICK = 50;
const BEST_KEY = "boeun-catwhack-best";
const LEAVE_MS = 150;

type Kind = "cat" | "gold" | "cuke";
type SpriteKind = Kind | "heart" | "dead";
type Phase = "menu" | "play" | "over";

const POINTS: Record<Kind, number> = { cat: 1, gold: 5, cuke: -3 };
const NAMES: Record<Kind, string> = {
  cat: "고양이",
  gold: "금빛 고양이",
  cuke: "오이",
};

interface Hole {
  kind: Kind | null;
  hit: boolean;
  until: number;
  seq: number;
  pop: { text: string; neg: boolean } | null;
  popUntil: number;
  /** 탭할 때마다 바뀌는 번호 (0이면 하트가 없음). 같은 칸을 연타해도 애니메이션이 다시 시작됨 */
  heartId: number;
  heartUntil: number;
  /** 오이를 눌렀을 때: 하트 대신 x_x 얼굴을 보여줌 */
  bad: boolean;
}

interface Game {
  phase: Phase;
  holes: Hole[];
  score: number;
  now: number;
  endAt: number;
  nextSpawn: number;
  seq: number;
  startBest: number;
  caught: number;
  taps: number;
}

/* ───────────── 도트 그림 ───────────── */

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

const CUKE_ROWS = [
  "................",
  "......KKKK......",
  "....KKGGGGKK....",
  "...KGGGGGGGGK...",
  "...KGHGGGGGGK...",
  "..KGGHGGDGGGGK..",
  "..KGGHGGGGGGGK..",
  "..KGGGGGGDGGGK..",
  "..KGGGDGGGGGGK..",
  "..KGGGGGGGGDGK..",
  "..KGDGGGGGGGGK..",
  "...KGGGGGGGGK...",
  "...KGGGGDGGGK...",
  "....KKGGGGKK....",
  "......KKKK......",
  "................",
];

// 탭할 때 올라오는 하트 (K 윤곽, R 하트, W 반짝임)
const HEART_ROWS = [
  "................",
  "...KKKK..KKKK...",
  "..KRRRRKKRRRRK..",
  ".KRRWWRRRRRRRRK.",
  ".KRWWRRRRRRRRRK.",
  ".KRRRRRRRRRRRRK.",
  ".KRRRRRRRRRRRRK.",
  "..KRRRRRRRRRRK..",
  "...KRRRRRRRRK...",
  "....KRRRRRRK....",
  ".....KRRRRK.....",
  "......KRRK......",
  ".......KK.......",
  "................",
  "................",
  "................",
];

// 오이를 눌렀을 때 나오는 x_x 얼굴 (K 윤곽, F 창백한 얼굴, E 눈, T 혀)
const DEAD_ROWS = [
  "................",
  "....KKKKKKKK....",
  "..KKFFFFFFFFKK..",
  ".KFFFFFFFFFFFFK.",
  ".KFFFFFFFFFFFFK.",
  ".KFFEFEFFFEFEFK.",
  ".KFFFEFFFFFEFFK.",
  ".KFFEFEFFFEFEFK.",
  ".KFFFFFFFFFFFFK.",
  ".KFFFFKKKKFFFFK.",
  ".KFFFFKTTKFFFFK.",
  "..KFFFKTTKFFFK..",
  "...KKKKTTKKKK...",
  "......KTTK......",
  ".......KK.......",
  "................",
];

const COLORS: Record<SpriteKind, Record<string, string>> = {
  cat: {
    K: "#1A1240",
    L: "#C9B8FF",
    W: "#FFFFFF",
    E: "#1A1240",
    M: "#1A1240",
    N: "#FF3D9A",
    P: "#6D3DF5",
    R: "#FF3D9A",
    Y: "#FFC83D",
  },
  gold: {
    K: "#1A1240",
    L: "#FFE27A",
    W: "#FFFFFF",
    E: "#1A1240",
    M: "#1A1240",
    N: "#FF3D9A",
    P: "#FF9A2E",
    R: "#FF3D9A",
    Y: "#FFFFFF",
  },
  cuke: {
    K: "#1A1240",
    G: "#4CC96B",
    D: "#2E9B4B",
    H: "#A6F0B8",
  },
  heart: {
    K: "#1A1240",
    R: "#FF3D9A",
    W: "#FFFFFF",
  },
  dead: {
    K: "#1A1240",
    F: "#C8E6A0",
    E: "#1A1240",
    T: "#FF6B8B",
  },
};

interface PixelRect {
  x: number;
  y: number;
  w: number;
  fill: string;
}

const rectCache = new Map<SpriteKind, PixelRect[]>();

function buildRects(kind: SpriteKind): PixelRect[] {
  const hit = rectCache.get(kind);
  if (hit) return hit;

  let rows: string[];
  if (kind === "cuke") {
    rows = CUKE_ROWS;
  } else if (kind === "heart") {
    rows = HEART_ROWS;
  } else if (kind === "dead") {
    rows = DEAD_ROWS;
  } else {
    rows = [...CAT_ROWS];
    if (kind === "gold") {
      rows[1] = CROWN_ROW1;
      rows[2] = CROWN_ROW2;
    }
  }

  const color = COLORS[kind];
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
  rectCache.set(kind, out);
  return out;
}

function Sprite({ kind }: { kind: SpriteKind }) {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {buildRects(kind).map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}

/* ───────────── 게임 로직 ───────────── */

const emptyHole = (): Hole => ({
  kind: null,
  hit: false,
  until: 0,
  seq: 0,
  pop: null,
  popUntil: 0,
  heartId: 0,
  heartUntil: 0,
  bad: false,
});
const emptyHoles = () => Array.from({ length: 9 }, emptyHole);

const IDLE: Game = {
  phase: "menu",
  holes: emptyHoles(),
  score: 0,
  now: 0,
  endAt: 0,
  nextSpawn: 0,
  seq: 0,
  startBest: 0,
  caught: 0,
  taps: 0,
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function begin(now: number, startBest: number): Game {
  return {
    phase: "play",
    holes: emptyHoles(),
    score: 0,
    now,
    endAt: now + DURATION,
    nextSpawn: now + 400,
    seq: 0,
    startBest,
    caught: 0,
    taps: 0,
  };
}

function step(g: Game, now: number): Game {
  if (g.phase !== "play") return g;
  if (now >= g.endAt) {
    return {
      ...g,
      now,
      phase: "over",
      holes: g.holes.map((h) => ({ ...emptyHole(), seq: h.seq })),
    };
  }

  const f = 1 - (g.endAt - now) / DURATION; // 0 → 1
  const holes = g.holes.map((h) => {
    let x = h;
    if (x.kind && now >= x.until) x = { ...x, kind: null, hit: false };
    if (x.pop && now >= x.popUntil) x = { ...x, pop: null };
    if (x.heartId && now >= x.heartUntil) x = { ...x, heartId: 0, bad: false };
    return x;
  });

  let nextSpawn = g.nextSpawn;
  let seq = g.seq;
  if (now >= nextSpawn) {
    const free: number[] = [];
    holes.forEach((h, i) => {
      if (!h.kind) free.push(i);
    });
    if (free.length > 0) {
      const i = free[(Math.random() * free.length) | 0];
      const r = Math.random();
      const kind: Kind =
        r < 0.08 ? "gold" : r < 0.08 + 0.16 + f * 0.08 ? "cuke" : "cat";
      const base = lerp(1150, 650, f) * (0.85 + Math.random() * 0.3);
      const life =
        kind === "gold" ? base * 0.75 : kind === "cuke" ? base * 1.05 : base;
      seq += 1;
      holes[i] = { ...holes[i], kind, hit: false, until: now + life, seq };
    }
    nextSpawn = now + lerp(750, 340, f) * (0.8 + Math.random() * 0.4);
  }

  return { ...g, now, holes, nextSpawn, seq };
}

function whack(g: Game, i: number, now: number): Game {
  if (g.phase !== "play") return g;

  // 빈 구멍을 누르면 아무 일도 일어나지 않아요 (이미 맞은 칸도 마찬가지)
  const h = g.holes[i];
  if (!h.kind || h.hit || now >= h.until) return g;

  const pts = POINTS[h.kind];
  const taps = g.taps + 1;
  const holes = g.holes.slice();
  holes[i] = {
    ...h,
    hit: true,
    until: now + 260,
    pop: { text: pts > 0 ? `+${pts}` : `${pts}`, neg: pts < 0 },
    popUntil: now + 650,
    // 고양이는 하트, 오이는 x_x 얼굴
    heartId: taps,
    heartUntil: now + (pts < 0 ? 800 : 700),
    bad: pts < 0,
  };
  return {
    ...g,
    now,
    holes,
    taps,
    score: Math.max(0, g.score + pts),
    caught: pts > 0 ? g.caught + 1 : g.caught,
  };
}

// 숫자패드 배열(7 8 9 / 4 5 6 / 1 2 3)과 Q W E / A S D / Z X C 모두 지원
const KEY_HOLE: Record<string, number> = {
  Digit7: 0,
  Digit8: 1,
  Digit9: 2,
  Digit4: 3,
  Digit5: 4,
  Digit6: 5,
  Digit1: 6,
  Digit2: 7,
  Digit3: 8,
  Numpad7: 0,
  Numpad8: 1,
  Numpad9: 2,
  Numpad4: 3,
  Numpad5: 4,
  Numpad6: 5,
  Numpad1: 6,
  Numpad2: 7,
  Numpad3: 8,
  KeyQ: 0,
  KeyW: 1,
  KeyE: 2,
  KeyA: 3,
  KeyS: 4,
  KeyD: 5,
  KeyZ: 6,
  KeyX: 7,
  KeyC: 8,
};

/* ───────────── 컴포넌트 ───────────── */

interface Props {
  /** 지정하지 않으면 OS 다크모드 설정을 따라갑니다 */
  theme?: "light" | "dark";
}

export default function CatWhack({ theme }: Props) {
  const [g, setG] = useState<Game>(IDLE);
  const [best, setBest] = useState(0);
  const bestRef = useRef(0);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(BEST_KEY)) || 0;
      bestRef.current = saved;
      setBest(saved);
    } catch {
      /* 저장소를 못 쓰면 이번 방문에만 기록 */
    }
  }, []);

  // 게임이 진행되는 동안에만 일정 간격으로 상태를 갱신
  useEffect(() => {
    if (g.phase !== "play") return;
    const id = setInterval(() => {
      const now = performance.now();
      setG((p) => step(p, now));
    }, TICK);
    return () => clearInterval(id);
  }, [g.phase]);

  // 판이 끝났을 때 최고 기록 저장
  useEffect(() => {
    if (g.phase === "over" && g.score > bestRef.current) {
      bestRef.current = g.score;
      setBest(g.score);
      try {
        localStorage.setItem(BEST_KEY, String(g.score));
      } catch {
        /* 무시 */
      }
    }
  }, [g.phase, g.score]);

  const start = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    setG(begin(performance.now(), bestRef.current));
  }, []);

  const hitHole = useCallback((i: number) => {
    const now = performance.now();
    setG((p) => whack(p, i, now));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
      )
        return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const hole = KEY_HOLE[e.code];
      if (hole !== undefined) {
        if (e.repeat) return;
        hitHole(hole);
        return;
      }
      if (e.code === "Space" && !(t instanceof HTMLButtonElement)) {
        e.preventDefault();
        setG((p) => {
          if (p.phase === "play") return p;
          return begin(performance.now(), bestRef.current);
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hitHole]);

  const playing = g.phase === "play";
  const left = playing
    ? Math.max(0, Math.ceil((g.endAt - g.now) / 1000))
    : DURATION / 1000;
  const pct = playing
    ? Math.max(0, Math.min(100, ((g.endAt - g.now) / DURATION) * 100))
    : 100;
  const fresh = g.phase === "over" && g.score > 0 && g.score > g.startBest;

  return (
    <div className="wk-root" data-theme={theme}>
      <h1 className="wk-title">냥 두더지 잡기</h1>
      <p className="wk-sub">
        구멍에서 튀어나오는 고양이를 30초 동안 톡톡 잡아요.
      </p>

      <div className="wk-hud">
        <div className="wk-stat">
          <small>남은 시간</small>
          <b>{left}초</b>
        </div>
        <div className="wk-stat">
          <small>점수</small>
          <b>{g.score}</b>
        </div>
        <div className="wk-stat">
          <small>최고</small>
          <b>{best}</b>
        </div>
      </div>

      <div
        className="wk-timer"
        role="progressbar"
        aria-label="남은 시간"
        aria-valuemin={0}
        aria-valuemax={DURATION / 1000}
        aria-valuenow={left}
      >
        <div className="wk-timerFill" style={{ width: `${pct}%` }} />
      </div>

      <div className="wk-stage">
        <div className="wk-board">
          {g.holes.map((h, i) => {
            const leaving = !!h.kind && !h.hit && g.now >= h.until - LEAVE_MS;
            return (
              <button
                key={i}
                type="button"
                className="wk-hole"
                aria-label={
                  h.kind && !h.hit
                    ? `${i + 1}번 구멍: ${NAMES[h.kind]}`
                    : `${i + 1}번 구멍: 비어 있음`
                }
                onPointerDown={(e) => {
                  e.preventDefault();
                  hitHole(i);
                }}
                onClick={(e) => {
                  // 키보드(Enter·Space)로 누른 경우만 처리 (마우스·터치는 pointerdown에서 처리)
                  if (e.detail === 0) hitHole(i);
                }}
              >
                <span className="wk-pit" />
                <span className="wk-window">
                  {h.kind && (
                    <span
                      key={h.seq}
                      className={`wk-ent${h.hit ? " wk-hit" : ""}${leaving ? " wk-leave" : ""}`}
                    >
                      <Sprite kind={h.kind} />
                    </span>
                  )}
                </span>
                <span className="wk-lip" />
                {h.pop && (
                  <span
                    key={`p${h.seq}`}
                    className={`wk-pop${h.pop.neg ? " wk-neg" : ""}`}
                  >
                    {h.pop.text}
                  </span>
                )}
                {h.heartId > 0 && (
                  <span
                    key={`h${h.heartId}`}
                    className={`wk-heart${h.bad ? " wk-dead" : ""}`}
                  >
                    <Sprite kind={h.bad ? "dead" : "heart"} />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {g.phase !== "play" && (
          <div className="wk-overlay">
            <div className="wk-panel">
              <h2 className="wk-panelTitle">
                {g.phase === "menu" ? "냥 두더지 잡기" : "시간 끝!"}
              </h2>
              <p className="wk-panelText" role="status">
                {g.phase === "menu"
                  ? "고양이는 +1, 금빛 고양이는 +5! 오이는 건드리면 -3이에요."
                  : `${g.score}점 · 고양이 ${g.caught}마리${
                      fresh ? " · 새 기록!" : ` · 최고 ${best}점`
                    }`}
              </p>
              <button type="button" className="wk-btn" onClick={start}>
                {g.phase === "menu" ? "시작하기" : "다시 하기"}
              </button>
            </div>
          </div>
        )}
      </div>

      <ul className="wk-legend" aria-label="점수표">
        {(["cat", "gold", "cuke"] as Kind[]).map((k) => (
          <li key={k}>
            <Sprite kind={k} />
            <span className="wk-legendName">{NAMES[k]}</span>
            <span className={`wk-legendVal${POINTS[k] < 0 ? " wk-neg" : ""}`}>
              {POINTS[k] > 0 ? `+${POINTS[k]}` : POINTS[k]}점
            </span>
          </li>
        ))}
      </ul>

      <p className="wk-help">
        화면을 터치하거나 클릭해요. 키보드는 숫자패드 배열(7 8 9 / 4 5 6 / 1 2
        3) 또는 Q W E / A S D / Z X C 키를 쓸 수 있어요. 시간이 갈수록 빨라져요.
      </p>
    </div>
  );
}
