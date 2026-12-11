import { BrandLockup } from "@/components/Logo";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "보은 빙고 - 관악구의 보은",
  description:
    "친구들과 최대 5명까지 즐길 수 있는 스토리 만들기 게임. AI로도, 서로의 판정으로도 할 수 있어요.",
  alternates: { canonical: "https://bingo.io.kr/bingo" },
};

export default function BingoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>
        <main className="mx-auto max-w-md p-3">
          <header className="flex flex-none items-center justify-between text-sm">
            <div className="flex items-center gap-3">
              <BrandLockup />
            </div>
          </header>
          {children}
        </main>
      </body>
    </html>
  );
}
