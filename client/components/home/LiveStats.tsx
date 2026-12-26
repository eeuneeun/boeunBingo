"use client";

import { useEffect, useRef, useState } from "react";
import {
  startPresence,
  subscribe,
  type SiteStats,
  type StatsState,
} from "@/lib/siteStats";
import "./LiveStats.css";

/* ───────────── 도트 고양이 ───────────── */

const CAT_ROWS = [
  "................",
  "..KK........KK..",
  ".KLLK......KLLK.",
  ".KLLLKKKKKKLLLK.",
  "KLLLLLLLLLLLLLLK",
  "KLLLLLLLLLLLLLLK",
  "KLLWELLLLLLWELLK",
  "KLLEELLLLLLEELLK",
  "KLLLLLLNNLLLLLLK",
  "KLLLLLMLLMLLLLLK",
  "KLLLLLLMMLLLLLLK",
  ".KLLLLLLLLLLLLK.",
  "..KKKKKKKKKKKK..",
  "..KRRRRRRRRRRK..",
  "...KPPPPPPPPK...",
  "....KKKKKKKK....",
];
const CAT_COLOR: Record<string, string> = {
  K: "currentColor", // 윤곽선: 다크 모드에서는 밝은 색으로 바뀜 (CSS의 color 값)
  L: "#C9B8FF",
  W: "#FFFFFF",
  E: "#1A1240",
  M: "#1A1240",
  N: "#FF3D9A",
  P: "#6D3DF5",
  R: "#FF3D9A",
};

interface PixelRect {
  x: number;
  y: number;
  w: number;
  fill: string;
}

const CAT_RECTS: PixelRect[] = (() => {
  const out: PixelRect[] = [];
  CAT_ROWS.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x++;
        continue;
      }
      const s = x;
      while (x < row.length && row[x] === ch) x++;
      out.push({ x: s, y, w: x - s, fill: CAT_COLOR[ch] });
    }
  });
  return out;
})();

function Cat() {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {CAT_RECTS.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}

/* ───────────── 숫자 올라가는 효과 ───────────── */

function useCountUp(target: number | null, animate: boolean): number {
  const [v, setV] = useState<number>(animate ? 0 : (target ?? 0));
  const from = useRef(animate ? 0 : (target ?? 0));

  useEffect(() => {
    if (target === null) return;
    if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = target;
      setV(target);
      return;
    }
    const start = from.current;
    const t0 = performance.now();
    const dur = 700;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      const val = Math.round(start + (target - start) * e);
      from.current = val;
      setV(val);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, animate]);

  return v;
}

function Num({
  value,
  failed,
  animate,
}: {
  value: number | null;
  failed: boolean;
  animate: boolean;
}) {
  const v = useCountUp(value, animate);
  if (value === null) {
    return failed ? (
      <span className="ls-dash">-</span>
    ) : (
      <span className="ls-skel" aria-hidden="true" />
    );
  }
  return <>{v.toLocaleString("ko-KR")}</>;
}

/* ───────────── 화면 ───────────── */

interface ViewProps {
  stats: SiteStats | null;
  failed?: boolean;
  /** 숫자가 올라가는 효과 (미리보기나 테스트에서는 false) */
  animate?: boolean;
  /** 지정하지 않으면 OS 다크모드 설정을 따라갑니다 */
  theme?: "light" | "dark";
}

export function LiveStatsView({
  stats,
  failed = false,
  animate = true,
  theme,
}: ViewProps) {
  const items: {
    key: keyof SiteStats;
    label: string;
    unit: string;
    live?: boolean;
  }[] = [
    { key: "online", label: "지금 접속 중", unit: "명", live: true },
    { key: "today", label: "오늘 방문", unit: "명" },
    { key: "total", label: "누적 방문", unit: "명" },
  ];

  return (
    <section
      className="ls-root"
      data-theme={theme}
      aria-label="관악구의 보은 접속 현황"
    >
      <span className="ls-cat" aria-hidden="true">
        <Cat />
      </span>
      <dl className="ls-grid">
        {items.map((it) => (
          <div key={it.key} className={`ls-item${it.live ? " ls-live" : ""}`}>
            <dt className="ls-label">
              {it.live && <span className="ls-dot" aria-hidden="true" />}
              {it.label}
            </dt>
            <dd className="ls-num">
              <Num
                value={stats ? stats[it.key] : null}
                failed={failed}
                animate={animate}
              />
              {stats && <small>{it.unit}</small>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function LiveStats({ theme }: { theme?: "light" | "dark" }) {
  const [s, setS] = useState<StatsState>({ stats: null, failed: false });

  useEffect(() => {
    startPresence();
    return subscribe(setS);
  }, []);

  return <LiveStatsView stats={s.stats} failed={s.failed} theme={theme} />;
}
