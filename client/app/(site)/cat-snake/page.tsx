import type { Metadata } from "next";
import CatSnake from "@/components/cat-snake/CatSnake";

export const metadata: Metadata = {
  title: "냥 스네이크 - 관악구의 보은",
  description:
    "츄르를 먹고 고양이 꼬리를 길게 늘이는 스네이크 게임. 벽과 내 꼬리를 조심하세요!",
};

export default function SnakePage() {
  return <CatSnake />;
}
