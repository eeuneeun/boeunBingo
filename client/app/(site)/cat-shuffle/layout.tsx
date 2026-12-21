import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 컵 셔플 - 관악구의 보은",
  description:
    "빠르게 섞이는 컵 속 황금 츄르를 끝까지 추적하는 무료 고양이 셔플 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-shuffle" },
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
