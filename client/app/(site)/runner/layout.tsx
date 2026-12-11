"use client";

import { useEffect, useRef, useState } from "react";

type Phase = "menu" | "play" | "over";
type Mode = "right" | "left" | "mix";
type Dir = 1 | -1;

interface Palette {
  sky1: string;
  sky2: string;
  ground: string;
  cloud: string;
  obst: string;
  obst2: string;
  k: string;
  /** CSS 변수를 실제로 읽었는지 (false면 기본 색으로 대체된 상태) */
  resolved: boolean;
}

interface ObstacleType {
  t: "rock" | "cac" | "twin";
  w: number;
  h: number;
}
interface Obstacle extends ObstacleType {
  x: number;
}

interface Cloud {
  x: number;
  y: number;
  w: number;
}

/** React 쪽 버튼에서 게임 루프를 조작하기 위한 창구 */
interface Engine {
  start: () => void;
  jumpOrStart: () => void;
  setMode: (m: Mode) => void;
  readPalette: () => void;
}

interface Hud {
  score: number;
  dir: Dir;
  toast: boolean;
}

const W = 240;
const H = 135;
const G = 112; // 땅 높이
const PX = 114; // 캐릭터 x 위치
const BEST_KEY = "boeun-runner-best";

// 12×12 도트 캐릭터: 몸 10줄 + 다리 2줄 (오른쪽을 보는 모습)
const BODY = [
  "...KKKKKK...",
  "..KLLLLLLK..",
  ".KLLLLLLLLK.",
  ".KLLLWKLLLK.",
  ".KLLLWKLLLK.",
  ".KPPPPPPPPK.",
  "KRRRRRRRRRRK",
  ".KPPPPPPPPK.",
  ".KPPPPPPPPK.",
  "..KKKKKKKK..",
];
const LEGS = [
  ["..KPK..KPK..", "..KKK..KKK.."],
  ["...KPK.KPK..", "...KKK.KKK.."],
  ["...KPPPPK...", "...KKKKKK..."],
];
const COL: Record<string, string> = {
  L: "#C9B8FF",
  W: "#FFFFFF",
  P: "#6D3DF5",
  R: "#FF3D9A",
};

const TYPES: ObstacleType[] = [
  { t: "rock", w: 12, h: 8 },
  { t: "cac", w: 10, h: 18 },
  { t: "cac", w: 10, h: 24 },
  { t: "twin", w: 24, h: 16 },
];

const MODES: { value: Mode; label: string }[] = [
  { value: "right", label: "오른쪽 →" },
  { value: "left", label: "← 왼쪽" },
  { value: "mix", label: "번갈아 ⇄" },
];

const JUMP_KEYS = ["Space", "ArrowUp", "KeyW"];

const LIGHT: Omit<Palette, "resolved"> = {
  sky1: "#DCE6FF",
  sky2: "#FFD9EE",
  ground: "#1A1240",
  cloud: "#FFFFFF",
  obst: "#2B1B6B",
  obst2: "#9C8FD6",
  k: "#1A1240",
};
const DARK: Omit<Palette, "resolved"> = {
  sky1: "#1B1540",
  sky2: "#43206A",
  ground: "#C9BEF5",
  cloud: "#2F2766",
  obst: "#E8E2FF",
  obst2: "#6F63B0",
  k: "#F3F0FF",
};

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
    sky1: g("--sky1") || fb.sky1,
    sky2: g("--sky2") || fb.sky2,
    ground: g("--ground") || fb.ground,
    cloud: g("--cloud") || fb.cloud,
    obst: g("--obst") || fb.obst,
    obst2: g("--obst2") || fb.obst2,
    k: g("--outline") || fb.k,
    resolved: g("--sky1") !== "",
  };
}

function buildSprites(P: Palette): HTMLCanvasElement[] {
  return LEGS.map((legs) => {
    const c = document.createElement("canvas");
    c.width = 12;
    c.height = 12;
    const x = c.getContext("2d")!;
    [...BODY, ...legs].forEach((row, y) =>
      [...row].forEach((ch, i) => {
        if (ch === ".") return;
        x.fillStyle = ch === "K" ? P.k : COL[ch];
        x.fillRect(i, y, 1, 1);
      }),
    );
    return c;
  });
}

/** 이 컴포넌트 전용 스타일 (br- 접두사로 다른 CSS와 충돌하지 않게 함) */
const CSS = `
.br-runner {
  --bg: #f8f6ff;
  --card: #fff;
  --ink: #1a1240;
  --muted: #5b5680;
  --line: #e4defa;
  --tint: #efe9ff;
  --brand: #5b3df5;
  --btn: #5b3df5;
  --veil: rgba(248, 246, 255, 0.82);
  --sky1: #dce6ff;
  --sky2: #ffd9ee;
  --ground: #1a1240;
  --cloud: #fff;
  --obst: #2b1b6b;
  --obst2: #9c8fd6;
  --outline: #1a1240;

  box-sizing: border-box;
  max-width: 720px;
  margin: 0 auto;
  padding: 16px 16px 32px;
  background: var(--bg);
  color: var(--ink);
}

@media (prefers-color-scheme: dark) {
  .br-runner:not([data-theme="light"]) {
    --bg: #0f0b24;
    --card: #1b1540;
    --ink: #f3f0ff;
    --muted: #b7b0db;
    --line: #342c66;
    --tint: #2a2160;
    --brand: #b7a2ff;
    --btn: #7b4dff;
    --veil: rgba(15, 11, 36, 0.82);
    --sky1: #1b1540;
    --sky2: #43206a;
    --ground: #c9bef5;
    --cloud: #2f2766;
    --obst: #e8e2ff;
    --obst2: #6f63b0;
    --outline: #f3f0ff;
  }
}

.br-runner[data-theme="dark"] {
  --bg: #0f0b24;
  --card: #1b1540;
  --ink: #f3f0ff;
  --muted: #b7b0db;
  --line: #342c66;
  --tint: #2a2160;
  --brand: #b7a2ff;
  --btn: #7b4dff;
  --veil: rgba(15, 11, 36, 0.82);
  --sky1: #1b1540;
  --sky2: #43206a;
  --ground: #c9bef5;
  --cloud: #2f2766;
  --obst: #e8e2ff;
  --obst2: #6f63b0;
  --outline: #f3f0ff;
}

.br-runner *,
.br-runner *::before,
.br-runner *::after {
  box-sizing: inherit;
}

.br-title {
  margin: 0 0 4px;
  font-size: 28px;
  letter-spacing: -0.02em;
}

.br-sub {
  margin: 0 0 14px;
  color: var(--muted);
  font-size: 15px;
  line-height: 1.5;
}

.br-stage {
  position: relative;
  border: 1px solid var(--line);
  border-radius: 16px;
  overflow: hidden;
  background: var(--card);
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
}

.br-canvas {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  image-rendering: pixelated;
}

.br-hud {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  display: flex;
  justify-content: space-between;
  padding: 8px 12px;
  font-weight: 700;
  font-size: 15px;
  color: var(--ink);
  pointer-events: none;
}

.br-hud span {
  background: var(--veil);
  padding: 2px 10px;
  border-radius: 999px;
}

.br-toast {
  position: absolute;
  left: 50%;
  top: 44px;
  transform: translateX(-50%);
  background: var(--btn);
  color: #fff;
  font-weight: 700;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 14px;
}

.br-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--veil);
  padding: 12px;
}

.br-panel {
  width: 100%;
  max-width: 360px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 18px;
  text-align: center;
}

.br-panelTitle {
  margin: 0 0 4px;
  font-size: 22px;
}

.br-panelText {
  margin: 0 0 12px;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.5;
}

.br-note {
  margin: 0 0 12px;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.5;
}

.br-seg {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
}

.br-seg button {
  flex: 1;
  min-height: 44px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
}

.br-seg button[aria-pressed="true"] {
  border: 2px solid var(--brand);
  background: var(--tint);
  font-weight: 700;
}

.br-btn {
  width: 100%;
  min-height: 48px;
  border: none;
  border-radius: 14px;
  background: var(--btn);
  color: #fff;
  font: inherit;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}

.br-btn:focus-visible,
.br-seg button:focus-visible,
.br-jump:focus-visible {
  outline: 3px solid var(--brand);
  outline-offset: 2px;
}

.br-jump {
  display: block;
  width: 100%;
  margin-top: 12px;
  min-height: 64px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--tint);
  color: var(--ink);
  font: inherit;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
}

.br-jump:active {
  background: var(--btn);
  color: #fff;
}

.br-help {
  margin: 12px 0 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.6;
}
`;

interface Props {
  /** 지정하지 않으면 OS 다크모드 설정을 따라갑니다 */
  theme?: "light" | "dark";
}

export default function BoeunRunner({ theme }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);

  const [phase, setPhase] = useState<Phase>("menu");
  const [mode, setModeState] = useState<Mode>("right");
  const [best, setBest] = useState(0);
  const [result, setResult] = useState({ score: 0, fresh: false });
  const [hud, setHud] = useState<Hud>({ score: 0, dir: 1, toast: false });

  // 게임 루프 (캔버스 그리기와 물리는 React 상태 밖에서 돌리고, 화면 문구에 필요한 값만 state로 올림)
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const cv = canvasRef.current;
    const ctx = cv?.getContext("2d");
    if (!root || !stage || !cv || !ctx) return;

    ctx.imageSmoothingEnabled = false;

    let P = loadPalette(root);
    let spr = buildSprites(P);

    let st: Phase = "menu";
    let mode: Mode = "right";
    let dir: Dir = 1;
    let best = 0;
    let score = 0;
    let dist = 0;
    let speed = 1.6;
    let py = G - 12;
    let vy = 0;
    let held = false;
    let buf = 0;
    let animT = 0;
    let obs: Obstacle[] = [];
    let gap = 90;
    let since = 0;
    let grace = 0;
    let scroll = 0;
    let ft = 0;
    let flipT = 700;
    let toast = 0;

    const clouds: Cloud[] = Array.from({ length: 4 }, (_, i) => ({
      x: i * 62 + Math.random() * 30,
      y: 14 + Math.random() * 40,
      w: 22 + Math.random() * 14,
    }));

    try {
      best = Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch {
      /* 저장소를 못 쓰면 이번 방문에만 기록 */
    }
    setBest(best);
    setPhase("menu");

    const spawn = () => {
      const d = TYPES[(Math.random() * TYPES.length) | 0];
      obs.push({ ...d, x: dir === 1 ? W + 4 : -d.w - 4 });
    };
    const hit = (
      a: { x: number; y: number; w: number; h: number },
      b: { x: number; y: number; w: number; h: number },
    ) =>
      a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

    const jump = () => {
      buf = 7;
      held = true;
    };

    const start = () => {
      st = "play";
      dist = 0;
      score = 0;
      speed = 1.6;
      py = G - 12;
      vy = 0;
      obs = [];
      since = 0;
      gap = 90;
      grace = 60;
      animT = 0;
      ft = 0;
      toast = 0;
      dir = mode === "left" ? -1 : 1;
      flipT = 600 + Math.random() * 300;
      (document.activeElement as HTMLElement | null)?.blur?.();
      setPhase("play");
    };

    const over = () => {
      st = "over";
      const fresh = score > best;
      if (fresh) {
        best = score;
        try {
          localStorage.setItem(BEST_KEY, String(best));
        } catch {
          /* 무시 */
        }
        setBest(best);
      }
      setResult({ score, fresh });
      setPhase("over");
    };

    const moveClouds = (v: number) => {
      for (const c of clouds) {
        c.x += v;
        if (v < 0 && c.x < -c.w) c.x = W + Math.random() * 40;
        else if (v > 0 && c.x > W) c.x = -c.w - Math.random() * 40;
      }
    };

    const step = () => {
      scroll -= dir * speed;
      dist += speed;
      score = Math.floor(dist / 10);
      speed = Math.min(4.2, 1.6 + score * 0.012);

      const onG = py >= G - 12;
      if (buf > 0) {
        buf--;
        if (onG) {
          vy = -5.2;
          buf = 0;
        }
      }
      if (!held && vy < -2.4) vy = -2.4; // 짧게 누르면 낮은 점프
      vy += 0.32;
      py += vy;
      if (py >= G - 12) {
        py = G - 12;
        vy = 0;
      }
      animT += 0.12 + speed * 0.03;
      moveClouds(-dir * speed * 0.25);

      if (mode === "mix" && ++ft >= flipT) {
        // 번갈아 모드: 방향 전환
        dir = (dir * -1) as Dir;
        obs = [];
        since = 0;
        grace = 90;
        toast = 80;
        ft = 0;
        flipT = 600 + Math.random() * 300;
      }
      if (toast > 0) toast--;
      if (grace > 0) grace--;
      else {
        since += speed;
        if (since >= gap) {
          spawn();
          since = 0;
          gap = speed * 36 + 34 + Math.random() * 70;
        }
      }

      for (const o of obs) o.x += -dir * speed;
      obs = obs.filter((o) => (dir === 1 ? o.x > -40 : o.x < W + 40));

      const me = { x: PX + 2, y: py + 1, w: 8, h: 11 };
      for (const o of obs) {
        if (hit(me, { x: o.x + 1, y: G - o.h + 1, w: o.w - 2, h: o.h - 1 })) {
          over();
          return;
        }
      }
    };

    const idle = () => {
      animT += 0.03;
      moveClouds(-dir * 0.12);
      scroll -= dir * 0.2;
    };

    const cactus = (x: number, h: number) => {
      ctx.fillRect(x + 3, G - h, 4, h);
      ctx.fillRect(x, G - h + 8, 2, 6);
      ctx.fillRect(x, G - h + 12, 4, 2);
      ctx.fillRect(x + 8, G - h + 4, 2, 6);
      ctx.fillRect(x + 6, G - h + 8, 4, 2);
      ctx.fillStyle = P.obst2;
      ctx.fillRect(x + 4, G - h + 2, 1, h - 4);
      ctx.fillStyle = P.obst;
    };

    const drawObs = (o: Obstacle) => {
      const x = o.x | 0;
      ctx.fillStyle = P.obst;
      if (o.t === "rock") {
        ctx.fillRect(x + 1, G - 4, o.w - 2, 4);
        ctx.fillRect(x + 3, G - 7, o.w - 6, 3);
        ctx.fillRect(x + 5, G - 8, o.w - 10, 1);
        ctx.fillStyle = P.obst2;
        ctx.fillRect(x + 4, G - 6, 2, 1);
      } else if (o.t === "cac") {
        cactus(x, o.h);
      } else {
        cactus(x, o.h);
        cactus(x + 14, o.h);
      }
    };

    const draw = () => {
      const g = ctx.createLinearGradient(0, 0, 0, G);
      g.addColorStop(0, P.sky1);
      g.addColorStop(1, P.sky2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = P.cloud;
      for (const c of clouds) {
        const x = c.x | 0;
        ctx.fillRect(x, c.y | 0, c.w | 0, 4);
        ctx.fillRect(x + 4, (c.y | 0) - 3, (c.w | 0) - 10, 3);
      }

      ctx.fillStyle = P.ground;
      ctx.fillRect(0, G, W, 2);
      ctx.fillStyle = P.obst2;
      for (let x = (((scroll % 24) + 24) % 24) - 24; x < W; x += 24) {
        ctx.fillRect(x | 0, G + 7, 10, 1);
        ctx.fillRect((x + 12) | 0, G + 13, 6, 1);
      }

      for (const o of obs) drawObs(o);

      const f = py < G - 12 ? 2 : Math.floor(animT) % 2;
      ctx.save();
      if (dir === -1) {
        ctx.translate(PX + 12, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(spr[f], 0, py | 0);
      } else {
        ctx.drawImage(spr[f], PX, py | 0);
      }
      ctx.restore();
    };

    // 값이 바뀔 때만 React state를 갱신 (매 프레임 리렌더 방지)
    let hudKey = "";
    const pushHud = () => {
      const key = `${score}|${dir}|${toast > 0}`;
      if (key === hudKey) return;
      hudKey = key;
      setHud({ score, dir, toast: toast > 0 });
    };

    const isTyping = (t: EventTarget | null) =>
      t instanceof HTMLElement &&
      (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

    const onKeyDown = (e: KeyboardEvent) => {
      if (!JUMP_KEYS.includes(e.code) || isTyping(e.target)) return;
      if (st === "play") {
        e.preventDefault();
        if (!e.repeat) jump();
      } else if (
        e.code === "Space" &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        start();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (JUMP_KEYS.includes(e.code)) held = false;
    };
    const onStageDown = (e: PointerEvent) => {
      if (st === "play" && !(e.target as HTMLElement).closest("[data-panel]"))
        jump();
    };
    const release = () => {
      held = false;
    };

    const mq = matchMedia("(prefers-color-scheme: dark)");
    const readPalette = () => {
      P = loadPalette(root);
      spr = buildSprites(P);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    stage.addEventListener("pointerdown", onStageDown);
    mq.addEventListener("change", readPalette);

    engineRef.current = {
      start,
      jumpOrStart: () => (st === "play" ? jump() : start()),
      setMode: (m) => {
        mode = m;
        dir = m === "left" ? -1 : 1;
      },
      readPalette,
    };

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let frame = 0;
    const loop = (t: number) => {
      // CSS가 늦게 적용된 경우를 대비해, 변수를 못 읽었다면 0.5초마다 다시 시도
      if (!P.resolved && ++frame % 30 === 0) readPalette();
      acc += Math.min(100, t - last);
      last = t;
      while (acc >= 16.67) {
        acc -= 16.67;
        if (st === "play") step();
        else idle();
      }
      draw();
      pushHud();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      stage.removeEventListener("pointerdown", onStageDown);
      mq.removeEventListener("change", readPalette);
      engineRef.current = null;
    };
  }, []);

  // theme prop이 바뀌면 캔버스 색도 다시 읽기
  useEffect(() => {
    engineRef.current?.readPalette();
  }, [theme]);

  const pickMode = (m: Mode) => {
    setModeState(m);
    engineRef.current?.setMode(m);
  };

  return (
    <div ref={rootRef} className="br-runner" data-theme={theme}>
      <style>{CSS}</style>
      <h1 className="br-title">보은 러너</h1>
      <p className="br-sub">
        달리는 방향을 고르고, 점프로 장애물을 넘어 최대한 멀리 가 보세요.
      </p>

      <div ref={stageRef} className="br-stage">
        <canvas
          ref={canvasRef}
          className="br-canvas"
          width={W}
          height={H}
          role="img"
          aria-label="도트 캐릭터가 달리며 장애물을 넘는 게임 화면"
        />

        <div className="br-hud" aria-hidden="true">
          <span>{hud.score}점</span>
          <span>{hud.dir === 1 ? "→" : "←"}</span>
          <span>최고 {best}</span>
        </div>

        {phase === "play" && hud.toast && (
          <div className="br-toast">방향이 바뀌었어요!</div>
        )}

        {phase !== "play" && (
          <div className="br-overlay">
            <div className="br-panel" data-panel>
              <h2 className="br-panelTitle">
                {phase === "menu" ? "보은 러너" : "게임 오버"}
              </h2>
              <p className="br-panelText" role="status">
                {phase === "menu"
                  ? "장애물을 점프로 넘으며 최대한 멀리 달려요."
                  : `${result.score}점${
                      result.fresh ? " · 새 기록!" : ` · 최고 ${best}점`
                    }`}
              </p>

              <div className="br-seg" role="group" aria-label="달리는 방향">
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
              <p className="br-note">
                번갈아 모드는 10~15초마다 달리는 방향이 바뀌어요.
              </p>

              <button
                type="button"
                className="br-btn"
                onClick={() => engineRef.current?.start()}
              >
                {phase === "menu" ? "시작하기" : "다시 하기"}
              </button>
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        className="br-jump"
        onPointerDown={() => engineRef.current?.jumpOrStart()}
      >
        점프
      </button>
      <p className="br-help">
        스페이스 · 위쪽 화살표 · 화면 터치로 점프해요. 오래 누를수록 더 높이
        뛰어요.
      </p>
    </div>
  );
}
