"use client";

import { useEffect, useRef, useState } from "react";
import {
  CAP,
  cloneTubes,
  isWin,
  makeLevel,
  pour,
  solve,
  type Tube,
} from "./churuSortLogic";
import "./CatChuruSort.css";

const LEVEL_KEY = "boeun-churusort-level";
const SOUND_KEY = "boeun-churusort-sound";

// 츄르 색 (색을 구분하기 어려운 사람을 위해 모양 표시도 함께 넣어요)
const COLORS = [
  "#FF6B9A",
  "#FFA23A",
  "#FFD84D",
  "#5CC97E",
  "#4FB7F5",
  "#8F73F2",
  "#2CCFC0",
  "#E5384F",
  "#B0B7C9",
];
const NAMES = ["분홍", "주황", "노랑", "초록", "파랑", "보라", "민트", "빨강", "회색"];

const INTRO = "같은 색 츄르를 한 컵에 모아 주세요!";

/* ───────────── 소리 ───────────── */

let audio: AudioContext | null = null;

function getAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!audio) {
      const C =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!C) return null;
      audio = new C();
    }
    if (audio.state === "suspended") void audio.resume();
    return audio;
  } catch {
    return null;
  }
}

function tone(
  freq: number,
  dur: number,
  o: { type?: OscillatorType; gain?: number; delay?: number; to?: number } = {},
) {
  const ac = getAudio();
  if (!ac) return;
  const t0 = ac.currentTime + (o.delay ?? 0);
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  g.gain.setValueAtTime(o.gain ?? 0.06, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const sfx = {
  select: () => tone(660, 0.08, { type: "triangle" }),
  pour: () => {
    tone(520, 0.16, { to: 300 });
    tone(420, 0.14, { delay: 0.07, to: 250 });
  },
  error: () => tone(160, 0.18, { type: "sawtooth", gain: 0.04 }),
  win: () =>
    [523, 659, 784, 1047].forEach((f, i) =>
      tone(f, 0.22, { type: "triangle", delay: i * 0.1 }),
    ),
};

/* ───────────── 모양 표시 ───────────── */

function Mark({ i }: { i: number }) {
  const common = { fill: "#1A1240", fillOpacity: 0.55 };
  let shape: React.ReactNode;
  switch (i % 9) {
    case 0:
      shape = <circle cx="5" cy="5" r="3.4" {...common} />;
      break;
    case 1:
      shape = <rect x="1.8" y="1.8" width="6.4" height="6.4" rx="1" {...common} />;
      break;
    case 2:
      shape = <path d="M5 1.2L9 8.6H1Z" {...common} />;
      break;
    case 3:
      shape = <path d="M5 .8L9.2 5L5 9.2L.8 5Z" {...common} />;
      break;
    case 4:
      shape = <path d="M4 1H6V4H9V6H6V9H4V6H1V4H4Z" {...common} />;
      break;
    case 5:
      shape = (
        <path
          d="M5 .8l1.3 2.8 3 .4-2.2 2.1.6 3L5 7.6 2.3 9.1l.6-3L.7 4l3-.4z"
          {...common}
        />
      );
      break;
    case 6:
      shape = (
        <path
          d="M5 9C1 6 .5 3.5 2.5 2.2 3.6 1.5 4.6 2 5 3 5.4 2 6.4 1.5 7.5 2.2 9.5 3.5 9 6 5 9Z"
          {...common}
        />
      );
      break;
    case 7:
      shape = <path d="M5 .8L8.7 2.9V7.1L5 9.2 1.3 7.1V2.9Z" {...common} />;
      break;
    default:
      shape = (
        <circle cx="5" cy="5" r="2.8" fill="none" stroke="#1A1240" strokeOpacity={0.55} strokeWidth="1.6" />
      );
  }
  return (
    <svg viewBox="0 0 10 10" width="16" height="16" aria-hidden="true">
      {shape}
    </svg>
  );
}

/* ───────────── 고양이 그림 ───────────── */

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
const CAT_COLOR: Record<string, string> = {
  K: "#1A1240",
  L: "#C9B8FF",
  W: "#FFFFFF",
  E: "#1A1240",
  M: "#1A1240",
  N: "#FF3D9A",
  P: "#6D3DF5",
  R: "#FF3D9A",
};

interface PixelRect {
  x: number;
  y: number;
  w: number;
  fill: string;
}

const CAT_RECTS: PixelRect[] = (() => {
  const out: PixelRect[] = [];
  CAT_ROWS.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x++;
        continue;
      }
      const s = x;
      while (x < row.length && row[x] === ch) x++;
      out.push({ x: s, y, w: x - s, fill: CAT_COLOR[ch] });
    }
  });
  return out;
})();

function Cat() {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {CAT_RECTS.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}

/* ───────────── 컴포넌트 ───────────── */

interface Snap {
  tubes: Tube[];
  moves: number;
}

interface Props {
  /** 지정하지 않으면 OS 다크모드 설정을 따라갑니다 */
  theme?: "light" | "dark";
}

export default function CatChuruSort({ theme }: Props) {
  const [level, setLevel] = useState(1);
  const [tubes, setTubes] = useState<Tube[]>([]);
  const [initial, setInitial] = useState<Tube[]>([]);
  const [history, setHistory] = useState<Snap[]>([]);
  const [moves, setMoves] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [won, setWon] = useState(false);
  const [extraUsed, setExtraUsed] = useState(false);
  const [msg, setMsg] = useState(INTRO);
  const [hint, setHint] = useState<[number, number] | null>(null);
  const [pop, setPop] = useState<number | null>(null);
  const [shake, setShake] = useState<number | null>(null);
  const [sound, setSound] = useState(true);
  const timers = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const play = (name: keyof typeof sfx) => {
    if (sound) sfx[name]();
  };

  const startLevel = (l: number) => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    const t = makeLevel(l);
    setLevel(l);
    setTubes(t);
    setInitial(cloneTubes(t));
    setHistory([]);
    setMoves(0);
    setSel(null);
    setWon(false);
    setExtraUsed(false);
    setHint(null);
    setPop(null);
    setShake(null);
    setMsg(INTRO);
  };

  // 레벨은 마운트 후에 만들어요 (서버와 화면이 어긋나지 않게)
  useEffect(() => {
    let saved = 1;
    try {
      saved = Math.max(1, Math.min(99, Number(localStorage.getItem(LEVEL_KEY)) || 1));
      setSound(localStorage.getItem(SOUND_KEY) !== "off");
    } catch {
      /* 저장소를 못 쓰면 1레벨부터 */
    }
    startLevel(saved);
    return () => timers.current.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const click = (i: number) => {
    if (won || tubes.length === 0) return;
    setHint(null);

    if (sel === null) {
      if (tubes[i].length === 0) return;
      setSel(i);
      play("select");
      setMsg("어느 컵에 부을까요?");
      return;
    }
    if (sel === i) {
      setSel(null);
      setMsg(INTRO);
      return;
    }

    const next = pour(tubes, sel, i);
    if (!next) {
      play("error");
      setShake(i);
      later(() => setShake(null), 350);
      if (tubes[i].length > 0) {
        setSel(i);
        setMsg("거기엔 부을 수 없어요. 같은 색 위나 빈 컵에만 부을 수 있어요.");
      } else {
        setSel(null);
      }
      return;
    }

    setHistory((h) => [...h, { tubes, moves }]);
    setTubes(next);
    setMoves((m) => m + 1);
    setSel(null);
    setPop(i);
    later(() => setPop(null), 350);

    if (isWin(next)) {
      setWon(true);
      setMsg("완성! 모든 츄르를 색깔별로 모았어요!");
      play("win");
      try {
        localStorage.setItem(LEVEL_KEY, String(level + 1));
      } catch {
        /* 무시 */
      }
    } else {
      play("pour");
      setMsg(INTRO);
    }
  };

  const undo = () => {
    if (history.length === 0 || won) return;
    const prev = history[history.length - 1];
    setTubes(prev.tubes);
    setMoves(prev.moves);
    setHistory((h) => h.slice(0, -1));
    setExtraUsed(prev.tubes.length > initial.length);
    setSel(null);
    setHint(null);
    setMsg("한 수 되돌렸어요.");
  };

  const restart = () => {
    setTubes(cloneTubes(initial));
    setHistory([]);
    setMoves(0);
    setSel(null);
    setWon(false);
    setExtraUsed(false);
    setHint(null);
    setMsg("처음부터 다시 해 봐요!");
  };

  const addTube = () => {
    if (extraUsed || won) return;
    setHistory((h) => [...h, { tubes, moves }]);
    setTubes((t) => [...t, []]);
    setExtraUsed(true);
    setSel(null);
    setMsg("빈 컵을 하나 더 놓았어요. 한 번만 쓸 수 있어요!");
  };

  const giveHint = () => {
    if (won) return;
    const r = solve(tubes, 30000);
    if (r.status === "solved" && r.path.length > 0) {
      const [a, b] = r.path[0];
      setHint([a, b]);
      setSel(null);
      setMsg("반짝이는 두 컵을 보세요. 앞 컵에서 뒤 컵으로 부어 보세요!");
      later(() => setHint(null), 3000);
    } else {
      setMsg("이 상태에서는 힌트를 못 찾았어요. 되돌리거나 빈 컵을 추가해 보세요.");
    }
  };

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      /* 무시 */
    }
    if (next) sfx.select();
  };

  const nextLevel = () => startLevel(level + 1);

  const done = (t: Tube) => t.length === CAP && t.every((c) => c === t[0]);

  const describe = (t: Tube, i: number) =>
    t.length === 0
      ? `${i + 1}번 컵: 비어 있음`
      : `${i + 1}번 컵: 아래부터 ${t.map((c) => NAMES[c]).join(", ")}`;

  return (
    <div className="cs-root" data-theme={theme}>
      <h1 className="cs-title">냥 츄르 정렬</h1>
      <p className="cs-sub">
        컵에서 컵으로 츄르를 부어 같은 색끼리 모아 보세요.
      </p>

      <div className="cs-hud">
        <div className="cs-stat">
          <small>레벨</small>
          <b>{level}</b>
        </div>
        <div className="cs-stat">
          <small>부은 횟수</small>
          <b>{moves}번</b>
        </div>
        <button
          type="button"
          className="cs-sound"
          aria-pressed={sound}
          aria-label={sound ? "소리 끄기" : "소리 켜기"}
          onClick={toggleSound}
        >
          {sound ? "소리 켜짐" : "소리 꺼짐"}
        </button>
      </div>

      <div className="cs-talk">
        <span className="cs-cat">
          <Cat />
        </span>
        <p className="cs-bubble" role="status">
          {msg}
        </p>
      </div>

      <div className="cs-stage">
        <div className="cs-tubes" role="group" aria-label="츄르 컵">
          {tubes.map((t, i) => (
            <button
              key={i}
              type="button"
              className={[
                "cs-tube",
                sel === i ? "cs-sel" : "",
                done(t) ? "cs-done" : "",
                pop === i ? "cs-pop" : "",
                shake === i ? "cs-shake" : "",
                hint && hint[0] === i ? "cs-hintFrom" : "",
                hint && hint[1] === i ? "cs-hintTo" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-label={describe(t, i)}
              aria-pressed={sel === i}
              onClick={() => click(i)}
            >
              {t.map((c, k) => (
                <span
                  key={k}
                  className="cs-layer"
                  style={{ background: COLORS[c] }}
                >
                  <Mark i={c} />
                </span>
              ))}
            </button>
          ))}
        </div>

        {won && (
          <div className="cs-overlay">
            <div className="cs-panel">
              <h2 className="cs-panelTitle">클리어!</h2>
              <p className="cs-panelText" role="status">
                레벨 {level}을 {moves}번 만에 해냈어요.
              </p>
              <button type="button" className="cs-btn" onClick={nextLevel}>
                다음 레벨 ({level + 1})
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="cs-bar">
        <button type="button" onClick={giveHint} disabled={won}>
          힌트
        </button>
        <button type="button" onClick={undo} disabled={won || history.length === 0}>
          되돌리기
        </button>
        <button type="button" onClick={restart} disabled={won}>
          다시 시작
        </button>
        <button type="button" onClick={addTube} disabled={won || extraUsed}>
          빈 컵 +1
        </button>
      </div>

      <p className="cs-help">
        컵을 눌러 고른 뒤, 부을 컵을 누르세요. 맨 위 츄르와 같은 색이 맨 위에
        있거나 빈 컵에만 부을 수 있고, 한 컵에는 {CAP}개까지 들어가요. 막히면
        되돌리기나 빈 컵 추가를 써 보세요. 색마다 모양 표시가 있어서 색이
        비슷해도 구분할 수 있어요.
      </p>

      {level > 1 && (
        <button
          type="button"
          className="cs-link"
          onClick={() => {
            try {
              localStorage.setItem(LEVEL_KEY, "1");
            } catch {
              /* 무시 */
            }
            startLevel(1);
          }}
        >
          1레벨부터 다시 하기
        </button>
      )}
    </div>
  );
}
