import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import { GoogleAnalytics } from "@next/third-parties/google";
import "../globals.css";
import Script from "next/script";
import PresenceBeacon from "@/components/PresenceBeacon";

const noto = Noto_Sans_KR({
  weight: ["400", "500", "700"],
  display: "swap",
  preload: false, // 한글 글꼴은 용량이 커서 미리 불러오지 않는다
  variable: "--font-noto",
});

export const metadata: Metadata = {
  title: {
    default: "관악구의 보은 - 무료 웹 미니게임 모음",
    template: "%s - 관악구의 보은",
  },
  description:
    "광고 없는 무료 게임. 파티용, 학습용. 보은 빙고부터 고양이 미니게임 29종까지! 설치 없이 브라우저에서 바로 즐기는 무료 웹 게임.",
  metadataBase: new URL("https://bingo.io.kr"),
  alternates: {
    canonical: "https://bingo.io.kr",
  },
  openGraph: {
    siteName: "관악구의 보은",
    type: "website",
    locale: "ko_KR",
  },
  twitter: {
    card: "summary_large_image",
  },
  verification: {
    google: "iAcZMa7toGJuBBpmpNdIcgI5kgwc4DS7KZrQekfRW38",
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
        <PresenceBeacon />
        {children}
        {process.env.NEXT_PUBLIC_GA_ID && (
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
        )}
      </body>
    </html>
  );
}
