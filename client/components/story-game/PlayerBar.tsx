import {
  STATUS_LABEL,
  type StoryPlayer,
  type StoryStatus,
} from "../../lib/story-game";
import { toneFor } from "../../lib/story-game-tone";

interface Props {
  players: StoryPlayer[];
  status: StoryStatus;
  maxPlayers: number;
  showLeave: boolean;
  onLeave: () => void;
  onSignOut: () => void;
}

export default function PlayerBar({
  players,
  status,
  maxPlayers,
  showLeave,
  onLeave,
  onSignOut,
}: Props) {
  const order = players.map((p) => p.nickname);

  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-semibold text-slate-500">
          {players.length}/{maxPlayers}명
        </span>

        {players.map((p) => {
          const tone = toneFor(p.nickname, order);
          const active = status === "PLAYING" && p.isTurn;

          return (
            <span
              key={p.id}
              className={`inline-flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm font-medium transition ${
                active
                  ? "bg-amber-300 text-slate-900 ring-2 ring-amber-400 ring-offset-2 ring-offset-[#EDF0F7]"
                  : "bg-white text-slate-700 ring-1 ring-slate-200"
              }`}
            >
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold text-white ${tone.dot}`}
              >
                {p.nickname.slice(0, 1)}
              </span>
              {p.isHost && <span aria-label="방장">👑</span>}
              {p.nickname}
              {active && <span aria-label="작성 중">✍️</span>}
            </span>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <span className="rounded-full bg-slate-200/70 px-2.5 py-1 text-xs font-medium text-slate-600">
          {STATUS_LABEL[status]}
        </span>
        {showLeave && (
          <button
            type="button"
            onClick={onLeave}
            className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50"
          >
            방 나가기
          </button>
        )}
        <button
          type="button"
          onClick={onSignOut}
          className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
        >
          로그아웃
        </button>
      </div>
    </header>
  );
}
