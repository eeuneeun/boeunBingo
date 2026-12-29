// 냥 츄르 정렬의 규칙, 레벨 만들기, 힌트 찾기 (화면과 상관없는 순수 계산)

export const CAP = 4; // 컵 하나에 들어가는 츄르 수
export type Tube = number[]; // 아래에서 위로 쌓인 색 번호

export const cloneTubes = (t: Tube[]): Tube[] => t.map((x) => [...x]);

/** 모든 컵이 비었거나, 한 가지 색으로 가득 찼으면 완성 */
export function isWin(tubes: Tube[]): boolean {
  return tubes.every(
    (t) => t.length === 0 || (t.length === CAP && t.every((c) => c === t[0])),
  );
}

const isUniform = (t: Tube) => t.length > 0 && t.every((c) => c === t[0]);

/** 맨 위에 연속으로 쌓인 같은 색 개수 */
function topRun(t: Tube): number {
  if (t.length === 0) return 0;
  const c = t[t.length - 1];
  let n = 0;
  for (let i = t.length - 1; i >= 0 && t[i] === c; i--) n++;
  return n;
}

/** from 컵의 맨 위 색을 to 컵으로 옮길 수 있는지 */
export function canPour(tubes: Tube[], from: number, to: number): boolean {
  if (from === to) return false;
  const a = tubes[from];
  const b = tubes[to];
  if (a.length === 0 || b.length >= CAP) return false;
  return b.length === 0 || b[b.length - 1] === a[a.length - 1];
}

/** 옮긴 뒤의 새 컵 상태 (옮길 수 없으면 null) */
export function pour(tubes: Tube[], from: number, to: number): Tube[] | null {
  if (!canPour(tubes, from, to)) return null;
  const next = cloneTubes(tubes);
  const a = next[from];
  const b = next[to];
  const n = Math.min(topRun(a), CAP - b.length);
  for (let k = 0; k < n; k++) b.push(a.pop()!);
  return next;
}

/* ───────────── 힌트(풀이) 찾기 ───────────── */

export type SolveResult =
  | { status: "solved"; path: [number, number][] }
  | { status: "unsolvable" }
  | { status: "unknown" };

const keyOf = (t: Tube[]) =>
  t
    .map((x) => x.join(""))
    .sort()
    .join("|");

export function solve(start: Tube[], limit = 30000): SolveResult {
  const seen = new Set<string>();
  const path: [number, number][] = [];
  let nodes = 0;
  let exhausted = true;

  const dfs = (tubes: Tube[]): boolean => {
    if (isWin(tubes)) return true;
    if (++nodes > limit) {
      exhausted = false;
      return false;
    }
    const k = keyOf(tubes);
    if (seen.has(k)) return false;
    seen.add(k);

    // 같은 색 위로 쌓는 수를 먼저, 빈 컵으로 옮기는 수는 나중에
    const moves: [number, number, number][] = [];
    for (let i = 0; i < tubes.length; i++) {
      for (let j = 0; j < tubes.length; j++) {
        if (!canPour(tubes, i, j)) continue;
        const toEmpty = tubes[j].length === 0;
        if (toEmpty && isUniform(tubes[i])) continue; // 같은 색 컵을 빈 컵으로 옮기는 건 의미 없음
        moves.push([i, j, toEmpty ? 1 : 0]);
      }
    }
    moves.sort((a, b) => a[2] - b[2]);

    for (const [i, j] of moves) {
      const next = pour(tubes, i, j)!;
      path.push([i, j]);
      if (dfs(next)) return true;
      path.pop();
    }
    return false;
  };

  if (dfs(start)) return { status: "solved", path: [...path] };
  return exhausted ? { status: "unsolvable" } : { status: "unknown" };
}

/* ───────────── 레벨 만들기 ───────────── */

export function colorsForLevel(level: number): number {
  return Math.min(9, level + 2);
}

/**
 * 완성된 상태에서 시작해 "되돌리기 쪽으로" 무작위로 섞으면, 풀 수 있는 레벨이 보장돼요.
 * 한 수(옮기기)를 거꾸로 돌리려면: Y 컵 맨 위의 c를 X 컵에 올리는데,
 * 그 뒤 Y 컵의 맨 위가 c이거나 Y가 비어 있어야 원래 수가 규칙에 맞아요.
 */
function scramble(colors: number, empties: number, steps: number, rnd: () => number): Tube[] {
  const tubes: Tube[] = [];
  for (let c = 0; c < colors; c++) tubes.push(Array(CAP).fill(c));
  for (let e = 0; e < empties; e++) tubes.push([]);

  let done = 0;
  for (let trial = 0; trial < steps * 40 && done < steps; trial++) {
    const y = (rnd() * tubes.length) | 0;
    const x = (rnd() * tubes.length) | 0;
    if (x === y) continue;
    const Y = tubes[y];
    const X = tubes[x];
    if (Y.length === 0 || X.length >= CAP) continue;
    const c = Y[Y.length - 1];
    const below = Y.length >= 2 ? Y[Y.length - 2] : null;
    if (below !== null && below !== c) continue;
    X.push(Y.pop()!);
    done++;
  }
  return tubes;
}

/** 색이 바뀌는 경계의 수 (많을수록 많이 섞인 어려운 판) */
function boundaries(tubes: Tube[]): number {
  return tubes.reduce(
    (a, t) => a + t.filter((c, i) => i > 0 && c !== t[i - 1]).length,
    0,
  );
}

/** 레벨이 오를수록 더 많이 섞이도록 요구하는 경계 수 */
function wantedBoundaries(level: number, colors: number): number {
  const base = colors * 1.7 + Math.max(0, level - 7);
  return Math.round(Math.min(base, colors * 2.4));
}

export function makeLevel(level: number, rnd: () => number = Math.random): Tube[] {
  const colors = colorsForLevel(level);
  const steps = 50 + colors * 16 + Math.max(0, level - 7) * 25;
  const want = wantedBoundaries(level, colors);
  let best: Tube[] | null = null;
  let bestScore = -1;

  for (let attempt = 0; attempt < 60; attempt++) {
    const t = scramble(colors, 2, steps, rnd);
    if (isWin(t)) continue;
    const score = boundaries(t);
    if (score <= bestScore && best) continue;
    // 실제 규칙(한꺼번에 붓기)으로도 풀 수 있는지 확인. 풀 수 없다고 확인된 것만 버림
    if (solve(t, 8000).status === "unsolvable") continue;
    best = t;
    bestScore = score;
    if (score >= want) break;
  }
  return best ?? scramble(colors, 2, steps, rnd);
}
