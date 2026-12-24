"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type CatCoat = "cheese" | "black" | "calico" | "gray" | "cream";

type Passenger = {
  id: number;
  coat: CatCoat;
  fromFloor: number;
  targetFloor: number;
  patience: number;
  state: "waiting" | "riding";
};

type Popup = {
  id: number;
  floor: number;
  text: string;
  good: boolean;
};

const FLOORS = [5, 4, 3, 2, 1] as const;
const MAX_CAPACITY = 4;
const ROUND_SEC = 55;
const STORAGE_KEY = "cat_elevator_best_v2";
const GUIDE_HIDE_KEY = "cat_elevator_hide_guide_v1";

const COAT_STYLE: Record<
  CatCoat,
  { body: string; earInner: string; stroke: string; eye: string }
> = {
  cheese: {
    body: "#FDBA74",
    earInner: "#FED7AA",
    stroke: "#7C2D12",
    eye: "#1E1B4B",
  },
  black: {
    body: "#334155",
    earInner: "#64748B",
    stroke: "#020617",
    eye: "#FDE047",
  },
  calico: {
    body: "#FFFBEB",
    earInner: "#FBCFE8",
    stroke: "#451A03",
    eye: "#1E1B4B",
  },
  gray: {
    body: "#94A3B8",
    earInner: "#CBD5E1",
    stroke: "#1E293B",
    eye: "#1E1B4B",
  },
  cream: {
    body: "#FEF3C7",
    earInner: "#FDE68A",
    stroke: "#78350F",
    eye: "#1E1B4B",
  },
};

const COATS: CatCoat[] = ["cheese", "black", "calico", "gray", "cream"];

function CatIcon({
  coat,
  targetFloor,
  patience,
}: {
  coat: CatCoat;
  targetFloor: number;
  patience?: number;
}) {
  const pal = COAT_STYLE[coat];
  const barTone =
    patience === undefined
      ? ""
      : patience < 30
        ? "#F43F5E"
        : patience < 60
          ? "#F59E0B"
          : "#10B981";

  return (
    <div className="relative flex flex-col items-center">
      {patience !== undefined && (
        <div className="mb-0.5 h-1 w-8 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full transition-[width] duration-100"
            style={{ width: `${patience}%`, backgroundColor: barTone }}
          />
        </div>
      )}
      <svg viewBox="0 0 36 32" className="h-7 w-8 shrink-0">
        <path
          d="M5 12 L7 2 L14 8 Z"
          fill={pal.body}
          stroke={pal.stroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M31 12 L29 2 L22 8 Z"
          fill={pal.body}
          stroke={pal.stroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M8 10 L9 5 L12 8 Z" fill={pal.earInner} />
        <path d="M28 10 L27 5 L24 8 Z" fill={pal.earInner} />
        <ellipse
          cx="18"
          cy="19"
          rx="14"
          ry="11"
          fill={pal.body}
          stroke={pal.stroke}
          strokeWidth="2"
        />
        {coat === "calico" && (
          <circle cx="11" cy="17" r="4" fill="#EA580C" opacity="0.85" />
        )}
        <circle cx="13" cy="18" r="1.9" fill={pal.eye} />
        <circle cx="23" cy="18" r="1.9" fill={pal.eye} />
        <circle cx="18" cy="21" r="1.8" fill="#FB7185" />
      </svg>
      <span className="-mt-1.5 rounded-full bg-slate-900 px-1.5 py-px text-[9px] font-black text-amber-300 shadow-xs">
        {targetFloor}F
      </span>
    </div>
  );
}

export default function CatElevator() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);
  const [currentFloor, setCurrentFloor] = useState(1);
  const [dir, setDir] = useState<1 | -1>(1);
  const [reservedFloors, setReservedFloors] = useState<number[]>([]);
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [doorOpen, setDoorOpen] = useState(false);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [delivered, setDelivered] = useState(0);
  const [missed, setMissed] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SEC);
  const [soundOn, setSoundOn] = useState(true);

  const passengersRef = useRef<Passenger[]>([]);
  const floorRef = useRef(1);
  const dirRef = useRef<1 | -1>(1);
  const reservedRef = useRef<number[]>([]);
  const moveAccRef = useRef(0);
  const dwellRef = useRef(0);
  const scoreRef = useRef(0);
  const deliveredRef = useRef(0);
  const missedRef = useRef(0);
  const nextIdRef = useRef(1);
  const spawnAccRef = useRef(0);
  const timeLeftRef = useRef(ROUND_SEC);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const doorTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setBest(Number(saved) || 0);
      if (window.localStorage.getItem(GUIDE_HIDE_KEY) === "1") {
        setDontShowGuide(true);
        setShowGuideModal(false);
      }
    } catch {
      // 무시
    }
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  useEffect(() => {
    return () => {
      if (doorTimerRef.current !== null) {
        window.clearTimeout(doorTimerRef.current);
        doorTimerRef.current = null;
      }
    };
  }, []);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.08,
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
        // 무시
      }
    },
    [],
  );

  const pushPopup = useCallback(
    (floor: number, text: string, good: boolean) => {
      const id = nextIdRef.current++;
      setPopups((prev) => [...prev, { id, floor, text, good }]);
      window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, 850);
    },
    [],
  );

  const spawnCat = useCallback(() => {
    const waitingCount = passengersRef.current.filter(
      (p) => p.state === "waiting",
    ).length;
    if (waitingCount >= 10) return;

    const fromFloor = 1 + Math.floor(Math.random() * 5);
    let targetFloor = 1 + Math.floor(Math.random() * 5);
    while (targetFloor === fromFloor) {
      targetFloor = 1 + Math.floor(Math.random() * 5);
    }

    const coat = COATS[Math.floor(Math.random() * COATS.length)];
    const cat: Passenger = {
      id: nextIdRef.current++,
      coat,
      fromFloor,
      targetFloor,
      patience: 100,
      state: "waiting",
    };

    passengersRef.current = [...passengersRef.current, cat];
    setPassengers(passengersRef.current);
  }, []);

  const toggleReserveFloor = useCallback(
    (fl: number) => {
      if (phase !== "play") return;
      const exists = reservedRef.current.includes(fl);
      const next = exists
        ? reservedRef.current.filter((x) => x !== fl)
        : [...reservedRef.current, fl];
      reservedRef.current = next;
      setReservedFloors(next);
      playTone(exists ? 360 : 540, 0.05, "sine", 0.07);
    },
    [phase, playTone],
  );

  // 수동 문 열기 전용: 예약만 걸어둔다고 자동 하차·탑승·점수 정산이 일어나지 않음
  const openDoorAndExchange = useCallback(
    (fl: number, manual: boolean) => {
      if (!manual) return;

      if (doorTimerRef.current !== null) {
        window.clearTimeout(doorTimerRef.current);
        doorTimerRef.current = null;
      }

      setDoorOpen(true);
      dwellRef.current = 0.75;
      doorTimerRef.current = window.setTimeout(() => {
        setDoorOpen(false);
        doorTimerRef.current = null;
      }, 420);

      let list = [...passengersRef.current];
      let dropped = 0;

      list = list.filter((p) => {
        if (p.state === "riding" && p.targetFloor === fl) {
          dropped += 1;
          return false;
        }
        return true;
      });

      if (dropped > 0) {
        const gained = dropped * 120 + (dropped >= 2 ? 60 : 0);
        scoreRef.current += gained;
        deliveredRef.current += dropped;
        setScore(scoreRef.current);
        setDelivered(deliveredRef.current);
        pushPopup(fl, `+${gained}`, true);
        playTone(880, 0.1, "triangle", 0.12);
      }

      let ridingCount = list.filter((p) => p.state === "riding").length;
      let boarded = 0;
      list = list.map((p) => {
        if (
          p.state === "waiting" &&
          p.fromFloor === fl &&
          ridingCount < MAX_CAPACITY
        ) {
          ridingCount += 1;
          boarded += 1;
          return {
            ...p,
            state: "riding",
            patience: Math.min(100, p.patience + 25),
          };
        }
        return p;
      });

      if (boarded > 0 && dropped === 0) {
        playTone(620, 0.07, "sine", 0.09);
      } else if (dropped === 0 && boarded === 0) {
        playTone(280, 0.05, "sine", 0.06);
      }

      reservedRef.current = reservedRef.current.filter((x) => x !== fl);
      setReservedFloors(reservedRef.current);

      passengersRef.current = list;
      setPassengers(list);
    },
    [playTone, pushPopup],
  );

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) {
        window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      } else {
        window.localStorage.removeItem(GUIDE_HIDE_KEY);
      }
    } catch {
      // 무시
    }

    if (doorTimerRef.current !== null) {
      window.clearTimeout(doorTimerRef.current);
      doorTimerRef.current = null;
    }

    passengersRef.current = [];
    floorRef.current = 1;
    dirRef.current = 1;
    reservedRef.current = [];
    moveAccRef.current = 0;
    dwellRef.current = 0;
    scoreRef.current = 0;
    deliveredRef.current = 0;
    missedRef.current = 0;
    spawnAccRef.current = 0;
    timeLeftRef.current = ROUND_SEC;

    setShowGuideModal(false);
    setPassengers([]);
    setCurrentFloor(1);
    setDir(1);
    setReservedFloors([]);
    setDoorOpen(false);
    setPopups([]);
    setScore(0);
    setDelivered(0);
    setMissed(0);
    setTimeLeft(ROUND_SEC);
    setPhase("play");

    spawnCat();
    spawnCat();
    spawnCat();
    playTone(587.33, 0.09, "triangle", 0.12);
  }, [dontShowGuide, playTone, spawnCat]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showGuideModal) {
        if (e.key === "Enter" || e.code === "Space") {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if ((e.key === "r" || e.key === "R") && phase === "over") {
        e.preventDefault();
        startGame();
        return;
      }
      if (phase !== "play") return;
      if (e.code === "Space" || e.key === "Enter") {
        if (e.repeat) return;
        e.preventDefault();
        openDoorAndExchange(floorRef.current, true);
      } else if (["1", "2", "3", "4", "5"].includes(e.key)) {
        toggleReserveFloor(Number(e.key));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    phase,
    showGuideModal,
    openDoorAndExchange,
    toggleReserveFloor,
    startGame,
  ]);

  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          timeLeftRef.current = 0;
          setBest((cur) => {
            const next = Math.max(cur, scoreRef.current);
            try {
              window.localStorage.setItem(STORAGE_KEY, String(next));
            } catch {
              // 무시
            }
            return next;
          });
          setPhase("over");
          return 0;
        }
        const next = prev - 1;
        timeLeftRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "play") return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      spawnAccRef.current += dt;
      const elapsed = ROUND_SEC - timeLeftRef.current;
      const interval = Math.max(2.1, 3.6 - elapsed * 0.025);
      if (spawnAccRef.current >= interval) {
        spawnAccRef.current = 0;
        spawnCat();
      }

      if (dwellRef.current > 0) {
        dwellRef.current = Math.max(0, dwellRef.current - dt);
      } else {
        moveAccRef.current += dt;
        if (moveAccRef.current >= 1.15) {
          moveAccRef.current = 0;
          let nextFloor = floorRef.current + dirRef.current;
          if (nextFloor > 5) {
            dirRef.current = -1;
            setDir(-1);
            nextFloor = 4;
          } else if (nextFloor < 1) {
            dirRef.current = 1;
            setDir(1);
            nextFloor = 2;
          }
          floorRef.current = nextFloor;
          setCurrentFloor(nextFloor);

          const isReserved = reservedRef.current.includes(nextFloor);
          if (isReserved) {
            dwellRef.current = 0.65;
            reservedRef.current = reservedRef.current.filter(
              (x) => x !== nextFloor,
            );
            setReservedFloors(reservedRef.current);
            playTone(440, 0.05, "sine", 0.06);
          }
        }
      }

      let leftThisFrame = 0;
      const nextList: Passenger[] = [];
      for (const p of passengersRef.current) {
        const drain = p.state === "waiting" ? 5.2 : 1.9;
        const np = p.patience - drain * dt;
        if (np <= 0) {
          leftThisFrame += 1;
          pushPopup(
            p.state === "waiting" ? p.fromFloor : floorRef.current,
            "이탈!",
            false,
          );
        } else {
          nextList.push({ ...p, patience: np });
        }
      }

      if (leftThisFrame > 0) {
        missedRef.current += leftThisFrame;
        setMissed(missedRef.current);
        playTone(170, 0.14, "sawtooth", 0.09);
      }

      passengersRef.current = nextList;
      setPassengers(nextList);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, spawnCat, playTone, pushPopup]);

  const riding = passengers.filter((p) => p.state === "riding");

  return (
    <div className="flex w-full flex-col items-center justify-center gap-2 overflow-hidden bg-indigo-50/70 px-3 select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[390px] items-center justify-between rounded-2xl bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-xs ring-1 ring-indigo-200">
        <span>⏱ {timeLeft}s</span>
        <span className="text-base font-black text-indigo-600">{score}점</span>
        <span className="text-xs font-extrabold text-slate-600">
          {dir === 1 ? "▲" : "▼"} 탑승 {riding.length}/{MAX_CAPACITY}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
          >
            방법
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="rounded-lg bg-indigo-100 px-2 py-1 text-xs font-extrabold text-slate-700"
          >
            {soundOn ? "소리 ON" : "소리 OFF"}
          </button>
        </div>
      </div>

      {/* 한 줄 룰 안내 */}
      <div className="w-full max-w-[390px] rounded-xl bg-indigo-950/90 px-3 py-1.5 text-[11px] font-bold text-indigo-100">
        층 예약(1~5)은 정차 예고만 · 도착 시 문 열기(Space)로 하차(+120) &amp;
        탑승
      </div>

      {/* 빌딩 */}
      <div className="relative w-full max-w-[390px] overflow-hidden rounded-3xl border-2 border-slate-900/15 bg-white shadow-lg">
        <div className="flex flex-col divide-y divide-slate-200">
          {FLOORS.map((fl) => {
            const waitingHere = passengers.filter(
              (p) => p.state === "waiting" && p.fromFloor === fl,
            );
            const isHere = currentFloor === fl;
            const isReserved = reservedFloors.includes(fl);
            const popHere = popups.filter((pop) => pop.floor === fl);

            return (
              <div
                key={fl}
                onClick={() => toggleReserveFloor(fl)}
                className={`relative flex h-[66px] cursor-pointer items-center gap-2 px-2.5 transition-colors ${
                  isReserved
                    ? "bg-amber-50"
                    : "bg-gradient-to-r from-indigo-50/40 to-white"
                }`}
              >
                <span
                  className={`w-8 shrink-0 rounded-lg py-1 text-center text-xs font-black ${
                    isReserved
                      ? "bg-amber-400 text-slate-950"
                      : "bg-slate-800 text-amber-300"
                  }`}
                >
                  {fl}F
                </span>

                <div className="flex h-[56px] w-[142px] shrink-0 items-center justify-center rounded-xl bg-slate-200/80 p-1">
                  {isHere ? (
                    <div
                      className={`flex h-full w-full items-center justify-center gap-0.5 rounded-lg border-2 border-indigo-700 transition-colors ${
                        doorOpen ? "bg-amber-100" : "bg-indigo-100"
                      }`}
                    >
                      {riding.length === 0 ? (
                        <span className="text-[10px] font-bold text-indigo-400">
                          빈 칸
                        </span>
                      ) : (
                        riding.map((p) => (
                          <CatIcon
                            key={p.id}
                            coat={p.coat}
                            targetFloor={p.targetFloor}
                          />
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="h-full w-1 rounded-full bg-slate-300" />
                  )}
                </div>

                <div className="flex flex-1 items-center gap-1 overflow-hidden">
                  {waitingHere.map((p) => (
                    <CatIcon
                      key={p.id}
                      coat={p.coat}
                      targetFloor={p.targetFloor}
                      patience={p.patience}
                    />
                  ))}
                </div>

                {popHere.map((pop) => (
                  <span
                    key={pop.id}
                    className={`pointer-events-none absolute top-1.5 right-3 rounded-full px-2 py-0.5 text-xs font-black text-white shadow-sm ${
                      pop.good ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                  >
                    {pop.text}
                  </span>
                ))}
              </div>
            );
          })}
        </div>

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/82 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-black">운행 종료!</div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              최종 {score}점 · 하차 {delivered}마리 · 이탈 {missed}마리 · 최고{" "}
              {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              ↻ 다시 도전 (R)
            </button>
          </div>
        )}
      </div>

      {/* 하단: 문 열기 + 마우스/터치 층 예약 버튼 */}
      <div className="flex w-full max-w-[390px] items-center gap-1.5">
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={() => openDoorAndExchange(floorRef.current, true)}
          className="rounded-2xl border-2 border-indigo-700 bg-indigo-600 px-4 py-3 text-xs font-black text-white shadow-sm active:scale-95 disabled:opacity-50 touch-manipulation"
        >
          문 열기 (Space)
        </button>
        <div className="grid flex-1 grid-cols-5 gap-1">
          {[1, 2, 3, 4, 5].map((fl) => {
            const active = reservedFloors.includes(fl);
            return (
              <button
                key={fl}
                type="button"
                disabled={phase !== "play"}
                onClick={() => toggleReserveFloor(fl)}
                className={`rounded-xl border py-2.5 text-xs font-black transition active:scale-95 disabled:opacity-50 touch-manipulation ${
                  active
                    ? "border-amber-500 bg-amber-300 text-slate-950"
                    : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                {fl}F
              </button>
            );
          })}
        </div>
      </div>

      {/* 시작 전 게임 방법 팝업 */}
      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-indigo-200 bg-white p-5 text-slate-900 shadow-2xl">
            <span className="inline-block rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-black text-indigo-700">
              시작 전 안내
            </span>
            <h2 className="mt-2 text-xl font-black">냥 엘리베이터 게임 방법</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              엘리베이터는 1~5층을 자동 왕복합니다.{" "}
              <strong>예약은 정차 예고</strong>일 뿐이고,{" "}
              <strong>직접 문을 열어야</strong> 승하차와 점수가 반영됩니다.
            </p>

            <ul className="mt-3 space-y-2 rounded-2xl bg-indigo-50/80 p-3 text-xs font-semibold text-slate-800">
              <li>
                • <strong>예약 정차 (층 클릭 / 1~5):</strong> 도착 시 0.65초
                멈춰 문 열기 타이밍을 확보합니다. (점수 없음)
              </li>
              <li>
                • <strong>승하차 실행 (문 열기 / Space):</strong> 목표 층에
                도착한 고양이 하차(+120) 및 탑승(최대 4마리)을 정산합니다.
              </li>
              <li>
                • <strong>인내심 관리:</strong> 게이지가 0이 되면 고양이가
                이탈합니다.
              </li>
            </ul>

            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={dontShowGuide}
                onChange={(e) => setDontShowGuide(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>다음부터 시작 시 자동으로 닫기</span>
            </label>

            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              ▶ 운행 시작
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
