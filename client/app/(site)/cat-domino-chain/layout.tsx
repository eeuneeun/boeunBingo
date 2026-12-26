import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 도미노 체인 | bingo.io.kr 미니게임",
  description:
    "1·2·3·4 구역 게이트를 타이밍에 맞춰 세워 연쇄 도미노를 만드는 네온 퍼즐 미니게임. 콤보로 배율을 높이고 최고 기록에 도전하세요.",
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
      "구역 게이트 전환 + 연쇄 콤보 + 폭탄 회피. 끊기지 않는 도미노 체인으로 최고 기록을 세우세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-domino-chain",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 도미노 체인 | bingo.io.kr",
    description: "타이밍 게이트로 연쇄 도미노를 완성하는 네온 미니게임.",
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
