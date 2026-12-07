"use client";

import { useEffect } from "react";
import { socket } from "@/lib/socket";
import { useAuth } from "@/store/authStore";
import { RoomView, useGame } from "@/store/gameStore";

export function useGameSocket(userId: string) {
  useEffect(() => {
    const { setConnected, setRoom, setError } = useGame.getState();

    const onConnect = () => setConnected(true, userId);
    const onDisconnect = () => {
      setConnected(false, null);
      setRoom(null); // 재연결되면 서버가 현재 방 상태를 다시 보내 준다.
    };
    const onState = (room: RoomView) => setRoom(room);
    const onAuthError = () => useAuth.getState().expire();
    const onClosed = () => setRoom(null); // 관리자가 방을 닫았을 때
    const onBanned = () => setError("이용이 제한된 계정입니다.");

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("room:state", onState);
    socket.on("auth:error", onAuthError);
    socket.on("room:closed", onClosed);
    socket.on("auth:banned", onBanned);
    socket.connect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("room:state", onState);
      socket.off("auth:error", onAuthError);
      socket.off("room:closed", onClosed);
      socket.off("auth:banned", onBanned);
      socket.disconnect();
      setConnected(false, null);
      setRoom(null);
    };
  }, [userId]);
}
