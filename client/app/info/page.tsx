import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "정보 | 빙고게임",
  description: "영양제 성분 비교 등 생활에 도움이 되는 정보 모음",
};

const ITEMS = [
  {
    href: "/info/supplements",
    emoji: "💊",
    title: "영양제 성분 비교",
    desc: "성분별 효능·섭취량·궁합을 한눈에 비교",
  },
  // 다음 항목(지원금 조회 등)은 여기에 추가
];

export default function InfoIndexPage() {
  return (
    <main style={{ maxWidth: 860, margin: "0 auto", padding: 16 }}>
      <h1 style={{ fontSize: 22 }}>정보</h1>
      <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
        {ITEMS.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            style={{
              display: "block",
              padding: 14,
              border: "1px solid #ddd",
              borderRadius: 12,
              color: "inherit",
              textDecoration: "none",
            }}
          >
            <strong>
              {i.emoji} {i.title}
            </strong>
            <div style={{ color: "#777", fontSize: 13, marginTop: 4 }}>
              {i.desc}
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
