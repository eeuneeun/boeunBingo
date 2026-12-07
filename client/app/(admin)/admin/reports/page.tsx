"use client";

import { useState } from "react";
import { ErrorText, Panel } from "@/components/admin/ui";
import { adminApi } from "@/lib/adminApi";
import { useAdminData } from "@/lib/useAdminData";

interface Item {
  id: string;
  kind: string;
  detail: string;
  status: string;
  note: string | null;
  createdAt: string;
  reporterName: string;
  targetName: string;
  targetStatus: string | null;
}
const KIND: Record<string, string> = {
  NICKNAME: "닉네임",
  CHAT: "채팅",
  OTHER: "기타",
};
const STATUS: Record<string, string> = {
  OPEN: "접수",
  RESOLVED: "처리 완료",
  DISMISSED: "기각",
};

export default function ReportsPage() {
  const [status, setStatus] = useState<"OPEN" | "ALL">("OPEN");
  const { data, error, reload } = useAdminData<{ items: Item[] }>(
    `/admin/reports?status=${status}`,
  );

  const handle = async (
    id: string,
    next: "RESOLVED" | "DISMISSED",
    ban = false,
  ) => {
    const note = window.prompt("처리 메모 (선택)") ?? "";
    await adminApi(`/admin/reports/${id}`, "PATCH", {
      status: next,
      note,
      ban,
    });
    reload();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">신고·제재</h1>
        <div role="tablist" className="flex gap-2 text-sm">
          {(["OPEN", "ALL"] as const).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={status === s}
              onClick={() => setStatus(s)}
              className={`rounded-full border px-3 py-1 ${status === s ? "border-brand-purple bg-tint text-brand-purple" : "border-line text-muted"}`}
            >
              {s === "OPEN" ? "접수된 신고" : "전체"}
            </button>
          ))}
        </div>
      </div>
      {error && <ErrorText text={error} />}
      {data && data.items.length === 0 && (
        <Panel title="신고">
          <p className="py-6 text-center text-sm text-muted">신고가 없어요.</p>
        </Panel>
      )}
      <ul className="space-y-3">
        {data?.items.map((r) => (
          <li key={r.id} className="card-brand space-y-2 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <b>{r.targetName}</b>{" "}
                <span className="text-muted">
                  ← {r.reporterName} · {KIND[r.kind] ?? r.kind}
                </span>
              </p>
              <span className="rounded-full bg-tint px-2.5 py-0.5 text-xs text-brand-purple">
                {STATUS[r.status] ?? r.status}
              </span>
            </div>
            {r.detail && <p className="whitespace-pre-wrap">{r.detail}</p>}
            <p className="text-xs text-muted">
              {new Date(r.createdAt).toLocaleString("ko-KR")}
              {r.note ? ` · 메모: ${r.note}` : ""}
            </p>
            {r.status === "OPEN" && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handle(r.id, "RESOLVED")}
                  className="rounded-lg border border-line px-3 py-1.5"
                >
                  처리 완료
                </button>
                <button
                  onClick={() => handle(r.id, "DISMISSED")}
                  className="rounded-lg border border-line px-3 py-1.5"
                >
                  기각
                </button>
                {r.targetStatus !== "BANNED" && (
                  <button
                    onClick={() =>
                      window.confirm(
                        `${r.targetName}님을 정지하고 처리할까요?`,
                      ) && handle(r.id, "RESOLVED", true)
                    }
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-white"
                  >
                    정지하고 처리
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
