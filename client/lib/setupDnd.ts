import type { Slot } from "@/components/DragSlot";
import type { PoolItem } from "@/store/gameStore";

export interface Lists {
  board: PoolItem[];
  spares: PoolItem[];
}

export function applyDrop(
  lists: Lists,
  from: Slot,
  fromItem: PoolItem,
  to: Slot,
): Lists {
  if (to.kind === "search") return lists;

  const board = [...lists.board];
  const spares = [...lists.spares];
  const pick = (s: Slot) => (s.kind === "board" ? board : spares);
  const target = pick(to);

  // 검색 결과 → 칸: 그 칸의 챔피언을 교체 (이미 후보에 있으면 무시)
  if (from.kind === "search") {
    const used = [...board, ...spares].some((p) => p.id === fromItem.id);
    if (used) return lists;
    target[to.index] = fromItem;
    return { board, spares };
  }

  // 보드/여분 칸끼리: 서로 맞바꾸기
  const source = pick(from);
  const tmp = source[from.index];
  source[from.index] = target[to.index];
  target[to.index] = tmp;
  return { board, spares };
}
