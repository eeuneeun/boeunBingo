export type GameMarkId = "bingo" | "relay" | "runner" | "merge" | "whack";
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
    tagline: "탭 한 번으로 점프! 장애물을 넘어 최고 기록에 도전해요",
    tags: ["혼자서", "도트", "최고 기록"],
    status: "live",
    mark: "runner",
  },
  {
    id: "merge",
    name: "고양이 합치기",
    href: "/merge",
    tagline: "같은 고양이 둘을 합쳐 아기냥에서 전설냥까지 진화시켜요",
    tags: ["혼자서", "퍼즐", "2048 방식"],
    status: "live",
    mark: "merge",
  },
  {
    id: "whack",
    name: "냥 두더지 잡기",
    href: "/cat-whack",
    tagline: "구멍에서 튀어나오는 고양이를 톡톡! 오이는 조심하세요",
    tags: ["혼자서", "30초", "반응속도"],
    status: "live",
    mark: "whack",
  },
];
