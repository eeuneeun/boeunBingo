import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "../globals.css";

const noto = Noto_Sans_KR({
  weight: ["400", "500", "700"],
  display: "swap",
  preload: false,
  variable: "--font-noto",
});

export const metadata: Metadata = {
  title: "관리자 · 관악구의 보은",
  robots: { index: false, follow: false }, // 검색에 노출되지 않게
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" className={noto.variable}>
      <body>{children}</body>
    </html>
  );
}
