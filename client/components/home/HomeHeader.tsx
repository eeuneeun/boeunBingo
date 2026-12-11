"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandLockup } from "@/components/Logo";

export default function HomeHeader() {
  // undefined: 확인 중, null: 로그아웃 상태
  const [nick, setNick] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let off = false;
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => !off && setNick(j?.nickname ?? null))
      .catch(() => !off && setNick(null));
    return () => {
      off = true;
    };
  }, []);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setNick(null);
  };

  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <BrandLockup />
        <div className="flex items-center gap-3 text-sm">
          {nick === undefined ? null : nick ? (
            <>
              <span className="text-muted">{nick}님</span>
              <button
                type="button"
                onClick={logout}
                className="text-muted underline"
              >
                로그아웃
              </button>
            </>
          ) : (
            <Link
              href="/bingo"
              className="inline-flex min-h-11 items-center rounded-full border border-brand-purple px-5 font-medium text-brand-purple"
            >
              로그인
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
