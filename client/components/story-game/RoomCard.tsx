import { STATUS_LABEL, type RoomSummary } from "../../lib/story-game";

interface Props {
  room: RoomSummary;
  joining: boolean;
  onJoin: (roomId: string) => void;
}

export default function RoomCard({ room, joining, onJoin }: Props) {
  const full = room.playerCount >= room.maxPlayers;
  const waiting = room.status === "WAITING";
  const joinable = waiting && !full;

  const buttonLabel = joining
    ? "입장 중…"
    : full && waiting
      ? "가득 참"
      : waiting
        ? "참여"
        : "진행 중";

  return (
    <li className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 transition hover:ring-indigo-300">
      <div className="min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <h3 className="truncate text-[15px] font-semibold">{room.roomId}</h3>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
              waiting
                ? "bg-teal-50 text-teal-700"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {STATUS_LABEL[room.status]}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="flex items-center gap-1" aria-hidden>
            {Array.from({ length: room.maxPlayers }).map((_, i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full ${
                  i < room.playerCount ? "bg-indigo-500" : "bg-slate-200"
                }`}
              />
            ))}
          </span>
          <span>
            {room.playerCount}/{room.maxPlayers}명
          </span>
          {room.hostNickname && <span>👑 {room.hostNickname}</span>}
        </div>
      </div>

      <button
        type="button"
        disabled={!joinable || joining}
        onClick={() => onJoin(room.roomId)}
        className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 disabled:bg-slate-200 disabled:text-slate-400"
      >
        {buttonLabel}
      </button>
    </li>
  );
}
