import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 네온 리듬 - 관악구의 보은",
  description:
    "네온 불꽃 파티클과 콤보 피버를 즐기는 무료 고양이 리듬 아케이드 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-firework" },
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
