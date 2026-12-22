"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Order = {
  id: number;
  customerEmoji: string;
  customerName: string;
  itemEmoji: string;
  itemName: string;
  price: number;
  paid: number;
  change: number;
};

type TrayItem = {
  denom: number;
  uid: number;
};

const ROUND_SECONDS = 60;
const FEVER_SECONDS = 7;
const STORAGE_KEY = "cat_cashier_best";

const DENOMS = [
  {
    value: 5000,
    label: "5,000원",
    color: "bg-amber-200 border-amber-500 text-amber-950",
  },
  {
    value: 1000,
    label: "1,000원",
    color: "bg-sky-200 border-sky-500 text-sky-950",
  },
  {
    value: 500,
    label: "500원",
    color: "bg-yellow-200 border-yellow-500 text-yellow-950",
  },
  {
    value: 100,
    label: "100원",
    color: "bg-slate-200 border-slate-500 text-slate-900",
  },
];

const CUSTOMERS = [
  { emoji: "🐱", name: "치즈냥" },
  { emoji: "😸", name: "행복냥" },
  { emoji: "😺", name: "까만냥" },
  { emoji: "😽", name: "애교냥" },
  { emoji: "🙀", name: "급한냥" },
];

const ITEMS = [
  { emoji: "🐟", name: "구운 생선" },
  { emoji: "🥛", name: "고양이 우유" },
  { emoji: "🧶", name: "황금 털실" },
  { emoji: "🍤", name: "새우 스낵" },
  { emoji: "🍣", name: "참치 초밥" },
  { emoji: "🎀", name: "방울 리본" },
  { emoji: "🧁", name: "츄르 컵케이크" },
];

const INITIAL_ORDER: Order = {
  id: 0,
  customerEmoji: "🐱",
  customerName: "치즈냥",
  itemEmoji: "🐟",
  itemName: "구운 생선",
  price: 1200,
  paid: 5000,
  change: 3800,
};

function makeRandomOrder(id: number, level: number): Order {
  const customer = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
  const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];

  // 라운드가 오를수록 잔돈 조합이 조금 더 복잡해짐
  const minHundreds = 3;
  const maxHundreds = level >= 3 ? 89 : level >= 2 ? 69 : 45;
  const priceHundreds =
    minHundreds + Math.floor(Math.random() * (maxHundreds - minHundreds + 1));
  const price = priceHundreds * 100;

  const paidPool =
    price <= 1000 ? [2000, 5000] : price <= 4500 ? [5000, 10000] : [10000];
  const paid = paidPool[Math.floor(Math.random() * paidPool.length)];

  return {
    id,
    customerEmoji: customer.emoji,
    customerName: customer.name,
    itemEmoji: item.emoji,
    itemName: item.name,
    price,
    paid,
    change: paid - price,
  };
}

export default function CatCashier() {
  const [phase, setPhase] = useState<"title" | "play" | "over">("title");
  const [order, setOrder] = useState<Order>(INITIAL_ORDER);
  const [tray, setTray] = useState<TrayItem[]>([]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [served, setServed] = useState(0);
  const [combo, setCombo] = useState(0);
  const [feverLeft, setFeverLeft] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [feedback, setFeedback] = useState("");
  const [shake, setShake] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const feverRef = useRef(0);
  const orderIdRef = useRef(1);
  const uidRef = useRef(1);
  const soundOnRef = useRef(true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) setBest(Number(saved) || 0);
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const playTone = useCallback(
    (
      freq: number,
      duration = 0.08,
      type: OscillatorType = "triangle",
      gainPeak = 0.12,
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
        // 오디오 실패 무시
      }
    },
    [],
  );

  const saveBest = useCallback((val: number) => {
    setBest((prev) => {
      const next = Math.max(prev, val);
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const flashFeedback = useCallback((msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((cur) => (cur === msg ? "" : cur));
    }, 850);
  }, []);

  const triggerShake = useCallback(() => {
    setShake(true);
    window.setTimeout(() => setShake(false), 300);
  }, []);

  const nextOrder = useCallback((servedCount: number) => {
    const level = 1 + Math.floor(servedCount / 5);
    const id = orderIdRef.current++;
    setOrder(makeRandomOrder(id, level));
    setTray([]);
  }, []);

  const startGame = useCallback(() => {
    scoreRef.current = 0;
    comboRef.current = 0;
    feverRef.current = 0;
    setScore(0);
    setServed(0);
    setCombo(0);
    setFeverLeft(0);
    setTimeLeft(ROUND_SECONDS);
    setFeedback("");
    setTray([]);
    nextOrder(0);
    setPhase("play");
    playTone(587.33, 0.09, "triangle", 0.13);
  }, [nextOrder, playTone]);

  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          saveBest(scoreRef.current);
          setPhase("over");
          [523.25, 440, 329.63].forEach((f, idx) => {
            window.setTimeout(
              () => playTone(f, 0.13, "triangle", 0.12),
              idx * 75,
            );
          });
          return 0;
        }
        return prev - 1;
      });

      if (feverRef.current > 0) {
        feverRef.current -= 1;
        setFeverLeft(feverRef.current);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, saveBest, playTone]);

  const givenTotal = tray.reduce((sum, item) => sum + item.denom, 0);

  const addDenom = useCallback(
    (value: number) => {
      if (phase !== "play") return;
      const uid = uidRef.current++;
      setTray((prev) => [...prev, { denom: value, uid }]);
      playTone(value >= 1000 ? 740 : 880, 0.05, "sine", 0.08);
    },
    [phase, playTone],
  );

  const undoDenom = useCallback(() => {
    if (phase !== "play" || tray.length === 0) return;
    setTray((prev) => prev.slice(0, -1));
    playTone(420, 0.05, "triangle", 0.07);
  }, [phase, tray.length, playTone]);

  const clearTray = useCallback(() => {
    if (phase !== "play" || tray.length === 0) return;
    setTray([]);
    playTone(340, 0.06, "triangle", 0.07);
  }, [phase, tray.length, playTone]);

  const submitChange = useCallback(() => {
    if (phase !== "play") return;

    if (givenTotal !== order.change) {
      comboRef.current = 0;
      feverRef.current = 0;
      setCombo(0);
      setFeverLeft(0);
      scoreRef.current = Math.max(0, scoreRef.current - 20);
      setScore(scoreRef.current);
      triggerShake();
      flashFeedback(
        givenTotal < order.change
          ? `부족해요! (${(order.change - givenTotal).toLocaleString()}원 더)`
          : `너무 많이 줬어요! (${(givenTotal - order.change).toLocaleString()}원 초과)`,
      );
      playTone(185, 0.16, "sawtooth", 0.11);
      return;
    }

    const nextCombo = comboRef.current + 1;
    comboRef.current = nextCombo;
    setCombo(nextCombo);

    let startedFever = false;
    if (nextCombo >= 5 && feverRef.current === 0) {
      feverRef.current = FEVER_SECONDS;
      setFeverLeft(FEVER_SECONDS);
      startedFever = true;
    }

    const mult = feverRef.current > 0 ? 2 : 1;
    const gained = (50 + (nextCombo - 1) * 15) * mult;
    scoreRef.current += gained;
    setScore(scoreRef.current);

    const nextServed = served + 1;
    setServed(nextServed);

    if (startedFever) {
      flashFeedback(`🔥 5콤보 피버! +${gained}`);
      [783.99, 1046.5, 1318.5].forEach((f, idx) => {
        window.setTimeout(() => playTone(f, 0.1, "sine", 0.13), idx * 55);
      });
    } else {
      flashFeedback(
        mult > 1 ? `🔥 피버 계산 완료! +${gained}` : `정확해요! +${gained}`,
      );
      [659.25, 987.77].forEach((f, idx) => {
        window.setTimeout(() => playTone(f, 0.08, "triangle", 0.12), idx * 50);
      });
    }

    nextOrder(nextServed);
  }, [
    phase,
    givenTotal,
    order.change,
    served,
    triggerShake,
    flashFeedback,
    playTone,
    nextOrder,
  ]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-3 py-2 sm:gap-3 sm:p-4 select-none">
      {/* 상단 HUD */}
      <div className="flex items-center justify-between rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-bold text-slate-800 shadow-xs">
        <span>⏱️ {timeLeft}s</span>
        <span className="text-base text-indigo-600">💰 {score}점</span>
        <span>👑 {best}</span>
        <button
          type="button"
          onClick={() => setSoundOn((prev) => !prev)}
          className="rounded-lg bg-white px-2 py-1 text-xs font-extrabold text-slate-700 shadow-2xs touch-manipulation"
        >
          {soundOn ? "🔊 ON" : "🔇 OFF"}
        </button>
      </div>

      {/* 계산대 카드 */}
      <div
        className={`relative flex flex-col gap-3 rounded-3xl border-2 bg-gradient-to-b from-amber-50 via-white to-orange-50 p-3.5 shadow-md transition-transform ${
          feverLeft > 0
            ? "border-rose-500 ring-4 ring-rose-300/75"
            : "border-slate-900/15"
        } ${shake ? "translate-x-1 -rotate-[0.6deg]" : ""}`}
      >
        {/* 손님 & 물건 정보 */}
        <div className="flex items-center justify-between rounded-2xl bg-amber-100/70 px-3 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-3xl shadow-2xs">
              {order.customerEmoji}
            </span>
            <div>
              <div className="text-xs font-black text-slate-800">
                {order.customerName} 손님 {combo >= 2 ? `· 🔥 ${combo}x` : ""}
              </div>
              <div className="text-sm font-extrabold text-slate-900">
                {order.itemEmoji} {order.itemName}
              </div>
            </div>
          </div>
          {feverLeft > 0 ? (
            <span className="animate-pulse rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-black text-white">
              FEVER {feverLeft}s
            </span>
          ) : (
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 shadow-2xs">
              {served + 1}번째 손님
            </span>
          )}
        </div>

        {/* 영수증 금액 영역 */}
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl border border-slate-900/10 bg-white py-2.5">
            <div className="text-[11px] font-bold text-slate-500">
              물건 가격
            </div>
            <div className="text-lg font-black text-slate-900">
              {order.price.toLocaleString()}원
            </div>
          </div>
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 py-2.5">
            <div className="text-[11px] font-bold text-indigo-600">
              손님이 낸 돈
            </div>
            <div className="text-lg font-black text-indigo-700">
              {order.paid.toLocaleString()}원
            </div>
          </div>
        </div>

        {/* 현재 올려둔 거스름돈 트레이 */}
        <div className="rounded-2xl border border-dashed border-amber-400 bg-amber-50/60 px-3 py-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-amber-900">
              내어줄 거스름돈
            </span>
            <span className="text-lg font-black text-pink-600">
              {givenTotal.toLocaleString()}원
            </span>
          </div>
          <div className="mt-1.5 flex min-h-8 flex-wrap gap-1">
            {tray.length === 0 ? (
              <span className="text-xs font-medium text-slate-400">
                아래 지폐·동전을 눌러 거스름돈을 올려주세요
              </span>
            ) : (
              tray.map((t) => (
                <span
                  key={t.uid}
                  className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-black text-slate-800 shadow-2xs border border-slate-900/10"
                >
                  {t.denom.toLocaleString()}
                </span>
              ))
            )}
          </div>
        </div>

        {/* 피드백 문구 */}
        <div className="h-5 text-center text-xs font-extrabold text-rose-600">
          {feedback}
        </div>

        {/* 지폐 · 동전 버튼 */}
        <div className="grid grid-cols-2 gap-2">
          {DENOMS.map((d) => (
            <button
              key={d.value}
              type="button"
              disabled={phase !== "play"}
              onClick={() => addDenom(d.value)}
              className={`rounded-2xl border-2 py-3 text-sm font-black shadow-2xs transition active:scale-95 touch-manipulation ${d.color}`}
            >
              + {d.label}
            </button>
          ))}
        </div>

        {/* 액션 버튼 */}
        <div className="grid grid-cols-3 gap-2 pt-0.5">
          <button
            type="button"
            disabled={phase !== "play" || tray.length === 0}
            onClick={undoDenom}
            className="rounded-2xl bg-slate-100 py-3 text-xs font-extrabold text-slate-700 hover:bg-slate-200 disabled:opacity-45 touch-manipulation"
          >
            ↩ 취소
          </button>
          <button
            type="button"
            disabled={phase !== "play" || tray.length === 0}
            onClick={clearTray}
            className="rounded-2xl bg-slate-100 py-3 text-xs font-extrabold text-slate-700 hover:bg-slate-200 disabled:opacity-45 touch-manipulation"
          >
            비우기
          </button>
          <button
            type="button"
            disabled={phase !== "play"}
            onClick={submitChange}
            className="rounded-2xl bg-pink-500 py-3 text-sm font-black text-white shadow-sm hover:bg-pink-600 active:scale-95 disabled:opacity-50 touch-manipulation"
          >
            주기!
          </button>
        </div>

        {/* 시작 / 종료 오버레이 */}
        {phase !== "play" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-3xl bg-slate-900/78 p-5 text-center text-white backdrop-blur-[2px]">
            <div className="text-xl font-extrabold">
              {phase === "title" ? "🐱 냥 젤리 계산대" : "영업 종료!"}
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-slate-200">
              {phase === "title"
                ? "60초 동안 손님 냥이가 낸 돈에서 물건 가격을 빼고 정확한 거스름돈을 내어주세요!"
                : `최종 점수: ${score}점 · 응대한 손님: ${served}명 · 최고 기록: ${best}점`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="rounded-2xl bg-amber-400 px-6 py-3 text-sm font-black text-slate-950 shadow-md hover:bg-amber-300 touch-manipulation"
            >
              {phase === "title" ? "▶ 계산대 오픈" : "↻ 다시 영업하기"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
