"use client";

import { useEffect, useRef, useState } from "react";
import "./CatChosung.css";

type Diff = "easy" | "normal" | "hard";
type Phase = "menu" | "play" | "reveal" | "final";

const BEST_KEY = "boeun-catchosung-best";
const ROUNDS = 8;
const ROUND_SEC = 15;
const HINT_SEC = 7;
const POINTS = [3, 2, 1]; // 먼저 맞힌 순서대로

// 상대 고양이가 문제를 맞힐 확률과 맞히는 시간(초)
const DIFFS: { value: Diff; label: string; p: number; lo: number; hi: number }[] = [
  { value: "easy", label: "느긋한 고양이들", p: 0.5, lo: 4, hi: 13 },
  { value: "normal", label: "보통 고양이들", p: 0.7, lo: 3, hi: 11 },
  { value: "hard", label: "빠른 고양이들", p: 0.88, lo: 2, hi: 9 },
];

/* ───────────── 단어장 ───────────── */

const BANK: Record<string, string[]> = {
  동물: [
    "고양이", "강아지", "코끼리", "호랑이", "토끼", "거북이", "다람쥐", "기린",
    "하마", "펭귄", "앵무새", "고슴도치", "햄스터", "오리", "독수리", "돌고래",
    "원숭이", "사자", "악어", "부엉이", "두더지", "너구리", "고래", "낙타",
    "캥거루", "병아리", "참새", "까치", "비둘기", "개구리", "달팽이", "나비",
    "잠자리", "사슴", "올빼미", "상어", "문어", "오징어", "해파리",
  ],
  음식: [
    "비빔밥", "김치찌개", "떡볶이", "라면", "김밥", "불고기", "삼겹살", "냉면",
    "짜장면", "짬뽕", "치킨", "피자", "햄버거", "만두", "순대", "된장찌개",
    "잡채", "갈비탕", "칼국수", "팥빙수", "호떡", "붕어빵", "샌드위치", "초콜릿",
    "아이스크림", "떡국", "송편", "김치", "닭갈비", "부대찌개", "순두부", "감자탕",
    "곰탕", "설렁탕", "도넛", "쿠키", "케이크", "샐러드", "스파게티", "와플",
    "팝콘", "주먹밥", "보리차", "식혜",
  ],
  "과일과 채소": [
    "사과", "바나나", "딸기", "포도", "수박", "참외", "복숭아", "오렌지",
    "키위", "토마토", "당근", "오이", "감자", "고구마", "양파", "호박",
    "옥수수", "마늘", "배추", "망고", "파인애플", "레몬", "체리", "자두",
    "블루베리", "시금치", "브로콜리", "상추", "버섯", "파프리카",
  ],
  물건: [
    "냉장고", "세탁기", "텔레비전", "자전거", "우산", "안경", "시계", "가방",
    "연필", "지우개", "공책", "가위", "의자", "책상", "거울", "이불", "베개",
    "컴퓨터", "휴대폰", "청소기", "선풍기", "에어컨", "신발", "모자", "양말",
    "장난감", "풍선", "달력", "전화기", "카메라", "리모컨", "냄비", "프라이팬",
    "젓가락", "숟가락", "접시", "칫솔", "치약", "수건", "비누", "열쇠", "지갑",
    "장갑", "목도리", "운동화", "슬리퍼", "단추", "바늘", "망치",
  ],
  장소: [
    "학교", "도서관", "병원", "놀이공원", "공원", "지하철", "편의점", "시장",
    "박물관", "영화관", "운동장", "식당", "은행", "공항", "바닷가",
  ],
  탈것: [
    "비행기", "기차", "버스", "택시", "오토바이", "헬리콥터", "자동차", "로켓",
    "잠수함", "트럭", "썰매",
  ],
  자연: [
    "무지개", "눈사람", "해바라기", "단풍잎", "번개", "구름", "별똥별", "폭포",
    "사막", "화산", "바다", "하늘", "소나기", "안개", "노을", "보름달", "낙엽",
    "개나리", "장미", "민들레", "선인장", "소나무", "은행나무",
  ],
  직업: [
    "의사", "선생님", "소방관", "경찰관", "요리사", "가수", "화가", "운전사",
    "농부", "우주비행사",
  ],
};

const CHO = [
  "ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ",
  "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ",
];

function initialsOf(s: string): string {
  let r = "";
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    r += c >= 0xac00 && c <= 0xd7a3 ? CHO[Math.floor((c - 0xac00) / 588)] : ch;
  }
  return r;
}

interface Word {
  word: string;
  cat: string;
}

const WORDS: Word[] = (() => {
  const seen = new Set<string>();
  const out: Word[] = [];
  for (const [cat, list] of Object.entries(BANK)) {
    for (const word of list) {
      if (seen.has(word)) continue;
      seen.add(word);
      out.push({ word, cat });
    }
  }
  return out;
})();

// 초성 → 그 초성으로 만들 수 있는 단어들
const BY_INITIALS = (() => {
  const m = new Map<string, string[]>();
  for (const w of WORDS) {
    const k = initialsOf(w.word);
    m.set(k, [...(m.get(k) ?? []), w.word]);
  }
  return m;
})();

interface Quiz {
  word: string;
  cat: string;
  initials: string;
  answers: string[];
}

function pickQuiz(usedInitials: Set<string>): Quiz {
  let w = WORDS[(Math.random() * WORDS.length) | 0];
  for (let i = 0; i < 50 && usedInitials.has(initialsOf(w.word)); i++) {
    w = WORDS[(Math.random() * WORDS.length) | 0];
  }
  const initials = initialsOf(w.word);
  return { word: w.word, cat: w.cat, initials, answers: BY_INITIALS.get(initials)! };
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

const PLAYERS: Level[] = [
  { name: "나", fur: "#C9B8FF", body: "#6D3DF5", scarf: "#FF3D9A", line: "#1A1240" },
  { name: "치즈냥", fur: "#FFB95C", body: "#E08A1E", scarf: "#FF5A5A", line: "#1A1240" },
  { name: "깜냥이", fur: "#4B3F7A", body: "#2B1B6B", scarf: "#FF3D9A", line: "#0B0820", eye: "#FFD84D" },
];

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

/* ───────────── 게임 ───────────── */

interface AiPlan {
  at: number | null; // 맞히는 시간(초), 못 맞히면 null
  word: string;
}

interface RoundResult {
  gains: number[]; // 내, 치즈냥, 깜냥이 순서
  places: (number | null)[]; // 1, 2, 3등 또는 못 맞힘(null)
  timedOut: boolean;
  passed: boolean;
  examples: string[];
}

interface Props {
  /** 지정하지 않으면 OS 다크모드 설정을 따라갑니다 */
  theme?: "light" | "dark";
}

export default function CatChosung({ theme }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [diff, setDiff] = useState<Diff>("normal");
  const [phase, setPhase] = useState<Phase>("menu");
  const [round, setRound] = useState(0);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [plan, setPlan] = useState<AiPlan[]>([]);
  const [startAt, setStartAt] = useState(0);
  const [now, setNow] = useState(0);
  const [scores, setScores] = useState<number[]>([0, 0, 0]);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [msg, setMsg] = useState("");
  const [used, setUsed] = useState<string[]>([]);
  const [bests, setBests] = useState<Record<Diff, number>>({
    easy: 0,
    normal: 0,
    hard: 0,
  });
  const [fresh, setFresh] = useState(false);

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

  const cfg = DIFFS.find((d) => d.value === diff)!;

  const startRound = (index: number, usedList: string[]) => {
    const q = pickQuiz(new Set(usedList));
    setQuiz(q);
    setUsed([...usedList, q.initials]);
    setPlan(
      [0, 1].map(() => {
        const ok = Math.random() < cfg.p;
        const pool = q.answers;
        return {
          at: ok ? rand(cfg.lo, cfg.hi) : null,
          word: pool[(Math.random() * pool.length) | 0],
        };
      }),
    );
    const t = performance.now();
    setStartAt(t);
    setNow(t);
    setRound(index);
    setMsg("");
    setResult(null);
    setPhase("play");
    if (inputRef.current) inputRef.current.value = "";
    inputRef.current?.focus();
  };

  const startGame = () => {
    setScores([0, 0, 0]);
    setFresh(false);
    startRound(0, []);
  };

  // 라운드 시간 흐르게 하기
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      const t = performance.now();
      setNow(t);
      if ((t - startAt) / 1000 >= ROUND_SEC) {
        window.clearInterval(id);
        finishRound(null, ROUND_SEC, false);
      }
    }, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, startAt]);

  /** playerAt: 내가 맞힌 시간(없으면 null), tEnd: 라운드가 끝난 시간(초) */
  const finishRound = (playerAt: number | null, tEnd: number, passed: boolean) => {
    if (!quiz) return;
    const entries: { id: number; at: number }[] = [];
    if (playerAt !== null) entries.push({ id: 0, at: playerAt });
    plan.forEach((p, i) => {
      if (p.at !== null && p.at <= tEnd) entries.push({ id: i + 1, at: p.at });
    });
    entries.sort((a, b) => a.at - b.at);

    const gains = [0, 0, 0];
    const places: (number | null)[] = [null, null, null];
    entries.forEach((e, rank) => {
      gains[e.id] = POINTS[rank] ?? 0;
      places[e.id] = rank + 1;
    });

    const examples = [quiz.word, ...quiz.answers.filter((w) => w !== quiz.word)].slice(0, 4);
    setScores((s) => s.map((v, i) => v + gains[i]));
    setResult({
      gains,
      places,
      timedOut: playerAt === null && !passed,
      passed,
      examples,
    });
    setPhase("reveal");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (phase !== "play" || !quiz) return;
    const v = (inputRef.current?.value ?? "").replace(/\s/g, "");
    if (!v) return;

    if (quiz.answers.includes(v)) {
      const t = (performance.now() - startAt) / 1000;
      finishRound(t, t, false);
    } else if (initialsOf(v) === quiz.initials) {
      setMsg("초성은 맞는데 고양이들이 모르는 단어예요. 다른 단어를 떠올려 봐요!");
    } else {
      setMsg("초성이 달라요. 다시 생각해 봐요!");
    }
  };

  const pass = () => {
    if (phase !== "play") return;
    finishRound(null, (performance.now() - startAt) / 1000, true);
  };

  const next = () => {
    if (round + 1 >= ROUNDS) {
      const total = scores[0];
      if (total > bests[diff]) {
        setFresh(true);
        setBests((b) => ({ ...b, [diff]: total }));
        try {
          localStorage.setItem(`${BEST_KEY}-${diff}`, String(total));
        } catch {
          /* 무시 */
        }
      }
      setPhase("final");
    } else {
      startRound(round + 1, used);
    }
  };

  // Enter로 다음 문제로 넘어가기
  useEffect(() => {
    if (phase !== "reveal") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Enter" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round, scores, used]);

  const elapsed = phase === "play" ? Math.max(0, (now - startAt) / 1000) : 0;
  const left = Math.max(0, ROUND_SEC - elapsed);
  const pct = phase === "play" ? (left / ROUND_SEC) * 100 : 0;
  const showHint = phase === "play" && elapsed >= HINT_SEC && quiz;

  const ranking = PLAYERS.map((p, i) => ({ ...p, i, score: scores[i] })).sort(
    (a, b) => b.score - a.score,
  );
  const myRank = 1 + scores.filter((s) => s > scores[0]).length;

  return (
    <div className="ch-root" data-theme={theme}>
      <h1 className="ch-title">냥 초성 퀴즈 대전</h1>
      <p className="ch-sub">초성을 보고 단어를 가장 먼저 맞혀 보세요.</p>

      <div className="ch-board" aria-label="점수판">
        {PLAYERS.map((p, i) => {
          let status = "";
          if (phase === "play") {
            const a = i > 0 ? plan[i - 1] : null;
            status = i === 0 ? "도전 중" : a && a.at !== null && elapsed >= a.at ? "맞혔어요!" : "생각 중…";
          } else if (phase === "reveal" && result) {
            const pl = result.places[i];
            status = pl ? `${pl}등 +${result.gains[i]}` : "못 맞혔어요";
          }
          return (
            <div key={p.name} className={`ch-player${i === 0 ? " ch-me" : ""}`}>
              <span className="ch-cat">
                <CatFace level={p} />
              </span>
              <b className="ch-name">{p.name}</b>
              <span className="ch-score">{scores[i]}점</span>
              <small className="ch-status">{status || "\u00a0"}</small>
            </div>
          );
        })}
      </div>

      {phase === "menu" && (
        <section className="ch-card">
          <h2 className="ch-cardTitle">시작하기 전에</h2>
          <ul className="ch-rules">
            <li>총 {ROUNDS}문제, 문제마다 {ROUND_SEC}초예요.</li>
            <li>먼저 맞힌 순서대로 3점, 2점, 1점을 받아요.</li>
            <li>고양이들이 아는 단어만 정답이에요. 같은 초성이면 어떤 단어든 괜찮아요.</li>
          </ul>

          <div className="ch-seg" role="group" aria-label="상대 고양이 수준">
            {DIFFS.map((d) => (
              <button
                key={d.value}
                type="button"
                aria-pressed={diff === d.value}
                onClick={() => setDiff(d.value)}
              >
                {d.label}
              </button>
            ))}
          </div>
          <p className="ch-best">
            최고 점수 {bests[diff] > 0 ? `${bests[diff]}점` : "-"} · 만점은{" "}
            {ROUNDS * POINTS[0]}점
          </p>
          <button type="button" className="ch-btn" onClick={startGame}>
            시작하기
          </button>
        </section>
      )}

      {(phase === "play" || phase === "reveal") && quiz && (
        <section className="ch-card">
          <div className="ch-meta">
            <span className="ch-round">
              {round + 1} / {ROUNDS}
            </span>
            <span className="ch-chip">
              {quiz.cat} · {[...quiz.word].length}글자
            </span>
          </div>

          <div className="ch-initials" aria-label={`초성 ${quiz.initials}`}>
            {[...quiz.initials].map((c, i) => (
              <span key={i} className="ch-tile">
                {c}
              </span>
            ))}
          </div>

          {phase === "play" && (
            <>
              <div
                className="ch-timer"
                role="progressbar"
                aria-label="남은 시간"
                aria-valuemin={0}
                aria-valuemax={ROUND_SEC}
                aria-valuenow={Math.ceil(left)}
              >
                <div className="ch-timerFill" style={{ width: `${pct}%` }} />
              </div>
              <p className="ch-hint">
                {showHint
                  ? `힌트: 첫 글자는 "${quiz.word[0]}"예요`
                  : `${Math.ceil(left)}초 남았어요`}
              </p>

              <form className="ch-form" onSubmit={submit}>
                <input
                  ref={inputRef}
                  className="ch-input"
                  type="text"
                  placeholder="정답을 입력하세요"
                  aria-label="정답 입력"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  onChange={() => msg && setMsg("")}
                />
                <button type="submit" className="ch-btn ch-submit">
                  제출
                </button>
              </form>
              <p className="ch-msg" role="status">
                {msg || "\u00a0"}
              </p>
              <button type="button" className="ch-pass" onClick={pass}>
                모르겠어요 (패스)
              </button>
            </>
          )}

          {phase === "reveal" && result && (
            <div className="ch-reveal" role="status">
              <h2 className="ch-revealTitle">
                {result.places[0]
                  ? result.places[0] === 1
                    ? "1등! 제일 빨랐어요"
                    : `${result.places[0]}등으로 맞혔어요`
                  : result.passed
                    ? "패스했어요"
                    : "시간이 끝났어요"}
              </h2>
              <p className="ch-revealText">
                정답 예시: <b>{result.examples.join(", ")}</b>
              </p>
              <button type="button" className="ch-btn" onClick={next}>
                {round + 1 >= ROUNDS ? "결과 보기" : "다음 문제"}
              </button>
            </div>
          )}
        </section>
      )}

      {phase === "final" && (
        <section className="ch-card ch-final">
          <h2 className="ch-cardTitle">
            {myRank === 1 ? "1등! 초성 박사예요" : `${myRank}등이에요`}
          </h2>
          <p className="ch-revealText">
            내 점수 <b>{scores[0]}점</b>
            {fresh ? " · 새 기록!" : ""}
          </p>
          <ol className="ch-rank">
            {ranking.map((r, k) => (
              <li key={r.name} className={r.i === 0 ? "ch-me" : ""}>
                <span className="ch-rankNo">{k + 1}</span>
                <span className="ch-cat">
                  <CatFace level={r} />
                </span>
                <b>{r.name}</b>
                <span className="ch-rankScore">{r.score}점</span>
              </li>
            ))}
          </ol>
          <button type="button" className="ch-btn" onClick={startGame}>
            다시 하기
          </button>
          <button
            type="button"
            className="ch-pass"
            onClick={() => setPhase("menu")}
          >
            난이도 바꾸기
          </button>
        </section>
      )}

      <p className="ch-help">
        정답은 초성이 같은 단어면 돼요. 띄어쓰기는 무시하고, 예를 들어 &quot;ㅅㄱ&quot;이면
        &quot;사과&quot;나 &quot;수건&quot;처럼 단어장에 있는 말을 입력해요.
      </p>
    </div>
  );
}
