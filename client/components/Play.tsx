'use client';

import { useMemo } from 'react';
import ItemCell from '@/components/ItemCell';
import RiotNotice from '@/components/RiotNotice';
import { request } from '@/lib/socket';
import { useGame } from '@/store/gameStore';

export default function Play() {
  const room = useGame((s) => s.room)!;
  const myId = useGame((s) => s.myId);
  const error = useGame((s) => s.error);
  const setError = useGame((s) => s.setError);

  const byId = useMemo(() => new Map(room.pool.map((p) => [p.id, p])), [room.pool]);
  const marked = new Set(room.marked);
  const lastPicked = room.marked[room.marked.length - 1];
  const myTurn = room.phase === 'playing' && room.turnPlayerId === myId;
  const me = room.players.find((p) => p.id === myId);
  const opp = room.players.find((p) => p.id !== myId);
  const isChampions = room.mode === 'champions';

  const pick = async (id: string) => {
    setError(null);
    const res = await request('game:pick', { item: id });
    if (!res.ok) setError(res.error ?? '요청에 실패했습니다.');
  };

  let status = myTurn ? '내 차례입니다. 칸을 고르세요.' : '상대의 차례입니다.';
  if (room.phase === 'finished') {
    if (room.winnerId === 'draw') status = '무승부입니다.';
    else status = room.winnerId === myId ? '승리했습니다!' : '패배했습니다.';
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div
          className={`rounded-lg border p-3 ${
            myTurn ? 'border-blue-500 bg-blue-50 text-blue-900' : 'border-gray-200 text-gray-700'
          }`}
        >
          <p className="font-medium">{me?.nickname} (나)</p>
          <p>{me?.lines ?? 0}줄 완성</p>
        </div>
        <div
          className={`rounded-lg border p-3 ${
            room.phase === 'playing' && !myTurn
              ? 'border-blue-500 bg-blue-50 text-blue-900'
              : 'border-gray-200 text-gray-700'
          }`}
        >
          <p className="font-medium">{opp?.nickname ?? '상대 없음'}</p>
          <p>{opp?.lines ?? 0}줄 완성</p>
        </div>
      </div>

      <p className="text-lg font-semibold">{status}</p>

      <div className="grid grid-cols-5 gap-1.5">
        {(room.myBoard ?? []).map((id) => {
          const item = byId.get(id);
          if (!item) return null;
          const isMarked = marked.has(id);
          return (
            <ItemCell
              key={id}
              item={item}
              mode={room.mode}
              state={isMarked ? (id === lastPicked ? 'last' : 'marked') : 'idle'}
              disabled={!myTurn || isMarked}
              onClick={() => pick(id)}
            />
          );
        })}
      </div>

      {room.marked.length > 0 && (
        <section className="space-y-1">
          <h3 className="text-xs font-medium text-gray-500">
            지금까지 고른 항목 ({room.marked.length}/{room.pool.length})
          </h3>
          <div className="flex flex-wrap gap-1">
            {room.marked.map((id) => {
              const item = byId.get(id);
              if (!item) return null;
              return isChampions && item.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={id}
                  src={item.image}
                  alt={item.label}
                  title={item.label}
                  draggable={false}
                  className="h-7 w-7 rounded border border-gray-300 object-cover"
                />
              ) : (
                <span
                  key={id}
                  className="rounded border border-gray-300 px-1.5 text-xs leading-6 text-gray-700"
                >
                  {item.label}
                </span>
              );
            })}
          </div>
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {isChampions && <RiotNotice />}
    </div>
  );
}
