export type GameMarkId =
  | "bingo"
  | "relay"
  | "runner"
  | "baseball"
  | "merge"
  | "whack"
  | "snake"
  | "match"
  | "typing"
  | "climb"
  | "fish"
  | "defense"
  | "jump"
  | "stack"
  | "rhythm"
  | "simon"
  | "mine"
  | "slide"
  | "brick"
  | "timing"
  | "pinball"
  | "bubble"
  | "sudoku"
  | "shuffle"
  | "latte"
  | "wall"
  | "breakout"
  | "chosung"
  | "hideseek"
  | "cashier"
  | "sort"
  | "pipe"
  | "bungeoppang"
  | "tug"
  | "suika"
  | "firework"
  | "flip"
  | "mirror"
  | "claw"
  | "punch"
  | "toss"
  | "reel"
  | "elevator"
  | "sweep"
  | "marquee"
  | "laser"
  | "memory"
  | "cafedefense"
  | "shake"
  | "laserreel"
  | "bento"
  | "blackjack"
  | "onecard"
  | "ballbreak"
  | "cranedrop"
  | "donutslice"
  | "dominochain"
  | "patrol"
  | "echo"
  | "slingshot"
  | "detective"
  | "railswitch"
  | "figurecafe"
  | "balance"
  | "climbshare"
  | "floorlift"
  | "churusort"
  | "yarnweave"
  | "spoolstation"
  | "martrush"
  | "gomoku"
  | "janggi"
  | "laundry"
  | "recycle"
  | "nonogram"
  | "warehouse";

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
  {
    id: "snake",
    name: "냥 스네이크",
    href: "/cat-snake",
    tagline: "츄르를 먹고 꼬리를 길게! 벽과 내 꼬리는 조심하세요",
    tags: ["혼자서", "츄르", "최고 기록"],
    status: "live",
    mark: "snake",
  },
  {
    id: "match",
    name: "고양이 짝맞추기",
    href: "/match",
    tagline: "같은 고양이 카드를 찾아 뒤집어요. 적게 시도할수록 좋은 기록!",
    tags: ["혼자서", "기억력", "최소 시도"],
    status: "live",
    mark: "match",
  },
  {
    id: "typing",
    name: "냥 타자 레이스",
    href: "/typing",
    tagline: "문장을 빨리 치면 고양이가 달려요. 치즈냥, 깜냥이를 이겨 보세요",
    tags: ["혼자서", "한글 타자", "타수 기록"],
    status: "live",
    mark: "typing",
  },
  {
    id: "baseball",
    name: "냥 숫자야구",
    href: "/cat-baseball",
    tagline: "고양이가 숨긴 숫자를 스트라이크와 볼 힌트로 맞혀요",
    tags: ["혼자서", "추리", "최소 시도"],
    status: "live",
    mark: "baseball",
  },
  {
    id: "climb",
    name: "올라간다 냥",
    href: "/cat-climb",
    tagline: "방향만 맞춰 탁탁! 통통 튀는 아기 고양이와 무한 계단을 올라요",
    tags: ["혼자서", "도트", "스킨 · 아이템"],
    status: "live",
    mark: "climb",
  },
  {
    id: "fish",
    name: "냥 낚시 대작전",
    href: "/cat-fish",
    tagline: "타이밍에 맞춰 찌를 당겨 전설의 황금 물고기를 낚아요",
    tags: ["혼자서", "타이밍", "물고기 도감"],
    status: "live",
    mark: "fish",
  },
  {
    id: "defense",
    name: "냥 방어 대작전",
    href: "/cat-defense",
    tagline: "몰려오는 오이 군단을 막아 츄르 창고를 지켜내세요!",
    tags: ["혼자서", "디펜스", "45초"],
    status: "live",
    mark: "defense",
  },
  {
    id: "jump",
    name: "냥 점프 대모험",
    href: "/cat-jump",
    tagline: "발판을 골라 밟으며 츄르 심연으로 쏙쏙 내려가요!",
    tags: ["혼자서", "아케이드", "최고 기록"],
    status: "live",
    mark: "jump",
  },
  {
    id: "stack",
    name: "냥 탑 쌓기 대작전",
    href: "/cat-stack",
    tagline: "좌우로 움직이는 블록을 타이밍 맞춰 쌓아 하늘까지 올라가요!",
    tags: ["혼자서", "타이밍", "최고 기록"],
    status: "live",
    mark: "stack",
  },
  {
    id: "rhythm",
    name: "냥 리듬 파티",
    href: "/cat-rhythm",
    tagline: "떨어지는 노트에 맞춰 박자를 톡톡! 신나는 고양이 리듬 파티",
    tags: ["혼자서", "리듬", "30초"],
    status: "live",
    mark: "rhythm",
  },
  {
    id: "simon",
    name: "냥 춤 따라하기",
    href: "/cat-simon",
    tagline: "고양이가 보여주는 반짝임 순서를 기억해 그대로 따라 눌러요!",
    tags: ["혼자서", "기억력", "최고 라운드"],
    status: "live",
    mark: "simon",
  },
  {
    id: "mine",
    name: "냥 오이 찾기",
    href: "/cat-mine",
    tagline: "숫자 힌트로 오이를 추리해 피하며 안전 칸을 모두 열어요!",
    tags: ["혼자서", "추리", "6×6 퍼즐"],
    status: "live",
    mark: "mine",
  },
  {
    id: "slide",
    name: "냥 슬라이드 퍼즐",
    href: "/cat-slide",
    tagline: "빈 칸을 활용해 1부터 8까지 고양이 타일을 순서대로 맞춰요!",
    tags: ["혼자서", "퍼즐", "최소 이동"],
    status: "live",
    mark: "slide",
  },
  {
    id: "brick",
    name: "냥 벽돌 깨기",
    href: "/cat-brick",
    tagline: "털실 공을 튕겨 알록달록 고양이 벽돌을 팡팡 깨부숴요!",
    tags: ["혼자서", "아케이드", "사운드"],
    status: "live",
    mark: "brick",
  },
  {
    id: "timing",
    name: "냥 타이밍 캣치",
    href: "/cat-timing",
    tagline: "움직이는 황금 츄르 커서를 타겟 존에 맞춰 찰떡 낚아채요!",
    tags: ["혼자서", "순발력", "사운드"],
    status: "live",
    mark: "timing",
  },
  {
    id: "pinball",
    name: "냥 핀볼 랜드",
    href: "/cat-pinball",
    tagline: "좌우 플리퍼로 츄르 볼을 튕겨 반짝이는 고양이 범퍼를 공략해요!",
    tags: ["혼자서", "핀볼", "사운드"],
    status: "live",
    mark: "pinball",
  },
  {
    id: "bubble",
    name: "냥 버블 슈터",
    href: "/cat-bubble",
    tagline: "같은 고양이 버블 3개를 맞춰 팡팡 터뜨리는 버블슈터!",
    tags: ["혼자서", "퍼즐슈터", "사운드"],
    status: "live",
    mark: "bubble",
  },
  {
    id: "sudoku",
    name: "냥 스도쿠",
    href: "/cat-sudoku",
    tagline: "가로·세로·2×2 칸에 1부터 4까지 중복 없이 채우는 냥 스도쿠!",
    tags: ["혼자서", "논리퍼즐", "사운드"],
    status: "live",
    mark: "sudoku",
  },
  {
    id: "shuffle",
    name: "냥 컵 셔플",
    href: "/cat-shuffle",
    tagline: "빠르게 섞이는 컵 속 황금 츄르를 끝까지 추적하는 셔플 게임!",
    tags: ["혼자서", "추적", "사운드"],
    status: "live",
    mark: "shuffle",
  },
  {
    id: "latte",
    name: "냥 라떼 아트",
    href: "/cat-latte",
    tagline:
      "스팀 게이지를 멈추고 토핑 링을 조합해 고양이 라떼를 완성하는 게임!",
    tags: ["혼자서", "타이밍조합", "사운드"],
    status: "live",
    mark: "latte",
  },
  {
    id: "wall",
    name: "담벼락 멍멍이",
    href: "/dog-wall",
    tagline:
      "기울어지는 담벼락 위에서 균형을 잡고 장애물을 뛰어넘는 강아지 러너!",
    tags: ["혼자서", "밸런스런", "사운드"],
    status: "live",
    mark: "wall",
  },
  {
    id: "breakout",
    name: "냥 벽돌 뿌셔뿌셔",
    href: "/cat-breakout",
    tagline: "벽돌을 마구마구 뿌셔버리는 스트레스 아웃 고양이 브레이커!",
    tags: ["혼자서", "스트레스 해소", "벽돌깨기", "아케이드", "사운드"],
    status: "live",
    mark: "breakout",
  },
  {
    id: "chosung",
    name: "냥 초성 퀴즈 대전",
    href: "/cat-chosung",
    tagline: "초성을 보고 단어를 먼저 맞혀요. 치즈냥, 깜냥이와 대결!",
    tags: ["고양이와 대결", "초성 퀴즈", "8문제"],
    status: "live",
    mark: "chosung",
  },
  {
    id: "hideseek",
    name: "냥 숨은그림찾기",
    href: "/cat-hide-seek",
    tagline:
      "어지러운 고양이 밭에서 목표 간식과 숨은 고양이를 빠르게 찾아내요!",
    tags: ["혼자서", "관찰력", "45초"],
    status: "live",
    mark: "hideseek",
  },
  {
    id: "cashier",
    name: "냥 젤리 계산대",
    href: "/cat-cashier",
    tagline: "손님 냥이가 낸 돈을 보고 정확한 거스름돈을 빠르게 내어줘요!",
    tags: ["혼자서", "암산", "60초", "사운드"],
    status: "live",
    mark: "cashier",
  },
  {
    id: "sort",
    name: "냥 택배 분류",
    href: "/cat-sort",
    tagline: "벨트 위 택배를 츄르·털실·오이 폐기로 빠르게 분류해요!",
    tags: ["혼자서", "분류", "45초", "사운드"],
    status: "live",
    mark: "sort",
  },
  {
    id: "pipe",
    name: "냥 파이프 연결",
    href: "/cat-pipe",
    tagline: "캣타워 파이프를 돌려 고양이부터 츄르 그릇까지 길을 이어줘요!",
    tags: ["혼자서", "퍼즐", "스테이지", "사운드"],
    status: "live",
    mark: "pipe",
  },
  {
    id: "bungeoppang",
    name: "냥 붕어빵 타이쿤",
    href: "/cat-bungeoppang",
    tagline: "4개 틀에 반죽을 붓고, 타기 전에 뒤집어 황금 붕어빵을 구워내요!",
    tags: ["혼자서", "쿠킹", "멀티태스킹", "60초"],
    status: "live",
    mark: "bungeoppang",
  },
  {
    id: "tug",
    name: "냥 줄다리기",
    href: "/cat-tug",
    tagline: "치즈냥과 츄르를 두고 1:1 힘겨루기! 골든 타이밍에 역전하세요.",
    tags: ["혼자서", "대전", "타이밍", "사운드"],
    status: "live",
    mark: "tug",
  },
  {
    id: "suika",
    name: "냥 합치기",
    href: "/cat-suika",
    tagline: "같은 고양이끼리 톡! 합쳐서 제일 큰 왕냥이를 만들어보세요.",
    tags: ["혼자서", "퍼즐", "합치기", "사운드"],
    status: "live",
    mark: "suika",
  },
  {
    id: "firework",
    name: "냥 네온 리듬",
    href: "/cat-firework",
    tagline: "밤하늘 레인 위에서 터지는 네온 콤보! 타이밍 맞춰 불꽃을 쏘세요.",
    tags: ["혼자서", "리듬", "이펙트", "사운드"],
    status: "live",
    mark: "firework",
  },
  {
    id: "flip",
    name: "플립 체인",
    href: "/flip",
    tagline: "한 수로 판이 뒤집히는 연쇄 반전! 색을 맞춰 콤보를 터뜨리세요.",
    tags: ["혼자서", "보드", "전략", "콤보"],
    status: "live",
    mark: "flip",
  },
  {
    id: "mirror",
    name: "레이저 거울배틀",
    href: "/mirror",
    tagline:
      "거울 타일을 돌려 빔을 반사하고 타겟을 격파! 각도 싸움으로 승부를 가리세요.",
    tags: ["혼자서", "보드", "퍼즐", "배틀"],
    status: "live",
    mark: "mirror",
  },
  {
    id: "claw",
    name: "냥 인형뽑기",
    href: "/cat-claw",
    tagline: "좌우로 흔들리는 크레인을 멈춰 츄르·붕어빵·황금코인을 낚아채세요!",
    tags: ["혼자서", "타이밍", "아케이드", "사운드"],
    status: "live",
    mark: "claw",
  },
  {
    id: "punch",
    name: "냥냥펀치",
    href: "/cat-punch",
    tagline: "펀치존에 들어오는 생선과 캔을 타이밍 맞춰 쳐내세요!",
    tags: ["혼자서", "타이밍", "아케이드", "콤보"],
    status: "live",
    mark: "punch",
  },
  {
    id: "toss",
    name: "냥 츄르 던지기",
    href: "/cat-toss",
    tagline:
      "포물선을 계산해 움직이는 고양이 바구니에 츄르·붕어빵을 쏙 넣어보세요!",
    tags: ["혼자서", "조준", "아케이드", "사운드"],
    status: "live",
    mark: "toss",
  },
  {
    id: "reel",
    name: "냥 루어 낚시 대작전",
    href: "/cat-reel",
    tagline:
      "줄이 끊어지지 않게 텐션을 조절하며 황금붕어와 보은 코인을 끌어올리세요!",
    tags: ["혼자서", "타이밍", "아케이드", "사운드"],
    status: "live",
    mark: "reel",
  },
  {
    id: "elevator",
    name: "냥 엘리베이터",
    href: "/cat-elevator",
    tagline: "정원 4마리! 대기 중인 고양이들을 목표 층에 쏙 내려주세요.",
    tags: ["혼자서", "스케줄링", "아케이드", "사운드"],
    status: "live",
    mark: "elevator",
  },
  {
    id: "sweep",
    name: "냥 빗자루 청소",
    href: "/cat-sweep",
    tagline:
      "빗자루로 털뭉치·낙엽을 쓰레받기 구역으로 몰아넣으세요! (오이·깨진 컵 주의)",
    tags: ["혼자서", "물리", "아케이드", "사운드"],
    status: "live",
    mark: "sweep",
  },
  {
    id: "marquee",
    name: "냥 야시장 전광판",
    href: "/cat-marquee",
    tagline: "3개 레인으로 흐르는 간판 아이콘이 게이트에 겹치는 순간 컷하세요!",
    tags: ["혼자서", "타이밍", "아케이드", "사운드"],
    status: "live",
    mark: "marquee",
  },
  {
    id: "laser",
    name: "냥냥 레이저 피하기",
    href: "/cat-laser",
    tagline: "경고선 뒤 발사되는 레이저를 피하고 근접 스침 점수를 노리세요.",
    tags: ["회피", "생존", "스침"],
    status: "live",
    mark: "laser",
  },
  {
    id: "memory",
    name: "냥냥 메모리",
    href: "/cat-memory",
    tagline: "제한 시간 안에 같은 냥이·간식 카드 6쌍을 모두 뒤집으세요.",
    tags: ["기억력", "카드", "콤보"],
    status: "live",
    mark: "memory",
  },
  {
    id: "cafedefense",
    name: "냥냥 카페 디펜스",
    href: "/cat-cafe-defense",
    tagline: "3×3 츄르포탑을 합체하고 펀치존에 들어온 침입자를 직접 쳐내세요.",
    tags: ["디펜스", "머지", "펀치"],
    status: "live",
    mark: "cafedefense",
  },
  {
    id: "shake",
    name: "냥냥 라떼 셰이크",
    href: "/cat-shake",
    tagline: "넘치기 직전까지 셰이커를 흔들어 황금 거품 라떼를 완성하세요!",
    tags: ["혼자서", "타이밍", "아케이드", "사운드"],
    status: "live",
    mark: "shake",
  },
  {
    id: "laserreel",
    name: "냥 레이저 릴 디펜스",
    href: "/cat-laser-reel",
    tagline:
      "3개 레인 예약 정차와 레이저 릴링으로 츄르 창고를 지키고, 오이·장화는 투척하세요!",
    tags: ["혼자서", "디펜스", "타이밍", "사운드"],
    status: "live",
    mark: "laserreel",
  },
  {
    id: "bento",
    name: "냥 보은 도시락 공방",
    href: "/cat-bento",
    tagline:
      "주문 티켓에 맞춰 6칸 도시락을 채워 서빙하고, 오이·장화는 분리수거하세요!",
    tags: ["혼자서", "시뮬레이션", "퍼즐", "사운드"],
    status: "live",
    mark: "bento",
  },
  {
    id: "blackjack",
    name: "냥냥 츄르 블랙잭",
    href: "/cat-blackjack",
    tagline: "히트·스탠드·더블다운으로 21을 노리고 연승 칩 보너스를 쌓으세요.",
    tags: ["카드", "블랙잭", "전략"],
    status: "live",
    mark: "blackjack",
  },
  {
    id: "onecard",
    name: "냥냥 원카드",
    href: "/cat-onecard",
    tagline: "같은 무늬·숫자와 공격 카드로 AI 냥이보다 먼저 손패를 비우세요.",
    tags: ["카드", "원카드", "전략"],
    status: "live",
    mark: "onecard",
  },
  {
    id: "ballbreak",
    name: "냥냥 볼 브레이크",
    href: "/cat-ball-break",
    tagline:
      "고양이 모양 원형 블록에 볼을 튕겨 숫자를 0으로 만들고 깨부수세요.",
    tags: ["아케이드", "볼파괴", "조준"],
    status: "live",
    mark: "ballbreak",
  },
  {
    id: "cranedrop",
    name: "냥냥 크레인 드롭",
    href: "/cat-crane-drop",
    tagline: "움직이는 트레이 중앙에 캡슐을 떨어뜨리고 폭탄은 피하세요.",
    tags: ["타이밍", "아케이드", "콤보"],
    status: "live",
    mark: "cranedrop",
  },
  {
    id: "donutslice",
    name: "냥냥 도넛 슬라이스",
    href: "/cat-donut-slice",
    tagline: "튀어오르는 네온 도넛과 츄르를 드래그로 베고 폭탄을 피하세요.",
    tags: ["슬라이스", "아케이드", "콤보"],
    status: "live",
    mark: "donutslice",
  },
  {
    id: "dominochain",
    name: "냥냥 도미노 체인",
    href: "/cat-domino-chain",
    tagline: "1·2·3·4 게이트를 전환해 구슬을 연쇄 연결하고 폭탄을 피하세요.",
    tags: ["퍼즐", "타이밍", "체인"],
    status: "live",
    mark: "dominochain",
  },
  {
    id: "patrol",
    name: "냥이 골목 야간순찰",
    href: "/cat-patrol",
    tagline:
      "순찰 불빛을 피해 길냥이를 구조하고 보금자리로 복귀하는 턴제 스텔스 퍼즐!",
    tags: ["혼자서", "퍼즐", "전략", "사운드"],
    status: "live",
    mark: "patrol",
  },
  {
    id: "echo",
    name: "냥냥 오케스트라",
    href: "/cat-echo",
    tagline:
      "4마리 고양이의 울음 순서와 멜로디를 기억해 똑같이 따라 치는 사운드 퍼즐!",
    tags: ["혼자서", "기억력", "사운드", "퍼즐"],
    status: "live",
    mark: "echo",
  },
  {
    id: "slingshot",
    name: "지붕 새총 택배",
    href: "/cat-slingshot",
    tagline:
      "각도·세기·바람을 계산해 츄르 캡슐을 지붕 너머 바구니에 골인시키는 물리 퍼즐!",
    tags: ["혼자서", "물리", "퍼즐", "사운드"],
    status: "live",
    mark: "slingshot",
  },
  {
    id: "detective",
    name: "냥이 탐정사무소",
    href: "/cat-detective",
    tagline:
      "털 색깔·소품·목격 시간 단서를 조합해 황금 츄르 범인 냥이를 지목하는 추리 게임!",
    tags: ["혼자서", "추리", "논리", "사운드"],
    status: "live",
    mark: "detective",
  },
  {
    id: "railswitch",
    name: "냥이 전철 스위치",
    href: "/cat-rail-switch",
    tagline:
      "열차 배지 색깔에 맞춰 1·2·3 분기 스위치를 전환해 승강장으로 연결하는 관제 게임!",
    tags: ["혼자서", "관제", "타이밍", "사운드"],
    status: "live",
    mark: "railswitch",
  },
  {
    id: "figurecafe",
    name: "냥이 피규어 카페",
    href: "/cat-figure-cafe",
    tagline:
      "직접 그린 포켓 냥이 손님들의 취향 음료를 빠르게 서빙하는 파스텔 네온 카페 게임!",
    tags: ["혼자서", "타이쿤", "캐릭터", "사운드"],
    status: "live",
    mark: "figurecafe",
  },
  {
    id: "balance",
    name: "냥냥 캣타워 시소",
    href: "/cat-balance",
    tagline:
      "아기냥·치즈냥·뚱냥이의 무게와 거리를 계산해 시소 균형(토크 0)을 맞추는 물리 게임!",
    tags: ["혼자서", "물리", "균형", "사운드"],
    status: "live",
    mark: "balance",
  },
  {
    id: "climb-share",
    name: "냥이 도트 셰어하우스",
    href: "/cat-climb-share",
    tagline:
      "올라간다 냥 도트 고양이들의 희망 방을 맞춰 입주시키는 룸메이트 매칭 게임!",
    tags: ["혼자서", "도트", "매칭", "사운드"],
    status: "live",
    mark: "climbshare",
  },
  {
    id: "floorlift",
    name: "관악 냥이 층간배송",
    href: "/cat-floor-lift",
    tagline:
      "통일된 고양이 그래픽과 4kg 적재 제한을 관리하며 1~5층 캣타워 승강기로 배송하는 퍼즐!",
    tags: ["혼자서", "동선", "퍼즐", "사운드"],
    status: "live",
    mark: "floorlift",
  },
  {
    id: "churusort",
    name: "냥 츄르 정렬",
    href: "/cat-churu-sort",
    tagline:
      "컵에서 컵으로 츄르를 부어 같은 색끼리 모아요! 레벨이 오를수록 색이 늘어나요.",
    tags: ["혼자서", "정렬 퍼즐", "힌트", "사운드"],
    status: "live",
    mark: "churusort",
  },
  {
    id: "yarnweave",
    name: "냥냥 털실 방적소",
    href: "/cat-yarn-weave",
    tagline:
      "스위치를 모두 활성화하고 함정을 피해 털실 방적기에 도달하는 SVG 턴제 퍼즐.",
    tags: ["혼자서", "턴제", "퍼즐", "SVG"],
    status: "live",
    mark: "yarnweave",
  },
  {
    id: "spoolstation",
    name: "냥냥 실타래 정류장",
    href: "/cat-spool",
    tagline:
      "화살표 스풀을 돌려 1·2·3 정류장을 경유하고 GOAL에 도착하는 SVG 경로 퍼즐.",
    tags: ["혼자서", "관제", "퍼즐", "SVG"],
    status: "live",
    mark: "spoolstation",
  },
  {
    id: "martrush",
    name: "냥이 편의점 바코드 러시",
    href: "/cat-mart-rush",
    tagline:
      "초록 스캔 존 타이밍에 맞춰 1+1 상품과 봉투 요청을 처리하는 리듬 계산 게임",
    tags: ["리듬", "타이쿤"],
    status: "live",
    mark: "martrush",
  },
  {
    id: "gomoku",
    name: "냥이 오목",
    href: "/cat-gomoku",
    tagline:
      "흑냥이와 백냥이 바둑돌로 15x15 원목 바둑판에서 겨루는 AI·2인용 오목 게임",
    tags: ["보드", "AI대전"],
    status: "live",
    mark: "gomoku",
  },
  {
    id: "janggi",
    name: "고양이 장기",
    href: "/cat-janggi",
    tagline:
      "궁·차·포·마·상·사·졸을 각기 다른 고양이로 표현한 9x10 AI·2인용 장기 게임",
    tags: ["보드", "전략"],
    status: "live",
    mark: "janggi",
  },
  {
    id: "laundry",
    name: "냥이 옥상 빨래 걷기",
    href: "/cat-laundry-catch",
    tagline:
      "건조도 타이밍·바람·방수포·세트 조합을 관리하며 20x20 픽셀 냥이와 옥상 빨래를 걷는 전략 퍼즐",
    tags: ["전략", "픽셀"],
    status: "live",
    mark: "laundry",
  },
  {
    id: "recycle",
    name: "냥이 분리수거 슈터",
    href: "/cat-recycle-sort",
    tagline:
      "오염된 쓰레기를 물대포로 헹구고 위험물을 격리하며 4종 수거함에 조준 발사하는 픽셀 슈터",
    tags: ["슈터", "픽셀"],
    status: "live",
    mark: "recycle",
  },
  {
    id: "nonogram",
    name: "냥이 네모로직 공방",
    href: "/cat-nonogram",
    tagline:
      "행·열 숫자 힌트를 추리해 숨어 있는 픽셀 고양이와 간식 도안을 완성하는 노노그램 퍼즐",
    tags: ["혼자서", "노노그램", "논리퍼즐", "도감"],
    status: "live",
    mark: "nonogram",
  },
  {
    id: "warehouse",
    name: "냥냥 츄르 창고",
    href: "/cat-warehouse",
    tagline:
      "상자를 당길 수 없는 소코반 규칙으로 모든 츄르 상자를 발판 위에 밀어 올리는 SVG 논리 퍼즐.",
    tags: ["혼자서", "소코반", "퍼즐", "SVG"],
    status: "live",
    mark: "warehouse",
  },
];
