// 고정 맵 (2026-12-10 개편): 검수 동선만큼 줄인, 실제 동네 같은 하나의 생활권.
// 산 → 계단마을(달동네) → 골목길 → 빌라 골목 · 시장 → 큰길 → 강변 캠핑장 · 강변공원 → 강.
// 바깥은 그럴듯하게 막는다: 재개발 공사장 가림막(북동), 무너진 고가도로(동), 터널 붕괴(서), 막힌 다리(남).
// 보이는 문은 모두 들어갈 수 있다. 집은 구조(방 틀)가 여러 가지다.
//
//  y    8 ┌ 별빛동 뒷산: 연구소 철문 · 약수터 · 텃밭        ┬ (가림막 너머) 재개발 아파트 단지 ┐
//      38 ├ 계단마을: 4단 축대 위 집들, 가운데 큰 계단·샛계단 ┤                                  │
//      76 ├═════════════════ 골목길 ═══════════════════════════════════════════════════════════┤
//      82 ├ 담쟁이동 빌라 골목 (3줄)        ┼ 장터동: 가게 · 지붕 덮인 시장 골목 · 119안전센터  ┤ 무너진
//     122 ├═════════════════ 큰길 (서쪽 끝 터널 붕괴) ═══════════════════════════════════════════┤ 고가
//     132 ├ 물안개동: 강변 캠핑장 · 관리동 · 낚시 데크           ┼ 강변공원 · 화장실 · 매점        ┤
//     160 ├ 강변도로 · 방역 검문소 · 막힌 다리                                                    ┤
//     169 └══ 강 ════════════════════════════════════════════════════════════════════════════════┘
const FIXED = { W: 360, H: 240, M: 12, townW: 210, townH: 190, riverC: 176, riverHalf: 7 };
// 연구소 내부(시작 방): 도시 동쪽 숲 너머 따로 막힌 방. 출구로 나가면 뒷산 철문 앞으로 옮겨진다
const LAB = { x0: 326, y0: 14, x1: 354, y1: 34, start: { x: 333, y: 22 }, exitTo: { x: 31, y: 17.6 }, outDoor: { x: 29, y: 13, w: 4, h: 2 } };
// 계단: 걷는 속도가 느려지고 카메라가 물러나 아래 동네가 내려다보인다
const STAIRS = [{ x0: 29.5, x1: 33.5, y0: 34, y1: 76, main: true }, { x0: 64.5, x1: 67.5, y0: 47.4, y1: 76 }];
const BIG_ROAD = { y0: 122, y1: 130 };
// 그림 대신 코드로 그리는 소품 (이름표 상자 대신)
const CODE_PROPS = new Set(['steps', 'retain', 'rail', 'fence', 'crosswalk', 'barrier', 'stall', 'jars', 'pyeongsang', 'briquette', 'mirror', 'lpg', 'awning', 'unitdoor']);

function buildFixedMap(seed) {
  const { W, H, M } = FIXED, TW = FIXED.townW, TH = FIXED.townH, R = makeRng(20261210); // 배치는 늘 같다 (물건 내용만 판마다 seed로 바뀐다)
  const ground = new Uint8Array(W * H);
  const idx = (x, y) => y * W + x;
  const setG = (x, y, g) => { if (x >= 0 && y >= 0 && x < W && y < H) ground[idx(x, y)] = g; };
  const getG = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? ground[idx(x, y)] : G.FOREST);
  const rect = (x0, y0, w, h, g, onlyIf) => {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.ceil(y0 + h)); y++)
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x0 + w)); x++)
        if (!onlyIf || onlyIf(ground[idx(x, y)])) ground[idx(x, y)] = g;
  };
  const notWater = g => g !== G.WATER && g !== G.BRIDGE;
  const notForest = g => g !== G.FOREST;

  // 1. 바탕: 숲 속에 동네 하나
  rect(0, 0, W, H, G.FOREST);
  rect(0, 0, TW, TH, G.LOT);
  const edge = (i, k) => Math.round(Math.sin(i * 0.09 + k) * 2 + Math.sin(i * 0.031 + k * 3) * 2);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    const m = M + edge(x + y, 5);
    if (x < m || y < m - 4 || x >= TW - m) setG(x, y, G.FOREST);
  }

  // 2. 강 (남쪽 끝. 건너편은 숲)
  const RC = FIXED.riverC, RH = FIXED.riverHalf;
  const riverY = x => RC + 2.5 * Math.sin(x * 0.021 + 1.2);
  for (let x = 0; x < TW; x++) {
    const c = riverY(x);
    for (let y = Math.floor(c - RH - 16); y <= Math.ceil(c + RH + 3); y++) {
      const ad = Math.abs(y - c), north = y < c;
      if (getG(x, y) === G.FOREST && ad > RH) continue;
      if (ad <= RH) setG(x, y, G.WATER);
      else if (ad <= RH + 3) setG(x, y, G.BANK);
      else if (north && ad <= RH + 9) setG(x, y, G.ASPHALT); // 강변도로
    }
    for (let y = Math.ceil(c + RH + 3); y < TH; y++) if (getG(x, y) !== G.WATER) setG(x, y, G.FOREST); // 강 건너 숲
  }

  // 3. 동(영역)
  const regions = [
    { dong: 'byeolbit', x0: 12, y0: 8, x1: 108, y1: 38, side: 'north' },
    { dong: 'gyedan', x0: 12, y0: 38, x1: 108, y1: 76, side: 'north' },
    { dong: 'damjaengi', x0: 12, y0: 82, x1: 100, y1: 120, side: 'north' },
    { dong: 'jangteo', x0: 106, y0: 82, x1: 196, y1: 120, side: 'north' },
    { dong: 'mulangae', x0: 12, y0: 132, x1: 196, y1: 168, side: 'north' },
  ];
  regions.forEach((r, i) => { r.id = i + 1; r.name = DONGS[r.dong].name; });
  const OUTSIDE = { dong: 'solbat', id: 0 }; // 가림막 너머 (갈 수 없는 곳)
  const regionAt = (x, y) => regions.find(r => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1) || OUTSIDE;

  // 동마다 바닥
  rect(12, 8, 98, 30, G.GRASS, notForest);           rect(12, 38, 98, 38, G.LOT, notForest);            // 계단마을 마당
  rect(110, 8, 90, 68, G.LOT, notForest);            // 재개발 구역 (흙바닥)
  rect(12, 82, 88, 38, G.LOT);                       // 빌라 골목 마당
  rect(100, 82, 96, 38, G.ALLEY, notForest);         // 시장 바닥
  rect(12, 132, 186, 28, G.PARK, notForest);         // 강변공원
  rect(14, 134, 92, 24, G.GRASS);                    // 캠핑장 잔디

  // 4. 길
  rect(0, BIG_ROAD.y0, TW, 8, G.ASPHALT, notWater);   // 큰길 (서쪽 끝 터널)
  rect(12, 120, TW - 24, 2, G.SIDEWALK, g => g !== G.ASPHALT && notForest(g)); rect(12, 130, TW - 24, 2, G.SIDEWALK, g => g !== G.ASPHALT && notForest(g));
  rect(12, 76, 184, 6, G.ASPHALT, notForest);         // 골목길
  rect(100, 82, 6, 40, G.ASPHALT);                    // 빌라 골목과 시장 사이 세로길
  rect(98, 36, 6, 40, G.ASPHALT, notForest);          // 마을버스 길 (계단마을 꼭대기까지)
  rect(84, 34, 20, 6, G.ASPHALT, notForest);          // 마을버스 회차 공간

  // 5. 장소별 바닥
  // 뒷산: 연구소 철문 → 등산로 → 큰 계단
  rect(29, 9, 5, 26, G.LOT); rect(27, 15, 9, 4, G.LOT);
  rect(36, 24, 8, 4, G.WATER);                        // 약수터 웅덩이
  rect(56, 22, 14, 5, G.FIELD);                       // 텃밭
  // 계단마을: 4단. 단마다 집 앞 골목(ALLEY), 그 아래 축대
  const ROWS = [45, 55, 65, 75];
  for (const F of ROWS.slice(0, 3)) rect(14, F, 84, 2.4, G.ALLEY, notForest); // 맨 아랫단은 골목길에 바로 면한다
  for (const s of STAIRS) rect(s.x0, s.y0, s.x1 - s.x0, s.y1 - s.y0, G.SIDEWALK);
  // 빌라 골목: 3줄 + 세로 골목
  for (const F of [92, 105]) rect(12, F, 88, 3, G.ALLEY);
  rect(52.5, 82, 4, 38, G.ALLEY);
  // 시장: 지붕 덮인 시장 골목(세로) + 가로 골목
  rect(141, 82, 8, 40, G.PLAZA); rect(106, 90, 90, 3, G.ALLEY); rect(106, 104, 90, 3, G.ALLEY);
  // 무너진 고가도로: 동쪽 끝을 잔해가 막는다
  rect(190, 76, TW - 190, 92, G.RUBBLE, g => g !== G.WATER);

  // 연구소 안 (바닥만, 벽은 소품)
  rect(LAB.x0, LAB.y0, LAB.x1 - LAB.x0, LAB.y1 - LAB.y0, G.SIDEWALK);

  // 6. 건물
  const buildings = [], props = [];
  const variants = {};
  function bldg(kind, cx, front, opt = {}) {
    let w = opt.w || 6, d = opt.d || 5, sprite = null;
    const vs = opt.sprite ? [opt.sprite] : (opt.noSprite ? [] : spriteVariants(kind));
    if (vs.length) { variants[kind] = (variants[kind] || 0) + 1; sprite = vs[variants[kind] % vs.length]; const s = spriteSize(sprite); w = s.w; d = s.d; }
    const r = regionAt(cx, front - 1);
    const b = { x: Math.round(cx - w / 2), y: front - d, w, d, kind, floors: opt.floors || 2, dong: r.dong, region: r.id, enterable: opt.enter !== false, state: null, facility: opt.facility || null, sprite, label: opt.label || null };
    if (opt.brand) b.brand = opt.brand;
    if (opt.room) b.roomType = opt.room;
    if (opt.left != null) b.x = Math.round(opt.left);
    buildings.push(b); return b;
  }
  // 한 줄: 종류를 섞어 x0~x1을 채운다 (집마다 방 틀도 돌려 쓴다)
  let mixI = 0;
  function rowMix(kinds, rooms, x0, x1, front, gap) {
    let x = x0;
    for (;;) {
      const kind = kinds[mixI % kinds.length], room = rooms[(mixI * 7 + 3) % rooms.length]; mixI++;
      const b = bldg(kind, 0, front, { left: x, room });
      if (b.x + b.w > x1) { buildings.pop(); variants[kind]--; break; }
      const rg = regionAt(b.x + b.w / 2, front - 1); b.dong = rg.dong; b.region = rg.id;
      x = b.x + b.w + gap + (mixI % 3 === 0 ? 1 : 0);
    }
  }

  // 계단마을: 판잣집·단독주택, 방은 단칸집·옥탑방·가정집
  const VK = ['shack', 'house', 'shack', 'shack', 'house'], VR = ['oldhouse', 'rooftop', 'oldhouse', 'home'];
  rowMix(VK, VR, 14.5, 29, 45, 1); rowMix(VK, VR, 34.5, 64, 45, 1); rowMix(VK, VR, 68, 84, 45, 1);
  bldg('church', 91, 45, { w: 10, d: 5, floors: 2, facility: 'church', label: '언덕 위 작은 교회', noSprite: true });
  rowMix(VK, VR, 14.5, 29, 55, 1); rowMix(VK, VR, 34.5, 64, 55, 1); rowMix(VK, VR, 68, 97, 55, 1);
  rowMix(VK, VR, 14.5, 29, 65, 1); rowMix(VK, VR, 34.5, 64, 65, 1); rowMix(VK, VR, 68, 97, 65, 1);
  rowMix(VK, VR, 14.5, 29, 75, 1); rowMix(VK, VR, 34.5, 56, 75, 1);
  bldg('shop', 60, 75, { sprite: 'bld_shop_b', facility: 'conv', label: '동네 슈퍼' }); // 계단 아래 슈퍼 (골목길에 면함)
  rowMix(VK, VR, 68, 97, 75, 1);
  bldg('bus', 101, 62, { w: 3, d: 8, floors: 1, facility: 'bus', label: '멈춘 마을버스', noSprite: true });

  // 빌라 골목: 빌라·다세대, 방은 원룸·반지하·가정집
  const WK = ['villa', 'house', 'villa', 'villa', 'shack'], WR = ['oneroom', 'banjiha', 'home', 'oneroom', 'rooftop'];
  for (const F of [92, 105, 118]) { rowMix(WK, WR, 14, 52, F, 1.5); rowMix(WK, WR, 57, 99, F, 1.5); }

  // 장터동: 북쪽 줄(가로 골목 위), 가운데 줄, 큰길가 줄. 가운데 세로는 지붕 덮인 시장 골목
  const fire = bldg('firestation', 118, 90, { w: 10, d: 5, floors: 2, facility: 'firestation', label: '119 안전센터', noSprite: true });
  const SK = ['shop'], SR = ['shop'];
  rowMix(SK, SR, 124, 140, 90, 0.5); rowMix(SK, SR, 150, 188, 90, 0.5);
  rowMix(SK, SR, 107, 140, 104, 0.5); rowMix(SK, SR, 150, 188, 104, 0.5);
  bldg('shop', 111, 118, { sprite: 'bld_conv', facility: 'conv', brand: 'A' });
  bldg('shop', 119, 118, { sprite: 'bld_pharmacy', facility: 'pharmacy' });
  rowMix(SK, SR, 122.5, 140, 118, 0.5);
  bldg('shop', 153, 118, { sprite: 'bld_hardware', facility: 'hardware' });
  rowMix(SK, SR, 156, 188, 118, 0.5);

  // 큰길: 멈춘 시내버스
  bldg('bus', 76, 128.5, { w: 12, d: 3, floors: 1, facility: 'bus', label: '멈춘 시내버스', noSprite: true });

  // 물안개동: 캠핑장 관리동·캠핑카, 강변공원 화장실·매점
  bldg('campoffice', 101, 146, { w: 8, d: 5, floors: 1, facility: 'campoffice', label: '캠핑장 관리동', noSprite: true });
  bldg('camper', 30, 156, { w: 6, d: 3, floors: 1, facility: 'camper', label: '캠핑카', noSprite: true });
  bldg('restroom', 126, 148, { w: 6, d: 4, floors: 1, facility: 'restroom', label: '공중화장실', noSprite: true });
  bldg('kiosk', 172, 146, { w: 5, d: 4, floors: 1, facility: 'kiosk', label: '공원 매점', noSprite: true });
  // 내 텐트 (튜토리얼에서는 버려진 텐트로 시작한다)
  const base = bldg('tent', 70, 150, { w: 4, d: 3, floors: 1, facility: 'base', label: '내 텐트', noSprite: true });

  // 가림막 너머: 공사가 멈춘 재개발 아파트 (배경. 들어갈 수 없다)
  for (const [cx, front] of [[134, 34], [170, 30], [150, 62], [186, 60]]) bldg('apt', cx, front, { w: 22, d: 9, floors: 4, noSprite: true, enter: false });

  // 집 속은 겉모습을 따른다: 2층 단독 = 1층+2층, 빌라 = 계단실+호수별 집, 단층집·판잣집 = 한두 칸
  for (const b of buildings) {
    if (b.kind === 'villa') b.roomType = 'villa';
    else if (b.kind === 'house') b.roomType = b.sprite === 'bld_house_a' ? 'house2' : 'home';
    else if (b.kind === 'shack') b.roomType = 'oldhouse';
  }
  // 상태 (배치처럼 고정): 들어갈 수 있는 곳은 다 들어갈 수 있다. 잠긴 곳은 셔터가 보인다
  for (const b of buildings) {
    if (!b.enterable) continue;
    const roll = R.next();
    b.state = roll < 0.3 ? 'intact' : roll < 0.75 ? 'looted' : roll < 0.85 && b.y > 128 ? 'flooded' : roll < 0.9 ? 'looted' : 'shuttered';
    if (b.kind !== 'shop' && b.state === 'shuttered') b.state = 'intact'; // 셔터는 가게에만
  }
  base.isBase = true; base.state = 'intact';
  for (const b of buildings.filter(b => ['campoffice', 'camper', 'bus', 'restroom', 'kiosk', 'church'].includes(b.facility) || b.label === '동네 슈퍼')) b.state = b.facility === 'bus' || b.facility === 'restroom' ? 'looted' : 'intact';
  fire.state = 'shuttered'; // 셔터를 열어야 소방도끼
  for (const b of buildings.filter(b => ['hardware', 'pharmacy'].includes(b.facility))) b.state = 'shuttered';

  // 7. 소품
  const add = p => { props.push(p); return p; };
  const box = (kind, x, y, w, h, label, opt = {}) => add({ kind, x, y, w, h, hgt: opt.hgt || 1.2, solid: opt.solid !== false, label, searchable: !!opt.search, color: opt.color });
  const sign = (x, y, text) => add({ kind: 'sign', x, y, w: 0.4, h: 0.3, hgt: 2.4, solid: true, act: 'read', actLabel: '읽기', text, iy: y + 0.8 });
  // 연구소: 벽, 캡슐, 비상등, 손전등, 비상구 / 바깥 철문
  const wall = (x, y, w, h, hgt) => add({ kind: 'labwall', x, y, w, h, hgt: hgt || 3, solid: true });
  wall(LAB.x0 - 1, LAB.y0 - 1, LAB.x1 - LAB.x0 + 2, 1.2, 3.2);
  wall(LAB.x0 - 1, LAB.y0, 1, LAB.y1 - LAB.y0 + 1); wall(LAB.x1, LAB.y0, 1, LAB.y1 - LAB.y0 + 1);
  wall(LAB.x0 - 1, LAB.y1, 13, 1, 2); wall(LAB.x0 + 15, LAB.y1, LAB.x1 - LAB.x0 - 14, 1, 2);
  box('capsule_open', 330, 17, 2.4, 3.4, '깨진 캡슐', { color: '#5f7078', hgt: 1.2 });
  box('capsule', 336, 17, 2.4, 3.4, '빈 캡슐', { color: '#4a5258', hgt: 1.2 });
  box('capsule', 342, 17, 2.4, 3.4, '빈 캡슐', { color: '#4a5258', hgt: 1.2 });
  box('desk', 347, 26, 4, 1.6, '책상', { color: '#5a5048', hgt: 1 });
  add({ kind: 'elevator', x: 349, y: 14.2, w: 4.5, h: 1.2, hgt: 3, solid: true, label: '멈춘 엘리베이터', color: '#6a6a66', act: 'elevator', actLabel: '전력이 없다' });
  add({ kind: 'flashlight', x: 337.6, y: 28.6, w: 0.8, h: 0.5, hgt: 0.3, solid: false, label: '손전등', color: '#d8c070', act: 'flashlight', actLabel: '손전등 줍기', iy: 28.9 });
  add({ kind: 'labexit', x: LAB.x0 + 12, y: LAB.y1 - 0.2, w: 3, h: 1.2, hgt: 2.4, solid: true, label: '비상구', color: '#3f6a4a', act: 'labexit', actLabel: '밖으로 나가기', iy: LAB.y1 - 0.9 });
  add({ kind: 'labdoor', x: LAB.outDoor.x, y: LAB.outDoor.y, w: LAB.outDoor.w, h: LAB.outDoor.h, hgt: 3, solid: true, label: '연구소 철문', color: '#5a5e62', act: 'labdoor', actLabel: '문을 연다' });

  // 뒷산
  const car = (x, y, dir, search = true) => add({ kind: 'car', x, y, w: dir === 'h' ? 4.2 : 1.9, h: dir === 'h' ? 1.9 : 4.2, hgt: 1.4, solid: true, color: R.pick(['#6f6a5e', '#4f5a5c', '#7a5a4a', '#8a8576', '#3e4440']), dir, searchable: search });

  // 뒷산
  box('spring', 39, 28, 2, 1, '약수터', { hgt: 1, color: '#6a8fa0' });
  box('shrine', 16, 22, 5, 4, '산신각', { hgt: 2.5, color: '#7a6a5a' });
  box('pavilion', 44, 30, 4.5, 4, '쉼터 정자', { solid: false, hgt: 2.6, color: '#7a5a3a' });
  box('exercise', 50, 33, 2.2, 0.8, '운동기구', { hgt: 1.4, color: '#5a7a8a' });
  add({ kind: 'bench', x: 36, y: 32, w: 1.6, h: 0.6, hgt: 0.6, solid: true });
  box('hikerbag', 24, 30, 0.9, 0.6, '버려진 등산 배낭', { search: true, hgt: 0.6, color: '#6a7a5a' });
  box('deadwood', 46, 18, 4.2, 0.8, '쓰러진 나무', { search: true, hgt: 0.6, color: '#5a4a36' });
  box('deadwood', 18, 33, 3.6, 0.8, '쓰러진 나무', { search: true, hgt: 0.6, color: '#5a4a36' });
  box('deadwood', 76, 20, 4, 0.8, '쓰러진 나무', { search: true, hgt: 0.6, color: '#5a4a36' });
  box('scarecrow', 62, 23, 1, 1, '허수아비', { hgt: 2, color: '#a08a5a' });
  box('beehive', 74, 27, 1, 0.8, '빈 벌통', { hgt: 0.9, color: '#a08a50' }); box('beehive', 76, 27, 1, 0.8, '빈 벌통', { hgt: 0.9, color: '#a08a50' });
  for (const [x, y, w] of [[52, 26, 1.4], [22, 26, 2], [84, 24, 1.6], [58, 14, 1.2]]) add({ kind: 'rock', x, y, w, h: w * 0.6, hgt: 0.8, solid: true });
  sign(34.6, 33, '이정표: ↓ 계단마을 · 골목길 → 큰길 건너 강변 캠핑장  /  ← 산신각  /  → 약수터 · 텃밭');

  // 계단마을: 계단 · 난간 · 축대
  for (const s of STAIRS) {
    add({ kind: 'steps', x: s.x0, y: s.y0, w: s.x1 - s.x0, h: s.y1 - s.y0, hgt: 0.05, solid: false, landings: ROWS.map(F => [F, F + 2.4]) });
    // 난간: 집 앞 골목과 만나는 곳은 비운다
    let y = s.y0;
    for (const F of ROWS.concat([s.y1])) {
      const y1 = Math.min(F, s.y1);
      for (let yy = y; yy < y1 - 0.5; yy += 2.4) { const hh = Math.min(2.4, y1 - yy); add({ kind: 'rail', x: s.x0 - 0.2, y: yy, w: 0.2, h: hh, hgt: 1, solid: true }); add({ kind: 'rail', x: s.x1, y: yy, w: 0.2, h: hh, hgt: 1, solid: true }); }
      y = F + 2.4;
    }
  }
  for (const F of ROWS.slice(0, 3)) { // 축대: 계단·샛계단·마을버스 길 자리만 비운다
    const y = F + 2.4;
    for (const [a, b] of [[12, 29.5], [33.5, 64.5], [67.5, 98]]) add({ kind: 'retain', x: a, y, w: b - a, h: 0.8, hgt: 0.6, solid: true });
  }
  // 집 앞 골목살이: 화분, 장독, 빨래, 연탄, 평상, LPG통, 볼록거울
  // 문 앞은 비워 둔다 (집마다 문 가운데 ±1.6m)
  const doorFree = (x, w, F) => !buildings.some(b => Math.abs(b.y + b.d - F) < 0.6 && Math.abs(b.x + b.w / 2 - (x + w / 2)) < 1.6 + w / 2) && !STAIRS.some(s => x + w > s.x0 - 0.8 && x < s.x1 + 0.8);
  let li = 0;
  for (const F of ROWS.slice(0, 3)) for (let x = 15; x < 96; x += 3.1) {
    if (hash2(x * 3 | 0, F, 31) > 0.5) continue;
    const k = li % 6, w = [2.4, 1.4, 1, 2.6, 0.8, 0.6][k];
    if (!doorFree(x, w, F)) continue;
    li++;
    if (k === 0) box('jars', x, F + 0.15, 2.4, 1.1, '장독대', { search: true, hgt: 0.8 });
    else if (k === 1) add({ kind: 'trace_laundry', x, y: F + 0.2, w: 1.4, h: 0.8, hgt: 0.9, solid: false, trace: true });
    else if (k === 2) add({ kind: 'briquette', x, y: F + 0.15, w: 1, h: 0.8, hgt: 0.8, solid: true, label: '연탄 더미' });
    else if (k === 3) add({ kind: 'pyeongsang', x, y: F + 0.1, w: 2.6, h: 1.6, hgt: 0.5, solid: false, label: '평상' });
    else if (k === 4) add({ kind: 'lpg', x, y: F + 0.15, w: 0.8, h: 0.6, hgt: 1.1, solid: true, label: 'LPG 가스통' });
    else add({ kind: 'pot', x, y: F + 0.15, w: 0.6, h: 0.5, hgt: 0.6, solid: false });
    x += w;
  }
  add({ kind: 'mirror', x: 34.2, y: 75.2, w: 0.3, h: 0.3, hgt: 2.6, solid: true, label: '볼록거울' });
  add({ kind: 'mirror', x: 63.6, y: 65.2, w: 0.3, h: 0.3, hgt: 2.6, solid: true, label: '볼록거울' });
  sign(28.6, 37, '계단마을 안내: 큰 계단 182칸 · 샛계단은 슈퍼 옆 · 마을버스는 꼭대기 회차장에서');
  car(86, 35.5, 'h');
  // 재개발 구역: 가림막 (북동쪽을 'ㄴ'자로 막는다) + 경고판
  for (let y = 6; y < 75.2; y += 4) add({ kind: 'fence', x: 108.2, y, w: 0.6, h: Math.min(4, 75.2 - y), hgt: 2.6, solid: true, label: '공사장 가림막' });
  add({ kind: 'fence', x: 108.2, y: 75.2, w: 84, h: 0.6, hgt: 2.6, solid: true, label: '공사장 가림막' });
  sign(112, 76.2, '재개발 정비구역 — 공사 중지. 관계자 외 출입 금지 (가림막 너머는 갈 수 없다)');
  sign(106, 52, '재개발 정비구역 — 관계자 외 출입 금지');

  // 골목길: 마을버스 종점 표지, 전봇대
  sign(96.5, 76.2, '마을버스 02번 종점 ↑ 계단마을 꼭대기');
  for (const x of [20, 46, 72, 120, 150, 180]) add({ kind: 'pole', x, y: 81.6, w: 0.3, h: 0.3, hgt: 7, solid: true });

  // 빌라 골목
  box('playground', 60, 96, 10, 4.5, '작은 놀이터', { solid: false, hgt: 1.8, color: '#a08a5a' });
  add({ kind: 'pyeongsang', x: 24, y: 96.5, w: 2.6, h: 1.6, hgt: 0.5, solid: false, label: '평상' });
  box('jars', 44, 96.5, 2.4, 1.1, '장독대', { search: true, hgt: 0.8 });
  rect(84, 109, 12, 4, G.FIELD); box('scarecrow', 89, 109.5, 0.8, 0.8, '허수아비', { hgt: 1.8, color: '#a08a5a' });
  for (const [x, y] of [[16, 84], [30, 84.5], [70, 84], [36, 110], [62, 110.5]]) car(x, y, 'h');
  box('scooter', 48, 98, 1.6, 0.6, '스쿠터', { search: true, hgt: 0.9, color: '#8a4a3a' });
  box('scooter', 74, 112, 1.6, 0.6, '스쿠터', { search: true, hgt: 0.9, color: '#4a6a8a' });
  for (const [x, y] of [[57, 99], [20, 110], [96, 99]]) box('clothesbin', x - 0.5, y, 1, 0.8, null, { search: true });
  for (const [x, y] of [[40, 108.5], [88, 95.8], [26, 95.8]]) box('recyclebin', x, y, 1.2, 0.8, null, { search: true });
  for (let x = 15; x < 98; x += 3.5) if (hash2(x | 0, 7, 11) < 0.5) add({ kind: 'pot', x, y: 95.4, w: 0.6, h: 0.5, hgt: 0.6, solid: false });
  add({ kind: 'mirror', x: 56.8, y: 92.2, w: 0.3, h: 0.3, hgt: 2.6, solid: true, label: '볼록거울' });

  // 장터동: 지붕 덮인 시장 골목 노점, 가게 차양
  for (let y = 84; y < 118; y += 4.2) {
    if (Math.abs(y - 91.5) < 2 || Math.abs(y - 105.5) < 2) continue;
    add({ kind: 'stall', x: 141.4, y, w: 2.4, h: 1.6, hgt: 1.6, solid: true, label: '노점', searchable: hash2(y | 0, 1, 5) < 0.5, tone: 0 });
    add({ kind: 'stall', x: 146.2, y: y + 2, w: 2.4, h: 1.6, hgt: 1.6, solid: true, label: '노점', searchable: hash2(y | 0, 2, 5) < 0.5, tone: 1 });
  }
  sign(144.6, 82.6, '하나전통시장 ↓  (지붕 덮인 골목 · 노점 46곳)');
  for (const [x, y] of [[132, 92.8], [170, 106.8], [182, 92.8]]) box('recyclebin', x, y, 1.2, 0.8, null, { search: true });
  add({ kind: 'busstop', x: 138, y: 131.3, w: 3, h: 1, hgt: 2.4, solid: true });
  car(160, 108.5, 'h'); car(127, 108, 'h');

  // 큰길: 건널목, 멈춘 차, 동쪽 고가 붕괴, 서쪽 터널
  for (const x of [52.5, 143]) add({ kind: 'crosswalk', x, y: BIG_ROAD.y0, w: 4, h: 8, hgt: 0.02, solid: false });
  for (const [x, y, dir] of [[24, 123.5, 'h'], [100, 125, 'h'], [118, 126, 'h'], [166, 123.4, 'h'], [176, 126.5, 'h'], [40, 77.5, 'h'], [128, 78, 'h'], [102.5, 92, 'v']]) car(x, y, dir);
  for (let y = 78; y < 166; y += 5) add({ kind: 'rubble', x: 189.5 + (y % 3) * 0.7, y, w: 5, h: 4.5, hgt: 2.5, solid: true });
  for (const y of [123.5, 127]) add({ kind: 'wreck', x: 181, y, w: 4, h: 2.4, hgt: 1.3, solid: true, color: '#2d2a27' });
  add({ kind: 'barrier', x: 176, y: 121.5, w: 0.6, h: 9, hgt: 1, solid: true, label: '바리케이드' });
  sign(174, 120.4, '통행 금지 — 고가도로 붕괴 위험');
  const tunnels = [{ x: 6, y: 126, side: 'W' }];
  for (const t of tunnels) add({ kind: 'rubble', x: t.x - 2, y: t.y - 5, w: 4, h: 10, hgt: 2.5, solid: true });

  // 물안개동: 캠핑장
  sign(66.5, 146.5, '강변 캠핑장 안내도: → 관리동 (매점 · 낚시 대여) / ↓ 강변도로 · 막힌 다리 / ↑ 큰길 건너 빌라 골목');
  box('camptent', 38, 138, 3.5, 2.5, '버려진 텐트', { search: true, color: '#5a7a6a', hgt: 1.8 });
  box('camptent', 48, 150, 3.5, 2.5, '버려진 텐트', { search: true, color: '#7a6a4a', hgt: 1.8 });
  // (88,139)의 버려진 텐트는 튜토리얼에서 챙기는 텐트 — 85_intro.js TUT_TENT
  box('firewood', 58, 142, 2, 1, '장작 더미', { search: true, hgt: 0.9, color: '#7a5a3a' });
  box('washstand', 80, 136, 3, 1, '개수대', { search: true, hgt: 1, color: '#8a9090' });
  box('firepit', 74, 144.5, 1.2, 1, '화로대', { solid: false, hgt: 0.4, color: '#3a3430' });
  box('table', 42, 145, 2.4, 1.2, '피크닉 테이블', { hgt: 0.8, color: '#7a6a5a' });
  box('table', 90, 150, 2.4, 1.2, '피크닉 테이블', { hgt: 0.8, color: '#7a6a5a' });
  rect(99.5, 147, 3, 25, G.BRIDGE); // 관리동 아래 낚시 데크 (강까지 걸어 나간다)
  sign(103, 149, '낚시 데크: 낚싯대는 관리동 대여함에. 찌가 잠기면 당겨라.');
  // 강변도로: 방역 검문소, 막힌 다리
  box('checkpoint', 50, 155.5, 6, 2.5, '방역 검문소', { search: true, color: '#8a9a9a', hgt: 2.2 });
  const bridges = [];
  for (const [bx, blocked] of [[60, true]]) {
    const c = riverY(bx);
    for (let y = Math.floor(c - RH - 3); y <= Math.ceil(c + RH + 3); y++) for (let x = bx - 4; x < bx + 4; x++) setG(x, y, G.BRIDGE);
    bridges.push({ x: bx, y0: c - RH - 3, y1: c + RH + 3, blocked });
  }
  for (const br of bridges) { const yc = (br.y0 + br.y1) / 2; for (let dx = -3; dx < 3; dx += 2.2) add({ kind: 'wreck', x: br.x + dx, y: yc - 1, w: 2.3, h: 3, hgt: 1.3, solid: true, color: '#2d2a27' }); }
  add({ kind: 'barrier', x: 56.2, y: 165.5, w: 7.6, h: 0.6, hgt: 1, solid: true, label: '바리케이드' });
  box('banner', 116, 136, 6, 0.4, '대피 안내 현수막', { hgt: 2.4, color: '#c0b8a0' });
  // 강변공원
  box('pavilion', 146, 140, 4.5, 4, '정자', { solid: false, hgt: 2.6, color: '#7a5a3a' });
  box('exercise', 156, 146, 2.2, 0.8, '운동기구', { hgt: 1.4, color: '#5a7a8a' }); box('exercise', 160, 146, 2.2, 0.8, '운동기구', { hgt: 1.4, color: '#5a7a8a' });
  for (let i = 0; i < 5; i++) add({ kind: 'bike', x: 180 + i * 1.2, y: 140 + (i % 2) * 0.2, w: 1.6, h: 0.5, hgt: 0.9, solid: false });
  box('bikerack', 179.5, 141, 6.5, 0.4, '자전거 대여소', { hgt: 0.8, color: '#6a6a66' });
  box('dock', 150, 164, 4, 3, '나루터', { solid: false, hgt: 0.4, color: '#6a5a44' });
  rect(150, 164, 4, 5, G.BRIDGE);
  car(130, 162, 'h'); car(170, 161.5, 'h');

  // 사람의 흔적: 집 앞
  const TRACE = ['trace_table', 'trace_laundry', 'trace_toy', 'trace_photo'];
  [[50, 48.2], [22, 96.2], [78, 109], [36, 121], [168, 121], [92, 58.2], [126, 93.4], [112, 140]].forEach(([x, y], i) => {
    const kind = TRACE[i % 4]; add({ kind, x, y, w: kind === 'trace_table' ? 1.8 : 1.4, h: 0.8, hgt: 0.9, solid: kind === 'trace_table', trace: true });
  });

  // 텐트를 칠 수 있는 자리 (고정). 0번 강변 캠핑장은 튜토리얼에서 처음 텐트를 치는 곳. x = 가운데, y = 텐트 앞면
  const campSpots = [[70, 150, '강변 캠핑장'], [56, 31, '약수터 언덕'], [80, 39.5, '마을 꼭대기 공터'], [44, 113.5, '빌라 골목 마당'], [164, 156, '강변공원']]
    .map(([x, y, name], i) => ({ x, y, name, i }));
  for (const s of campSpots) add({ kind: 'campspot', x: s.x - 2.5, y: s.y - 3.5, w: 5, h: 4, hgt: 0.05, solid: false, spot: s.i, act: 'pitch', actLabel: '텐트 자리', iy: s.y + 0.6 });
  // 흩뿌림: 나무·전봇대·잡초 (건물·소품과 겹치지 않게)
  const occupied = (x, y, w, h) => buildings.some(b => x < b.x + b.w + 0.5 && b.x - 0.5 < x + w && y < b.y + b.d + 1.5 && b.y - 0.5 < y + h) || props.some(p => (p.solid || p.kind === 'steps' || p.kind === 'crosswalk' || p.kind === 'campspot') && x < p.x + p.w + 0.5 && p.x - 0.5 < x + w && y < p.y + p.h + 0.5 && p.y - 0.5 < y + h);
  for (let y = 6; y < TH; y += 2) for (let x = M; x < TW; x += 2) {
    const g = getG(x, y), r = hash2(x, y, 4242);
    if (g === G.SIDEWALK && !STAIRS.some(s => x >= s.x0 - 1 && x < s.x1 + 1)) { if (r < 0.08 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true }); else if (r < 0.12 && !occupied(x, y, 1, 1)) add({ kind: 'pole', x: x + 0.35, y: y + 0.35, w: 0.3, h: 0.3, hgt: 7, solid: true }); }
    else if (g === G.GRASS || g === G.PARK) {
      const hill = y < 38 && x < 108, grove = hash2(x >> 3, y >> 3, 77); // 뒷산: 숲과 빈터가 뭉쳐 있다
      const dense = hill ? (grove > 0.62 ? 0.3 : grove < 0.3 ? 0.015 : 0.07) : 0.035;
      if (r < dense && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true });
      else if (r < dense + 0.1) add({ kind: 'weeds', x, y, w: 1.4, h: 0.8, hgt: 0.7, solid: false });
      else if (g === G.PARK && r > 0.985 && !occupied(x, y, 2, 1)) add({ kind: 'bench', x, y, w: 1.6, h: 0.6, hgt: 0.6, solid: true });
    } else if (g === G.LOT && y >= 38 && y < 76 && x < 98) { if (r < 0.02 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true }); else if (r < 0.1) add({ kind: 'weeds', x, y, w: 1.4, h: 0.8, hgt: 0.7, solid: false }); } // 계단마을 마당
    else if (g === G.LOT && y >= 82 && y < 120 && r < 0.03 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true }); // 빌라 마당 나무
    else if (g === G.LOT && x > 110 && y < 76 && r < 0.05) add({ kind: r < 0.025 ? 'weeds' : 'leaves', x, y, w: 1.4, h: 0.8, hgt: 0.3, solid: false }); // 공사장 잡초
    else if (g === G.ALLEY) { if (r < 0.012 && !occupied(x, y, 2, 1)) add({ kind: 'bike', x, y, w: 1.6, h: 0.5, hgt: 0.9, solid: false }); }
    if ((g === G.ASPHALT || g === G.SIDEWALK || g === G.ALLEY || g === G.PLAZA) && r > 0.975) add({ kind: r > 0.9875 ? 'leaves' : 'weeds', x, y, w: 1.2, h: 0.7, hgt: 0.3, solid: false });
  }

  const start = { x: base.x + base.w / 2, y: base.y + base.d + 1.2 };
  const rooms = addInteriorRooms({ rect, add, G }); // 건물 안 (동쪽 숲 속 방 틀)
  const map = { W, H, ground, regions, buildings, props, start, base, startRegion: regions[4], riverY, bridges, tunnels, G, fixed: true, lab: LAB, rooms, campSpots,
    town: { x0: 0, y0: 0, x1: TW, y1: TH }, stairs: STAIRS, bigRoad: BIG_ROAD };
  buildCollision(map);
  map.valid = validate(map);
  map.seed = seed; map.genTries = 0;
  return map;
}

function onStairs(map, x, y) { return (map.stairs || []).find(s => x >= s.x0 - 0.3 && x <= s.x1 + 0.3 && y >= s.y0 && y <= s.y1) || null; }
