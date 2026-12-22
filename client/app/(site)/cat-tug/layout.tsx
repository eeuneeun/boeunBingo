import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 줄다리기 - 관악구의 보은",
  description:
    "치즈냥·깜냥이·삼색이와 츄르를 두고 1:1 힘겨루기를 벌이는 무료 대전 아케이드 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-tug" },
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
