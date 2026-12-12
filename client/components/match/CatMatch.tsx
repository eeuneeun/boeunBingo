"use client";

import { useEffect, useRef, useState } from "react";
import "./CatMatch.css";

type Diff = "easy" | "normal" | "hard";

interface Card {
  id: number;
  kind: number;
  open: boolean;
  done: boolean;
}

const BEST_KEY = "boeun-catmatch-best";
const FLIP_BACK_MS = 800;

const DIFFS: { value: Diff; label: string; cols: number; pairs: number }[] = [
  { value: "easy", label: "쉬움 · 6쌍", cols: 4, pairs: 6 },
  { value: "normal", label: "보통 · 8쌍", cols: 4, pairs: 8 },
  { value: "hard", label: "어려움 · 10쌍", cols: 5, pairs: 10 },
];

/* ───────────── 고양이 그림 ───────────── */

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

// 합치기 게임의 진화 고양이 11종
const CATS: Level[] = [
  { name: "아기냥", bg: "#F1ECFF", fur: "#E9E0FF", body: "#B9A4FF", scarf: "#FFB3D6", line: "#1A1240" },
  { name: "새끼냥", bg: "#E6DEFF", fur: "#D8CBFF", body: "#9C7DFF", scarf: "#FF8FC4", line: "#1A1240" },
  { name: "길냥이", bg: "#DCE6FF", fur: "#B9C3D6", body: "#6B7A99", scarf: "#5B8CFF", line: "#1A1240" },
  { name: "치즈냥", bg: "#FFE9C7", fur: "#FFB95C", body: "#E08A1E", scarf: "#FF5A5A", line: "#1A1240" },
  { name: "삼색냥", bg: "#FFE0E0", fur: "#FFF3E6", body: "#FF9F5A", scarf: "#2B1B6B", line: "#1A1240" },
  { name: "턱시도", bg: "#D8D4F0", fur: "#3A3A63", body: "#FFFFFF", scarf: "#FF3D9A", line: "#0B0820", eye: "#FFD84D" },
  { name: "샴냥", bg: "#F5E6DA", fur: "#F3DFC6", body: "#7A5A44", scarf: "#3D7BFF", line: "#1A1240" },
  { name: "깜냥이", bg: "#CFC6F5", fur: "#4B3F7A", body: "#2B1B6B", scarf: "#FF3D9A", line: "#0B0820", eye: "#FFD84D" },
  { name: "호랑이", bg: "#FFD8A8", fur: "#FF9A2E", body: "#C2550F", scarf: "#FFFFFF", line: "#1A1240" },
  { name: "백호", bg: "#C9F0FF", fur: "#FFFFFF", body: "#5BA7FF", scarf: "#6D3DF5", line: "#1A1240", crown: true },
  { name: "전설냥", bg: "#FFD84D", fur: "#FFF6C9", body: "#6D3DF5", scarf: "#FF3D9A", line: "#1A1240", crown: true },
];

// K 윤곽, L 털, W 눈빛, E 눈·입, N 코, P 몸, R 목도리, Y 왕관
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
    rows[1] = CROWN_ROW1;
    rows[2] = CROWN_ROW2;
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

function Paw() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <g fill="#fff" fillOpacity="0.9">
        <ellipse cx="16" cy="21" rx="7.5" ry="6" />
        <circle cx="6.5" cy="14.5" r="3.2" />
        <circle cx="12" cy="8.5" r="3.2" />
        <circle cx="20" cy="8.5" r="3.2" />
        <circle cx="25.5" cy="14.5" r="3.2" />
      </g>
    </svg>
  );
}

/* ───────────── 게임 로직 ───────────── */

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeDeck(pairs: number): Card[] {
  const kinds = shuffle(CATS.map((_, i) => i)).slice(0, pairs);
  return shuffle([...kinds, ...kinds]).map((kind, id) => ({
    id,
    kind,
    open: false,
    done: false,
  }));
}

const fmt = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/* ───────────── 컴포넌트 ───────────── */

interface Props {
  /** 지정하지 않으면 OS 다크모드 설정을 따라갑니다 */
  theme?: "light" | "dark";
}

export default function CatMatch({ theme }: Props) {
  const [diff, setDiff] = useState<Diff>("normal");
  const [deck, setDeck] = useState<Card[]>([]);
  const [first, setFirst] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [bests, setBests] = useState<Record<Diff, number>>({
    easy: 0,
    normal: 0,
    hard: 0,
  });
  const timers = useRef<number[]>([]);

  const cfg = DIFFS.find((d) => d.value === diff)!;

  const deal = (d: Diff) => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    const c = DIFFS.find((x) => x.value === d)!;
    setDeck(makeDeck(c.pairs));
    setFirst(null);
    setBusy(false);
    setMoves(0);
    setSeconds(0);
    setStarted(false);
    setFinished(false);
    setFresh(false);
  };

  // 서버/클라이언트 렌더 불일치를 피하려고 카드는 마운트 후에 섞기
  useEffect(() => {
    try {
      const b = { easy: 0, normal: 0, hard: 0 };
      (Object.keys(b) as Diff[]).forEach((k) => {
        b[k] = Number(localStorage.getItem(`${BEST_KEY}-${k}`)) || 0;
      });
      setBests(b);
    } catch {
      /* 저장소를 못 쓰면 이번 방문에만 기록 */
    }
    deal("normal");
    return () => timers.current.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!started || finished) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [started, finished]);

  const pickDiff = (d: Diff) => {
    setDiff(d);
    deal(d);
  };

  const finish = (m: number) => {
    setFinished(true);
    const prev = bests[diff];
    if (prev === 0 || m < prev) {
      setFresh(true);
      setBests((b) => ({ ...b, [diff]: m }));
      try {
        localStorage.setItem(`${BEST_KEY}-${diff}`, String(m));
      } catch {
        /* 무시 */
      }
    }
  };

  const flip = (i: number) => {
    if (busy || finished) return;
    const c = deck[i];
    if (!c || c.open || c.done) return;
    if (!started) setStarted(true);

    const next = deck.map((x, k) => (k === i ? { ...x, open: true } : x));

    if (first === null) {
      setDeck(next);
      setFirst(i);
      return;
    }

    const m = moves + 1;
    setMoves(m);

    if (deck[first].kind === c.kind) {
      const done = next.map((x, k) =>
        k === i || k === first ? { ...x, done: true } : x,
      );
      setDeck(done);
      setFirst(null);
      if (done.every((x) => x.done)) finish(m);
    } else {
      setDeck(next);
      setBusy(true);
      const a = first;
      const t = window.setTimeout(() => {
        setDeck((p) =>
          p.map((x, k) => (k === a || k === i ? { ...x, open: false } : x)),
        );
        setFirst(null);
        setBusy(false);
      }, FLIP_BACK_MS);
      timers.current.push(t);
    }
  };

  const slots = deck.length > 0 ? deck.length : cfg.pairs * 2;

  return (
    <div className="mt-root" data-theme={theme}>
      <h1 className="mt-title">고양이 짝맞추기</h1>
      <p className="mt-sub">같은 고양이 두 장을 찾아 모두 뒤집어 보세요.</p>

      <div className="mt-seg" role="group" aria-label="난이도">
        {DIFFS.map((d) => (
          <button
            key={d.value}
            type="button"
            aria-pressed={diff === d.value}
            onClick={() => pickDiff(d.value)}
          >
            {d.label}
          </button>
        ))}
      </div>

      <div className="mt-hud">
        <div className="mt-stat">
          <small>시도</small>
          <b>{moves}번</b>
        </div>
        <div className="mt-stat">
          <small>시간</small>
          <b>{fmt(seconds)}</b>
        </div>
        <div className="mt-stat">
          <small>최소 시도</small>
          <b>{bests[diff] > 0 ? `${bests[diff]}번` : "-"}</b>
        </div>
      </div>

      <div className="mt-stage">
        <div
          className="mt-board"
          style={{ ["--cols" as string]: cfg.cols }}
        >
          {Array.from({ length: slots }, (_, i) => {
            const c = deck[i];
            if (!c) {
              return (
                <div key={i} className="mt-card">
                  <div className="mt-inner">
                    <div className="mt-back">
                      <Paw />
                    </div>
                  </div>
                </div>
              );
            }
            const lv = CATS[c.kind];
            return (
              <button
                key={c.id}
                type="button"
                className={`mt-card${c.open || c.done ? " mt-open" : ""}${c.done ? " mt-done" : ""}`}
                aria-label={
                  c.open || c.done
                    ? `${i + 1}번 카드: ${lv.name}`
                    : `${i + 1}번 카드: 뒤집지 않음`
                }
                onClick={() => flip(i)}
              >
                <span className="mt-inner">
                  <span className="mt-back">
                    <Paw />
                  </span>
                  <span className="mt-front" style={{ background: lv.bg }}>
                    <CatFace level={lv} />
                    <span className="mt-name">{lv.name}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {finished && (
          <div className="mt-overlay">
            <div className="mt-panel">
              <h2 className="mt-panelTitle">모두 찾았어요!</h2>
              <p className="mt-panelText" role="status">
                {moves}번 만에 · {fmt(seconds)}
                {fresh ? " · 새 기록!" : ""}
              </p>
              <button type="button" className="mt-btn" onClick={() => deal(diff)}>
                다시 하기
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-bar">
        <button type="button" onClick={() => deal(diff)}>
          다시 섞기
        </button>
      </div>

      <p className="mt-help">
        카드를 눌러 뒤집어요. 두 장이 같으면 그대로 남고, 다르면 다시 뒤집혀요.
        적게 시도할수록 좋은 기록이에요.
      </p>
    </div>
  );
}
