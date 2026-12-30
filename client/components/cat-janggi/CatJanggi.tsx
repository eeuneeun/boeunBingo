"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Side = "cho" | "han"; // cho: 초(하단, 붉은 테두리), han: 한(상단, 청록 테두리)
type PieceKind = "gung" | "cha" | "po" | "ma" | "sang" | "sa" | "jol";
type Mode = "ai" | "pvp";

interface Piece {
  id: string;
  side: Side;
  kind: PieceKind;
}

interface Coord {
  r: number; // 0..9
  c: number; // 0..8
}

const ROWS = 10;
const COLS = 9;

const PIECE_LABEL: Record<
  PieceKind,
  { cho: string; han: string; value: number }
> = {
  gung: { cho: "궁", han: "한", value: 10000 },
  cha: { cho: "차", han: "차", value: 130 },
  po: { cho: "포", han: "포", value: 70 },
  ma: { cho: "마", han: "마", value: 50 },
  sang: { cho: "상", han: "상", value: 30 },
  sa: { cho: "사", han: "사", value: 30 },
  jol: { cho: "졸", han: "병", value: 20 },
};

function createInitialBoard(): (Piece | null)[][] {
  const b: (Piece | null)[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => null),
  );

  const placeBack = (row: number, side: Side) => {
    const order: PieceKind[] = [
      "cha",
      "ma",
      "sang",
      "sa",
      "gung",
      "sa",
      "sang",
      "ma",
      "cha",
    ];
    order.forEach((kind, c) => {
      b[row][c] = { id: `${side}-${kind}-${c}`, side, kind };
    });
  };

  placeBack(0, "han");
  b[2][1] = { id: "han-po-1", side: "han", kind: "po" };
  b[2][7] = { id: "han-po-2", side: "han", kind: "po" };
  [0, 2, 4, 6, 8].forEach((c) => {
    b[3][c] = { id: `han-jol-${c}`, side: "han", kind: "jol" };
  });

  placeBack(9, "cho");
  b[7][1] = { id: "cho-po-1", side: "cho", kind: "po" };
  b[7][7] = { id: "cho-po-2", side: "cho", kind: "po" };
  [0, 2, 4, 6, 8].forEach((c) => {
    b[6][c] = { id: `cho-jol-${c}`, side: "cho", kind: "jol" };
  });

  return b;
}

function inBounds(r: number, c: number) {
  return r >= 0 && r < ROWS && c >= 0 && c < COLS;
}

function isInPalace(r: number, c: number, side: Side) {
  if (c < 3 || c > 5) return false;
  return side === "han" ? r >= 0 && r <= 2 : r >= 7 && r <= 9;
}

const PALACE_DIAGONALS: readonly [number, number][][] = [
  [
    [0, 3],
    [1, 4],
  ],
  [
    [1, 4],
    [0, 3],
  ],
  [
    [0, 5],
    [1, 4],
  ],
  [
    [1, 4],
    [0, 5],
  ],
  [
    [2, 3],
    [1, 4],
  ],
  [
    [1, 4],
    [2, 3],
  ],
  [
    [2, 5],
    [1, 4],
  ],
  [
    [1, 4],
    [2, 5],
  ],
  [
    [7, 3],
    [8, 4],
  ],
  [
    [8, 4],
    [7, 3],
  ],
  [
    [7, 5],
    [8, 4],
  ],
  [
    [8, 4],
    [7, 5],
  ],
  [
    [9, 3],
    [8, 4],
  ],
  [
    [8, 4],
    [9, 3],
  ],
  [
    [9, 5],
    [8, 4],
  ],
  [
    [8, 4],
    [9, 5],
  ],
];

function canPalaceDiag(r1: number, c1: number, r2: number, c2: number) {
  return PALACE_DIAGONALS.some(
    ([a, b]) => a[0] === r1 && a[1] === c1 && b[0] === r2 && b[1] === c2,
  );
}

function getPseudoMoves(
  board: (Piece | null)[][],
  r: number,
  c: number,
): Coord[] {
  const piece = board[r][c];
  if (!piece) return [];
  const moves: Coord[] = [];
  const { side, kind } = piece;

  const pushIfValid = (nr: number, nc: number) => {
    if (!inBounds(nr, nc)) return false;
    const target = board[nr][nc];
    if (!target) {
      moves.push({ r: nr, c: nc });
      return true;
    }
    if (target.side !== side) moves.push({ r: nr, c: nc });
    return false;
  };

  if (kind === "gung" || kind === "sa") {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (isInPalace(nr, nc, side)) pushIfValid(nr, nc);
    }
    for (const [a, b] of PALACE_DIAGONALS) {
      if (a[0] === r && a[1] === c && isInPalace(b[0], b[1], side)) {
        pushIfValid(b[0], b[1]);
      }
    }
  } else if (kind === "jol") {
    const forward = side === "han" ? 1 : -1;
    const candidates: [number, number][] = [
      [r + forward, c],
      [r, c - 1],
      [r, c + 1],
    ];
    for (const [nr, nc] of candidates) {
      if (inBounds(nr, nc)) pushIfValid(nr, nc);
    }
    for (const [a, b] of PALACE_DIAGONALS) {
      const oppSide: Side = side === "han" ? "cho" : "han";
      if (a[0] === r && a[1] === c && isInPalace(b[0], b[1], oppSide)) {
        if ((side === "han" && b[0] > r) || (side === "cho" && b[0] < r)) {
          pushIfValid(b[0], b[1]);
        }
      }
    }
  } else if (kind === "cha") {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const open = pushIfValid(nr, nc);
        if (!open) break;
        nr += dr;
        nc += dc;
      }
    }
    for (const [a, b] of PALACE_DIAGONALS) {
      if (a[0] === r && a[1] === c) {
        const open = pushIfValid(b[0], b[1]);
        const dr = b[0] - a[0];
        const dc = b[1] - a[1];
        const nr = b[0] + dr;
        const nc = b[1] + dc;
        if (open && inBounds(nr, nc)) pushIfValid(nr, nc);
      }
    }
  } else if (kind === "po") {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      let jumped = false;
      while (inBounds(nr, nc)) {
        const cur = board[nr][nc];
        if (!jumped) {
          if (cur) {
            if (cur.kind === "po") break;
            jumped = true;
          }
        } else {
          if (!cur) {
            moves.push({ r: nr, c: nc });
          } else {
            if (cur.side !== side && cur.kind !== "po") {
              moves.push({ r: nr, c: nc });
            }
            break;
          }
        }
        nr += dr;
        nc += dc;
      }
    }
    // 궁성 대각선 포 넘기
    for (const [a, b] of PALACE_DIAGONALS) {
      if (a[0] === r && a[1] === c) {
        const mid = board[b[0]][b[1]];
        const endR = b[0] + (b[0] - a[0]);
        const endC = b[1] + (b[1] - a[1]);
        if (mid && mid.kind !== "po" && inBounds(endR, endC)) {
          const endPiece = board[endR][endC];
          if (!endPiece || (endPiece.side !== side && endPiece.kind !== "po")) {
            moves.push({ r: endR, c: endC });
          }
        }
      }
    }
  } else if (kind === "ma") {
    const paths: { step: [number, number]; land: [number, number] }[] = [
      { step: [-1, 0], land: [-2, -1] },
      { step: [-1, 0], land: [-2, 1] },
      { step: [1, 0], land: [2, -1] },
      { step: [1, 0], land: [2, 1] },
      { step: [0, -1], land: [-1, -2] },
      { step: [0, -1], land: [1, -2] },
      { step: [0, 1], land: [-1, 2] },
      { step: [0, 1], land: [1, 2] },
    ];
    for (const p of paths) {
      const sr = r + p.step[0];
      const sc = c + p.step[1];
      if (!inBounds(sr, sc) || board[sr][sc]) continue;
      pushIfValid(r + p.land[0], c + p.land[1]);
    }
  } else if (kind === "sang") {
    const paths: {
      s1: [number, number];
      s2: [number, number];
      land: [number, number];
    }[] = [
      { s1: [-1, 0], s2: [-2, -1], land: [-3, -2] },
      { s1: [-1, 0], s2: [-2, 1], land: [-3, 2] },
      { s1: [1, 0], s2: [2, -1], land: [3, -2] },
      { s1: [1, 0], s2: [2, 1], land: [3, 2] },
      { s1: [0, -1], s2: [-1, -2], land: [-2, -3] },
      { s1: [0, -1], s2: [1, -2], land: [2, -3] },
      { s1: [0, 1], s2: [-1, 2], land: [-2, 3] },
      { s1: [0, 1], s2: [1, 2], land: [2, 3] },
    ];
    for (const p of paths) {
      const r1 = r + p.s1[0];
      const c1 = c + p.s1[1];
      const r2 = r + p.s2[0];
      const c2 = c + p.s2[1];
      if (!inBounds(r1, c1) || board[r1][c1]) continue;
      if (!inBounds(r2, c2) || board[r2][c2]) continue;
      pushIfValid(r + p.land[0], c + p.land[1]);
    }
  }

  return moves;
}

function findGung(board: (Piece | null)[][], side: Side): Coord | null {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.kind === "gung") return { r, c };
    }
  }
  return null;
}

function isInCheck(board: (Piece | null)[][], side: Side): boolean {
  const gung = findGung(board, side);
  if (!gung) return false;
  const enemy: Side = side === "cho" ? "han" : "cho";
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = board[r][c];
      if (!p || p.side !== enemy) continue;
      const moves = getPseudoMoves(board, r, c);
      if (moves.some((m) => m.r === gung.r && m.c === gung.c)) return true;
    }
  }
  return false;
}

/** 기물별 입체 고양이 장기말 SVG (그라데이션·볼터치·소품 강화) */
function CatJanggiPieceSvg({
  piece,
  size = 44,
}: {
  piece: Piece;
  size?: number;
}) {
  const isCho = piece.side === "cho";
  const ringStroke = isCho ? "#DC2626" : "#0284C7";
  const ringLight = isCho ? "#FCA5A5" : "#7DD3FC";
  const woodGradId = `jg-wood-${piece.side}-${piece.kind}`;
  const faceGradId = `jg-face-${piece.side}-${piece.kind}`;

  const facePalette: Record<
    PieceKind,
    { top: string; bottom: string; ear: string; nose: string }
  > = {
    gung: {
      top: "#FFFBEB",
      bottom: "#FDE68A",
      ear: "#F59E0B",
      nose: "#FB7185",
    },
    cha: { top: "#F1F5F9", bottom: "#94A3B8", ear: "#334155", nose: "#F472B6" },
    po: { top: "#FFFFFF", bottom: "#CBD5E1", ear: "#475569", nose: "#FB7185" },
    ma: { top: "#FEF3C7", bottom: "#F59E0B", ear: "#B45309", nose: "#92400E" },
    sang: {
      top: "#FFF7ED",
      bottom: "#FDBA74",
      ear: "#EA580C",
      nose: "#FB7185",
    },
    sa: { top: "#FFEDD5", bottom: "#FB923C", ear: "#9A3412", nose: "#7C2D12" },
    jol: { top: "#EEF2FF", bottom: "#A5B4FC", ear: "#4F46E5", nose: "#F472B6" },
  };

  const pal = facePalette[piece.kind];
  const label = PIECE_LABEL[piece.kind][piece.side];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="block shrink-0 drop-shadow-[0_3px_3px_rgba(0,0,0,0.35)]"
      role="img"
      aria-label={`${isCho ? "초" : "한"} ${label} 고양이`}
    >
      <defs>
        <linearGradient id={woodGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFDF5" />
          <stop offset="70%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#E5C88F" />
        </linearGradient>
        <radialGradient id={faceGradId} cx="42%" cy="32%" r="65%">
          <stop offset="0%" stopColor={pal.top} />
          <stop offset="100%" stopColor={pal.bottom} />
        </radialGradient>
      </defs>

      {/* 팔각형 장기말 하단 두께 그림자 */}
      <polygon
        points="20,9 44,9 58,23 58,47 44,61 20,61 6,47 6,23"
        fill="#0F172A"
        opacity="0.28"
      />

      {/* 팔각형 장기말 몸체 */}
      <polygon
        points="20,6 44,6 58,20 58,44 44,58 20,58 6,44 6,20"
        fill={`url(#${woodGradId})`}
        stroke={ringStroke}
        strokeWidth="3.2"
      />
      {/* 안쪽 얇은 광택 테두리 */}
      <polygon
        points="21,9.5 43,9.5 54.5,21 54.5,43 43,54.5 21,54.5 9.5,43 9.5,21"
        fill="none"
        stroke={ringLight}
        strokeWidth="1.1"
        opacity="0.7"
      />

      {/* 고양이 귀 + 속귀 */}
      <path
        d="M16 25 L19 11 L29 20 Z"
        fill={pal.ear}
        stroke="#334155"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M48 25 L45 11 L35 20 Z"
        fill={pal.ear}
        stroke="#334155"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M19.5 22 L21 15 L26 19.5 Z" fill="#FDA4AF" opacity="0.9" />
      <path d="M44.5 22 L43 15 L38 19.5 Z" fill="#FDA4AF" opacity="0.9" />

      {/* 궁: 입체 황금 왕관 */}
      {piece.kind === "gung" && (
        <g>
          <path
            d="M22 14 L26 6.5 L32 12 L38 6.5 L42 14 Z"
            fill="#FACC15"
            stroke="#92400E"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="26" cy="6.5" r="1.4" fill="#EF4444" />
          <circle cx="38" cy="6.5" r="1.4" fill="#3B82F6" />
        </g>
      )}

      {/* 고양이 얼굴 베이스 (입체 방사형 그라데이션) */}
      <ellipse
        cx="32"
        cy="33"
        rx="16.5"
        ry="14.5"
        fill={`url(#${faceGradId})`}
        stroke="#334155"
        strokeWidth="1.6"
      />
      {/* 이마 상단 하이라이트 */}
      <ellipse
        cx="28"
        cy="23.5"
        rx="7"
        ry="2.6"
        fill="#FFFFFF"
        opacity="0.48"
      />

      {/* 기물별 개성 포인트 */}
      {piece.kind === "cha" && (
        // 턱시도 돌격 바이저·눈썹
        <path
          d="M18 26.5 L28 29 M46 26.5 L36 29"
          stroke="#0F172A"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      )}
      {piece.kind === "po" && (
        // 점박이 냥이 무늬
        <g fill="#475569" opacity="0.85">
          <circle cx="23" cy="26" r="2.8" />
          <circle cx="42" cy="35" r="3.1" />
          <circle cx="35" cy="21" r="1.9" />
        </g>
      )}
      {piece.kind === "ma" && (
        // 치즈 냥이 이마 줄무늬 (고등어/갈기 느낌)
        <g
          stroke="#92400E"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.75"
        >
          <path d="M27 20.5 L28.5 25" />
          <path d="M32 19.5 V24.5" />
          <path d="M37 20.5 L35.5 25" />
        </g>
      )}
      {piece.kind === "sang" && (
        // 삼색 냥이 앞머리 반점
        <g>
          <path
            d="M24 20 Q32 27 40 20 Q36 18 32 18.5 Q28 18 24 20 Z"
            fill="#EA580C"
            opacity="0.88"
          />
          <circle cx="41" cy="27" r="3.2" fill="#334155" opacity="0.7" />
        </g>
      )}
      {piece.kind === "sa" && (
        // 호위 무사 뱅갈 줄무늬 & 단호한 눈썹
        <g stroke="#7C2D12" strokeWidth="2.1" strokeLinecap="round">
          <path d="M18 31 H23" />
          <path d="M41 31 H46" />
          <path d="M28 22 H36" />
        </g>
      )}
      {piece.kind === "jol" && (
        // 꼬마 냥이 머리띠
        <path
          d="M18 26 Q32 22 46 26"
          fill="none"
          stroke={ringStroke}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}

      {/* 초롱초롱한 눈 + 반짝이 하이라이트 */}
      <circle cx="26.5" cy="32.5" r="2.6" fill="#0F172A" />
      <circle cx="37.5" cy="32.5" r="2.6" fill="#0F172A" />
      <circle cx="27.3" cy="31.5" r="0.95" fill="#FFFFFF" />
      <circle cx="38.3" cy="31.5" r="0.95" fill="#FFFFFF" />

      {/* 볼터치 */}
      <ellipse
        cx="21"
        cy="36.5"
        rx="3.2"
        ry="1.8"
        fill="#FB7185"
        opacity="0.52"
      />
      <ellipse
        cx="43"
        cy="36.5"
        rx="3.2"
        ry="1.8"
        fill="#FB7185"
        opacity="0.52"
      />

      {/* 코 & 수염 */}
      <path d="M30.5 35.2 L33.5 35.2 L32 37.2 Z" fill={pal.nose} />
      <path
        d="M14 35 H19.5 M14.5 38 H19.5 M44.5 35 H50 M44.5 38 H49.5"
        stroke="#475569"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* 장기 기물 글자 배지 */}
      <rect
        x="21"
        y="42"
        width="22"
        height="14.5"
        rx="5.5"
        fill={ringStroke}
        stroke="#FFFFFF"
        strokeWidth="1.2"
      />
      <text
        x="32"
        y="52.6"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="10.8"
        fontWeight="900"
      >
        {label}
      </text>
    </svg>
  );
}

/** 노-이모지 SVG: 스피커 */
function SoundIcon({
  on,
  className = "h-4 w-4",
}: {
  on: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="currentColor" />
      {on ? (
        <path
          d="M16.5 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M16 9l5 6m0-6l-5 6"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export default function CatJanggi() {
  const [board, setBoard] = useState<(Piece | null)[][]>(() =>
    createInitialBoard(),
  );
  const [history, setHistory] = useState<(Piece | null)[][][]>([]);
  const [turn, setTurn] = useState<Side>("cho");
  const [mode, setMode] = useState<Mode>("ai");
  const [selected, setSelected] = useState<Coord | null>(null);
  const [winner, setWinner] = useState<Side | null>(null);
  const [banner, setBanner] = useState<string>("초나라 냥이 차례");
  const [soundOn, setSoundOn] = useState(true);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const aiTimerRef = useRef<number | null>(null);

  const playSound = useCallback(
    (freq: number, dur = 0.08) => {
      if (!soundOn || typeof window === "undefined") return;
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
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      } catch {
        // ignore
      }
    },
    [soundOn],
  );

  const validMoves = useMemo(() => {
    if (!selected) return [];
    return getPseudoMoves(board, selected.r, selected.c);
  }, [board, selected]);

  const applyMove = useCallback(
    (from: Coord, to: Coord) => {
      const moving = board[from.r][from.c];
      if (!moving) return;
      const target = board[to.r][to.c];

      const snap = board.map((row) => [...row]);
      const next = board.map((row) => [...row]);
      next[to.r][to.c] = moving;
      next[from.r][from.c] = null;

      setHistory((h) => [...h, snap]);
      setBoard(next);
      setSelected(null);

      if (target?.kind === "gung") {
        setWinner(moving.side);
        setBanner(
          moving.side === "cho" ? "초나라 냥이 승리!" : "한나라 냥이 승리!",
        );
        playSound(880, 0.28);
        return;
      }

      const nextTurn: Side = moving.side === "cho" ? "han" : "cho";
      const checked = isInCheck(next, nextTurn);
      setTurn(nextTurn);
      setBanner(
        checked
          ? `${nextTurn === "cho" ? "초" : "한"}나라 궁 멍군!`
          : `${nextTurn === "cho" ? "초" : "한"}나라 냥이 차례`,
      );
      playSound(checked ? 660 : 390, checked ? 0.16 : 0.06);
    },
    [board, playSound],
  );

  // 한나라 AI 턴
  useEffect(() => {
    if (winner || mode !== "ai" || turn !== "han") return;
    aiTimerRef.current = window.setTimeout(() => {
      let best: { from: Coord; to: Coord; score: number } | null = null;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const p = board[r][c];
          if (!p || p.side !== "han") continue;
          const moves = getPseudoMoves(board, r, c);
          for (const to of moves) {
            const target = board[to.r][to.c];
            const captureScore = target
              ? PIECE_LABEL[target.kind].value * 10
              : 0;
            const advanceScore = to.r * 2;
            const total = captureScore + advanceScore;
            if (!best || total > best.score) {
              best = { from: { r, c }, to, score: total };
            }
          }
        }
      }
      if (best) applyMove(best.from, best.to);
      aiTimerRef.current = null;
    }, 360);

    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [applyMove, board, mode, turn, winner]);

  const handleCellClick = (r: number, c: number) => {
    if (winner) return;
    if (mode === "ai" && turn !== "cho") return;

    const isValidTarget = validMoves.some((m) => m.r === r && m.c === c);
    if (selected && isValidTarget) {
      applyMove(selected, { r, c });
      return;
    }

    const piece = board[r][c];
    if (piece && piece.side === turn) {
      setSelected({ r, c });
      playSound(520, 0.04);
    } else {
      setSelected(null);
    }
  };

  const resetGame = (nextMode?: Mode) => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    if (nextMode) setMode(nextMode);
    setBoard(createInitialBoard());
    setHistory([]);
    setTurn("cho");
    setSelected(null);
    setWinner(null);
    setBanner("초나라 냥이 차례");
  };

  const handleUndo = () => {
    if (history.length === 0 || winner) return;
    const steps =
      mode === "ai" && history.length >= 2 && turn === "cho" ? 2 : 1;
    const prevBoard = history[history.length - steps];
    setBoard(prevBoard);
    setHistory((h) => h.slice(0, h.length - steps));
    setSelected(null);
    setTurn(steps % 2 === 0 ? turn : turn === "cho" ? "han" : "cho");
  };

  return (
    <div className="safari-scroll-guard flex min-h-[calc(100dvh-100px)] w-full flex-col items-center gap-2.5 overflow-y-auto bg-[#1B120C] px-2.5 py-3 text-amber-50 select-none">
      {/* HUD */}
      <div className="flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-[#2C1E14] px-3.5 py-2 text-xs sm:text-sm font-bold">
        <span className="text-amber-200">{banner}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => resetGame(mode === "ai" ? "pvp" : "ai")}
            className="cursor-pointer rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-black text-amber-200"
          >
            {mode === "ai" ? "AI전" : "2인전"}
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || Boolean(winner)}
            className="cursor-pointer rounded-lg bg-slate-800 px-2.5 py-1 text-xs disabled:opacity-40"
          >
            무르기
          </button>
          <button
            type="button"
            onClick={() => resetGame()}
            className="cursor-pointer rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-black text-slate-950"
          >
            새 판
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((p) => !p)}
            aria-label="효과음 전환"
            className="cursor-pointer rounded-lg bg-amber-500/20 p-1.5 text-amber-200"
          >
            <SoundIcon on={soundOn} className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 9x10 장기판 */}
      <div className="relative aspect-[9/10] w-full max-w-[540px] overflow-hidden rounded-3xl border-4 border-[#5C3A21] bg-[#E6BE8A] p-2 shadow-2xl">
        {/* 장기판 격자 & 궁성 대각선 SVG */}
        <svg
          viewBox="0 0 900 1000"
          className="pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)]"
          aria-hidden="true"
        >
          {Array.from({ length: ROWS }).map((_, r) => (
            <line
              key={`r-${r}`}
              x1="50"
              y1={r * 100 + 50}
              x2="850"
              y2={r * 100 + 50}
              stroke="#4A2E1B"
              strokeWidth="4"
            />
          ))}
          {Array.from({ length: COLS }).map((_, c) => (
            <line
              key={`c-${c}`}
              x1={c * 100 + 50}
              y1="50"
              x2={c * 100 + 50}
              y2="950"
              stroke="#4A2E1B"
              strokeWidth="4"
            />
          ))}
          {/* 한나라 궁성 대각선 */}
          <line
            x1="350"
            y1="50"
            x2="550"
            y2="250"
            stroke="#4A2E1B"
            strokeWidth="3.5"
          />
          <line
            x1="550"
            y1="50"
            x2="350"
            y2="250"
            stroke="#4A2E1B"
            strokeWidth="3.5"
          />
          {/* 초나라 궁성 대각선 */}
          <line
            x1="350"
            y1="750"
            x2="550"
            y2="950"
            stroke="#4A2E1B"
            strokeWidth="3.5"
          />
          <line
            x1="550"
            y1="750"
            x2="350"
            y2="950"
            stroke="#4A2E1B"
            strokeWidth="3.5"
          />
        </svg>

        {/* 착수 그리드 */}
        <div
          className="relative z-10 grid h-full w-full"
          style={{
            gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))`,
          }}
        >
          {board.map((row, r) =>
            row.map((piece, c) => {
              const isSel = selected?.r === r && selected?.c === c;
              const isValid = validMoves.some((m) => m.r === r && m.c === c);
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  aria-label={`${r + 1}행 ${c + 1}열`}
                  className="relative flex h-full w-full cursor-pointer items-center justify-center focus:outline-none"
                >
                  {isValid && (
                    <span
                      className={`absolute h-4 w-4 rounded-full ${
                        piece
                          ? "ring-4 ring-rose-500"
                          : "bg-emerald-500/80 ring-2 ring-white"
                      }`}
                    />
                  )}
                  {piece && (
                    <div
                      className={`transition-transform ${
                        isSel
                          ? "scale-115 ring-2 ring-amber-300 rounded-2xl"
                          : ""
                      }`}
                    >
                      <CatJanggiPieceSvg piece={piece} size={42} />
                    </div>
                  )}
                </button>
              );
            }),
          )}
        </div>

        {winner && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/80 p-4 text-center backdrop-blur-[2px]">
            <CatJanggiPieceSvg
              piece={{ id: "win", side: winner, kind: "gung" }}
              size={72}
            />
            <div className="text-2xl font-black text-amber-200">
              {winner === "cho" ? "초나라 냥이 승리!" : "한나라 냥이 승리!"}
            </div>
            <button
              type="button"
              onClick={() => resetGame()}
              className="cursor-pointer rounded-2xl bg-amber-400 px-6 py-2.5 text-sm font-black text-slate-950"
            >
              한 판 더 두기
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
