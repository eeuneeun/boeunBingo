"use client";

import { useEffect, useRef, useState } from "react";
import "./CatTyping.css";

type Diff = "easy" | "normal" | "hard";
type Phase = "idle" | "count" | "race" | "done";

const BEST_KEY = "boeun-cattyping-best";
const COUNT_MS = 800;

// 상대 고양이의 속도 범위 (타수/분)
const DIFFS: { value: Diff; label: string; lo: number; hi: number }[] = [
  { value: "easy", label: "느긋한 상대", lo: 110, hi: 150 },
  { value: "normal", label: "보통 상대", lo: 200, hi: 250 },
  { value: "hard", label: "빠른 상대", lo: 300, hi: 360 },
];

const SENTENCES = [
  "야옹 하고 우는 소리가 들려요.",
  "냥냥 펀치를 맞으면 기분이 좋아져요.",
  "꼬리를 높이 세우고 걸어가요.",
  "오늘은 어떤 게임을 할까요?",
  "츄르는 언제나 정답이에요.",
  "발바닥 젤리가 말랑말랑해요.",
  "상자 속에 들어가면 마음이 편해져요.",
  "우리 집 고양이는 아침형 고양이예요.",
  "고양이는 햇볕이 드는 창가에서 낮잠 자는 것을 좋아해요.",
  "츄르를 한 입 먹은 고양이가 꼬리를 살랑살랑 흔들었어요.",
  "새벽마다 우다다를 하는 고양이 덕분에 아침이 일찍 시작돼요.",
  "작은 상자만 보이면 일단 들어가 보는 것이 고양이의 습관이에요.",
  "그르렁 소리를 내며 무릎 위에 올라온 고양이가 잠이 들었어요.",
  "오늘도 관악구의 하늘은 맑고 고양이들은 담벼락 위를 걸어요.",
  "친구와 함께 빙고를 하면 시간 가는 줄 모르고 웃게 돼요.",
  "비 오는 날에는 따뜻한 이불 속에서 고양이와 뒹굴고 싶어요.",
  "생선 한 마리를 두고 세 마리 고양이가 눈치싸움을 시작했어요.",
  "느릿느릿 걷던 거북이가 어느새 결승선에 먼저 도착했어요.",
  "빠르게 치는 것보다 정확하게 치는 것이 먼저라고 하더라고요.",
  "달빛 아래에서 고양이의 눈동자가 보석처럼 반짝였어요.",
  "책장 맨 위 칸에 올라간 고양이가 우리를 내려다보고 있어요.",
  "손가락이 춤을 추듯 자판 위를 날아다니면 기분이 좋아져요.",
  "골목길 모퉁이를 돌자 갑자기 노란 고양이가 튀어나왔어요.",
  "장난감 쥐를 물고 온 고양이가 자랑스럽게 야옹 하고 울었어요.",
];

/* ───────────── 타수 계산 ───────────── */

// 한글 한 글자를 치는 데 필요한 키 입력 수 (쌍자음·겹모음·겹받침은 2타)
const INIT = [1, 2, 1, 1, 2, 1, 1, 1, 2, 1, 2, 1, 1, 2, 1, 1, 1, 1, 1];
const MED = [1, 1, 1, 2, 1, 1, 1, 2, 1, 2, 2, 2, 1, 1, 2, 2, 2, 1, 1, 2, 1];
const FIN = [
  0, 1, 2, 2, 1, 2, 2, 1, 1, 2, 2, 2, 2, 2, 2, 2, 1, 1, 2, 1, 2, 1, 1, 1, 1, 1,
  1, 1,
];

function strokes(s: string): number {
  let n = 0;
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    if (c >= 0xac00 && c <= 0xd7a3) {
      const o = c - 0xac00;
      n += INIT[Math.floor(o / 588)] + MED[Math.floor((o % 588) / 28)] + FIN[o % 28];
    } else {
      n += 1;
    }
  }
  return n;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/* ───────────── 고양이 그림 ───────────── */

interface Level {
  name: string;
  fur: string;
  body: string;
  scarf: string;
  line: string;
  eye?: string;
}

const PLAYER: Level = {
  name: "나",
  fur: "#C9B8FF",
  body: "#6D3DF5",
  scarf: "#FF3D9A",
  line: "#1A1240",
};
const CHEESE: Level = {
  name: "치즈냥",
  fur: "#FFB95C",
  body: "#E08A1E",
  scarf: "#FF5A5A",
  line: "#1A1240",
};
const BLACK: Level = {
  name: "깜냥이",
  fur: "#4B3F7A",
  body: "#2B1B6B",
  scarf: "#FF3D9A",
  line: "#0B0820",
  eye: "#FFD84D",
};
const LANES: Level[] = [PLAYER, CHEESE, BLACK];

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
  const color: Record<string, string> = {
    K: lv.line,
    L: lv.fur,
    W: "#FFFFFF",
    E: lv.eye ?? lv.line,
    M: lv.eye ?? lv.line,
    N: "#FF3D9A",
    P: lv.body,
    R: lv.scarf,
  };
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

/* ───────────── 컴포넌트 ───────────── */

interface Result {
  rank: number;
  time: number;
  cpm: number;
  fixes: number;
  fresh: boolean;
}

interface Props {
  /** 지정하지 않으면 OS 다크모드 설정을 따라갑니다 */
  theme?: "light" | "dark";
}

export default function CatTyping({ theme }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const lastRef = useRef("");

  const [diff, setDiff] = useState<Diff>("normal");
  const [phase, setPhase] = useState<Phase>("idle");
  const [sentence, setSentence] = useState("");
  const [typed, setTyped] = useState("");
  const [composing, setComposing] = useState(false);
  const [count, setCount] = useState(3);
  const [startAt, setStartAt] = useState(0);
  const [now, setNow] = useState(0);
  const [speeds, setSpeeds] = useState<[number, number]>([0, 0]);
  const [fixes, setFixes] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [bests, setBests] = useState<Record<Diff, number>>({
    easy: 0,
    normal: 0,
    hard: 0,
  });

  useEffect(() => {
    try {
      setBests({
        easy: Number(localStorage.getItem(`${BEST_KEY}-easy`)) || 0,
        normal: Number(localStorage.getItem(`${BEST_KEY}-normal`)) || 0,
        hard: Number(localStorage.getItem(`${BEST_KEY}-hard`)) || 0,
      });
    } catch {
      /* 저장소를 못 쓰면 이번 방문에만 기록 */
    }
  }, []);

  // 카운트다운
  useEffect(() => {
    if (phase !== "count") return;
    const id = window.setTimeout(() => {
      if (count > 1) {
        setCount((c) => c - 1);
      } else {
        const t = performance.now();
        setStartAt(t);
        setNow(t);
        setPhase("race");
        inputRef.current?.focus();
      }
    }, COUNT_MS);
    return () => window.clearTimeout(id);
  }, [phase, count]);

  // 경주 중 화면 갱신
  useEffect(() => {
    if (phase !== "race") return;
    const id = window.setInterval(() => setNow(performance.now()), 50);
    return () => window.clearInterval(id);
  }, [phase]);

  const cfg = DIFFS.find((d) => d.value === diff)!;
  const total = sentence ? strokes(sentence) : 1;

  const begin = () => {
    let s = SENTENCES[(Math.random() * SENTENCES.length) | 0];
    if (SENTENCES.length > 1) {
      while (s === lastRef.current) {
        s = SENTENCES[(Math.random() * SENTENCES.length) | 0];
      }
    }
    lastRef.current = s;
    setSentence(s);
    setTyped("");
    setFixes(0);
    setResult(null);
    setSpeeds([rand(cfg.lo, cfg.hi), rand(cfg.lo, cfg.hi)]);
    setCount(3);
    setPhase("count");
    inputRef.current?.focus(); // 모바일 키보드가 열리도록 클릭 안에서 포커스
  };

  const finish = () => {
    const end = performance.now();
    const t = Math.max(0.5, (end - startAt) / 1000);
    const cpm = Math.round(total / (t / 60));
    const rank = 1 + speeds.filter((sp) => total / (sp / 60) < t).length;
    const fresh = cpm > bests[diff];
    if (fresh) {
      setBests((b) => ({ ...b, [diff]: cpm }));
      try {
        localStorage.setItem(`${BEST_KEY}-${diff}`, String(cpm));
      } catch {
        /* 무시 */
      }
    }
    setNow(end);
    setResult({ rank, time: t, cpm, fixes, fresh });
    setPhase("done");
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (phase !== "race") return;
    const v = e.target.value;
    setTyped(v);
    if (v === sentence) finish();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (phase === "race" && e.key === "Backspace") setFixes((f) => f + 1);
  };

  // 앞에서부터 맞게 친 글자 수
  let k = 0;
  while (k < typed.length && k < sentence.length && typed[k] === sentence[k]) k++;

  const elapsed =
    phase === "race"
      ? Math.max(0, (now - startAt) / 1000)
      : phase === "done" && result
        ? result.time
        : 0;
  const myProg = phase === "done" ? 1 : sentence ? k / sentence.length : 0;
  const aiProg = speeds.map((sp) =>
    phase === "race" || phase === "done"
      ? Math.min(1, (elapsed * (sp / 60)) / total)
      : 0,
  );
  const progs = [myProg, aiProg[0], aiProg[1]];
  const liveCpm =
    phase === "race" && elapsed > 1
      ? Math.round(strokes(sentence.slice(0, k)) / (elapsed / 60))
      : 0;

  const rankText = result
    ? result.rank === 1
      ? "1등! 제일 빨라요"
      : `${result.rank}등이에요`
    : "";

  return (
    <div className="ty-root" data-theme={theme}>
      <h1 className="ty-title">냥 타자 레이스</h1>
      <p className="ty-sub">문장을 빨리 치면 고양이가 앞으로 달려가요.</p>

      <div className="ty-seg" role="group" aria-label="상대 속도">
        {DIFFS.map((d) => (
          <button
            key={d.value}
            type="button"
            aria-pressed={diff === d.value}
            disabled={phase === "count" || phase === "race"}
            onClick={() => setDiff(d.value)}
          >
            {d.label}
          </button>
        ))}
      </div>

      <div className="ty-track" aria-hidden="true">
        {LANES.map((lv, i) => (
          <div key={lv.name} className="ty-lane">
            <span className="ty-laneName">{lv.name}</span>
            <div className="ty-run">
              <span
                className={`ty-cat${phase === "race" && progs[i] < 1 ? " ty-go" : ""}`}
                style={{ left: `calc((100% - 32px) * ${progs[i]})` }}
              >
                <CatFace level={lv} />
              </span>
              <span className="ty-flag" />
            </div>
          </div>
        ))}
      </div>

      <div className="ty-hud">
        <div className="ty-stat">
          <small>지금 타수</small>
          <b>{liveCpm > 0 ? liveCpm : "-"}</b>
        </div>
        <div className="ty-stat">
          <small>시간</small>
          <b>{elapsed.toFixed(1)}초</b>
        </div>
        <div className="ty-stat">
          <small>최고 타수</small>
          <b>{bests[diff] > 0 ? bests[diff] : "-"}</b>
        </div>
      </div>

      <div className="ty-target" aria-live="off">
        {phase === "idle" && (
          <p className="ty-hint">시작을 누르면 문장이 나타나요.</p>
        )}
        {phase === "count" && <p className="ty-count">{count}</p>}
        {(phase === "race" || phase === "done") && (
          <p className="ty-text" lang="ko">
            {[...sentence].map((c, i) => {
              let cls = "";
              if (i < typed.length) {
                if (typed[i] === c) cls = "ty-ok";
                else if (composing && i === typed.length - 1) cls = "ty-pend";
                else cls = "ty-bad";
              } else if (i === typed.length && phase === "race") {
                cls = "ty-cur";
              }
              return (
                <span key={i} className={cls}>
                  {c}
                </span>
              );
            })}
          </p>
        )}
      </div>

      <input
        ref={inputRef}
        className="ty-input"
        type="text"
        value={phase === "race" || phase === "done" ? typed : ""}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        onPaste={(e) => e.preventDefault()}
        placeholder={
          phase === "race" ? "여기에 입력하세요" : "시작하면 여기에 입력해요"
        }
        aria-label="따라 칠 문장 입력"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        readOnly={phase === "done"}
      />

      {phase === "done" && result && (
        <div className="ty-result" role="status">
          <h2 className="ty-resultTitle">{rankText}</h2>
          <p className="ty-resultText">
            {result.time.toFixed(1)}초 · {result.cpm}타/분 · 고친 횟수{" "}
            {result.fixes}번{result.fresh ? " · 새 기록!" : ""}
          </p>
        </div>
      )}

      {(phase === "idle" || phase === "done") && (
        <button type="button" className="ty-btn" onClick={begin}>
          {phase === "idle" ? "시작하기" : "다음 레이스"}
        </button>
      )}

      <p className="ty-help">
        한 글자씩 정확히 치면 앞으로 나가요. 타수는 1분 동안 누른 키 수예요.
        상대 고양이는 같은 문장을 정해진 속도로 달려요.
      </p>
    </div>
  );
}
