import HomeHeader from "@/components/home/HomeHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥냥펀치 - 관악구의 보은",
  description:
    "날아오는 생선과 캔을 타이밍 맞춰 펀치해 코어를 지키는 무료 고양이 아케이드 미니게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-punch" },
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
