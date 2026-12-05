"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import MiniBars from "@/components/admin/MiniBars";
import StatCard from "@/components/admin/StatCard";
import { api } from "@/lib/api";

interface Overview {
  live: Record<string, number> & { onlineUsers: number };
  today: { visitors: number; newUsers: number; matches: number };
  series: {
    date: string;
    visitors: number;
    matches: number;
    newUsers: number;
  }[];
}

export default function Dashboard() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [at, setAt] = useState<Date | null>(null);

  useEffect(() => {
    let off = false;
    const load = async () => {
      const res = await api<Overview>("/admin/overview");
      if (off) return;
      if (res.ok) {
        setData(res.data);
        setError(null);
        setAt(new Date());
      } else {
        setError(res.error);
      }
    };
    load();
    const t = setInterval(load, 30_000); // 30초마다 새로고침
    return () => {
      off = true;
      clearInterval(t);
    };
  }, []);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-muted">불러오는 중...</p>;

  const day = (d: string) => d.slice(5).replace("-", "/");
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <h1 className="text-2xl font-bold">대시보드</h1>
        {at && (
          <p className="text-xs text-muted">
            {at.toLocaleTimeString("ko-KR")} 기준 · 30초마다 갱신
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="지금 접속 중"
          value={data.live.onlineUsers}
          hint="현재 연결된 사용자"
        />
        <StatCard
          label="오늘 방문자"
          value={data.today.visitors}
          hint="한국 시간 0시부터"
        />
        <StatCard label="오늘 신규 가입" value={data.today.newUsers} />
        <StatCard label="오늘 끝난 판" value={data.today.matches} />
        <StatCard
          label="진행 중인 방"
          value={data.live.playing ?? 0}
          hint={`전체 방 ${data.live.rooms ?? 0}개`}
        />
        <StatCard
          label="열려 있는 공개 방"
          value={data.live.publicOpen ?? 0}
          hint="대기 중"
        />
        <Link
          href="/admin/ads"
          className="card-brand block p-4 hover:border-brand-purple"
        >
          <p className="text-xs text-muted">오늘 광고 수익</p>
          <p className="mt-1 text-2xl font-bold text-muted">연결 대기</p>
          <p className="mt-1 text-xs text-brand-purple">애드센스 연결하기</p>
        </Link>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <MiniBars
          title="최근 7일 방문자"
          data={data.series.map((s) => ({
            label: day(s.date),
            value: s.visitors,
          }))}
        />
        <MiniBars
          title="최근 7일 끝난 판"
          color="#d61f85"
          data={data.series.map((s) => ({
            label: day(s.date),
            value: s.matches,
          }))}
        />
      </div>
    </div>
  );
}
