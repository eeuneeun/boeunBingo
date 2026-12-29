import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "관악 냥이 캣타워 시소 | bingo.io.kr 미니게임",
  description:
    "아기냥·치즈냥·뚱냥이의 무게와 거리를 계산해 시소 균형(토크 0)을 맞추는 물리 밸런스 미니게임.",
  keywords: [
    "관악 냥이 캣타워 시소",
    "bingo.io.kr",
    "미니게임",
    "시소 게임",
    "토크 균형",
    "고양이 게임",
    "웹게임",
  ],
  openGraph: {
    title: "관악 냥이 캣타워 시소 | bingo.io.kr",
    description:
      "무게 × 거리 계산으로 고양이 시소의 수평을 유지하고 완벽 수평 콤보 기록에 도전하세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-balance",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "관악 냥이 캣타워 시소 | bingo.io.kr",
    description:
      "1·2·3kg 고양이들을 좌우 눈금에 올려 시소 수평을 유지하는 물리 밸런스 게임.",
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
