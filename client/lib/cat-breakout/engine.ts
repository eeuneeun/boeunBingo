import {
  BALL_COLORS, BALL_ROWS, BRICK_COLORS, CAT_COLORS, CAT_HAPPY_EYES, CAT_ROWS,
  ITEM_INFO, LAYOUTS, POINTS, THEMES,
} from "./data";
import { RetroAudio } from "./sfx";
import type { Bests, BrickKind, Buff, BuffKind, BreakoutEngine, EngineEvents, ItemKind, Mode, Phase } from "./types";

const W = 240;
const H = 320;
const COLS = 8;
const ROWS = 9;
const BW = 26;
const BH = 10;
const GAP = 3;
const LEFT = 6;
const TOP = 22;
const PADDLE_Y = 296;
const PADDLE_H = 8;
const BALL_R = 3;
const SAVE_KEY = "boeun-nyang-breakout-v1";
const MAX_BALLS = 6;
const FONT = `"Noto Sans KR", system-ui, sans-serif`;

interface Brick { r: number; c: number; kind: BrickKind; hp: number; flash: number }
interface Ball { x: number; y: number; vx: number; vy: number; stuck: boolean; off: number; stuckT: number; trail: { x: number; y: number }[] }
interface Drop { x: number; y: number; kind: ItemKind; t: number }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; grav: number }
interface Ring { x: number; y: number; r: number; max: number; life: number; color: string }
interface FloatText { x: number; y: number; text: string; color: string; life: number }

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (s: number) => clamp(Math.round(((n >> s) & 255) + amt), 0, 255);
  return `rgb(${f(16)},${f(8)},${f(0)})`;
};

function loadBests(): Bests {
  try {
    const p = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as Partial<Bests> | null;
    return { easy: Number(p?.easy) || 0, hard: Number(p?.hard) || 0 };
  } catch {
    return { easy: 0, hard: 0 };
  }
}

function sprite(rows: string[], colors: Record<string, string>): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = rows[0].length;
  c.height = rows.length;
  const x = c.getContext("2d")!;
  rows.forEach((row, y) =>
    [...row].forEach((ch, i) => {
      if (ch === "." || !colors[ch]) return;
      x.fillStyle = colors[ch];
      x.fillRect(i, y, 1, 1);
    }),
  );
  return c;
}

export function createBreakoutEngine(canvas: HTMLCanvasElement, ev: EngineEvents): BreakoutEngine {
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  const sfx = new RetroAudio();
  sfx.silent = true;

  const catNormal = sprite(CAT_ROWS, CAT_COLORS);
  const happyRows = [...CAT_ROWS];
  happyRows[6] = CAT_HAPPY_EYES[0];
  happyRows[7] = CAT_HAPPY_EYES[1];
  const catHappy = sprite(happyRows, CAT_COLORS);
  const ballSprite = sprite(BALL_ROWS, BALL_COLORS.normal);
  const fireSprite = sprite(BALL_ROWS, BALL_COLORS.fire);

  const bests = loadBests();
  let phase: Phase = "title";
  let mode: Mode = "easy";

  let grid: (Brick | null)[] = [];
  let remaining = 0;
  let balls: Ball[] = [];
  let drops: Drop[] = [];
  let particles: Particle[] = [];
  let rings: Ring[] = [];
  let texts: FloatText[] = [];
  let banner: { text: string; t: number } | null = null;

  let score = 0;
  let level = 1;
  let lives = 3;
  let maxLives = 3;
  let combo = 0;
  let mult = 1;
  let broken = 0;
  let bestAtStart = 0;
  let theme = 0;
  let clearT = 0;
  let frame = 0;
  let shakeT = 0;
  let squash = 0;
  let happyT = 0;
  let padX = W / 2;
  let padW = 44;
  let keyL = false;
  let keyR = false;
  let moved = false;
  const buffs: Record<BuffKind, number> = { wide: 0, narrow: 0, slow: 0, sticky: 0, fire: 0 };

  // ---------- 화면 점수판 ----------
  let hudKey = "";
  const BUFF_ORDER: BuffKind[] = ["wide", "narrow", "slow", "sticky", "fire"];
  const pushHud = () => {
    const list: Buff[] = BUFF_ORDER.filter((k) => buffs[k] > 0).map((k) => ({ kind: k, sec: Math.ceil(buffs[k]) }));
    const best = Math.max(bests[mode], score);
    const key = `${score}|${best}|${level}|${lives}|${maxLives}|${mult}|${list.map((b) => b.kind + b.sec).join(",")}`;
    if (key === hudKey) return;
    hudKey = key;
    ev.onHud({ score, best, level, lives, maxLives, mult, buffs: list });
  };

  // ---------- 효과 ----------
  const burst = (x: number, y: number, colors: string[], n = 8, speed = 70, grav = 140) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
        life: 0.4 + Math.random() * 0.4, max: 0.8, color: colors[Math.floor(Math.random() * colors.length)],
        size: 1 + Math.floor(Math.random() * 2), grav,
      });
    }
  };
  const ring = (x: number, y: number, max: number, color: string) => rings.push({ x, y, r: 2, max, life: 1, color });
  const floatText = (x: number, y: number, text: string, color = "#1A1240") => texts.push({ x, y, text, color, life: 0.9 });
  const shake = (frames: number) => { shakeT = Math.max(shakeT, frames); };
  const addScore = (n: number) => { if (phase === "play") score += n; };

  // ---------- 판 만들기 ----------
  const loadLevel = (lv: number) => {
    grid = Array<Brick | null>(COLS * ROWS).fill(null);
    const layout = LAYOUTS[(lv - 1) % LAYOUTS.length];
    const harder = Math.min(0.5, Math.floor((lv - 1) / LAYOUTS.length) * 0.15);
    remaining = 0;
    layout.forEach((row, r) =>
      [...row].forEach((ch, c) => {
        if (ch === ".") return;
        let kind = ch as BrickKind;
        if (kind === "n" && Math.random() < harder) kind = "h";
        grid[r * COLS + c] = { r, c, kind, hp: kind === "h" ? 2 : 1, flash: 0 };
        if (kind !== "s") remaining++;
      }),
    );
    theme = (lv - 1) % THEMES.length;
  };

  const speedNow = () => {
    const base = mode === "easy" ? 2.3 : 2.8;
    let s = Math.min(5, base + (level - 1) * 0.15);
    if (buffs.slow > 0) s *= 0.65;
    return s;
  };

  const serve = () => {
    balls = [{ x: padX, y: PADDLE_Y - BALL_R - 1, vx: 0, vy: 0, stuck: true, off: 0, stuckT: 0, trail: [] }];
    combo = 0;
    mult = 1;
  };

  const release = (b: Ball) => {
    b.stuck = false;
    const a = (b.off / (padW / 2)) * 0.6 + (Math.random() - 0.5) * 0.3;
    const s = speedNow();
    b.vx = Math.sin(a) * s;
    b.vy = -Math.cos(a) * s;
  };
  const launch = () => {
    if (phase !== "play" || clearT > 0) return;
    let any = false;
    for (const b of balls) if (b.stuck) { release(b); any = true; }
    if (any) sfx.launch();
  };

  const resetBuffs = () => { for (const k of BUFF_ORDER) buffs[k] = 0; };

  // ---------- 아이템 ----------
  const dropItem = (x: number, y: number) => {
    const entries = (Object.keys(ITEM_INFO) as ItemKind[]).map((k) => [k, ITEM_INFO[k].weight[mode]] as const);
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    for (const [k, w] of entries) {
      r -= w;
      if (r <= 0) { drops.push({ x, y, kind: k, t: 0 }); return; }
    }
  };

  const applyItem = (k: ItemKind) => {
    const info = ITEM_INFO[k];
    sfx.item(info.bad);
    if (k === "wide") { buffs.wide = 12; buffs.narrow = 0; }
    else if (k === "cucumber") { buffs.narrow = 8; buffs.wide = 0; shake(10); }
    else if (k === "slow") buffs.slow = 9;
    else if (k === "sticky") buffs.sticky = 14;
    else if (k === "fire") buffs.fire = 7;
    else if (k === "heart") {
      if (lives < 5) { lives++; maxLives = Math.max(maxLives, lives); }
      else addScore(100);
    } else if (k === "fish") addScore(50 * mult);
    else if (k === "multi") {
      const moving = balls.filter((b) => !b.stuck);
      if (moving.length === 0) { launch(); return; }
      for (const b of moving) {
        for (const turn of [0.45, -0.45]) {
          if (balls.length >= MAX_BALLS) break;
          const c = Math.cos(turn);
          const s = Math.sin(turn);
          balls.push({ ...b, vx: b.vx * c - b.vy * s, vy: b.vx * s + b.vy * c, trail: [] });
        }
      }
    }
    if (!info.bad) happyT = 50;
    floatText(padX, PADDLE_Y - 24, info.name, info.bad ? "#2E8B4A" : "#6D3DF5");
    burst(padX, PADDLE_Y - 6, [info.color, "#FFFFFF"], 10, 80);
  };

  // ---------- 벽돌 ----------
  const destroyBrick = (br: Brick, viaBomb = false) => {
    const i = br.r * COLS + br.c;
    if (!grid[i]) return;
    grid[i] = null;
    remaining--;
    if (phase === "play") broken++;
    const bx = LEFT + br.c * (BW + GAP);
    const by = TOP + br.r * (BH + GAP);
    const cx = bx + BW / 2;
    const cy = by + BH / 2;
    const pts = POINTS[br.kind] * (viaBomb ? 1 : mult);
    addScore(pts);
    if (phase === "play") floatText(cx, cy - 4, `+${pts}`);
    burst(cx, cy, [BRICK_COLORS[br.r % BRICK_COLORS.length], "#FFFFFF"], 8, 80);
    if (br.kind === "g" && phase === "play") dropItem(cx, cy);
    if (br.kind === "b") {
      sfx.boom();
      shake(14);
      ring(cx, cy, 34, "#FF7B6B");
      burst(cx, cy, ["#FF7B6B", "#FFD23F", "#FFFFFF"], 16, 130, 80);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const r = br.r + dr;
          const c = br.c + dc;
          if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
          const other = grid[r * COLS + c];
          if (other && other.kind !== "s") destroyBrick(other, true);
        }
      }
    }
  };

  const hitBrick = (br: Brick, fire: boolean) => {
    br.flash = 6;
    if (br.kind === "s") {
      if (!fire) sfx.steel();
      return;
    }
    combo++;
    mult = 1 + Math.min(4, Math.floor(combo / 4));
    br.hp -= fire ? 99 : 1;
    sfx.brick(combo);
    if (br.hp > 0) { addScore(5); return; }
    destroyBrick(br);
    if (combo > 0 && combo % 4 === 0 && mult > 1 && phase === "play") floatText(padX, PADDLE_Y - 40, `콤보 x${mult}!`, "#D61F85");
    if (phase === "play" && Math.random() < 0.15) happyT = 30;
  };

  /** 공이 벽돌과 겹쳤는지 보고 튕긴다 (x, y 축을 따로 처리) */
  const collide = (b: Ball, axis: "x" | "y") => {
    const c0 = Math.max(0, Math.floor((b.x - BALL_R - LEFT) / (BW + GAP)));
    const c1 = Math.min(COLS - 1, Math.floor((b.x + BALL_R - LEFT) / (BW + GAP)));
    const r0 = Math.max(0, Math.floor((b.y - BALL_R - TOP) / (BH + GAP)));
    const r1 = Math.min(ROWS - 1, Math.floor((b.y + BALL_R - TOP) / (BH + GAP)));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const br = grid[r * COLS + c];
        if (!br) continue;
        const bx = LEFT + c * (BW + GAP);
        const by = TOP + r * (BH + GAP);
        if (!(b.x + BALL_R > bx && b.x - BALL_R < bx + BW && b.y + BALL_R > by && b.y - BALL_R < by + BH)) continue;
        const pierce = buffs.fire > 0 && br.kind !== "s";
        if (!pierce) {
          if (axis === "x") {
            b.vx = -b.vx;
            b.x = b.vx > 0 ? bx + BW + BALL_R : bx - BALL_R;
          } else {
            b.vy = -b.vy;
            b.y = b.vy > 0 ? by + BH + BALL_R : by - BALL_R;
          }
        }
        hitBrick(br, buffs.fire > 0);
        return;
      }
    }
  };

  const paddleHit = (b: Ball) => {
    b.y = PADDLE_Y - BALL_R;
    combo = 0;
    mult = 1;
    squash = 1;
    sfx.paddle();
    burst(b.x, PADDLE_Y, ["#FFFFFF", "#FFC2D9"], 4, 50);
    if (buffs.sticky > 0) {
      b.stuck = true;
      b.off = clamp(b.x - padX, -padW / 2 + 3, padW / 2 - 3);
      b.vx = 0;
      b.vy = 0;
      b.stuckT = 0;
      return;
    }
    const rel = clamp((b.x - padX) / (padW / 2), -1, 1);
    const a = rel * 1.05;
    const s = speedNow();
    b.vx = Math.sin(a) * s;
    b.vy = -Math.cos(a) * s;
  };

  /** 한 프레임 동안 공을 움직인다. 아래로 떨어지면 false */
  const stepBall = (b: Ball): boolean => {
    if (b.stuck) {
      b.x = padX + b.off;
      b.y = PADDLE_Y - BALL_R - 1;
      b.trail.length = 0;
      if (buffs.sticky > 0 && phase !== "title" && ++b.stuckT > 150) release(b);
      return true;
    }
    const target = speedNow();
    const sp = Math.hypot(b.vx, b.vy) || 1;
    if (Math.abs(sp - target) > 0.02) { b.vx *= target / sp; b.vy *= target / sp; }

    const n = Math.max(1, Math.ceil(target / 2));
    for (let i = 0; i < n; i++) {
      b.x += b.vx / n;
      if (b.x < BALL_R) { b.x = BALL_R; b.vx = Math.abs(b.vx); sfx.wall(); }
      else if (b.x > W - BALL_R) { b.x = W - BALL_R; b.vx = -Math.abs(b.vx); sfx.wall(); }
      collide(b, "x");

      b.y += b.vy / n;
      if (b.y < BALL_R) { b.y = BALL_R; b.vy = Math.abs(b.vy); sfx.wall(); }
      collide(b, "y");

      if (b.vy > 0 && b.y + BALL_R >= PADDLE_Y && b.y + BALL_R <= PADDLE_Y + PADDLE_H + 3 && Math.abs(b.x - padX) <= padW / 2 + BALL_R) {
        paddleHit(b);
        if (b.stuck) return true;
      }
      if (b.y - BALL_R > H) return false;
    }
    // 거의 수평으로만 날아다니지 않게
    const minVy = target * 0.22;
    if (Math.abs(b.vy) < minVy) {
      b.vy = (b.vy < 0 ? -1 : 1) * minVy;
      const s2 = Math.hypot(b.vx, b.vy) || 1;
      b.vx *= target / s2;
      b.vy *= target / s2;
    }
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 7) b.trail.shift();
    return true;
  };

  // ---------- 흐름 ----------
  const setPhase = (p: Phase) => {
    phase = p;
    sfx.silent = p !== "play";
    ev.onPhase(p);
  };

  const gameOver = () => {
    sfx.silent = false;
    sfx.over();
    const fresh = score > bestAtStart;
    if (score > bests[mode]) {
      bests[mode] = score;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(bests)); } catch { /* 저장소를 못 쓰면 이번 방문에만 기록돼요 */ }
      ev.onBests({ ...bests });
    }
    ev.onOver({ mode, score, best: bests[mode], level, bricks: broken, fresh });
    setPhase("over");
    pushHud();
  };

  const loseLife = () => {
    if (phase !== "play") {
      serve();
      for (const b of balls) release(b);
      return;
    }
    lives--;
    sfx.lose();
    shake(16);
    burst(padX, PADDLE_Y, ["#FF7B6B", "#FFC2D9"], 14, 100);
    resetBuffs();
    drops = [];
    if (lives <= 0) gameOver();
    else serve();
  };

  const startClear = () => {
    clearT = 110;
    sfx.clear();
    addScore(lives * 50);
    banner = { text: `LEVEL ${level} CLEAR!`, t: 110 };
    for (let i = 0; i < 40; i++) {
      particles.push({
        x: Math.random() * W, y: -10 - Math.random() * 60, vx: (Math.random() - 0.5) * 40, vy: 30 + Math.random() * 60,
        life: 1.6, max: 1.6, color: BRICK_COLORS[i % BRICK_COLORS.length], size: 2, grav: 30,
      });
    }
    balls = [];
    drops = [];
    happyT = 90;
  };

  const nextLevel = () => {
    level++;
    loadLevel(level);
    resetBuffs();
    serve();
    banner = { text: `LEVEL ${level}`, t: 70 };
  };

  // ---------- 매 프레임 갱신 (1/60초 단위) ----------
  const update = () => {
    frame++;
    const demo = phase === "title";

    if (demo) {
      // 시작 화면: 컴퓨터가 알아서 공을 받아 줘요
      const tgt = balls.find((b) => !b.stuck) ?? balls[0];
      if (tgt) padX += (tgt.x - padX) * 0.1;
      if (balls.length === 0) { serve(); for (const b of balls) release(b); }
      for (const b of balls) if (b.stuck) release(b);
    } else if (phase === "play") {
      if (keyL) { padX -= 4; moved = true; }
      if (keyR) { padX += 4; moved = true; }
    }
    const targetW = buffs.wide > 0 ? 68 : buffs.narrow > 0 ? 30 : 44;
    padW += (targetW - padW) * 0.2;
    padX = clamp(padX, padW / 2, W - padW / 2);

    if (phase === "play" || demo) {
      const dt = 1 / 60;
      for (const k of BUFF_ORDER) if (buffs[k] > 0) buffs[k] = Math.max(0, buffs[k] - dt);

      if (clearT > 0) {
        clearT--;
        if (clearT === 0) nextLevel();
      } else {
        balls = balls.filter((b) => stepBall(b));
        if (balls.length === 0) loseLife();
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.y += 1.15;
          d.t++;
          if (d.y > H + 10) { drops.splice(i, 1); continue; }
          if (d.y + 6 >= PADDLE_Y && d.y - 6 <= PADDLE_Y + PADDLE_H && Math.abs(d.x - padX) <= padW / 2 + 6) {
            drops.splice(i, 1);
            applyItem(d.kind);
          }
        }
        if (remaining <= 0 && balls.length > 0) {
          if (demo) { loadLevel(1 + Math.floor(Math.random() * LAYOUTS.length)); serve(); for (const b of balls) release(b); }
          else startClear();
        }
      }
    }

    for (const g of grid) if (g && g.flash > 0) g.flash--;
    if (shakeT > 0) shakeT--;
    squash = Math.max(0, squash - 0.08);
    if (happyT > 0) happyT--;
    if (banner && --banner.t <= 0) banner = null;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx / 60;
      p.y += p.vy / 60;
      p.vy += p.grav / 60;
      p.life -= 1 / 60;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.r += (r.max - r.r) * 0.2 + 0.5;
      r.life -= 0.05;
      if (r.life <= 0) rings.splice(i, 1);
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      t.y -= 0.5;
      t.life -= 1 / 60;
      if (t.life <= 0) texts.splice(i, 1);
    }
    if (phase === "play") pushHud();
  };

  // ---------- 그리기 ----------
  const outlineText = (text: string, x: number, y: number, fill: string, size = 12) => {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineJoin = "round";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  };

  const drawBrick = (br: Brick) => {
    const x = LEFT + br.c * (BW + GAP);
    const y = TOP + br.r * (BH + GAP);
    let base = BRICK_COLORS[br.r % BRICK_COLORS.length];
    if (br.kind === "h") base = "#9AA5D6";
    else if (br.kind === "s") base = "#6A6592";
    else if (br.kind === "b") base = "#3B3556";
    else if (br.kind === "g") base = "#FFD166";
    ctx.fillStyle = "#2D2A4A";
    ctx.fillRect(x, y, BW, BH);
    ctx.fillStyle = base;
    ctx.fillRect(x + 1, y + 1, BW - 2, BH - 2);
    ctx.fillStyle = shade(base, 40);
    ctx.fillRect(x + 1, y + 1, BW - 2, 2);
    ctx.fillStyle = shade(base, -35);
    ctx.fillRect(x + 1, y + BH - 3, BW - 2, 2);

    if (br.kind === "h" && br.hp === 1) {
      ctx.fillStyle = "#2D2A4A";
      ctx.fillRect(x + 8, y + 2, 2, 3);
      ctx.fillRect(x + 10, y + 5, 2, 3);
      ctx.fillRect(x + 16, y + 2, 2, 4);
    } else if (br.kind === "s") {
      ctx.fillStyle = "#B8B3D8";
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 4 + i * 6, y + 4, 2, 2);
    } else if (br.kind === "b") {
      ctx.fillStyle = "#FF7B6B";
      ctx.fillRect(x + BW / 2 - 2, y + 3, 4, 4);
      ctx.fillStyle = frame % 20 < 10 ? "#FFD23F" : "#FFFFFF";
      ctx.fillRect(x + BW / 2 + 1, y + 1, 2, 2);
    } else if (br.kind === "g") {
      ctx.fillStyle = "#FF5C9E";
      ctx.fillRect(x + BW / 2 - 1, y + 1, 3, BH - 2);
      ctx.fillRect(x + 2, y + BH / 2 - 1, BW - 4, 2);
    }
    if (br.flash > 0) {
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillRect(x, y, BW, BH);
    }
  };

  const drawDrop = (d: Drop) => {
    const info = ITEM_INFO[d.kind];
    const x = Math.round(d.x - 7);
    const y = Math.round(d.y - 6 + Math.sin(d.t * 0.15) * 1.5);
    ctx.fillStyle = "#2D2A4A";
    ctx.fillRect(x - 1, y - 1, 16, 14);
    ctx.fillStyle = info.color;
    ctx.fillRect(x, y, 14, 12);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillRect(x, y, 14, 3);
    ctx.fillStyle = "#2D2A4A";
    ctx.font = `bold 9px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(info.glyph, x + 7, y + 10);
  };

  const drawPaddle = () => {
    const x = Math.round(padX - padW / 2);
    const y = PADDLE_Y;
    const w = Math.round(padW);
    // 쿠션 뒤에서 고양이가 얼굴을 내밀고 있어요
    ctx.save();
    ctx.translate(Math.round(padX), PADDLE_Y + 4);
    ctx.scale(1 + squash * 0.08, 1 - squash * 0.16);
    ctx.drawImage(happyT > 0 ? catHappy : catNormal, -8, -15);
    ctx.restore();
    ctx.fillStyle = "#2D2A4A";
    ctx.fillRect(x - 1, y - 1, w + 2, PADDLE_H + 2);
    ctx.fillStyle = "#FF8FB8";
    ctx.fillRect(x, y, w, PADDLE_H);
    ctx.fillStyle = "#FFC2D9";
    ctx.fillRect(x + 1, y + 1, w - 2, 2);
    ctx.fillStyle = "#E4679A";
    ctx.fillRect(x + 1, y + PADDLE_H - 2, w - 2, 1);
    ctx.fillStyle = "#FFC2D9";
    for (let i = x + 5; i < x + w - 6; i += 6) ctx.fillRect(i, y + 4, 3, 1);
    ctx.fillStyle = "#FFD166";
    ctx.fillRect(x - 3, y + 2, 3, 4);
    ctx.fillRect(x + w, y + 2, 3, 4);
  };

  const draw = () => {
    const th = THEMES[theme];
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.top);
    g.addColorStop(1, th.bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(109,61,245,0.10)";
    for (let y = 8; y < H; y += 16) for (let x = 8; x < W; x += 16) ctx.fillRect(x, y, 1, 1);

    ctx.save();
    if (shakeT > 0) ctx.translate(Math.round((Math.random() - 0.5) * 5), Math.round((Math.random() - 0.5) * 5));

    for (const br of grid) if (br) drawBrick(br);
    for (const d of drops) drawDrop(d);
    drawPaddle();

    const fire = buffs.fire > 0;
    for (const b of balls) {
      b.trail.forEach((t, i) => {
        ctx.fillStyle = fire ? `rgba(255,123,46,${(i / 10).toFixed(2)})` : `rgba(255,92,158,${(i / 14).toFixed(2)})`;
        ctx.fillRect(Math.round(t.x) - 1, Math.round(t.y) - 1, 2, 2);
      });
      ctx.drawImage(fire ? fireSprite : ballSprite, Math.round(b.x) - 4, Math.round(b.y) - 4);
      if (fire && frame % 3 === 0) burst(b.x, b.y, ["#FF7B2E", "#FFD23F"], 1, 20, -20);
    }

    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (const r of rings) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = clamp(r.life, 0, 1);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const t of texts) {
      ctx.globalAlpha = clamp(t.life / 0.5, 0, 1);
      outlineText(t.text, Math.round(t.x), Math.round(t.y), t.color, 10);
    }
    ctx.globalAlpha = 1;

    if (banner) outlineText(banner.text, W / 2, 190, "#6D3DF5", 18);
    if (phase === "play" && clearT === 0 && balls.some((b) => b.stuck) && frame % 60 < 40) {
      outlineText(moved ? "탭하거나 스페이스로 발사!" : "쿠션을 움직여 보세요, 그리고 발사!", W / 2, 262, "#2D2A4A", 10);
    }
    ctx.restore();
  };

  // ---------- 반복과 입력 ----------
  let raf = 0;
  let last = 0;
  let acc = 0;
  const loop = (t: number) => {
    if (!last) last = t;
    acc += Math.min(100, t - last);
    last = t;
    while (acc >= 16.67) { acc -= 16.67; update(); }
    draw();
    raf = requestAnimationFrame(loop);
  };

  loadLevel(1);
  serve();
  ev.onBests({ ...bests });
  ev.onPhase("title");
  pushHud();
  raf = requestAnimationFrame(loop);

  return {
    start(m) {
      sfx.init();
      mode = m;
      bestAtStart = bests[mode];
      score = 0; level = 1; combo = 0; mult = 1; broken = 0; clearT = 0;
      maxLives = m === "easy" ? 5 : 3;
      lives = maxLives;
      resetBuffs();
      drops = []; particles = []; rings = []; texts = [];
      padX = W / 2;
      moved = false;
      loadLevel(1);
      serve();
      banner = { text: "LEVEL 1", t: 70 };
      hudKey = "";
      setPhase("play");
      sfx.meow();
      pushHud();
      (document.activeElement as HTMLElement | null)?.blur?.();
    },
    toTitle() {
      level = 1; score = 0; combo = 0; mult = 1; clearT = 0;
      resetBuffs();
      drops = []; particles = []; rings = []; texts = []; banner = null;
      loadLevel(1);
      serve();
      hudKey = "";
      setPhase("title");
    },
    pause() {
      if (phase === "play") setPhase("pause");
    },
    resume() {
      if (phase === "pause") {
        last = 0;
        setPhase("play");
      }
    },
    launch,
    movePaddle(ratio) {
      if (phase === "title") return;
      padX = clamp(ratio * W, padW / 2, W - padW / 2);
      moved = true;
    },
    setKeys(l, r) {
      keyL = l;
      keyR = r;
    },
    setMuted(m) {
      sfx.muted = m;
      if (!m) { sfx.init(); sfx.meow(); }
    },
    getPhase: () => phase,
    destroy() {
      cancelAnimationFrame(raf);
      sfx.dispose();
    },
  };
}

