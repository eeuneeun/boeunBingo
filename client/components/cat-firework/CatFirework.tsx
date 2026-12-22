"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Lane = 0 | 1 | 2 | 3;
type JudgeId = "perfect" | "great" | "good" | "bad" | "miss";
type Rank = "SSS" | "SS" | "S" | "A" | "B" | "C" | "D" | "F";
type Counts = Record<JudgeId, number>;

type Note = { id: number; lane: Lane; kind: number; y: number }; // y: 0(상단) ~ 100(화면 아래), 판정선은 HIT_Y
type Spark = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
};
type ShockRing = {
  id: number;
  x: number;
  y: number;
  color: string;
  life: number;
};
type Callout = {
  id: number;
  lane: Lane;
  label: string;
  color: string;
  life: number;
};
type Pop = { id: number; x: number; y: number; kind: number; life: number };
type Flash = { id: number; judge: JudgeId; t: number };
type Result = {
  counts: Counts;
  rank: Rank;
  acc: number;
  score: number;
  maxCombo: number;
};

const ROUND_SEC = 45;
const VIEW_W = 300; // 화면 가로는 항상 300칸, 세로는 기기 비율에 맞춰 늘어난다
const LANE_X = [45, 115, 185, 255] as const;
const LANE_COLORS = ["#FF3D9A", "#FFC83D", "#38BDF8", "#A78BFA"] as const;
const LANE_KEYS = ["D", "F", "J", "K"] as const;
const HIT_Y = 84; // 판정선 위치 (화면 높이의 84%)
const FEVER_COMBO = 10;
const STORAGE_KEY = "cat_firework_best";

/** 판정: 판정선에서 떨어진 거리(max) 안에 들어오면 해당 등급. 점수와 정확도 비율은 펌프처럼 등급마다 다르다. */
const JUDGES: {
  id: Exclude<JudgeId, "miss">;
  label: string;
  max: number;
  points: number;
  acc: number;
  color: string;
}[] = [
  {
    id: "perfect",
    label: "PERFECT",
    max: 5,
    points: 1000,
    acc: 100,
    color: "#FDE047",
  },
  {
    id: "great",
    label: "GREAT",
    max: 9,
    points: 600,
    acc: 80,
    color: "#4ADE80",
  },
  {
    id: "good",
    label: "GOOD",
    max: 13,
    points: 300,
    acc: 50,
    color: "#67E8F9",
  },
  { id: "bad", label: "BAD", max: 18, points: 100, acc: 20, color: "#C4B5FD" },
];
const MISS = { label: "MISS", color: "#FB7185" };
const JUDGE_COLOR: Record<JudgeId, string> = {
  perfect: "#FDE047",
  great: "#4ADE80",
  good: "#67E8F9",
  bad: "#C4B5FD",
  miss: MISS.color,
};
const JUDGE_LABEL: Record<JudgeId, string> = {
  perfect: "PERFECT",
  great: "GREAT",
  good: "GOOD",
  bad: "BAD",
  miss: "MISS",
};
const MAX_HIT_DIST = JUDGES[JUDGES.length - 1].max;

const RANK_STYLE: Record<Rank, string> = {
  SSS: "from-amber-200 via-yellow-300 to-orange-400",
  SS: "from-yellow-200 to-amber-400",
  S: "from-pink-300 to-fuchsia-400",
  A: "from-cyan-200 to-sky-400",
  B: "from-emerald-200 to-green-400",
  C: "from-slate-200 to-slate-400",
  D: "from-stone-300 to-stone-500",
  F: "from-rose-300 to-red-500",
};

const emptyCounts = (): Counts => ({
  perfect: 0,
  great: 0,
  good: 0,
  bad: 0,
  miss: 0,
});
const totalOf = (c: Counts) => c.perfect + c.great + c.good + c.bad + c.miss;
const accOf = (c: Counts) => {
  const total = totalOf(c);
  if (total === 0) return 0;
  const sum = JUDGES.reduce((s, j) => s + c[j.id] * j.acc, 0);
  return sum / total;
};
/** 정확도로 등급을 매긴다. SSS는 전부 PERFECT일 때만. */
function rankOf(c: Counts): Rank {
  const total = totalOf(c);
  if (total === 0) return "F";
  if (c.perfect === total) return "SSS";
  const acc = accOf(c);
  if (acc >= 97) return "SS";
  if (acc >= 93) return "S";
  if (acc >= 85) return "A";
  if (acc >= 75) return "B";
  if (acc >= 60) return "C";
  if (acc >= 40) return "D";
  return "F";
}

// ---------- 다양한 고양이 도트 (12×10) ----------
const OUTLINE = "#0B0820";
const CAT_ROWS = [
  "KK........KK",
  "KIK......KIK",
  "KIFKKKKKKFIK",
  "KFFFFFFFFFFK",
  "KFFEFFFFEFFK",
  "KFFFFFFFFFFK",
  "KFFFFNNFFFFK",
  "KFFFFMMFFFFK",
  ".KFFFFFFFFK.",
  "..KKKKKKKK..",
];
interface CatDef {
  name: string;
  fur: string;
  ear: string;
  eye: string;
  nose: string;
  mouth: string;
  patches: [number, number, string][];
}
const CATS: CatDef[] = [
  {
    name: "치즈냥",
    fur: "#FFB347",
    ear: "#FF8FA3",
    eye: "#2D2424",
    nose: "#FF8FA3",
    mouth: "#2D2424",
    patches: [
      [3, 3, "#E8892B"],
      [5, 3, "#E8892B"],
      [6, 3, "#E8892B"],
      [8, 3, "#E8892B"],
    ],
  },
  {
    name: "까망냥",
    fur: "#3D3838",
    ear: "#FF8FA3",
    eye: "#FFD166",
    nose: "#FF8FA3",
    mouth: "#FF8FA3",
    patches: [],
  },
  {
    name: "하양냥",
    fur: "#FFFFFF",
    ear: "#FFB3C7",
    eye: "#4D8DFF",
    nose: "#FF8FA3",
    mouth: "#C9A0B4",
    patches: [
      [2, 6, "#FFD6E0"],
      [9, 6, "#FFD6E0"],
    ],
  },
  {
    name: "삼색냥",
    fur: "#FFFFFF",
    ear: "#FFB3C7",
    eye: "#2D2424",
    nose: "#FF8FA3",
    mouth: "#2D2424",
    patches: [
      [1, 3, "#FF9F3D"],
      [2, 3, "#FF9F3D"],
      [3, 3, "#FF9F3D"],
      [1, 4, "#FF9F3D"],
      [2, 4, "#FF9F3D"],
      [8, 3, "#3D3838"],
      [9, 3, "#3D3838"],
      [10, 3, "#3D3838"],
      [9, 4, "#3D3838"],
      [10, 4, "#3D3838"],
    ],
  },
  {
    name: "턱시도냥",
    fur: "#2F2B2B",
    ear: "#FF8FA3",
    eye: "#7CE0A0",
    nose: "#FF8FA3",
    mouth: "#FFB3C7",
    patches: [
      [3, 6, "#FFFFFF"],
      [4, 6, "#FFFFFF"],
      [7, 6, "#FFFFFF"],
      [8, 6, "#FFFFFF"],
      [3, 7, "#FFFFFF"],
      [4, 7, "#FFFFFF"],
      [7, 7, "#FFFFFF"],
      [8, 7, "#FFFFFF"],
      [3, 8, "#FFFFFF"],
      [4, 8, "#FFFFFF"],
      [5, 8, "#FFFFFF"],
      [6, 8, "#FFFFFF"],
      [7, 8, "#FFFFFF"],
      [8, 8, "#FFFFFF"],
    ],
  },
  {
    name: "샴냥",
    fur: "#F4E4C8",
    ear: "#8A6B55",
    eye: "#4D8DFF",
    nose: "#8A5A44",
    mouth: "#8A5A44",
    patches: [
      [4, 5, "#8A6B55"],
      [5, 5, "#8A6B55"],
      [6, 5, "#8A6B55"],
      [7, 5, "#8A6B55"],
      [4, 6, "#8A6B55"],
      [7, 6, "#8A6B55"],
      [4, 7, "#8A6B55"],
      [7, 7, "#8A6B55"],
    ],
  },
  {
    name: "회색냥",
    fur: "#9AA5B8",
    ear: "#FF8FA3",
    eye: "#7CE0A0",
    nose: "#FF8FA3",
    mouth: "#2D2424",
    patches: [
      [3, 3, "#7C879B"],
      [5, 3, "#7C879B"],
      [6, 3, "#7C879B"],
      [8, 3, "#7C879B"],
    ],
  },
  {
    name: "우주냥",
    fur: "#9B7EDE",
    ear: "#FF7B9C",
    eye: "#4ECDC4",
    nose: "#FF7B9C",
    mouth: "#2D2424",
    patches: [
      [5, 3, "#FFE66D"],
      [6, 3, "#FFE66D"],
    ],
  },
];
const CAT_PIXELS = CATS.map((def) => {
  const out: { x: number; y: number; fill: string }[] = [];
  CAT_ROWS.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      const fill =
        ch === "K"
          ? OUTLINE
          : ch === "F"
            ? def.fur
            : ch === "I"
              ? def.ear
              : ch === "E"
                ? def.eye
                : ch === "N"
                  ? def.nose
                  : def.mouth;
      out.push({ x, y, fill });
    }),
  );
  for (const [x, y, color] of def.patches) {
    const p = out.find((q) => q.x === x && q.y === y);
    if (p) p.fill = color;
  }
  return out;
});
const CAT_SCALE = 2.5; // 12칸 × 2.5 = 30 (화면 가로 300 기준)

export default function CatFirework() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [notes, setNotes] = useState<Note[]>([]);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [rings, setRings] = useState<ShockRing[]>([]);
  const [callouts, setCallouts] = useState<Callout[]>([]);
  const [pops, setPops] = useState<Pop[]>([]);
  const [pressed, setPressed] = useState<[boolean, boolean, boolean, boolean]>([
    false,
    false,
    false,
    false,
  ]);
  const [flash, setFlash] = useState<Flash | null>(null);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [counts, setCounts] = useState<Counts>(emptyCounts());
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [shake, setShake] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [result, setResult] = useState<Result | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const [vh, setVh] = useState(400); // 화면 세로 칸 수 (가로 300 기준)

  const stageRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef<"title" | "play" | "over">("title");
  const vhRef = useRef(400);
  const notesRef = useRef<Note[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const ringsRef = useRef<ShockRing[]>([]);
  const calloutsRef = useRef<Callout[]>([]);
  const popsRef = useRef<Pop[]>([]);
  const flashRef = useRef<Flash | null>(null);
  const countsRef = useRef<Counts>(emptyCounts());
  const nextIdRef = useRef(1);
  const scoreRef = useRef(0);
  const bestRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const timeRef = useRef(ROUND_SEC);
  const spawnAccRef = useRef(0);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const isFever = combo >= FEVER_COMBO;
  const judged = totalOf(counts);
  const liveAcc = accOf(counts);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_KEY)) || 0;
      bestRef.current = saved;
      setBest(saved);
    } catch {
      /* 저장소를 못 쓰면 이번 방문에만 기록돼요 */
    }
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  // 기기 화면 크기에 맞춰 세로 칸 수를 계산한다 (고양이가 찌그러지지 않게 가로 300을 기준으로 유지)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const next = Math.max(200, Math.round((VIEW_W * r.height) / r.width));
      vhRef.current = next;
      setVh(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.09,
      type: OscillatorType = "sine",
      gainPeak = 0.12,
    ) => {
      if (!soundOnRef.current || typeof window === "undefined") return;
      try {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctor) return;
        if (!audioCtxRef.current) audioCtxRef.current = new Ctor();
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
        /* 소리를 못 내도 게임은 계속해요 */
      }
    },
    [],
  );

  const hitPx = () => (HIT_Y / 100) * vhRef.current;

  const spawnBurst = useCallback((lane: Lane, count: number, power = 1) => {
    const cx = LANE_X[lane];
    const cy = hitPx();
    ringsRef.current = [
      ...ringsRef.current.slice(-14),
      {
        id: nextIdRef.current++,
        x: cx,
        y: cy,
        color: LANE_COLORS[lane],
        life: 1,
      },
    ];
    const next: Spark[] = [];
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = (55 + Math.random() * 115) * power;
      next.push({
        id: nextIdRef.current++,
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        color: i % 3 === 0 ? "#FFFBEB" : LANE_COLORS[(lane + i) % 4],
        size: 3 + Math.random() * 4.5,
        life: 1,
      });
    }
    sparksRef.current = [...sparksRef.current.slice(-90), ...next];
  }, []);

  const addCallout = useCallback((lane: Lane, label: string, color: string) => {
    calloutsRef.current = [
      ...calloutsRef.current.slice(-8),
      { id: nextIdRef.current++, lane, label, color, life: 1 },
    ];
  }, []);

  /** 판정 하나를 기록한다: 개수, 콤보, 가운데 큰 글자 */
  const registerJudge = useCallback((judge: JudgeId) => {
    countsRef.current = {
      ...countsRef.current,
      [judge]: countsRef.current[judge] + 1,
    };
    setCounts(countsRef.current);
    const f: Flash = { id: nextIdRef.current++, judge, t: performance.now() };
    flashRef.current = f;
    setFlash(f);
  }, []);

  const setComboBoth = useCallback((n: number) => {
    comboRef.current = n;
    setCombo(n);
    if (n > maxComboRef.current) maxComboRef.current = n;
  }, []);

  const startGame = useCallback(() => {
    notesRef.current = [];
    sparksRef.current = [];
    ringsRef.current = [];
    calloutsRef.current = [];
    popsRef.current = [];
    flashRef.current = null;
    countsRef.current = emptyCounts();
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    spawnAccRef.current = 0;
    timeRef.current = ROUND_SEC;

    setNotes([]);
    setSparks([]);
    setRings([]);
    setCallouts([]);
    setPops([]);
    setFlash(null);
    setCounts(emptyCounts());
    setScore(0);
    setCombo(0);
    setTimeLeft(ROUND_SEC);
    setResult(null);
    setNewRecord(false);
    phaseRef.current = "play";
    setPhase("play");
    playTone(659.25, 0.1, "triangle", 0.13);
  }, [playTone]);

  const finishGame = useCallback(() => {
    const finalScore = scoreRef.current;
    const prev = bestRef.current;
    const next = Math.max(prev, finalScore);
    bestRef.current = next;
    setBest(next);
    setNewRecord(finalScore > prev && finalScore > 0);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      /* 무시 */
    }
    const c = countsRef.current;
    const rank = rankOf(c);
    setResult({
      counts: c,
      rank,
      acc: accOf(c),
      score: finalScore,
      maxCombo: maxComboRef.current,
    });
    phaseRef.current = "over";
    setPhase("over");
    const tones: Record<Rank, number[]> = {
      SSS: [784, 988, 1175, 1568],
      SS: [784, 988, 1175],
      S: [659, 784, 988],
      A: [587, 698, 880],
      B: [523, 659, 784],
      C: [440, 523],
      D: [392, 330],
      F: [330, 247],
    };
    tones[rank].forEach((f, i) =>
      window.setTimeout(() => playTone(f, 0.18, "triangle", 0.12), i * 130),
    );
  }, [playTone]);

  const hitLane = useCallback(
    (lane: Lane) => {
      if (phaseRef.current !== "play") return;

      setPressed((prev) => {
        const copy = [...prev] as [boolean, boolean, boolean, boolean];
        copy[lane] = true;
        return copy;
      });
      window.setTimeout(() => {
        setPressed((prev) => {
          const copy = [...prev] as [boolean, boolean, boolean, boolean];
          copy[lane] = false;
          return copy;
        });
      }, 110);

      // 판정선에 가장 가까운 같은 줄의 노트를 찾는다
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < notesRef.current.length; i += 1) {
        const n = notesRef.current[i];
        if (n.lane !== lane) continue;
        const d = Math.abs(n.y - HIT_Y);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1 && bestDist <= MAX_HIT_DIST) {
        const target = notesRef.current[bestIdx];
        notesRef.current = notesRef.current.filter((_, i) => i !== bestIdx);
        const judge = JUDGES.find((j) => bestDist <= j.max)!;

        // BAD는 콤보를 끊는다 (펌프와 같아요)
        const nextCombo = judge.id === "bad" ? 0 : comboRef.current + 1;
        setComboBoth(nextCombo);
        registerJudge(judge.id);

        const mult = nextCombo >= FEVER_COMBO ? 2 : 1;
        const gained = judge.points * mult;
        scoreRef.current += gained;
        setScore(scoreRef.current);

        const strong = judge.id === "perfect";
        spawnBurst(
          lane,
          strong ? 18 : judge.id === "great" ? 13 : 8,
          strong ? 1.25 : 0.9,
        );
        addCallout(lane, `+${gained}`, judge.color);
        popsRef.current = [
          ...popsRef.current.slice(-8),
          {
            id: nextIdRef.current++,
            x: LANE_X[lane],
            y: hitPx(),
            kind: target.kind,
            life: 1,
          },
        ];
        if (strong) {
          setShake(true);
          window.setTimeout(() => setShake(false), 120);
          if (typeof navigator !== "undefined") navigator.vibrate?.(8);
        }
        playTone(
          523.25 + lane * 110 + (strong ? 180 : judge.id === "great" ? 90 : 0),
          0.08,
          "triangle",
          0.12,
        );
      } else {
        // 노트가 없는데 눌렀어요: 콤보만 끊긴다
        setComboBoth(0);
        addCallout(lane, "MISS", MISS.color);
        playTone(170, 0.09, "sawtooth", 0.08);
      }
    },
    [spawnBurst, addCallout, playTone, registerJudge, setComboBoth],
  );

  // 키보드 D F J K
  useEffect(() => {
    if (phase !== "play") return;
    const map: Record<string, Lane> = { d: 0, f: 1, j: 2, k: 3 };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const lane = map[e.key.toLowerCase()];
      if (lane !== undefined) {
        e.preventDefault();
        hitLane(lane);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, hitLane]);

  // 타이머 (끝나는 처리는 업데이트 함수 밖에서 한 번만)
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      timeRef.current -= 1;
      setTimeLeft(timeRef.current);
      if (timeRef.current <= 0) {
        window.clearInterval(id);
        finishGame();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finishGame]);

  // 프레임 루프 (노트 낙하, 효과 갱신)
  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const elapsed = ROUND_SEC - timeRef.current;

      // 마지막 2초에는 새 노트를 내보내지 않아서 판정 못 한 노트가 남지 않게 한다
      spawnAccRef.current += dt;
      const interval = Math.max(0.28, 0.56 - elapsed * 0.004);
      if (spawnAccRef.current >= interval && timeRef.current > 2) {
        spawnAccRef.current = 0;
        notesRef.current = [
          ...notesRef.current,
          {
            id: nextIdRef.current++,
            lane: Math.floor(Math.random() * 4) as Lane,
            kind: Math.floor(Math.random() * CATS.length),
            y: -6,
          },
        ];
      }

      const speed = 58 + elapsed * 0.45;
      let missedAny = false;
      const nextNotes: Note[] = [];
      for (const n of notesRef.current) {
        const ny = n.y + speed * dt;
        if (ny > HIT_Y + MAX_HIT_DIST) {
          // 놓친 노트
          missedAny = true;
          registerJudge("miss");
          addCallout(n.lane, "MISS", MISS.color);
        } else {
          nextNotes.push({ ...n, y: ny });
        }
      }
      if (missedAny) setComboBoth(0);
      notesRef.current = nextNotes;

      sparksRef.current = sparksRef.current
        .map((s) => ({
          ...s,
          x: s.x + s.vx * dt,
          y: s.y + s.vy * dt,
          vy: s.vy + 220 * dt,
          life: s.life - dt * 1.9,
        }))
        .filter((s) => s.life > 0);
      ringsRef.current = ringsRef.current
        .map((r) => ({ ...r, life: r.life - dt * 2.4 }))
        .filter((r) => r.life > 0);
      calloutsRef.current = calloutsRef.current
        .map((c) => ({ ...c, life: c.life - dt * 1.65 }))
        .filter((c) => c.life > 0);
      popsRef.current = popsRef.current
        .map((p) => ({ ...p, life: p.life - dt * 3.2 }))
        .filter((p) => p.life > 0);

      if (flashRef.current && now - flashRef.current.t > 700) {
        flashRef.current = null;
        setFlash(null);
      }

      setNotes(notesRef.current);
      setSparks(sparksRef.current);
      setRings(ringsRef.current);
      setCallouts(calloutsRef.current);
      setPops(popsRef.current);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, addCallout, registerJudge, setComboBoth]);

  const hitLineY = (HIT_Y / 100) * vh;

  return (
    <div
      className="mx-auto flex h-dvh w-full max-w-md select-none flex-col gap-2 px-3 pt-2"
      style={{ paddingBottom: "max(8px, env(safe-area-inset-bottom))" }}
    >
      <style>{`
        @keyframes cf-judge { 0% { transform: scale(.55); opacity: 0 } 18% { transform: scale(1.18); opacity: 1 } 100% { transform: scale(1); opacity: .95 } }
        @keyframes cf-rank { 0% { transform: scale(.3) rotate(-8deg); opacity: 0 } 60% { transform: scale(1.2) rotate(2deg); opacity: 1 } 100% { transform: scale(1) rotate(0); opacity: 1 } }
        .cf-judge { animation: cf-judge .22s ease-out both }
        .cf-rank { animation: cf-rank .6s cubic-bezier(.2,.9,.3,1.2) both }
        @media (prefers-reduced-motion: reduce) { .cf-judge, .cf-rank { animation: none } }
      `}</style>

      {/* HUD */}
      <div className="flex flex-none items-center justify-between rounded-2xl bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-white shadow-sm">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-amber-300">{score}점</span>
        <span
          className={
            isFever ? "animate-pulse font-black text-pink-400" : "text-cyan-300"
          }
        >
          {combo} COMBO {isFever ? "🔥2X" : ""}
        </span>
        <button
          type="button"
          onClick={() => setSoundOn((p) => !p)}
          aria-pressed={!soundOn}
          className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-extrabold text-slate-200"
        >
          {soundOn ? "소리 ON" : "소리 OFF"}
        </button>
      </div>

      {/* 판정 집계 */}
      <div className="flex flex-none items-center justify-between rounded-xl bg-slate-900/90 px-3 py-1.5 text-[11px] font-extrabold tabular-nums">
        {(["perfect", "great", "good", "bad", "miss"] as JudgeId[]).map((j) => (
          <span key={j} style={{ color: JUDGE_COLOR[j] }}>
            {JUDGE_LABEL[j].slice(0, 4)} {counts[j]}
          </span>
        ))}
        <span className="text-slate-300">
          {judged ? `${liveAcc.toFixed(1)}%` : "--%"}
        </span>
      </div>

      {/* 네온 불꽃 스테이지 (남는 화면 높이를 모두 사용) */}
      <div
        ref={stageRef}
        className={`relative min-h-0 flex-1 overflow-hidden rounded-3xl border-2 bg-slate-950 shadow-xl transition-transform ${
          isFever
            ? "border-pink-400 ring-4 ring-pink-500/40"
            : "border-indigo-500/40"
        } ${shake ? "translate-x-1 -translate-y-0.5" : ""}`}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${vh}`}
          className="absolute inset-0 block h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <filter id="neonGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <linearGradient id="stageBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isFever ? "#2A0845" : "#090D24"} />
              <stop offset="65%" stopColor={isFever ? "#4C1D95" : "#11183A"} />
              <stop offset="100%" stopColor="#050714" />
            </linearGradient>
            {/* 고양이 종류별 도트 그림 (한 번만 정의하고 <use>로 불러 써요) */}
            {CAT_PIXELS.map((pixels, i) => (
              <g key={i} id={`cat-${i}`} shapeRendering="crispEdges">
                {pixels.map((p) => (
                  <rect
                    key={`${p.x}-${p.y}`}
                    x={p.x}
                    y={p.y}
                    width="1.04"
                    height="1.04"
                    fill={p.fill}
                  />
                ))}
              </g>
            ))}
          </defs>

          <rect width={VIEW_W} height={vh} fill="url(#stageBg)" />

          {/* 줄 안내와 판정 원 */}
          {LANE_X.map((x, i) => (
            <g key={x}>
              <line
                x1={x}
                y1={0}
                x2={x}
                y2={vh * 0.94}
                stroke={LANE_COLORS[i]}
                strokeOpacity={pressed[i] ? 0.55 : 0.16}
                strokeWidth={pressed[i] ? 26 : 18}
              />
              <circle
                cx={x}
                cy={hitLineY}
                r={pressed[i] ? 19 : 17}
                fill="none"
                stroke={LANE_COLORS[i]}
                strokeWidth={pressed[i] ? 3.5 : 2}
                filter="url(#neonGlow)"
              />
            </g>
          ))}

          {/* 내려오는 고양이 노트 */}
          {notes.map((n) => {
            const y = (n.y / 100) * vh;
            const color = LANE_COLORS[n.lane];
            const tilt = Math.sin(n.y * 0.12 + n.id) * 9;
            return (
              <g key={n.id} transform={`translate(${LANE_X[n.lane]} ${y})`}>
                <circle
                  r={19}
                  fill={color}
                  fillOpacity={0.28}
                  stroke={color}
                  strokeWidth={2}
                  filter="url(#neonGlow)"
                />
                <use
                  href={`#cat-${n.kind}`}
                  transform={`rotate(${tilt}) scale(${CAT_SCALE}) translate(-6 -5)`}
                />
              </g>
            );
          })}

          {/* 맞춘 고양이가 커지며 사라지는 효과 */}
          {pops.map((p) => (
            <use
              key={p.id}
              href={`#cat-${p.kind}`}
              opacity={p.life}
              transform={`translate(${p.x} ${p.y - (1 - p.life) * 26}) scale(${CAT_SCALE * (1 + (1 - p.life) * 0.9)}) translate(-6 -5)`}
            />
          ))}

          {/* 쇼크 링 */}
          {rings.map((r) => (
            <circle
              key={r.id}
              cx={r.x}
              cy={r.y}
              r={14 + (1 - r.life) * 38}
              fill="none"
              stroke={r.color}
              strokeWidth={3 * r.life}
              opacity={r.life}
              filter="url(#neonGlow)"
            />
          ))}

          {/* 불꽃 파티클 */}
          {sparks.map((s) => (
            <rect
              key={s.id}
              x={s.x - s.size / 2}
              y={s.y - s.size / 2}
              width={s.size}
              height={s.size}
              rx={1.5}
              fill={s.color}
              opacity={s.life}
              filter="url(#neonGlow)"
            />
          ))}

          {/* 줄 위에 뜨는 점수 */}
          {callouts.map((c) => (
            <text
              key={c.id}
              x={LANE_X[c.lane]}
              y={hitLineY - 26 - (1 - c.life) * 24}
              textAnchor="middle"
              fontSize="10"
              fontWeight="900"
              fill={c.color}
              opacity={c.life}
            >
              {c.label}
            </text>
          ))}
        </svg>

        {/* 가운데 판정 글자와 콤보 (펌프처럼 크게) */}
        {phase === "play" && (
          <div className="pointer-events-none absolute inset-x-0 top-[24%] z-10 flex flex-col items-center gap-1">
            {flash && (
              <div
                key={flash.id}
                className="cf-judge text-3xl font-black tracking-wide drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]"
                style={{ color: JUDGE_COLOR[flash.judge] }}
              >
                {JUDGE_LABEL[flash.judge]}
              </div>
            )}
            {combo >= 2 && (
              <div className="text-center leading-none">
                <div
                  className={`text-5xl font-black tabular-nums drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] ${isFever ? "text-pink-300" : "text-white"}`}
                >
                  {combo}
                </div>
                <div className="text-xs font-extrabold tracking-[0.3em] text-white/80">
                  {isFever ? "FEVER x2" : "COMBO"}
                </div>
              </div>
            )}
          </div>
        )}

        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-slate-950/85 p-5 text-center text-white backdrop-blur-[2px]">
            {phase === "title" && (
              <>
                <div className="text-2xl font-black text-pink-300">
                  냥 네온 리듬
                </div>
                <p className="max-w-xs text-xs leading-relaxed text-slate-200">
                  D · F · J · K 키 또는 아래 4개 패드로 고양이가 판정 원에 닿을
                  때 눌러요. 정확할수록 높은 등급이에요.
                </p>
                <div className="grid w-full max-w-xs grid-cols-4 gap-1.5 text-[11px] font-extrabold">
                  {JUDGES.map((j) => (
                    <div
                      key={j.id}
                      className="rounded-lg bg-slate-900 px-1 py-1.5"
                      style={{ color: j.color }}
                    >
                      {j.label}
                      <div className="text-[10px] font-bold text-slate-300">
                        {j.points}점
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-300">
                  10콤보부터 점수 2배 · BAD와 MISS는 콤보가 끊겨요 · 최고 {best}
                  점
                </p>
              </>
            )}

            {phase === "over" && result && (
              <>
                <div className="text-xs font-extrabold tracking-[0.3em] text-slate-300">
                  RESULT
                </div>
                <div
                  className={`cf-rank bg-gradient-to-b bg-clip-text text-8xl font-black leading-none text-transparent ${RANK_STYLE[result.rank]}`}
                  aria-label={`등급 ${result.rank}`}
                >
                  {result.rank}
                </div>
                {newRecord && (
                  <div className="rounded-full bg-gradient-to-r from-pink-500 to-amber-400 px-3 py-0.5 text-xs font-black text-slate-950">
                    NEW RECORD!
                  </div>
                )}
                <div className="text-3xl font-black text-amber-300">
                  {result.score}점
                </div>
                <div className="w-full max-w-xs space-y-1 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-extrabold tabular-nums">
                  {(
                    ["perfect", "great", "good", "bad", "miss"] as JudgeId[]
                  ).map((j) => (
                    <div
                      key={j}
                      className="flex justify-between"
                      style={{ color: JUDGE_COLOR[j] }}
                    >
                      <span>{JUDGE_LABEL[j]}</span>
                      <span>{result.counts[j]}</span>
                    </div>
                  ))}
                  <div className="mt-1 flex justify-between border-t border-slate-700 pt-1.5 text-slate-200">
                    <span>정확도</span>
                    <span>{result.acc.toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between text-slate-200">
                    <span>최대 콤보</span>
                    <span>{result.maxCombo}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>최고 기록</span>
                    <span>{best}점</span>
                  </div>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={startGame}
              className="touch-manipulation rounded-2xl bg-gradient-to-r from-pink-500 via-amber-400 to-cyan-400 px-6 py-3 text-sm font-black text-slate-950 shadow-lg"
            >
              {phase === "title" ? "▶ 네온 스테이지 시작" : "↻ 다시 플레이"}
            </button>
          </div>
        )}
      </div>

      {/* 4줄 터치 패드 */}
      <div className="grid flex-none grid-cols-4 gap-2">
        {LANE_KEYS.map((keyLabel, idx) => {
          const lane = idx as Lane;
          const color = LANE_COLORS[lane];
          return (
            <button
              key={keyLabel}
              type="button"
              disabled={phase !== "play"}
              onPointerDown={() => hitLane(lane)}
              style={{ borderColor: color }}
              className={`touch-manipulation rounded-2xl border-2 bg-slate-900 py-5 text-base font-black text-white shadow-sm transition active:scale-95 ${
                pressed[lane] ? "scale-95 brightness-125" : ""
              }`}
            >
              {keyLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
