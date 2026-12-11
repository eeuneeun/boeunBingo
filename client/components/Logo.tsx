"use client";

import Link from "next/link";
import { useId } from "react";

/** 로고 심볼 (그라데이션 타일 + 3×3 빙고판) */
export function LogoMark({ size = 36 }: { size?: number }) {
  const gid = `bo-${useId().replace(/:/g, "")}`;
  const faint: [number, number][] = [
    [26, 10],
    [42, 10],
    [10, 26],
    [42, 26],
    [10, 42],
    [26, 42],
  ];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="보은 빙고 로고"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2F7BFF" />
          <stop offset=".5" stopColor="#6D3DF5" />
          <stop offset="1" stopColor="#FF3D9A" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gid})`} />
      <g fill="#fff">
        {[10, 26, 42].map((v) => (
          <rect key={v} x={v} y={v} width="12" height="12" rx="3" />
        ))}
      </g>
      <g fill="#fff" fillOpacity=".32">
        {faint.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="12" height="12" rx="3" />
        ))}
      </g>
    </svg>
  );
}

/** 로고 + 사이트 이름 */
export function BrandLockup() {
  return (
    <Link href="/">
      <span className="flex items-center gap-2.5">
        <LogoMark size={32} />
        <span className="text-[15px] font-bold text-ink">관악구의 보은</span>
      </span>
    </Link>
  );
}
