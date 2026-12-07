"use client";

import { useState } from "react";
import StatCard from "@/components/admin/StatCard";
import {
  BarList,
  ErrorText,
  HourBars,
  LineChart,
  Panel,
  RangeTabs,
  num,
  shortDate,
} from "@/components/admin/ui";
import { useAdminData } from "@/lib/useAdminData";

interface Own {
  uniqueVisitors: number;
  totalVisits: number;
  daily: {
    date: string;
    visitors: number;
    newUsers: number;
    returning: number;
  }[];
  hours: number[];
}
interface Row {
  key: string;
  activeUsers: number;
  sessions: number;
  pageViews: number;
}
interface Ga {
  configured: boolean;
  error?: string;
  daily?: Row[];
  channels?: Row[];
  devices?: Row[];
  countries?: Row[];
  pages?: Row[];
}

const toBars = (rows: Row[] = [], f: keyof Row = "sessions") =>
  rows.map((r) => ({ label: r.key || "(알 수 없음)", value: Number(r[f]) }));

export default function TrafficPage() {
  const [tab, setTab] = useState<"own" | "ga4">("own");
  const [days, setDays] = useState(30);
  const own = useAdminData<Own>(
    tab === "own" ? `/admin/traffic/own?days=${days}` : "",
  );
  const ga = useAdminData<Ga>(
    tab === "ga4" ? `/admin/traffic/ga4?days=${days}` : "",
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">트래픽</h1>
        <RangeTabs value={days} onChange={setDays} />
      </div>
      <div
        role="tablist"
        aria-label="데이터 출처"
        className="flex gap-2 text-sm"
      >
        {(
          [
            ["own", "우리 서버 방문 데이터"],
            ["ga4", "구글 애널리틱스(GA4)"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-full border px-4 py-1.5 ${tab === k ? "border-brand-purple bg-tint text-brand-purple" : "border-line bg-white text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "own" && (
        <>
          {own.error && <ErrorText text={own.error} />}
          {own.data && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                <StatCard
                  label="방문한 회원"
                  value={num(own.data.uniqueVisitors)}
                  hint="기간 내 고유 인원"
                />
                <StatCard
                  label="총 방문 횟수"
                  value={num(own.data.totalVisits)}
                  hint="30분 이상 떨어진 접속만 따로 셈"
                />
                <StatCard
                  label="인원당 방문"
                  value={
                    own.data.uniqueVisitors
                      ? (
                          own.data.totalVisits / own.data.uniqueVisitors
                        ).toFixed(1)
                      : "0"
                  }
                />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <LineChart
                  title="일별 방문 회원"
                  data={own.data.daily.map((d) => ({
                    label: shortDate(d.date),
                    value: d.visitors,
                  }))}
                />
                <LineChart
                  title="일별 신규 방문(가입한 날 접속)"
                  color="#d61f85"
                  data={own.data.daily.map((d) => ({
                    label: shortDate(d.date),
                    value: d.newUsers,
                  }))}
                />
                <HourBars title="시간대별 방문" hours={own.data.hours} />
              </div>
              <p className="text-xs text-muted">
                로그인한 사용자만 센 값이에요. 로그인 전 방문자와 유입 경로는
                GA4 탭에서 확인하세요.
              </p>
            </>
          )}
        </>
      )}

      {tab === "ga4" && (
        <>
          {ga.error && <ErrorText text={ga.error} />}
          {ga.data && !ga.data.configured && (
            <Panel title="GA4 연결 대기">
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                <li>
                  Google Cloud에서 <b>Google Analytics Data API</b>를 사용
                  설정하세요.
                </li>
                <li>서비스 계정을 만들고 JSON 키를 받으세요.</li>
                <li>
                  GA4 속성 → 관리 → 속성 액세스 관리에서 그 서비스 계정 이메일을{" "}
                  <b>뷰어</b>로 추가하세요.
                </li>
                <li>
                  서버 환경변수 <code>GA4_PROPERTY_ID</code>(숫자 속성 ID)와{" "}
                  <code>GA4_SERVICE_ACCOUNT</code>(JSON 키를 base64로 인코딩한
                  값)를 넣고 재시작하세요.
                </li>
              </ol>
            </Panel>
          )}
          {ga.data?.error && <ErrorText text={ga.data.error} />}
          {ga.data?.configured && ga.data.daily && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                <StatCard
                  label="세션"
                  value={num(ga.data.daily.reduce((s, r) => s + r.sessions, 0))}
                />
                <StatCard
                  label="페이지뷰"
                  value={num(
                    ga.data.daily.reduce((s, r) => s + r.pageViews, 0),
                  )}
                />
                <StatCard
                  label="하루 최대 활성 사용자"
                  value={num(
                    Math.max(0, ...ga.data.daily.map((r) => r.activeUsers)),
                  )}
                />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <LineChart
                  title="일별 세션"
                  data={ga.data.daily.map((r) => ({
                    label: shortDate(r.key),
                    value: r.sessions,
                  }))}
                />
                <LineChart
                  title="일별 페이지뷰"
                  color="#d61f85"
                  data={ga.data.daily.map((r) => ({
                    label: shortDate(r.key),
                    value: r.pageViews,
                  }))}
                />
                <BarList
                  title="유입 경로 (세션)"
                  rows={toBars(ga.data.channels)}
                />
                <BarList
                  title="기기 (세션)"
                  rows={toBars(ga.data.devices)}
                  color="#d61f85"
                />
                <BarList title="국가 (세션)" rows={toBars(ga.data.countries)} />
                <BarList
                  title="인기 페이지 (세션)"
                  rows={toBars(ga.data.pages)}
                  color="#d61f85"
                />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
