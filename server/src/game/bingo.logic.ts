export const SIZE = 5;
export const WIN_LINES = 5;

const RANGE = [0, 1, 2, 3, 4];

export function isValidBoard(
  board: unknown,
  items: number[],
): board is number[] {
  return (
    Array.isArray(board) &&
    board.length === items.length &&
    new Set(board).size === board.length && // 중복 없음
    board.every((n) => items.includes(n)) // 모두 이 방의 항목
  );
}

export function countLines(board: number[], marked: Set<number>): number {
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
