import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 벽돌 뿌셔뿌셔 - 관악구의 보은",
  description:
    "벽돌을 마구마구 뿌셔버리며 스트레스를 해소하는 무료 고양이 브레이커 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-breakout" },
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
