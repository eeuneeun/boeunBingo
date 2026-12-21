import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 점프 대모험 - 관악구의 보은",
  description:
    "발판을 골라 밟으며 츄르 심연으로 쏙쏙 내려가는 무료 고양이 아케이드 점프 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-jump" },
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
