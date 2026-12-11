"use client";

import { useCallback, useEffect, useState } from "react";
import { request, socket } from "@/lib/socket";
import type { RoomSummary } from "../../lib/story-game";

/**
 * 서버와의 약속 (이 훅이 기대하는 것)
 *  - 요청  : request("story:listRooms")  → { ok: true, rooms: RoomSummary[] }
 *  - 푸시  : socket "story:roomList"     → RoomSummary[]  (방이 생기거나/사라지거나/인원·상태가 바뀔 때)
 */
export function useRoomList(enabled: boolean) {
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    const res = (await request("story:listRooms")) as unknown as {
      ok: boolean;
      rooms?: RoomSummary[];
    };
    if (res.ok && Array.isArray(res.rooms)) setRooms(res.rooms);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const onList = (list: RoomSummary[]) => setRooms(list);
    socket.on("story:roomList", onList);
    refresh();

    return () => {
      socket.off("story:roomList", onList);
    };
  }, [enabled, refresh]);

  return { rooms, loading, refresh };
}
