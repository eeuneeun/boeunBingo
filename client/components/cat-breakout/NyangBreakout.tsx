"use client";

import { useEffect, useRef, useState } from "react";
import { BUFF_INFO, ITEM_INFO } from "@/lib/cat-breakout/data";
import { createBreakoutEngine } from "@/lib/cat-breakout/engine";
import type {
  BreakoutEngine,
  Bests,
  Hud,
  ItemKind,
  Mode,
  OverResult,
  Phase,
} from "@/lib/cat-breakout/types";
import "./NyangBreakout.css";

const EMPTY_HUD: Hud = {
  score: 0,
  best: 0,
  level: 1,
  lives: 3,
  maxLives: 3,
  mult: 1,
  buffs: [],
};
const MODES: { id: Mode; name: string; desc: string }[] = [
  { id: "easy", name: "느긋하게", desc: "목숨 5개 · 공이 천천히" },
  { id: "hard", name: "도전", desc: "목숨 3개 · 오이 조심!" },
];

export default function NyangBreakout() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BreakoutEngine | null>(null);

  const [phase, setPhase] = useState<Phase>("title");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [bests, setBests] = useState<Bests>({ easy: 0, hard: 0 });
  const [result, setResult] = useState<OverResult | null>(null);
  const [mode, setMode] = useState<Mode>("easy");
  const [muted, setMuted] = useState(false);

  // 키보드에서 읽을 수 있게 최신 값을 ref에도 담아 둔다
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createBreakoutEngine(canvas, {
      onPhase: setPhase,
      onHud: setHud,
      onBests: setBests,
      onOver: setResult,
    });
    engineRef.current = engine;

    const keys = { l: false, r: false };
    const isLeft = (k: string) => k === "arrowleft" || k === "a";
    const isRight = (k: string) => k === "arrowright" || k === "d";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const phaseNow = engine.getPhase();
      if (isLeft(k) || isRight(k)) {
        if (phaseNow === "play") e.preventDefault();
        if (isLeft(k)) keys.l = true;
        else keys.r = true;
        engine.setKeys(keys.l, keys.r);
        return;
      }
      if (k === "p" || k === "escape") {
        if (phaseNow === "play") engine.pause();
        else if (phaseNow === "pause") engine.resume();
        return;
      }
      if ((k === " " || k === "enter") && !e.repeat) {
        // 버튼에 포커스가 있으면 그 버튼이 직접 처리한다
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        if (phaseNow === "play") engine.launch();
        else if (phaseNow === "title") engine.start(modeRef.current);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (isLeft(k)) keys.l = false;
      if (isRight(k)) keys.r = false;
      engine.setKeys(keys.l, keys.r);
    };
    // 다른 탭으로 가면 자동으로 멈춘다
    const onHide = () => {
      if (document.hidden) engine.pause();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("visibilitychange", onHide);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const ratioOf = (e: React.PointerEvent) => {
    const r = canvasRef.current?.getBoundingClientRect();
    return r && r.width > 0 ? (e.clientX - r.left) / r.width : 0.5;
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
  };

  const hearts = Array.from({ length: hud.maxLives }, (_, i) =>
    i < hud.lives ? "♥" : "♡",
  ).join("");
  const playing = phase === "play";

  return (
    <div className="bo-root">
      <header className="bo-head">
        <h1 className="bo-title">냥 벽돌깨기</h1>
        <p className="bo-sub">털실 공을 튕겨 벽돌을 모두 깨 보세요</p>
      </header>

      <div className="bo-hud" aria-label="점수판">
        <div className="bo-stat">
          <span className="bo-label">점수</span>
          <span className="bo-val">{hud.score}</span>
        </div>
        <div className="bo-stat">
          <span className="bo-label">최고</span>
          <span className="bo-val">{hud.best}</span>
        </div>
        <div className="bo-stat">
          <span className="bo-label">레벨</span>
          <span className="bo-val">{hud.level}</span>
        </div>
        <div className="bo-stat">
          <span className="bo-label">목숨</span>
          <span className="bo-val bo-hearts" aria-label={`목숨 ${hud.lives}개`}>
            {hearts}
          </span>
        </div>
        <button
          type="button"
          className="bo-iconBtn"
          onClick={() =>
            playing ? engineRef.current?.pause() : engineRef.current?.resume()
          }
          disabled={phase !== "play" && phase !== "pause"}
          aria-label={phase === "pause" ? "이어하기" : "일시정지"}
        >
          {phase === "pause" ? "▶" : "❚❚"}
        </button>
        <button
          type="button"
          className="bo-iconBtn"
          onClick={toggleSound}
          aria-pressed={muted}
          aria-label={muted ? "소리 켜기" : "소리 끄기"}
        >
          {muted ? "소리 꺼짐" : "소리 켜짐"}
        </button>
      </div>

      <div className="bo-buffs" aria-live="polite">
        {hud.mult > 1 && (
          <span className="bo-chip bo-combo">콤보 x{hud.mult}</span>
        )}
        {hud.buffs.map((b) => (
          <span
            key={b.kind}
            className="bo-chip"
            style={{ background: BUFF_INFO[b.kind].color }}
          >
            {BUFF_INFO[b.kind].name} {b.sec}초
          </span>
        ))}
      </div>

      <div
        className="bo-stage"
        onPointerMove={(e) => engineRef.current?.movePaddle(ratioOf(e))}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest(".bo-modal")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          engineRef.current?.movePaddle(ratioOf(e));
          engineRef.current?.launch();
        }}
      >
        <canvas
          ref={canvasRef}
          className="bo-canvas"
          width={240}
          height={320}
          role="img"
          aria-label="냥 벽돌깨기 게임 화면"
        />

        {phase === "title" && (
          <div className="bo-overlay">
            <div
              className="bo-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="bo-t"
            >
              <h2 id="bo-t" className="bo-modalTitle">
                냥 벽돌깨기
              </h2>
              <p className="bo-modalSub">
                쿠션 뒤에 숨은 고양이가 털실 공을 받아 줘요
              </p>

              <div className="bo-modes" role="group" aria-label="난이도">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="bo-mode"
                    aria-pressed={mode === m.id}
                    onClick={() => setMode(m.id)}
                  >
                    <span className="bo-modeName">{m.name}</span>
                    <span className="bo-modeDesc">{m.desc}</span>
                    <span className="bo-modeBest">최고 {bests[m.id]}점</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="bo-primary"
                onClick={() => engineRef.current?.start(mode)}
              >
                시작하기
              </button>

              <ul className="bo-legend" aria-label="아이템 종류">
                {(Object.keys(ITEM_INFO) as ItemKind[])
                  .filter((k) => mode === "hard" || !ITEM_INFO[k].bad)
                  .map((k) => (
                    <li key={k}>
                      <span
                        className="bo-capsule"
                        style={{ background: ITEM_INFO[k].color }}
                        aria-hidden="true"
                      >
                        {ITEM_INFO[k].glyph}
                      </span>
                      <span>
                        <b>{ITEM_INFO[k].name}</b> {ITEM_INFO[k].desc}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        )}

        {phase === "pause" && (
          <div className="bo-overlay">
            <div
              className="bo-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="bo-p"
            >
              <h2 id="bo-p" className="bo-modalTitle">
                잠깐 쉬는 중
              </h2>
              <div className="bo-btnRow">
                <button
                  type="button"
                  className="bo-secondary"
                  onClick={() => engineRef.current?.toTitle()}
                >
                  처음으로
                </button>
                <button
                  type="button"
                  className="bo-primary"
                  onClick={() => engineRef.current?.resume()}
                >
                  이어하기
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === "over" && result && (
          <div className="bo-overlay">
            <div
              className="bo-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="bo-o"
            >
              {result.fresh && <div className="bo-record">신기록 달성!</div>}
              <h2 id="bo-o" className="bo-modalTitle">
                게임 끝, 냥!
              </h2>
              <dl className="bo-result">
                <div>
                  <dt>점수</dt>
                  <dd>{result.score}</dd>
                </div>
                <div>
                  <dt>최고 기록</dt>
                  <dd>{result.best}</dd>
                </div>
                <div>
                  <dt>도달한 레벨</dt>
                  <dd>{result.level}</dd>
                </div>
                <div>
                  <dt>깬 벽돌</dt>
                  <dd>{result.bricks}개</dd>
                </div>
              </dl>
              <div className="bo-btnRow">
                <button
                  type="button"
                  className="bo-secondary"
                  onClick={() => engineRef.current?.toTitle()}
                >
                  처음으로
                </button>
                <button
                  type="button"
                  className="bo-primary"
                  onClick={() => engineRef.current?.start(result.mode)}
                >
                  다시 하기
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <p className="bo-help">
        마우스나 손가락을 움직여 쿠션을 옮겨요. 화면을 누르거나 스페이스로 공을
        쏴요. (← → / A D 키도 돼요 · P 키로 일시정지)
      </p>
    </div>
  );
}
