"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Suit = "♠" | "♥" | "♦" | "♣";
type Rank =
  | "A"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10"
  | "J"
  | "Q"
  | "K";
type RoundPhase = "betting" | "player_turn" | "settled";

interface Card {
  suit: Suit;
  rank: Rank;
}

interface ToastState {
  id: number;
  text: string;
  tone: "win" | "lose" | "info";
}

const SUITS: Suit[] = ["♠", "♥", "♦", "♣"];
const RANKS: Rank[] = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];

const CHIPS_STORAGE_KEY = "cat_blackjack_chips_v1";
const BEST_STORAGE_KEY = "cat_blackjack_best_v1";
const GUIDE_STORAGE_KEY = "cat_blackjack_hide_guide_v1";

function createOrderedDeck(decks = 4): Card[] {
  const deck: Card[] = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push({ suit, rank });
      }
    }
  }
  return deck;
}

function randomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
    let value = 0;
    do {
      window.crypto.getRandomValues(arr);
      value = arr[0];
    } while (value >= limit);
    return value % maxExclusive;
  }
  return 0;
}

function shuffleDeck(cards: Card[]): Card[] {
  const deck = [...cards];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cardValue(rank: Rank): number {
  if (rank === "A") return 11;
  if (rank === "K" || rank === "Q" || rank === "J") return 10;
  return Number(rank);
}

function evaluateHand(hand: Card[]): {
  total: number;
  isSoft: boolean;
  isBlackjack: boolean;
} {
  let total = 0;
  let aces = 0;
  for (const card of hand) {
    total += cardValue(card.rank);
    if (card.rank === "A") aces += 1;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  const isSoft = aces > 0 && total <= 21;
  const isBlackjack = hand.length === 2 && total === 21;
  return { total, isSoft, isBlackjack };
}

export default function CatBlackjackGame() {
  const [deck, setDeck] = useState<Card[]>(() => createOrderedDeck(4));
  const [playerHand, setPlayerHand] = useState<Card[]>([]);
  const [dealerHand, setDealerHand] = useState<Card[]>([]);
  const [phase, setPhase] = useState<RoundPhase>("betting");
  const [bet, setBet] = useState(100);
  const [chips, setChips] = useState(1000);
  const [bestChips, setBestChips] = useState(1000);
  const [streak, setStreak] = useState(0);
  const [outcomeText, setOutcomeText] = useState(
    "베팅 금액을 고르고 딜을 시작하세요.",
  );
  const [toast, setToast] = useState<ToastState | null>(null);

  const [showGuide, setShowGuide] = useState(false);
  const [hideGuideAgain, setHideGuideAgain] = useState(false);
  const [pausedByGuide, setPausedByGuide] = useState(false);

  const toastSeqRef = useRef(1);
  const toastTimerRef = useRef<number | null>(null);

  const pushToast = useCallback(
    (text: string, tone: ToastState["tone"] = "info") => {
      const id = toastSeqRef.current++;
      setToast({ id, text, tone });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 1500);
    },
    [],
  );

  useEffect(() => {
    setDeck((prev) => shuffleDeck(prev));

    try {
      const savedChips = Number(
        window.localStorage.getItem(CHIPS_STORAGE_KEY) ?? "1000",
      );
      const savedBest = Number(
        window.localStorage.getItem(BEST_STORAGE_KEY) ?? "1000",
      );
      if (Number.isFinite(savedChips) && savedChips >= 100) {
        setChips(savedChips);
      }
      if (Number.isFinite(savedBest) && savedBest >= 1000) {
        setBestChips(savedBest);
      }
      if (window.localStorage.getItem(GUIDE_STORAGE_KEY) !== "1") {
        setShowGuide(true);
      }
    } catch {
      setShowGuide(true);
    }

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const persistBankroll = useCallback((nextChips: number) => {
    setChips(nextChips);
    setBestChips((prevBest) => {
      const updated = Math.max(prevBest, nextChips);
      try {
        window.localStorage.setItem(CHIPS_STORAGE_KEY, String(nextChips));
        window.localStorage.setItem(BEST_STORAGE_KEY, String(updated));
      } catch {
        // ignore storage errors
      }
      return updated;
    });
  }, []);

  const drawFromDeck = useCallback((source: Card[], count: number) => {
    let working =
      source.length < count + 8
        ? shuffleDeck(createOrderedDeck(4))
        : [...source];
    const drawn = working.slice(0, count);
    working = working.slice(count);
    return { drawn, nextDeck: working };
  }, []);

  const settleDealerTurn = useCallback(
    (
      currentDeck: Card[],
      currentPlayer: Card[],
      currentDealer: Card[],
      activeBet: number,
    ) => {
      let workingDeck = [...currentDeck];
      const workingDealer = [...currentDealer];

      while (evaluateHand(workingDealer).total < 17) {
        const { drawn, nextDeck } = drawFromDeck(workingDeck, 1);
        workingDeck = nextDeck;
        workingDealer.push(drawn[0]);
      }

      const playerEval = evaluateHand(currentPlayer);
      const dealerEval = evaluateHand(workingDealer);

      setDealerHand(workingDealer);
      setDeck(workingDeck);
      setPhase("settled");

      if (playerEval.total > 21) {
        setStreak(0);
        setOutcomeText(
          `버스트! (${playerEval.total}) 딜러 ${dealerEval.total}`,
        );
        pushToast(`-${activeBet} 칩 · 버스트`, "lose");
        return;
      }

      if (dealerEval.total > 21 || playerEval.total > dealerEval.total) {
        const payout = activeBet * 2;
        const nextChips = chips + payout;
        persistBankroll(nextChips);
        setStreak((s) => s + 1);
        setOutcomeText(
          `승리! 내 ${playerEval.total} vs 딜러 ${dealerEval.total}`,
        );
        pushToast(`+${payout} 칩 정산!`, "win");
      } else if (playerEval.total < dealerEval.total) {
        setStreak(0);
        setOutcomeText(
          `패배! 내 ${playerEval.total} vs 딜러 ${dealerEval.total}`,
        );
        pushToast("딜러 승리", "lose");
      } else {
        const nextChips = chips + activeBet;
        persistBankroll(nextChips);
        setOutcomeText(`푸시(무승부)! ${playerEval.total}점`);
        pushToast("베팅 칩 반환", "info");
      }
    },
    [chips, drawFromDeck, persistBankroll, pushToast],
  );

  const dealRound = useCallback(() => {
    if (pausedByGuide) return;
    const effectiveBet = chips < 50 ? 100 : Math.min(bet, chips);
    const startingBankroll = chips < 50 ? 1000 : chips;
    const wager = Math.min(effectiveBet, startingBankroll);

    const afterBetBankroll = startingBankroll - wager;
    setBet(wager);
    persistBankroll(afterBetBankroll);

    const { drawn, nextDeck } = drawFromDeck(deck, 4);
    const pHand = [drawn[0], drawn[2]];
    const dHand = [drawn[1], drawn[3]];

    setDeck(nextDeck);
    setPlayerHand(pHand);
    setDealerHand(dHand);

    const pEval = evaluateHand(pHand);
    const dEval = evaluateHand(dHand);

    if (pEval.isBlackjack) {
      if (dEval.isBlackjack) {
        persistBankroll(afterBetBankroll + wager);
        setPhase("settled");
        setOutcomeText("더블 블랙잭! 푸시 처리되었습니다.");
        pushToast("무승부 · 칩 반환", "info");
      } else {
        const bjPayout = Math.floor(wager * 2.5);
        persistBankroll(afterBetBankroll + bjPayout);
        setStreak((s) => s + 1);
        setPhase("settled");
        setOutcomeText("냥냥 블랙잭! 2.5배 지급!");
        pushToast(`+${bjPayout} 칩 블랙잭!`, "win");
      }
      return;
    }

    setPhase("player_turn");
    setOutcomeText("히트(H), 스탠드(S), 또는 더블다운(D)을 선택하세요.");
  }, [
    bet,
    chips,
    deck,
    drawFromDeck,
    pausedByGuide,
    persistBankroll,
    pushToast,
  ]);

  const handleHit = useCallback(() => {
    if (phase !== "player_turn" || pausedByGuide) return;
    const { drawn, nextDeck } = drawFromDeck(deck, 1);
    const nextPlayer = [...playerHand, drawn[0]];
    setDeck(nextDeck);
    setPlayerHand(nextPlayer);

    const evalResult = evaluateHand(nextPlayer);
    if (evalResult.total > 21) {
      setStreak(0);
      setPhase("settled");
      setOutcomeText(`버스트! (${evalResult.total})`);
      pushToast(`-${bet} 칩 · 버스트`, "lose");
    } else if (evalResult.total === 21) {
      settleDealerTurn(nextDeck, nextPlayer, dealerHand, bet);
    }
  }, [
    bet,
    dealerHand,
    deck,
    drawFromDeck,
    pausedByGuide,
    phase,
    playerHand,
    pushToast,
    settleDealerTurn,
  ]);

  const handleStand = useCallback(() => {
    if (phase !== "player_turn" || pausedByGuide) return;
    settleDealerTurn(deck, playerHand, dealerHand, bet);
  }, [
    bet,
    dealerHand,
    deck,
    pausedByGuide,
    phase,
    playerHand,
    settleDealerTurn,
  ]);

  const handleDoubleDown = useCallback(() => {
    if (
      phase !== "player_turn" ||
      pausedByGuide ||
      playerHand.length !== 2 ||
      chips < bet
    ) {
      return;
    }
    const doubledBet = bet * 2;
    const nextBankroll = chips - bet;
    persistBankroll(nextBankroll);
    setBet(doubledBet);

    const { drawn, nextDeck } = drawFromDeck(deck, 1);
    const nextPlayer = [...playerHand, drawn[0]];
    setDeck(nextDeck);
    setPlayerHand(nextPlayer);

    settleDealerTurn(nextDeck, nextPlayer, dealerHand, doubledBet);
  }, [
    bet,
    chips,
    dealerHand,
    deck,
    drawFromDeck,
    pausedByGuide,
    persistBankroll,
    phase,
    playerHand,
    settleDealerTurn,
  ]);

  const openGuide = useCallback(() => {
    if (phase === "player_turn") setPausedByGuide(true);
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
      const k = e.key.toLowerCase();
      if (phase === "betting" || phase === "settled") {
        if (e.code === "Space" || e.key === "Enter") {
          e.preventDefault();
          dealRound();
        }
        return;
      }
      if (k === "h") {
        e.preventDefault();
        handleHit();
      } else if (k === "s") {
        e.preventDefault();
        handleStand();
      } else if (k === "d") {
        e.preventDefault();
        handleDoubleDown();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dealRound, handleDoubleDown, handleHit, handleStand, phase, showGuide]);

  const playerTotal = useMemo(
    () => evaluateHand(playerHand).total,
    [playerHand],
  );
  const dealerTotal = useMemo(() => {
    if (phase === "player_turn" && dealerHand.length > 0) {
      return evaluateHand([dealerHand[0]]).total;
    }
    return evaluateHand(dealerHand).total;
  }, [dealerHand, phase]);

  const hintText = useMemo(() => {
    if (phase !== "player_turn") return "추천: 100~200 칩 베팅으로 시작";
    if (playerTotal <= 11) return "추천: HIT (버스트 위험 없음)";
    if (playerTotal >= 17) return "추천: STAND (높은 합계)";
    return dealerTotal >= 7
      ? "추천: HIT (딜러 강한 패)"
      : "추천: STAND (딜러 약한 패)";
  }, [dealerTotal, phase, playerTotal]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-black px-3 py-2 text-white select-none">
      <header className="mx-auto flex h-[64px] w-full max-w-md shrink-0 items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 px-3.5 text-sm font-bold sm:h-[76px] sm:text-base">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-[#6D3DF5]/25 px-2.5 py-1 text-[#D6C8FF]">
            츄르 21
          </span>
          <span className="font-mono text-amber-300">{chips} 칩</span>
          {streak > 0 && <span className="text-[#FF7AB8]">{streak}연승</span>}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openGuide}
            className="rounded-lg border border-slate-700 px-3 py-1 text-sm font-bold text-slate-100 hover:bg-slate-800"
          >
            룰
          </button>
          <span className="hidden rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs text-emerald-300 sm:inline-block">
            BEST {bestChips}
          </span>
        </div>
      </header>

      <main className="mx-auto mt-2 flex min-h-0 w-full max-w-md flex-1 flex-col justify-between gap-2 rounded-3xl border-2 border-[#6D3DF5]/65 bg-slate-950 p-3.5">
        <div className="relative rounded-2xl border border-[#6D3DF5]/40 bg-[#6D3DF5]/12 px-3 py-2 text-center text-xs font-extrabold text-[#EFE9FF] sm:text-sm">
          {pausedByGuide ? "룰 확인 중 (일시정지)" : outcomeText}
          {toast && (
            <div
              role="status"
              className={[
                "pointer-events-none absolute top-full left-1/2 z-30 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-full border px-3.5 py-1 text-xs font-black",
                toast.tone === "win"
                  ? "border-amber-300 bg-amber-400/20 text-amber-200"
                  : toast.tone === "lose"
                    ? "border-rose-400 bg-rose-600/30 text-rose-100"
                    : "border-cyan-300 bg-cyan-500/20 text-cyan-100",
              ].join(" ")}
            >
              {toast.text}
            </div>
          )}
        </div>

        {/* 딜러 핸드 */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <span>딜러 냥</span>
            <span className="font-mono text-cyan-300">
              합계 {dealerHand.length > 0 ? dealerTotal : "-"}
            </span>
          </div>
          <div className="mt-2 flex min-h-[76px] items-center gap-2">
            {dealerHand.map((card, idx) => {
              const hidden = phase === "player_turn" && idx === 1;
              const isRed = card.suit === "♥" || card.suit === "♦";
              return (
                <div
                  key={`${card.suit}-${card.rank}-${idx}`}
                  className={[
                    "flex h-[74px] w-14 flex-col justify-between rounded-xl border-2 p-1.5 font-black",
                    hidden
                      ? "border-[#C4B2FF] bg-[#6D3DF5] text-white"
                      : "border-slate-200 bg-white text-slate-950",
                  ].join(" ")}
                >
                  {hidden ? (
                    <div className="flex h-full items-center justify-center text-lg">
                      🐱
                    </div>
                  ) : (
                    <>
                      <span
                        className={isRed ? "text-rose-600" : "text-slate-900"}
                      >
                        {card.rank}
                      </span>
                      <span
                        className={`self-end text-base ${isRed ? "text-rose-600" : "text-slate-900"}`}
                      >
                        {card.suit}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 플레이어 핸드 */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <span>내 핸드 (베팅 {bet})</span>
            <span className="font-mono text-amber-300">
              합계 {playerHand.length > 0 ? playerTotal : "-"}
            </span>
          </div>
          <div className="mt-2 flex min-h-[76px] items-center gap-2">
            {playerHand.map((card, idx) => {
              const isRed = card.suit === "♥" || card.suit === "♦";
              return (
                <div
                  key={`${card.suit}-${card.rank}-${idx}`}
                  className="flex h-[74px] w-14 flex-col justify-between rounded-xl border-2 border-amber-200 bg-white p-1.5 font-black text-slate-950"
                >
                  <span className={isRed ? "text-rose-600" : "text-slate-900"}>
                    {card.rank}
                  </span>
                  <span
                    className={`self-end text-base ${isRed ? "text-rose-600" : "text-slate-900"}`}
                  >
                    {card.suit}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs font-semibold text-[#FF9BC9]">
            {hintText}
          </p>
        </section>

        {/* 컨트롤 영역 */}
        <div className="space-y-2">
          {(phase === "betting" || phase === "settled") && (
            <>
              <div className="grid grid-cols-3 gap-1.5">
                {[50, 100, 250].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setBet(amount)}
                    className={[
                      "rounded-xl border py-2 text-xs font-black transition",
                      bet === amount
                        ? "border-amber-300 bg-[#FF3D9A] text-white"
                        : "border-slate-700 bg-slate-900 text-slate-200",
                    ].join(" ")}
                  >
                    {amount} 칩
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={dealRound}
                className="w-full rounded-2xl bg-[#6D3DF5] py-3 text-sm font-black text-white hover:bg-[#5b2ee0]"
              >
                {phase === "betting"
                  ? "▶ 카드 받기 (Space)"
                  : "↻ 다음 라운드 (Space)"}
              </button>
            </>
          )}

          {phase === "player_turn" && (
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={handleHit}
                className="rounded-xl bg-[#6D3DF5] py-3 text-xs font-black text-white hover:bg-[#5b2ee0]"
              >
                HIT (H)
              </button>
              <button
                type="button"
                onClick={handleStand}
                className="rounded-xl bg-[#FF3D9A] py-3 text-xs font-black text-white hover:bg-[#e32e86]"
              >
                STAND (S)
              </button>
              <button
                type="button"
                disabled={playerHand.length !== 2 || chips < bet}
                onClick={handleDoubleDown}
                className="rounded-xl border border-amber-300/70 bg-slate-900 py-3 text-xs font-black text-amber-300 disabled:opacity-40"
              >
                DOUBLE (D)
              </button>
            </div>
          )}
        </div>
      </main>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="blackjack-guide-title"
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
            <h2
              id="blackjack-guide-title"
              className="mt-2.5 text-2xl font-black"
            >
              냥냥 츄르 21
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-200">
              <li>
                <strong className="text-white">목표:</strong> 21을 넘지 않으면서
                딜러보다 높은 합계를 만드세요.
              </li>
              <li>
                <strong className="text-cyan-300">조작:</strong>{" "}
                <span className="font-mono">H</span>
                (히트), <span className="font-mono">S</span>(스탠드),{" "}
                <span className="font-mono">D</span>(더블다운),{" "}
                <span className="font-mono">Space</span>
                (딜/재시작).
              </li>
              <li>
                <strong className="text-amber-300">배당:</strong> 블랙잭 2.5배,
                일반 승리 2배, 동점 푸시 반환.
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
