"use client";

import { useEffect, useMemo, useState } from "react";
import StatCard from "@/components/admin/StatCard";
import {
  DataTable,
  ErrorText,
  LineChart,
  Panel,
  RangeTabs,
  num,
  shortDate,
} from "@/components/admin/ui";
import { adminApi } from "@/lib/adminApi";
import { useAdminData } from "@/lib/useAdminData";

interface Status {
  configured: boolean;
  connected: boolean;
  account: string | null;
  redirectUri: string;
}
interface Row {
  key: string;
  earnings: number;
  impressions: number;
  clicks: number;
  pageViews: number;
  visitors?: number;
}
interface Report {
  currency: string;
  rows: Row[];
}

const BY = [
  ["COUNTRY_NAME", "국가"],
  ["AD_UNIT_NAME", "광고 단위"],
  ["PLATFORM_TYPE_NAME", "기기"],
] as const;
// 기본 인자 없이 ms 값을 받는다. 렌더링 중에 new Date()를 부르지 않기 위함.
const kst = (ms: number) =>
  new Date(ms + 9 * 3600_000).toISOString().slice(0, 10);
const sum = (rows: Row[], f: keyof Row) =>
  rows.reduce((s, r) => s + Number(r[f] ?? 0), 0);
const pct = (a: number, b: number) =>
  b ? `${((a / b) * 100).toFixed(2)}%` : "-";

export default function AdsPage() {
  const [days, setDays] = useState(30);
  const [by, setBy] = useState<(typeof BY)[number][0]>("COUNTRY_NAME");
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  // 현재 시각은 브라우저에서 마운트된 뒤에만 채운다.
  const [now, setNow] = useState<number | null>(null);

  const status = useAdminData<Status>("/admin/ads/status");
  const connected = !!status.data?.connected;
  const daily = useAdminData<Report>(
    connected ? "/admin/ads/report?by=DATE&days=90" : "",
  );
  const split = useAdminData<Report>(
    connected ? `/admin/ads/report?by=${by}&days=${days}` : "",
  );

  useEffect(() => {
    setNow(Date.now());
    const p = new URLSearchParams(window.location.search);
    if (p.get("error")) setFlash({ ok: false, text: p.get("error") as string });
    else if (p.get("connected"))
      setFlash({ ok: true, text: "애드센스가 연결되었어요." });
  }, []);

  const money = (n: number) => {
    const cur = daily.data?.currency || "USD";
    try {
      return new Intl.NumberFormat("ko-KR", {
        style: "currency",
        currency: cur,
        maximumFractionDigits: cur === "KRW" ? 0 : 2,
      }).format(n);
    } catch {
      return n.toFixed(2);
    }
  };

  const connect = async () => {
    const r = await adminApi<{ url: string }>("/admin/ads/connect");
    if (r.ok && r.data.url) window.location.href = r.data.url;
    else
      setFlash({
        ok: false,
        text: r.ok ? "구글 로그인용 클라이언트 설정이 서버에 없어요." : r.error,
      });
  };
  const disconnect = async () => {
    if (!window.confirm("애드센스 연결을 해제할까요?")) return;
    await adminApi("/admin/ads/disconnect", "POST");
    status.reload();
  };

  const view = useMemo(() => {
    const rows = daily.data?.rows ?? [];
    if (now === null)
      return { range: [] as Row[], today: 0, yest: 0, month: 0 };
    const today = kst(now);
    const yest = kst(now - 86_400_000);
    const from = kst(now - (days - 1) * 86_400_000);
    const range = rows.filter((r) => r.key >= from);
    return {
      range,
      today: sum(
        rows.filter((r) => r.key === today),
        "earnings",
      ),
      yest: sum(
        rows.filter((r) => r.key === yest),
        "earnings",
      ),
      month: sum(
        rows.filter((r) => r.key.startsWith(today.slice(0, 7))),
        "earnings",
      ),
    };
  }, [daily.data, days, now]);

  const e = sum(view.range, "earnings");
  const imp = sum(view.range, "impressions");
  const clk = sum(view.range, "clicks");
  const pv = sum(view.range, "pageViews");
  const vis = sum(view.range, "visitors");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">광고 분석</h1>
        {connected && <RangeTabs value={days} onChange={setDays} />}
      </div>
      {flash && (
        <p
          className={`text-sm ${flash.ok ? "text-brand-purple" : "text-red-600"}`}
        >
          {flash.text}
        </p>
      )}
      {status.error && <ErrorText text={status.error} />}

      {status.data && !connected && (
        <Panel title="애드센스 연결 대기">
          <div className="space-y-3 text-sm">
            <p>
              애드센스 사이트 승인이 끝나면 아래 순서로 연결하세요. 한 번
              연결하면 서버가 토큰을 암호화해서 보관해요.
            </p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                Google Cloud의 로그인용 프로젝트에서{" "}
                <b>AdSense Management API</b>를 사용 설정하세요.
              </li>
              <li>
                OAuth 동의 화면의 범위에 <code>adsense.readonly</code>를
                추가하세요.
              </li>
              <li>
                OAuth 클라이언트의 승인된 리디렉션 URI에 아래 주소를 추가하세요.
                <br />
                <code className="break-all">{status.data.redirectUri}</code>
              </li>
              <li>
                동의 화면 게시 상태가 <b>테스트</b>이면 토큰이 7일 뒤 만료되니{" "}
                <b>프로덕션</b>으로 바꾸세요.
              </li>
            </ol>
            <button
              onClick={connect}
              disabled={!status.data.configured}
              className="btn-primary px-6 disabled:opacity-40"
            >
              애드센스 연결
            </button>
          </div>
        </Panel>
      )}

      {connected && (
        <>
          {daily.error && <ErrorText text={daily.error} />}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="오늘 추정 수익"
              value={money(view.today)}
              hint="집계 지연이 있어요"
            />
            <StatCard label="어제 추정 수익" value={money(view.yest)} />
            <StatCard
              label="이번 달 추정 수익"
              value={money(view.month)}
              hint="지급 기준은 100달러 안팎"
            />
            <StatCard label={`최근 ${days}일 추정 수익`} value={money(e)} />
            <StatCard label="노출" value={num(imp)} />
            <StatCard
              label="클릭 / CTR"
              value={`${num(clk)} / ${pct(clk, imp)}`}
            />
            <StatCard
              label="페이지 RPM"
              value={pv ? money((e / pv) * 1000) : "-"}
              hint="조회 1,000회당"
            />
            <StatCard
              label="방문 회원당 수익"
              value={vis ? money(e / vis) : "-"}
              hint="일별 방문 회원 합계 기준"
            />
          </div>

          <LineChart
            title="일별 추정 수익"
            format={money}
            data={view.range.map((r) => ({
              label: shortDate(r.key),
              value: r.earnings,
            }))}
          />

          <Panel title="항목별 분석" note={`최근 ${days}일`}>
            <div role="tablist" className="mb-3 flex gap-2 text-sm">
              {BY.map(([k, label]) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={by === k}
                  onClick={() => setBy(k)}
                  className={`rounded-full border px-3 py-1 ${by === k ? "border-brand-purple bg-tint text-brand-purple" : "border-line text-muted"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {split.error && <ErrorText text={split.error} />}
            {split.data && (
              <DataTable
                rows={split.data.rows}
                rowKey={(r) => r.key}
                columns={[
                  { head: "항목", cell: (r) => r.key || "(미분류)" },
                  {
                    head: "추정 수익",
                    right: true,
                    cell: (r) => money(r.earnings),
                  },
                  {
                    head: "노출",
                    right: true,
                    cell: (r) => num(r.impressions),
                  },
                  { head: "클릭", right: true, cell: (r) => num(r.clicks) },
                  {
                    head: "CTR",
                    right: true,
                    cell: (r) => pct(r.clicks, r.impressions),
                  },
                ]}
              />
            )}
          </Panel>

          <p className="text-xs text-muted">
            추정 수익은 정산 때 조정될 수 있어요. 연결 계정:{" "}
            {status.data?.account}{" "}
            <button onClick={disconnect} className="text-red-600 underline">
              연결 해제
            </button>
          </p>
        </>
      )}
    </div>
  );
}
