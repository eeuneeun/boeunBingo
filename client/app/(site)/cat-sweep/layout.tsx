import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 빗자루 청소 - 관악구의 보은",
  description:
    "빗자루를 든 고양이로 털뭉치와 낙엽을 쓰레받기에 몰아넣는 무료 물리 아케이드 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-sweep" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="h-[calc(100dvh-100px)] safari-scroll-guard">
        {children}
      </main>
    </>
  );
}
