import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 크레인 드롭 | bingo.io.kr 미니게임",
  description:
    "좌우로 움직이는 크레인과 트레이 타이밍을 맞춘 네온 아케이드 미니게임. 콤보로 점수를 끌어올리고 최고 기록에 도전하세요.",
  keywords: [
    "냥냥 크레인 드롭",
    "bingo.io.kr",
    "미니게임",
    "타이밍 게임",
    "아케이드 게임",
    "웹게임",
  ],
  openGraph: {
    title: "냥냥 크레인 드롭 | bingo.io.kr",
    description:
      "골든 존 착지 + 폭탄 회피 + 스테이지 가속. 캡슐을 정확히 떨어뜨리고 최고 기록을 세우세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-crane-drop",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 크레인 드롭 | bingo.io.kr",
    description: "움직이는 트레이에 캡슐을 떨어뜨리는 네온 타이밍 아케이드.",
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
