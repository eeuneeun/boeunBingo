"use client";

import { useEffect, useState } from "react";

export default function AnnouncementBar() {
  const [cfg, setCfg] = useState<{
    maintenance: boolean;
    announcement: string;
  } | null>(null);
  useEffect(() => {
    let off = false;
    const load = () =>
      fetch("/api/public/config")
        .then((r) => r.json())
        .then((j) => !off && setCfg(j))
        .catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => {
      off = true;
      clearInterval(t);
    };
  }, []);

  const text = cfg?.maintenance
    ? "지금은 점검 중이에요. 새 방은 만들 수 없어요."
    : cfg?.announcement;
  if (!text) return null;
  return (
    <p
      role="status"
      className="rounded-lg bg-tint px-3 py-2 text-center text-sm text-brand-purple"
    >
      {text}
    </p>
  );
}
