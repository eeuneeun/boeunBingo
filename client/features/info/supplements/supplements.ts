// 영양제 성분 데이터. 공개 전 반드시 식약처(건강기능식품 기능성 원료 인정 현황)와
// 「한국인 영양소 섭취기준(2020)」으로 수치를 대조·갱신하세요.

export type Category = "뼈·근육" | "눈" | "간" | "장" | "면역·항산화" | "혈행";

export interface Supplement {
  id: string;
  name: string;
  emoji: string;
  category: Category;
  benefit: string; // 주요 기능성
  unit: string; // mg, μg, 억 CFU
  rec: number; // 하루 일반 섭취 기준(체크 기본값)
  recText: string; // 화면 표시용 권장량 설명
  upper?: number; // 하루 상한 (보충제 기준). 없으면 공식 상한 없음
  timing: string;
  caution: string[];
}

export const CATEGORIES: Category[] = [
  "뼈·근육",
  "눈",
  "간",
  "장",
  "면역·항산화",
  "혈행",
];

export const SUPPLEMENTS: Supplement[] = [
  {
    id: "vitc",
    name: "비타민C",
    emoji: "🍊",
    category: "면역·항산화",
    benefit: "항산화 작용, 결합조직 형성과 철 흡수에 도움",
    unit: "mg",
    rec: 100,
    recText: "성인 권장 100mg (제품은 500~1,000mg이 흔함)",
    upper: 2000,
    timing: "식후 (속쓰림 있으면 식사와 함께)",
    caution: ["고용량에서 설사·복통", "신장결석 병력이 있으면 상담"],
  },
  {
    id: "vitd",
    name: "비타민D",
    emoji: "☀️",
    category: "뼈·근육",
    benefit: "칼슘·인 흡수와 뼈 건강, 근력 유지에 도움",
    unit: "μg",
    rec: 10,
    recText: "성인 충분섭취 10μg (400IU)",
    upper: 100,
    timing: "지용성이라 식사와 함께",
    caution: ["과량 시 고칼슘혈증 위험", "1μg = 40IU 로 환산해서 확인"],
  },
  {
    id: "omega3",
    name: "오메가3",
    emoji: "🐟",
    category: "혈행",
    benefit: "혈중 중성지질 개선, 혈행 개선에 도움",
    unit: "mg",
    rec: 1000,
    recText: "EPA+DHA 합계 500~2,000mg",
    upper: 2000,
    timing: "식후 (지용성)",
    caution: [
      "항응고제·혈압약 복용 시 의사·약사 상담",
      "제품 용량이 아닌 EPA+DHA 합계를 확인",
    ],
  },
  {
    id: "mg",
    name: "마그네슘",
    emoji: "🥜",
    category: "뼈·근육",
    benefit: "신경·근육 기능 유지, 에너지 이용에 도움",
    unit: "mg",
    rec: 280,
    recText: "성인 권장 여 280mg / 남 360~370mg (식품 포함)",
    upper: 350,
    timing: "저녁 식후 또는 식사와 함께",
    caution: ["보충제 상한 350mg, 초과 시 설사", "신장 질환이 있으면 상담"],
  },
  {
    id: "zinc",
    name: "아연",
    emoji: "🦪",
    category: "면역·항산화",
    benefit: "정상적인 면역 기능, 세포 분열에 도움",
    unit: "mg",
    rec: 8,
    recText: "성인 권장 여 8mg / 남 10mg",
    upper: 35,
    timing: "식후 (공복엔 메스꺼움 가능)",
    caution: [
      "장기간 과량 섭취 시 구리 결핍 우려",
      "철분·칼슘과는 시간 간격 두기",
    ],
  },
  {
    id: "iron",
    name: "철분",
    emoji: "🩸",
    category: "면역·항산화",
    benefit: "체내 산소 운반, 혈액 생성에 필요",
    unit: "mg",
    rec: 14,
    recText: "성인 권장 여 14mg / 남 10mg (19~49세)",
    upper: 45,
    timing: "비타민C와 함께, 차·커피와는 피하기",
    caution: [
      "결핍이 확인되지 않았다면 임의 고용량 복용 금지",
      "변비·속쓰림 가능",
    ],
  },
  {
    id: "ca",
    name: "칼슘",
    emoji: "🥛",
    category: "뼈·근육",
    benefit: "뼈와 치아 형성, 신경·근육 기능 유지",
    unit: "mg",
    rec: 700,
    recText: "성인 권장 여 700mg / 남 800mg (식품 포함)",
    upper: 2500,
    timing: "한 번에 500mg 이하로 나눠서",
    caution: ["철분·아연과 흡수 경쟁", "신장결석 병력이 있으면 상담"],
  },
  {
    id: "lutein",
    name: "루테인",
    emoji: "👁️",
    category: "눈",
    benefit: "노화로 감소하는 황반색소 밀도 유지에 도움",
    unit: "mg",
    rec: 10,
    recText: "하루 10~20mg (기능성 인정 범위)",
    upper: 20,
    timing: "지용성이라 식사와 함께",
    caution: [
      "지아잔틴 복합 제품 여부 확인",
      "효과는 수개월 꾸준히 먹어야 기대",
    ],
  },
  {
    id: "milkthistle",
    name: "밀크씨슬",
    emoji: "🌿",
    category: "간",
    benefit: "간 건강에 도움 (실리마린 기준)",
    unit: "mg",
    rec: 130,
    recText: "실리마린 기준 하루 130mg",
    timing: "식후",
    caution: ["국화과 알레르기 있으면 주의", "간 질환 치료 중이면 의사 상담"],
  },
  {
    id: "probiotics",
    name: "프로바이오틱스",
    emoji: "🦠",
    category: "장",
    benefit: "유산균 증식, 배변활동·장 건강에 도움",
    unit: "억 CFU",
    rec: 10,
    recText: "하루 10억~100억 CFU 이상 (제품 표기 확인)",
    timing: "제품 안내에 따름 (보통 식후)",
    caution: ["면역저하 상태라면 상담", "항생제 복용 시 2시간 이상 간격"],
  },
];

export interface Pair {
  a: string;
  b: string;
  type: "good" | "avoid";
  note: string;
}

export const PAIRS: Pair[] = [
  { a: "vitc", b: "iron", type: "good", note: "비타민C가 철분 흡수를 도와요." },
  { a: "vitd", b: "ca", type: "good", note: "비타민D가 칼슘 흡수를 도와요." },
  {
    a: "vitd",
    b: "mg",
    type: "good",
    note: "마그네슘은 비타민D가 몸에서 활성화되는 데 관여해요.",
  },
  {
    a: "ca",
    b: "iron",
    type: "avoid",
    note: "흡수 경쟁이 생겨요. 2시간 이상 간격을 두세요.",
  },
  {
    a: "ca",
    b: "zinc",
    type: "avoid",
    note: "고용량 동시 섭취 시 아연 흡수가 줄 수 있어요. 시간을 나누세요.",
  },
  {
    a: "iron",
    b: "zinc",
    type: "avoid",
    note: "서로 흡수를 방해할 수 있어요. 따로 드세요.",
  },
  {
    a: "ca",
    b: "mg",
    type: "avoid",
    note: "고용량 동시 섭취 시 흡수 경쟁이 있어요. 칼슘은 아침·점심, 마그네슘은 저녁처럼 나누세요.",
  },
];
