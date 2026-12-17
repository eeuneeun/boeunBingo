import { RetroAudio } from "./sfx";
import {
  CAT_MATRIX_IDLE,
  CAT_MATRIX_JUMP,
  CAT_SKINS,
  ITEM_MATRICES,
  drawPixelMatrix,
} from "./sprites";
import type {
  ClimbEngine,
  EngineEvents,
  ItemType,
  Phase,
  SaveData,
  SkinId,
  Stair,
} from "./types";

const SAVE_KEY = "ollaganda_nyang_save_v1";
const STEP_X = 62;
const STEP_Y = 44;
const STAIR_W = 54;
const STAIR_H = 18;
const FEVER_EVERY = 25;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
}
interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}
interface Cloud {
  x: number;
  y: number;
  speed: number;
  scale: number;
}
interface Star {
  x: number;
  y: number;
  size: number;
  phase: number;
}
interface Cat {
  gridX: number;
  gridY: number;
  renderX: number;
  renderY: number;
  dir: number;
  scaleX: number;
  scaleY: number;
  jumpAnim: number;
  spinAngle: number;
  hasShield: boolean;
  magnetTimer: number;
  rocketSteps: number;
}

const newCat = (): Cat => ({
  gridX: 0,
  gridY: 0,
  renderX: 0,
  renderY: 0,
  dir: 1,
  scaleX: 1,
  scaleY: 1,
  jumpAnim: 0,
  spinAngle: 0,
  hasShield: false,
  magnetTimer: 0,
  rocketSteps: 0,
});

function loadSave(): SaveData {
  const fresh: SaveData = {
    bestFloor: 0,
    coins: 0,
    unlockedSkins: ["cheese"],
    selectedSkin: "cheese",
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const p = JSON.parse(raw) as Partial<SaveData>;
    const known = (id: unknown): id is SkinId =>
      CAT_SKINS.some((s) => s.id === id);
    const unlocked = Array.isArray(p.unlockedSkins)
      ? p.unlockedSkins.filter(known)
      : [];
    if (!unlocked.includes("cheese")) unlocked.unshift("cheese");
    const selected =
      known(p.selectedSkin) && unlocked.includes(p.selectedSkin)
        ? p.selectedSkin
        : "cheese";
    return {
      bestFloor: Number(p.bestFloor) || 0,
      coins: Number(p.coins) || 0,
      unlockedSkins: unlocked,
      selectedSkin: selected,
    };
  } catch {
    return fresh;
  }
}

function lerpColor(hex1: string, hex2: string, t: number): string {
  const c1 = parseInt(hex1.slice(1), 16);
  const c2 = parseInt(hex2.slice(1), 16);
  const ch = (c: number, s: number) => (c >> s) & 255;
  const mix = (s: number) =>
    Math.round(ch(c1, s) + (ch(c2, s) - ch(c1, s)) * t);
  return `rgb(${mix(16)},${mix(8)},${mix(0)})`;
}

// 높이에 따라 하늘이 바뀐다: 아침 → 노을 → 밤 → 우주
const SKY = [
  { floor: 0, top: "#FFF7E6", bot: "#FFFDF7" },
  { floor: 40, top: "#FFD6BA", bot: "#FFF3E2" },
  { floor: 90, top: "#5C5470", bot: "#B9B4C7" },
  { floor: 160, top: "#1E1B38", bot: "#3B3363" },
];

export function createClimbEngine(
  canvas: HTMLCanvasElement,
  box: HTMLElement,
  ev: EngineEvents,
  opts: { fontFamily: string },
): ClimbEngine {
  const ctx = canvas.getContext("2d")!;
  const sfx = new RetroAudio();
  const save = loadSave();

  let phase: Phase = "title";
  let stairs: Stair[] = [];
  let particles: Particle[] = [];
  let floatTexts: FloatText[] = [];
  let clouds: Cloud[] = [];
  let stars: Star[] = [];

  let floor = 0;
  let runCoins = 0;
  let combo = 0;
  let maxCombo = 0;
  let nextFever = FEVER_EVERY;
  let feverTimer = 0;
  let stamina = 100;
  let shakeTimer = 0;
  let shakeIntensity = 0;
  let bestAtStart = save.bestFloor;
  let rocketTimer = 0;
  let cat = newCat();
  const cam = { x: 0, y: 0 };

  const snapshot = (): SaveData => ({
    ...save,
    unlockedSkins: [...save.unlockedSkins],
  });
  const persist = () => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      /* 저장소를 못 쓰면 이번 방문에만 기록돼요 */
    }
  };

  // ---------- 화면 점수판 전달 ----------
  let hudKey = "";
  let lastStamina = -1;
  let lastStaminaFlags = "";
  const pushHud = () => {
    const magnet = Math.ceil(cat.magnetTimer);
    const key = `${floor}|${save.coins}|${save.bestFloor}|${combo}|${feverTimer > 0}|${cat.hasShield}|${magnet}`;
    if (key !== hudKey) {
      hudKey = key;
      ev.onHud({
        floor,
        coins: save.coins,
        best: save.bestFloor,
        combo,
        fever: feverTimer > 0,
        shield: cat.hasShield,
        magnet,
      });
    }
    const pct = Math.max(0, Math.min(100, stamina));
    const flags = `${stamina < 30 && feverTimer <= 0}|${feverTimer > 0}`;
    if (Math.abs(pct - lastStamina) >= 0.1 || flags !== lastStaminaFlags) {
      lastStamina = pct;
      lastStaminaFlags = flags;
      ev.onStamina(pct, stamina < 30 && feverTimer <= 0, feverTimer > 0);
    }
  };

  // ---------- 계단과 배경 만들기 ----------
  const generateStair = (index: number): Stair => {
    if (index === 0) {
      return {
        index: 0,
        x: 0,
        y: 0,
        type: "normal",
        cracked: false,
        crackTimer: 0,
        broken: false,
        item: null,
      };
    }
    const prev = stairs[index - 1];
    const dir = index === 1 ? 1 : Math.random() < 0.5 ? 1 : -1;

    let type: Stair["type"] = "normal";
    const r = Math.random();
    if (index > 5) {
      if (r < 0.11) type = "spring";
      else if (r < 0.25 && prev.type !== "fragile") type = "fragile";
      else if (r < 0.38) type = "ice";
      else if (index > 25 && r < 0.48) type = "cloud";
    }

    let item: ItemType | null = null;
    const ir = Math.random();
    if (index > 2 && type !== "spring") {
      if (ir < 0.26) item = "fish";
      else if (ir < 0.295) item = "shield";
      else if (ir < 0.325) item = "magnet";
      else if (ir < 0.355) item = "milk";
      else if (index > 10 && ir < 0.375) item = "rocket";
    }
    return {
      index,
      x: prev.x + dir,
      y: index,
      type,
      cracked: false,
      crackTimer: 0,
      broken: false,
      item,
    };
  };

  const ensureStairs = (upTo: number) => {
    while (stairs.length <= upTo) stairs.push(generateStair(stairs.length));
  };

  const initBackground = () => {
    clouds = Array.from({ length: 12 }, () => ({
      x: Math.random() * 500,
      y: Math.random() * 900,
      speed: 6 + Math.random() * 12,
      scale: 0.7 + Math.random() * 0.8,
    }));
    stars = Array.from({ length: 45 }, () => ({
      x: Math.random() * 500,
      y: Math.random() * 900,
      size: Math.random() < 0.3 ? 3 : 2,
      phase: Math.random() * Math.PI * 2,
    }));
  };

  const resetGame = () => {
    stairs = [];
    particles = [];
    floatTexts = [];
    ensureStairs(59);
    floor = 0;
    runCoins = 0;
    combo = 0;
    maxCombo = 0;
    nextFever = FEVER_EVERY;
    feverTimer = 0;
    stamina = 100;
    shakeTimer = 0;
    rocketTimer = 0;
    cat = newCat();
    cam.x = 0;
    cam.y = 0;
    hudKey = "";
    lastStamina = -1;
    pushHud();
  };

  // ---------- 효과 ----------
  const spawnParticles = (
    x: number,
    y: number,
    colors: string[],
    count = 10,
    speed = 140,
  ) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 40,
        size: 3 + Math.floor(Math.random() * 4),
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.35 + Math.random() * 0.3,
      });
    }
  };
  const floatText = (x: number, y: number, text: string, color = "#FFD166") => {
    floatTexts.push({ x, y, text, color, life: 0.85 });
  };
  const shake = (duration = 0.15, intensity = 5) => {
    shakeTimer = duration;
    shakeIntensity = intensity;
  };

  // ---------- 규칙 ----------
  const collectItem = (stair: Stair, wx: number, wy: number) => {
    const type = stair.item;
    stair.item = null;
    if (type === "fish") {
      const gain = feverTimer > 0 ? 10 : 5;
      runCoins += gain;
      save.coins += gain;
      sfx.playCoin();
      spawnParticles(wx, wy - 12, ["#FFD166", "#FFFDF7", "#FF9F1C"], 10, 120);
      floatText(wx, wy - 32, `🐟 +${gain}`, "#FFD166");
    } else if (type === "shield") {
      cat.hasShield = true;
      sfx.playCoin();
      spawnParticles(wx, wy - 12, ["#4ECDC4", "#A8F9FF"], 14, 130);
      floatText(wx, wy - 34, "🛡️ 냥방울 보호막!", "#4ECDC4");
    } else if (type === "magnet") {
      cat.magnetTimer = 8;
      sfx.playCoin();
      spawnParticles(wx, wy - 12, ["#FF595E", "#FFFDF7"], 14, 130);
      floatText(wx, wy - 34, "🧲 털실 자석!", "#FF595E");
    } else if (type === "milk") {
      stamina = Math.min(100, stamina + 45);
      sfx.playMeow();
      spawnParticles(wx, wy - 12, ["#FFFFFF", "#8ECAE6"], 14, 130);
      floatText(wx, wy - 34, "🥛 따뜻한 우유! 체력회복", "#8ECAE6");
    } else if (type === "rocket") {
      cat.rocketSteps = 14;
      sfx.playRocket();
      shake(0.3, 6);
      floatText(wx, wy - 36, "🚀 캣닢 로켓 발사!!", "#FF7B6B");
    }
  };

  const triggerGameOver = () => {
    phase = "over";
    sfx.playGameOver();
    shake(0.3, 8);
    persist();
    ev.onSave(snapshot());
    ev.onOver({
      floor,
      best: save.bestFloor,
      coins: runCoins,
      maxCombo,
      fresh: floor > bestAtStart,
    });
    ev.onPhase("over");
    pushHud();
  };

  const executeStep = (stair: Stair, isAuto = false) => {
    floor = stair.index;
    cat.gridX = stair.x;
    cat.gridY = stair.y;
    // 통통 튀는 모양: 위로 길쭉했다가 원래대로
    cat.scaleX = 0.72;
    cat.scaleY = 1.32;
    cat.jumpAnim = 1;

    if (!isAuto) {
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      if (combo >= nextFever) {
        nextFever = (Math.floor(combo / FEVER_EVERY) + 1) * FEVER_EVERY;
        if (feverTimer <= 0) {
          feverTimer = 5.5;
          sfx.playFever();
          shake(0.25, 6);
          floatText(
            cat.gridX * STEP_X,
            -cat.gridY * STEP_Y - 50,
            "🔥 FEVER 냥! 🔥",
            "#FF7B6B",
          );
        } else {
          sfx.playJump(combo);
        }
      } else {
        sfx.playJump(combo);
      }
    }

    stamina = Math.min(100, stamina + (feverTimer > 0 ? 12 : 7.5));

    const wx = cat.gridX * STEP_X;
    const wy = -cat.gridY * STEP_Y;
    const dust =
      feverTimer > 0
        ? ["#FF7B6B", "#FFD166", "#4ECDC4", "#A06CD5"]
        : ["#FFFDF7", "#E6DEC8", "#FFD166"];
    spawnParticles(wx, wy + 8, dust, feverTimer > 0 ? 10 : 5, 90);

    if (stair.type === "fragile") {
      stair.cracked = true;
      sfx.playCrack();
      spawnParticles(wx, wy + 6, ["#C89D7C", "#8D6E63"], 6, 80);
    } else if (stair.type === "ice") {
      const bonus = feverTimer > 0 ? 4 : 2;
      runCoins += bonus;
      save.coins += bonus;
      spawnParticles(wx, wy + 6, ["#A8F9FF", "#FFFFFF"], 8, 100);
      floatText(wx, wy - 26, `❄️ +${bonus}`, "#4ECDC4");
    } else if (stair.type === "cloud") {
      combo += 2;
      if (combo > maxCombo) maxCombo = combo;
      stamina = Math.min(100, stamina + 8);
      spawnParticles(wx, wy + 6, ["#FFD166", "#FFFDF7"], 10, 110);
      floatText(wx, wy - 26, "☁️ 콤보 +2!", "#FFD166");
    } else if (stair.type === "spring" && !isAuto) {
      sfx.playSpring();
      cat.spinAngle = Math.PI * 2;
      shake(0.15, 4);
      spawnParticles(wx, wy + 6, ["#FF7B6B", "#FFD166"], 14, 150);
      floatText(wx, wy - 32, "🌀 점프 부스트!", "#FF7B6B");
      ensureStairs(floor + 40);
      // 스프링을 밟으면 4계단을 한 번에 올라간다
      for (let b = 0; b < 4; b++) {
        const next = stairs[floor + 1];
        if (!next) break;
        cat.dir = next.x - cat.gridX;
        executeStep(next, true);
      }
      return;
    }

    if (stair.item) collectItem(stair, wx, wy);
    if (floor > save.bestFloor) save.bestFloor = floor;
  };

  const step = (turn: boolean) => {
    if (phase !== "play") return;
    if (cat.rocketSteps > 0) return; // 로켓 비행 중에는 자동으로 올라가요
    if (turn) cat.dir *= -1;

    const nextFloor = floor + 1;
    ensureStairs(nextFloor + 35);
    const target = stairs[nextFloor];

    // 피버 중에는 맞는 방향으로 자동 보정
    if (feverTimer > 0 && target.x !== cat.gridX + cat.dir)
      cat.dir = target.x - cat.gridX;
    const finalX = cat.gridX + cat.dir;

    if (!target.broken && target.x === finalX) {
      executeStep(target);
    } else if (cat.hasShield) {
      // 헛디뎠지만 보호막이 한 번 구해 줘요
      cat.hasShield = false;
      cat.dir = target.x - cat.gridX;
      sfx.playShieldSave();
      shake(0.2, 6);
      spawnParticles(
        cat.renderX,
        cat.renderY,
        ["#4ECDC4", "#A8F9FF", "#FFFFFF"],
        18,
        180,
      );
      floatText(cat.renderX, cat.renderY - 35, "🛡️ 냥방울 보호!", "#4ECDC4");
      executeStep(target);
    } else {
      cat.gridX = finalX;
      cat.gridY = nextFloor;
      triggerGameOver();
    }
  };

  // ---------- 매 프레임 갱신 ----------
  const update = (dt: number) => {
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x > 540) c.x = -80;
    }
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    const ease = Math.min(1, dt * 16);
    cat.scaleX += (1 - cat.scaleX) * ease;
    cat.scaleY += (1 - cat.scaleY) * ease;
    if (cat.jumpAnim > 0) cat.jumpAnim = Math.max(0, cat.jumpAnim - dt * 5.5);
    if (cat.spinAngle > 0) cat.spinAngle = Math.max(0, cat.spinAngle - dt * 18);

    cat.renderX += (cat.gridX * STEP_X - cat.renderX) * Math.min(1, dt * 24);
    cat.renderY += (-cat.gridY * STEP_Y - cat.renderY) * Math.min(1, dt * 24);
    cam.x += (cat.renderX - cam.x) * Math.min(1, dt * 10);
    cam.y += (cat.renderY - cam.y) * Math.min(1, dt * 12);

    if (phase === "play") {
      if (feverTimer > 0) feverTimer = Math.max(0, feverTimer - dt);

      if (cat.magnetTimer > 0) {
        cat.magnetTimer = Math.max(0, cat.magnetTimer - dt);
        for (
          let i = Math.max(0, floor - 2);
          i < Math.min(stairs.length, floor + 9);
          i++
        ) {
          const st = stairs[i];
          if (st && st.item === "fish")
            collectItem(st, st.x * STEP_X, -st.y * STEP_Y);
        }
      }

      if (cat.rocketSteps > 0) {
        rocketTimer += dt;
        if (rocketTimer >= 0.045) {
          rocketTimer = 0;
          cat.rocketSteps--;
          ensureStairs(floor + 35);
          const next = stairs[floor + 1];
          if (next) {
            cat.dir = next.x - cat.gridX;
            executeStep(next, true);
            spawnParticles(
              cat.renderX,
              cat.renderY + 10,
              ["#FF7B6B", "#FFD166", "#4ECDC4"],
              8,
              120,
            );
          }
        }
      } else if (floor > 0) {
        // 높이 올라갈수록 체력이 빨리 닳아요
        const drain =
          (11 + Math.min(floor * 0.14, 18)) * (feverTimer > 0 ? 0.35 : 1);
        stamina -= drain * dt;
        if (stamina <= 0) {
          stamina = 0;
          triggerGameOver();
        }
      }

      for (let i = Math.max(0, floor - 4); i <= floor; i++) {
        const st = stairs[i];
        if (st && st.cracked && !st.broken) {
          st.crackTimer += dt;
          if (st.crackTimer > 0.55) {
            st.broken = true;
            spawnParticles(
              st.x * STEP_X,
              -st.y * STEP_Y + 6,
              ["#C89D7C", "#8D6E63", "#2D2424"],
              12,
              110,
            );
          }
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const t = floatTexts[i];
      t.y -= 42 * dt;
      t.life -= dt;
      if (t.life <= 0) floatTexts.splice(i, 1);
    }
    if (phase === "play") pushHud();
  };

  // ---------- 그리기 ----------
  const drawSky = (w: number, h: number) => {
    let s1 = SKY[0];
    let s2 = SKY[SKY.length - 1];
    let t = 0;
    if (floor >= SKY[SKY.length - 1].floor) {
      s1 = s2;
    } else {
      for (let i = 0; i < SKY.length - 1; i++) {
        if (floor >= SKY[i].floor && floor <= SKY[i + 1].floor) {
          s1 = SKY[i];
          s2 = SKY[i + 1];
          t = (floor - s1.floor) / (s2.floor - s1.floor);
          break;
        }
      }
    }
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, lerpColor(s1.top, s2.top, t));
    grad.addColorStop(1, lerpColor(s1.bot, s2.bot, t));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (floor > 65) {
      const alpha = Math.min(1, (floor - 65) / 40);
      const now = performance.now() * 0.004;
      for (const st of stars) {
        const twinkle = 0.4 + 0.6 * Math.sin(now + st.phase);
        ctx.fillStyle = `rgba(255, 246, 179, ${alpha * twinkle})`;
        ctx.fillRect(
          st.x % w,
          (((st.y - cam.y * 0.08) % h) + h) % h,
          st.size,
          st.size,
        );
      }
    }

    const cloudAlpha = Math.max(0.25, 1 - floor / 180);
    ctx.fillStyle = `rgba(255, 255, 255, ${cloudAlpha * 0.85})`;
    for (const c of clouds) {
      const span = h + 120;
      const cy = ((((c.y - cam.y * 0.15) % span) + span) % span) - 60;
      const s = Math.round(12 * c.scale);
      ctx.fillRect(c.x, cy, s * 4, s);
      ctx.fillRect(c.x + s * 0.8, cy - s * 0.7, s * 2.4, s * 0.7);
    }

    // 피버나 로켓일 때 속도선
    if (feverTimer > 0 || cat.rocketSteps > 0) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      const now = performance.now();
      for (let i = 0; i < 8; i++) {
        ctx.fillRect((i * 73) % w, (now * 1.4 + i * 130) % h, 3, 45);
      }
    }
  };

  const drawStair = (st: Stair) => {
    if (st.broken) return;
    const sx = Math.round(st.x * STEP_X - STAIR_W / 2);
    const sy = Math.round(-st.y * STEP_Y);
    const jx = st.cracked ? (Math.random() - 0.5) * 4 : 0;

    let top = "#F4A261";
    let body = "#E76F51";
    if (st.type === "fragile") {
      top = "#D4A373";
      body = "#A98467";
    } else if (st.type === "ice") {
      top = "#A8F9FF";
      body = "#4ECDC4";
    } else if (st.type === "spring") {
      top = "#FF7B6B";
      body = "#D94E3F";
    } else if (st.type === "cloud") {
      top = "#FFFDF7";
      body = "#FFD166";
    }

    ctx.fillStyle = "#2D2424";
    ctx.fillRect(sx - 3 + jx, sy - 3, STAIR_W + 6, STAIR_H + 6);
    ctx.fillStyle = body;
    ctx.fillRect(sx + jx, sy, STAIR_W, STAIR_H);
    ctx.fillStyle = top;
    ctx.fillRect(sx + jx, sy, STAIR_W, 7);

    if (st.type === "fragile") {
      ctx.fillStyle = "#2D2424";
      ctx.fillRect(sx + 16 + jx, sy + 2, 3, 8);
      ctx.fillRect(sx + 19 + jx, sy + 8, 3, 7);
      ctx.fillRect(sx + 36 + jx, sy + 3, 3, 9);
    } else if (st.type === "spring") {
      ctx.fillStyle = "#FFD166";
      ctx.fillRect(sx + 12, sy - 6, STAIR_W - 24, 4);
      ctx.fillStyle = "#2D2424";
      ctx.fillRect(sx + 16, sy - 3, 4, 3);
      ctx.fillRect(sx + STAIR_W - 20, sy - 3, 4, 3);
    } else if (st.type === "ice") {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(sx + 8, sy + 2, 10, 2);
      ctx.fillRect(sx + 32, sy + 3, 8, 2);
    }

    if (st.item) {
      const bob = Math.sin(performance.now() * 0.006 + st.index) * 4;
      const data = ITEM_MATRICES[st.item];
      drawPixelMatrix(
        ctx,
        data.grid,
        data.palette,
        st.x * STEP_X,
        sy - 20 + bob,
        3,
      );
    }
  };

  const drawCat = () => {
    const skin =
      CAT_SKINS.find((s) => s.id === save.selectedSkin) ?? CAT_SKINS[0];
    const arc = Math.sin(cat.jumpAnim * Math.PI) * 14;
    ctx.save();
    ctx.translate(Math.round(cat.renderX), Math.round(cat.renderY - 22 - arc));
    if (cat.spinAngle > 0) ctx.rotate(cat.spinAngle * cat.dir);
    ctx.scale(cat.scaleX, cat.scaleY);

    if (feverTimer > 0) {
      const hue = (performance.now() * 0.4) % 360;
      ctx.fillStyle = `hsla(${hue}, 90%, 65%, 0.35)`;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
    }

    drawPixelMatrix(
      ctx,
      cat.jumpAnim > 0.2 ? CAT_MATRIX_JUMP : CAT_MATRIX_IDLE,
      skin.colors,
      0,
      0,
      3,
      cat.dir === -1,
    );

    if (cat.hasShield) {
      ctx.strokeStyle = "#4ECDC4";
      ctx.lineWidth = 3;
      ctx.fillStyle = "rgba(78, 205, 196, 0.2)";
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  const render = () => {
    const w = canvas.width;
    const h = canvas.height;
    drawSky(w, h);

    ctx.save();
    let ox = 0;
    let oy = 0;
    if (shakeTimer > 0) {
      ox = (Math.random() - 0.5) * shakeIntensity * 2;
      oy = (Math.random() - 0.5) * shakeIntensity * 2;
    }
    // 고양이를 화면 가운데보다 약간 아래에 두고 따라간다
    ctx.translate(
      Math.round(w / 2 - cam.x + ox),
      Math.round(h * 0.66 - cam.y + oy),
    );

    const from = Math.max(0, floor - 10);
    const to = Math.min(stairs.length - 1, floor + 18);
    for (let i = from; i <= to; i++) drawStair(stairs[i]);
    drawCat();

    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    ctx.font = `bold 17px ${opts.fontFamily}, sans-serif`;
    ctx.textAlign = "center";
    for (const t of floatTexts) {
      ctx.fillStyle = "#2D2424";
      ctx.fillText(t.text, Math.round(t.x) + 2, Math.round(t.y) + 2);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
    }
    ctx.restore();
  };

  // ---------- 크기와 반복 ----------
  const resize = () => {
    const r = box.getBoundingClientRect();
    const w = Math.max(1, Math.floor(r.width));
    const h = Math.max(1, Math.floor(r.height));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      ctx.imageSmoothingEnabled = false; // 크기를 바꾸면 설정이 초기화돼요
    }
    render();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(box);

  let raf = 0;
  let last = 0;
  const loop = (t: number) => {
    if (!last) last = t;
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    update(dt);
    render();
    raf = requestAnimationFrame(loop);
  };

  // ---------- 시작 ----------
  initBackground();
  resetGame();
  resize();
  ev.onSave(snapshot());
  ev.onPhase("title");
  raf = requestAnimationFrame(loop);

  return {
    start() {
      sfx.init();
      sfx.playMeow();
      (document.activeElement as HTMLElement | null)?.blur?.();
      resetGame();
      bestAtStart = save.bestFloor;
      phase = "play";
      ev.onPhase("play");
    },
    toTitle() {
      resetGame();
      phase = "title";
      ev.onPhase("title");
    },
    step,
    chooseSkin(id: SkinId) {
      const skin = CAT_SKINS.find((s) => s.id === id);
      if (!skin) return;
      sfx.init();
      if (save.unlockedSkins.includes(id)) {
        save.selectedSkin = id;
        persist();
        sfx.playMeow();
      } else if (save.coins >= skin.price) {
        save.coins -= skin.price;
        save.unlockedSkins.push(id);
        save.selectedSkin = id;
        persist();
        sfx.playFever();
        ev.onToast(`🎉 ${skin.name} 친구를 데려왔어요!`);
      } else {
        sfx.playCrack();
        ev.onToast(`생선이 ${skin.price - save.coins}마리 더 필요해요 🐟`);
        return;
      }
      ev.onSave(snapshot());
      hudKey = "";
      pushHud();
    },
    setMuted(muted: boolean) {
      sfx.muted = muted;
      if (!muted) {
        sfx.init();
        sfx.playCoin();
      }
    },
    getPhase: () => phase,
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      sfx.dispose();
    },
  };
}
