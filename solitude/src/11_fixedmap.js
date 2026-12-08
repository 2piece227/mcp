// 고정 맵 (2026-12-08): 시드 생성 대신 손으로 배치한 하나시.
// 에셋이 없는 장소(텐트·교회·노점·놀이터 등)는 회색 상자 + 이름표로 자리만 잡아 둔다.
// 좌표는 m. 결과 형식은 generateMap과 같다.
//
//  y   12 ┌ 별빛동(산자락·약수터) ┬ 솔밭동(아파트·놀이터) ┬ 달무리동(학교·운동장·교회) ┐
//      84 ├────────────── 골목길 ──────────────────────────────────────────────┤
//      90 ├ 담쟁이동(빌라 골목)   ┼ 장터동(시장 골목·가게) ┼ 유리숲동(마트·주유소)    ┤
//     150 ├══════════════ 큰길 (서쪽 끝 터널) ══════════════════════════════════┤
//     158 ├ 물안개동: 캠핑장·거점 텐트 · 방역 검문소 · 강변공원                      ┤
//     186 ├══ 강 (막힌 다리 x=60, 건널 수 있는 다리 x=217) ══════════════════════┤
//     206 ├ 철길동: 주말농장·비닐하우스 · 공장 · 철길                               ┤
//     228 └────────────────────────────────────────────────────────────────────┘
const FIXED = { W: 360, H: 240, M: 12, townW: 320, riverC: 196, riverHalf: 7 };
// 연구소 내부(시작 방): 도시 동쪽 숲 너머 따로 막힌 방. 출구로 나가면 별빛동 산 중턱 철문 앞으로 옮겨진다
const LAB = { x0: 326, y0: 14, x1: 354, y1: 34, start: { x: 333, y: 22 }, exitTo: { x: 31, y: 17.6 }, outDoor: { x: 29, y: 13, w: 4, h: 2 } };

function buildFixedMap(seed) {
  const { W, H, M } = FIXED, TW = FIXED.townW, R = makeRng(20261208); // 배치는 늘 같다 (물건 내용만 판마다 seed로 바뀐다)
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

  // 1. 바탕과 산 테두리
  rect(0, 0, W, H, G.LOT);
  const edge = (i, k) => Math.round(Math.sin(i * 0.09 + k) * 2 + Math.sin(i * 0.031 + k * 3) * 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const m = M + edge(x + y, 5);
    if (x < m || y < m || x >= TW - m || y >= H - m) setG(x, y, G.FOREST);
  }

  // 2. 강
  const RC = FIXED.riverC, RH = FIXED.riverHalf;
  const riverY = x => RC + 2.5 * Math.sin(x * 0.021 + 1.2);
  for (let x = 0; x < TW; x++) {
    const c = riverY(x);
    for (let y = Math.floor(c - RH - 10); y <= Math.ceil(c + RH + 4); y++) {
      const ad = Math.abs(y - c), north = y < c;
      if (getG(x, y) === G.FOREST && ad > RH) continue;
      if (ad <= RH) setG(x, y, G.WATER);
      else if (ad <= RH + 3) setG(x, y, G.BANK);
      else if (north && ad <= RH + 9) setG(x, y, G.ASPHALT); // 강변도로 (북쪽만)
    }
  }

  // 3. 동(영역)
  const regions = [
    { dong: 'byeolbit', x0: 12, y0: 12, x1: 104, y1: 84, side: 'north' },
    { dong: 'solbat', x0: 112, y0: 12, x1: 214, y1: 84, side: 'north' },
    { dong: 'dalmuri', x0: 220, y0: 12, x1: 308, y1: 84, side: 'north' },
    { dong: 'damjaengi', x0: 12, y0: 90, x1: 104, y1: 150, side: 'north' },
    { dong: 'jangteo', x0: 112, y0: 90, x1: 214, y1: 150, side: 'north' },
    { dong: 'yurisup', x0: 220, y0: 90, x1: 308, y1: 150, side: 'north' },
    { dong: 'mulangae', x0: 12, y0: 158, x1: 308, y1: 186, side: 'north' },
    { dong: 'cheolgil', x0: 12, y0: 206, x1: 308, y1: 228, side: 'south' },
  ];
  regions.forEach((r, i) => { r.id = i + 1; r.name = DONGS[r.dong].name; });
  const regionAt = (x, y) => regions.find(r => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1) || regions[6];

  // 동마다 바닥
  rect(12, 12, 92, 72, G.GRASS, g => g !== G.FOREST);      // 별빛동: 풀밭 산자락
  rect(112, 12, 102, 72, G.PLAZA);                           // 솔밭동: 단지 바닥
  rect(220, 12, 88, 72, G.ALLEY, g => g !== G.FOREST);       // 달무리동: 골목
  rect(12, 90, 92, 60, G.LOT);                               // 담쟁이동: 빌라 마당
  rect(112, 90, 102, 60, G.ALLEY);                           // 장터동: 시장 바닥
  rect(220, 90, 88, 60, G.PLAZA);                            // 유리숲동
  rect(12, 158, 296, 22, G.PARK, g => g !== G.FOREST);       // 물안개동: 강변공원
  rect(12, 206, 296, 22, G.GRASS, g => g !== G.FOREST && notWater(g) && g !== G.BANK); // 철길동

  // 4. 길: 큰길(동서) · 골목길(동서) · 세로길 둘
  rect(0, 150, TW - M, 8, G.ASPHALT, notWater);              // 큰길 (서쪽 끝은 터널)
  rect(12, 84, TW - 24, 6, G.ASPHALT, notWater);              // 골목길
  rect(104, 0, 8, 158, G.ASPHALT);                           // 세로 큰길 (북쪽 끝은 터널)
  rect(214, 12, 6, 174, G.ASPHALT, notWater);                // 세로길 → 다리
  rect(214, 204, 6, 18, G.ASPHALT, g => g !== G.FOREST);     // 다리 건너 농장길
  // 보도: 큰길 양쪽
  rect(12, 148, TW - 24, 2, G.SIDEWALK, g => g !== G.ASPHALT); rect(12, 158, TW - 24, 2, G.SIDEWALK, g => g !== G.ASPHALT && g !== G.FOREST);

  // 다리 2개
  const bridges = [];
  for (const [bx, blocked] of [[60, true], [217, false]]) {
    const c = riverY(bx);
    for (let y = Math.floor(c - RH - 3); y <= Math.ceil(c + RH + 3); y++) for (let x = bx - 4; x < bx + 4; x++) setG(x, y, G.BRIDGE);
    bridges.push({ x: bx, y0: c - RH - 3, y1: c + RH + 3, blocked });
  }
  // 터널 2개 (도시 밖으로는 나갈 수 없다)
  const tunnels = [{ x: 108, y: 6 }, { x: 6, y: 154, side: 'W' }];

  // 5. 장소별 바닥 꾸밈
  rect(34, 26, 8, 5, G.WATER);                // 약수터 연못
  for (let y = 31; y < 84; y++) { const cx = 31.5 + 3.2 * Math.sin((y - 31) * 0.085) * Math.min(1, (84 - y) / 10); rect(Math.round(cx - 1.5), y, 3, 1, G.LOT); } // 등산로 (구불구불)
  for (let x = 33; x < 60; x++) rect(x, Math.round(58 + 1.5 * Math.sin(x * 0.2)), 1, 2, G.LOT); // 산자락 집으로 가는 샛길
  rect(56, 60, 13, 5, G.FIELD);               // 산자락 텃밭
  rect(166, 48, 18, 12, G.LOT);               // 놀이터 모래
  rect(116, 64, 94, 18, G.ASPHALT);           // 아파트 주차장
  rect(266, 16, 38, 36, G.LOT);               // 학교 운동장
  rect(56, 90, 3, 60, G.ALLEY); rect(12, 118, 92, 3, G.ALLEY); // 빌라 골목
  rect(158, 90, 10, 60, G.ALLEY);             // 시장 골목 (노점 거리)
  rect(222, 108, 48, 40, G.ASPHALT);          // 마트 주차장
  rect(282, 138, 22, 12, G.ASPHALT);          // 주유소 마당
  rect(28, 160, 78, 18, G.GRASS);             // 캠핑장 잔디
  rect(150, 208, 60, 12, G.FIELD);            // 주말농장 밭
  rect(150, 222, 158, 3, G.RAIL);             // 철길

  // 연구소 안 (바닥만, 벽은 소품) · 산 중턱 철문 앞 길
  rect(LAB.x0, LAB.y0, LAB.x1 - LAB.x0, LAB.y1 - LAB.y0, G.SIDEWALK);
  rect(29, 9, 5, 22, G.LOT);                  // 철문 → 등산로
  rect(27, 15, 9, 4, G.LOT);                  // 철문 앞 작은 마당

  // 6. 건물
  const buildings = [], props = [];
  const variants = {}; // 종류별 그림 돌려 쓰기
  function bldg(kind, cx, front, opt = {}) {
    let w = opt.w || 6, d = opt.d || 5, sprite = null;
    const vs = opt.sprite ? [opt.sprite] : (opt.noSprite ? [] : spriteVariants(kind));
    if (vs.length) { variants[kind] = (variants[kind] || 0) + 1; sprite = vs[variants[kind] % vs.length]; const s = spriteSize(sprite); w = s.w; d = s.d; }
    const r = regionAt(cx, front - 1);
    const b = { x: Math.round(cx - w / 2), y: front - d, w, d, kind, floors: opt.floors || 2, dong: r.dong, region: r.id, enterable: opt.enter != null ? opt.enter : R.chance(0.55), state: null, facility: opt.facility || null, sprite, label: opt.label || null };
    if (opt.brand) b.brand = opt.brand;
    buildings.push(b); return b;
  }
  const row = (kind, x0, x1, front, gap, opt) => { let x = x0; while (x < x1) { const b = bldg(kind, 0, front, opt); const w = b.w; b.x = Math.round(x); if (b.x + w > x1) { buildings.pop(); break; } const rg = regionAt(b.x + w / 2, front - 1); b.dong = rg.dong; b.region = rg.id; x += w + gap; } };

  // 별빛동: 산자락 단독주택 몇 채
  bldg('house', 48, 82); bldg('house', 66, 82); bldg('house', 88, 82);
  bldg('house', 62, 56); bldg('house', 84, 56);
  // 솔밭동: 아파트 3동 + 관리사무소
  bldg('apt', 139, 30, { w: 42, d: 9, floors: 4, noSprite: true });
  bldg('apt', 189, 30, { w: 42, d: 9, floors: 4, noSprite: true });
  bldg('apt', 139, 58, { w: 42, d: 9, floors: 4, noSprite: true });
  bldg('office', 200, 60, { w: 8, d: 5, floors: 1, enter: true, facility: 'office', label: '관리사무소', noSprite: true });
  // 달무리동: 학교, 교회, 작은 집 골목
  bldg('school', 242, 30, { w: 38, d: 10, floors: 3, enter: true, facility: 'school', noSprite: true });
  bldg('church', 290, 66, { w: 12, d: 8, floors: 2, enter: true, facility: 'church', label: '교회', noSprite: true });
  const fire = bldg('firestation', 292, 81, { w: 12, d: 8, floors: 2, enter: true, facility: 'firestation', label: '소방서', noSprite: true });
  row('shack', 223, 278, 82, 1);
  row('shack', 223, 262, 62, 1);
  // 담쟁이동: 빌라 골목 (4줄)
  row('villa', 14, 55, 117, 2); row('villa', 60, 102, 117, 2);
  row('villa', 14, 55, 148, 2); row('house', 60, 102, 148, 2);
  row('house', 14, 55, 100, 3);
  // 장터동: 큰길·골목길에 면한 가게, 시장 골목 노점
  const conv1 = bldg('shop', 124, 148, { sprite: 'bld_conv', enter: true, facility: 'conv', brand: 'A' });
  bldg('shop', 136, 148, { sprite: 'bld_pharmacy', enter: true, facility: 'pharmacy' });
  row('shop', 140, 157, 148, 0.5);
  row('shop', 114, 157, 117, 0.5);
  row('shop', 169, 212, 117, 0.5);
  bldg('shop', 190, 148, { sprite: 'bld_hardware', enter: true, facility: 'hardware' });
  row('shop', 169, 186, 148, 0.5); row('shop', 195, 212, 148, 0.5);
  // 유리숲동: 대형마트, 빌딩, 주유소, 편의점
  bldg('mart', 246, 106, { w: 44, d: 12, floors: 2, enter: true, facility: 'mart', noSprite: true });
  bldg('tower', 290, 104, { w: 26, d: 10, floors: 4, noSprite: true });
  bldg('shop', 293, 138, { sprite: 'bld_gas', enter: true, facility: 'gas' });
  bldg('shop', 284, 126, { sprite: 'bld_conv', enter: true, facility: 'conv', brand: 'B' });
  // 시작 길목: 빌라 골목 동네 슈퍼, 캠핑장 관리동·캠핑카, 큰길의 멈춘 버스, 강변공원 화장실·매점
  bldg('shop', 70, 100, { w: 8, d: 5, floors: 1, enter: true, facility: 'conv', label: '동네 슈퍼', noSprite: true });
  bldg('campoffice', 100, 168, { w: 8, d: 5, floors: 1, enter: true, facility: 'campoffice', label: '캠핑장 관리동', noSprite: true });
  bldg('camper', 36, 176, { w: 6, d: 3, floors: 1, enter: true, facility: 'camper', label: '캠핑카', noSprite: true });
  bldg('bus', 46, 154.5, { w: 12, d: 3, floors: 1, enter: true, facility: 'bus', label: '멈춘 시내버스', noSprite: true });
  bldg('restroom', 128, 172, { w: 6, d: 4, floors: 1, enter: true, facility: 'restroom', label: '공중화장실', noSprite: true });
  bldg('kiosk', 176, 170, { w: 5, d: 4, floors: 1, enter: true, facility: 'kiosk', label: '공원 매점', noSprite: true });
  // 물안개동: 거점 텐트 (시작)
  const base = bldg('tent', 70, 172, { w: 4, d: 3, floors: 1, enter: true, facility: 'base', label: '내 텐트', noSprite: true });
  // 철길동: 비닐하우스, 농막, 공장
  bldg('greenhouse', 166, 219, { w: 10, d: 5, floors: 1, enter: true, facility: 'greenhouse', label: '비닐하우스', noSprite: true });
  bldg('greenhouse', 182, 219, { w: 10, d: 5, floors: 1, enter: true, facility: 'greenhouse', label: '비닐하우스', noSprite: true });
  bldg('shack', 200, 218, { enter: true });
  bldg('factory', 270, 220, { w: 40, d: 10, floors: 2, enter: true, facility: 'industrial', noSprite: true });
  conv1.kind = 'shop';

  // 들어갈 수 있는 건물의 상태 (배치처럼 고정)
  for (const b of buildings) {
    if (b.facility) b.enterable = true;
    if (!b.enterable) continue;
    const roll = R.next();
    b.state = roll < 0.25 ? 'intact' : roll < 0.65 ? 'looted' : roll < 0.72 && b.y > 140 ? 'flooded' : roll < 0.75 ? 'looted' : 'shuttered';
  }
  base.isBase = true; base.state = 'intact';
  for (const b of buildings.filter(b => ['campoffice', 'camper', 'bus', 'restroom', 'kiosk'].includes(b.facility) || b.label === '동네 슈퍼')) b.state = b.facility === 'bus' || b.facility === 'restroom' ? 'looted' : 'intact';
  fire.state = 'shuttered'; // 셔터를 열어야 소방도끼
  for (const b of buildings.filter(b => ['mart', 'hardware', 'pharmacy'].includes(b.facility))) b.state = b.facility === 'mart' ? 'intact' : 'shuttered';

  // 7. 소품: 자리 잡은 것 (에셋 없는 것은 label로 회색 상자)
  const add = p => { props.push(p); return p; };
  const box = (kind, x, y, w, h, label, opt = {}) => add({ kind, x, y, w, h, hgt: opt.hgt || 1.2, solid: opt.solid !== false, label, searchable: !!opt.search, color: opt.color });
  // 별빛동
  box('spring', 37, 31.5, 2, 1, '약수터', { hgt: 1, color: '#6a8fa0' });
  box('shrine', 18, 40, 5, 4, '산신각', { hgt: 2.5, color: '#7a6a5a', search: false });
  // 솔밭동
  box('playground', 167, 50, 16, 9, '놀이터', { solid: false, hgt: 2.2, color: '#a08a5a' });
  for (let i = 0; i < 6; i++) add({ kind: 'car', x: 120 + i * 14 + (i % 2) * 3, y: 66 + (i % 3 === 0 ? 0 : 10), w: 1.9, h: 4.2, hgt: 1.4, solid: true, color: R.pick(['#6f6a5e', '#4f5a5c', '#7a5a4a', '#8a8576']), dir: 'v', searchable: true });
  box('recyclebin', 204, 66, 1.2, 0.8, null, { search: true }); box('recyclebin', 206, 66, 1.2, 0.8, null, { search: true });
  // 달무리동: 운동장 골대·조회대
  box('goal', 268, 31, 1.5, 6, '골대', { color: '#c8c8c0' }); box('goal', 301, 31, 1.5, 6, '골대', { color: '#c8c8c0' });
  box('stage', 278, 46, 14, 4, '조회대', { hgt: 1.2, color: '#8a8070' });
  // 담쟁이동
  for (const [x, y] of [[57, 104], [57, 132], [20, 122], [80, 122]]) box('clothesbin', x - 0.5, y, 1, 0.8, null, { search: true });
  box('recyclebin', 40, 121.5, 1.2, 0.8, null, { search: true }); box('recyclebin', 88, 121.5, 1.2, 0.8, null, { search: true });
  // 장터동: 노점 (시장 골목 양쪽)
  for (let y = 94; y < 146; y += 6) { box('stall', 158.5, y, 2.4, 1.6, '노점', { search: y % 12 === 4, color: '#8a6a4a' }); box('stall', 165.1, y + 3, 2.4, 1.6, '노점', { search: y % 12 === 10, color: '#7a6a5a' }); }
  add({ kind: 'busstop', x: 140, y: 158.3, w: 3, h: 1, hgt: 2.4, solid: true });
  // 유리숲동: 마트 주차장 차·카트, 주유기
  for (let i = 0; i < 7; i++) add({ kind: 'car', x: 225 + i * 6.5, y: i % 2 ? 128 : 136, w: 1.9, h: 4.2, hgt: 1.4, solid: true, color: R.pick(['#6f6a5e', '#4f5a5c', '#7a5a4a', '#8a8576', '#3e4440']), dir: 'v', searchable: i % 3 === 0 });
  for (let i = 0; i < 6; i++) add({ kind: 'cart', x: 236 + R.range(0, 26), y: 112 + R.range(0, 8), w: 0.9, h: 0.6, hgt: 0.9, solid: false });
  // 물안개동: 캠핑장, 방역 검문소, 강변
  box('camptent', 40, 164, 3.5, 2.5, '버려진 텐트', { search: true, color: '#5a7a6a', hgt: 1.8 });
  box('camptent', 50, 170, 3.5, 2.5, '버려진 텐트', { search: true, color: '#7a6a4a', hgt: 1.8 });
  box('camptent', 90, 163, 3.5, 2.5, '버려진 텐트', { search: true, color: '#6a5a7a', hgt: 1.8 });
  box('table', 80, 170, 2.4, 1.2, '캠핑 테이블', { hgt: 0.8, color: '#7a6a5a' });
  box('checkpoint', 52, 179.5, 6, 2.5, '방역 검문소', { search: true, color: '#8a9a9a', hgt: 2.2 });
  box('barrier', 56.2, 183, 7.6, 0.6, '바리케이드', { hgt: 1, color: '#b0a040' });
  box('banner', 120, 165, 6, 0.4, '대피 안내 현수막', { hgt: 2.4, color: '#c0b8a0' });
  box('dock', 150, 186.5, 4, 3, '나루터', { solid: false, hgt: 0.4, color: '#6a5a44' });
  // 철길동
  box('scarecrow', 178, 212, 1, 1, '허수아비', { hgt: 2, color: '#a08a5a' });
  box('tank', 248, 208, 4, 4, '물탱크', { hgt: 3, color: '#6a7a8a' });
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
  // ---- 시작 길목 꾸밈 (2026-12-08: 연구소 철문 → 산길 → 빌라 골목 → 큰길 → 캠핑장이 단조롭지 않게) ----
  const sign = (x, y, text) => add({ kind: 'sign', x, y, w: 0.4, h: 0.3, hgt: 2.4, solid: true, act: 'read', actLabel: '읽기', text, iy: y + 0.8 });
  // 산길
  sign(34.6, 33.5, '이정표: ↓ 마을 · 강변 캠핑장  /  ← 산신각  /  ↑ 약수터');
  sign(35.6, 81, '이정표: ↓ 빌라 골목 → 큰길 건너 강변 캠핑장 (텐트)  /  → 시장');
  box('pavilion', 37, 45, 4.5, 4, '쉼터 정자', { solid: false, hgt: 2.6, color: '#7a5a3a' });
  box('exercise', 38.5, 51, 2.2, 0.8, '운동기구', { hgt: 1.4, color: '#5a7a8a' });
  add({ kind: 'bench', x: 36.4, y: 50, w: 1.6, h: 0.6, hgt: 0.6, solid: true });
  box('hikerbag', 25.5, 45, 0.9, 0.6, '버려진 등산 배낭', { search: true, hgt: 0.6, color: '#6a7a5a' });
  box('deadwood', 43, 37, 4.2, 0.8, '쓰러진 나무', { search: true, hgt: 0.6, color: '#5a4a36' });
  box('deadwood', 22, 69, 3.6, 0.8, '쓰러진 나무', { search: true, hgt: 0.6, color: '#5a4a36' });
  box('deadwood', 76, 30, 4, 0.8, '쓰러진 나무', { search: true, hgt: 0.6, color: '#5a4a36' });
  box('jars', 69.5, 53, 2.6, 1.2, '장독대', { search: true, hgt: 0.8, color: '#6a4a3a' });
  box('scarecrow', 62, 61, 1, 1, '허수아비', { hgt: 2, color: '#a08a5a' });
  box('beehive', 92, 64, 1, 0.8, '빈 벌통', { hgt: 0.9, color: '#a08a50' }); box('beehive', 94, 64, 1, 0.8, '빈 벌통', { hgt: 0.9, color: '#a08a50' });
  for (const [x, y, w] of [[48, 66, 1.4], [26, 58, 2], [82, 42, 1.6], [56, 24, 1.2], [18, 52, 1.8]]) add({ kind: 'rock', x, y, w, h: w * 0.6, hgt: 0.8, solid: true });
  // 빌라 골목 (넓은 마당을 사는 동네로)
  box('playground', 82, 92, 10, 6, '작은 놀이터', { solid: false, hgt: 1.8, color: '#a08a5a' });
  box('pyeongsang', 24, 102.5, 2.6, 1.6, '평상', { solid: false, hgt: 0.5, color: '#8a6a44' });
  box('pyeongsang', 66, 123, 2.6, 1.6, '평상', { solid: false, hgt: 0.5, color: '#8a6a44' });
  box('jars', 44, 102, 2.4, 1.2, '장독대', { search: true, hgt: 0.8, color: '#6a4a3a' });
  rect(84, 125, 12, 5, G.FIELD); box('scarecrow', 89, 126, 0.8, 0.8, '허수아비', { hgt: 1.8, color: '#a08a5a' });
  for (const [x, y] of [[16, 124], [30, 132], [70, 132], [96, 134], [40, 126]]) add({ kind: 'car', x, y, w: 4.2, h: 1.9, hgt: 1.4, solid: true, color: R.pick(['#6f6a5e', '#4f5a5c', '#7a5a4a', '#8a8576']), dir: 'h', searchable: true });
  box('scooter', 52, 128, 1.6, 0.6, '스쿠터', { search: true, hgt: 0.9, color: '#8a4a3a' });
  box('scooter', 62, 108, 1.6, 0.6, '스쿠터', { search: true, hgt: 0.9, color: '#4a6a8a' });
  for (let x = 15; x < 54; x += 3.5) add({ kind: 'pot', x, y: 100.4, w: 0.6, h: 0.5, hgt: 0.6, solid: false });
  box('recyclebin', 74, 121.6, 1.2, 0.8, null, { search: true });
  // 캠핑장
  sign(66.5, 168.5, '강변 캠핑장 안내도: → 관리동 (매점 · 낚시 대여) / ↓ 강 건너는 막힌 다리, 낚시 데크는 관리동 아래 / ↑ 큰길 건너 빌라 골목');
  box('firewood', 60, 166, 2, 1, '장작 더미', { search: true, hgt: 0.9, color: '#7a5a3a' });
  box('washstand', 84, 164.5, 3, 1, '개수대', { search: true, hgt: 1, color: '#8a9090' });
  box('firepit', 74, 166.5, 1.2, 1, '화로대', { solid: false, hgt: 0.4, color: '#3a3430' });
  box('table', 44, 173, 2.4, 1.2, '피크닉 테이블', { hgt: 0.8, color: '#7a6a5a' });
  box('table', 94, 172, 2.4, 1.2, '피크닉 테이블', { hgt: 0.8, color: '#7a6a5a' });
  rect(99, 173, 3, 19, G.BRIDGE); // 관리동 아래 낚시 데크 (강까지 걸어 나간다)
  sign(102.6, 174, '낚시 데크: 낚싯대는 관리동 대여함에. 찌가 잠기면 당겨라.');
  // 강변공원
  box('pavilion', 150, 165, 4.5, 4, '정자', { solid: false, hgt: 2.6, color: '#7a5a3a' });
  box('exercise', 160, 172, 2.2, 0.8, '운동기구', { hgt: 1.4, color: '#5a7a8a' }); box('exercise', 164, 172, 2.2, 0.8, '운동기구', { hgt: 1.4, color: '#5a7a8a' });
  for (let i = 0; i < 5; i++) add({ kind: 'bike', x: 184 + i * 1.2, y: 172 + (i % 2) * 0.2, w: 1.6, h: 0.5, hgt: 0.9, solid: false });
  box('bikerack', 183.5, 173, 6.5, 0.4, '자전거 대여소', { hgt: 0.8, color: '#6a6a66' });
  rect(150, 186, 4, 4, G.BRIDGE); // 나루터는 올라설 수 있다
  // 사람의 흔적: 집 앞
  const TRACE = ['trace_table', 'trace_laundry', 'trace_toy', 'trace_photo'];
  const traceAt = [[50, 83], [30, 101], [70, 118], [36, 149], [228, 83], [130, 59.5], [180, 158.5], [60, 57]];
  traceAt.forEach(([x, y], i) => { const kind = TRACE[i % 4]; add({ kind, x, y, w: kind === 'trace_table' ? 1.8 : 1.4, h: 0.8, hgt: 0.9, solid: kind === 'trace_table', trace: true }); });
  // 터널 앞 돌무더기, 막힌 다리 잔해
  for (const t of tunnels) add({ kind: 'rubble', x: t.x - (t.side === 'W' ? 2 : 6), y: t.y - (t.side === 'W' ? 5 : 2), w: t.side === 'W' ? 4 : 12, h: t.side === 'W' ? 10 : 4, hgt: 2.5, solid: true });
  for (const br of bridges.filter(b => b.blocked)) { const yc = (br.y0 + br.y1) / 2; for (let dx = -3; dx < 3; dx += 2.2) add({ kind: 'wreck', x: br.x + dx, y: yc - 1, w: 2.3, h: 3, hgt: 1.3, solid: true, color: '#2d2a27' }); }
  // 길 위 멈춘 차 몇 대
  for (const [x, y, dir] of [[30, 152, 'h'], [80, 153, 'h'], [176, 151, 'h'], [250, 154, 'h'], [106, 40, 'v'], [216, 120, 'v'], [150, 181, 'h'], [270, 182, 'h'], [216, 60, 'v']]) {
    const w = dir === 'h' ? 4.2 : 1.9, h = dir === 'h' ? 1.9 : 4.2;
    add({ kind: 'car', x, y, w, h, hgt: 1.4, solid: true, color: R.pick(['#6f6a5e', '#4f5a5c', '#7a5a4a', '#8a8576', '#3e4440']), dir, searchable: true });
  }
  // 흩뿌림: 나무·전봇대·벤치·잡초 (건물·소품과 겹치지 않게)
  const occupied = (x, y, w, h) => buildings.some(b => x < b.x + b.w + 0.5 && b.x - 0.5 < x + w && y < b.y + b.d + 1.5 && b.y - 0.5 < y + h) || props.some(p => p.solid && x < p.x + p.w + 0.5 && p.x - 0.5 < x + w && y < p.y + p.h + 0.5 && p.y - 0.5 < y + h);
  for (let y = M; y < H - M; y += 2) for (let x = M; x < W - M; x += 2) {
    if (x >= TW) continue;
    const g = getG(x, y), r = hash2(x, y, 4242);
    if (g === G.SIDEWALK) { if (r < 0.08 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true }); else if (r < 0.12 && !occupied(x, y, 1, 1)) add({ kind: 'pole', x: x + 0.35, y: y + 0.35, w: 0.3, h: 0.3, hgt: 7, solid: true }); }
    else if (g === G.GRASS || g === G.PARK) {
      const hill = y < 84 && x < 104, grove = hash2(x >> 3, y >> 3, 77); // 산자락: 숲과 빈터가 뭉쳐 있다
      const dense = hill ? (grove > 0.62 ? 0.32 : grove < 0.3 ? 0.015 : 0.08) : 0.04;
      if (r < dense && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true });
      else if (r < dense + 0.1) add({ kind: 'weeds', x, y, w: 1.4, h: 0.8, hgt: 0.7, solid: false });
      else if (g === G.PARK && r > 0.985 && !occupied(x, y, 2, 1)) add({ kind: 'bench', x, y, w: 1.6, h: 0.6, hgt: 0.6, solid: true });
    } else if (g === G.ALLEY) { if (r < 0.02 && !occupied(x, y, 1, 1)) add({ kind: 'pot', x, y, w: 0.6, h: 0.5, hgt: 0.6, solid: false }); else if (r < 0.03 && !occupied(x, y, 2, 1)) add({ kind: 'bike', x, y, w: 1.6, h: 0.5, hgt: 0.9, solid: false }); }
    else if (g === G.PLAZA) { if (r < 0.025 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true }); }
    if ((g === G.ASPHALT || g === G.SIDEWALK || g === G.ALLEY || g === G.PLAZA) && r > 0.975) add({ kind: r > 0.9875 ? 'leaves' : 'weeds', x, y, w: 1.2, h: 0.7, hgt: 0.3, solid: false });
  }

  const start = { x: base.x + base.w / 2, y: base.y + base.d + 1.2 };
  const rooms = addInteriorRooms({ rect, add, G }); // 건물 안 (동쪽 숲 속 방 틀)
  // 텐트를 칠 수 있는 자리 (고정). 0번은 처음 텐트가 있는 강변 캠핑장. x = 가운데, y = 텐트 앞면
  const campSpots = [[70, 172, '강변 캠핑장'], [288, 28, '학교 운동장'], [150, 40, '솔밭 광장'], [46, 30, '약수터 언덕'], [230, 213, '철길 농막 옆'], [260, 140, '마트 주차장'], [200, 168, '강변공원 동쪽']]
    .map(([x, y, name], i) => ({ x, y, name, i }));
  for (const s of campSpots) add({ kind: 'campspot', x: s.x - 2.5, y: s.y - 3.5, w: 5, h: 4, hgt: 0.05, solid: false, spot: s.i, act: 'pitch', actLabel: '텐트 자리', iy: s.y + 0.6 });
  const map = { W, H, ground, regions, buildings, props, start, base, startRegion: regions[6], riverY, bridges, tunnels, G, fixed: true, lab: LAB, rooms, campSpots };
  buildCollision(map);
  map.valid = validate(map);
  map.seed = seed; map.genTries = 0;
  return map;
}
