import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 실타래 정류장 | bingo.io.kr 미니게임",
  description:
    "화살표 스풀을 회전시켜 1·2·3 정류장을 모두 경유하고 GOAL에 도착하는 SVG 관제 경로 퍼즐 게임.",
  keywords: [
    "냥냥 실타래 정류장",
    "bingo.io.kr",
    "미니게임",
    "경로 퍼즐",
    "관제 게임",
    "고양이 게임",
  ],
  alternates: { canonical: "https://bingo.io.kr/cat-spool-station" },
  openGraph: {
    title: "냥냥 실타래 정류장 | bingo.io.kr",
    description:
      "회전 제한 안에 스풀 방향을 맞춰 고양이 열차를 종착역까지 안내하세요. 깔끔한 SVG 네온 퍼즐.",
    type: "website",
    url: "https://bingo.io.kr/cat-spool-station",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 실타래 정류장 | bingo.io.kr",
    description:
      "화살표 스풀 회전 + 정류장 경유 + 고양이 열차 발차. SVG 관제 퍼즐 미니게임.",
  },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="mx-auto max-w-md p-3 bg-slate-950">{children}</main>
    </>
  );
}
