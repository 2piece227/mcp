// 아이템과 장소별로 나오는 물건 (기획서 8장, 20장 수치)
// cat: food, water, med, light, fire, tool, mat, seed, misc
const ITEMS = {
  canned:   { name: '통조림',     cat: 'food',  stack: 5,  use: { hunger: 30 }, leaves: 'can', desc: '바로 먹을 수 있다. 가장 흔한 주식.' },
  ramen:    { name: '라면',       cat: 'food',  stack: 5,  use: { hunger: 15 }, desc: '그냥 먹을 수도 있지만, 끓이면 훨씬 든든하다.' },
  rice:     { name: '쌀',         cat: 'food',  stack: 5,  use: null,           desc: '물과 불이 있어야 먹을 수 있다. 오래 간다.' },
  snack:    { name: '과자',       cat: 'food',  stack: 5,  use: { hunger: 10 }, desc: '조금 채운다. 가볍다.' },
  cupramen: { name: '컵라면',     cat: 'food',  stack: 5,  use: { hunger: 12 }, desc: '부숴 먹을 수도 있지만, 모닥불에서 뜨거운 물을 부으면 든든하다.' },
  instantrice: { name: '즉석밥',  cat: 'food',  stack: 5,  use: { hunger: 15 }, desc: '차갑고 딱딱하다. 모닥불에 데우면 훨씬 낫다.' },
  sausage:  { name: '소시지',     cat: 'food',  stack: 5,  use: { hunger: 12 }, desc: '그냥 먹어도 되지만 구우면 냄새부터 다르다.' },
  chocolate:{ name: '초콜릿',     cat: 'food',  stack: 5,  use: { hunger: 8, mind: 3 }, desc: '달다. 잠깐 기분이 나아진다.' },
  energy:   { name: '에너지 드링크', cat: 'water', stack: 5, use: { thirst: 15, stamina: 100, wake: true }, leaves: 'bottle', desc: '숨이 트인다. 피로도 잠깐 잊는다.' },
  coffee:   { name: '캔커피',     cat: 'water', stack: 5,  use: { thirst: 10, wake: true }, desc: '쓴맛에 정신이 든다. 피로가 풀린다.' },
  spoiled:  { name: '상한 채소',  cat: 'food',  stack: 5,  use: { hunger: 10, sick: 0.7 }, desc: '먹으면 배탈이 날 것 같다. 씨앗은 건질 수 있겠다.' },
  potato:   { name: '싹 난 감자', cat: 'seed',  stack: 5,  use: null,           desc: '싹이 길게 튼 감자. 먹기엔 글렀지만 심으면 자란다.' },
  water:    { name: '생수',       cat: 'water', stack: 5,  use: { thirst: 35 }, leaves: 'bottle', desc: '깨끗한 물. 귀하다.' },
  dirty:    { name: '더러운 물',  cat: 'water', stack: 5,  use: { thirst: 35, sick: 0.4 }, leaves: 'bottle', desc: '끓이면 마실 수 있다. 그냥 마시면 탈이 날 수 있다.' },
  bottle:   { name: '빈 병',      cat: 'misc',  stack: 5,  use: null,           desc: '물을 담는 용기. 분해하면 플라스틱.' },
  bandage:  { name: '붕대',       cat: 'med',   stack: 5,  use: { heal: 10, cure: 'wound' }, desc: '상처를 감싼다.' },
  medicine: { name: '상비약',     cat: 'med',   stack: 5,  use: { cure: 'sick' }, desc: '배탈·감기·감염에 쓴다.' }, // 예전 저장용 (더 이상 나오지 않는다)
  coldmed:  { name: '감기약',     cat: 'med',   stack: 5,  use: { cure: 'flu' },  desc: '감기만 낫게 한다.' },
  digestive:{ name: '소화제',     cat: 'med',   stack: 5,  use: { cure: 'sick' }, desc: '배탈만 가라앉힌다.' },
  antiseptic:{ name: '소독약',    cat: 'med',   stack: 5,  use: { cure: 'infect' }, desc: '상처를 소독한다. 덧나는 것을 막고, 막 덧난 상처는 가라앉힌다.' },
  painkiller:{ name: '진통제',    cat: 'med',   stack: 5,  use: { painkill: 8 },  desc: '8시간 동안 아픔을 잊는다. 낫게 하지는 않는다.' },
  firstaid: { name: '구급상자',   cat: 'med',   stack: 2,  use: { cure: 'all', heal: 40 }, desc: '무엇이든 치료한다. 아껴 두자.' },
  vitamin:  { name: '비타민',     cat: 'med',   stack: 5,  use: { vitamin: 72 },  desc: '사흘 동안 감기·배탈에 잘 걸리지 않는다.' },
  battery:  { name: '건전지',     cat: 'light', stack: 5,  use: { battery: 1 }, desc: '손전등에 넣는 배터리.' },
  lighter:  { name: '라이터',     cat: 'fire',  stack: 1,  use: null,           desc: '모닥불과 횃불에 불을 붙인다.' },
  hotpack:  { name: '핫팩',       cat: 'misc',  stack: 5,  use: { warm: 6 },    desc: '흔들면 따뜻해진다. 몇 시간 동안 추위를 막아준다.' },
  umbrella: { name: '우산',       cat: 'tool',  stack: 1,  use: null,           desc: '들고 있으면 비를 덜 맞는다.' },
  pipe:     { name: '쇠파이프',   cat: 'tool',  stack: 1,  use: null,           desc: '셔터를 억지로 열거나, 위협할 때 쓴다.' },
  hammer:   { name: '망치',       cat: 'tool',  stack: 1,  use: null,           desc: '셔터와 자물쇠를 빨리 부순다.' },
  axe:      { name: '손도끼',     cat: 'tool',  stack: 1,  use: null,           desc: '나무를 벤다. 휘두르면 들개도 물러난다.' },
  fireaxe:  { name: '소방도끼',   cat: 'tool',  stack: 1,  use: null,           desc: '소방서에서 찾은 묵직한 도끼. 부러지지 않는다. 나무도 가구도 단번에.' },
  shovel:   { name: '삽',         cat: 'tool',  stack: 1,  use: null,           desc: '땅을 일궈 텃밭을 만든다.' },
  torch:    { name: '횃불',       cat: 'light', stack: 3,  use: { torch: 4 },   desc: '불을 붙이면 4시간 탄다. 비와 바람에 꺼진다. 들개가 불을 꺼린다.' },
  ramen_cooked: { name: '끓인 라면', cat: 'food', stack: 3, use: { hunger: 35 }, desc: '따뜻하다. 오랜만에 사람이 먹는 음식 같다.' },
  rice_cooked:  { name: '밥',        cat: 'food', stack: 3, use: { hunger: 40 }, desc: '물과 불로 지은 밥.' },
  spud:     { name: '감자',       cat: 'food',  stack: 5,  use: { hunger: 10, sick: 0.2 }, desc: '직접 키운 감자. 익혀 먹는 게 좋다.' },
  cupramen_cooked: { name: '컵라면 (익힘)', cat: 'food', stack: 3, use: { hunger: 30 }, desc: '김이 오른다. 국물까지 다 마셨다.' },
  rice_hot: { name: '데운 즉석밥', cat: 'food', stack: 3, use: { hunger: 30 }, desc: '따끈하다.' },
  sausage_grilled: { name: '구운 소시지', cat: 'food', stack: 5, use: { hunger: 25 }, desc: '불맛이 난다.' },
  spud_cooked: { name: '익힌 감자', cat: 'food', stack: 5,  use: { hunger: 25 }, desc: '내가 키운 것을 내가 먹는다.' },
  tomato:   { name: '토마토',     cat: 'food',  stack: 5,  use: { hunger: 10, thirst: 10 }, desc: '바로 먹을 수 있다.' },
  seed:     { name: '씨앗',       cat: 'seed',  stack: 10, use: null,           desc: '상한 채소에서 건진 씨앗. 화분이나 텃밭에 심는다.' },
  cloth:    { name: '천',         cat: 'mat',   stack: 10, use: null,           desc: '헌 옷에서 얻은 천.' },
  wood:     { name: '나무',       cat: 'mat',   stack: 10, use: null,           desc: '나뭇가지와 부서진 가구.' },
  scrap:    { name: '고철',       cat: 'mat',   stack: 10, use: null,           desc: '쇳조각.' },
  rope:     { name: '밧줄',       cat: 'mat',   stack: 5,  use: null, desc: '묶고, 매달고, 엮는다. 쓸 데가 많다.' },
  nails:    { name: '못',         cat: 'mat',   stack: 20, use: null, desc: '한 줌의 못. 나무를 단단히 잇는다.' },
  tape:     { name: '청테이프',   cat: 'mat',   stack: 5,  use: null, desc: '세상의 절반은 이걸로 고칠 수 있다.' },
  fishkit:  { name: '낚시 채비',  cat: 'mat',   stack: 5,  use: null, desc: '낚싯줄과 바늘, 찌. 나무 막대에 묶으면 낚싯대가 된다.' },
  can:      { name: '빈 깡통',    cat: 'mat',   stack: 10, use: null, desc: '줄에 꿰어 매달면 무언가 지나갈 때 요란하게 울린다.' },
  radio_broken: { name: '고장난 라디오', cat: 'mat', stack: 1, use: null, desc: '건전지와 청테이프가 있으면 살려 볼 수 있겠다.' },
  radio:    { name: '라디오',     cat: 'misc',  stack: 1,  use: null, desc: '고친 라디오. 짓기(B)로 놓는다.' },
  rod:      { name: '낚싯대',     cat: 'tool',  stack: 1,  use: null, desc: '손에 들고 강가나 데크 끝에서 E. 찌가 잠기면 다시 E.' },
  backpack: { name: '큰 배낭',    cat: 'misc',  stack: 1,  use: { backpack: true }, desc: '메면 가방이 5칸 늘어난다.' },
  fish:     { name: '날생선',     cat: 'food',  stack: 5,  use: { hunger: 10, sick: 0.4 }, desc: '굽거나 말려야 한다. 하루가 지나면 상한다.' },
  fish_grilled: { name: '생선구이', cat: 'food', stack: 5, use: { hunger: 32, mind: 1 }, desc: '직접 낚은 것. 하루가 지나면 상한다.' },
  fish_dried: { name: '말린 생선', cat: 'food', stack: 10, use: { hunger: 22 }, desc: '짭짤하고 질기다. 상하지 않는다.' },
  tuna:     { name: '참치캔',     cat: 'food',  stack: 5,  use: { hunger: 25 }, leaves: 'can', desc: '기름진 맛. 밥이 있으면 좋겠다.' },
  spam:     { name: '스팸',       cat: 'food',  stack: 5,  use: { hunger: 25 }, leaves: 'can', desc: '그냥도 먹지만, 구우면 명절 냄새가 난다.' },
  spam_grilled: { name: '구운 스팸', cat: 'food', stack: 5, use: { hunger: 42, mind: 1 }, desc: '짭짤하고 바삭하다.' },
  peach:    { name: '황도 통조림', cat: 'food', stack: 5,  use: { hunger: 15, thirst: 15, mind: 2 }, leaves: 'can', desc: '달고 시원한 국물까지. 아플 때 먹던 맛.' },
  butane:   { name: '부탄가스',   cat: 'fire',  stack: 5,  use: null, desc: '휴대용 버너 연료. 한 통에 한 번 조리.' },
  burner:   { name: '휴대용 버너', cat: 'fire', stack: 1,  use: { burner: true }, desc: '불 없이 어디서나 익히고 끓인다. 가방에서 쓰기: 조리할 것을 하나 골라 익힌다.' },
  candle:   { name: '양초',       cat: 'light', stack: 5,  use: { candle: 6 }, desc: '6시간 동안 곁을 밝힌다. 비에는 괜찮지만 바람에 꺼진다.' },
  notebook: { name: '공책',       cat: 'misc',  stack: 1,  use: { diary: true }, desc: '하루 한 번 일기를 쓴다. 쓰고 나면 마음이 가라앉는다.' },
  saw:      { name: '톱',         cat: 'tool',  stack: 1,  use: null, desc: '가구를 한 번에 썰어 나무를 더 얻는다.' },
  spear:    { name: '나무 창',    cat: 'tool',  stack: 1,  use: null, desc: '멀리서 찔러 들개를 쫓는다.' },
  wire:     { name: '철사',       cat: 'mat',   stack: 10, use: null, desc: '단단히 엮을 때 쓴다.' },
  charcoal: { name: '숯',         cat: 'mat',   stack: 10, use: null, desc: '다 타고 남은 숯. 물을 거르는 데 쓴다.' },
  plastic:  { name: '플라스틱',   cat: 'mat',   stack: 10, use: null,           desc: '분리수거함에서 나온 플라스틱.' },
};

// 장소별 [아이템, 가중치]. rolls = 몇 번 뽑는가(가게 상태로 조정)
const LOOT = {
  conv:        { size: 'small', rolls: [4, 7], table: [['tuna', 1], ['spam', 1], ['butane', 1], ['canned', 3], ['ramen', 3], ['cupramen', 3], ['snack', 3], ['instantrice', 2], ['sausage', 2], ['chocolate', 2], ['coffee', 2], ['energy', 1], ['water', 4], ['battery', 2], ['lighter', 1], ['umbrella', 1], ['hotpack', 1], ['painkiller', 1], ['digestive', 1]] },
  home:        { size: 'small', rolls: [1, 3], table: [['tuna', 0.5], ['candle', 0.5], ['tape', 0.4], ['can', 0.5], ['rice', 2], ['canned', 1], ['spoiled', 3], ['potato', 1], ['cloth', 2], ['coldmed', 1], ['digestive', 1], ['bottle', 2], ['wood', 2], ['water', 1], ['snack', 1], ['battery', 0.5], ['lighter', 0.4], ['hotpack', 0.4]] },
  pharmacy:    { size: 'small', rolls: [3, 6], table: [['bandage', 4], ['coldmed', 3], ['digestive', 3], ['antiseptic', 3], ['painkiller', 2], ['vitamin', 1], ['firstaid', 1], ['hotpack', 1]] },
  hardware:    { size: 'small', rolls: [3, 5], table: [['saw', 1], ['wire', 2], ['butane', 1], ['rope', 2], ['nails', 3], ['tape', 2], ['fishkit', 1], ['pipe', 1], ['hammer', 1], ['axe', 1], ['shovel', 1], ['scrap', 3], ['battery', 1]] },
  mart:        { size: 'big',   rolls: [8, 12], table: [['tuna', 3], ['spam', 2], ['peach', 2], ['butane', 2], ['burner', 1], ['candle', 1], ['tape', 1], ['rope', 1], ['seed', 1], ['canned', 4], ['ramen', 4], ['cupramen', 3], ['rice', 3], ['instantrice', 3], ['sausage', 2], ['chocolate', 2], ['coffee', 2], ['water', 5], ['battery', 2], ['snack', 2], ['potato', 1], ['hotpack', 1], ['vitamin', 1]] },
  school:      { size: 'big',   rolls: [4, 7], table: [['notebook', 3], ['snack', 2], ['water', 2], ['cloth', 2], ['wood', 2], ['plastic', 1], ['bandage', 1]] },
  firestation: { size: 'big',   rolls: [5, 8], table: [['wire', 1], ['rope', 2], ['tape', 1], ['canned', 3], ['bandage', 2], ['battery', 2], ['water', 2], ['antiseptic', 1], ['firstaid', 1]] },
  industrial:  { size: 'big',   rolls: [4, 7], table: [['wire', 3], ['saw', 0.5], ['nails', 2], ['rope', 1], ['scrap', 4], ['battery', 2], ['plastic', 1], ['pipe', 1]] },
  shop:        { size: 'small', rolls: [1, 3], table: [['snack', 1], ['water', 1], ['plastic', 1], ['cloth', 1], ['canned', 1]] },
  tower:       { size: 'big',   rolls: [3, 6], table: [['water', 2], ['snack', 2], ['plastic', 2], ['battery', 1], ['canned', 1]] },
  factory:     { size: 'big',   rolls: [3, 6], table: [['wire', 2], ['nails', 2], ['scrap', 3], ['plastic', 2], ['wood', 1]] },
  hospital:    { size: 'big',   rolls: [4, 7], table: [['bandage', 4], ['antiseptic', 3], ['painkiller', 2], ['coldmed', 2], ['digestive', 1], ['vitamin', 1], ['firstaid', 1], ['water', 1]] },
  bank:        { size: 'small', rolls: [1, 3], table: [['battery', 2], ['snack', 1], ['water', 1], ['plastic', 1], ['candle', 1], ['umbrella', 1], ['coffee', 1]] },
  police:      { size: 'small', rolls: [2, 4], table: [['rope', 2], ['battery', 2], ['tape', 1], ['bandage', 2], ['water', 1], ['canned', 1], ['radio_broken', 0.6], ['hotpack', 1]] },
  post:        { size: 'small', rolls: [2, 4], table: [['cloth', 2], ['tape', 2], ['rope', 1], ['plastic', 2], ['snack', 1], ['hotpack', 1], ['battery', 1]] },
  bakery:      { size: 'small', rolls: [1, 3], table: [['snack', 2], ['chocolate', 1], ['spoiled', 2], ['coffee', 1], ['water', 1], ['cloth', 1]] },
  center:      { size: 'small', rolls: [3, 5], table: [['water', 3], ['canned', 2], ['cloth', 2], ['hotpack', 2], ['candle', 1], ['bandage', 1], ['instantrice', 1]] },
  gas:         { size: 'small', rolls: [2, 4], table: [['butane', 2], ['snack', 3], ['coffee', 2], ['energy', 2], ['chocolate', 1], ['cupramen', 1], ['water', 2], ['lighter', 2], ['battery', 2], ['plastic', 1], ['hotpack', 1]] },
  car:         { size: 'tiny',  rolls: [1, 2], table: [['tape', 0.5], ['rope', 0.5], ['radio_broken', 0.3], ['scrap', 5], ['water', 1], ['lighter', 1], ['snack', 1], ['battery', 1]] },
  clothesbin:  { size: 'tiny',  rolls: [2, 4], table: [['cloth', 1]] },
  base:        { size: 'tiny',  rolls: [2, 3], table: [['canned', 1], ['water', 1], ['bottle', 1], ['cloth', 1], ['snack', 1]] },
  cafe:        { size: 'small', rolls: [2, 4], table: [['coffee', 4], ['snack', 2], ['chocolate', 2], ['water', 2], ['plastic', 1], ['cloth', 1], ['candle', 1]] },
  restaurant:  { size: 'small', rolls: [2, 4], table: [['rice', 3], ['ramen', 2], ['canned', 1], ['spoiled', 2], ['butane', 0.6], ['lighter', 1], ['water', 1], ['bottle', 1]] },
  church:      { size: 'small', rolls: [3, 5], table: [['candle', 3], ['rope', 0.5], ['cloth', 3], ['wood', 2], ['water', 2], ['snack', 1], ['battery', 1], ['lighter', 1]] },
  greenhouse:  { size: 'small', rolls: [2, 4], table: [['potato', 3], ['seed', 3], ['spoiled', 2], ['plastic', 2], ['bottle', 1]] },
  office:      { size: 'small', rolls: [2, 4], table: [['notebook', 1], ['tape', 1], ['radio_broken', 0.5], ['battery', 2], ['water', 1], ['snack', 1], ['hotpack', 1], ['plastic', 1]] },
  stall:       { size: 'tiny',  rolls: [1, 2], table: [['snack', 2], ['spoiled', 2], ['potato', 1], ['cloth', 1], ['plastic', 1]] },
  camptent:    { size: 'tiny',  rolls: [1, 3], table: [['butane', 1], ['burner', 0.4], ['rope', 1], ['fishkit', 1], ['can', 1], ['backpack', 0.3], ['canned', 2], ['water', 2], ['lighter', 1], ['hotpack', 1], ['cloth', 1], ['wood', 1]] },
  checkpoint:  { size: 'small', rolls: [2, 4], table: [['radio_broken', 1], ['rope', 1], ['bandage', 3], ['antiseptic', 2], ['coldmed', 1], ['firstaid', 1], ['water', 2], ['hotpack', 1]] },
  campoffice:  { size: 'small', rolls: [3, 5], table: [['butane', 1], ['cupramen', 3], ['snack', 3], ['chocolate', 2], ['sausage', 2], ['coffee', 2], ['water', 3], ['lighter', 1], ['hotpack', 1], ['fishkit', 1]] },
  camper:      { size: 'small', rolls: [2, 4], table: [['butane', 1], ['burner', 0.6], ['canned', 2], ['water', 2], ['rope', 1], ['tape', 1], ['battery', 1], ['coffee', 1]] },
  restroom:    { size: 'tiny',  rolls: [1, 2], table: [['cloth', 2], ['bottle', 2], ['plastic', 1]] },
  bus:         { size: 'small', rolls: [2, 4], table: [['snack', 2], ['water', 2], ['umbrella', 1], ['cloth', 2]] },
  kiosk:       { size: 'small', rolls: [3, 5], table: [['snack', 3], ['chocolate', 2], ['coffee', 2], ['energy', 1], ['water', 3], ['cupramen', 2], ['sausage', 1], ['hotpack', 1]] },
  firewood:    { size: 'small', rolls: [3, 4], table: [['wood', 1]] },
  washstand:   { size: 'tiny',  rolls: [1, 2], table: [['bottle', 2], ['cloth', 1], ['digestive', 0.4]] },
  hikerbag:    { size: 'small', rolls: [2, 4], table: [['water', 2], ['snack', 2], ['chocolate', 1], ['rope', 1], ['bandage', 1], ['backpack', 0.6]] },
  deadwood:    { size: 'small', rolls: [2, 3], table: [['wood', 1]] },
  jars:        { size: 'small', rolls: [0, 2], table: [['rice', 1], ['spoiled', 2]] },
  scooter:     { size: 'tiny',  rolls: [1, 2], table: [['tape', 1], ['scrap', 2], ['rope', 0.5]] },
  recyclebin:  { size: 'tiny',  rolls: [2, 3], table: [['can', 3], ['plastic', 2], ['bottle', 2]] },
};

const SEARCH_SEC = { tiny: 0.8, small: 1.6, big: 3.2 }; // 실제 초. (2026-12-11) 루즈하다는 의견으로 절반 가까이 줄였다

// 건물 → 물건 표 이름
function lootKind(b) {
  if (b.facility && b.facility !== 'home' && LOOT[b.facility]) return b.facility;
  if (b.kind === 'tower') return 'tower';
  if (b.kind === 'factory' || b.kind === 'plant') return 'factory';
  if (b.kind === 'shop') return 'shop';
  return 'home';
}

// 처음 뒤질 때 한 번만 만든다 (시드 고정이라 같은 맵이면 같은 물건)
function rollLoot(kind, state, seed) {
  const L = typeof kind === 'string' ? LOOT[kind] : kind, R = makeRng(seed);
  let n = R.int(L.rolls[0], L.rolls[1]);
  if (state === 'looted') n = Math.max(0, Math.round(n * 0.35) - R.int(0, 1));
  if (state === 'intact' || state === 'shuttered') n = Math.round(n * 1.3);
  const total = L.table.reduce((a, t) => a + t[1], 0);
  const out = {};
  for (let i = 0; i < n; i++) {
    let r = R.next() * total, id = L.table[0][0];
    for (const [k, w] of L.table) { if ((r -= w) < 0) { id = k; break; } }
    if (state === 'flooded' && !['canned', 'water', 'scrap', 'battery'].includes(id)) continue; // 젖어서 못 쓰게 됨
    out[id] = (out[id] || 0) + 1;
  }
  return Object.entries(out).map(([id, n]) => ({ id, n }));
}
