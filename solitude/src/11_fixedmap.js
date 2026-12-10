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
const BIG_ROAD = { y0: 122, y1: 130 };
// 그림 대신 코드로 그리는 소품 (이름표 상자 대신)
const CODE_PROPS = new Set(['steps', 'retain', 'rail', 'fence', 'crosswalk', 'barrier', 'stall', 'jars', 'pyeongsang', 'briquette', 'mirror', 'lpg', 'awning', 'unitdoor', 'cross', 'chimney']);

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
    { dong: 'byeolbit', x0: 12, y0: 8, x1: 108, y1: 39, side: 'north' },
    { dong: 'gyedan', x0: 12, y0: 39, x1: 108, y1: 82, side: 'north' },
    { dong: 'damjaengi', x0: 12, y0: 82, x1: 101, y1: 121, side: 'north' },
    { dong: 'jangteo', x0: 101, y0: 60, x1: 196, y1: 121, side: 'north' },
    { dong: 'mulangae', x0: 12, y0: 121, x1: 196, y1: 168, side: 'north' },
  ];
  regions.forEach((r, i) => { r.id = i + 1; r.name = DONGS[r.dong].name; });
  const OUTSIDE = { dong: 'solbat', id: 0 }; // 가림막 너머 (갈 수 없는 곳)
  const regionAt = (x, y) => regions.find(r => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1) || OUTSIDE;

  // 길은 곧지 않다: 비탈을 따라 휘는 골목(등고선), 꺾이는 찻길, 막다른 골목
  const sn = (x, a, f, ph) => a * Math.sin(x * f + ph);
  const L1 = x => 46.2 + sn(x, 1.6, 0.09, 0.5), L2 = x => 56.4 + sn(x, 2, 0.07, 2.1), L3 = x => 66.4 + sn(x, 1.6, 0.11, 4);
  const GOL = x => 79.2 + sn(x, 1.8, 0.05, 1) + sn(x, 0.8, 0.13, 0);          // 골목길 (계단마을 아래, 동쪽 끝 고가 잔해까지)
  const V1 = x => 93.5 + sn(x, 2.2, 0.06, 0.3), V2 = x => 107.5 + sn(x, 1.8, 0.08, 2.6); // 빌라 골목 둘
  const MK = x => 93 + sn(x - 108, 2.6, 0.05, 0);                              // 시장 골목 (지붕 덮인)
  const M2 = x => 108.5 + sn(x, 1.5, 0.09, 0);                                 // 시장 뒷골목
  const band = (f, x0, x1, wd, g, onlyIf) => { for (let x = Math.floor(x0); x < x1; x++) { const c = f(x + 0.5); rect(x, Math.round(c - wd / 2), 1, Math.round(wd), g, onlyIf); } };
  const path = (pts, wd, g, onlyIf) => { // 꺾인 길: 점과 점 사이를 굵은 붓으로
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let k = 0; k <= n; k++) { const cx = ax + (bx - ax) * k / n, cy = ay + (by - ay) * k / n, r = wd / 2;
        for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r + 0.3 && (!onlyIf || onlyIf(getG(x, y)))) setG(x, y, g); }
    }
  };
  // 재개발 가림막 선 (북동쪽, 비스듬히). 그 너머 16m는 흙바닥, 더 너머는 숲
  const FENCE = [[108, 4], [108, 44], [116, 60], [126, 68], [140, 71], [196, 71]];
  const fenceY = x => { for (let i = 0; i + 1 < FENCE.length; i++) { const [ax, ay] = FENCE[i], [bx, by] = FENCE[i + 1]; if (x >= ax && x <= bx && bx > ax) return ay + (by - ay) * (x - ax) / (bx - ax); } return x < 108 ? -1 : 71; };

  // 동마다 바닥
  rect(12, 8, 98, 32, G.GRASS, notForest);
  for (let x = 12; x < 108; x++) rect(x, Math.round(38 + sn(x, 1.5, 0.13, 0)), 1, 46, G.LOT, notForest); // 계단마을 마당 (위 가장자리가 들쭉날쭉)
  rect(12, 84, 89, 37, G.LOT);                       // 빌라 마당
  rect(101, 60, 95, 61, G.LOT, notForest);           // 시장 쪽 마당
  for (let x = 108; x < TW; x++) { const fy = fenceY(x); for (let y = 0; y < fy; y++) setG(x, y, y < fy - 16 ? G.FOREST : G.LOT); } // 가림막 너머
  rect(12, 121, 186, 39, G.PARK, notForest);         // 강변공원
  rect(14, 134, 92, 24, G.GRASS);                    // 캠핑장 잔디

  // 4. 길
  rect(0, BIG_ROAD.y0, TW, 8, G.ASPHALT, notWater);   // 큰길 (서쪽 끝 터널)
  rect(12, 120, TW - 24, 2, G.SIDEWALK, g => g !== G.ASPHALT && notForest(g)); rect(12, 130, TW - 24, 2, G.SIDEWALK, g => g !== G.ASPHALT && notForest(g));
  band(GOL, 12, 190, 5, G.ASPHALT, notForest);
  path([[101, 80], [101.5, 96], [107, 121]], 6, G.ASPHALT);              // 골목길 → 큰길 (꺾여 내려간다)
  path([[101, 78], [99, 62], [102, 48], [99, 38]], 5.5, G.ASPHALT, notForest); // 마을버스 길 (비탈을 갈지자로)
  rect(84, 34, 20, 6, G.ASPHALT, notForest);          // 마을버스 회차 공간

  // 5. 장소별 바닥
  // 뒷산: 연구소 철문 → 등산로 → 큰 계단
  rect(29, 9, 5, 26, G.LOT); rect(27, 15, 9, 4, G.LOT);
  rect(36, 24, 8, 4, G.WATER);                        // 약수터 웅덩이
  rect(56, 22, 14, 5, G.FIELD);                       // 텃밭
  // 계단마을: 등고선을 따라 휘는 집 앞 골목 셋 (길이가 다 다르다. 셋째는 공터에서 끝난다)
  const TER = [[L1, 14, 92], [L2, 18, 97], [L3, 13, 84]];
  for (const [f, x0, x1] of TER) band(f, x0, x1, 2.4, G.ALLEY, notForest);
  // 계단: 큰 계단(산 → 골목길), 샛계단(첫 골목 → 골목길). 층계참 = 골목과 만나는 곳
  const stairs = [{ x0: 29.5, x1: 33.5, y0: 34, y1: Math.floor(GOL(31.5) - 2.5), main: true }, { x0: 64.5, x1: 67.5, y0: Math.floor(L1(66) + 1.2), y1: Math.floor(GOL(66) - 2.5) }];
  for (const s of stairs) rect(s.x0, s.y0, s.x1 - s.x0, s.y1 - s.y0, G.SIDEWALK);
  // 빌라 골목: 휘는 골목 둘 + 엇갈린 샛골목
  band(V1, 12, 99, 3, G.ALLEY); band(V2, 12, 99, 3, G.ALLEY);
  path([[24, 82], [26, 93]], 2.6, G.ALLEY); path([[48, 94], [51, 100], [56, 107]], 2.6, G.ALLEY); path([[78, 108], [80, 119]], 2.6, G.ALLEY);
  // 시장: 휘는 지붕 덮인 골목 + 뒷골목(막다른) + 공영주차장
  band(MK, 106, 189, 5, G.PLAZA); band(M2, 138, 186, 2.6, G.ALLEY);
  path([[150, 96], [152, 107]], 2.4, G.ALLEY);
  rect(112, 101, 24, 12, G.ASPHALT);
  // 무너진 고가도로: 동쪽 끝을 잔해가 막는다
  rect(190, 70, TW - 190, 98, G.RUBBLE, g => g !== G.WATER && notForest(g));

  // 연구소 안 (바닥만, 벽은 소품)
  rect(LAB.x0, LAB.y0, LAB.x1 - LAB.x0, LAB.y1 - LAB.y0, G.SIDEWALK);

  // 축대: 골목 아래 비탈 (곡선을 2m씩 따라간다). 계단·버스길 자리는 비운다
  const retains = [];
  for (const [f] of TER) for (let x = 12; x < 97; x += 2) {
    if (stairs.some(s => x + 2 > s.x0 - 0.2 && x < s.x1 + 0.2)) continue;
    const y = Math.round((f(x + 1) + 1.2) * 4) / 4;
    if ([0, 1].some(k => [G.ASPHALT, G.FOREST].includes(getG(x + k, Math.floor(y))))) continue;
    retains.push({ x, y, w: 2, h: 0.8 });
  }

  // 6. 건물: 골목을 따라 앉힌다. 정면은 골목 윗선에 맞추고 물러앉은 정도·틈을 집마다 다르게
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
  const OPEN = new Set([G.LOT, G.GRASS, G.FIELD, G.PARK]);
  const fits = (x, y, w, d) => { // 땅이 마당이고, 다른 건물·축대와 안 겹친다
    for (let yy = Math.floor(y); yy < Math.ceil(y + d); yy++) for (let xx = Math.floor(x); xx < Math.ceil(x + w); xx++) if (!OPEN.has(getG(xx, yy))) return false;
    if (buildings.some(b => x < b.x + b.w + 0.6 && b.x - 0.6 < x + w && y < b.y + b.d + 0.6 && b.y - 0.6 < y + d)) return false;
    return !retains.some(r => x < r.x + r.w && r.x < x + w && y < r.y + r.h + 0.3 && r.y < y + d);
  };
  const yards = []; // 비워 둔 터 (텃밭·주차·평상 자리)
  let mixI = 0;
  // f: 골목 가운데선, hw: 골목 반폭. kinds를 돌려 가며 x0~x1을 채운다. skip: 비워 둘 x 구간
  function row(f, hw, x0, x1, kinds, opt = {}) {
    let x = x0;
    while (x < x1) {
      if ((opt.skip || []).some(([a, b]) => x + 2 > a && x < b)) { x += 1; continue; }
      const kind = kinds[mixI % kinds.length];
      const vs = opt.sprite ? [opt.sprite] : spriteVariants(kind), sprite = vs[(mixI * 5 + 1) % vs.length], { w, d } = spriteSize(sprite);
      if (x + w > x1) break;
      const h = hash2(mixI, x | 0, 909); mixI++;
      if (opt.empty && h < opt.empty && x + 5 < x1) { yards.push({ x0: x, x1: x + 5, y: f(x + 2.5) - hw }); x += 5 + (h * 10 | 0) % 2; continue; }
      const setback = opt.setMax ? Math.round(h * opt.setMax * 2) / 2 : 0;
      let placed = false;
      for (const sb of [setback, 0]) {
        const front = Math.round((Math.min(f(x + 0.5), f(x + w / 2), f(x + w - 0.5)) - hw - sb) * 2) / 2;
        if (!fits(x, front - d, w, d)) continue;
        const b = bldg(kind, 0, front, { left: x, sprite, label: opt.label, facility: opt.facility });
        const rg = regionAt(b.x + b.w / 2, front - 1); b.dong = rg.dong; b.region = rg.id;
        x = b.x + b.w + (opt.gap || 1) + ((h * 100 | 0) % 3) * 0.5; placed = true; break;
      }
      if (!placed) x += 1;
    }
  }

  // 계단마을: 판잣집·단독주택이 비탈에 붙어 있다. 꼭대기 공터(버스 회차장 옆)는 비운다
  const VK = ['shack', 'house', 'shack', 'shack', 'house', 'shack'];
  bldg('church', 90, Math.round((L1(90) - 1.2) * 2) / 2, { w: 9, d: 4, floors: 2, facility: 'church', label: '언덕 위 작은 교회', noSprite: true });
  row(L1, 1.2, 14, 86, VK, { skip: [[75, 85]], setMax: 1, empty: 0.12 });
  row(L2, 1.2, 14, 96, VK, { setMax: 1.5, empty: 0.15 });
  row(L3, 1.2, 14, 96, VK, { setMax: 1, empty: 0.1 });
  const superX = 58, superFront = Math.round((GOL(superX + 2) - 2.5) * 2) / 2;
  bldg('shop', 0, superFront, { left: superX, sprite: 'bld_shop_b', facility: 'conv', label: '동네 슈퍼' }); // 샛계단 옆 슈퍼 (골목길에 면함)
  row(GOL, 2.5, 13, 98, VK, { setMax: 1, empty: 0.1 });
  bldg('bus', 104.5, 66, { w: 3, d: 8, floors: 1, facility: 'bus', label: '멈춘 마을버스', noSprite: true });

  // 골목길 북쪽 (시장 쪽): 119 안전센터, 목욕탕(굴뚝), 공사장 정문, 끝까지 집들
  const fire = bldg('firestation', 117, Math.round((GOL(117) - 2.5) * 2) / 2, { w: 10, d: 5, floors: 2, facility: 'firestation', label: '119 안전센터', noSprite: true });
  const bath = bldg('shop', 0, Math.round((GOL(136) - 2.6) * 2) / 2, { left: 134, sprite: 'bld_shop_c', label: '동네 목욕탕', room: 'shop' });
  row(GOL, 2.5, 158, 188, ['shack', 'house', 'shop'], { setMax: 1.5, gap: 1.5 });

  // 빌라 골목: 빌라·다세대. 놀이터·주차장·텃밭 자리는 비운다
  const WK = ['villa', 'house', 'villa', 'villa', 'shack', 'villa'];
  row(V1, 1.5, 13, 99, WK, { skip: [[58, 72]], setMax: 1.5, gap: 1.5, empty: 0.1 });
  row(V2, 1.5, 13, 99, WK, { skip: [[30, 38]], setMax: 1.5, gap: 1.5, empty: 0.12 });
  row(x => 121, 1, 13, 100, WK, { skip: [[38, 50], [52, 67]], setMax: 2, gap: 2 }); // 큰길가 (작은 쉼터·마당 두 곳)

  // 장터동: 휘는 시장 골목에 다닥다닥 붙은 가게, 뒷골목 가게, 큰길가 약국·편의점·철물점
  row(MK, 2.5, 108, 188, ['shop'], { gap: 0.5, setMax: 0.5 });
  row(M2, 1.3, 140, 186, ['shop', 'shack', 'shop'], { gap: 1, setMax: 1, empty: 0.15 });
  bldg('shop', 0, 119.5, { left: 110, sprite: 'bld_conv', facility: 'conv', brand: 'A' });
  bldg('shop', 0, 119, { left: 138, sprite: 'bld_pharmacy', facility: 'pharmacy' });
  bldg('shop', 0, 119.5, { left: 160, sprite: 'bld_hardware', facility: 'hardware' });
  row(x => 121, 1, 143, 188, ['shop'], { gap: 1, setMax: 1.5, skip: [[158, 166]] });

  // 큰길: 멈춘 시내버스
  bldg('bus', 76, 128.5, { w: 12, d: 3, floors: 1, facility: 'bus', label: '멈춘 시내버스', noSprite: true });

  // 물안개동: 캠핑장 관리동·캠핑카, 강변공원 화장실·매점
  bldg('campoffice', 101, 146, { w: 8, d: 5, floors: 1, facility: 'campoffice', label: '캠핑장 관리동', noSprite: true });
  bldg('camper', 30, 156, { w: 6, d: 3, floors: 1, facility: 'camper', label: '캠핑카', noSprite: true });
  bldg('restroom', 126, 148, { w: 6, d: 4, floors: 1, facility: 'restroom', label: '공중화장실', noSprite: true });
  bldg('kiosk', 172, 146, { w: 5, d: 4, floors: 1, facility: 'kiosk', label: '공원 매점', noSprite: true });
  // 내 텐트 (튜토리얼에서는 버려진 텐트로 시작한다)
  const base = bldg('tent', 70, 150, { w: 4, d: 3, floors: 1, facility: 'base', label: '내 텐트', noSprite: true });

  // 가림막 너머: 공사가 멈춘 재개발 아파트 (멀리서 보이는 높은 덩어리. 들어갈 수 없다)
  for (const [cx, front] of [[124, 44], [152, 56], [180, 58]]) bldg('apt', cx, front, { w: 20, d: 8, floors: 6, noSprite: true, enter: false });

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
  for (const b of buildings.filter(b => ['campoffice', 'camper', 'bus', 'restroom', 'kiosk', 'church'].includes(b.facility) || b.label === '동네 슈퍼' || b === bath)) b.state = b.facility === 'bus' || b.facility === 'restroom' ? 'looted' : 'intact';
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
  add({ kind: 'flashlight', x: 337.6, y: 25.6, w: 0.8, h: 0.5, hgt: 0.3, solid: false, label: '손전등', color: '#d8c070', act: 'flashlight', actLabel: '손전등 줍기', iy: 25.9 });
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
  for (const s of stairs) {
    const lands = TER.map(([f]) => f(s.x0 + 1.5)).filter(c => c > s.y0 && c < s.y1).map(c => [c - 1.2, c + 1.2]);
    add({ kind: 'steps', x: s.x0, y: s.y0, w: s.x1 - s.x0, h: s.y1 - s.y0, hgt: 0.05, solid: false, landings: lands });
    let y = s.y0; // 난간: 골목과 만나는 층계참은 비운다
    for (const [a1, b1] of lands.concat([[s.y1, s.y1]])) {
      for (let yy = y; yy < a1 - 0.5; yy += 2.4) { const hh = Math.min(2.4, a1 - yy); add({ kind: 'rail', x: s.x0 - 0.2, y: yy, w: 0.2, h: hh, hgt: 1, solid: true }); add({ kind: 'rail', x: s.x1, y: yy, w: 0.2, h: hh, hgt: 1, solid: true }); }
      y = b1;
    }
  }
  for (const r of retains) add({ kind: 'retain', x: r.x, y: r.y, w: r.w, h: r.h, hgt: 0.6, solid: true });
  // 골목 끝 샛계단 (셋째 골목 끝 공터 → 골목길)
  add({ kind: 'steps', x: 86, y: Math.round(L3(87) + 1.2), w: 2.4, h: Math.round(GOL(87) - 2.5 - L3(87) - 1.2), hgt: 0.05, solid: false, landings: [] });
  // 집 앞 골목살이: 화분, 장독, 빨래, 연탄, 평상, LPG통, 볼록거울. 문 앞·계단은 비워 둔다
  const doorFree = (x, w, y) => !buildings.some(b => Math.abs(b.y + b.d - y) < 2.2 && Math.abs(b.x + b.w / 2 - (x + w / 2)) < 1.6 + w / 2) && !stairs.some(s => x + w > s.x0 - 0.8 && x < s.x1 + 0.8);
  let li = 0;
  for (const [f, x0, x1] of TER) for (let x = x0 + 1; x < x1 - 2; x += 3.1) {
    if (hash2(x * 3 | 0, f(0) | 0, 31) > 0.5) continue;
    const k = li % 6, w = [2.4, 1.4, 1, 2.6, 0.8, 0.6][k], y = Math.round((f(x + w / 2) + 0.2) * 4) / 4;
    if (!doorFree(x, w, y - 1.4)) continue;
    li++;
    if (k === 0) box('jars', x, y - 0.3, 2.4, 1.1, '장독대', { search: true, hgt: 0.8 });
    else if (k === 1) add({ kind: 'trace_laundry', x, y, w: 1.4, h: 0.8, hgt: 0.9, solid: false, trace: true });
    else if (k === 2) add({ kind: 'briquette', x, y, w: 1, h: 0.8, hgt: 0.8, solid: true, label: '연탄 더미' });
    else if (k === 3) add({ kind: 'pyeongsang', x, y: y - 0.4, w: 2.6, h: 1.6, hgt: 0.5, solid: false, label: '평상' });
    else if (k === 4) add({ kind: 'lpg', x, y, w: 0.8, h: 0.6, hgt: 1.1, solid: true, label: 'LPG 가스통' });
    else add({ kind: 'pot', x, y, w: 0.6, h: 0.5, hgt: 0.6, solid: false });
    x += w;
  }
  // 막다른 셋째 골목 끝 공터: 평상과 장독 (뒤질 거리)
  add({ kind: 'pyeongsang', x: 86.5, y: L3(86) - 2.6, w: 2.6, h: 1.6, hgt: 0.5, solid: false, label: '평상' });
  box('jars', 90, L3(90) - 1.2, 2.4, 1.1, '장독대', { search: true, hgt: 0.8 });
  add({ kind: 'mirror', x: 34.2, y: GOL(34) - 2.8, w: 0.3, h: 0.3, hgt: 2.6, solid: true, label: '볼록거울' });
  add({ kind: 'mirror', x: 63.6, y: L3(63) + 1.4, w: 0.3, h: 0.3, hgt: 2.6, solid: true, label: '볼록거울' });
  sign(28.6, 37, '계단마을 안내: 큰 계단 182칸 · 샛계단은 슈퍼 옆 · 마을버스는 꼭대기 회차장에서');
  car(86, 35.5, 'h');
  // 랜드마크: 언덕 위 교회 십자가 (어디서든 보인다), 목욕탕 굴뚝
  const ch = buildings.find(b => b.facility === 'church');
  add({ kind: 'cross', x: ch.x + ch.w - 1.6, y: ch.y + 0.4, w: 1, h: 0.6, hgt: 9, solid: true, label: '교회 첨탑' });
  add({ kind: 'chimney', x: bath.x + bath.w + 0.4, y: bath.y + 0.2, w: 1.4, h: 1.2, hgt: 11, solid: true, label: '목욕탕 굴뚝' });
  // 재개발 구역: 비스듬한 가림막 + 정문(막힘) + 경고판
  for (let i = 0; i + 1 < FENCE.length; i++) {
    const [ax, ay] = FENCE[i], [bx, by] = FENCE[i + 1];
    if (ax === bx) { for (let y = ay; y < by; y += 4) add({ kind: 'fence', x: ax + 0.2, y, w: 0.6, h: Math.min(4, by - y), hgt: 2.6, solid: true }); continue; }
    for (let x = ax; x < bx; x += 2) { const y = fenceY(x + 1); add({ kind: 'fence', x, y: Math.round(y * 2) / 2 - 0.3, w: 2, h: 0.6, hgt: 2.6, solid: true }); }
  }
  sign(146, 72.4, '재개발 정비구역 — 공사 중지. 관계자 외 출입 금지 (가림막 너머는 갈 수 없다)');
  box('container', 150, 64, 6, 2.6, '현장 사무실 컨테이너', { hgt: 2.6, color: '#7a6a4a' }); // 가림막 너머 (보이기만)
  box('toolbox', 152, 73.4, 1.4, 0.8, '공사장 공구함', { search: true, hgt: 0.8, color: '#a0742a' }); // 정문 앞에 버려진 공구함

  // 골목길: 마을버스 종점 표지, 전봇대 (골목을 따라 휜다)
  sign(97, GOL(97) - 2.9, '마을버스 02번 종점 ↑ 계단마을 꼭대기');
  for (const x of [20, 46, 72, 120, 146, 176]) add({ kind: 'pole', x, y: GOL(x) + 2.6, w: 0.3, h: 0.3, hgt: 7, solid: true });

  // 빌라 골목: 놀이터, 주차 칸, 텃밭, 수거함
  rect(59, 86, 12, 5, G.PLAZA); box('playground', 60, 86.4, 10, 4.2, '작은 놀이터', { solid: false, hgt: 1.8, color: '#a08a5a' });
  rect(53, 112, 13, 7, G.PARK); add({ kind: 'bench', x: 56, y: 116, w: 1.6, h: 0.6, hgt: 0.6, solid: true }); add({ kind: 'bench', x: 61, y: 116, w: 1.6, h: 0.6, hgt: 0.6, solid: true }); // 큰길가 쉼터
  rect(31, 101, 6, 4, G.FIELD); box('scarecrow', 33, 101.3, 0.8, 0.8, '허수아비', { hgt: 1.8, color: '#a08a5a' }); // 골목 텃밭
  yards.forEach((yd, i) => { // 비운 터마다 다른 살림
    const x = yd.x0 + 0.5, y = yd.y - 2.6, k = i % 5;
    if (yd.y > 82 && k < 2) car(x, y + 0.4, 'h');
    else if (k === 2) box('jars', x + 1, y + 0.6, 2.4, 1.1, '장독대', { search: true, hgt: 0.8 });
    else if (k === 3) add({ kind: 'pyeongsang', x: x + 1, y, w: 2.6, h: 1.6, hgt: 0.5, solid: false, label: '평상' });
    else { rect(x | 0, (y | 0) - 1, 4, 3, G.FIELD, g => g === G.LOT); }
  });
  box('scooter', 48, V1(48) + 0.4, 1.6, 0.6, '스쿠터', { search: true, hgt: 0.9, color: '#8a4a3a' });
  box('scooter', 74, V2(74) + 0.3, 1.6, 0.6, '스쿠터', { search: true, hgt: 0.9, color: '#4a6a8a' });
  for (const [x, f] of [[57, V1], [20, V2], [92, V1]]) box('clothesbin', x - 0.5, f(x) + 1.6, 1, 0.8, null, { search: true });
  for (const [x, f] of [[40, V2], [86, V1], [26, V1]]) box('recyclebin', x, f(x) + 1.6, 1.2, 0.8, null, { search: true });
  add({ kind: 'mirror', x: 50.8, y: V1(51) - 1.8, w: 0.3, h: 0.3, hgt: 2.6, solid: true, label: '볼록거울' });

  // 장터동: 휘는 시장 골목 가운데 노점 (엇갈려 놓였다), 공영주차장, 뒷골목
  for (let x = 110, i = 0; x < 186; x += 4.2, i++) {
    if (x > 148 && x < 154) continue; // 뒷골목 들어가는 자리
    if (buildings.some(b => b.kind === 'shop' && Math.abs(b.y + b.d - (MK(x) - 2.5)) < 1.6 && Math.abs(b.x + b.w / 2 - (x + 1.2)) < 2.4)) continue; // 가게 문 앞은 비운다
    add({ kind: 'stall', x, y: MK(x + 1.2) - 0.8 + (i % 2 ? 0.6 : -0.3), w: 2.4, h: 1.6, hgt: 1.6, solid: true, label: '노점', searchable: hash2(i, 1, 5) < 0.5, tone: i % 2 });
  }
  sign(106.5, MK(106) - 2.8, '하나전통시장 →  (지붕 덮인 골목 · 노점 46곳)');
  for (let i = 0; i < 6; i++) if (i !== 2) car(113 + i * 3.8, i % 2 ? 108.5 : 102, 'v');
  sign(112, 112.6, '공영주차장 — 2시간 무료');
  for (const [x, y] of [[156, M2(156) + 1.4], [176, M2(176) + 1.4], [182, MK(182) + 3.1]]) box('recyclebin', x, y, 1.2, 0.8, null, { search: true });
  add({ kind: 'busstop', x: 138, y: 131.3, w: 3, h: 1, hgt: 2.4, solid: true });

  // 큰길: 건널목, 멈춘 차, 동쪽 고가 붕괴, 서쪽 터널
  for (const x of [52.5, 143]) add({ kind: 'crosswalk', x, y: BIG_ROAD.y0, w: 4, h: 8, hgt: 0.02, solid: false });
  for (const [x, y, dir] of [[24, 123.5, 'h'], [100, 125, 'h'], [118, 126, 'h'], [166, 123.4, 'h'], [176, 126.5, 'h'], [40, GOL(40) - 1, 'h'], [128, GOL(128) + 0.2, 'h'], [101.5, 88, 'v']]) car(x, y, dir);
  for (let y = 72; y < 166; y += 5) add({ kind: 'rubble', x: 189.5 + (y % 3) * 0.7, y, w: 5, h: 4.5, hgt: 2.5, solid: true });
  for (const y of [123.5, 127]) add({ kind: 'wreck', x: 181, y, w: 4, h: 2.4, hgt: 1.3, solid: true, color: '#2d2a27' });
  add({ kind: 'barrier', x: 176, y: 121.5, w: 0.6, h: 9, hgt: 1, solid: true, label: '바리케이드' });
  sign(174, 120.4, '통행 금지 — 고가도로 붕괴 위험');
  const tunnels = [{ x: 6, y: 126, side: 'W' }];
  for (const t of tunnels) add({ kind: 'rubble', x: t.x - 2, y: t.y - 5, w: 4, h: 10, hgt: 2.5, solid: true });

  // 물안개동: 캠핑장
  sign(62, 145.5, '강변 캠핑장 안내도: → 관리동 (매점 · 낚시 대여) / ↓ 강변도로 · 막힌 다리 / ↑ 큰길 건너 빌라 골목');
  box('camptent', 38, 138, 3.5, 2.5, '버려진 텐트', { search: true, solid: false, color: '#5a7a6a', hgt: 1.8 });
  box('camptent', 48, 150, 3.5, 2.5, '버려진 텐트', { search: true, solid: false, color: '#7a6a4a', hgt: 1.8 });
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
  [[50, L1(50) + 0.2], [22, V1(22) + 0.4], [78, V2(78) + 0.4], [36, 121], [168, 121], [92, L2(92) + 0.2], [126, MK(126) + 1.4], [112, 140]].forEach(([x, y], i) => {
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
    if (g === G.SIDEWALK && !stairs.some(s => x >= s.x0 - 1 && x < s.x1 + 1)) { if (r < 0.08 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true }); else if (r < 0.12 && !occupied(x, y, 1, 1)) add({ kind: 'pole', x: x + 0.35, y: y + 0.35, w: 0.3, h: 0.3, hgt: 7, solid: true }); }
    else if (g === G.GRASS || g === G.PARK) {
      const hill = y < 38 && x < 108, grove = hash2(x >> 3, y >> 3, 77); // 뒷산: 숲과 빈터가 뭉쳐 있다
      const dense = hill ? (grove > 0.62 ? 0.3 : grove < 0.3 ? 0.015 : 0.07) : 0.035;
      if (r < dense && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true });
      else if (r < dense + 0.1) add({ kind: 'weeds', x, y, w: 1.4, h: 0.8, hgt: 0.7, solid: false });
      else if (g === G.PARK && r > 0.985 && !occupied(x, y, 2, 1)) add({ kind: 'bench', x, y, w: 1.6, h: 0.6, hgt: 0.6, solid: true });
    } else if (g === G.LOT && y >= 38 && y < 82 && x < 98) { if (r < 0.02 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true }); else if (r < 0.1) add({ kind: 'weeds', x, y, w: 1.4, h: 0.8, hgt: 0.7, solid: false }); } // 계단마을 마당
    else if (g === G.LOT && y >= 82 && y < 120 && r < 0.03 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true }); // 빌라 마당 나무
    else if (g === G.LOT && x > 106 && y < fenceY(x) && r < 0.05) add({ kind: r < 0.025 ? 'weeds' : 'leaves', x, y, w: 1.4, h: 0.8, hgt: 0.3, solid: false }); // 공사장 잡초
    else if (g === G.ALLEY) { if (r < 0.012 && !occupied(x, y, 2, 1)) add({ kind: 'bike', x, y, w: 1.6, h: 0.5, hgt: 0.9, solid: false }); }
    if ((g === G.ASPHALT || g === G.SIDEWALK || g === G.ALLEY || g === G.PLAZA) && r > 0.975) add({ kind: r > 0.9875 ? 'leaves' : 'weeds', x, y, w: 1.2, h: 0.7, hgt: 0.3, solid: false });
  }

  const start = { x: base.x + base.w / 2, y: base.y + base.d + 1.2 };
  const rooms = addInteriorRooms({ rect, add, G }); // 건물 안 (동쪽 숲 속 방 틀)
  const map = { W, H, ground, regions, buildings, props, start, base, startRegion: regions[4], riverY, bridges, tunnels, G, fixed: true, lab: LAB, rooms, campSpots,
    town: { x0: 0, y0: 0, x1: TW, y1: TH }, stairs, bigRoad: BIG_ROAD };
  buildCollision(map);
  map.valid = validate(map);
  map.seed = seed; map.genTries = 0;
  return map;
}

function onStairs(map, x, y) { return (map.stairs || []).find(s => x >= s.x0 - 0.3 && x <= s.x1 + 0.3 && y >= s.y0 && y <= s.y1) || null; }
