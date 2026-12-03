import type { PoolItem } from './game.types.js';

export const SIZE = 5;
export const CELLS = SIZE * SIZE; // 보드 칸 수 (25)
export const POOL_SIZE = 35; // 후보 수. 보드에 25개를 쓰고 10개는 여분
export const WIN_LINES = 5;

const RANGE = Array.from({ length: SIZE }, (_, i) => i);

export function numberPool(): PoolItem[] {
  return Array.from({ length: POOL_SIZE }, (_, i) => ({
    id: String(i + 1),
    label: String(i + 1),
  }));
}

/** 25칸이 모두 후보 안에 있고 서로 겹치지 않는지 검사한다. */
export function isValidBoard(board: unknown, poolIds: Set<string>): board is string[] {
  if (!Array.isArray(board) || board.length !== CELLS) return false;
  if (!board.every((id) => typeof id === 'string' && poolIds.has(id))) return false;
  return new Set(board).size === CELLS;
}

export function countLines(board: string[], marked: Set<string>): number {
  const isMarked = (r: number, c: number) => marked.has(board[r * SIZE + c]);
  let lines = 0;
  for (const i of RANGE) {
    if (RANGE.every((j) => isMarked(i, j))) lines++; // 가로
    if (RANGE.every((j) => isMarked(j, i))) lines++; // 세로
  }
  if (RANGE.every((i) => isMarked(i, i))) lines++; // 대각선
  if (RANGE.every((i) => isMarked(i, SIZE - 1 - i))) lines++; // 역대각선
  return lines;
}
