import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 카페 디펜스 | bingo.io.kr 미니게임",
  description:
    "3×3 츄르포탑 합체와 레인 펀치 타이밍을 결합한 네온 카페 디펜스 미니게임. 콤보로 EMP를 충전하고 최고 기록에 도전하세요.",
  keywords: [
    "냥냥 카페 디펜스",
    "bingo.io.kr",
    "미니게임",
    "디펜스 게임",
    "머지 디펜스",
    "웹게임",
  ],
  openGraph: {
    title: "냥냥 카페 디펜스 | bingo.io.kr",
    description:
      "포탑 합체 + 레인 펀치 + EMP 광역기. 카운터를 지켜내고 최고 기록을 세우세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-defense",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 카페 디펜스 | bingo.io.kr",
    description: "3×3 츄르포탑 합체와 레인 펀치 판정이 합쳐진 복합 미니게임.",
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
