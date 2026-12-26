import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 도미노 체인 | bingo.io.kr 미니게임",
  description:
    "빈틈을 메우고 폭탄을 피해 고양이 피니셔까지 연쇄 도미노를 쓰러뜨리는 네온 퍼즐 미니게임. 콤보로 배율을 높이고 최고 기록에 도전하세요.",
  keywords: [
    "냥냥 도미노 체인",
    "bingo.io.kr",
    "미니게임",
    "도미노 게임",
    "퍼즐 게임",
    "웹게임",
  ],
  openGraph: {
    title: "냥냥 도미노 체인 | bingo.io.kr",
    description:
      "직렬 도미노 배치 + 연쇄 쓰러짐 파동 + 고양이 피니셔. 끊기지 않는 체인으로 최고 기록을 세우세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-domino-chain",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 도미노 체인 | bingo.io.kr",
    description: "도미노를 세워 고양이까지 연쇄 쓰러뜨리는 네온 퍼즐 미니게임.",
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
