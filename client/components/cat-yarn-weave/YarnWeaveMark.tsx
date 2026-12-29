"use client";

import React from "react";

interface YarnWeaveMarkProps {
  className?: string;
}

export default function YarnWeaveMark({
  className = "h-12 w-12",
}: YarnWeaveMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="냥냥 털실 방적소 마크"
    >
      {/* 배경 라운드 스퀘어 */}
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="16"
        fill="#140A2E"
        stroke="#6D3DF5"
        strokeWidth="3"
      />

      {/* 흐르는 털실 경로 */}
      <path
        d="M12 46 C20 50, 22 40, 32 42 C42 44, 46 38, 52 44"
        stroke="#FF7AB8"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray="4 4"
      />

      {/* 고양이 귀 실루엣 */}
      <path
        d="M18 24 L21 12 L29 19 Z"
        fill="#FF3D9A"
        stroke="#FDE047"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M46 24 L43 12 L35 19 Z"
        fill="#FF3D9A"
        stroke="#FDE047"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* 중앙 털실 공 */}
      <circle
        cx="32"
        cy="32"
        r="14"
        fill="#6D3DF5"
        stroke="#EFE9FF"
        strokeWidth="2.6"
      />

      {/* 털실 겹침 결 */}
      <path
        d="M20 27 Q32 19 44 28"
        stroke="#FDE047"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M19 36 Q32 44 45 35"
        stroke="#FDE047"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M26 19 Q36 32 25 45"
        stroke="#FF7AB8"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* 스위치 다이아몬드 포인트 */}
      <polygon
        points="32,28 36,32 32,36 28,32"
        fill="#10B981"
        stroke="#ECFDF5"
        strokeWidth="1.5"
      />
    </svg>
  );
}
