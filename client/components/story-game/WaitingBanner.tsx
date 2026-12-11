interface Props {
  count: number;
  minPlayers: number;
  maxPlayers: number;
  isHost: boolean;
  canStart: boolean;
  starting: boolean;
  onStart: () => void;
}

export default function WaitingBanner({
  count,
  minPlayers,
  maxPlayers,
  isHost,
  canStart,
  starting,
  onStart,
}: Props) {
  const enough = count >= minPlayers;

  const message = enough
    ? isHost
      ? "준비됐어요. 시작 버튼을 눌러 첫 문장을 열어주세요."
      : "방장이 게임을 시작하길 기다리고 있어요."
    : `${minPlayers - count}명 더 들어오면 시작할 수 있어요.`;

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <div className="space-y-2">
        <div className="flex items-center gap-1.5" aria-hidden>
          {Array.from({ length: maxPlayers }).map((_, i) => (
            <span
              key={i}
              className={`h-2 w-6 rounded-full ${
                i < count ? "bg-indigo-500" : "bg-slate-200"
              }`}
            />
          ))}
        </div>
        <p className="text-sm font-semibold">
          플레이어를 기다리는 중 ({count}/{maxPlayers})
        </p>
        <p className="text-xs text-slate-500">{message}</p>
      </div>

      {isHost && (
        <button
          type="button"
          onClick={onStart}
          disabled={!canStart}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 disabled:bg-slate-200 disabled:text-slate-400"
        >
          {starting ? "시작하는 중…" : "게임 시작"}
        </button>
      )}
    </section>
  );
}
