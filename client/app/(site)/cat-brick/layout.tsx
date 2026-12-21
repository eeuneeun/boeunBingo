import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 벽돌 깨기 - 관악구의 보은",
  description:
    "털실 공을 튕겨 알록달록 고양이 벽돌을 팡팡 깨부수는 무료 아케이드 벽돌 깨기 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-brick" },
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
