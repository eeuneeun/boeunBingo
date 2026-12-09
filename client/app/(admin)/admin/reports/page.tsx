"use client";

import { useState } from "react";
import { ErrorText, Panel } from "@/components/admin/ui";
import { adminApi } from "@/lib/adminApi";
import { useAdminData } from "@/lib/useAdminData";

interface Item {
  id: string;
  reporterId: string;
  targetId: string;
  kind: "NICKNAME" | "CHAT" | "OTHER";
  detail: string | null;
  roomCode: string | null;
  status: "OPEN" | "RESOLVED" | "DISMISSED";
  handledBy: string | null;
  handledAt: string | null;
  note: string | null;
  createdAt: string;
  reporterName: string;
  targetName: string;
  targetStatus: "ACTIVE" | "BANNED" | null;
  targetSuspendedUntil: string | null; // 기간제 정지가 풀리는 시각
  targetTotal: number; // 이 대상이 받은 전체 신고 수
  targetOpen: number; // 그중 처리 대기 수
  targetConfirmed: number; // 마지막 정지 이후 처리 완료된 신고자 수
}

interface ReportsData {
  items: Item[];
  threshold: number; // 자동 정지 기준 횟수
  days: number; // 자동 정지 기간(일)
}

interface ActResult {
  ok: boolean;
  action: "ban" | "suspend" | null;
  auto: boolean;
  suspendedUntil: string | null;
}

const TABS = [
  ["OPEN", "처리 대기"],
  ["RESOLVED", "처리 완료"],
  ["DISMISSED", "기각"],
  ["ALL", "전체"],
] as const;

const KIND_LABEL: Record<Item["kind"], string> = {
  NICKNAME: "부적절한 닉네임",
  CHAT: "채팅 욕설·도배",
  OTHER: "기타",
};

const STATUS_LABEL: Record<Item["status"], string> = {
  OPEN: "대기",
  RESOLVED: "처리 완료",
  DISMISSED: "기각",
};

type Mode = "none" | "ban" | "suspend";

// 서버가 내려준 문자열을 그대로 변환한다. (인자 없는 new Date()는 쓰지 않는다.)
const when = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const untilText = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function ReportsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("OPEN");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const reports = useAdminData<ReportsData>(`/admin/reports?status=${tab}`);
  const items = reports.data?.items ?? [];
  const threshold = reports.data?.threshold ?? 5;
  const days = reports.data?.days ?? 3;

  const act = async (r: Item, status: "RESOLVED" | "DISMISSED", mode: Mode) => {
    if (
      mode === "ban" &&
      !window.confirm(`${r.targetName} 님을 영구 차단할까요?`)
    )
      return;
    if (
      mode === "suspend" &&
      !window.confirm(`${r.targetName} 님을 ${days}일 정지할까요?`)
    )
      return;

    setBusy(r.id);
    setFlash(null);
    const res = await adminApi<ActResult>(`/admin/reports/${r.id}`, "PATCH", {
      status,
      note: notes[r.id] ?? "",
      ban: mode === "ban",
      suspendDays: mode === "suspend" ? days : undefined,
    });
    setBusy(null);

    if (!res.ok) {
      setFlash({ ok: false, text: res.error });
      return;
    }
    const d = res.data;
    let text = "처리 완료로 표시했어요.";
    if (status === "DISMISSED") text = "기각했어요.";
    else if (d.action === "ban") text = "영구 차단하고 처리했어요.";
    else if (d.action === "suspend" && d.suspendedUntil)
      text = `${d.auto ? `신고 ${threshold}회 누적으로 자동 정지됐어요` : "정지했어요"} (${untilText(d.suspendedUntil)}까지).`;
    setFlash({ ok: true, text });
    reports.reload();
    window.dispatchEvent(new Event("reports:changed")); // 메뉴 뱃지 갱신
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">신고 관리</h1>
        <div role="tablist" className="flex gap-2 text-sm">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`rounded-full border px-3 py-1 ${
                tab === k
                  ? "border-brand-purple bg-tint text-brand-purple"
                  : "border-line text-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-muted">
        &lsquo;처리 완료&rsquo;한 신고가 서로 다른 신고자 기준 {threshold}회에
        이르면 {days}일간 자동 정지돼요. 기각한 신고는 세지 않아요.
      </p>

      {flash && (
        <p
          className={`text-sm ${flash.ok ? "text-brand-purple" : "text-red-600"}`}
        >
          {flash.text}
        </p>
      )}
      {reports.error && <ErrorText text={reports.error} />}

      {reports.data && items.length === 0 && (
        <Panel title="신고 내역">
          <p className="text-sm text-muted">해당하는 신고가 없어요.</p>
        </Panel>
      )}

      <div className="space-y-3">
        {items.map((r) => {
          const open = r.status === "OPEN";
          const banned = r.targetStatus === "BANNED";
          return (
            <Panel
              key={r.id}
              title={`${r.targetName} 님 · ${KIND_LABEL[r.kind]}`}
              note={`${STATUS_LABEL[r.status]} · ${when(r.createdAt)}`}
            >
              <div className="space-y-3 text-sm">
                <dl className="grid grid-cols-[5rem_1fr] gap-y-1">
                  <dt className="text-muted">신고자</dt>
                  <dd>{r.reporterName}</dd>
                  <dt className="text-muted">대상 상태</dt>
                  <dd>
                    {banned ? (
                      r.targetSuspendedUntil ? (
                        <span className="text-red-600">
                          정지 중 ({untilText(r.targetSuspendedUntil)}까지)
                        </span>
                      ) : (
                        <span className="text-red-600">영구 차단</span>
                      )
                    ) : (
                      "정상"
                    )}
                  </dd>
                  <dt className="text-muted">누적 신고</dt>
                  <dd>
                    전체 {r.targetTotal}건
                    {r.targetOpen > 1 && ` (대기 ${r.targetOpen}건)`} · 확정{" "}
                    <b>
                      {r.targetConfirmed}/{threshold}
                    </b>
                  </dd>
                  {r.roomCode && (
                    <>
                      <dt className="text-muted">방 코드</dt>
                      <dd className="tracking-widest">{r.roomCode}</dd>
                    </>
                  )}
                  <dt className="text-muted">내용</dt>
                  <dd className="whitespace-pre-wrap break-words">
                    {r.detail || "(작성된 내용 없음)"}
                  </dd>
                </dl>

                {open ? (
                  <>
                    <textarea
                      className="w-full rounded-lg border border-line p-2 text-sm outline-none focus:border-brand-purple"
                      rows={2}
                      maxLength={300}
                      placeholder="관리자 메모 (선택)"
                      value={notes[r.id] ?? ""}
                      onChange={(e) =>
                        setNotes((n) => ({ ...n, [r.id]: e.target.value }))
                      }
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy === r.id}
                        onClick={() => act(r, "RESOLVED", "none")}
                        className="rounded-lg bg-brand-purple px-4 py-2 text-white disabled:opacity-50"
                      >
                        처리 완료
                      </button>
                      {!banned && (
                        <>
                          <button
                            type="button"
                            disabled={busy === r.id}
                            onClick={() => act(r, "RESOLVED", "suspend")}
                            className="rounded-lg border border-red-300 px-4 py-2 text-red-600 disabled:opacity-50"
                          >
                            {days}일 정지
                          </button>
                          <button
                            type="button"
                            disabled={busy === r.id}
                            onClick={() => act(r, "RESOLVED", "ban")}
                            className="rounded-lg bg-red-600 px-4 py-2 text-white disabled:opacity-50"
                          >
                            영구 차단
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={busy === r.id}
                        onClick={() => act(r, "DISMISSED", "none")}
                        className="rounded-lg border border-line px-4 py-2 text-muted disabled:opacity-50"
                      >
                        기각
                      </button>
                    </div>
                  </>
                ) : (
                  r.note && (
                    <p className="rounded-lg bg-tint p-2 text-muted">
                      메모: {r.note}
                    </p>
                  )
                )}
              </div>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
