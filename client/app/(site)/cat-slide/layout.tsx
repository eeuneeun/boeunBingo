import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 슬라이드 퍼즐 - 관악구의 보은",
  description:
    "빈 칸을 활용해 1부터 8까지 고양이 타일을 순서대로 맞추는 무료 슬라이드 퍼즐 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-slide" },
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
