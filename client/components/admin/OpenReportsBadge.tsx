"use client";

import { useCallback, useEffect, useState } from "react";
import { adminApi } from "@/lib/adminApi";

/** 처리 대기 신고 수를 보여 주는 작은 뱃지. 0건이면 아무것도 그리지 않는다. */
export default function OpenReportsBadge() {
  const [open, setOpen] = useState(0);

  const load = useCallback(async () => {
    const r = await adminApi<{ open: number }>("/admin/reports/summary");
    if (r.ok) setOpen(r.data.open);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60_000); // 1분마다 갱신
    window.addEventListener("reports:changed", load); // 신고 처리 직후 즉시 갱신
    return () => {
      clearInterval(timer);
      window.removeEventListener("reports:changed", load);
    };
  }, [load]);

  if (open <= 0) return null;
  return (
    <span
      aria-label={`처리 대기 신고 ${open}건`}
      className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-semibold leading-5 text-white"
    >
      {open > 99 ? "99+" : open}
    </span>
  );
}
