import HomeHeader from "@/components/home/HomeHeader";
import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "냥 타이밍 캣치 - 관악구의 보은",
  description:
    "움직이는 황금 츄르 커서를 타겟 존에 맞춰 찰떡 낚아채는 무료 순발력 타이밍 게임.",
  alternates: { canonical: "https://bingo.io.kr/cat-timing" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>
        <HomeHeader />
        <main className="mx-auto max-w-md p-3">{children}</main>
      </body>
    </html>
  );
}
