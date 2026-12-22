import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "플립 체인 - 관악구의 보은",
  description:
    "한 수로 판이 뒤집히는 연쇄 반전 보드 게임! 색을 맞춰 콤보를 터뜨리는 무료 브라우저 게임.",
  alternates: { canonical: "https://bingo.io.kr/flip" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="h-[calc(100dvh-77px)] w-full overflow-hidden bg-black">
        {children}
      </main>
    </>
  );
}
