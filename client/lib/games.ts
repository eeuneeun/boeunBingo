export type GameMarkId = "bingo" | "relay" | "runner" | "merge";

export interface GameInfo {
  id: string;
  name: string;
  href: string;
  tagline: string;
  tags: string[];
  status: "live" | "soon";
  mark: GameMarkId;
}

/** 새 게임을 만들면 여기에 한 항목만 추가하면 메인 화면에 카드가 생겨요. */
export const GAMES: GameInfo[] = [
  {
    id: "bingo",
    name: "보은 빙고",
    href: "/bingo",
    tagline: "친구들과 최대 5명까지, 5×5부터 25×25까지 즐기는 빙고",
    tags: ["2~5명", "아이템", "숫자 · 챔피언"],
    status: "live",
    mark: "bingo",
  },
  {
    id: "story",
    name: "릴레이 이야기",
    href: "/story-game",
    // 아래 설명과 태그는 실제 게임에 맞게 고치세요
    tagline: "한 사람씩 문장을 이어 쓰며 함께 만드는 이야기",
    tags: ["함께 쓰기"],
    status: "live",
    mark: "relay",
  },
  {
    id: "runner",
    name: "달려라 고양이",
    href: "/runner",
    // 아래 설명과 태그는 실제 게임에 맞게 고치세요
    tagline: "한 방향으로 달리며 점프하여 골인까지 도달하는 게임",
    tags: ["함께 쓰기"],
    status: "live",
    mark: "runner",
  },
];
