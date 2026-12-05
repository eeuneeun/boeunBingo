import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import { GoogleAnalytics } from "@next/third-parties/google";
import "../globals.css";

const noto = Noto_Sans_KR({
  weight: ["400", "500", "700"],
  display: "swap",
  preload: false, // 한글 글꼴은 용량이 커서 미리 불러오지 않는다
  variable: "--font-noto",
});

export const metadata: Metadata = {
  title: "무료 빙고 - 완전 무료, 과금 없는 안전한 빙고 게임",
  description:
    "롤 챔피언 빙고. 친구들과 바로 즐길 수 있는 완전 무료 빙고 게임. 안전한 암호화 연결. 과금이 없는 게임 환경. 간단한 숫자 선택으로 즐기는 빙고 게임.",
  alternates: {
    canonical: "https://bingo.io.kr",
  },
  verification: {
    google: "google9a97612b157e37d5",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <head>
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5391013560230314"
          crossOrigin="anonymous"
        ></script>
      </head>
      <body>
        {children}
        {process.env.NEXT_PUBLIC_GA_ID && (
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
        )}
      </body>
    </html>
  );
}
