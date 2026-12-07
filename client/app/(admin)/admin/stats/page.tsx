"use client";

import { useState } from "react";
import StatCard from "@/components/admin/StatCard";
import {
  BarList,
  ErrorText,
  HourBars,
  LineChart,
  RangeTabs,
  dur,
  num,
  shortDate,
} from "@/components/admin/ui";
import { ITEMS } from "@/lib/items";
import { useAdminData } from "@/lib/useAdminData";

interface Stats {
  totalMatches: number;
  avgSeconds: number;
  avgPicks: number;
  completionRate: number;
  daily: { date: string; matches: number; avgSeconds: number }[];
  hours: number[];
  mode: Record<string, number>;
  reason: Record<string, number>;
  visibility: Record<string, number>;
  items: Record<string, number>;
  matching: {
    publicRooms: number;
    matched: number;
    successRate: number;
    avgWaitSeconds: number;
  };
}

const NAME: Record<string, string> = {
  numbers: "숫자 빙고",
  champions: "챔피언 빙고",
  WIN: "승부가 남",
  DRAW: "무승부",
  LEAVE: "중도 이탈",
  public: "공개 방",
  private: "코드로 입장하는 방",
};
const rows = (
  o: Record<string, number>,
  name: (k: string) => string = (k) => NAME[k] ?? k,
) =>
  Object.entries(o)
    .map(([k, v]) => ({ label: name(k), value: v }))
    .sort((a, b) => b.value - a.value);

export default function StatsPage() {
  const [days, setDays] = useState(30);
  const { data, error, loading } = useAdminData<Stats>(
    `/admin/stats?days=${days}`,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">게임 통계</h1>
        <RangeTabs value={days} onChange={setDays} />
      </div>
      {error && <ErrorText text={error} />}
      {loading && !data && <p className="text-muted">불러오는 중...</p>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="끝난 판" value={num(data.totalMatches)} />
            <StatCard label="평균 판 길이" value={dur(data.avgSeconds)} />
            <StatCard
              label="완주율"
              value={`${data.completionRate}%`}
              hint="중도 이탈 제외"
            />
            <StatCard label="판당 평균 선택 수" value={data.avgPicks} />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <LineChart
              title="일별 판 수"
              data={data.daily.map((d) => ({
                label: shortDate(d.date),
                value: d.matches,
              }))}
            />
            <LineChart
              title="일별 평균 판 길이"
              color="#d61f85"
              format={dur}
              data={data.daily.map((d) => ({
                label: shortDate(d.date),
                value: d.avgSeconds,
              }))}
            />
            <HourBars title="시간대별 끝난 판" hours={data.hours} />
            <BarList title="모드별" rows={rows(data.mode)} />
            <BarList
              title="종료 사유"
              rows={rows(data.reason)}
              color="#d61f85"
            />
            <BarList title="방 종류" rows={rows(data.visibility)} />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <section className="card-brand p-4">
              <h3 className="mb-3 text-sm font-medium">공개 방 매칭 품질</h3>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <p className="text-xl font-bold">
                    {data.matching.publicRooms}
                  </p>
                  <p className="text-xs text-muted">열린 방</p>
                </div>
                <div>
                  <p className="text-xl font-bold">
                    {data.matching.successRate}%
                  </p>
                  <p className="text-xs text-muted">참여 성공률</p>
                </div>
                <div>
                  <p className="text-xl font-bold">
                    {dur(data.matching.avgWaitSeconds)}
                  </p>
                  <p className="text-xs text-muted">평균 대기</p>
                </div>
              </div>
            </section>
            <BarList
              title="아이템 사용"
              color="#d61f85"
              rows={rows(data.items, (k) =>
                k in ITEMS ? ITEMS[k as keyof typeof ITEMS].name : k,
              )}
            />
          </div>
        </>
      )}
    </div>
  );
}
