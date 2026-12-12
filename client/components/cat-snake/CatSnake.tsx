"use client";

import { useEffect, useRef, useState } from "react";
import "./CatSnake.css";

type Phase = "menu" | "play" | "pause" | "over";
type Mode = "classic" | "wrap";
type Dir = 0 | 1 | 2 | 3; // 위, 오른쪽, 아래, 왼쪽

interface Cell {
  x: number;
  y: number;
}

interface Palette {
  a: string;
  b: string;
  /** CSS 변수를 실제로 읽었는지 (false면 기본 색으로 대체된 상태) */
  resolved: boolean;
}

/** React 쪽 버튼에서 게임 루프를 조작하기 위한 창구 */
interface Engine {
  start: () => void;
  setMode: (m: Mode) => void;
  steer: (d: Dir) => void;
  togglePause: () => void;
  readPalette: () => void;
}

interface Hud {
  score: number;
  len: number;
}

const N = 16; // 칸 수
const CELL = 16; // 한 칸의 픽셀 크기
const SIZE = N * CELL;
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const BEST_KEY = "boeun-catsnake-best";
const FISH_LIFE = 45; // 생선이 사라지기까지의 이동 횟수

const MODES: { value: Mode; label: string; note: string }[] = [
  { value: "classic", label: "클래식", note: "벽에 부딪히면 끝나요." },
  { value: "wrap", label: "벽 통과", note: "벽을 지나 반대편으로 나와요." },
];

const KEY_DIR: Record<string, Dir> = {
  ArrowUp: 0,
  ArrowRight: 1,
  ArrowDown: 2,
  ArrowLeft: 3,
  KeyW: 0,
  KeyD: 1,
  KeyS: 2,
  KeyA: 3,
};

/* ───────────── 도트 그림 ───────────── */

// 고양이 머리 (K 윤곽, L 털, W 눈빛, E 눈·입, N 코, P 몸, R 목도리)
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

// 츄르 (K 윤곽, Y 뚜껑, R 본체, W 라벨)
const CHURU_ROWS = [
  "................",
  "......KKKK......",
  "......KYYK......",
  ".....KKKKKK.....",
  "....KRRRRRRK....",
  "....KRWWWWRK....",
  "....KRWWWWRK....",
  "....KRWWWWRK....",
  "....KRRRRRRK....",
  "....KRRRRRRK....",
  "....KRRRRRRK....",
  "....KKKKKKKK....",
  ".....KYYYYK.....",
  ".....KKKKKK.....",
  "................",
  "................",
];

// 보너스 생선 (K 윤곽, B 몸, F 배, E 눈)
const FISH_ROWS = [
  "................",
  "................",
  "................",
  "....KKKKK.....K.",
  "..KKBBBBBKK..KBK",
  ".KBBBBBBBBBKKBBK",
  "KBEBBBBBBBBBBBBK",
  "KBBBBBBBBBBBBBBK",
  "KBBBBBBBBBBBBBBK",
  ".KFFFFFFFBBKKBBK",
  "..KKBBBBBKK..KBK",
  "....KKKKK.....K.",
  "................",
  "................",
  "................",
  "................",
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
const CHURU_COLOR: Record<string, string> = {
  K: "#1A1240",
  Y: "#FFC83D",
  R: "#FF5C8A",
  W: "#FFFFFF",
};
const FISH_COLOR: Record<string, string> = {
  K: "#1A1240",
  B: "#5BA7FF",
  F: "#BFE0FF",
  E: "#1A1240",
};

// 꼬리 색
const FUR = "#C9B8FF";
const SHADE = "#B09CF5";
const TIP = "#FF3D9A";
const LINE = "#1A1240";

function buildSprite(
  rows: string[],
  color: Record<string, string>,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const x = c.getContext("2d")!;
  rows.forEach((row, y) =>
    [...row].forEach((ch, i) => {
      if (ch === ".") return;
      x.fillStyle = color[ch];
      x.fillRect(i, y, 1, 1);
    }),
  );
  return c;
}

/* ───────────── 판 색 ───────────── */

const LIGHT = { a: "#CDEFD3", b: "#BFE8C8" };
const DARK = { a: "#1F3D36", b: "#1A352F" };

/** CSS 변수를 읽고, 비어 있으면(CSS 적용 전 등) 라이트/다크 기본 색으로 대체 */
function loadPalette(root: HTMLElement): Palette {
  const s = getComputedStyle(root);
  const g = (n: string) => s.getPropertyValue(n).trim();

  const forced = root.dataset.theme;
  const dark =
    forced === "dark" ||
    (forced !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  const fb = dark ? DARK : LIGHT;

  return {
    a: g("--cellA") || fb.a,
    b: g("--cellB") || fb.b,
    resolved: g("--cellA") !== "",
  };
}

/* ───────────── 컴포넌트 ───────────── */

interface Props {
  /** 지정하지 않으면 OS 다크모드 설정을 따라갑니다 */
  theme?: "light" | "dark";
}

export default function CatSnake({ theme }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);

  const [phase, setPhase] = useState<Phase>("menu");
  const [mode, setModeState] = useState<Mode>("classic");
  const [bests, setBests] = useState<Record<Mode, number>>({
    classic: 0,
    wrap: 0,
  });
  const [result, setResult] = useState({ score: 0, len: 3, fresh: false });
  const [hud, setHud] = useState<Hud>({ score: 0, len: 3 });

  // 게임 루프 (그리기와 규칙은 React 상태 밖에서 돌리고, 화면 문구에 필요한 값만 state로 올림)
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d");
    if (!root || !stage || !cv || !ctx) return;

    ctx.imageSmoothingEnabled = false;

    const headImg = buildSprite(CAT_ROWS, CAT_COLOR);
    const churuImg = buildSprite(CHURU_ROWS, CHURU_COLOR);
    const fishImg = buildSprite(FISH_ROWS, FISH_COLOR);

    let P = loadPalette(root);

    let st: Phase = "menu";
    let mode: Mode = "classic";
    const best: Record<Mode, number> = { classic: 0, wrap: 0 };

    let snake: Cell[] = [];
    let dir: Dir = 1;
    let queue: Dir[] = [];
    let food: Cell | null = null;
    let fish: Cell | null = null;
    let fishLeft = 0;
    let grow = 0;
    let score = 0;
    let eaten = 0;
    let acc = 0;
    let last = performance.now();
    let frame = 0;

    try {
      best.classic = Number(localStorage.getItem(`${BEST_KEY}-classic`)) || 0;
      best.wrap = Number(localStorage.getItem(`${BEST_KEY}-wrap`)) || 0;
    } catch {
      /* 저장소를 못 쓰면 이번 방문에만 기록 */
    }
    setBests({ ...best });

    const randomFree = (): Cell | null => {
      const taken = new Set(snake.map((c) => c.y * N + c.x));
      if (food) taken.add(food.y * N + food.x);
      if (fish) taken.add(fish.y * N + fish.x);
      const free: number[] = [];
      for (let i = 0; i < N * N; i++) if (!taken.has(i)) free.push(i);
      if (free.length === 0) return null;
      const v = free[(Math.random() * free.length) | 0];
      return { x: v % N, y: (v / N) | 0 };
    };

    const reset = () => {
      const y = N >> 1;
      snake = [
        { x: 8, y },
        { x: 7, y },
        { x: 6, y },
      ];
      dir = 1;
      queue = [];
      grow = 0;
      score = 0;
      eaten = 0;
      fish = null;
      fishLeft = 0;
      food = null;
      food = randomFree();
      acc = 0;
    };

    const over = () => {
      st = "over";
      const fresh = score > best[mode];
      if (fresh) {
        best[mode] = score;
        try {
          localStorage.setItem(`${BEST_KEY}-${mode}`, String(score));
        } catch {
          /* 무시 */
        }
        setBests({ ...best });
      }
      setResult({ score, len: snake.length, fresh });
      setPhase("over");
    };

    const tick = () => {
      if (queue.length > 0) dir = queue.shift()!;

      const h = snake[0];
      let nx = h.x + DX[dir];
      let ny = h.y + DY[dir];
      if (mode === "wrap") {
        nx = (nx + N) % N;
        ny = (ny + N) % N;
      } else if (nx < 0 || ny < 0 || nx >= N || ny >= N) {
        over();
        return;
      }

      const eatFood = !!food && nx === food.x && ny === food.y;
      const eatFish = !!fish && nx === fish.x && ny === fish.y;
      const growing = eatFood || eatFish || grow > 0;

      // 꼬리 끝은 이번에 비켜 주므로, 자라지 않을 때는 검사에서 뺌
      const limit = growing ? snake.length : snake.length - 1;
      for (let i = 0; i < limit; i++) {
        if (snake[i].x === nx && snake[i].y === ny) {
          over();
          return;
        }
      }

      snake.unshift({ x: nx, y: ny });

      if (eatFood) {
        score += 1;
        eaten += 1;
        food = null;
        food = randomFree();
        if (eaten % 5 === 0 && !fish) {
          fish = randomFree();
          fishLeft = FISH_LIFE;
        }
      }
      if (eatFish) {
        score += 5;
        grow += 2;
        fish = null;
        fishLeft = 0;
      } else if (grow > 0 && !eatFood) {
        grow -= 1;
      }

      if (!growing) snake.pop();

      if (fish) {
        fishLeft -= 1;
        if (fishLeft <= 0) fish = null;
      }

      if (snake.length >= N * N) over();
    };

    const drawBody = (c: Cell, i: number, total: number) => {
      const x = c.x * CELL;
      const y = c.y * CELL;
      ctx.fillStyle = LINE;
      ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = i === total - 1 ? TIP : i % 2 === 0 ? SHADE : FUR;
      ctx.fillRect(x + 2, y + 2, 12, 12);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(x + 3, y + 3, 4, 2);
    };

    const draw = () => {
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? P.a : P.b;
          ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
      }
      if (food) ctx.drawImage(churuImg, food.x * CELL, food.y * CELL);
      if (fish && (fishLeft > 12 || fishLeft % 4 < 2)) {
        ctx.drawImage(fishImg, fish.x * CELL, fish.y * CELL);
      }
      for (let i = snake.length - 1; i >= 1; i--) {
        drawBody(snake[i], i, snake.length);
      }
      if (snake.length > 0) {
        ctx.drawImage(headImg, snake[0].x * CELL, snake[0].y * CELL);
      }
    };

    // 값이 바뀔 때만 React state를 갱신 (매 프레임 리렌더 방지)
    let hudKey = "";
    const pushHud = () => {
      const key = `${score}|${snake.length}`;
      if (key === hudKey) return;
      hudKey = key;
      setHud({ score, len: snake.length });
    };

    const start = () => {
      reset();
      st = "play";
      last = performance.now();
      (document.activeElement as HTMLElement | null)?.blur?.();
      setPhase("play");
    };

    const steer = (d: Dir) => {
      if (st !== "play") return;
      const ref = queue.length > 0 ? queue[queue.length - 1] : dir;
      if (d === ref || d === (((ref + 2) % 4) as Dir)) return; // 같은 방향·정반대 방향은 무시
      if (queue.length < 2) queue.push(d);
    };

    const togglePause = () => {
      if (st === "play") {
        st = "pause";
        setPhase("pause");
      } else if (st === "pause") {
        st = "play";
        acc = 0;
        last = performance.now();
        setPhase("play");
      }
    };

    const isTyping = (t: EventTarget | null) =>
      t instanceof HTMLElement &&
      (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;

      const d = KEY_DIR[e.code];
      if (d !== undefined) {
        if (st === "play") {
          e.preventDefault();
          steer(d);
        }
        return;
      }
      if (e.code === "KeyP" || e.code === "Escape") {
        togglePause();
        return;
      }
      if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (st === "menu" || st === "over") start();
        else if (st === "pause") togglePause();
      }
    };

    // 화면을 밀어서 방향 바꾸기
    let sx = 0;
    let sy = 0;
    let tracking = false;
    const onDown = (e: PointerEvent) => {
      if (st !== "play") return;
      if ((e.target as HTMLElement).closest("[data-panel]")) return;
      sx = e.clientX;
      sy = e.clientY;
      tracking = true;
    };
    const onMove = (e: PointerEvent) => {
      if (!tracking) return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
      sx = e.clientX;
      sy = e.clientY;
    };
    const onUp = () => {
      tracking = false;
    };

    const onHidden = () => {
      if (document.hidden && st === "play") togglePause();
    };

    const mq = matchMedia("(prefers-color-scheme: dark)");
    const readPalette = () => {
      P = loadPalette(root);
    };

    window.addEventListener("keydown", onKeyDown);
    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    document.addEventListener("visibilitychange", onHidden);
    mq.addEventListener("change", readPalette);

    engineRef.current = {
      start,
      setMode: (m) => {
        mode = m;
      },
      steer,
      togglePause,
      readPalette,
    };

    reset(); // 시작 화면에 보여줄 꼬리와 츄르
    setHud({ score: 0, len: snake.length });
    setPhase("menu");

    const speedMs = () => Math.max(75, 140 - (snake.length - 3) * 2.5);

    let raf = 0;
    const loop = (t: number) => {
      // CSS가 늦게 적용된 경우를 대비해, 변수를 못 읽었다면 0.5초마다 다시 시도
      if (!P.resolved && ++frame % 30 === 0) readPalette();

      const dt = Math.min(100, t - last);
      last = t;
      if (st === "play") {
        acc += dt;
        let ms = speedMs();
        while (acc >= ms && st === "play") {
          acc -= ms;
          tick();
          ms = speedMs();
        }
      }
      draw();
      pushHud();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.removeEventListener("visibilitychange", onHidden);
      mq.removeEventListener("change", readPalette);
      engineRef.current = null;
    };
  }, []);

  // theme prop이 바뀌면 판 색도 다시 읽기
  useEffect(() => {
    engineRef.current?.readPalette();
  }, [theme]);

  const pickMode = (m: Mode) => {
    setModeState(m);
    engineRef.current?.setMode(m);
  };

  const modeNote = MODES.find((m) => m.value === mode)?.note ?? "";
  const dirBtn = (d: Dir) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.steer(d);
    },
  });

  return (
    <div ref={rootRef} className="sn-root" data-theme={theme}>
      <h1 className="sn-title">냥 스네이크</h1>
      <p className="sn-sub">
        츄르를 먹고 꼬리를 길게 늘려요. 벽과 내 꼬리는 조심하세요!
      </p>

      <div className="sn-hud">
        <div className="sn-stat">
          <small>점수</small>
          <b>{hud.score}</b>
        </div>
        <div className="sn-stat">
          <small>꼬리 길이</small>
          <b>{hud.len}</b>
        </div>
        <div className="sn-stat">
          <small>최고</small>
          <b>{bests[mode]}</b>
        </div>
        <button
          type="button"
          className="sn-pausebtn"
          aria-label={phase === "pause" ? "계속하기" : "일시정지"}
          disabled={phase !== "play" && phase !== "pause"}
          onClick={() => engineRef.current?.togglePause()}
        >
          {phase === "pause" ? "▶" : "⏸"}
        </button>
      </div>

      <div ref={stageRef} className="sn-stage">
        <canvas
          ref={canvasRef}
          className="sn-canvas"
          width={SIZE}
          height={SIZE}
          role="img"
          aria-label="고양이가 츄르를 먹으며 꼬리를 늘리는 뱀 게임 화면"
        />

        {(phase === "menu" || phase === "over") && (
          <div className="sn-overlay">
            <div className="sn-panel" data-panel>
              <h2 className="sn-panelTitle">
                {phase === "menu" ? "냥 스네이크" : "게임 오버"}
              </h2>
              <p className="sn-panelText" role="status">
                {phase === "menu"
                  ? "츄르 +1, 가끔 나오는 생선은 +5!"
                  : `${result.score}점 · 꼬리 ${result.len}칸${
                      result.fresh ? " · 새 기록!" : ""
                    }`}
              </p>

              <div className="sn-seg" role="group" aria-label="게임 방식">
                {MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    aria-pressed={mode === m.value}
                    onClick={() => pickMode(m.value)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="sn-note">{modeNote}</p>

              <button
                type="button"
                className="sn-btn"
                onClick={() => engineRef.current?.start()}
              >
                {phase === "menu" ? "시작하기" : "다시 하기"}
              </button>
            </div>
          </div>
        )}

        {phase === "pause" && (
          <div className="sn-overlay">
            <div className="sn-panel" data-panel>
              <h2 className="sn-panelTitle">일시정지</h2>
              <p className="sn-panelText">잠깐 쉬어 가요.</p>
              <button
                type="button"
                className="sn-btn"
                onClick={() => engineRef.current?.togglePause()}
              >
                계속하기
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="sn-pad" role="group" aria-label="방향 버튼">
        <button type="button" className="sn-up" aria-label="위" {...dirBtn(0)}>
          ▲
        </button>
        <button type="button" className="sn-left" aria-label="왼쪽" {...dirBtn(3)}>
          ◀
        </button>
        <button type="button" className="sn-down" aria-label="아래" {...dirBtn(2)}>
          ▼
        </button>
        <button type="button" className="sn-right" aria-label="오른쪽" {...dirBtn(1)}>
          ▶
        </button>
      </div>

      <p className="sn-help">
        방향키 · WASD · 화면 밀기로 방향을 바꿔요. P 키로 일시정지, 먹을수록
        빨라져요.
      </p>
    </div>
  );
}
