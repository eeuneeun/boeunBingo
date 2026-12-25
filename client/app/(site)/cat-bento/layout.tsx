import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥 벤토 | bingo.io.kr 미니게임",
  description:
    "제한 시간 안에 반찬·밥·츄르를 조합해 도시락을 완성하는 네온 퍼즐 미니게임. 콤보로 점수를 끌어올리고 최고 기록에 도전하세요.",
  keywords: [
    "냥냥 벤토",
    "bingo.io.kr",
    "미니게임",
    "벤토 게임",
    "퍼즐 게임",
    "웹게임",
  ],
  openGraph: {
    title: "냥냥 벤토 | bingo.io.kr",
    description:
      "레시피 조합 + 타임 어택 + 콤보 보너스. 완벽한 도시락을 채우고 최고 기록을 세우세요.",
    type: "website",
    url: "https://bingo.io.kr/cat-bento",
    siteName: "bingo.io.kr",
  },
  twitter: {
    card: "summary_large_image",
    title: "냥냥 벤토 | bingo.io.kr",
    description: "반찬과 토핑을 빠르게 담아 완성하는 네온 벤토 퍼즐 미니게임.",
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
      <main className="mx-auto max-w-md p-3 h-[calc(100dvh-100px)]">
        {children}
      </main>
    </>
  );
}
