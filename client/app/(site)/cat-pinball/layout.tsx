import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 핀볼 랜드 - 관악구의 보은",
  description:
    "좌우 플리퍼로 츄르 볼을 튕겨 반짝이는 고양이 범퍼를 공략하는 무료 핀볼 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-pinball" },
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
