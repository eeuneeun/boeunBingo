"use client";

import React from "react";

interface SpoolStationMarkProps {
  className?: string;
}

export default function SpoolStationMark({
  className = "h-12 w-12",
}: SpoolStationMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="냥냥 실타래 정류장 마크"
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

      {/* 외곽 순환 레일 선 */}
      <circle
        cx="32"
        cy="32"
        r="20"
        stroke="#38BDF8"
        strokeWidth="2.4"
        strokeDasharray="6 4"
        strokeLinecap="round"
      />

      {/* 회전 스풀 원판 */}
      <circle
        cx="32"
        cy="32"
        r="14"
        fill="#1E1B4B"
        stroke="#FF3D9A"
        strokeWidth="2.6"
      />

      {/* 고양이 귀 실루엣 (상단 포인트) */}
      <path
        d="M21 22 L24 12 L30 19 Z"
        fill="#FF3D9A"
        stroke="#FDE047"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M43 22 L40 12 L34 19 Z"
        fill="#FF3D9A"
        stroke="#FDE047"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* 중앙 방향 화살표 */}
      <path
        d="M32 21 L40 31 H35 V41 H29 V31 H24 L32 21 Z"
        fill="#FDE047"
        stroke="#FEF9C3"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />

      {/* 1·2·3 정류장 노드 */}
      <circle
        cx="16"
        cy="46"
        r="3.2"
        fill="#10B981"
        stroke="#ECFDF5"
        strokeWidth="1.2"
      />
      <circle
        cx="32"
        cy="50"
        r="3.2"
        fill="#22D3EE"
        stroke="#ECFEFF"
        strokeWidth="1.2"
      />
      <circle
        cx="48"
        cy="46"
        r="3.2"
        fill="#FDE047"
        stroke="#FEF9C3"
        strokeWidth="1.2"
      />
    </svg>
  );
}
