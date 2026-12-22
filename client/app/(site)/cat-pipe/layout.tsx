import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 파이프 연결 - 관악구의 보은",
  description:
    "회전하는 캣타워 파이프를 연결해 고양이부터 츄르 그릇까지 길을 잇는 무료 두뇌 퍼즐 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-pipe" },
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
