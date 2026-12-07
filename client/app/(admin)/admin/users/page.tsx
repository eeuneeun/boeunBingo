"use client";

import { useState } from "react";
import StatCard from "@/components/admin/StatCard";
import {
  DataTable,
  ErrorText,
  LineChart,
  Panel,
  num,
  shortDate,
} from "@/components/admin/ui";
import { adminApi } from "@/lib/adminApi";
import { useAdminData } from "@/lib/useAdminData";

interface Summary {
  total: number;
  banned: number;
  new7: number;
  dau: number;
  wau: number;
  mau: number;
  signups: { date: string; count: number }[];
}
interface Row {
  id: string;
  email: string;
  nickname: string;
  role: string;
  status: string;
  createdAt: string;
  matches: number;
}
interface List {
  total: number;
  page: number;
  pages: number;
  items: Row[];
}
interface Detail {
  user: Row;
  total: number;
  wins: number;
  recent: {
    won: boolean;
    lines: number;
    mode: string;
    endedAt: string;
    endReason: string;
    players: number;
  }[];
  logs: { action: string; admin: string; at: string }[];
}

const when = (s: string) =>
  new Date(s).toLocaleString("ko-KR", {
    dateStyle: "short",
    timeStyle: "short",
  });

export default function UsersPage() {
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const sum = useAdminData<Summary>("/admin/users/summary");
  const list = useAdminData<List>(
    `/admin/users?q=${encodeURIComponent(q)}&page=${page}`,
  );
  const det = useAdminData<Detail>(sel ? `/admin/users/${sel}` : "");

  const toggleBan = async (d: Detail) => {
    const banning = d.user.status !== "BANNED";
    let reason = "";
    if (banning) {
      const r = window.prompt(
        `${d.user.nickname}님을 정지할까요? 사유를 입력하세요.`,
      );
      if (r === null) return;
      reason = r;
    } else if (!window.confirm(`${d.user.nickname}님의 정지를 해제할까요?`))
      return;
    const res = await adminApi(`/admin/users/${d.user.id}/status`, "PATCH", {
      status: banning ? "BANNED" : "ACTIVE",
      reason,
    });
    setMsg(res.ok ? "변경했어요." : res.error);
    list.reload();
    det.reload();
    sum.reload();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">사용자</h1>
      {sum.error && <ErrorText text={sum.error} />}
      {sum.data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <StatCard label="전체 회원" value={num(sum.data.total)} />
            <StatCard label="DAU" value={sum.data.dau} hint="오늘" />
            <StatCard label="WAU" value={sum.data.wau} hint="최근 7일" />
            <StatCard label="MAU" value={sum.data.mau} hint="최근 30일" />
            <StatCard label="7일 신규" value={sum.data.new7} />
            <StatCard label="정지" value={sum.data.banned} />
          </div>
          <LineChart
            title="일별 신규 가입 (30일)"
            data={sum.data.signups.map((s) => ({
              label: shortDate(s.date),
              value: s.count,
            }))}
          />
        </>
      )}

      <Panel
        title="회원 목록"
        note={list.data ? `${num(list.data.total)}명` : ""}
      >
        <form
          className="mb-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQ(input.trim());
          }}
        >
          <label htmlFor="user-q" className="sr-only">
            검색
          </label>
          <input
            id="user-q"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="이메일 또는 닉네임"
            className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 outline-none focus:border-brand-purple"
          />
          <button className="rounded-lg bg-ink px-4 text-sm text-white">
            검색
          </button>
        </form>
        {list.error && <ErrorText text={list.error} />}
        {list.data && (
          <>
            <DataTable
              rows={list.data.items}
              rowKey={(r) => r.id}
              onRow={(r) => {
                setSel(r.id);
                setMsg(null);
              }}
              columns={[
                { head: "닉네임", cell: (r) => r.nickname },
                { head: "이메일", cell: (r) => r.email },
                { head: "판 수", right: true, cell: (r) => r.matches },
                { head: "가입일", cell: (r) => when(r.createdAt) },
                {
                  head: "상태",
                  cell: (r) =>
                    r.role === "ADMIN"
                      ? "관리자"
                      : r.status === "BANNED"
                        ? "정지"
                        : "정상",
                },
              ]}
            />
            <div className="mt-3 flex items-center justify-between text-sm">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="rounded-lg border border-line px-3 py-1 disabled:opacity-40"
              >
                이전
              </button>
              <span className="text-muted">
                {list.data.page} / {list.data.pages}
              </span>
              <button
                disabled={page >= list.data.pages}
                onClick={() => setPage(page + 1)}
                className="rounded-lg border border-line px-3 py-1 disabled:opacity-40"
              >
                다음
              </button>
            </div>
          </>
        )}
      </Panel>

      {sel && (
        <Panel title="사용자 상세" note={det.data?.user.email}>
          {det.error && <ErrorText text={det.error} />}
          {det.data && (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p>
                  <b>{det.data.user.nickname}</b> · 전적 {det.data.total}판{" "}
                  {det.data.wins}승
                  {det.data.total
                    ? ` (${Math.round((det.data.wins / det.data.total) * 100)}%)`
                    : ""}
                </p>
                {det.data.user.role !== "ADMIN" && (
                  <button
                    onClick={() => toggleBan(det.data!)}
                    className={`rounded-lg px-3 py-1.5 text-white ${det.data.user.status === "BANNED" ? "bg-ink" : "bg-red-600"}`}
                  >
                    {det.data.user.status === "BANNED" ? "정지 해제" : "정지"}
                  </button>
                )}
              </div>
              {msg && <p className="text-muted">{msg}</p>}
              <DataTable
                rows={det.data.recent}
                rowKey={(r) => r.endedAt}
                columns={[
                  { head: "종료", cell: (r) => when(r.endedAt) },
                  { head: "결과", cell: (r) => (r.won ? "승리" : "패배") },
                  { head: "줄", right: true, cell: (r) => r.lines },
                  {
                    head: "모드",
                    cell: (r) => (r.mode === "champions" ? "챔피언" : "숫자"),
                  },
                ]}
              />
              {det.data.logs.length > 0 && (
                <ul className="space-y-1 text-xs text-muted">
                  {det.data.logs.map((l) => (
                    <li key={l.at + l.action}>
                      {when(l.at)} · {l.action} · {l.admin}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
