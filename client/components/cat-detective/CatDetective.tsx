"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type Zone = "골목" | "옥상" | "카페";
type Treat = "연어츄르" | "멸치캔" | "캣닢젤리";

interface Suspect {
  id: number;
  name: string;
  role: string;
  emoji: string;
  zone: Zone;
  treat: Treat;
  statement: string;
  contradiction: boolean;
}

interface CaseFile {
  caseNo: number;
  sceneZone: Zone;
  sceneTreat: Treat;
  suspects: Suspect[];
  culpritId: number;
  reason: string;
}

const ZONES: Zone[] = ["골목", "옥상", "카페"];
const TREATS: Treat[] = ["연어츄르", "멸치캔", "캣닢젤리"];
const CAST = [
  { name: "봉순", role: "순찰 반장", emoji: "😺" },
  { name: "구름", role: "지붕 배달부", emoji: "😸" },
  { name: "까망", role: "심야 바리스타", emoji: "🐈‍⬛" },
  { name: "호두", role: "골목 회계사", emoji: "😼" },
];

const ROUND_SEC = 80;
const BEST_KEY = "cat_detective_best_v2";
const GUIDE_HIDE_KEY = "cat_detective_hide_guide_v2";

function pickAt<T>(arr: readonly T[], index: number): T {
  const safeIdx = ((index % arr.length) + arr.length) % arr.length;
  return arr[safeIdx];
}

function nextClientIndex(maxExclusive: number, fallbackSeed: number): number {
  if (typeof window === "undefined") {
    return ((fallbackSeed % maxExclusive) + maxExclusive) % maxExclusive;
  }
  try {
    const cryptoObj = window.crypto;
    if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      cryptoObj.getRandomValues(buf);
      return buf[0] % maxExclusive;
    }
  } catch {
    // ignore crypto errors
  }
  return ((fallbackSeed % maxExclusive) + maxExclusive) % maxExclusive;
}

function createCaseSnapshot(
  caseNo: number,
  useClientEntropy: boolean,
): CaseFile {
  const sceneZone = useClientEntropy
    ? pickAt(ZONES, nextClientIndex(ZONES.length, caseNo * 7 + 1))
    : pickAt(ZONES, caseNo);

  const sceneTreat = useClientEntropy
    ? pickAt(TREATS, nextClientIndex(TREATS.length, caseNo * 11 + 2))
    : pickAt(TREATS, caseNo + 1);

  const culpritId = useClientEntropy
    ? nextClientIndex(CAST.length, caseNo * 13 + 3)
    : caseNo % CAST.length;

  const altZones = ZONES.filter((z) => z !== sceneZone);
  const altTreats = TREATS.filter((t) => t !== sceneTreat);

  const suspects: Suspect[] = CAST.map((member, id) => {
    const isCulprit = id === culpritId;
    const zone = isCulprit
      ? pickAt(
          altZones,
          useClientEntropy
            ? nextClientIndex(altZones.length, caseNo + id)
            : caseNo + id,
        )
      : sceneZone;
    const treat = isCulprit
      ? sceneTreat
      : pickAt(
          altTreats,
          useClientEntropy
            ? nextClientIndex(altTreats.length, caseNo * 3 + id)
            : caseNo * 3 + id,
        );

    const statement = isCulprit
      ? `나는 ${zone}에만 있었고, ${treat}는 본 적도 없어요.`
      : `어제 ${zone} 쪽에서 ${treat} 봉지를 흘린 걸 봤어요.`;

    return {
      id,
      name: member.name,
      role: member.role,
      emoji: member.emoji,
      zone,
      treat,
      statement,
      contradiction: isCulprit,
    };
  });

  const culprit = suspects[culpritId];
  return {
    caseNo,
    sceneZone,
    sceneTreat,
    suspects,
    culpritId,
    reason: `${culprit.name}의 알리바이(${culprit.zone})와 현장 흔적(${sceneZone} · ${sceneTreat})이 어긋납니다.`,
  };
}

export default function CatDetective() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [caseFile, setCaseFile] = useState<CaseFile>(() =>
    createCaseSnapshot(1, false),
  );
  const [inspected, setInspected] = useState<{ zone: boolean; treat: boolean }>(
    {
      zone: false,
      treat: false,
    },
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [ruledOut, setRuledOut] = useState<number[]>([]);
  const [solvedCount, setSolvedCount] = useState(0);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  const phaseRef = useRef<Phase>("title");
  const caseRef = useRef<CaseFile>(caseFile);
  const inspectedRef = useRef(inspected);
  const selectedRef = useRef<number | null>(null);
  const solvedRef = useRef(0);
  const livesRef = useRef(3);
  const scoreRef = useRef(0);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    caseRef.current = caseFile;
  }, [caseFile]);
  useEffect(() => {
    inspectedRef.current = inspected;
  }, [inspected]);
  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    let active = true;
    try {
      const savedBest = window.localStorage.getItem(BEST_KEY);
      if (active && savedBest) setBest(Number(savedBest) || 0);
      const hidden = window.localStorage.getItem(GUIDE_HIDE_KEY) === "1";
      if (active && hidden) {
        setDontShowGuide(true);
        setShowGuideModal(true);
      }
    } catch {
      // ignore storage errors
    }

    const clientFirst = createCaseSnapshot(1, true);
    if (active) {
      caseRef.current = clientFirst;
      setCaseFile(clientFirst);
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
      duration = 0.08,
      type: OscillatorType = "triangle",
      peak = 0.09,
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
        gain.gain.setValueAtTime(peak, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          ctx.currentTime + duration,
        );
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // ignore audio errors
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
    }, 1400);
  }, []);

  const finishGame = useCallback(() => {
    phaseRef.current = "over";
    setPhase("over");
    setBest((prev) => {
      const next = Math.max(prev, scoreRef.current);
      try {
        window.localStorage.setItem(BEST_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    playTone(180, 0.22, "sawtooth", 0.1);
  }, [playTone]);

  const loadCase = useCallback((nextNo: number) => {
    const fresh = createCaseSnapshot(nextNo, true);
    caseRef.current = fresh;
    inspectedRef.current = { zone: false, treat: false };
    selectedRef.current = null;
    setCaseFile(fresh);
    setInspected({ zone: false, treat: false });
    setSelectedId(null);
    setRuledOut([]);
  }, []);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      else window.localStorage.removeItem(GUIDE_HIDE_KEY);
    } catch {
      // ignore storage errors
    }

    solvedRef.current = 0;
    livesRef.current = 3;
    scoreRef.current = 0;
    setSolvedCount(0);
    setLives(3);
    setScore(0);
    setTimeLeft(ROUND_SEC);
    setToast("현장 흔적을 확인하고 모순된 증언을 찾으세요.");
    loadCase(1);
    phaseRef.current = "play";
    setPhase("play");
    setShowGuideModal(false);
    playTone(640, 0.08, "triangle", 0.1);
  }, [dontShowGuide, loadCase, playTone]);

  const inspectEvidence = useCallback(
    (key: "zone" | "treat") => {
      if (phaseRef.current !== "play" || inspectedRef.current[key]) return;
      const next = { ...inspectedRef.current, [key]: true };
      inspectedRef.current = next;
      setInspected(next);
      playTone(520, 0.06, "sine", 0.08);
    },
    [playTone],
  );

  const toggleRuleOut = useCallback((id: number) => {
    setRuledOut((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const submitAccusation = useCallback(() => {
    if (phaseRef.current !== "play") return;
    const pick = selectedRef.current;
    if (pick === null) {
      showToast("먼저 용의자 카드를 선택하세요.");
      return;
    }

    const current = caseRef.current;
    if (pick === current.culpritId) {
      const cluesUsed =
        Number(inspectedRef.current.zone) + Number(inspectedRef.current.treat);
      const earned = cluesUsed === 0 ? 320 : cluesUsed === 1 ? 230 : 150;
      scoreRef.current += earned;
      solvedRef.current += 1;
      setScore(scoreRef.current);
      setSolvedCount(solvedRef.current);
      showToast(`검거 성공! +${earned}점`);
      playTone(880, 0.14, "triangle", 0.11);
      loadCase(current.caseNo + 1);
    } else {
      const nextLives = Math.max(0, livesRef.current - 1);
      livesRef.current = nextLives;
      setLives(nextLives);
      scoreRef.current = Math.max(0, scoreRef.current - 50);
      setScore(scoreRef.current);
      playTone(170, 0.18, "sawtooth", 0.1);

      if (nextLives <= 0) {
        finishGame();
        return;
      }
      showToast(`오지목! ${current.reason}`);
    }
  }, [finishGame, loadCase, playTone, showToast]);

  useEffect(() => {
    if (phase !== "play") return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          finishGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, finishGame]);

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
      if (e.repeat || isTyping(e.target)) return;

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
        setSoundOn((prev) => !prev);
        return;
      }
      if (e.key === "h" || e.key === "H" || e.key === "?") {
        e.preventDefault();
        setShowGuideModal(true);
        return;
      }
      if (phaseRef.current !== "play") return;

      if (e.key === "q" || e.key === "Q") {
        e.preventDefault();
        inspectEvidence("zone");
      } else if (e.key === "w" || e.key === "W") {
        e.preventDefault();
        inspectEvidence("treat");
      } else if (e.key === "1") setSelectedId(0);
      else if (e.key === "2") setSelectedId(1);
      else if (e.key === "3") setSelectedId(2);
      else if (e.key === "4") setSelectedId(3);
      else if (e.key === "Enter" || e.code === "Space") {
        e.preventDefault();
        submitAccusation();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectEvidence, showGuideModal, startGame, submitAccusation]);

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-slate-950 px-3 py-3 text-slate-100 select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[460px] items-center justify-between rounded-2xl border border-amber-500/30 bg-slate-900 px-3.5 py-2 text-xs font-bold">
        <span>⏱ {timeLeft}s</span>
        <span className="text-sm font-black text-amber-300">{score}점</span>
        <span>{"❤️".repeat(Math.max(0, lives)) || "💔"}</span>
        <span>
          사건 #{caseFile.caseNo} · 해결 {solvedCount}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="cursor-pointer rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-slate-200"
          >
            규칙 (H)
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((prev) => !prev)}
            className="cursor-pointer rounded-lg bg-amber-500/20 px-2 py-1 text-[11px] text-amber-200"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 현장 흔적 패널 */}
      <div className="w-full max-w-[460px] rounded-3xl border border-amber-500/30 bg-slate-900/90 p-3 shadow-xl">
        <div className="mb-2 flex items-center justify-between text-xs font-bold">
          <span className="text-amber-300">🔎 현장 흔적 대조</span>
          <span className="text-[11px] text-slate-400">
            흔적을 덜 열수록 고득점
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={phase !== "play" || inspected.zone}
            onClick={() => inspectEvidence("zone")}
            className={`cursor-pointer rounded-2xl border p-2.5 text-left text-xs transition ${
              inspected.zone
                ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-100"
                : "border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400"
            }`}
          >
            <div className="text-[10px] text-slate-400">발자국 구역 (Q)</div>
            <div className="mt-1 font-black">
              {inspected.zone ? `${caseFile.sceneZone} 발견` : "현장 확인"}
            </div>
          </button>
          <button
            type="button"
            disabled={phase !== "play" || inspected.treat}
            onClick={() => inspectEvidence("treat")}
            className={`cursor-pointer rounded-2xl border p-2.5 text-left text-xs transition ${
              inspected.treat
                ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-100"
                : "border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400"
            }`}
          >
            <div className="text-[10px] text-slate-400">츄르 포장지 (W)</div>
            <div className="mt-1 font-black">
              {inspected.treat ? `${caseFile.sceneTreat} 발견` : "현장 확인"}
            </div>
          </button>
        </div>
      </div>

      {/* 증언 카드 4종 */}
      <div className="relative grid w-full max-w-[460px] grid-cols-1 gap-2 rounded-3xl border border-slate-800 bg-slate-900/70 p-3 sm:grid-cols-2">
        {caseFile.suspects.map((s) => {
          const isSelected = selectedId === s.id;
          const isRuledOut = ruledOut.includes(s.id);
          return (
            <div
              key={s.id}
              className={`relative rounded-2xl border p-3 transition ${
                isSelected
                  ? "border-amber-300 bg-amber-400/15 ring-1 ring-amber-300"
                  : isRuledOut
                    ? "border-slate-800 bg-slate-950/60 opacity-45"
                    : "border-slate-700 bg-slate-800/80 hover:border-slate-500"
              }`}
            >
              <button
                type="button"
                disabled={phase !== "play"}
                onClick={() => setSelectedId(s.id)}
                className="w-full cursor-pointer text-left"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{s.emoji}</span>
                    <div>
                      <div className="text-sm font-black">{s.name}</div>
                      <div className="text-[10px] text-slate-400">{s.role}</div>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-950/70 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                    {s.id + 1}번
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-200">
                  “{s.statement}”
                </p>
              </button>

              <button
                type="button"
                onClick={() => toggleRuleOut(s.id)}
                className="mt-2 cursor-pointer rounded-md bg-slate-950/70 px-2 py-0.5 text-[10px] text-slate-400 hover:text-white"
              >
                {isRuledOut ? "메모 복구" : "알리바이 배제"}
              </button>
            </div>
          );
        })}

        {phase === "title" && !showGuideModal && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/85 p-5 text-center">
            <div className="text-lg font-black">관악 냥이 탐정사무소</div>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 수사 시작
            </button>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/92 p-5 text-center">
            <div className="text-xl font-black">수사 종료!</div>
            <p className="text-xs text-slate-300">
              해결 {solvedCount}건 · 최종 {score}점 · 최고{" "}
              {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 수사 (R)
            </button>
          </div>
        )}
      </div>

      {/* 토스트 & 지목 버튼 */}
      <div className="w-full max-w-[460px] space-y-2">
        {toast && (
          <div className="rounded-xl border border-amber-400/30 bg-slate-900 px-3 py-1.5 text-center text-xs font-bold text-amber-200">
            {toast}
          </div>
        )}
        <button
          type="button"
          disabled={phase !== "play" || selectedId === null}
          onClick={submitAccusation}
          className="w-full cursor-pointer rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {selectedId !== null
            ? `🚨 ${caseFile.suspects[selectedId].name} 모순 지목 (Enter)`
            : "모순된 증언을 한 용의자를 선택하세요 (1~4)"}
        </button>
      </div>

      <div className="w-full max-w-[460px] text-center text-[11px] text-slate-400">
        PC 키보드: <strong>Q·W</strong> 흔적 조사 · <strong>1·2·3·4</strong>{" "}
        선택 · <strong>Enter</strong> 지목 · <strong>M</strong> 소리 ·{" "}
        <strong>R</strong> 재시작
      </div>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-amber-500/40 bg-slate-950 p-5 text-white shadow-2xl">
            <span className="inline-block rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
              교차 심문 추리
            </span>
            <h2 className="mt-2 text-xl font-black">관악 냥이 탐정사무소</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              현장 흔적과 4마리 용의자의 증언을 대조해 거짓 알리바이를 낸 범인을
              잡으세요.
            </p>
            <ul className="mt-3 space-y-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-3 text-xs text-slate-200">
              <li>
                • <strong>현장 흔적 (Q·W):</strong> 발자국 구역과 츄르 포장지를
                확인합니다.
              </li>
              <li>
                • <strong>증언 대조:</strong> 목격자들은 같은 구역의 흔적을
                보고, 범인만 다른 구역에 있었다고 주장합니다.
              </li>
              <li>
                • <strong>고득점:</strong> 흔적을 덜 열수록 보너스 점수가
                큽니다.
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
              ▶ 수사 시작 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
