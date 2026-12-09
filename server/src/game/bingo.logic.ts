import type { PoolItem } from './game.types.js';

// ---- 보드 크기 (한 변의 칸 수) ----
export const MIN_SIZE = 5;
export const MAX_SIZE = 25;
export const DEFAULT_SIZE = 5;

/** 후보는 보드 칸 수보다 이만큼 더 둔다 (보드와 바꿔 쓸 여분) */
export const SPARE = 10;

// 5×5 기준 값. 기존 코드와 호환을 위해 그대로 둔다.
export const SIZE = DEFAULT_SIZE;
export const CELLS = SIZE * SIZE; // 25
export const POOL_SIZE = CELLS + SPARE; // 35
/** 5×5의 승리 줄 수. 다른 크기는 winLines(size)로 구한다. */
export const WIN_LINES = 5;
export const MAX_PLAYERS = 5;
export const MIN_PLAYERS = 2;

export const sizeOf = (cells: number) => Math.round(Math.sqrt(cells));
export const cellsOf = (size: number) => size * size;
/** 이 크기에서 필요한 후보 수 (보드 칸 + 여분) */
export const poolSizeFor = (size: number) => cellsOf(size) + SPARE;

/**
 * 받은 값을 허용 범위의 정수 크기로 바로잡는다.
 * capacity는 쓸 수 있는 후보 최대 개수(챔피언 모드는 챔피언 수, 숫자 모드는 생략).
 */
export function clampSize(raw: unknown, capacity = Infinity): number {
  const n = Math.floor(Number(raw));
  const byPool = Math.floor(Math.sqrt(Math.max(0, capacity - SPARE)));
  const max = Math.max(MIN_SIZE, Math.min(MAX_SIZE, byPool));
  if (!Number.isFinite(n)) return DEFAULT_SIZE;
  return Math.max(MIN_SIZE, Math.min(n, max));
}

/** 5×5의 승리 줄 수(WIN_LINES)를 크기에 비례해 늘린다. 비율은 취향에 맞게 조절 */
export function winLines(size: number) {
  return Math.ceil((WIN_LINES * size) / DEFAULT_SIZE);
}

const lineCache = new Map<number, number[][]>();

/** 가로, 세로, 대각선 두 개의 칸 번호 목록 (크기별로 캐시) */
export function lineIndexes(size: number): number[][] {
  const hit = lineCache.get(size);
  if (hit) return hit;
  const lines: number[][] = [];
  for (let r = 0; r < size; r++)
    lines.push(Array.from({ length: size }, (_, c) => r * size + c));
  for (let c = 0; c < size; c++)
    lines.push(Array.from({ length: size }, (_, r) => r * size + c));
  lines.push(Array.from({ length: size }, (_, i) => i * size + i));
  lines.push(Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)));
  lineCache.set(size, lines);
  return lines;
}

/** 숫자 모드의 후보: 1 ~ (size² + 여분) */
export function numberPool(size = DEFAULT_SIZE): PoolItem[] {
  return Array.from({ length: poolSizeFor(size) }, (_, i) => ({
    id: String(i + 1),
    label: String(i + 1),
  }));
}

/** size² 칸이 모두 후보 안에 있고 서로 겹치지 않는지 검사한다. */
export function isValidBoard(
  board: unknown,
  poolIds: Set<string>,
  size = DEFAULT_SIZE,
): board is string[] {
  const cells = cellsOf(size);
  if (!Array.isArray(board) || board.length !== cells) return false;
  if (!board.every((id) => typeof id === 'string' && poolIds.has(id)))
    return false;
  return new Set(board).size === cells;
}

/** 칠해진 줄 수. 크기는 보드 길이에서 구한다. */
export function countLines(board: string[], marked: Set<string>): number {
  return lineIndexes(sizeOf(board.length)).filter((line) =>
    line.every((i) => marked.has(board[i])),
  ).length;
}
