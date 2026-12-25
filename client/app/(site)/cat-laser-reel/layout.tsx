import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 레이저 릴 | bingo.io.kr 미니게임",
  description:
    "회전하는 레이저 릴과 타깃 타이밍을 맞춘 네온 아케이드 미니게임. 연속 적중으로 배율을 높이고 최고 기록에 도전하세요.",
  keywords: [
    "냥냥 레이저 릴",
    "bingo.io.kr",
    "미니게임",
    "레이저 릴",
    "타이밍 게임",
    "웹게임",
  ],
  openGraph: {
    title: "냥냥 레이저 릴 | bingo.io.kr",
    description:
      "릴 스핀 조준 + 레이저 커트 + 오버드라이브 배율. 움직이는 코어를 정확히 관통하세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-laser-reel",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 레이저 릴 | bingo.io.kr",
    description: "레이저 타이밍과 릴 판정이 합쳐진 네온 아케이드 미니게임.",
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
      <main className="mx-auto max-w-md p-3 h-[calc(100dvh-100px)] bg-slate-950">
        {children}
      </main>
    </>
  );
}
