import { Gowun_Batang } from "next/font/google";

/** 이야기 본문용 명조체. GameShell에서 CSS 변수(--font-story)로 주입됨 */
export const storyFont = Gowun_Batang({
  weight: ["400", "700"],
  variable: "--font-story",
  display: "swap",
  preload: false,
});
