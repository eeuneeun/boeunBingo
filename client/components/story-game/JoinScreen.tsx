interface Props {
  connected: boolean;
  roomValue: string;
  roomLocked: boolean;
  nickname: string;
  error: string;
  onRoomChange: (v: string) => void;
  onNicknameChange: (v: string) => void;
  onJoin: () => void;
}

export default function JoinScreen({
  connected,
  roomValue,
  roomLocked,
  nickname,
  error,
  onRoomChange,
  onNicknameChange,
  onJoin,
}: Props) {
  return (
    <div className="mx-auto max-w-md px-4 pt-16">
      <div className="space-y-6 rounded-3xl bg-white p-7 shadow-[0_8px_30px_-12px_rgba(27,35,64,0.25)]">
        <div className="space-y-2">
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${
              connected ? "text-teal-700" : "text-slate-400"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connected ? "bg-teal-500" : "animate-pulse bg-slate-300"
              }`}
            />
            {connected ? "서버에 연결됨" : "서버에 연결하는 중…"}
          </span>
          <h1 className="text-2xl font-bold leading-snug tracking-tight">
            단어 이어달리기
            <br />
            결말 게임
          </h1>
          <p className="text-sm text-slate-500">
            단어 카드로 문장을 이어 쓰고, 나만의 비밀 결말에 먼저 도착하세요.
          </p>
        </div>

        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-600">방 코드</span>
            <input
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100 disabled:text-slate-400"
              placeholder="예: room-1"
              value={roomValue}
              disabled={roomLocked}
              onChange={(e) => onRoomChange(e.target.value)}
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-600">닉네임</span>
            <input
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-100"
              placeholder="게임에서 쓸 이름"
              value={nickname}
              onChange={(e) => onNicknameChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) onJoin();
              }}
            />
          </label>
        </div>

        {error && <p className="text-sm text-rose-600">{error}</p>}

        <button
          type="button"
          onClick={onJoin}
          disabled={!connected}
          className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 disabled:bg-slate-200 disabled:text-slate-400"
        >
          방에 입장하기
        </button>
      </div>
    </div>
  );
}
