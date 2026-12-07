"use client";

import { useEffect, useState } from "react";
import { DataTable, ErrorText, Panel } from "@/components/admin/ui";
import { adminApi } from "@/lib/adminApi";
import { useAdminData } from "@/lib/useAdminData";

interface Settings {
  maintenance: boolean;
  announcement: { enabled: boolean; text: string };
}
interface Log {
  id: string;
  adminName: string;
  action: string;
  target: string | null;
  createdAt: string;
}

export default function SettingsPage() {
  const s = useAdminData<Settings>("/admin/settings");
  const audit = useAdminData<{ items: Log[] }>("/admin/audit");
  const [maintenance, setMaintenance] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!s.data) return;
    setMaintenance(s.data.maintenance);
    setEnabled(s.data.announcement.enabled);
    setText(s.data.announcement.text);
  }, [s.data]);

  const save = async () => {
    const r = await adminApi("/admin/settings", "PUT", {
      maintenance,
      announcement: { enabled, text },
    });
    setMsg(r.ok ? "저장했어요." : r.error);
    audit.reload();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">설정</h1>
      {s.error && <ErrorText text={s.error} />}
      <Panel title="점검 모드와 공지">
        <div className="space-y-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={maintenance}
              onChange={(e) => setMaintenance(e.target.checked)}
            />
            <span>
              <b>점검 모드</b> · 켜면 새 방을 만들 수 없어요 (진행 중인 판은
              계속돼요)
            </span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span>
              <b>공지 배너 표시</b>
            </span>
          </label>
          <div>
            <label htmlFor="ann" className="mb-1 block text-xs text-muted">
              공지 문구 (200자까지)
            </label>
            <textarea
              id="ann"
              value={text}
              maxLength={200}
              onChange={(e) => setText(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-line bg-white p-2 outline-none focus:border-brand-purple"
            />
          </div>
          <div className="flex items-center gap-3">
            <button onClick={save} className="btn-primary px-6">
              저장
            </button>
            {msg && <span className="text-muted">{msg}</span>}
          </div>
        </div>
      </Panel>

      <Panel title="감사 로그" note="최근 100건">
        {audit.error && <ErrorText text={audit.error} />}
        {audit.data && (
          <DataTable
            rows={audit.data.items}
            rowKey={(r) => r.id}
            columns={[
              {
                head: "시각",
                cell: (r) =>
                  new Date(r.createdAt).toLocaleString("ko-KR", {
                    dateStyle: "short",
                    timeStyle: "short",
                  }),
              },
              { head: "관리자", cell: (r) => r.adminName },
              { head: "행동", cell: (r) => r.action },
              { head: "대상", cell: (r) => r.target ?? "-" },
            ]}
          />
        )}
      </Panel>
    </div>
  );
}
