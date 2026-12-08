// components/ReportModal.tsx
"use client";

import { useState } from "react";
import { SERVER_URL } from "@/lib/api";

const KINDS = [
  { value: "NICKNAME", label: "부적절한 닉네임" },
  { value: "CHAT", label: "채팅 욕설, 도배" },
  { value: "OTHER", label: "기타 (게임 방해 등)" },
] as const;

type Kind = (typeof KINDS)[number]["value"];

export default function ReportModal({
  targetId,
  targetName,
  defaultKind = "OTHER",
  onClose,
}: {
  targetId: string;
  targetName: string;
  defaultKind?: Kind;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<Kind>(defaultKind);
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`${SERVER_URL}/api/reports`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId, kind, detail }),
      });
      if (res.ok) {
        setMsg({ ok: true, text: "신고가 접수되었어요. 검토 후 조치할게요." });
        setTimeout(onClose, 1200);
      } else {
        const j = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setMsg({ ok: false, text: j?.message ?? "신고에 실패했어요." });
      }
    } catch {
      setMsg({ ok: false, text: "네트워크 오류가 발생했어요." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold">{targetName} 님 신고</h2>

        <div className="space-y-2">
          {KINDS.map((k) => (
            <label key={k.value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="kind"
                checked={kind === k.value}
                onChange={() => setKind(k.value)}
              />
              {k.label}
            </label>
          ))}
        </div>

        <textarea
          className="w-full rounded-lg border border-gray-300 p-3 text-sm outline-none focus:border-blue-500"
          rows={3}
          maxLength={300}
          placeholder="자세한 내용 (선택)"
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
        />

        {msg && (
          <p
            className={`text-sm ${msg.ok ? "text-green-600" : "text-red-600"}`}
          >
            {msg.text}
          </p>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-gray-300 p-3 text-sm"
          >
            취소
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy || msg?.ok}
            className="flex-1 rounded-lg bg-red-600 p-3 text-sm font-medium text-white disabled:opacity-50"
          >
            신고하기
          </button>
        </div>
      </div>
    </div>
  );
}
