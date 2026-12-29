"use client";

import { useEffect, useState } from "react";
import "./CatBaseball.css";

type Len = 3 | 4;
type End = "win" | "lose" | null;

interface Row {
  guess: string;
  s: number;
  b: number;
}

const BEST_KEY = "boeun-catbaseball-best";
const MAX_TRIES: Record<Len, number> = { 3: 9, 4: 10 };
const MODES: { value: Len; label: string }[] = [
  { value: 3, label: "숫자 3개" },
  { value: 4, label: "숫자 4개" },
];
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const MEMO_LABEL = ["메모 없음", "없는 숫자", "있는 숫자"];

const INTRO = "내가 숨긴 숫자를 맞혀 보세요!";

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

/* ───────────── 게임 규칙 ───────────── */

function newSecret(n: number): string {
  const a = [...DIGITS];
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n).join("");
}

function judge(secret: string, guess: string): { s: number; b: number } {
  let s = 0;
  let b = 0;
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === secret[i]) s++;
    else if (secret.includes(guess[i])) b++;
  }
  return { s, b };
}

/* ───────────── 컴포넌트 ───────────── */

interface Props {
  /** 지정하지 않으면 OS 다크모드 설정을 따라갑니다 */
  theme?: "light" | "dark";
}

export default function CatBaseball({ theme }: Props) {
  const [len, setLen] = useState<Len>(3);
  const [secret, setSecret] = useState("");
  const [guess, setGuess] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [end, setEnd] = useState<End>(null);
  const [msg, setMsg] = useState(INTRO);
  const [memo, setMemo] = useState<number[]>(Array(10).fill(0));
  const [fresh, setFresh] = useState(false);
  const [bests, setBests] = useState<Record<Len, number>>({ 3: 0, 4: 0 });

  const max = MAX_TRIES[len];

  const start = (n: Len) => {
    setSecret(newSecret(n));
    setGuess("");
    setRows([]);
    setEnd(null);
    setMsg(INTRO);
    setMemo(Array(10).fill(0));
    setFresh(false);
  };

  // 정답을 서버에서 만들면 화면과 어긋나므로, 마운트 후에 정함
  useEffect(() => {
    try {
      setBests({
        3: Number(localStorage.getItem(`${BEST_KEY}-3`)) || 0,
        4: Number(localStorage.getItem(`${BEST_KEY}-4`)) || 0,
      });
    } catch {
      /* 저장소를 못 쓰면 이번 방문에만 기록 */
    }
    start(3);
  }, []);

  const pickLen = (n: Len) => {
    setLen(n);
    start(n);
  };

  const press = (d: string) => {
    if (end || guess.length >= len || guess.includes(d)) return;
    setGuess(guess + d);
  };

  const back = () => {
    if (end) return;
    setGuess(guess.slice(0, -1));
  };

  const submit = () => {
    if (end || !secret) return;
    if (guess.length < len) {
      setMsg(`숫자 ${len}개를 모두 채워 주세요.`);
      return;
    }
    const { s, b } = judge(secret, guess);
    const next = [...rows, { guess, s, b }];
    setRows(next);
    setGuess("");

    if (s === len) {
      setEnd("win");
      setMsg("정답이에요! 대단해요!");
      const prev = bests[len];
      if (prev === 0 || next.length < prev) {
        setFresh(true);
        setBests((x) => ({ ...x, [len]: next.length }));
        try {
          localStorage.setItem(`${BEST_KEY}-${len}`, String(next.length));
        } catch {
          /* 무시 */
        }
      }
    } else if (next.length >= max) {
      setEnd("lose");
      setMsg("기회를 모두 썼어요. 정답은 아래에 있어요.");
    } else if (s === 0 && b === 0) {
      setMsg("하나도 없어요! (OUT)");
    } else {
      setMsg(`스트라이크 ${s}, 볼 ${b}!`);
    }
  };

  // 키보드: 숫자, 지우기, 확인
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
      )
        return;

      const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
      if (m) {
        e.preventDefault();
        press(m[1]);
      } else if (e.code === "Backspace") {
        e.preventDefault();
        back();
      } else if (e.code === "Enter" && !(t instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (end) start(len);
        else submit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guess, rows, end, secret, len, bests]);

  const cycleMemo = (i: number) =>
    setMemo((m) => m.map((v, k) => (k === i ? (v + 1) % 3 : v)));

  const left = max - rows.length;

  return (
    <div className="bb-root" data-theme={theme}>
      <h1 className="bb-title">냥 숫자야구</h1>
      <p className="bb-sub">고양이가 숨긴 숫자를 적은 기회로 맞혀 보세요.</p>

      <div className="bb-seg" role="group" aria-label="숫자 개수">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={len === m.value}
            onClick={() => pickLen(m.value)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="bb-hud">
        <div className="bb-stat">
          <small>남은 기회</small>
          <b>{left}번</b>
        </div>
        <div className="bb-stat">
          <small>최소 시도</small>
          <b>{bests[len] > 0 ? `${bests[len]}번` : "-"}</b>
        </div>
      </div>

      <div className="bb-talk">
        <span className="bb-cat">
          <Cat />
        </span>
        <p className="bb-bubble" role="status">
          {msg}
        </p>
      </div>

      <div className="bb-slots" aria-label="입력한 숫자">
        {Array.from({ length: len }, (_, i) => (
          <span
            key={i}
            className={`bb-slot${i === guess.length && !end ? " bb-cur" : ""}`}
          >
            {guess[i] ?? ""}
          </span>
        ))}
      </div>

      {end ? (
        <div className="bb-end">
          <h2 className="bb-endTitle">
            {end === "win" ? `${rows.length}번 만에 맞혔어요!` : "아쉬워요!"}
          </h2>
          <p className="bb-endText">
            {end === "win" ? (fresh ? "새 기록이에요!" : "한 판 더 해 볼까요?") : "정답"}
          </p>
          {end === "lose" && (
            <div className="bb-answer">
              {[...secret].map((c, i) => (
                <span key={i} className="bb-slot">
                  {c}
                </span>
              ))}
            </div>
          )}
          <button type="button" className="bb-btn" onClick={() => start(len)}>
            다시 하기
          </button>
        </div>
      ) : (
        <div className="bb-pad" role="group" aria-label="숫자 패드">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button
              key={d}
              type="button"
              disabled={guess.includes(d) || guess.length >= len}
              onClick={() => press(d)}
            >
              {d}
            </button>
          ))}
          <button type="button" className="bb-fn" onClick={back}>
            지우기
          </button>
          <button
            type="button"
            disabled={guess.includes("0") || guess.length >= len}
            onClick={() => press("0")}
          >
            0
          </button>
          <button type="button" className="bb-fn bb-ok" onClick={submit}>
            확인
          </button>
        </div>
      )}

      <section className="bb-log" aria-label="지난 시도">
        <h2 className="bb-logTitle">지난 시도</h2>
        {rows.length === 0 ? (
          <p className="bb-empty">아직 시도하지 않았어요.</p>
        ) : (
          <ol className="bb-rows">
            {rows
              .map((r, i) => ({ r, n: i + 1 }))
              .reverse()
              .map(({ r, n }) => (
                <li key={n}>
                  <span className="bb-n">{n}</span>
                  <span className="bb-g">{r.guess}</span>
                  <span className="bb-res">
                    {r.s === 0 && r.b === 0 ? (
                      <i className="bb-chip bb-out">OUT</i>
                    ) : (
                      <>
                        {r.s > 0 && <i className="bb-chip bb-s">{r.s}S</i>}
                        {r.b > 0 && <i className="bb-chip bb-b">{r.b}B</i>}
                      </>
                    )}
                  </span>
                </li>
              ))}
          </ol>
        )}
      </section>

      <section className="bb-memo" aria-label="숫자 메모">
        <h2 className="bb-logTitle">숫자 메모 (눌러서 표시)</h2>
        <div className="bb-memoRow">
          {DIGITS.map((d, i) => (
            <button
              key={d}
              type="button"
              className={`bb-m${memo[i] === 1 ? " bb-m1" : memo[i] === 2 ? " bb-m2" : ""}`}
              aria-label={`숫자 ${d}: ${MEMO_LABEL[memo[i]]}`}
              onClick={() => cycleMemo(i)}
            >
              {d}
            </button>
          ))}
        </div>
      </section>

      <p className="bb-help">
        <b>S(스트라이크)</b>는 숫자와 자리가 모두 맞은 것, <b>B(볼)</b>은 숫자는
        있지만 자리가 다른 것, <b>OUT</b>은 하나도 없는 것이에요. 숨긴 숫자는
        서로 다른 숫자예요. 키보드 숫자, Backspace, Enter도 쓸 수 있어요.
      </p>
    </div>
  );
}
