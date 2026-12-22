import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 택배 분류 - 관악구의 보은",
  description:
    "45초 동안 컨베이어 벨트 위 택배를 츄르, 털실, 오이 폐기로 빠르게 분류하는 무료 순발력 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-sort" },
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
