import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 도넛 슬라이스 | bingo.io.kr 미니게임",
  description:
    "날아오는 네온 도넛과 츄르 롤을 드래그로 베어내는 슬라이스 미니게임. 콤보로 배율을 높이고 폭탄을 피해 최고 기록에 도전하세요.",
  keywords: [
    "냥냥 도넛 슬라이스",
    "bingo.io.kr",
    "미니게임",
    "슬라이스 게임",
    "아케이드 게임",
    "웹게임",
  ],
  openGraph: {
    title: "냥냥 도넛 슬라이스 | bingo.io.kr",
    description:
      "스와이프 슬라이스 + 콤보 보너스 + 폭탄 회피. 연속 커트로 최고 기록을 세우세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-donut-slice",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 도넛 슬라이스 | bingo.io.kr",
    description: "네온 도넛을 빠르게 베어내는 타이밍 슬라이스 미니게임.",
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
      <main className="mx-auto max-w-md p-3 bg-slate-950 h-[calc(100dvh-100px)]">
        {children}
      </main>
    </>
  );
}
