"use client";

import { useEffect, useState } from "react";
import AuthForm from "@/components/AuthForm";
import { BrandLockup } from "@/components/Logo";
import { useGameSocket } from "@/public/hooks/useGameSocket";
import { request, socket } from "@/lib/socket";
import { useAuth } from "@/store/authStore";
import { useGame } from "@/store/gameStore";

import ErrorBanner from "@/components/story-game/ErrorBanner";
import GameShell from "@/components/story-game/GameShell";
import Lobby from "@/components/story-game/Lobby";
import JudgingNotice from "@/components/story-game/JudgingNotice";
import PlayerBar from "@/components/story-game/PlayerBar";
import ResultBanner from "@/components/story-game/ResultBanner";
import SecretEndingCard from "@/components/story-game/SecretEndingCard";
import SentenceForm from "@/components/story-game/SentenceForm";
import StoryBoard from "@/components/story-game/StoryBoard";
import WaitingBanner from "@/components/story-game/WaitingBanner";
import WordCardPicker from "@/components/story-game/WordCardPicker";
import { useRoomList } from "@/components/story-game/useRoomList";
import type { StoryRoomState } from "../../../lib/story-game";

type NamedUser = { nickname?: string; name?: string } | null;

export default function StoryRelayGame() {
  const status = useAuth((s) => s.status);
  const user = useAuth((s) => s.user);
  const fetchMe = useAuth((s) => s.fetchMe);
  const logout = useAuth((s) => s.logout);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useGameSocket(
    status !== "loading" && status !== "anon" ? (user?.id ?? "") : "",
  );

  const connected = useGame((s) => s.connected);
  const myId = useGame((s) => s.myId);
  const room = useGame((s) => s.room);
  const storeError = useGame((s) => s.error);
  const setRoom = useGame((s) => s.setRoom);
  const setError = useGame((s) => s.setError);

  const [joined, setJoined] = useState(false);
  const [joiningRoomId, setJoiningRoomId] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [storyState, setStoryState] = useState<StoryRoomState | null>(null);
  const [selectedWord, setSelectedWord] = useState("");
  const [startingGame, setStartingGame] = useState(false);
  const [toast, setToast] = useState("");

  const {
    rooms,
    loading: roomsLoading,
    refresh,
  } = useRoomList(
    connected && !joined && status !== "loading" && status !== "anon",
  );

  // 로그인 정보로 닉네임 기본값 채우기
  useEffect(() => {
    const u = user as NamedUser;
    const candidate = u?.nickname ?? u?.name ?? "";
    if (candidate) setNickname((prev) => prev || candidate);
  }, [user]);

  // 소켓 이벤트 구독
  useEffect(() => {
    const onDisconnect = () => {
      setJoined(false);
      setStoryState(null);
    };

    const onStoryRoomState = (state: StoryRoomState) => {
      setStoryState(state);
      setJoined(true);
      setError(null);
      setSelectedWord((prev) =>
        prev && state.myCards.wordCards.includes(prev)
          ? prev
          : (state.myCards.wordCards[0] ?? ""),
      );
    };

    const onStoryError = (msg: string) => setToast(msg);

    const onJudgeFailed = (data: { player: string; reason: string }) => {
      setToast(`❌ ${data.player}님의 결말 실패! 판정 결과: "${data.reason}"`);
    };

    socket.on("disconnect", onDisconnect);
    socket.on("story:roomState", onStoryRoomState);
    socket.on("story:errorMsg", onStoryError);
    socket.on("story:judgeFailed", onJudgeFailed);

    return () => {
      socket.off("disconnect", onDisconnect);
      socket.off("story:roomState", onStoryRoomState);
      socket.off("story:errorMsg", onStoryError);
      socket.off("story:judgeFailed", onJudgeFailed);
    };
  }, [setError]);

  /* ---------- 인증 상태 화면 ---------- */

  if (status === "loading") {
    return <main className="p-8 text-gray-500">확인하는 중...</main>;
  }

  if (status === "anon" || !user) {
    return (
      <main className="mx-auto max-w-md p-3">
        <header className="flex flex-none items-center justify-between text-sm">
          <div className="flex items-center gap-3">
            <BrandLockup />
          </div>
        </header>
        <AuthForm />
      </main>
    );
  }

  /* ---------- 핸들러 ---------- */

  const handleJoin = async (targetRoomId: string) => {
    const u = user as NamedUser;
    const fallbackName = u?.nickname ?? u?.name ?? user.id;
    const targetNickname = (nickname || fallbackName).trim();
    const roomToJoin = targetRoomId.trim();

    if (!roomToJoin) return setToast("방 이름을 입력해주세요.");
    if (!targetNickname) return setToast("닉네임을 입력해주세요.");

    setToast("");
    setError(null);
    setJoiningRoomId(roomToJoin);

    const res = await request("story:joinRoom", {
      roomId: roomToJoin,
      nickname: targetNickname,
    });

    setJoiningRoomId(null);

    if (!res.ok) {
      setToast(res.error || "방 입장에 실패했습니다.");
      return;
    }
    setJoined(true);
  };

  const handleStartGame = async () => {
    if (!storyState) return;
    setStartingGame(true);
    setToast("");

    const res = await request("story:startGame", { roomId: storyState.roomId });

    setStartingGame(false);
    if (!res.ok) setToast(res.error || "게임 시작에 실패했습니다.");
  };

  const handleSubmitSentence = async (
    sentence: string,
    claimEnding: boolean,
  ): Promise<boolean> => {
    if (!storyState || !selectedWord) return false;

    const res = await request("story:submitSentence", {
      roomId: storyState.roomId,
      sentence,
      selectedWord,
      claimEnding,
    });

    if (!res.ok) {
      setToast(res.error || "문장 제출에 실패했습니다.");
      return false;
    }
    setToast("");
    return true;
  };

  const handleLeave = async () => {
    await request("story:leaveRoom");
    setRoom(null);
    setJoined(false);
    setStoryState(null);
  };

  const handleSignOut = async () => {
    await request("story:leaveRoom");
    await logout();
  };

  /* ---------- 파생 값 ---------- */

  const activeError = toast || storeError;

  /* ---------- 입장 화면 ---------- */

  if (!joined) {
    return (
      <GameShell>
        <Lobby
          connected={connected}
          nickname={nickname}
          rooms={rooms}
          loading={roomsLoading}
          joiningRoomId={joiningRoomId}
          error={activeError ?? ""}
          onNicknameChange={setNickname}
          onRefresh={refresh}
          onJoin={handleJoin}
        />
      </GameShell>
    );
  }

  if (!storyState) {
    return (
      <GameShell>
        <div className="p-10 text-center text-slate-500">
          방 정보 불러오는 중...
        </div>
      </GameShell>
    );
  }

  /* ---------- 게임 화면 ---------- */

  const maxPlayers = storyState.maxPlayers ?? 5;
  const minPlayers = storyState.minPlayers ?? 2;
  const playerCount = storyState.players.length;
  const currentActorId = myId ?? user.id;

  const isHost = Boolean(
    storyState.hostId === currentActorId ||
    storyState.players.some((p) => p.id === currentActorId && p.isHost),
  );
  const canStartGame =
    storyState.status === "WAITING" &&
    isHost &&
    playerCount >= minPlayers &&
    !startingGame;
  const isMyTurn =
    storyState.status === "PLAYING" &&
    storyState.currentTurnPlayerId === currentActorId;
  const currentTurnPlayer = storyState.players.find((p) => p.isTurn);
  const playerOrder = storyState.players.map((p) => p.nickname);

  return (
    <GameShell>
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        <PlayerBar
          players={storyState.players}
          status={storyState.status}
          maxPlayers={maxPlayers}
          showLeave={Boolean(room)}
          onLeave={handleLeave}
          onSignOut={handleSignOut}
        />

        {storyState.status === "WAITING" && (
          <WaitingBanner
            count={playerCount}
            minPlayers={minPlayers}
            maxPlayers={maxPlayers}
            isHost={isHost}
            canStart={canStartGame}
            starting={startingGame}
            onStart={handleStartGame}
          />
        )}

        {activeError && <ErrorBanner message={activeError} />}

        {storyState.status === "FINISHED" && storyState.winner && (
          <ResultBanner
            nickname={storyState.winner.nickname}
            reason={storyState.winner.reason}
          />
        )}

        <StoryBoard story={storyState.story} playerOrder={playerOrder} />

        <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
          <SecretEndingCard ending={storyState.myCards.endingCard} />
          <WordCardPicker
            words={storyState.myCards.wordCards}
            selected={selectedWord}
            onSelect={setSelectedWord}
          />
        </div>

        {storyState.status === "JUDGING" ? (
          <JudgingNotice />
        ) : (
          <SentenceForm
            isMyTurn={isMyTurn}
            isWaiting={storyState.status === "WAITING"}
            selectedWord={selectedWord}
            currentTurnName={currentTurnPlayer?.nickname}
            onSubmit={handleSubmitSentence}
          />
        )}
      </div>
    </GameShell>
  );
}
