import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 초성 퀴즈 대전 - 관악구의 보은",
  description:
    "초성을 보고 단어를 먼저 맞혀 치즈냥, 깜냥이와 대결하는 무료 8문제 초성 퀴즈 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-chosung" },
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
