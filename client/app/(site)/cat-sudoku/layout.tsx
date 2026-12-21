import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 스도쿠 - 관악구의 보은",
  description:
    "가로·세로·2×2 칸에 1부터 4까지 중복 없이 채우는 무료 고양이 논리 퍼즐 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-sudoku" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>
        <HomeHeader />
        <main className="mx-auto max-w-md p-3">{children}</main>
      </body>
    </html>
  );
}
