import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 합치기 - 관악구의 보은",
  description:
    "같은 크기 고양이 구슬을 떨어뜨려 합치고 가장 큰 왕냥이를 만드는 무료 머지 퍼즐 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-suika" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="mx-auto max-w-md p-3">{children}</main>
    </>
  );
}
