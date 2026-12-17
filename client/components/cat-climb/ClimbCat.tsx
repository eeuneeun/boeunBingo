"use client";

import { Jua, Press_Start_2P } from "next/font/google";
import { useEffect, useRef, useState } from "react";
import { createClimbEngine } from "@/lib/cat-climb/engine";
import { CAT_SKINS } from "@/lib/cat-climb/sprites";
import type {
  ClimbEngine,
  Hud,
  OverResult,
  Phase,
  SaveData,
} from "@/lib/cat-climb/types";
import ClimbPixelCat from "./ClimbPixelCat";
import "./cat-climb.css";

// 한글이 들어 있는 글꼴이라 preload는 끄고, 필요한 글자만 내려받게 한다.
const jua = Jua({
  weight: "400",
  display: "swap",
  preload: false,
  variable: "--cc-font",
});
const press = Press_Start_2P({
  weight: "400",
  display: "swap",
  preload: false,
  variable: "--cc-font-px",
});

const EMPTY_SAVE: SaveData = {
  bestFloor: 0,
  coins: 0,
  unlockedSkins: ["cheese"],
  selectedSkin: "cheese",
};
const EMPTY_HUD: Hud = {
  floor: 0,
  coins: 0,
  best: 0,
  combo: 0,
  fever: false,
  shield: false,
  magnet: 0,
};

export default function CatClimb() {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ClimbEngine | null>(null);

  const [phase, setPhase] = useState<Phase>("title");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [save, setSave] = useState<SaveData>(EMPTY_SAVE);
  const [result, setResult] = useState<OverResult | null>(null);
  const [toast, setToast] = useState("");
  const [muted, setMuted] = useState(false);
  const [pressed, setPressed] = useState<"turn" | "climb" | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;

    let toastTimer: ReturnType<typeof setTimeout> | undefined;
    const engine = createClimbEngine(
      canvas,
      box,
      {
        onPhase: setPhase,
        onHud: setHud,
        onSave: setSave,
        onOver: setResult,
        onToast: (msg: string) => {
          setToast(msg);
          clearTimeout(toastTimer);
          toastTimer = setTimeout(() => setToast(""), 1600);
        },
        // 체력 게이지는 매 프레임 바뀌어서 React state 대신 DOM을 직접 갱신한다.
        onStamina: (pct: number, danger: boolean, fever: boolean) => {
          const el = fillRef.current;
          if (!el) return;
          el.style.width = `${pct}%`;
          el.classList.toggle("cc-danger", danger);
          el.classList.toggle("cc-fever", fever);
        },
      },
      { fontFamily: jua.style.fontFamily },
    );
    engineRef.current = engine;

    const isTurn = (k: string) => k === "arrowleft" || k === "a" || k === "z";
    const isClimb = (k: string) =>
      k === "arrowright" || k === "d" || k === "x" || k === " ";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (engine.getPhase() === "play") {
        if (isTurn(k) || isClimb(k)) {
          e.preventDefault();
          setPressed(isTurn(k) ? "turn" : "climb");
          engine.step(isTurn(k));
        }
        return;
      }
      // 버튼에 포커스가 있을 때는 그 버튼이 직접 처리한다 (두 번 시작되는 것을 막는다)
      if (
        (k === "enter" || k === " ") &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        engine.start();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (isTurn(k) || isClimb(k)) setPressed(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      clearTimeout(toastTimer);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const press_ = (turn: boolean) => (e: React.PointerEvent) => {
    e.preventDefault();
    setPressed(turn ? "turn" : "climb");
    engineRef.current?.step(turn);
  };
  const release = () => setPressed(null);

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
  };

  const comboVisible = hud.combo >= 2 || hud.fever;

  return (
    <div className={`cc-root ${jua.variable} ${press.variable}`}>
      <div className="cc-wrap">
        {/* 위쪽 점수판 */}
        <div className="cc-hud">
          <div className="cc-hudRow">
            <div className="cc-pill" title="보유 생선 코인">
              <span aria-hidden="true">🐟</span>
              <span>{hud.coins}</span>
            </div>

            <div className="cc-floor">
              <div className="cc-floorNum">{hud.floor}층</div>
              <div
                className={`cc-combo${comboVisible ? " visible" : ""}${hud.fever ? " fever" : ""}`}
              >
                {hud.fever
                  ? `🔥 FEVER x${hud.combo} 🔥`
                  : `COMBO x${hud.combo}`}
              </div>
            </div>

            <div className="cc-hudRight">
              <div className="cc-pill" title="최고 기록">
                <span aria-hidden="true">👑</span>
                <span>{hud.best}</span>
              </div>
              <button
                type="button"
                className="cc-pill cc-btn cc-soundBtn"
                onClick={toggleSound}
                aria-label={muted ? "소리 켜기" : "소리 끄기"}
                aria-pressed={muted}
              >
                {muted ? "🔇" : "🔊"}
              </button>
            </div>
          </div>

          <div className="cc-stamina" role="img" aria-label="체력 게이지">
            <div ref={fillRef} className="cc-fill" />
          </div>

          <div className="cc-buffs">
            {hud.shield && <div className="cc-chip">🛡️ 보호막 활성</div>}
            {hud.magnet > 0 && (
              <div className="cc-chip">🧲 자석 {hud.magnet}s</div>
            )}
          </div>
        </div>

        <div className={`cc-toast${toast ? " show" : ""}`} role="status">
          {toast}
        </div>

        {/* 게임 화면 */}
        <div ref={boxRef} className="cc-canvasBox">
          <canvas
            ref={canvasRef}
            className="cc-canvas"
            role="img"
            aria-label="올라간다 냥 게임 화면"
          />
        </div>

        {/* 아래쪽 두 버튼 */}
        <div className="cc-controls">
          <button
            type="button"
            className={`cc-btn cc-ctrl cc-turn${pressed === "turn" ? " pressed" : ""}`}
            onPointerDown={press_(true)}
            onPointerUp={release}
            onPointerLeave={release}
            onPointerCancel={release}
          >
            <span>🔄 방향 전환</span>
            <span className="cc-key">← / A / Z</span>
          </button>
          <button
            type="button"
            className={`cc-btn cc-ctrl cc-climb${pressed === "climb" ? " pressed" : ""}`}
            onPointerDown={press_(false)}
            onPointerUp={release}
            onPointerLeave={release}
            onPointerCancel={release}
          >
            <span>🐾 오르기</span>
            <span className="cc-key">→ / D / X / SPACE</span>
          </button>
        </div>

        {/* 시작 화면 + 스킨 고르기 */}
        {phase === "title" && (
          <div className="cc-overlay">
            <div
              className="cc-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cc-t"
            >
              <h1 id="cc-t" className="cc-title">
                올라간다 냥!
              </h1>
              <p className="cc-sub">통통 튀는 아기 고양이의 무한 계단 모험</p>

              <div className="cc-shopHead">
                🐱 고양이 친구 선택 (🐟 <span>{save.coins}</span>)
              </div>
              <div className="cc-skins">
                {CAT_SKINS.map((skin) => {
                  const unlocked = save.unlockedSkins.includes(skin.id);
                  const selected = save.selectedSkin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      className={`cc-skin${selected ? " selected" : ""}${unlocked ? "" : " locked"}`}
                      aria-pressed={selected}
                      onClick={() => engineRef.current?.chooseSkin(skin.id)}
                    >
                      <ClimbPixelCat skin={skin} />
                      <span className="cc-skinName">{skin.name}</span>
                      <span className="cc-skinPrice">
                        {selected
                          ? "선택됨"
                          : unlocked
                            ? "보유중"
                            : `🐟 ${skin.price}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="cc-btn cc-start"
                onClick={() => engineRef.current?.start()}
              >
                ▶ 게임 시작
              </button>

              <div className="cc-guide">
                <span className="cc-guidePill">🪵 일반</span>
                <span className="cc-guidePill">💔 금간계단</span>
                <span className="cc-guidePill">🌀 스프링</span>
                <span className="cc-guidePill">❄️ 얼음(+점수)</span>
                <span className="cc-guidePill">☁️ 황금구름</span>
              </div>
            </div>
          </div>
        )}

        {/* 게임 오버 */}
        {phase === "over" && result && (
          <div className="cc-overlay">
            <div
              className="cc-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cc-o"
            >
              {result.fresh && <div className="cc-record">🎉 신기록 달성!</div>}
              <h2 id="cc-o" className="cc-overTitle">
                아이쿠, 미끄러졌다 냥!
              </h2>
              <ClimbPixelCat
                skin={
                  CAT_SKINS.find((s) => s.id === save.selectedSkin) ??
                  CAT_SKINS[0]
                }
                dizzy
              />

              <div className="cc-stats">
                <div className="cc-stat">
                  <span className="cc-statLabel">도달한 높이</span>
                  <span className="cc-statVal">{result.floor}층</span>
                </div>
                <div className="cc-stat">
                  <span className="cc-statLabel">최고 기록</span>
                  <span className="cc-statVal">{result.best}층</span>
                </div>
                <div className="cc-stat">
                  <span className="cc-statLabel">획득한 생선</span>
                  <span className="cc-statVal">+{result.coins} 🐟</span>
                </div>
                <div className="cc-stat">
                  <span className="cc-statLabel">최대 콤보</span>
                  <span className="cc-statVal">{result.maxCombo}</span>
                </div>
              </div>

              <div className="cc-overBtns">
                <button
                  type="button"
                  className="cc-btn cc-home"
                  onClick={() => engineRef.current?.toTitle()}
                >
                  🏠 스킨
                </button>
                <button
                  type="button"
                  className="cc-btn cc-retry"
                  onClick={() => engineRef.current?.start()}
                >
                  ↻ 다시 하기
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
