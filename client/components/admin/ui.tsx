"use client";

import type { ReactNode } from "react";

export const dur = (s: number) =>
  s >= 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s}초`;
export const num = (n: number) => n.toLocaleString("ko-KR");
export const shortDate = (d: string) => d.slice(5).replace("-", "/");

export function RangeTabs({
  value,
  onChange,
  options = [7, 30, 90],
}: {
  value: number;
  onChange: (n: number) => void;
  options?: number[];
}) {
  return (
    <div
      role="tablist"
      aria-label="기간"
      className="inline-flex rounded-full border border-line bg-white p-0.5 text-sm"
    >
      {options.map((n) => (
        <button
          key={n}
          role="tab"
          type="button"
          aria-selected={value === n}
          onClick={() => onChange(n)}
          className={`rounded-full px-3 py-1 ${value === n ? "bg-brand-purple text-white" : "text-muted"}`}
        >
          {n}일
        </button>
      ))}
    </div>
  );
}

export function Panel({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="card-brand p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium">{title}</h3>
        {note && <span className="text-xs text-muted">{note}</span>}
      </div>
      {children}
    </section>
  );
}

export const Empty = ({
  text = "아직 데이터가 없어요.",
}: {
  text?: string;
}) => <p className="py-6 text-center text-sm text-muted">{text}</p>;
export const ErrorText = ({ text }: { text: string }) => (
  <p className="text-sm text-red-600">{text}</p>
);

export function LineChart({
  title,
  data,
  color = "#6d3df5",
  format = num,
}: {
  title: string;
  data: { label: string; value: number }[];
  color?: string;
  format?: (n: number) => string;
}) {
  const W = 300;
  const H = 90;
  const max = Math.max(1, ...data.map((d) => d.value));
  const pts = data.map((d, i) => [
    data.length < 2 ? W / 2 : (i / (data.length - 1)) * W,
    H - (d.value / max) * (H - 8) - 4,
  ]);
  const line = pts.map((p) => p.join(",")).join(" ");
  return (
    <Panel title={title} note={`최대 ${format(max)}`}>
      {data.length === 0 ? (
        <Empty />
      ) : (
        <>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="h-28 w-full"
            role="img"
            aria-label={`${title} 추이`}
          >
            <polygon
              points={`0,${H} ${line} ${W},${H}`}
              fill={color}
              opacity=".12"
            />
            <polyline
              points={line}
              fill="none"
              stroke={color}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="mt-1 flex justify-between text-[11px] text-muted">
            <span>{data[0].label}</span>
            <span>{data[data.length - 1].label}</span>
          </div>
        </>
      )}
    </Panel>
  );
}

export function BarList({
  title,
  rows,
  color = "#6d3df5",
  format = num,
}: {
  title: string;
  rows: { label: string; value: number }[];
  color?: string;
  format?: (n: number) => string;
}) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <Empty />
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.label} className="text-sm">
              <div className="mb-0.5 flex justify-between gap-2">
                <span className="truncate">{r.label}</span>
                <span className="shrink-0 text-muted">
                  {format(r.value)}
                  {total ? ` · ${Math.round((r.value / total) * 100)}%` : ""}
                </span>
              </div>
              <div className="h-2 rounded-full bg-tint">
                <div
                  className="h-2 rounded-full"
                  style={{
                    width: `${(r.value / max) * 100}%`,
                    background: color,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function HourBars({
  title,
  hours,
  color = "#6d3df5",
}: {
  title: string;
  hours: number[];
  color?: string;
}) {
  const max = Math.max(1, ...hours);
  return (
    <Panel title={title} note="한국 시간">
      <div
        className="flex h-24 items-end gap-0.5"
        role="img"
        aria-label={`${title}: 시간대별 분포`}
      >
        {hours.map((v, h) => (
          <div
            key={h}
            title={`${h}시 ${num(v)}`}
            className="flex-1 rounded-t"
            style={{
              height: `${(v / max) * 100}%`,
              minHeight: 2,
              background: color,
              opacity: v ? 1 : 0.2,
            }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        {[0, 6, 12, 18, 23].map((h) => (
          <span key={h}>{h}시</span>
        ))}
      </div>
    </Panel>
  );
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRow,
}: {
  columns: { head: string; cell: (r: T) => ReactNode; right?: boolean }[];
  rows: T[];
  rowKey: (r: T) => string;
  onRow?: (r: T) => void;
}) {
  if (rows.length === 0) return <Empty />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            {columns.map((c) => (
              <th
                key={c.head}
                className={`px-2 py-2 font-medium ${c.right ? "text-right" : ""}`}
              >
                {c.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={rowKey(r)}
              className="border-b border-line/60 last:border-0"
            >
              {columns.map((c, i) => (
                <td
                  key={c.head}
                  className={`px-2 py-2 ${c.right ? "text-right" : ""}`}
                >
                  {i === 0 && onRow ? (
                    <button
                      type="button"
                      onClick={() => onRow(r)}
                      className="text-left font-medium text-brand-purple hover:underline"
                    >
                      {c.cell(r)}
                    </button>
                  ) : (
                    c.cell(r)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
