import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "관악 냥이 층간배송 | bingo.io.kr 미니게임",
  description:
    "통일된 고양이 그래픽과 4kg 적재 제한을 관리하며 1~5층 캣타워 승강기로 배송하는 동선 퍼즐 미니게임.",
  keywords: [
    "관악 냥이 층간배송",
    "bingo.io.kr",
    "미니게임",
    "승강기 퍼즐",
    "동선 관리",
    "고양이 게임",
    "웹게임",
  ],
  openGraph: {
    title: "관악 냥이 층간배송 | bingo.io.kr",
    description:
      "목표 층 배지와 적재 무게를 맞춰 고양이 배송 콤보를 쌓아보세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-floor-lift",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "관악 냥이 층간배송 | bingo.io.kr",
    description:
      "1~5층 캣타워 리프트로 고양이들을 목표 층에 내려주는 동선 게임.",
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
