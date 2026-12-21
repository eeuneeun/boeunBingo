import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 춤 따라하기 - 관악구의 보은",
  description:
    "고양이가 보여주는 반짝임 순서를 기억해 그대로 따라 누르는 무료 기억력 라운드 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-simon" },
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
