"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type CapsuleKind = "churu" | "gold" | "bomb";
type FxKind = "perfect" | "hit" | "bomb_hit" | "dodge" | "miss";

interface FallingCapsule {
  x: number; // 0~100 (%)
  y: number; // 0~100 (%)
  vy: number;
  kind: CapsuleKind;
}

interface ImpactFx {
  id: number;
  x: number;
  y: number;
  kind: FxKind;
  label: string;
}

interface ToastState {
  id: number;
  kind: FxKind;
  text: string;
}

const BEST_STORAGE_KEY = "cat_crane_drop_best_v1";
const GUIDE_STORAGE_KEY = "cat_crane_drop_hide_guide_v1";

function pickCapsuleKind(): CapsuleKind {
  const r = Math.random();
  if (r < 0.18) return "bomb";
  if (r < 0.42) return "gold";
  return "churu";
}

function getToastStyle(kind: FxKind) {
  switch (kind) {
    case "perfect":
      return "border-amber-300 bg-amber-400/20 text-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.35)]";
    case "hit":
      return "border-[#FF7AB8] bg-[#FF3D9A]/25 text-pink-100 shadow-[0_0_20px_rgba(255,61,154,0.3)]";
    case "bomb_hit":
      return "border-rose-400 bg-rose-600/35 text-rose-100 shadow-[0_0_24px_rgba(225,29,72,0.45)]";
    case "dodge":
      return "border-cyan-300 bg-cyan-500/20 text-cyan-100";
    case "miss":
      return "border-slate-500 bg-slate-800/80 text-slate-200";
  }
}

export default function CatCraneDropGame() {
  const [phase, setPhase] = useState<Phase>("title");
  const [craneX, setCraneX] = useState(50);
  const [trayX, setTrayX] = useState(50);
  const [trayWidth, setTrayWidth] = useState(30);
  const [trayPulse, setTrayPulse] = useState<FxKind | null>(null);
  const [shakeStage, setShakeStage] = useState(false);

  const [capsule, setCapsule] = useState<FallingCapsule | null>(null);
  const [nextKind, setNextKind] = useState<CapsuleKind>("churu");
  const [impacts, setImpacts] = useState<ImpactFx[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [dropsCount, setDropsCount] = useState(0);
  const [banner, setBanner] = useState(
    "크레인이 트레이 위에 왔을 때 떨어뜨리세요!",
  );

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const craneXRef = useRef(50);
  const craneDirRef = useRef<1 | -1>(1);
  const trayXRef = useRef(50);
  const trayDirRef = useRef<1 | -1>(1);
  const trayWidthRef = useRef(30);
  const capsuleRef = useRef<FallingCapsule | null>(null);
  const nextKindRef = useRef<CapsuleKind>("churu");
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const livesRef = useRef(3);
  const dropsRef = useRef(0);
  const fxSeqRef = useRef(1);
  const toastTimerRef = useRef<number | null>(null);
  const trayTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = Number(
        window.localStorage.getItem(BEST_STORAGE_KEY) ?? "0",
      );
      if (Number.isFinite(saved) && saved > 0) setBest(saved);
      if (window.localStorage.getItem(GUIDE_STORAGE_KEY) !== "1") {
        setShowGuide(true);
      }
    } catch {
      setShowGuide(true);
    }
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (trayTimerRef.current) window.clearTimeout(trayTimerRef.current);
    };
  }, []);

  const triggerToast = useCallback((kind: FxKind, text: string) => {
    const id = fxSeqRef.current++;
    setToast({ id, kind, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 1150);
  }, []);

  const triggerImpact = useCallback(
    (x: number, y: number, kind: FxKind, label: string) => {
      const id = fxSeqRef.current++;
      setImpacts((prev) => [...prev.slice(-5), { id, x, y, kind, label }]);
      setTrayPulse(kind);

      if (kind === "bomb_hit") {
        setShakeStage(true);
        window.setTimeout(() => setShakeStage(false), 360);
      }

      if (trayTimerRef.current) window.clearTimeout(trayTimerRef.current);
      trayTimerRef.current = window.setTimeout(() => setTrayPulse(null), 420);

      window.setTimeout(() => {
        setImpacts((prev) => prev.filter((item) => item.id !== id));
      }, 760);
    },
    [],
  );

  const saveBest = useCallback((finalScore: number) => {
    try {
      const prev = Number(window.localStorage.getItem(BEST_STORAGE_KEY) ?? "0");
      const nextBest = Math.max(prev, finalScore);
      window.localStorage.setItem(BEST_STORAGE_KEY, String(nextBest));
      setBest(nextBest);
    } catch {
      setBest((prev) => Math.max(prev, finalScore));
    }
  }, []);

  const startGame = useCallback(() => {
    const firstNext = pickCapsuleKind();
    craneXRef.current = 50;
    craneDirRef.current = 1;
    trayXRef.current = 50;
    trayDirRef.current = -1;
    trayWidthRef.current = 30;
    capsuleRef.current = null;
    nextKindRef.current = firstNext;
    scoreRef.current = 0;
    comboRef.current = 0;
    livesRef.current = 3;
    dropsRef.current = 0;

    setCraneX(50);
    setTrayX(50);
    setTrayWidth(30);
    setTrayPulse(null);
    setImpacts([]);
    setToast(null);
    setCapsule(null);
    setNextKind(firstNext);
    setScore(0);
    setCombo(0);
    setLives(3);
    setDropsCount(0);
    setBanner("크레인이 트레이 위에 왔을 때 떨어뜨리세요!");
    setPausedByGuide(false);
    setPhase("play");
  }, []);

  const dropCapsule = useCallback(() => {
    if (phase !== "play" || pausedByGuide || capsuleRef.current !== null)
      return;
    const kind = nextKindRef.current;
    const spawned: FallingCapsule = {
      x: craneXRef.current,
      y: 16,
      vy: 76,
      kind,
    };
    capsuleRef.current = spawned;
    setCapsule(spawned);

    const upcoming = pickCapsuleKind();
    nextKindRef.current = upcoming;
    setNextKind(upcoming);
  }, [phase, pausedByGuide]);

  const openGuide = useCallback(() => {
    if (phase === "play") setPausedByGuide(true);
    setShowGuide(true);
  }, [phase]);

  const closeGuide = useCallback(() => {
    try {
      if (hideGuideAgain) window.localStorage.setItem(GUIDE_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    setShowGuide(false);
    setPausedByGuide(false);
  }, [hideGuideAgain]);

  useEffect(() => {
    if (showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== "play") return;
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        dropCapsule();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showGuide, phase, dropCapsule]);

  useEffect(() => {
    if (phase !== "play" || pausedByGuide) return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;

      const stageLevel = 1 + Math.floor(dropsRef.current / 5);
      const craneSpeed = Math.min(92, 42 + stageLevel * 6);
      const traySpeed = Math.min(76, 24 + stageLevel * 5);

      let nextCrane = craneXRef.current + craneDirRef.current * craneSpeed * dt;
      if (nextCrane >= 90) {
        nextCrane = 90;
        craneDirRef.current = -1;
      } else if (nextCrane <= 10) {
        nextCrane = 10;
        craneDirRef.current = 1;
      }
      craneXRef.current = nextCrane;
      setCraneX(nextCrane);

      let nextTray = trayXRef.current + trayDirRef.current * traySpeed * dt;
      const halfTray = trayWidthRef.current / 2;
      if (nextTray >= 100 - halfTray - 4) {
        nextTray = 100 - halfTray - 4;
        trayDirRef.current = -1;
      } else if (nextTray <= halfTray + 4) {
        nextTray = halfTray + 4;
        trayDirRef.current = 1;
      }
      trayXRef.current = nextTray;
      setTrayX(nextTray);

      const curCap = capsuleRef.current;
      if (curCap) {
        const nextY = curCap.y + curCap.vy * dt;
        const trayY = 82;

        if (nextY >= trayY) {
          const diff = Math.abs(curCap.x - trayXRef.current);
          const hit = diff <= halfTray + 2.5;
          const isPerfect = hit && diff <= halfTray * 0.35;

          capsuleRef.current = null;
          setCapsule(null);
          dropsRef.current += 1;
          setDropsCount(dropsRef.current);

          if (curCap.kind === "bomb") {
            if (hit) {
              comboRef.current = 0;
              setCombo(0);
              const nextLives = livesRef.current - 1;
              livesRef.current = nextLives;
              setLives(nextLives);
              setBanner("폭탄 직격! 생명 -1");
              triggerImpact(curCap.x, trayY, "bomb_hit", "BOOM -1♥");
              triggerToast("bomb_hit", "💣 폭탄 적중! 트레이 폭발 (-1♥)");
              if (nextLives <= 0) {
                saveBest(scoreRef.current);
                setPhase("over");
                return;
              }
            } else {
              scoreRef.current += 60;
              setScore(scoreRef.current);
              setBanner("폭탄 회피 성공! +60점");
              triggerImpact(curCap.x, trayY, "dodge", "DODGE +60");
              triggerToast("dodge", "🛡️ 폭탄 회피 성공! +60점");
            }
          } else if (hit) {
            const nextCombo = comboRef.current + 1;
            comboRef.current = nextCombo;
            setCombo(nextCombo);

            const base = curCap.kind === "gold" ? 260 : 120;
            const bonus = (isPerfect ? 2 : 1) * (base + (nextCombo - 1) * 25);
            scoreRef.current += bonus;
            setScore(scoreRef.current);
            saveBest(scoreRef.current);

            if (isPerfect) {
              trayWidthRef.current = Math.max(22, trayWidthRef.current - 0.5);
              setTrayWidth(trayWidthRef.current);
              setBanner(`PERFECT 착지! +${bonus}점 (${nextCombo}콤보)`);
              triggerImpact(
                trayXRef.current,
                trayY,
                "perfect",
                `✦ PERFECT +${bonus}`,
              );
              triggerToast(
                "perfect",
                `✦ 골든 존 PERFECT! +${bonus}점 (${nextCombo}콤보)`,
              );
            } else {
              setBanner(`착지 성공! +${bonus}점`);
              triggerImpact(curCap.x, trayY, "hit", `착지 +${bonus}`);
              triggerToast(
                "hit",
                curCap.kind === "gold"
                  ? `✨ 황금 캡슐 착지! +${bonus}점`
                  : `🐱 츄르 착지 완료! +${bonus}점`,
              );
            }
          } else {
            comboRef.current = 0;
            setCombo(0);
            const nextLives = livesRef.current - 1;
            livesRef.current = nextLives;
            setLives(nextLives);
            setBanner("빗나갔어요! 생명 -1");
            triggerImpact(curCap.x, trayY, "miss", "MISS");
            triggerToast("miss", "💨 트레이를 빗나갔어요! (-1♥)");
            if (nextLives <= 0) {
              saveBest(scoreRef.current);
              setPhase("over");
              return;
            }
          }
        } else {
          const updated = { ...curCap, y: nextY };
          capsuleRef.current = updated;
          setCapsule(updated);
        }
      }

      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [phase, pausedByGuide, saveBest, triggerImpact, triggerToast]);

  const stageLabel = 1 + Math.floor(dropsCount / 5);

  return (
    <div className="flex min-h-dvh w-full flex-col overflow-y-auto bg-black px-3 py-2 text-white select-none">
      <style>{`
        @keyframes craneShake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-7px); }
          50% { transform: translateX(7px); }
          75% { transform: translateX(-4px); }
        }
        .crane-shake {
          animation: craneShake 0.34s ease-in-out;
        }
      `}</style>

      <header className="mx-auto flex min-h-[64px] w-full max-w-md shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm font-bold sm:h-[76px] sm:flex-nowrap sm:text-base">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2.5 py-1 text-[#D6C8FF]">
            크레인 드롭
          </span>
          <span className="text-cyan-300">S{stageLabel}</span>
          <span className="font-mono text-amber-300">{score}점</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-sm text-[#FF7AB8]">♥ {lives}</span>
          <button
            type="button"
            onClick={openGuide}
            className="rounded-lg border border-slate-700 px-3 py-1 text-sm font-bold text-slate-100 hover:bg-slate-800"
          >
            룰
          </button>
          <span className="hidden rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs text-emerald-300 sm:inline-block">
            BEST {Math.max(best, score)}
          </span>
        </div>
      </header>

      <main className="mx-auto mt-2 flex w-full max-w-md flex-1 flex-col gap-2.5">
        {/* 상단 상태 배너 + 짧은 토스트 팝업 */}
        <div className="relative rounded-2xl border border-[#6D3DF5]/45 bg-[#6D3DF5]/12 px-3.5 py-2.5 text-center text-sm font-extrabold text-[#EFE9FF] sm:text-base">
          {pausedByGuide ? "룰 확인 중 (일시정지)" : banner}

          {toast && (
            <div
              key={toast.id}
              role="status"
              className={[
                "pointer-events-none absolute -top-2 left-1/2 z-30 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full border-2 px-4 py-1.5 text-sm font-black backdrop-blur-sm transition-all",
                getToastStyle(toast.kind),
              ].join(" ")}
            >
              {toast.text}
            </div>
          )}
        </div>

        <div
          onPointerDown={() => {
            if (phase === "play" && !pausedByGuide) dropCapsule();
          }}
          className={[
            "relative h-[410px] w-full cursor-pointer overflow-hidden rounded-3xl border-2 border-[#6D3DF5]/65 bg-slate-950 sm:h-[465px]",
            shakeStage ? "crane-shake border-rose-500" : "",
          ].join(" ")}
        >
          {/* 레일 */}
          <div className="pointer-events-none absolute top-9 right-4 left-4 h-1 rounded-full bg-slate-800" />

          {/* 크레인 */}
          <div
            style={{ left: `${craneX}%`, top: "10%" }}
            className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          >
            <div className="flex h-11 w-14 items-center justify-center rounded-xl border-2 border-[#C4B2FF] bg-[#6D3DF5] text-lg font-black shadow-[0_0_16px_rgba(109,61,245,0.85)]">
              {nextKind === "bomb" ? "💣" : nextKind === "gold" ? "✨" : "🐱"}
            </div>
            <div className="h-3.5 w-1 bg-[#FF7AB8]" />
          </div>

          {/* 낙하 중인 캡슐 */}
          {capsule && (
            <div
              style={{ left: `${capsule.x}%`, top: `${capsule.y}%` }}
              className={[
                "pointer-events-none absolute flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-base font-black shadow-lg",
                capsule.kind === "bomb"
                  ? "border-rose-200 bg-rose-600 text-white"
                  : capsule.kind === "gold"
                    ? "border-white bg-amber-300 text-slate-950"
                    : "border-cyan-200 bg-[#FF3D9A] text-white",
              ].join(" ")}
            >
              {capsule.kind === "bomb"
                ? "💣"
                : capsule.kind === "gold"
                  ? "✨"
                  : "츄"}
            </div>
          )}

          {/* 착지/폭발 비주얼 이펙트 */}
          {impacts.map((fx) => (
            <div
              key={fx.id}
              style={{ left: `${fx.x}%`, top: `${fx.y}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            >
              {fx.kind === "perfect" && (
                <div className="relative flex items-center justify-center">
                  <span className="absolute h-20 w-20 animate-ping rounded-full border-4 border-amber-300" />
                  <span className="rounded-full border border-white bg-amber-300 px-3 py-1 text-sm font-black text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.95)]">
                    {fx.label}
                  </span>
                </div>
              )}
              {fx.kind === "hit" && (
                <div className="relative flex items-center justify-center">
                  <span className="absolute h-14 w-14 animate-ping rounded-full border-2 border-[#FF7AB8]" />
                  <span className="rounded-full bg-[#FF3D9A] px-3 py-1 text-sm font-black text-white shadow-[0_0_14px_rgba(255,61,154,0.85)]">
                    {fx.label}
                  </span>
                </div>
              )}
              {fx.kind === "bomb_hit" && (
                <div className="relative flex items-center justify-center">
                  <span className="absolute h-24 w-24 animate-ping rounded-full bg-rose-500/50" />
                  <span className="rounded-full border-2 border-amber-200 bg-rose-600 px-3.5 py-1 text-sm font-black text-white">
                    {fx.label}
                  </span>
                </div>
              )}
              {fx.kind === "dodge" && (
                <span className="rounded-full border border-cyan-200 bg-cyan-500 px-3 py-1 text-sm font-black text-slate-950">
                  {fx.label}
                </span>
              )}
              {fx.kind === "miss" && (
                <span className="rounded-full border border-slate-500 bg-slate-800 px-3 py-1 text-sm font-bold text-slate-200">
                  {fx.label}
                </span>
              )}
            </div>
          ))}

          {/* 무빙 트레이 */}
          <div
            style={{ left: `${trayX}%`, width: `${trayWidth}%`, top: "82%" }}
            className={[
              "pointer-events-none absolute flex h-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl border-2 transition-transform",
              trayPulse === "perfect"
                ? "scale-110 border-amber-200 bg-gradient-to-r from-amber-300 via-[#FF3D9A] to-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.95)]"
                : trayPulse === "bomb_hit"
                  ? "scale-95 border-rose-300 bg-rose-600 shadow-[0_0_26px_rgba(225,29,72,0.95)]"
                  : trayPulse === "hit"
                    ? "scale-105 border-cyan-200 bg-gradient-to-r from-[#6D3DF5] to-[#FF3D9A] shadow-[0_0_22px_rgba(103,232,249,0.75)]"
                    : "border-[#FF7AB8] bg-gradient-to-r from-[#6D3DF5]/85 to-[#FF3D9A]/85 shadow-[0_0_18px_rgba(255,61,154,0.5)]",
            ].join(" ")}
          >
            <div
              style={{
                width: `${Math.max(24, Math.round(trayWidth * 0.35))}%`,
              }}
              className="h-2.5 rounded-full bg-amber-300"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={phase !== "play" || pausedByGuide || capsule !== null}
          onClick={dropCapsule}
          className="w-full rounded-2xl bg-[#6D3DF5] py-3.5 text-base font-black text-white hover:bg-[#5b2ee0] disabled:opacity-40"
        >
          캡슐 떨어뜨리기 (화면 탭 / Space)
        </button>

        <div className="flex items-center justify-between text-sm text-slate-300">
          <span>콤보 {combo > 0 ? `x${combo}` : "-"}</span>
          <span>최고 {Math.max(best, score)}점</span>
        </div>
      </main>

      {(phase === "title" || phase === "over") && !showGuide && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-center text-white shadow-2xl">
            <div className="text-2xl font-black">
              {phase === "title" ? "냥냥 크레인 드롭" : "게임 오버!"}
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {phase === "title"
                ? "움직이는 트레이에 맞춰 츄르·황금 캡슐을 떨어뜨리고 폭탄은 피하세요."
                : `스테이지 ${stageLabel} · 최종 ${score}점 · 최고 ${Math.max(best, score)}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-3 text-base font-black text-white hover:bg-[#5b2ee0]"
            >
              {phase === "title" ? "▶ 시작하기" : "↻ 다시 도전"}
            </button>
          </div>
        </div>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="crane-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#6D3DF5]/25 px-3 py-0.5 text-xs font-bold text-[#D6C8FF]">
                게임 방법
              </span>
              <button
                type="button"
                onClick={closeGuide}
                className="rounded-lg px-2.5 py-1 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                닫기
              </button>
            </div>
            <h2 id="crane-guide-title" className="mt-2.5 text-2xl font-black">
              냥냥 크레인 드롭
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-200">
              <li>
                <strong className="text-white">조작:</strong> 화면 탭/클릭 또는{" "}
                <span className="font-mono text-cyan-300">Space</span> /{" "}
                <span className="font-mono text-cyan-300">Enter</span>.
              </li>
              <li>
                <strong className="text-amber-300">PERFECT:</strong> 트레이 중앙
                노란 존에 착지하면 골든 링 이펙트와 함께 2배 점수!
              </li>
              <li>
                <strong className="text-rose-400">폭탄 주의:</strong> 💣 캡슐은
                트레이 밖으로 흘려보내야 안전합니다.
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={hideGuideAgain}
                onChange={(e) => setHideGuideAgain(e.target.checked)}
                className="h-4 w-4 accent-[#6D3DF5]"
              />
              <span>다시 보지 않기</span>
            </label>
            <button
              type="button"
              onClick={closeGuide}
              className="mt-4 w-full rounded-xl bg-[#6D3DF5] py-3 text-base font-black text-white hover:bg-[#5b2ee0]"
            >
              {pausedByGuide ? "이어서 플레이" : "확인"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
