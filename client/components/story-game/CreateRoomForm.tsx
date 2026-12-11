"use client";

import { useState } from "react";

interface Props {
  disabled: boolean;
  onCreate: (roomId: string) => void;
}

export default function CreateRoomForm({ disabled, onCreate }: Props) {
  const [name, setName] = useState("");

  const submit = () => {
    const roomId = name.trim();
    if (!roomId) return;
    onCreate(roomId);
    setName("");
  };

  return (
    <div className="flex gap-2 rounded-2xl bg-indigo-50 p-3">
      <input
        className="min-w-0 flex-1 rounded-xl border border-transparent bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        placeholder="새 방 이름 (예: 금요일-밤)"
        value={name}
        maxLength={30}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) submit();
        }}
      />
      <button
        type="button"
        onClick={submit}
        disabled={disabled || !name.trim()}
        className="shrink-0 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 disabled:bg-slate-200 disabled:text-slate-400"
      >
        방 만들기
      </button>
    </div>
  );
}
