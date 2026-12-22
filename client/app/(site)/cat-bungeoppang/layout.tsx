import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 붕어빵 타이쿤 - 관악구의 보은",
  description:
    "4개 틀에 반죽을 붓고 타기 전에 뒤집어 황금 붕어빵을 판매하는 무료 멀티태스킹 쿠킹 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-bungeoppang" },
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
