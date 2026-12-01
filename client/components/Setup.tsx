"use client";

import { useState } from "react";
import ItemFace from "@/components/ItemFace";
import { request } from "@/lib/socket";
import { useGame } from "@/store/gameStore";

function shuffle(items: number[]): number[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function Setup() {
  const room = useGame((s) => s.room)!;
  const myId = useGame((s) => s.myId);
  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);
  const [board, setBoard] = useState<number[]>(() => shuffle(room.items));
  const [sel, setSel] = useState<number | null>(null); // 위치를 바꾸려고 선택한 칸

  const me = room.players.find((p) => p.id === myId);
  const ready = me?.ready ?? false;
  const shown = ready && room.myBoard ? room.myBoard : board;

  // 추가: 방장/시작 조건
  const isHost = room.hostId === myId;
  const maxPlayers = room.maxPlayers ?? 5;
  const canStart =
    room.players.length >= 2 && room.players.every((p) => p.ready);

  const onCell = (i: number) => {
    if (ready) return;
    if (sel === null) {
      setSel(i);
      return;
    }
    if (sel !== i) {
      setBoard((b) => {
        const next = [...b];
        [next[sel], next[i]] = [next[i], next[sel]];
        return next;
      });
    }
    setSel(null);
  };

  const reshuffle = () => {
    setBoard(shuffle(room.items));
    setSel(null);
  };

  const sendReady = async () => {
    setError(null);
    const res = await request("game:ready", { board });
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

  // 추가: 방장이 게임 시작
  const startGame = async () => {
    setError(null);
    const res = await request("game:start");
    if (!res.ok) setError(res.error ?? "요청에 실패했습니다.");
  };

  return (
    <div
      className="slim-scroll space-y-3 overflow-y-auto overflow-x-hidden pr-1"
      style={{ height: "calc(100vh - 220px)" }}
    >
      <div>
        <p className="text-sm text-gray-500">
          방 코드 · {room.gameType === "champion" ? "챔피언 빙고" : "숫자 빙고"}
        </p>
        <h2 className="text-3xl font-bold tracking-[0.3em]">{room.id}</h2>
      </div>

      {/* 변경: 참가자 수 표시 */}
      <p className="text-xs text-gray-500">
        참가자 {room.players.length}/{maxPlayers}명
      </p>
      <ul className="space-y-1 text-sm">
        {room.players.map((p) => (
          <li key={p.id} className="flex justify-between">
            <span>
              {p.nickname}
              {p.id === myId && " (나)"}
              {p.id === room.hostId && (
                <span className="ml-1 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">
                  방장
                </span>
              )}
            </span>
            <span className={p.ready ? "text-green-600" : "text-gray-400"}>
              {p.ready ? "준비 완료" : "준비 중"}
            </span>
          </li>
        ))}
        {room.players.length < 2 && (
          <li className="text-gray-400">
            다른 플레이어가 들어오기를 기다리는 중...
          </li>
        )}
      </ul>

      <div>
        {!ready && (
          <p className="mb-2 text-xs text-gray-500">
            칸 두 개를 차례로 누르면 위치가 바뀌어요.
          </p>
        )}
        <div className="mx-auto grid max-w-[400px] grid-cols-5 gap-1.5 p-2">
          {shown.map((n, i) => (
            <button
              key={n}
              type="button"
              disabled={ready}
              onClick={() => onCell(i)}
              className={[
                "relative flex aspect-square items-center justify-center rounded-lg border bg-white text-lg font-medium text-gray-900 transition",
                sel === i
                  ? "border-amber-400 ring-2 ring-amber-400 ring-offset-2"
                  : "border-gray-300",
                !ready ? "hover:border-blue-400 hover:shadow-md" : "",
              ].join(" ")}
            >
              <ItemFace id={n} gameType={room.gameType} />
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          className="flex-1 rounded-lg border border-gray-300 p-3 disabled:opacity-40"
          disabled={ready}
          onClick={reshuffle}
        >
          다시 섞기
        </button>
        <button
          className="flex-1 rounded-lg bg-blue-600 p-3 font-medium text-white disabled:opacity-40"
          disabled={ready}
          onClick={sendReady}
        >
          준비 완료
        </button>
      </div>

      {/* 추가: 방장은 시작 버튼, 나머지는 대기 안내 */}
      {isHost ? (
        <div className="space-y-1">
          <button
            className="w-full rounded-lg bg-gray-900 p-3 font-medium text-white disabled:opacity-40"
            disabled={!canStart}
            onClick={startGame}
          >
            게임 시작
          </button>
          {!canStart && (
            <p className="text-center text-xs text-gray-400">
              2명 이상이 모두 준비하면 시작할 수 있어요.
            </p>
          )}
        </div>
      ) : (
        ready && (
          <p className="text-center text-sm text-gray-500">
            방장이 게임을 시작하기를 기다리는 중...
          </p>
        )
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
