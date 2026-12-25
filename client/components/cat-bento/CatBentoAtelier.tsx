"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type Phase = "title" | "play" | "over";
type IngredientKind = "churu" | "mackerel" | "gold_fish" | "cucumber" | "boot";

interface TraySlot {
  index: number; // 0 ~ 5
  item: IngredientKind | null;
}

interface OrderTicket {
  id: number;
  title: string;
  needs: IngredientKind[];
  reward: number;
  timeLeft: number;
  maxTime: number;
}

const ROUND_SEC = 60;
const STORAGE_KEY = "cat_bento_best_v1";
const GUIDE_HIDE_KEY = "cat_bento_hide_guide_v1";

const LABELS: Record<
  IngredientKind,
  { name: string; emoji: string; trash?: boolean }
> = {
  churu: { name: "츄르", emoji: "🥫" },
  mackerel: { name: "고등어", emoji: "🐟" },
  gold_fish: { name: "황금붕어", emoji: "🐠" },
  cucumber: { name: "오이", emoji: "🥒", trash: true },
  boot: { name: "장화", emoji: "🥾", trash: true },
};

const ORDER_TEMPLATES: {
  title: string;
  needs: IngredientKind[];
  reward: number;
  sec: number;
}[] = [
  { title: "보은 정식", needs: ["churu", "mackerel"], reward: 180, sec: 18 },
  { title: "특선 냥세트", needs: ["churu", "gold_fish"], reward: 280, sec: 17 },
  {
    title: "삼단 도시락",
    needs: ["churu", "mackerel", "gold_fish"],
    reward: 420,
    sec: 20,
  },
  { title: "간식 듀오", needs: ["mackerel", "mackerel"], reward: 210, sec: 16 },
];

function createInitialTray(): TraySlot[] {
  return Array.from({ length: 6 }, (_, index) => ({ index, item: null }));
}

function createDeterministicOrders(): OrderTicket[] {
  return [
    {
      id: 1,
      title: "보은 정식",
      needs: ["churu", "mackerel"],
      reward: 180,
      timeLeft: 18,
      maxTime: 18,
    },
    {
      id: 2,
      title: "특선 냥세트",
      needs: ["churu", "gold_fish"],
      reward: 280,
      timeLeft: 17,
      maxTime: 17,
    },
  ];
}

export default function CatBentoAtelier() {
  const [phase, setPhase] = useState<Phase>("title");
  const [showGuideModal, setShowGuideModal] = useState(true);
  const [dontShowGuide, setDontShowGuide] = useState(false);

  const [tray, setTray] = useState<TraySlot[]>(() => createInitialTray());
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [orders, setOrders] = useState<OrderTicket[]>(() =>
    createDeterministicOrders(),
  );
  const [activeOrderIdx, setActiveOrderIdx] = useState<number>(0);
  const [incomingQueue, setIncomingQueue] = useState<IngredientKind[]>([
    "churu",
    "mackerel",
    "cucumber",
    "gold_fish",
  ]);

  const [heat, setHeat] = useState<number>(8); // 0~100 주방 과열도
  const [hearts, setHearts] = useState<number>(3);
  const [score, setScore] = useState<number>(0);
  const [best, setBest] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [servedCount, setServedCount] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(ROUND_SEC);
  const [toast, setToast] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState<boolean>(true);

  const phaseRef = useRef<Phase>("title");
  const trayRef = useRef<TraySlot[]>(createInitialTray());
  const selectedSlotRef = useRef<number>(0);
  const ordersRef = useRef<OrderTicket[]>(createDeterministicOrders());
  const activeOrderIdxRef = useRef<number>(0);
  const queueRef = useRef<IngredientKind[]>([
    "churu",
    "mackerel",
    "cucumber",
    "gold_fish",
  ]);
  const heatRef = useRef<number>(8);
  const heartsRef = useRef<number>(3);
  const scoreRef = useRef<number>(0);
  const comboRef = useRef<number>(0);
  const servedRef = useRef<number>(0);
  const nextOrderIdRef = useRef<number>(10);
  const soundOnRef = useRef<boolean>(true);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setBest(Number(saved) || 0);
      if (window.localStorage.getItem(GUIDE_HIDE_KEY) === "1") {
        setDontShowGuide(true);
        setShowGuideModal(false);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    return () => {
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
      gainPeak = 0.09,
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
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 1050);
  }, []);

  const drawIngredient = (): IngredientKind => {
    const r = Math.random();
    if (r < 0.3) return "churu";
    if (r < 0.56) return "mackerel";
    if (r < 0.74) return "gold_fish";
    if (r < 0.88) return "cucumber";
    return "boot";
  };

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
    playTone(190, 0.2, "sawtooth", 0.1);
  }, [playTone]);

  const startGame = useCallback(() => {
    try {
      if (dontShowGuide) {
        window.localStorage.setItem(GUIDE_HIDE_KEY, "1");
      } else {
        window.localStorage.removeItem(GUIDE_HIDE_KEY);
      }
    } catch {
      // ignore
    }

    const initialTray = createInitialTray();
    const initialOrders = createDeterministicOrders();
    const initialQueue: IngredientKind[] = [
      drawIngredient(),
      drawIngredient(),
      drawIngredient(),
      drawIngredient(),
    ];

    trayRef.current = initialTray;
    selectedSlotRef.current = 0;
    ordersRef.current = initialOrders;
    activeOrderIdxRef.current = 0;
    queueRef.current = initialQueue;
    heatRef.current = 8;
    heartsRef.current = 3;
    scoreRef.current = 0;
    comboRef.current = 0;
    servedRef.current = 0;

    setShowGuideModal(false);
    setTray(initialTray);
    setSelectedSlot(0);
    setOrders(initialOrders);
    setActiveOrderIdx(0);
    setIncomingQueue(initialQueue);
    setHeat(8);
    setHearts(3);
    setScore(0);
    setCombo(0);
    setServedCount(0);
    setTimeLeft(ROUND_SEC);
    setToast(null);
    setPhase("play");
    phaseRef.current = "play";
    playTone(660, 0.09, "triangle", 0.11);
  }, [dontShowGuide, playTone]);

  const placeIntoSlot = useCallback(
    (slotIdx: number) => {
      if (phaseRef.current !== "play") return;
      selectedSlotRef.current = slotIdx;
      setSelectedSlot(slotIdx);

      const front = queueRef.current[0];
      if (!front) return;

      const currentSlot = trayRef.current[slotIdx];
      if (!currentSlot) return;

      // 이미 재료가 있으면 비우기(되돌리기)
      if (currentSlot.item !== null) {
        const nextTray = trayRef.current.map((s) =>
          s.index === slotIdx ? { ...s, item: null } : s,
        );
        trayRef.current = nextTray;
        setTray(nextTray);
        playTone(360, 0.05, "sine", 0.06);
        return;
      }

      const isTrash = LABELS[front].trash;
      const nextTray = trayRef.current.map((s) =>
        s.index === slotIdx ? { ...s, item: front } : s,
      );
      trayRef.current = nextTray;
      setTray(nextTray);

      const nextQueue = [...queueRef.current.slice(1), drawIngredient()];
      queueRef.current = nextQueue;
      setIncomingQueue(nextQueue);

      if (isTrash) {
        const nextHeat = Math.min(100, heatRef.current + 18);
        heatRef.current = nextHeat;
        setHeat(nextHeat);
        showToast(`${LABELS[front].name} 담김! 과열 +18 (X로 폐기하세요)`);
        playTone(220, 0.1, "sawtooth", 0.08);
      } else {
        const nextHeat = Math.min(100, heatRef.current + 5);
        heatRef.current = nextHeat;
        setHeat(nextHeat);
        playTone(540 + slotIdx * 45, 0.05, "triangle", 0.07);
      }
    },
    [playTone, showToast],
  );

  const discardFrontOrSlot = useCallback(() => {
    if (phaseRef.current !== "play") return;
    const slot = trayRef.current[selectedSlotRef.current];

    if (slot?.item) {
      const removed = slot.item;
      const nextTray = trayRef.current.map((s) =>
        s.index === slot.index ? { ...s, item: null } : s,
      );
      trayRef.current = nextTray;
      setTray(nextTray);
      const relief = LABELS[removed].trash ? 18 : 6;
      const nextHeat = Math.max(0, heatRef.current - relief);
      heatRef.current = nextHeat;
      setHeat(nextHeat);
      if (LABELS[removed].trash) {
        scoreRef.current += 25;
        setScore(scoreRef.current);
        showToast(`${LABELS[removed].name} 폐기! +25점 & 과열 감소`);
      } else {
        showToast(`${LABELS[removed].name} 슬롯 비움`);
      }
      playTone(460, 0.07, "sine", 0.08);
      return;
    }

    const front = queueRef.current[0];
    if (!front) return;
    const nextQueue = [...queueRef.current.slice(1), drawIngredient()];
    queueRef.current = nextQueue;
    setIncomingQueue(nextQueue);

    if (LABELS[front].trash) {
      const nextHeat = Math.max(0, heatRef.current - 16);
      heatRef.current = nextHeat;
      setHeat(nextHeat);
      scoreRef.current += 30;
      setScore(scoreRef.current);
      showToast(`불량 ${LABELS[front].name} 분리수거! +30점`);
      playTone(620, 0.07, "triangle", 0.09);
    } else {
      showToast(`${LABELS[front].name} 대기열 스킵`);
      playTone(320, 0.05, "sine", 0.06);
    }
  }, [playTone, showToast]);

  const serveOrder = useCallback(() => {
    if (phaseRef.current !== "play") return;
    const order = ordersRef.current[activeOrderIdxRef.current];
    if (!order) return;

    const placedItems = trayRef.current
      .map((s) => s.item)
      .filter((x): x is IngredientKind => x !== null);

    if (placedItems.some((item) => LABELS[item].trash)) {
      const nextHearts = Math.max(0, heartsRef.current - 1);
      heartsRef.current = nextHearts;
      setHearts(nextHearts);
      comboRef.current = 0;
      setCombo(0);
      showToast("트레이에 오이/장화가 있어요! 서빙 실패");
      playTone(170, 0.16, "sawtooth", 0.11);
      if (nextHearts <= 0) finishGame();
      return;
    }

    const pool = [...placedItems];
    const missing = order.needs.some((req) => {
      const i = pool.indexOf(req);
      if (i === -1) return true;
      pool.splice(i, 1);
      return false;
    });

    if (missing) {
      showToast(`"${order.title}" 재료가 아직 부족해요!`);
      playTone(270, 0.07, "sine", 0.07);
      return;
    }

    // 제출 성공: 사용된 요구 재료만 소비, 남은 재료는 유지
    const consumePool = [...order.needs];
    const nextTray = trayRef.current.map((slot) => {
      if (!slot.item) return slot;
      const idx = consumePool.indexOf(slot.item);
      if (idx !== -1) {
        consumePool.splice(idx, 1);
        return { ...slot, item: null };
      }
      return slot;
    });
    trayRef.current = nextTray;
    setTray(nextTray);

    const nextCombo = comboRef.current + 1;
    comboRef.current = nextCombo;
    setCombo(nextCombo);

    const servedNext = servedRef.current + 1;
    servedRef.current = servedNext;
    setServedCount(servedNext);

    const bonus = Math.min(180, (nextCombo - 1) * 35);
    const gained = order.reward + bonus;
    scoreRef.current += gained;
    setScore(scoreRef.current);

    heatRef.current = Math.max(0, heatRef.current - 15);
    setHeat(heatRef.current);

    const tpl =
      ORDER_TEMPLATES[Math.floor(Math.random() * ORDER_TEMPLATES.length)];
    const replacement: OrderTicket = {
      id: nextOrderIdRef.current++,
      title: tpl.title,
      needs: tpl.needs,
      reward: tpl.reward,
      timeLeft: tpl.sec,
      maxTime: tpl.sec,
    };

    const nextOrders = ordersRef.current.map((o, i) =>
      i === activeOrderIdxRef.current ? replacement : o,
    );
    ordersRef.current = nextOrders;
    setOrders(nextOrders);

    showToast(`서빙 완료! +${gained}점 (${nextCombo}콤보)`);
    playTone(880, 0.1, "triangle", 0.11);
  }, [finishGame, playTone, showToast]);

  const cycleOrder = useCallback((delta: -1 | 1) => {
    if (phaseRef.current !== "play") return;
    const len = ordersRef.current.length;
    if (len === 0) return;
    const next = (activeOrderIdxRef.current + delta + len) % len;
    activeOrderIdxRef.current = next;
    setActiveOrderIdx(next);
  }, []);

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

      if (phaseRef.current !== "play") return;

      if (["1", "2", "3", "4", "5", "6"].includes(e.key)) {
        e.preventDefault();
        placeIntoSlot(Number(e.key) - 1);
      } else if (e.key === "ArrowLeft" || e.key === "q" || e.key === "Q") {
        e.preventDefault();
        cycleOrder(-1);
      } else if (e.key === "ArrowRight" || e.key === "e" || e.key === "E") {
        e.preventDefault();
        cycleOrder(1);
      } else if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        serveOrder();
      } else if (e.key === "x" || e.key === "X" || e.key === "Backspace") {
        e.preventDefault();
        discardFrontOrSlot();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    showGuideModal,
    startGame,
    placeIntoSlot,
    cycleOrder,
    serveOrder,
    discardFrontOrSlot,
  ]);

  // 타이머 & 주문 만료 & 과열 루프
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          finishGame();
          return 0;
        }
        return prev - 1;
      });

      let expired = 0;
      const updatedOrders = ordersRef.current.map((o) => {
        const nextTime = o.timeLeft - 1;
        if (nextTime <= 0) {
          expired += 1;
          const tpl =
            ORDER_TEMPLATES[Math.floor(Math.random() * ORDER_TEMPLATES.length)];
          return {
            id: nextOrderIdRef.current++,
            title: tpl.title,
            needs: tpl.needs,
            reward: tpl.reward,
            timeLeft: tpl.sec,
            maxTime: tpl.sec,
          };
        }
        return { ...o, timeLeft: nextTime };
      });
      ordersRef.current = updatedOrders;
      setOrders(updatedOrders);

      if (expired > 0) {
        heartsRef.current = Math.max(0, heartsRef.current - expired);
        setHearts(heartsRef.current);
        comboRef.current = 0;
        setCombo(0);
        showToast("주문 시간 초과! 하트 감소");
        if (heartsRef.current <= 0) {
          finishGame();
          return;
        }
      }

      const nextHeat = Math.max(0, heatRef.current - 3);
      heatRef.current = nextHeat;
      setHeat(nextHeat);
      if (nextHeat >= 100) {
        showToast("주방 과열 폭발! -50점");
        scoreRef.current = Math.max(0, scoreRef.current - 50);
        setScore(scoreRef.current);
        heatRef.current = 35;
        setHeat(35);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finishGame, showToast]);

  const frontItem = incomingQueue[0] ?? "churu";

  return (
    <div className="flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 bg-amber-50/80 px-3 py-3 text-slate-900 select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[440px] items-center justify-between rounded-2xl bg-white px-3.5 py-2 text-xs font-bold shadow-xs ring-1 ring-amber-200">
        <span>⏱ {timeLeft}s</span>
        <span className="text-sm font-black text-amber-700">{score}점</span>
        <span>{"❤️".repeat(Math.max(0, hearts)) || "💔"}</span>
        <span>
          {combo >= 2 ? `🔥${combo}` : `최고 ${Math.max(best, score)}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="rounded-lg bg-amber-100 px-2 py-1 text-[11px] font-extrabold text-amber-900"
          >
            규칙 (H)
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-extrabold text-slate-700"
          >
            {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {/* 주방 과열도 */}
      <div className="flex w-full max-w-[440px] items-center gap-2 rounded-2xl bg-white px-3.5 py-2 text-xs font-bold ring-1 ring-amber-200">
        <span className="shrink-0 text-slate-700">과열도 {heat}%</span>
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full transition-[width] duration-150 ${
              heat >= 75
                ? "bg-rose-500"
                : heat >= 45
                  ? "bg-amber-400"
                  : "bg-emerald-500"
            }`}
            style={{ width: `${heat}%` }}
          />
        </div>
      </div>

      {/* 주문 티켓 */}
      <div className="grid w-full max-w-[440px] grid-cols-2 gap-2">
        {orders.map((order, idx) => {
          const isSelected = activeOrderIdx === idx;
          return (
            <button
              key={order.id}
              type="button"
              onClick={() => {
                activeOrderIdxRef.current = idx;
                setActiveOrderIdx(idx);
              }}
              className={`rounded-2xl border-2 p-2.5 text-left transition ${
                isSelected
                  ? "border-amber-600 bg-amber-100/90 shadow-xs"
                  : "border-amber-200 bg-white"
              }`}
            >
              <div className="flex items-center justify-between text-xs font-black">
                <span>{order.title}</span>
                <span className="text-amber-700">+{order.reward}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-1">
                {order.needs.map((need, nIdx) => (
                  <span
                    key={`${order.id}-${nIdx}`}
                    className="rounded-lg bg-white px-1.5 py-0.5 text-sm shadow-2xs"
                  >
                    {LABELS[need].emoji}
                  </span>
                ))}
                <span className="ml-auto text-[11px] font-bold text-slate-500">
                  {order.timeLeft}s
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 대기열 & 3x2 도시락 트레이 */}
      <div className="relative w-full max-w-[440px] rounded-3xl border-2 border-amber-900/15 bg-white p-3.5 shadow-md">
        <div className="mb-2.5 flex items-center justify-between text-xs font-extrabold text-slate-700">
          <span>
            다음 재료:{" "}
            <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-sm">
              {LABELS[frontItem].emoji} {LABELS[frontItem].name}
            </span>
          </span>
          <span className="text-slate-500">서빙 {servedCount}개</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {tray.map((slot) => {
            const isSelected = selectedSlot === slot.index;
            const info = slot.item ? LABELS[slot.item] : null;
            return (
              <button
                key={slot.index}
                type="button"
                disabled={phase !== "play"}
                onClick={() => placeIntoSlot(slot.index)}
                className={`flex h-20 flex-col items-center justify-center rounded-2xl border-2 transition active:scale-95 ${
                  info?.trash
                    ? "border-rose-400 bg-rose-50"
                    : isSelected
                      ? "border-indigo-600 bg-indigo-50/70"
                      : "border-amber-200 bg-amber-50/60"
                }`}
              >
                <span className="text-[10px] font-black text-slate-400">
                  칸 {slot.index + 1}
                </span>
                <span className="text-2xl">{info ? info.emoji : "＋"}</span>
                <span className="text-[11px] font-bold text-slate-700">
                  {info ? info.name : "비어 있음"}
                </span>
              </button>
            );
          })}
        </div>

        {toast && phase === "play" && (
          <div className="mt-2.5 rounded-xl bg-slate-900 px-3 py-1.5 text-center text-xs font-bold text-amber-300">
            {toast}
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-950/85 p-5 text-center text-white">
            <div className="text-xl font-black">영업 종료!</div>
            <p className="text-xs text-slate-200">
              최종 {score}점 · 서빙 {servedCount}개 · 최고{" "}
              {Math.max(best, score)}점
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ↻ 다시 오픈 (R)
            </button>
          </div>
        )}
      </div>

      {/* 액션 버튼 */}
      <div className="grid w-full max-w-[440px] grid-cols-2 gap-2">
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={serveOrder}
          className="rounded-2xl bg-emerald-600 py-3 text-sm font-black text-white shadow-sm hover:bg-emerald-500 disabled:opacity-50"
        >
          🍱 서빙하기 (Space)
        </button>
        <button
          type="button"
          disabled={phase !== "play"}
          onClick={discardFrontOrSlot}
          className="rounded-2xl bg-rose-500 py-3 text-sm font-black text-white shadow-sm hover:bg-rose-400 disabled:opacity-50"
        >
          🗑️ 폐기/비우기 (X)
        </button>
      </div>

      <div className="w-full max-w-[440px] text-center text-[11px] text-slate-500">
        PC 키보드: <strong>1~6</strong> 담기/비우기 · <strong>Q/E(←→)</strong>{" "}
        주문 전환 · <strong>Space</strong> 서빙 · <strong>X</strong> 폐기 ·{" "}
        <strong>R</strong> 재시작
      </div>

      {/* 시작 전 규칙 팝업 */}
      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl border border-amber-200 bg-white p-5 text-slate-900 shadow-2xl">
            <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-800">
              신작 시뮬레이션
            </span>
            <h2 className="mt-2 text-xl font-black">냥 보은 도시락 공방</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              선택한 주문의 재료에 맞춰 6칸 도시락 트레이를 채우고 서빙하세요.
            </p>
            <ul className="mt-3 space-y-2 rounded-2xl bg-amber-50 p-3 text-xs font-semibold text-slate-800">
              <li>
                • <strong>재료 담기 (1~6 / 클릭):</strong> 다음 재료를 칸에
                올립니다. 이미 담긴 칸을 누르면 비웁니다.
              </li>
              <li>
                • <strong>서빙 (Space):</strong> 요구 재료가 갖춰지면
                점수·콤보·과열 완화!
              </li>
              <li>
                • <strong>오이·장화 폐기 (X):</strong> 쓰레기는 담지 말고
                분리수거해 +30점과 과열 감소를 챙기세요.
              </li>
            </ul>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={dontShowGuide}
                onChange={(e) => setDontShowGuide(e.target.checked)}
                className="h-4 w-4 accent-amber-600"
              />
              <span>다음부터 시작 시 자동으로 닫기</span>
            </label>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 w-full rounded-2xl bg-amber-400 py-3 text-sm font-black text-slate-950 hover:bg-amber-300"
            >
              ▶ 공방 오픈 (Enter)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
