import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 라떼 아트 - 관악구의 보은",
  description:
    "고양이 바리스타가 되어 우유 스팀 온도를 맞추고 토핑을 올려 나만의 라떼를 만드는 무료 커피 쿠킹 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-latte" },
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
