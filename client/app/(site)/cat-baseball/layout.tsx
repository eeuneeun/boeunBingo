import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 숫자야구 - 관악구의 보은",
  description:
    "고양이가 숨긴 숫자를 스트라이크와 볼 힌트로 추리해 맞히는 무료 숫자야구 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-baseball" },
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
