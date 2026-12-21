import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 리듬 파티 - 관악구의 보은",
  description:
    "30초 동안 떨어지는 노트에 맞춰 박자를 톡톡! 신나게 즐기는 무료 고양이 리듬 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-rhythm" },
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
