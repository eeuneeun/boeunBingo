import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 엘리베이터 - 관악구의 보은",
  description:
    "대기 중인 고양이들을 태워 원하는 층에 내려주는 무료 수직 스케줄링 아케이드.",
  alternates: { canonical: "https://bingo.io.kr/cat-elevator" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <HomeHeader />
      <main className="py-4 sm:py-6 h-[calc(100dvh-90px)]">{children}</main>
    </>
  );
}
