// 솔리튜드 설정 데이터. 모든 수치는 '첫 구현용 초안'이며 플레이 테스트로 조율한다 (기획서 20장).
const CONFIG = {
  // 화면
  viewW: 960,            // 내부 해상도(px). 화면에 정수 배율로 확대된다
  viewH: 540,
  ppm: 32,               // 1m = 32px
  zoomLevels: [0.5, 1, 2], // 휠 확대·축소 단계 (1 = 가로 30m)
  zoomDefault: 1,
  camLag: 0.15,          // 카메라 추적 지연(초)
  occludeAlpha: 0.45,    // 주인공을 가리는 물체의 불투명도

  // 시간
  secPerGameHour: 20,    // 게임 1시간 = 실제 20초
  dayStartHour: 6,

  // 생존 수치 (20장)
  startStats: { hp: 100, hunger: 80, thirst: 80 },
  hungerAwake: 2.5, hungerSleep: 1,     // 게임시간당
  thirstAwake: 3, thirstSleep: 1.2,
  starveHp: 1.5, dehydrateHp: 2.5,  // 플레이 테스트로 완화 (아무것도 안 하면 4일 안팎)          // 0일 때 체력 감소/게임시간
  sleepFromHour: 21, sleepHeal: 15,
  runStamina: 10,                       // 초당

  // 정신력 (숨김, 20장)
  mindStart: 80, mindPerHour: 0.15, mindDark: 1,
  mindAloneNight: 2, mindSkipSleep: 8, mindSleep: 6,
  autoSayGap: 60,                       // 저절로 나오는 혼잣말 최소 간격(초)
  baseRadius: 14,                        // 캠프 영역(m): 캠프로 삼은 집 현관에서
  ratNight: 0.1, ratNightRats: 0.3,     // 밤마다 쥐가 먹는 비율

  fireRadius: 5, fireHoursPerWood: 2, boilHours: 0.5, torchRadius: 4, craftSec: 2,
  mindFirstHarvest: 15, routineBase: 3, routineMax: 8, mindStars: 4, mindFire: 1,
  coldHp: 1, woundHp: 1, infectHp: 2, sleepHealNoBed: 8,

  // 동물 (12장, 20장)
  dogPacks: [1, 3], dogPackSize: [3, 5], dogDetect: 15, dogThreat: 8, dogBite: 15, dogScatterSec: 4,
  dogChaseSpeed: 7.2, dogChaseTire: 5.0, dogTerritory: 38, dogLightSee: 46, dogCalmSec: 3, dogIgnoreSec: 12, stanceSpeed: 0.6, raidChance: 0.4, raidChanceDogs: 0.85, raidBite: 12,
  dogHitsToFlee: 2, swingRange: 2.0, swingStamina: 8, friendWarn: 20, tameFeedDays: 3, dogLeaveDays: 2,
  boarNotice: 8, boarCharge: 9, boarHit: 35,
  mindPet: 3, mindDogLeft: 20, mindDogScared: 10,
  toolPower: { fireaxe: 2 , spear: 1.5, saw: 2 }, toolReach: { spear: 2.8, fireaxe: 2.2, axe: 2.1 },            // 한 번 휘두를 때 들어가는 힘 (없으면 1)
  treeHits: 4, treeWood: [2, 3], treeRegrowDays: 3, chopNoise: 22, branchChance: 0.7,
  toolDurability: { spear: 35, saw: 40, rod: 30, axe: 40, pipe: 40, hammer: 30, shovel: 50, umbrella: 15 },

  // 가방과 시작 소지품 (C2 미결정: 임시값)
  bagSlots: 20, bagCols: 5, backpackSlots: 5,
  startItems: [['canned', 2], ['water', 2]],
  shutterPipe: 5, shutterHammer: 2.5,   // 셔터 여는 시간(초)

  // 빛 (14장)
  lanternHours: 16,      // 건전지 1개로 16게임시간
  lanternRadius: 6,      // m

  // 이동
  walkSpeed: 4,          // m/s
  runSpeed: 6.5,
  footW: 0.7, footH: 0.45, // 발밑 충돌 크기(m)

  // 맵
  mapW: 800, mapH: 600,
  mountain: 30,          // 가장자리 산 두께(m)
  riverHalf: 15,         // 강 폭 30m
  maxGenTries: 6,

  // 동 진입 배너
  bannerSec: 3,
  bannerMinGap: 20,
};

// 8개 동. style은 맵 생성 규칙 이름
const DONGS = {
  byeolbit:  { name: '별빛동',   style: 'hillside',  residential: false },
  dalmuri:   { name: '달무리동', style: 'slum',      residential: true  },
  solbat:    { name: '솔밭동',   style: 'apartment', residential: true  },
  yurisup:   { name: '유리숲동', style: 'business',  residential: false },
  jangteo:   { name: '장터동',   style: 'market',    residential: false },
  mulangae:  { name: '물안개동', style: 'riverside', residential: false },
  damjaengi: { name: '담쟁이동', style: 'villa',     residential: true  },
  cheolgil:  { name: '철길동',   style: 'industrial',residential: false },
  gyedan:    { name: '계단마을', style: 'slum',      residential: true, fixedOnly: true },
  // 2026-12-11 도시 맵
  haneulsan: { name: '하늘산',   residential: false, fixedOnly: true },
  bital:     { name: '비탈마을', residential: true,  fixedOnly: true },
  villachon: { name: '이촌 빌라골목',   residential: true,  fixedOnly: true },
  sijang:    { name: '하나전통시장', residential: false, fixedOnly: true },
  jungang:   { name: '중앙대로', residential: false, fixedOnly: true },
  danji:     { name: '하나아파트', residential: true, fixedOnly: true },
  gaecheon:  { name: '하나천',   residential: true,  fixedOnly: true },
  gongwon:   { name: '이촌 한강공원', residential: false, fixedOnly: true },
  // 2026-12-12 동네 전면 개편 (동부이촌동 구성)
  jutaek:    { name: '하나동 주택가', residential: true, fixedOnly: true },
  hakgyo:    { name: '학교 앞',   residential: true,  fixedOnly: true },
  sangga:    { name: '이촌로 상가거리', residential: false, fixedOnly: true },
  gangbyeon: { name: '강변아파트', residential: true, fixedOnly: true },
};

// 동 성격별 도로·블록·건물 규칙 (건물 크기는 실제의 약 1/2로 압축, 단위 m)
const DONG_STYLE = {
  hillside:   { blockW: [38, 50], blockH: [28, 36], road: 6, sidewalk: 0, bldg: 'house',   bw: [9, 12], bd: [7, 9],  floors: [1, 2], gap: [4, 9], ground: 'GRASS' },
  slum:       { blockW: [18, 24], blockH: [12, 15], road: 3, sidewalk: 0, bldg: 'shack',   bw: [5, 7],  bd: [4, 5],  floors: [1, 1], gap: [0, 1], ground: 'ALLEY' },
  apartment:  { blockW: [70, 90], blockH: [52, 64], road: 8, sidewalk: 2, bldg: 'apt',     bw: [36, 48], bd: [9, 10], floors: [4, 4], gap: [8, 12], ground: 'PLAZA' },
  business:   { blockW: [56, 70], blockH: [44, 54], road: 12, sidewalk: 3, bldg: 'tower',  bw: [20, 28], bd: [14, 18], floors: [4, 4], gap: [10, 18], ground: 'PLAZA' },
  market:     { blockW: [28, 36], blockH: [14, 18], road: 4, sidewalk: 0, bldg: 'shop',    bw: [5, 7],  bd: [5, 6],  floors: [1, 2], gap: [0, 1], ground: 'ALLEY' },
  riverside:  { blockW: [36, 46], blockH: [22, 28], road: 6, sidewalk: 2, bldg: 'house',   bw: [8, 10], bd: [7, 8],  floors: [2, 3], gap: [5, 10], ground: 'GRASS' },
  villa:      { blockW: [30, 38], blockH: [20, 24], road: 5, sidewalk: 0, bldg: 'villa',   bw: [10, 13], bd: [8, 9], floors: [3, 4], gap: [1, 3], ground: 'LOT' },
  industrial: { blockW: [60, 76], blockH: [40, 50], road: 10, sidewalk: 2, bldg: 'factory', bw: [26, 36], bd: [16, 22], floors: [2, 3], gap: [8, 14], ground: 'LOT' },
};

// 시설 빈도 (800×600m 기준 초안, 기획서 7장)
const FACILITY_RULES = {
  conv:     [4, 6],
  pharmacy: [2, 3],
  hardware: [1, 2],
  gas:      [1, 2],
};

const ARTERIAL_W = 12;     // 동과 동을 잇는 큰길 폭
const RIVERSIDE_ROAD_W = 10;
