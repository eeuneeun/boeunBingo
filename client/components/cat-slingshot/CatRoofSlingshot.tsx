"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "aim" | "fly" | "over";

interface Vec {
  x: number;
  y: number;
}

interface CucumberPad {
  x: number;
  y: number;
  r: number;
  hit: boolean;
}

interface RoundSpec {
  targetX: number;
  targetMinX: number;
  targetMaxX: number;
  targetY: number;
  targetDir: 1 | -1;
  wind: number;
  cucumber: CucumberPad | null;
}

const W = 360;
const H = 264;
const START_POS: Vec = { x: 48, y: 198 };
const GRAVITY = 250;
const MAX_SHOTS = 6;
const STORAGE_KEY = "cat_roof_slingshot_best_v2";
const GUIDE_HIDE_KEY = "cat_roof_slingshot_hide_guide_v2";

function createRoundSpec(stage: number): RoundSpec {
  if (stage === 0) {
    return {
      targetX: 288,
      targetMinX: 256,
      targetMaxX: 318,
      targetY: 198,
      targetDir: 1,
      wind: 0,
      cucumber: null,
    };
  }
  const baseX = 248 + ((stage * 29) % 52);
  const spread = Math.min(36, 16 + stage * 4);
  const wind = Math.round((((stage * 19) % 61) - 30) * 1.15);
  const cucumber: CucumberPad = {
    x: 156 + ((stage * 23) % 54),
    y: 118 + ((stage * 17) % 58),
    r: 14,
    hit: false,
  };
  return {
    targetX: baseX,
    targetMinX: Math.max(210, baseX - spread),
    targetMaxX: Math.min(326, baseX + spread),
    targetY: 156 + ((stage * 19) % 48),
    targetDir: stage % 2 === 0 ? 1 : -1,
    wind,
    cucumber,
  };
}

function CatLauncherSprite({
  x,
  y,
  angleDeg,
}: {
  x: number;
  y: number;
  angleDeg: number;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* 발판 지붕 */}
      <rect
        x="-44"
        y="14"
        width="84"
        height="52"
        rx="8"
        fill="#312E81"
        stroke="#A5B4FC"
        strokeWidth="1.5"
      />
      <path d="M-46 14 L42 14 L34 6 L-38 6 Z" fill="#F43F5E" />
      {/* 새총 Y자 지지대 */}
      <path
        d="M-4 14 L-4 2 L-13 -8 M-4 2 L5 -8"
        stroke="#FDE68A"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 조준 냥이 캐릭터 */}
      <g transform={`rotate(${-Math.min(28, (angleDeg - 45) * 0.45)} -22 4)`}>
        <ellipse
          cx="-22"
          cy="6"
          rx="11"
          ry="10"
          fill="#FFF7ED"
          stroke="#7C2D12"
          strokeWidth="1.6"
        />
        <path
          d="M-30 -1 L-32 -11 L-24 -5 Z"
          fill="#FB923C"
          stroke="#7C2D12"
          strokeWidth="1.3"
        />
        <path
          d="M-15 -1 L-13 -11 L-21 -5 Z"
          fill="#FB923C"
          stroke="#7C2D12"
          strokeWidth="1.3"
        />
        <circle cx="-25" cy="5" r="1.7" fill="#1E1B4B" />
        <circle cx="-18" cy="5" r="1.7" fill="#1E1B4B" />
        <path
          d="M-23 9 Q-21.5 11 -20 9"
          stroke="#E11D48"
          strokeWidth="1.3"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="-28" cy="7.5" r="2" fill="#FDA4AF" opacity="0.7" />
        <circle cx="-15" cy="7.5" r="2" fill="#FDA4AF" opacity="0.7" />
      </g>
    </g>
  );
}

function ShelterCatBasket({
  x,
  y,
  open,
}: {
  x: number;
  y: number;
  open: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* 대기 중인 환영 냥이 */}
      <ellipse
        cx="0"
        cy="-14"
        rx="12"
        ry="10"
        fill="#FEF3C7"
        stroke="#92400E"
        strokeWidth="1.5"
      />
      <path
        d="M-9 -20 L-11 -30 L-3 -24 Z"
        fill="#FBBF24"
        stroke="#92400E"
        strokeWidth="1.2"
      />
      <path
        d="M9 -20 L11 -30 L3 -24 Z"
        fill="#FBBF24"
        stroke="#92400E"
        strokeWidth="1.2"
      />
      <circle cx="-4" cy="-15" r="1.5" fill="#1E293B" />
      <circle cx="4" cy="-15" r="1.5" fill="#1E293B" />
      {/* 쉼터 바구니 */}
      <path
        d="M-22 -2 L22 -2 L17 18 L-17 18 Z"
        fill={open ? "#F59E0B" : "#B45309"}
        stroke="#FEF08A"
        strokeWidth="1.8"
      />
      <line
        x1="-19"
        y1="6"
        x2="19"
        y2="6"
        stroke="#FEF3C7"
        strokeWidth="1.4"
        strokeDasharray="4 3"
      />
    </g>
  );
}

export default function CatRoofSlingshot() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [stage, setStage] = useState(0);
  const [roundSpec, setRoundSpec] = useState<RoundSpec>(() =>
    createRoundSpec(0),
  );
  const [angle, setAngle] = useState(46);
  const [power, setPower] = useState(66);
  const [ball, setBall] = useState<Vec>(START_POS);
  const [trail, setTrail] = useState<Vec[]>([]);
  const [liftUsed, setLiftUsed] = useState(false);
  const [shotsLeft, setShotsLeft] = useState(MAX_SHOTS);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [streak, setStreak] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const phaseRef = useRef<Phase>("title");
  const stageRef = useRef(0);
  const specRef = useRef<RoundSpec>(createRoundSpec(0));
  const shotsRef = useRef(MAX_SHOTS);
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const angleRef = useRef(46);
  const powerRef = useRef(66);
  const velRef = useRef<Vec>({ x: 0, y: 0 });
  const posRef = useRef<Vec>(START_POS);
  const trailRef = useRef<Vec[]>([]);
  const liftUsedRef = useRef(false);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    angleRef.current = angle;
  }, [angle]);
  useEffect(() => {
    powerRef.current = power;
  }, [power]);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    let active = true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (active && saved) setBest(Number(saved) || 0);
      const hidden = window.localStorage.getItem(GUIDE_HIDE_KEY) === "1";
      if (active && hidden) {
        setDontShowGuide(true);
        setShowGuideModal(true);
      }
    } catch {
      // ignore
    }
    return () => {
      active = false;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.09,
      type: OscillatorType = "triangle",
      gainPeak = 0.1,
    ) => {
      if (!soundOnRef.current || typeof window === "undefined") return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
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
        // ignore
      }
    },
    [],
  );

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null)
      window.clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1200);
  }, []);

  const finishGame = useCallback(() => {
    phaseRef.current = "over";
    setPhase("over");
    setBest((cur) => {
      const next = Math.max(cur, scoreRef.current);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
    playTone(190, 0.22, "sawtooth", 0.1);
  }, [playTone]);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore
    }

    const spec = createRoundSpec(0);
    stageRef.current = 0;
    specRef.current = spec;
    shotsRef.current = MAX_SHOTS;
    scoreRef.current = 0;
    streakRef.current = 0;
    posRef.current = { ...START_POS };
    trailRef.current = [];
    liftUsedRef.current = false;

    phaseRef.current = "aim";
    setPhase("aim");
    setShowGuideModal(false);
    setStage(0);
    setRoundSpec(spec);
    setShotsLeft(MAX_SHOTS);
    setScore(0);
    setStreak(0);
    setBall({ ...START_POS });
    setTrail([]);
    setLiftUsed(false);
    setAngle(46);
    setPower(66);
    setToast("발사 후 Space로 캣닢 풍선 부력을 켜보세요!");
    playTone(620, 0.08, "triangle", 0.1);
  }, [dontShowGuide, playTone]);

  const triggerAction = useCallback(() => {
    if (phaseRef.current === "aim") {
      const rad = (angleRef.current * Math.PI) / 180;
      const speed = 122 + powerRef.current * 2.5;
      velRef.current = {
        x: Math.cos(rad) * speed,
        y: -Math.sin(rad) * speed,
      };
      posRef.current = { ...START_POS };
      trailRef.current = [{ ...START_POS }];
      liftUsedRef.current = false;
      setLiftUsed(false);
      setBall({ ...START_POS });
      setTrail([{ ...START_POS }]);
      phaseRef.current = "fly";
      setPhase("fly");
      playTone(480, 0.09, "triangle", 0.1);
      return;
    }

    if (phaseRef.current === "fly" && !liftUsedRef.current) {
      liftUsedRef.current = true;
      setLiftUsed(true);
      velRef.current = {
        x: velRef.current.x * 0.94,
        y: Math.min(velRef.current.y, 0) - 96,
      };
      showToast("🎈 캣닢 풍선 부력 발동!");
      playTone(740, 0.11, "sine", 0.11);
    }
  }, [playTone, showToast]);

  // 비행 + 이동 쉼터 루프
  useEffect(() => {
    if (phase !== "fly") return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      const spec = specRef.current;

      // 이동 쉼터 왕복
      let tx = spec.targetX + spec.targetDir * 26 * dt;
      let tDir = spec.targetDir;
      if (tx >= spec.targetMaxX) {
        tx = spec.targetMaxX;
        tDir = -1;
      } else if (tx <= spec.targetMinX) {
        tx = spec.targetMinX;
        tDir = 1;
      }

      // 캡슐 물리 (풍선 폈을 때 중력 반감)
      const gravityScale = liftUsedRef.current ? 0.52 : 1;
      let { x, y } = posRef.current;
      const vx = velRef.current.x + spec.wind * dt;
      const vy = velRef.current.y + GRAVITY * gravityScale * dt;

      x += vx * dt;
      y += vy * dt;

      // 오이 보너스 패드 충돌 (튕기며 +70점)
      let nextCucumber = spec.cucumber;
      if (nextCucumber && !nextCucumber.hit) {
        const distPad = Math.hypot(x - nextCucumber.x, y - nextCucumber.y);
        if (distPad <= nextCucumber.r + 10) {
          nextCucumber = { ...nextCucumber, hit: true };
          scoreRef.current += 70;
          setScore(scoreRef.current);
          showToast("🥒 오이 튕김 보너스! +70점");
          playTone(690, 0.09, "triangle", 0.1);
        }
      }

      const updatedSpec: RoundSpec = {
        ...spec,
        targetX: tx,
        targetDir: tDir,
        cucumber: nextCucumber,
      };
      specRef.current = updatedSpec;
      setRoundSpec(updatedSpec);

      posRef.current = { x, y };
      velRef.current = { x: vx, y: vy };

      if (trailRef.current.length < 52) {
        trailRef.current = [...trailRef.current, { x, y }];
      }

      setBall({ x, y });
      setTrail(trailRef.current);

      // 쉼터 바구니 골인 판정
      const hit = Math.hypot(x - tx, y - (spec.targetY - 2)) <= 26;
      if (hit) {
        const nextStreak = streakRef.current + 1;
        streakRef.current = nextStreak;
        setStreak(nextStreak);

        const gained = 210 + (nextStreak - 1) * 55;
        scoreRef.current += gained;
        setScore(scoreRef.current);

        const nextStage = stageRef.current + 1;
        stageRef.current = nextStage;
        const nextSpec = createRoundSpec(nextStage);
        specRef.current = nextSpec;

        setStage(nextStage);
        setRoundSpec(nextSpec);
        posRef.current = { ...START_POS };
        setBall({ ...START_POS });
        setTrail([]);
        liftUsedRef.current = false;
        setLiftUsed(false);
        phaseRef.current = "aim";
        setPhase("aim");
        showToast(`🐾 보은 배달 성공! +${gained}점`);
        playTone(880, 0.14, "triangle", 0.12);
        return;
      }

      // 화면 이탈 / 바닥 추락
      if (x > W + 24 || x < -24 || y > H + 12) {
        streakRef.current = 0;
        setStreak(0);
        const left = shotsRef.current - 1;
        shotsRef.current = left;
        setShotsLeft(left);

        if (left <= 0) {
          finishGame();
          return;
        }

        posRef.current = { ...START_POS };
        setBall({ ...START_POS });
        setTrail([]);
        liftUsedRef.current = false;
        setLiftUsed(false);
        phaseRef.current = "aim";
        setPhase("aim");
        showToast(`아깝! 남은 캡슐 ${left}개`);
        playTone(210, 0.12, "sawtooth", 0.08);
        return;
      }

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, finishGame, playTone, showToast]);

  // 키보드 조작
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;

      if (showGuideModal) {
        if (e.key === "Enter" || e.code === "Space" || e.key === "Escape") {
          e.preventDefault();
          startGame();
        }
        return;
      }

      if ((e.key === "r" || e.key === "R") && phaseRef.current === "over") {
        e.preventDefault();
        startGame();
        return;
      }
      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        setSoundOn((p) => !p);
        return;
      }
      if (e.key === "h" || e.key === "H" || e.key === "?") {
        e.preventDefault();
        setShowGuideModal(true);
        return;
      }

      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        triggerAction();
        return;
      }

      if (phaseRef.current !== "aim") return;

      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        setAngle((v) => Math.min(78, v + 2));
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        setAngle((v) => Math.max(15, v - 2));
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        setPower((v) => Math.min(100, v + 3));
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        setPower((v) => Math.max(35, v - 3));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showGuideModal, startGame, triggerAction]);

  const aimRad = (angle * Math.PI) / 180;
  const aimSpeed = 122 + power * 2.5;
  const previewDots = Array.from({ length: 7 }, (_, i) => {
    const t = (i + 1) * 0.085;
    return {
      x:
        START_POS.x +
        Math.cos(aimRad) * aimSpeed * t +
        0.5 * roundSpec.wind * t * t,
      y: START_POS.y - Math.sin(aimRad) * aimSpeed * t + 0.5 * GRAVITY * t * t,
    };
  });

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-indigo-950 px-3 py-3 text-white select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[420px] items-center justify-between rounded-2xl border border-indigo-800 bg-slate-950/90 px-3.5 py-2 text-xs font-bold">
        <span>🐾 옥상 {stage + 1}</span>
        <span className="text-sm font-black text-amber-300">{score}점</span>
        <span>{"🥫".repeat(Math.max(0, shotsLeft)) || "0"}</span>
        <span>
          {streak >= 2 ? `🔥${streak}` : `최고 ${Math.max(best, score)}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="rounded-lg bg-indigo-900 px-2 py-1 text-[11px] text-indigo-100"
          >
            규칙 (H)
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-slate-200"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 바람 & 부력 상태 */}
      <div className="flex w-full max-w-[420px] items-center justify-between rounded-2xl border border-indigo-800/80 bg-slate-950/70 px-3.5 py-1.5 text-xs font-bold">
        <span className="text-sky-200">
          바람:{" "}
          {roundSpec.wind === 0
            ? "잔잔"
            : roundSpec.wind > 0
              ? `→ +${roundSpec.wind}`
              : `← ${roundSpec.wind}`}
        </span>
        <span className="text-amber-200">
          {toast ?? (phase === "fly" && !liftUsed ? "Space: 풍선 부력!" : " ")}
        </span>
      </div>

      {/* 고양이 일러스트 스테이지 */}
      <div className="relative w-full max-w-[420px] overflow-hidden rounded-3xl border border-indigo-700/70 bg-gradient-to-b from-indigo-950 via-slate-900 to-amber-950/40 shadow-xl">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
          {/* 밤하늘 별 & 달 */}
          <circle cx="312" cy="46" r="18" fill="#FEF08A" opacity="0.9" />
          <circle cx="320" cy="41" r="15" fill="#1E1B4B" opacity="0.7" />
          <circle cx="72" cy="42" r="2" fill="#FDE68A" />
          <circle cx="154" cy="30" r="1.5" fill="#BAE6FD" />
          <circle cx="232" cy="54" r="2" fill="#FDE68A" />

          {/* 이동 쉼터 지붕 */}
          <rect
            x={roundSpec.targetMinX - 18}
            y={roundSpec.targetY + 14}
            width={roundSpec.targetMaxX - roundSpec.targetMinX + 68}
            height="58"
            rx="8"
            fill="#1E293B"
            stroke="#475569"
            strokeWidth="1.2"
          />

          {/* 발사대 고양이 */}
          <CatLauncherSprite x={START_POS.x} y={START_POS.y} angleDeg={angle} />

          {/* 이동하는 웰컴 냥이 바구니 */}
          <ShelterCatBasket
            x={roundSpec.targetX}
            y={roundSpec.targetY}
            open={phase === "fly"}
          />

          {/* 오이 보너스 패드 */}
          {roundSpec.cucumber && !roundSpec.cucumber.hit && (
            <g
              transform={`translate(${roundSpec.cucumber.x}, ${roundSpec.cucumber.y})`}
            >
              <circle
                r="15"
                fill="#14532D"
                stroke="#4ADE80"
                strokeWidth="1.6"
                strokeDasharray="3 2"
              />
              <text x="0" y="6" textAnchor="middle" fontSize="18">
                🥒
              </text>
            </g>
          )}

          {/* 조준 궤적 */}
          {phase === "aim" &&
            previewDots.map((d, i) => (
              <circle
                key={i}
                cx={d.x}
                cy={d.y}
                r={Math.max(1.8, 3.6 - i * 0.25)}
                fill="#FDE047"
                opacity={Math.max(0.2, 0.9 - i * 0.1)}
              />
            ))}

          {/* 비행 궤적 */}
          {trail.length > 1 && (
            <polyline
              fill="none"
              stroke="#F472B6"
              strokeWidth="2"
              strokeDasharray="4 4"
              opacity="0.7"
              points={trail.map((p) => `${p.x},${p.y}`).join(" ")}
            />
          )}

          {/* 캣닢 풍선 + 츄르 캡슐 */}
          <g transform={`translate(${ball.x}, ${ball.y})`}>
            {phase === "fly" && liftUsed && (
              <ellipse
                cx="0"
                cy="-16"
                rx="14"
                ry="11"
                fill="#F472B6"
                stroke="#FCE7F3"
                strokeWidth="1.5"
              />
            )}
            <circle r="9" fill="#FB7185" stroke="#FFF1F2" strokeWidth="2" />
            <circle cx="-2.5" cy="-2" r="2.2" fill="#FFF1F2" opacity="0.75" />
          </g>
        </svg>

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-950/75 p-5 text-center">
            <div className="text-lg font-black">관악 옥상 풍선냥 택배</div>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 배달 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/88 p-5 text-center">
            <div className="text-xl font-black">캡슐 소진!</div>
            <p className="text-xs text-slate-300">
              최종 {score}점 · 옥상 {stage + 1} · 최고 {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 배달 (R)
            </button>
          </div>
        )}
      </div>

      {/* 조작 패널 */}
      <div className="w-full max-w-[420px] space-y-2 rounded-2xl border border-indigo-800/80 bg-slate-950/85 p-3">
        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="w-16 shrink-0 text-indigo-200">각도 {angle}°</span>
          <input
            type="range"
            min={15}
            max={78}
            value={angle}
            disabled={phase !== "aim"}
            onChange={(e) => setAngle(Number(e.target.value))}
            className="h-2 flex-1 cursor-pointer accent-amber-400"
          />
        </div>
        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="w-16 shrink-0 text-indigo-200">세기 {power}%</span>
          <input
            type="range"
            min={35}
            max={100}
            value={power}
            disabled={phase !== "aim"}
            onChange={(e) => setPower(Number(e.target.value))}
            className="h-2 flex-1 cursor-pointer accent-pink-400"
          />
        </div>
        <button
          type="button"
          disabled={phase !== "aim" && (phase !== "fly" || liftUsed)}
          onClick={triggerAction}
          className="w-full cursor-pointer rounded-2xl bg-amber-400 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300 disabled:opacity-50"
        >
          {phase === "fly"
            ? liftUsed
              ? "🎈 풍선 부력 사용 완료"
              : "🎈 캣닢 풍선 부력 (Space)"
            : "🚀 츄르 캡슐 발사 (Space)"}
        </button>
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-indigo-700 bg-slate-950 p-5 text-white shadow-2xl">
            <span className="inline-block rounded-full bg-pink-500/20 px-2.5 py-0.5 text-[11px] font-bold text-pink-200">
              고양이 물리 · 부력 퍼즐
            </span>
            <h2 className="mt-2 text-xl font-black">관악 옥상 풍선냥 택배</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              왕복하는 웰컴 냥이 바구니에 맞춰 츄르 캡슐을 날리고, 공중에서 풍선
              부력을 켜세요.
            </p>
            <ul className="mt-3 space-y-2 rounded-2xl border border-indigo-900 bg-indigo-950/60 p-3 text-xs text-slate-200">
              <li>
                • <strong>발사 (Space):</strong> 각도·세기로 조준해 발사합니다.
              </li>
              <li>
                • <strong>풍선 부력 (Space 1회):</strong> 비행 중 중력을 줄여
                낙하 타이밍을 조절합니다.
              </li>
              <li>
                • <strong>오이 보너스:</strong> 중간 오이를 스치면 +70점!
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={dontShowGuide}
                onChange={(e) => setDontShowGuide(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              <span>다음부터 시작 시 자동으로 닫기</span>
            </label>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full cursor-pointer rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 배달 시작 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
