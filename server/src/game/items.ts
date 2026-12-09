import { countLines, lineIndexes, sizeOf, winLines } from './bingo.logic.js';
import type { ItemId, Player, Room } from './game.types.js';

export const ITEM_IDS: ItemId[] = [
  'reveal',
  'scan',
  'double',
  'skip',
  'reverse',
  'seal',
  'shield',
  'swap',
  'wild',
];
const FORCE_ITEM: ItemId | null = null; // 테스트할 때만 'wild' 같은 값으로 바꾸세요

const NAMES: Record<ItemId, string> = {
  reveal: '투시',
  scan: '줄 스캔',
  double: '연속 선택',
  skip: '턴 스킵',
  reverse: '방향 전환',
  seal: '봉인',
  shield: '방어막',
  swap: '자리 바꾸기',
  wild: '와일드',
};

/** 이 플레이어 기준으로 칠해진 항목 (공용 선택 + 와일드) */
export const marksOf = (room: Room, p: Player) =>
  new Set([...room.marked, ...(p.wild ?? [])]);

export const newPlayerFields = () => ({
  item: null as ItemId | null,
  gotItem: false,
  wild: [] as string[],
  shield: false,
});

/** 게임이 시작될 때 호출 */
export function resetItemState(room: Room) {
  room.direction = 1;
  room.extraPicks = 0;
  room.skipIds = [];
  room.bans = [];
  for (const p of room.players) Object.assign(p, newPlayerFields());
}

/** 승리 조건을 채운 사람이 있으면 게임을 끝낸다 */
export function finishIfWon(room: Room): boolean {
  const winners = room.players.filter(
    (p) =>
      p.board &&
      countLines(p.board, marksOf(room, p)) >= winLines(sizeOf(p.board.length)),
  );
  if (winners.length === 0) return false;
  room.phase = 'finished';
  room.winnerIds = winners.map((p) => p.id);
  room.winnerId = winners.length === 1 ? winners[0].id : 'draw'; // 기존 화면과의 호환용
  return true;
}

/** 첫 빙고를 달성한 플레이어에게 아이템을 1개씩 지급 */
export function grantFirstBingoItems(room: Room) {
  for (const p of room.players) {
    if (p.gotItem || !p.board) continue;
    if (countLines(p.board, marksOf(room, p)) >= 1) {
      p.gotItem = true;
      p.item =
        FORCE_ITEM ?? ITEM_IDS[Math.floor(Math.random() * ITEM_IDS.length)];
    }
  }
}

/** 다음 차례로 넘긴다 (연속 선택, 방향 전환, 턴 스킵 반영) */
export function advanceTurn(room: Room) {
  if (room.extraPicks > 0) {
    room.extraPicks -= 1; // 같은 사람이 한 번 더
    return;
  }
  const n = room.players.length;
  let idx = room.turnIndex;
  for (let guard = 0; guard < n * 2; guard++) {
    idx = (idx + room.direction + n) % n;
    const skip = room.skipIds.indexOf(room.players[idx].id);
    if (skip < 0) break;
    room.skipIds.splice(skip, 1); // 건너뛰고 한 칸 더
  }
  room.turnIndex = idx;
}

export interface ItemParams {
  target?: string;
  cell?: number;
  cells?: number[];
  value?: string;
}
export interface ItemOutcome {
  announce: string;
  result?: Record<string, unknown>;
}

/** 보드 칸 번호가 올바른지 (cells는 보드의 전체 칸 수) */
const isCell = (n: unknown, cells: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < cells;

export function applyItem(
  room: Room,
  userId: string,
  params: ItemParams,
): ItemOutcome {
  if (room.phase !== 'playing')
    throw new Error('게임 중에만 아이템을 사용할 수 있습니다.');
  const me = room.players.find((p) => p.id === userId);
  if (!me?.item || !me.board) throw new Error('사용할 아이템이 없습니다.');
  const myBoard = me.board;
  const item = me.item;
  const name = NAMES[item];
  const cellCount = myBoard.length;
  const lines = lineIndexes(sizeOf(cellCount));
  if (item !== 'shield' && room.players[room.turnIndex]?.id !== userId) {
    throw new Error('내 차례에만 사용할 수 있습니다.');
  }

  const targetOf = (id: unknown): Player => {
    const t = room.players.find((p) => p.id === id && p.id !== userId);
    if (!t || !t.board) throw new Error('대상을 선택해주세요.');
    return t;
  };
  // 방어막이 있으면 효과는 막히고 아이템은 소모된다
  const blockedBy = (t: Player): ItemOutcome | null => {
    if (!t.shield) return null;
    t.shield = false;
    me.item = null;
    return {
      announce: `${me.nickname}님의 ${name}이(가) ${t.nickname}님의 방어막에 막혔습니다!`,
      result: { blocked: true },
    };
  };

  switch (item) {
    case 'reveal': {
      const t = targetOf(params.target);
      if (!isCell(params.cell, cellCount))
        throw new Error('확인할 칸을 선택해주세요.');
      const blocked = blockedBy(t);
      if (blocked) return blocked;
      const value = t.board![params.cell];
      me.item = null;
      return {
        announce: `${me.nickname}님이 ${t.nickname}님의 칸 하나를 확인했습니다.`,
        result: {
          kind: 'reveal',
          targetId: t.id,
          cell: params.cell,
          value,
          marked: marksOf(room, t).has(value),
        },
      };
    }
    case 'scan': {
      const t = targetOf(params.target);
      const blocked = blockedBy(t);
      if (blocked) return blocked;
      const marks = marksOf(room, t);
      const open = lines
        .map((line) =>
          line.map((i) => t.board![i]).filter((v) => !marks.has(v)),
        )
        .filter((l) => l.length > 0);
      const closest = open.length ? Math.min(...open.map((l) => l.length)) : 0;
      const threat =
        closest === 1
          ? [...new Set(open.filter((l) => l.length === 1).map((l) => l[0]))]
          : [];
      me.item = null;
      return {
        announce: `${me.nickname}님이 ${t.nickname}님의 보드를 스캔했습니다.`,
        result: { kind: 'scan', targetId: t.id, closest, threat },
      };
    }
    case 'double':
      room.extraPicks += 1;
      me.item = null;
      return {
        announce: `${me.nickname}님이 ${name}을(를) 사용했습니다. 이번 턴에 두 번 고릅니다!`,
      };
    case 'skip': {
      const n = room.players.length;
      const next = room.players[(room.turnIndex + room.direction + n) % n];
      if (next.id === userId) throw new Error('건너뛸 상대가 없습니다.');
      const blocked = blockedBy(next);
      if (blocked) return blocked;
      room.skipIds.push(next.id);
      me.item = null;
      return {
        announce: `${me.nickname}님이 ${next.nickname}님의 차례를 건너뛰게 했습니다!`,
      };
    }
    case 'reverse':
      room.direction = room.direction === 1 ? -1 : 1;
      me.item = null;
      return { announce: `${me.nickname}님이 턴 방향을 바꿨습니다!` };
    case 'seal': {
      const t = targetOf(params.target);
      const value = params.value;
      if (typeof value !== 'string' || room.marked.includes(value)) {
        throw new Error('봉인할 수 없는 항목입니다.');
      }
      const blocked = blockedBy(t);
      if (blocked) return blocked;
      room.bans = room.bans.filter((b) => b.targetId !== t.id);
      room.bans.push({ targetId: t.id, value });
      me.item = null;
      return {
        announce: `${me.nickname}님이 ${t.nickname}님의 항목 하나를 봉인했습니다!`,
      };
    }
    case 'shield':
      if (me.shield) throw new Error('이미 방어막이 켜져 있습니다.');
      me.shield = true;
      me.item = null;
      return { announce: `${me.nickname}님이 방어막을 펼쳤습니다.` };
    case 'swap': {
      const [a, b] = params.cells ?? [];
      if (!isCell(a, cellCount) || !isCell(b, cellCount) || a === b)
        throw new Error('바꿀 칸 두 개를 선택해주세요.');
      const marks = marksOf(room, me);
      if (marks.has(myBoard[a]) || marks.has(myBoard[b])) {
        throw new Error('이미 칠해진 칸은 바꿀 수 없습니다.');
      }
      [myBoard[a], myBoard[b]] = [myBoard[b], myBoard[a]];
      me.item = null;
      return { announce: `${me.nickname}님이 ${name}을(를) 사용했습니다.` };
    }
    case 'wild': {
      const cell = params.cell;
      if (!isCell(cell, cellCount)) throw new Error('칠할 칸을 선택해주세요.');
      const marks = marksOf(room, me);
      const value = myBoard[cell];
      if (marks.has(value)) throw new Error('이미 칠해진 칸입니다.');
      const ok = lines.some(
        (line) =>
          line.includes(cell) &&
          line.filter((i) => marks.has(myBoard[i])).length >= 2,
      );
      if (!ok)
        throw new Error('이미 2칸 이상 칠해진 줄에 있는 칸에만 쓸 수 있어요.');
      me.wild.push(value);
      me.item = null;
      return { announce: `${me.nickname}님이 ${name}을(를) 사용했습니다!` };
    }
    default:
      throw new Error('알 수 없는 아이템입니다.');
  }
}
