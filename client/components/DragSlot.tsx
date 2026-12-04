"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import type { PoolItem } from "@/store/gameStore";

/** 끌어서 꺼내거나 놓을 수 있는 자리 */
export type Slot =
  | { kind: "cell"; index: number } // order 배열의 위치 (0~24 보드, 25~ 여분)
  | { kind: "search" }; // 검색 결과는 꺼내 오기만 가능

interface Props {
  id: string;
  slot: Slot;
  item: PoolItem;
  disabled?: boolean;
  children: ReactNode;
}

export default function DragSlot({
  id,
  slot,
  item,
  disabled,
  children,
}: Props) {
  const drag = useDraggable({ id, data: { slot, item }, disabled });
  const drop = useDroppable({
    id,
    data: { slot, item },
    disabled: disabled || slot.kind === "search",
  });

  return (
    <div
      ref={(node) => {
        drag.setNodeRef(node);
        drop.setNodeRef(node);
      }}
      {...drag.listeners}
      {...drag.attributes}
      className={[
        "relative w-full min-w-0 transition",
        drag.isDragging ? "opacity-30" : "",
        drop.isOver && !drag.isDragging
          ? "ring-2 ring-amber-400 ring-offset-1"
          : "",
      ].join(" ")}
      // 모바일에서 길게 누를 때 이미지 메뉴나 글자 선택이 뜨는 것을 막는다
      style={{
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
      }}
    >
      {children}
    </div>
  );
}
