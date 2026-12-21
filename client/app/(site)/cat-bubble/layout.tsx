import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 버블 슈터 - 관악구의 보은",
  description: "같은 고양이 버블 3개를 맞춰 팡팡 터뜨리는 무료 퍼즐 슈터 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-bubble" },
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
