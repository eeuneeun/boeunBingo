import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 젤리 계산대 - 관악구의 보은",
  description:
    "60초 동안 손님 고양이가 낸 돈을 보고 정확한 거스름돈을 빠르게 내어주는 무료 암산 계산대 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-cashier" },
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
