import type { Metadata } from "next";
import CatMatch from "@/components/match/CatMatch";

export const metadata: Metadata = {
  title: "고양이 짝맞추기 - 관악구의 보은",
  description:
    "같은 고양이 카드를 찾아 뒤집는 기억력 게임. 아기냥부터 전설냥까지 귀여운 도트 고양이를 모아 보세요.",
};

export default function MatchPage() {
  return <CatMatch />;
}
