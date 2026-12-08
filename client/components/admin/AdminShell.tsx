"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { BrandLockup } from "@/components/Logo";
import { api } from "@/lib/api";
import OpenReportsBadge from "./OpenReportsBadge";

const MENU = [
  { href: "/admin", label: "대시보드" },
  { href: "/admin/stats", label: "게임 통계" },
  { href: "/admin/users", label: "사용자" },
  { href: "/admin/traffic", label: "트래픽" },
  { href: "/admin/ads", label: "광고 분석" },
  { href: "/admin/live", label: "실시간" },
  { href: "/admin/reports", label: "신고·제재" },
  { href: "/admin/settings", label: "설정" },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");
  const [name, setName] = useState("");

  useEffect(() => {
    let off = false;
    api<{ nickname: string }>("/admin/me").then((res) => {
      if (off) return;
      if (res.ok) {
        setName(res.data.nickname);
        setState("ok");
      } else {
        setState("denied");
      }
    });
    return () => {
      off = true;
    };
  }, []);

  const isActive = (href: string) =>
    href === "/admin" ? pathname === href : pathname.startsWith(href);

  return (
    <>
      {state === "loading" && <p className="p-8 text-muted">확인하는 중...</p>}

      {state === "denied" && (
        <div className="mx-auto max-w-sm p-8 text-center">
          <h1 className="text-xl font-bold">접근할 수 없어요</h1>
          <p className="mt-2 text-sm text-muted">
            관리자 계정으로 로그인해야 볼 수 있어요.
          </p>
          <Link
            href="/"
            className="btn-primary mt-5 inline-flex items-center justify-center px-6"
          >
            사이트로 돌아가기
          </Link>
        </div>
      )}

      {/* Next.js가 children 세그먼트를 감지할 수 있도록 트리에 유지하되 권한 확인 전엔 숨김 */}
      <div className={state === "ok" ? "min-h-dvh md:flex" : "hidden"}>
        <aside className="border-b border-line bg-white/70 md:min-h-dvh md:w-56 md:shrink-0 md:border-b-0 md:border-r">
          <div className="flex items-center justify-between p-4 md:block">
            <BrandLockup />
            <p className="text-xs text-muted md:mt-1">관리자 · {name}</p>
          </div>
          <nav
            aria-label="관리자 메뉴"
            className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible"
          >
            {MENU.map((m) => (
              <Link
                key={m.href}
                href={m.href}
                aria-current={isActive(m.href) ? "page" : undefined}
                className={`shrink-0 rounded-lg px-3 py-2 text-sm ${
                  isActive(m.href)
                    ? "bg-tint font-medium text-brand-purple"
                    : "text-ink hover:bg-tint/60"
                }`}
              >
                {m.label}
                {m.href === "/admin/reports" && state === "ok" && (
                  <OpenReportsBadge />
                )}
              </Link>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 flex-1 p-5 md:p-8">{children}</main>
      </div>
    </>
  );
}
