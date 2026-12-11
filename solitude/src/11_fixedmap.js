// 고정 맵 (2026-12-11 전면 개편): 하늘산(남산 모티브)의 연구소에서 내려와 도시로.
// 산은 작게(북서쪽 모퉁이), 도시가 주 무대. 길은 바둑판이 아니라 지형을 따라 휘거나 비스듬하다.
//   하늘산: 연구소 · 송신탑 · 약수터 · 등산로 → 긴 계단
//   비탈마을: 산자락 등고선을 따라 휘는 골목 둘 (첫 빈집 = 튜토리얼 캠프)
//   산기슭 순환로: 서쪽 침수 지하차도에서 북동쪽까지 크게 휘는 찻길
//   중앙대로: 순환로에서 남쪽 개천까지 비스듬히 내려가는 12m 대로 (양옆 빌딩·상가·소방서)
//   시장골목: 순환로에서 대로 쪽으로 사선으로 내려가는 지붕 덮인 골목
//   빌라촌 · 근린공원 · 개천(물) · 경계: 침수 지하차도(서) · 무너진 고가(동) · 버스가 엉킨 다리(남)
// 바닥 그림은 타일이 아니라 길 선(벡터)으로 그린다: 곡선·사선 길이 계단처럼 깨지지 않게 (30_render.js drawVecGround).
const FIXED = { W: 360, H: 240, townW: 296, townH: 228 };
// 연구소 내부(시작 방): 동쪽 숲 너머 따로 막힌 방. 비상구로 나가면 하늘산 연구소 철문 앞으로 옮겨진다
const LAB = { x0: 326, y0: 14, x1: 354, y1: 34, start: { x: 331.2, y: 21.5 }, exitTo: { x: 30, y: 21.8 }, outDoor: { x: 28.4, y: 19.2, w: 3.2, h: 1.2 } };
const CODE_PROPS = new Set(['steps', 'retain', 'rail', 'fence', 'crosswalk', 'barrier', 'stall', 'jars', 'pyeongsang', 'briquette', 'mirror', 'lpg', 'awning', 'unitdoor', 'cross', 'chimney']);

// Catmull-Rom 곡선으로 촘촘한 점 목록
function smoothPts(pts, n = 10) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push(pts[pts.length - 1].slice()); return out;
}
// 곡선 위 x에서의 y (x 방향으로 지나가는 길)
function curveY(sp, x) {
  if (x <= sp[0][0]) return sp[0][1];
  for (let i = 0; i + 1 < sp.length; i++) { const a = sp[i], b = sp[i + 1]; if (x >= a[0] && x <= b[0]) return b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
  return sp[sp.length - 1][1];
}
function curveX(sp, y) { // y 방향으로 지나가는 길
  if (y <= sp[0][1]) return sp[0][0];
  for (let i = 0; i + 1 < sp.length; i++) { const a = sp[i], b = sp[i + 1]; if (y >= a[1] && y <= b[1]) return b[1] === a[1] ? a[0] : a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); }
  return sp[sp.length - 1][0];
}
function distToCurve(sp, x, y) {
  let best = 1e9;
  for (let i = 0; i + 1 < sp.length; i++) {
    const [ax, ay] = sp[i], [bx, by] = sp[i + 1], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
    const d = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (d < best) best = d;
  }
  return best;
}

// 길 목록. style: road(아스팔트+차선) · lane(시멘트 골목) · market(지붕 덮인 시장 바닥) · trail(흙길) · walk(개천 산책로)
const CITY_ROADS = {
  ring:   { name: '산기슭 순환로', style: 'road', w: 7, sw: 2.5, center: 'yellow', pts: [[-6, 126], [30, 123], [70, 116], [104, 104], [134, 89], [164, 73], [204, 61], [250, 55], [302, 53]] },
  blvd:   { name: '중앙대로', style: 'road', w: 12, sw: 3, center: 'yellow2', lanes: true, vertical: true, pts: [[150, 82], [157, 120], [165, 158], [172, 196], [178, 236]] },
  ave:    { name: '하나로', style: 'road', w: 8, sw: 2.5, center: 'yellow', pts: [[-6, 167], [60, 164], [120, 161], [166, 158], [230, 154], [302, 151]] },
  side:   { name: '은행나무길', style: 'road', w: 6, sw: 2, center: 'white', vertical: true, pts: [[259, 54], [246, 88], [232, 120], [226, 154]] },
  laneA:  { name: '비탈 윗골목', style: 'lane', w: 3.6, sw: 0, pts: [[4, 84], [30, 82], [56, 77], [80, 70], [102, 59], [120, 47]] },
  laneB:  { name: '비탈 아랫골목', style: 'lane', w: 3.6, sw: 0, pts: [[4, 104], [34, 101], [62, 96], [90, 88], [118, 77], [142, 66], [160, 67]] },
  villa:  { name: '빌라 골목', style: 'lane', w: 4, sw: 0, pts: [[4, 145], [40, 143], [78, 140], [108, 137]] },
  market: { name: '시장골목', style: 'market', w: 4.4, sw: 0, vertical: true, pts: [[100, 108], [110, 122], [121, 138], [131, 150], [137, 160]] },
  south:  { name: '개천 윗골목', style: 'lane', w: 4, sw: 0, pts: [[4, 189], [50, 187], [100, 189], [140, 192], [172, 193]] },
  trail:  { name: '등산로', style: 'trail', w: 2.4, sw: 0, pts: [[30, 22], [24, 30], [19, 38], [22, 46], [34, 51], [48, 53], [58, 54]] },
  trail2: { name: '전망대 길', style: 'trail', w: 2.2, sw: 0, pts: [[33, 22], [44, 20], [56, 19], [66, 22]] },
};
const STREAM = { name: '하나천', y: x => 207 + 2.4 * Math.sin(x * 0.025 + 0.6), half: 3.6, walk: 3 };
const MOUNT_FOOT = [[-4, 72], [30, 70], [56, 66], [80, 58], [100, 47], [118, 34], [132, 18], [142, -4]];

function buildFixedMap(seed) {
  const { W, H } = FIXED, TW = FIXED.townW, TH = FIXED.townH, R = makeRng(20261211); // 배치는 늘 같다 (물건 내용만 판마다 seed로)
  const ground = new Uint8Array(W * H);
  const idx = (x, y) => y * W + x;
  const setG = (x, y, g) => { if (x >= 0 && y >= 0 && x < W && y < H) ground[idx(x, y)] = g; };
  const getG = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? ground[idx(x, y)] : G.FOREST);
  const rect = (x0, y0, w, h, g, onlyIf) => {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.ceil(y0 + h)); y++)
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x0 + w)); x++)
        if (!onlyIf || onlyIf(ground[idx(x, y)])) ground[idx(x, y)] = g;
  };
  const roads = {};
  for (const [k, r] of Object.entries(CITY_ROADS)) roads[k] = { ...r, key: k, sp: smoothPts(r.pts) };
  const footSp = smoothPts(MOUNT_FOOT);
  const footY = x => curveY(footSp, x);
  const rY = (k, x) => curveY(roads[k].sp, x), rX = (k, y) => curveX(roads[k].sp, y);
  const edgeTop = (k, x) => rY(k, x) - roads[k].w / 2 - roads[k].sw; // 길 윗변(보도 포함)

  // 1. 바탕: 숲 속의 도시. 기본 바닥은 포장된 마당(도시는 거의 다 포장)
  rect(0, 0, W, H, G.FOREST);
  rect(2, 3, TW - 4, TH - 3, G.PLAZA);
  // 하늘산: 산자락 위는 풀밭(나무가 많다). 산 바깥 테두리는 숲
  for (let x = 0; x < 150; x++) { const f = footY(x + 0.5); for (let y = 3; y < f; y++) setG(x, y, G.GRASS); }
  // 동북 언덕(순환로 위): 숲 가장자리의 풀밭
  for (let x = 140; x < TW - 2; x++) { const t = edgeTop('ring', x + 0.5); for (let y = 3; y < t - 1; y++) setG(x, y, y < t - 16 + 4 * Math.sin(x * 0.11) ? G.FOREST : G.GRASS); }
  // 비탈마을 마당은 시멘트
  for (let x = 2; x < 170; x++) { const f = footY(x + 0.5), t = edgeTop('ring', x + 0.5); for (let y = Math.ceil(f); y < t; y++) if (getG(x, y) === G.PLAZA) setG(x, y, G.ALLEY); }
  // 근린공원(남동): 잔디
  for (let y = 166; y < 199; y++) for (let x = 186; x < 290; x++) if (y > rY('ave', x) + 7 && y < STREAM.y(x) - STREAM.half - STREAM.walk - 1) setG(x, y, G.PARK);
  // 개천: 물 + 양쪽 산책로. 그 남쪽은 숲(방음벽)
  for (let x = 0; x < TW; x++) {
    const c = STREAM.y(x + 0.5);
    for (let y = Math.floor(c - 12); y < H; y++) {
      const d = y + 0.5 - c;
      if (Math.abs(d) <= STREAM.half) setG(x, y, G.WATER);
      else if (Math.abs(d) <= STREAM.half + STREAM.walk) setG(x, y, G.BANK);
      else if (d > STREAM.half + STREAM.walk) setG(x, y, d < STREAM.half + STREAM.walk + 2 ? G.GRASS : G.FOREST);
    }
  }
  // 동쪽 끝: 무너진 고가도로 잔해 (지나갈 수 없다)
  for (let y = 40; y < 200; y++) for (let x = TW - 6; x < TW - 2; x++) setG(x, y, G.RUBBLE);
  // 서쪽 끝 경계
  rect(0, 0, 2, H, G.FOREST);
  rect(LAB.x0, LAB.y0, LAB.x1 - LAB.x0, LAB.y1 - LAB.y0, G.SIDEWALK); // 연구소 바닥 (빠지면 연구소 안이 통째로 막힌다)

  // 2. 길 (바닥 종류만. 그림은 벡터로 따로 그린다)
  const paint = (r) => {
    const half = r.w / 2, outer = half + r.sw;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of r.sp) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    for (let y = Math.max(0, Math.floor(y0 - outer - 1)); y <= Math.min(H - 1, y1 + outer + 1); y++)
      for (let x = Math.max(0, Math.floor(x0 - outer - 1)); x <= Math.min(W - 1, x1 + outer + 1); x++) {
        const g0 = getG(x, y); if (g0 === G.FOREST || g0 === G.RUBBLE) { if (!(r.style === 'road' && (x < 3))) continue; }
        const d = distToCurve(r.sp, x + 0.5, y + 0.5);
        if (d <= half) setG(x, y, r.style === 'road' ? G.ASPHALT : r.style === 'trail' ? G.LOT : r.style === 'market' ? G.SIDEWALK : G.ALLEY);
        else if (d <= outer && g0 !== G.ASPHALT) setG(x, y, G.SIDEWALK);
      }
  };
  // 산길·골목 먼저, 찻길이 위에 덮이게
  for (const k of ['trail', 'trail2', 'laneA', 'laneB', 'villa', 'south', 'market', 'side', 'ave', 'ring', 'blvd']) paint(roads[k]);
  // 다리: 대로가 개천을 건너는 곳(남쪽 경계, 버스가 엉켜 막혀 있다) · 공원 앞 보행교
  const bridges = [];
  { const bx = rX('blvd', 207); for (let y = 196; y < 222; y++) for (let x = Math.floor(bx - 8); x < bx + 8; x++) setG(x, y, G.BRIDGE); bridges.push({ x: bx, y0: 199, y1: 216, blocked: true }); }
  for (const fx of [60, 236]) { const c = STREAM.y(fx); for (let y = Math.floor(c - STREAM.half - 1); y <= c + STREAM.half + 1; y++) for (let x = fx - 1; x < fx + 2; x++) setG(x, y, G.BRIDGE); }
  // 개천으로 내려가는 계단 자리(산책로 ↔ 개천 윗골목): 바닥은 보도
  for (const sx of [30, 110, 150]) { const c = STREAM.y(sx); for (let y = Math.floor(rY('south', sx) + 2); y < c - STREAM.half - STREAM.walk + 1; y++) for (let x = sx - 1; x < sx + 2; x++) setG(x, y, G.SIDEWALK); }

  // 계단: 산 → 윗골목 → 아랫골목 → 순환로 (걷는 속도가 느려지고 카메라가 물러난다)
  const stairs = [];
  const stair = (x0, x1, ya, yb, main) => { stairs.push({ x0, x1, y0: ya, y1: yb, main }); rect(x0, ya, x1 - x0, yb - ya, G.SIDEWALK); };
  stair(57, 61, 55, Math.floor(rY('laneA', 59) - 1.8), true);
  stair(60.5, 63.5, Math.ceil(rY('laneA', 62) + 1.8), Math.floor(rY('laneB', 62) - 1.8));
  stair(62.5, 65.5, Math.ceil(rY('laneB', 64) + 1.8), Math.floor(edgeTop('ring', 64)));

  // 3. 동(영역): 들어서면 이름이 뜬다
  const regions = [
    { dong: 'haneulsan', x0: 2, y0: 3, x1: 140, y1: 60 },
    { dong: 'bital', x0: 2, y0: 60, x1: 150, y1: 120 },
    { dong: 'villachon', x0: 2, y0: 120, x1: 118, y1: 176 },
    { dong: 'sijang', x0: 92, y0: 100, x1: 150, y1: 162 },
    { dong: 'jungang', x0: 150, y0: 60, x1: 292, y1: 162 },
    { dong: 'gaecheon', x0: 2, y0: 176, x1: 186, y1: 226 },
    { dong: 'gongwon', x0: 186, y0: 162, x1: 292, y1: 226 },
  ];
  regions.forEach((r, i) => { r.id = i + 1; r.name = DONGS[r.dong].name; });
  const OUTSIDE = { dong: 'haneulsan', id: 0 };
  const regionAt = (x, y) => regions.find(r => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1) || OUTSIDE;

  // 4. 건물: 그림 크기대로. 정면(아래 가장자리) 가운데를 (cx, front)에 맞춘다
  const buildings = [], props = [];
  const OPEN = new Set([G.PLAZA, G.ALLEY, G.GRASS, G.PARK, G.LOT]);
  const sizeOf = (sprite) => (typeof ASSET_DATA !== 'undefined' && ASSET_DATA[sprite]) ? spriteSize(sprite) : { w: 8, d: 3 };
  const fits = (x, y, w, d) => {
    for (let yy = Math.floor(y); yy < Math.ceil(y + d); yy++) for (let xx = Math.floor(x); xx < Math.ceil(x + w); xx++) if (!OPEN.has(getG(xx, yy))) return false;
    if (stairs.some(s => x < s.x1 + 0.5 && s.x0 - 0.5 < x + w && y < s.y1 && s.y0 < y + d)) return false;
    return !buildings.some(b => x < b.x + b.w + 0.4 && b.x - 0.4 < x + w && y < b.y + b.d + 0.4 && b.y - 0.4 < y + d);
  };
  // spec: { sprite, kind, facility, room, label, enter, floors, state }
  function bldg(spec, cx, front, force) {
    const { w, d } = sizeOf(spec.sprite);
    let x = Math.round((cx - w / 2) * 2) / 2, y = Math.round((front - d) * 2) / 2;
    if (!force && !fits(x, y, w, d)) {
      if (!spec.near) return null; // 줄 세우기(row)는 자리가 없으면 건너뛴다. 꼭 있어야 할 건물은 근처를 찾아본다
      let ok = false;
      for (let r = 1; r <= 16 && !ok; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, -r / 2], [r, -r / 2], [-r, -r / 2], [0, r / 2], [r, r / 2], [-r, r / 2]]) if (fits(x + dx, y + dy, w, d)) { x += dx; y += dy; ok = true; break; }
      if (!ok) { (FIXED.missed || (FIXED.missed = [])).push(spec.sprite + '@' + cx + ',' + front); return null; }
    }
    const r = regionAt(cx, front - 1);
    const b = { x, y, w, d, kind: spec.kind, floors: spec.floors || 2, dong: r.dong, region: r.id, enterable: spec.enter !== false, state: spec.state || null,
      facility: spec.facility || null, sprite: spec.sprite, label: spec.label || null };
    if (spec.room) b.roomType = spec.room;
    if (spec.brand) b.brand = spec.brand;
    buildings.push(b); return b;
  }
  const S = {
    conv: { sprite: 'cb_conv', kind: 'shop', facility: 'conv', brand: 'A' },
    pharmacy: { sprite: 'cb_pharmacy', kind: 'shop', facility: 'pharmacy' },
    hardware: { sprite: 'cb_hardware', kind: 'shop', facility: 'hardware' },
    cafe: { sprite: 'cb_cafe', kind: 'cafe', facility: 'cafe', room: 'cafe' },
    restaurant: { sprite: 'cb_restaurant', kind: 'restaurant', facility: 'restaurant', room: 'restaurant' },
    villa_red: { sprite: 'cb_villa_red', kind: 'villa', room: 'villa', floors: 4 },
    villa_beige: { sprite: 'cb_villa_beige', kind: 'villa', room: 'villa', floors: 3 },
    house_gate: { sprite: 'cb_house_gate', kind: 'house', room: 'house2' },
    house_stone: { sprite: 'cb_house_stone', kind: 'house', room: 'house2' },
    house_small: { sprite: 'cb_house_small', kind: 'shack', room: 'oldhouse', floors: 1 },
    commercial: { sprite: 'cb_commercial', kind: 'tower', floors: 5 },
    office: { sprite: 'cb_office', kind: 'tower', floors: 8 },
    firestation: { sprite: 'cb_firestation', kind: 'shop', facility: 'firestation', state: 'shuttered' },
    mart: { sprite: 'cb_mart', kind: 'mart', facility: 'mart' },
    church: { sprite: 'cb_church', kind: 'church', facility: 'church', room: 'church' },
    subway: { sprite: 'cb_subway', kind: 'subway', enter: false, label: null },
    lab: { sprite: 'cb_lab', kind: 'lab', enter: false },
    tower: { sprite: 'cb_tower', kind: 'landmark', enter: false },
    // 2026-12-11 추가: 높은 건물·새 시설·집 모양
    apt_tower: { sprite: 'cb_apt_tower', kind: 'apt', floors: 15 },
    apt_low: { sprite: 'cb_apt_low', kind: 'apt', floors: 5 },
    glass_tower: { sprite: 'cb_glass_tower', kind: 'tower', floors: 20 },
    hospital: { sprite: 'cb_hospital', kind: 'hospital', facility: 'hospital' },
    bank: { sprite: 'cb_bank', kind: 'shop', facility: 'bank' },
    school: { sprite: 'cb_school', kind: 'school', facility: 'school' },
    gas: { sprite: 'cb_gas', kind: 'shop', facility: 'gas' },
    police: { sprite: 'cb_police', kind: 'shop', facility: 'police' },
    post: { sprite: 'cb_post', kind: 'shop', facility: 'post' },
    center: { sprite: 'cb_center', kind: 'shop', facility: 'center' },
    bakery: { sprite: 'cb_bakery', kind: 'shop', facility: 'bakery' },
    conv2: { sprite: 'cb_conv2', kind: 'shop', facility: 'conv', brand: 'B' },
    shophouse_grey: { sprite: 'cb_shophouse_grey', kind: 'villa', room: 'villa', floors: 4 },
    shophouse_red: { sprite: 'cb_shophouse_red', kind: 'villa', room: 'villa', floors: 4 },
    villa_white: { sprite: 'cb_villa_white', kind: 'villa', room: 'villa', floors: 5 },
    hanok: { sprite: 'cb_hanok', kind: 'house', room: 'homeC', floors: 1 },
  };
  // 길 윗변을 따라 늘어놓는다. 물러앉음·틈은 집마다 다르게. skip: 비워 둘 x 구간
  let mixI = 0;
  function row(k, x0, x1, kinds, opt = {}) {
    let x = x0;
    while (x < x1) {
      if ((opt.skip || []).some(([a, b]) => x + 2 > a && x < b)) { x += 1; continue; }
      const spec = S[kinds[mixI % kinds.length]], { w } = sizeOf(spec.sprite); mixI++;
      if (x + w > x1) break;
      const h = hash2(mixI, x | 0, 909), sb = opt.set != null ? opt.set : 0.5 + Math.round(h * 4) / 2;
      const front = Math.min(edgeTop(k, x + 0.3), edgeTop(k, x + w / 2), edgeTop(k, x + w - 0.3)) - sb;
      const b = bldg(spec, x + w / 2, front);
      if (b) { if (opt.facility) b.facility = opt.facility; x = b.x + b.w + (opt.gap != null ? opt.gap : 1.5 + Math.round(h * 6) / 2); }
      else x += 1;
    }
  }

  // 하늘산: 연구소(철문), 송신탑
  const lab = bldg({ ...S.lab, near: 1 }, 30, 19.6, true);
  const tower = bldg({ ...S.tower, near: 1 }, 66, 20, true);
  // 비탈마을: 첫 빈집(튜토리얼)은 큰 계단 바로 아래 윗골목
  const firstHouse = bldg({ ...S.house_gate, room: 'home' }, 68, edgeTop('laneA', 68) - 0.5, true); // 첫 집은 한 칸짜리(침대가 바로 보인다)
  firstHouse.state = 'intact'; firstHouse.first = true;
  row('laneA', 4, 54, ['house_small', 'house_stone', 'house_small', 'villa_beige']);
  row('laneA', 74, 118, ['house_small', 'house_stone', 'house_small']);
  row('laneB', 4, 56, ['villa_beige', 'house_small', 'house_gate', 'house_small']);
  row('laneB', 68, 150, ['house_stone', 'house_small', 'villa_red', 'house_small', 'house_gate']);
  // 순환로 윗변: 동네 편의점 · 식당 · 집
  bldg({ ...S.conv, near: 1 }, 92, edgeTop('ring', 92) - 0.5);
  bldg({ ...S.restaurant, near: 1 }, 40, edgeTop('ring', 40) - 0.5);
  row('ring', 4, 30, ['house_small', 'villa_beige']);
  row('ring', 48, 82, ['house_stone', 'house_small'], { skip: [[60, 68]] });
  // 동북 언덕: 교회 (첨탑이 멀리서 보인다)
  const church = bldg({ ...S.church, near: 1 }, 206, edgeTop('ring', 206) - 0.5);
  // 빌라촌 (순환로 ~ 하나로 사이)
  row('villa', 4, 104, ['villa_red', 'villa_beige', 'house_small', 'villa_red', 'house_stone', 'villa_beige']);
  row('ave', 4, 96, ['villa_beige', 'house_small', 'villa_red', 'restaurant', 'villa_beige'], { skip: [[56, 64]] });
  // 시장골목: 사선 골목 양옆 가게 (정면은 아래쪽)
  const mk = [['hardware', 108, 0], ['restaurant', 119, 1], ['cafe', 128, 1], ['house_small', 100, 0]];
  for (const [n, yy, side] of [['hardware', 128, 1], ['restaurant', 116, 0], ['house_small', 146, 0], ['cafe', 140, 1]]) {
    const cx = rX('market', yy) + (side ? 1 : -1) * (sizeOf(S[n].sprite).w / 2 + 3); bldg({ ...S[n], near: 1 }, cx, yy + 2);
  }
  // 중앙대로 서쪽(시장 쪽)·동쪽: 상가 빌딩, 약국, 카페, 오피스, 소방서
  bldg({ ...S.commercial, near: 1 }, rX('blvd', 108) - 15, 108);
  bldg({ ...S.pharmacy, near: 1 }, rX('blvd', 132) - 12, 132);
  bldg({ ...S.cafe, near: 1 }, rX('blvd', 150) - 13, 150);
  bldg({ ...S.office, near: 1 }, rX('blvd', 96) + 16, 96);
  bldg({ ...S.commercial, near: 1 }, rX('blvd', 122) + 16, 122);
  bldg({ ...S.firestation, near: 1 }, rX('blvd', 148) + 16, 148);
  bldg({ ...S.restaurant, near: 1 }, rX('blvd', 84) + 14, 79);
  // 은행나무길 양옆
  bldg({ ...S.cafe, near: 1 }, 212, 80); bldg({ ...S.villa_red, near: 1 }, 268, 92); bldg({ ...S.office, near: 1 }, 256, 118); bldg({ ...S.conv, near: 1 }, 214, 104); bldg({ ...S.villa_beige, near: 1 }, 272, 136); bldg({ ...S.commercial, near: 1 }, 210, 138);
  // 하나로 남쪽 줄 (개천 윗골목 위): 마트, 빌라, 지하철 입구(대로·하나로 교차로)
  const subway = bldg({ ...S.subway, near: 1 }, rX('blvd', 170) + 14, 170);
  bldg({ ...S.mart, near: 1 }, 120, edgeTop('south', 120) - 1);
  row('south', 4, 100, ['villa_red', 'house_small', 'villa_beige', 'house_stone', 'restaurant', 'villa_red'], { skip: [[24, 36]] });
  row('south', 140, 160, ['house_small']);
  bldg({ ...S.pharmacy, near: 1 }, rX('blvd', 186) - 12, 184);
  bldg({ ...S.commercial, near: 1 }, rX('blvd', 186) + 16, 186);

  // ---- 2026-12-11: 도시 채우기 ----
  // 새 시설 (한 곳씩): 큰길가에 둔다
  bldg({ ...S.hospital, near: 1 }, rX('blvd', 118) + 34, 118);
  bldg({ ...S.bank, near: 1 }, rX('blvd', 104) - 30, 106);
  bldg({ ...S.post, near: 1 }, 236, rY('ave', 236) - 6);
  bldg({ ...S.police, near: 1 }, rX('blvd', 160) - 14, rY('ave', 140) - 6);
  bldg({ ...S.center, near: 1 }, 40, rY('villa', 40) - 3);
  bldg({ ...S.school, near: 1 }, 60, edgeTop('south', 60) - 1);
  bldg({ ...S.gas, near: 1 }, 186, edgeTop('ring', 186) - 0.5);
  bldg({ ...S.conv2, near: 1 }, 76, rY('ave', 76) - 6);
  bldg({ ...S.conv2, near: 1 }, 250, edgeTop('ring', 250) - 0.5);
  bldg({ ...S.bakery, near: 1 }, rX('market', 132) - 8, 134);
  bldg({ ...S.pharmacy, near: 1 }, 30, rY('ave', 30) - 6);
  // 산자락의 높은 아파트 · 중앙동 빌딩숲: 송신탑에서 내려다보면 도시가 솟아 있다
  for (const [n, cx, fy] of [['apt_tower', 128, 70], ['apt_tower', 142, 62], ['apt_tower', 112, 80], ['glass_tower', 176, 80], ['glass_tower', 196, 98], ['apt_tower', 224, 76],
    ['apt_tower', 240, 104], ['glass_tower', 190, 122], ['office', 214, 120], ['apt_tower', 280, 80], ['glass_tower', 262, 132], ['apt_low', 30, 196], ['apt_low', 150, 140]]) bldg({ ...S[n], near: 1 }, cx, fy);
  // 동네마다 남은 빈터를 줄지어 채운다 (앞 3m는 골목으로 비워 둔다)
  const artTop = (spr, y, d) => { const m = typeof ASSET_DATA !== 'undefined' && ASSET_DATA[spr] ? ASSET_DATA[spr].meta : null; return m ? y + d - m.h / CONFIG.ppm : y - 3; }; // 그림의 꼭대기 (지붕이 남의 문을 가리지 않게)
  const fillOK = (x, y, w, d, spr) => {
    if (!fits(x, y, w, d)) return false;
    const top = artTop(spr, y, d);
    const ov = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;
    if (buildings.some(b => (ov(x, x + w, b.x + b.w * 0.25, b.x + b.w * 0.75) && top < b.y + b.d + 2.5 && y + d > b.y + b.d) // 내 지붕이 남의 문 앞을 가린다
      || (ov(b.x, b.x + b.w, x + w * 0.25, x + w * 0.75) && b.y > y + d - 0.5 && artTop(b.sprite, b.y, b.d) < y + d + 2.5))) return false; // 남의 지붕이 내 문 앞을 가린다
    for (let yy = Math.floor(y + d); yy < y + d + 2.5; yy++) for (let xx = Math.floor(x + w * 0.3); xx < x + w * 0.7; xx++) if (!OPEN.has(getG(xx, yy)) && getG(xx, yy) !== G.SIDEWALK) return false; // 문 앞은 걸어 다닐 수 있게
    return !buildings.some(b => (x < b.x + b.w && b.x < x + w && y < b.y + b.d + 3 && b.y < y + d + 3)); // 앞뒤 3m 골목
  };
  const FILL = [
    { r: [4, 62, 146, 120], g: [G.ALLEY], kinds: ['house_small', 'hanok', 'house_stone', 'villa_white', 'house_small', 'shophouse_grey', 'villa_beige'] },
    { r: [4, 120, 118, 176], g: [G.PLAZA, G.ALLEY], kinds: ['villa_red', 'villa_white', 'shophouse_red', 'villa_beige', 'shophouse_grey', 'house_small', 'apt_low'] },
    { r: [92, 100, 150, 162], g: [G.PLAZA, G.ALLEY], kinds: ['shophouse_red', 'restaurant', 'shophouse_grey', 'cafe', 'bakery', 'house_small'] },
    { r: [150, 58, 292, 162], g: [G.PLAZA], kinds: ['commercial', 'shophouse_grey', 'apt_tower', 'cafe', 'glass_tower', 'shophouse_red', 'villa_white', 'office', 'restaurant'] },
    { r: [4, 168, 186, 200], g: [G.PLAZA, G.ALLEY], kinds: ['villa_beige', 'shophouse_red', 'villa_white', 'house_stone', 'villa_red', 'apt_low', 'shophouse_grey'] },
  ];
  let fillI = 0;
  for (const F of FILL) {
    const [rx0, ry0, rx1, ry1] = F.r;
    for (let y = ry0; y < ry1; y += 1) for (let x = rx0; x < rx1; x += 1) {
      if (!F.g.includes(getG(x, y))) continue;
      const spec = S[F.kinds[fillI % F.kinds.length]], { w, d } = sizeOf(spec.sprite);
      if (x + w > rx1 + 4 || y + d > ry1 + 2) continue;
      if (!fillOK(x, y, w, d, spec.sprite)) continue;
      if (hash2(x, y, 5150) < 0.12) continue; // 군데군데 빈터
      const b = bldg(spec, x + w / 2, y + d); if (b) { b.fill = true; fillI++; x += w + 1; }
    }
  }

  // 집 속은 겉모습을 따른다
  for (const b of buildings) {
    if (b.kind === 'villa') b.roomType = 'villa';
    if (!b.enterable) continue;
    const roll = R.next();
    if (!b.state) b.state = roll < 0.35 ? 'intact' : roll < 0.85 ? 'looted' : 'intact';
    if (b.facility === 'hardware' || b.facility === 'pharmacy') b.state = b === buildings.find(q => q.facility === b.facility) ? 'shuttered' : 'intact';
  }
  firstHouse.state = 'intact';

  // 5. 소품
  const add = p => { props.push(p); return p; };
  const sprProp = (spr, x, y, w, h, opt = {}) => add({ kind: opt.kind || spr, spr: 'cp_' + spr, x, y, w, h, hgt: opt.hgt || 1.5, solid: opt.solid !== false, ...opt });
  const sign = (x, y, text) => add({ kind: 'sign', x, y, w: 0.4, h: 0.3, hgt: 2.4, solid: true, act: 'read', actLabel: '읽기', text, iy: y + 0.8 });
  const car = (x, y, dir, search = true) => add({ kind: 'car', x, y, w: dir === 'h' ? 4.2 : 1.9, h: dir === 'h' ? 1.9 : 4.2, hgt: 1.4, solid: true, dir, searchable: search });
  // 연구소 안: 벽, 캡슐, 비상등, 손전등, 비상구 / 바깥 철문(보이지 않는 문 자리: 그림이 문을 그린다)
  const wall = (x, y, w, h, hgt) => add({ kind: 'labwall', x, y, w, h, hgt: hgt || 3, solid: true });
  wall(LAB.x0 - 1, LAB.y0 - 1, LAB.x1 - LAB.x0 + 2, 1.2, 3.2);
  wall(LAB.x0 - 1, LAB.y0, 1, LAB.y1 - LAB.y0 + 1); wall(LAB.x1, LAB.y0, 1, LAB.y1 - LAB.y0 + 1);
  wall(LAB.x0 - 1, LAB.y1, 13, 1, 2); wall(LAB.x0 + 15, LAB.y1, LAB.x1 - LAB.x0 - 14, 1, 2);
  const box = (kind, x, y, w, h, label, opt = {}) => add({ kind, x, y, w, h, hgt: opt.hgt || 1.2, solid: opt.solid !== false, label, searchable: !!opt.search, color: opt.color });
  // 동면 캡슐: 주인공이 깨어나는 것(시작 연출에서 E 연타로 열린다) + 비어 있는 둘
  add({ kind: 'pod_me', x: 330, y: 17, w: 2.4, h: 3.4, hgt: 1.2, solid: true });
  add({ kind: 'capsule', spr: 'cp_pod_empty', x: 336, y: 17, w: 2.4, h: 3.4, hgt: 1.2, solid: true });
  add({ kind: 'capsule', spr: 'cp_pod_empty', x: 342, y: 17, w: 2.4, h: 3.4, hgt: 1.2, solid: true });
  box('desk', 347, 26, 4, 1.6, '책상', { color: '#5a5048', hgt: 1 });
  add({ kind: 'elevator', x: 349, y: 14.2, w: 4.5, h: 1.2, hgt: 3, solid: true, label: '멈춘 엘리베이터', color: '#6a6a66', act: 'elevator', actLabel: '전력이 없다' });
  add({ kind: 'flashlight', x: 337.6, y: 25.6, w: 0.8, h: 0.5, hgt: 0.3, solid: false, label: '손전등', color: '#d8c070', act: 'flashlight', actLabel: '손전등 줍기', iy: 25.9 });
  add({ kind: 'bottle_lab', x: 344.2, y: 29.4, w: 0.6, h: 0.5, hgt: 0.3, solid: false, label: '빈 병', color: '#9ab8c0', act: 'labbottle', actLabel: '빈 병 줍기', iy: 29.8 });
  add({ kind: 'labexit', x: LAB.x0 + 12, y: LAB.y1 - 0.2, w: 3, h: 1.2, hgt: 2.4, solid: true, label: '비상구', color: '#3f6a4a', act: 'labexit', actLabel: '밖으로 나가기', iy: LAB.y1 - 0.9 });
  add({ kind: 'labdoor', invisible: true, x: LAB.outDoor.x, y: LAB.outDoor.y, w: LAB.outDoor.w, h: LAB.outDoor.h, hgt: 3, solid: false, act: 'labdoor', actLabel: '문을 연다', iy: LAB.outDoor.y + 1.6 });

  // 하늘산: 약수터, 벤치, 쓰러진 나무, 등산 배낭, 이정표
  const spring = sprProp('spring', 17.5, 40.6, 2.4, 1.2, { kind: 'spring', act: 'spring', actLabel: '약수 뜨기', iy: 42.4, hgt: 1.8, around: true });
  add({ kind: 'bench', x: 40, y: 49.2, w: 1.6, h: 0.6, hgt: 0.6, solid: true });
  box('hikerbag', 25, 46.5, 0.9, 0.6, null, { search: true, hgt: 0.6 });
  props[props.length - 1].kind = 'hikerbag';
  sign(36, 24.5, '하늘산 연구소 — 관계자 외 출입 금지');
  sign(26, 33.5, '↓ 약수터 · 하늘계단 · 비탈마을 / → 송신탑 전망대');
  sign(56, 52.5, '하늘계단 (계단 316개)');
  sign(70, 23.5, '하늘타워 전망대 — 운영 중단');
  // 계단 그림 + 난간
  for (const s of stairs) {
    add({ kind: 'steps', x: s.x0, y: s.y0, w: s.x1 - s.x0, h: s.y1 - s.y0, hgt: 0.05, solid: false, main: s.main });
    add({ kind: 'rail', x: s.x0 - 0.25, y: s.y0, w: 0.2, h: s.y1 - s.y0, hgt: 1, solid: true }); add({ kind: 'rail', x: s.x1 + 0.05, y: s.y0, w: 0.2, h: s.y1 - s.y0, hgt: 1, solid: true });
  }
  // 횡단보도: 대로 × 하나로, 대로 × 순환로, 하나로 × 은행나무길
  const xw = (x, y, w, h) => add({ kind: 'crosswalk', x, y, w, h, hgt: 0.02, solid: false });
  { const y = rY('ave', rX('blvd', 158)); const bx = rX('blvd', 158); xw(bx - 6, y - 4 - 4.4, 12, 3.2); xw(bx - 6, y + 4 + 1.2, 12, 3.2); }
  { const bx = rX('blvd', 92); xw(bx - 6, 92, 12, 3.2); }
  // 버스 정류장
  sprProp('busstop', rX('blvd', 128) - 9.6, 127.6, 4.6, 1, { kind: 'busstop', hgt: 2.4 });
  sprProp('busstop', 98, edgeTop('ring', 100) + 0.6, 4.6, 1, { kind: 'busstop', hgt: 2.4 });
  // 멈춘 차들 (찻길 위)
  for (const [k, x] of [['ring', 24], ['ring', 118], ['ring', 186], ['ave', 40], ['ave', 140], ['ave', 252], ['ave', 200]]) car(x, rY(k, x) - 1 + (x % 2 ? 1.2 : -1.2) * 0.5, 'h');
  for (const y of [102, 140, 176]) car(rX('blvd', y) + (y % 2 ? 2.4 : -3.6), y, 'v');
  car(rX('side', 100) - 1, 100, 'v');
  // 경계: 서쪽 침수 지하차도, 하나로 서쪽 끝 바리케이드, 남쪽 다리의 버스 더미, 동쪽 고가 잔해
  add({ kind: 'barrier', x: 3, y: rY('ring', 3) - 4, w: 0.6, h: 8, hgt: 1, solid: true, label: '바리케이드' });
  sign(6, rY('ring', 6) - 5.4, '하늘 지하차도 — 침수 통제');
  add({ kind: 'barrier', x: 3, y: rY('ave', 3) - 4.5, w: 0.6, h: 9, hgt: 1, solid: true, label: '바리케이드' });
  for (const [x, y] of [[-3, 0], [1.6, 1.4], [-1, 3.6], [2.6, 5.4]]) add({ kind: 'wreck', x: rX('blvd', 206) + x - 2, y: 204 + y, w: 4, h: 2.4, hgt: 1.3, solid: true });
  add({ kind: 'barrier', x: rX('blvd', 200) - 8, y: 199.2, w: 16, h: 0.6, hgt: 1, solid: true, label: '바리케이드' });
  sign(rX('blvd', 198) + 9, 197, '하나교 — 사고 차량으로 통행 불가');
  for (let y = 44; y < 198; y += 5) add({ kind: 'rubble', x: TW - 7 + (y % 3) * 0.6, y, w: 5, h: 4.5, hgt: 2.5, solid: true });
  sign(TW - 10, rY('ring', TW - 10) - 5.6, '통행 금지 — 하늘고가 붕괴');
  sign(TW - 10, rY('ave', TW - 10) - 5, '통행 금지 — 하늘고가 붕괴');
  // 개천 난간 (계단·다리 자리는 비운다)
  for (const side of [-1, 1]) for (let x = 3; x < TW - 7; x += 2) {
    const c = STREAM.y(x + 1), gap = [30, 110, 150, 60, 236].some(g => Math.abs(x + 1 - g) < 2.2) || Math.abs(x + 1 - rX('blvd', 207)) < 9;
    if (gap || side > 0) continue; // 북쪽 산책로 위 가장자리에만
    add({ kind: 'rail', x, y: c - STREAM.half - STREAM.walk - 0.35, w: 2, h: 0.2, hgt: 1, solid: true, horiz: true });
  }
  sign(60, STREAM.y(60) - 8.2, '하나천 산책로 — 물은 끓여 드세요');
  // 공원: 놀이터 · 벤치 · 운동기구
  for (const [x, y] of [[200, 180], [222, 176], [250, 186], [276, 174]]) add({ kind: 'bench', x, y, w: 1.6, h: 0.6, hgt: 0.6, solid: true });
  // 지하철 입구 안내
  if (subway) sign(subway.x - 0.8, subway.y + subway.d + 0.2, '하나역 2번 출구 — 침수로 폐쇄');
  // 표지판
  sign(rX('market', 112) + 3.2, 112, '하나전통시장 ↘ (지붕 덮인 골목)');
  sign(160, edgeTop('ring', 160) - 0.4, '중앙대로 ↓ · 하나역 · 소방서');
  sign(74, edgeTop('laneA', 74) + 4.2, '비탈마을 — 계단 아래 첫 집');
  // 사람의 흔적: 집 앞
  const TRACE = ['trace_table', 'trace_laundry', 'trace_toy', 'trace_photo'];
  [[36, rY('laneA', 36) + 2], [86, rY('laneB', 86) + 2.2], [52, rY('villa', 52) + 2.4], [20, rY('south', 20) + 2.4], [122, rY('laneB', 122) + 2.2]].forEach(([x, y], i) => {
    const kind = TRACE[i % 4]; add({ kind, x, y, w: kind === 'trace_table' ? 1.8 : 1.4, h: 0.8, hgt: 0.9, solid: kind === 'trace_table', trace: true });
  });
  // 분리수거함 · 헌옷수거함
  for (const [x, k] of [[24, 'laneB'], [96, 'villa'], [70, 'south'], [134, 'laneB']]) add({ kind: 'recyclebin', x, y: rY(k, x) - 3.2, w: 1.2, h: 0.8, hgt: 1, solid: true, searchable: true });

  // 흩뿌림: 산·언덕·공원은 나무, 큰길 보도에는 가로수, 틈마다 잡초
  const occupied = (x, y, w, h) => buildings.some(b => x < b.x + b.w + 0.6 && b.x - 0.6 < x + w && y < b.y + b.d + 1.4 && b.y - 0.6 < y + h)
    || props.some(p => (p.solid || p.kind === 'steps' || p.kind === 'crosswalk' || p.act) && x < p.x + p.w + 0.6 && p.x - 0.6 < x + w && y < p.y + p.h + 0.8 && p.y - 0.6 < y + h);
  const keepClear = (x, y) => distToCurve(roads.trail.sp, x, y) < 2.4 || distToCurve(roads.trail2.sp, x, y) < 2.2 || stairs.some(s => x > s.x0 - 2 && x < s.x1 + 2 && y > s.y0 - 2 && y < s.y1 + 2) || Math.hypot(x - 30, y - 22) < 6;
  const tree = (x, y, pine) => add({ kind: 'tree', x, y, w: 0.5, h: 0.5, hgt: 5, solid: true, pine: !!pine });
  for (let y = 4; y < TH; y += 2) for (let x = 3; x < TW - 3; x += 2) {
    const g = getG(x, y), r = hash2(x, y, 4242);
    if (g === G.GRASS) {
      const grove = hash2(x >> 3, y >> 3, 77), dense = y < 60 ? (grove > 0.55 ? 0.3 : 0.06) : 0.12;
      if (r < dense && !keepClear(x + 0.5, y + 0.5) && !occupied(x, y, 1, 1)) tree(x + 0.25 + hash2(x, y, 1) * 0.8, y + 0.25, y < footY(x) + 2 || x > 140);
      else if (r < dense + 0.12) add({ kind: 'weeds', x, y, w: 1.4, h: 0.8, hgt: 0.7, solid: false });
    } else if (g === G.PARK) {
      if (r < 0.07 && !occupied(x, y, 1, 1)) tree(x + 0.25, y + 0.25);
      else if (r < 0.16) add({ kind: 'weeds', x, y, w: 1.4, h: 0.8, hgt: 0.7, solid: false });
    } else if (g === G.ALLEY || g === G.PLAZA) {
      if (r > 0.965) add({ kind: r > 0.985 ? 'leaves' : 'weeds', x, y, w: 1.2, h: 0.7, hgt: 0.3, solid: false });
    } else if (g === G.ASPHALT && r > 0.985) add({ kind: 'leaves', x, y, w: 1.2, h: 0.7, hgt: 0.3, solid: false });
  }
  // 가로수: 대로·하나로·순환로 보도 바깥쪽에 9m 간격
  const street = (k, side, step, x0, x1) => {
    const r = roads[k];
    for (let t = x0; t < x1; t += step) {
      const x = r.vertical ? rX(k, t) + side * (r.w / 2 + r.sw - 0.7) : t, y = r.vertical ? t : rY(k, t) + side * (r.w / 2 + r.sw - 0.7);
      if (getG(Math.floor(x), Math.floor(y)) !== G.SIDEWALK || occupied(x - 0.3, y - 0.3, 0.6, 0.6)) continue;
      tree(x - 0.25, y - 0.25);
    }
  };
  street('blvd', -1, 9, 92, 196); street('blvd', 1, 9, 96, 196);
  street('ave', -1, 10, 8, 290); street('ring', 1, 11, 10, 290); street('side', 1, 10, 60, 150);

  // 도시 테두리: 보이지 않는 벽 (길 끝·개천 끝으로 지도 밖이나 동쪽 방 틀 쪽으로 빠져나가지 못하게)
  for (const [x, y, w, h] of [[0, 0, 2, TH + 6], [TW - 2, 0, 8, H], [0, 0, TW, 2.5], [0, TH, TW, H - TH]]) props.push({ kind: 'edge', invisible: true, x, y, w, h, hgt: 0, solid: true });
  const start = { x: LAB.exitTo.x, y: LAB.exitTo.y };
  const rooms = addInteriorRooms({ rect, add, G }); // 건물 안 (동쪽 숲 속 방 틀)
  const map = { W, H, ground, regions, buildings, props, start, base: null, startRegion: regions[0], riverY: x => STREAM.y(x), bridges, tunnels: [], G, fixed: true, lab: LAB, rooms,
    town: { x0: 0, y0: 0, x1: TW, y1: TH }, stairs, bigRoad: { y0: rY('ave', 150) - 4, y1: rY('ave', 150) + 4 }, roads, stream: STREAM, footSp,
    spring, firstHouse, towerB: tower, labB: lab, churchB: church, vec: true };
  buildCollision(map);
  map.valid = validate(map);
  map.seed = seed; map.genTries = 0;
  return map;
}

function onStairs(map, x, y) { return (map.stairs || []).find(s => x >= s.x0 - 0.3 && x <= s.x1 + 0.3 && y >= s.y0 && y <= s.y1) || null; }
