"use client";

import Lobby from "@/components/Lobby";
import Play from "@/components/Play";
import Setup from "@/components/Setup";
import { useGameSocket } from "@/public/hooks/useGameSocket";
import { request } from "@/lib/socket";
import { useAuth } from "@/store/authStore";
import { useGame } from "@/store/gameStore";
import ChatBox from "./ChatBox";
import { BrandLockup } from "@/components/Logo";
import AnnouncementBar from "./AnnouncementBar";

export default function GameApp() {
  const user = useAuth((s) => s.user)!;
  const logout = useAuth((s) => s.logout);
  useGameSocket(user.id);

  const connected = useGame((s) => s.connected);
  const room = useGame((s) => s.room);
  const setRoom = useGame((s) => s.setRoom);

  const leave = async () => {
    await request("room:leave");
    setRoom(null);
  };

  const signOut = async () => {
    await request("room:leave");
    await logout();
  };

  return (
    <main
      className="mx-auto flex max-w-md flex-col gap-3 p-3"
      style={{ height: "100dvh" }} // 모바일 주소창/툴바를 뺀 실제 보이는 높이
    >
      <header className="flex flex-none items-center justify-between text-sm">
        <div className="flex items-center gap-3">
          <BrandLockup />
          <span className="text-xs text-muted">{user.nickname}</span>
        </div>
        {room && (
          <button
            className="rounded-lg border border-gray-300 p-2 text-gray-700 hover:bg-gray-50"
            style={{ fontSize: 10, width: 80, height: 30 }}
            onClick={leave}
          >
            방 나가기
          </button>
        )}
        <button className="text-gray-500 underline" onClick={signOut}>
          로그아웃
        </button>
      </header>
      <AnnouncementBar />
      {!connected ? (
        <p className="text-gray-500">서버에 연결하는 중...</p>
      ) : (
        <>
          {/* 남는 공간을 전부 차지하는 스크롤 영역 (채팅창이 닫히면 자동으로 길어짐) */}
          <div className="slim-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-16 pr-1">
            {!room ? (
              <Lobby />
            ) : room.phase === "waiting" ? (
              <Setup />
            ) : (
              <Play />
            )}
          </div>
          {room && <ChatBox key={room.id} />}
        </>
      )}
    </main>
  );
}
