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
const CODE_PROPS = new Set(['steps', 'retain', 'rail', 'fence', 'crosswalk', 'barrier', 'stall', 'jars', 'pyeongsang', 'briquette', 'mirror', 'lpg', 'awning', 'unitdoor', 'cross', 'chimney', 'parking', 'gapwall', 'notice']);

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
  danji:  { name: '하나아파트 단지 안길', style: 'lane', w: 3.2, sw: 0, pts: [[160, 105], [200, 105.3], [240, 104.8], [288, 105]] },
  laneA:  { name: '비탈 윗골목', style: 'lane', w: 3.6, sw: 0, pts: [[4, 84], [30, 82], [56, 77], [80, 70], [102, 59], [120, 47]] },
  laneB:  { name: '비탈 아랫골목', style: 'lane', w: 3.6, sw: 0, pts: [[4, 104], [34, 101], [62, 96], [90, 88], [118, 77], [142, 66], [160, 67]] },
  villa:  { name: '빌라 골목', style: 'lane', w: 4, sw: 0, pts: [[4, 145], [40, 143], [78, 140], [108, 137], [130, 135], [152, 134]] },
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
  // 블록 속 골목 (2026-12-11 2차): 바둑판으로 집을 흩뿌리지 않고, 큰길과 나란한 골목을 내고 집이 골목을 보고 줄지어 선다.
  // 골목은 큰길 모양을 따라 휘고, 블록이 좁아지면 막다른 골목이 된다. 샛길이 골목들을 큰길에 잇는다.
  const edgeBot = (k, x) => rY(k, x) + roads[k].w / 2 + roads[k].sw;
  const vEdge = (k, y, side) => rX(k, y) + side * (roads[k].w / 2 + roads[k].sw);
  const BLOCKS = [
    { key: 'w', name: '하나로', base: x => rY('villa', x), offs: [14, 28, 42, 56], x0: 4, x1: 156, west: () => 3, east: y => vEdge('blvd', y, -1), top: x => edgeBot('ring', x), bot: x => edgeTop('ave', x), room: 10.5, conn: [[24, '빌라 샛길'], [74, '빌라 샛길']] },
    // (2026-12-12) 중앙대로 동쪽은 이촌동처럼 판상형 아파트 단지 하나: 블록 속 골목 대신 남북 단지 안길 둘
    { key: 'apt', name: '하나아파트', base: x => rY('ave', x), offs: [], x0: 150, x1: 292, west: y => vEdge('blvd', y, 1), east: () => FIXED.townW - 7, top: x => edgeBot('ring', x), bot: x => edgeTop('ave', x), room: 11, conn: [[202, '하나아파트 단지 안길'], [244, '하나아파트 단지 안길']] },
  ];
  const GEN_LANES = [];
  for (const B of BLOCKS) {
    for (let i = 1; i <= B.offs.length; i++) {
      const off = B.offs[i - 1], pts = []; let runs = [];
      for (let x = B.x0; x <= B.x1; x += 4) {
        const y = B.base(x) - off + 1.1 * Math.sin(x * 0.06 + i * 1.7 + B.key.length);
        const ok = y - 2 > B.top(x) + B.room && y + 2 < B.bot(x) - 1 && x > B.west(y) + 1 && x < B.east(y) - 1;
        if (ok) { if (!pts.length && x - 4 >= B.x0) { const yw = B.base(x - 4) - off; if (x - 4 <= B.west(yw) + 1) pts.push([B.west(yw) - 2.5, yw]); } pts.push([x, y]); }
        else if (pts.length) { if (x >= B.east(y) - 1) pts.push([B.east(y) + 2.5, y]); runs.push(pts.splice(0)); }
      }
      if (pts.length) runs.push(pts.splice(0));
      runs = runs.filter(r => r.length >= 4 && r[r.length - 1][0] - r[0][0] >= 14);
      runs.forEach((r, j) => { const k = B.key + i + (j ? '_' + j : ''); GEN_LANES.push({ k, block: B, i }); roads[k] = { name: `${B.name} ${i * 2 + j}길`, style: 'lane', w: 3.2, sw: 0, key: k, gen: true, pts: r, sp: smoothPts(r) }; });
    }
    for (const [cx, nm] of B.conn || []) { // 샛길: 큰길에서 큰길까지 남북으로
      const t = B.top(cx), bt = B.bot(cx), k = B.key + 'c' + cx;
      const pts = [[cx, t - 1.5], [cx + 1.2, t + (bt - t) * 0.35], [cx - 0.8, t + (bt - t) * 0.7], [cx, bt + 1.5]];
      roads[k] = { name: nm, style: 'lane', w: 3, sw: 0, key: k, gen: true, vertical: true, pts, sp: smoothPts(pts) };
    }
  }
  // 골목 자리: 집이 올라앉지 못한다 (골목 바닥이 마당과 같은 시멘트라 땅 종류로는 구별이 안 된다)
  const laneMask = new Uint8Array(W * H);
  const markLane = r => { const half = r.w / 2 + 0.3; for (const [px, py] of r.sp) for (let y = Math.floor(py - half - 1); y <= py + half + 1; y++) for (let x = Math.floor(px - half - 1); x <= px + half + 1; x++) if (x >= 0 && y >= 0 && x < W && y < H && distToCurve(r.sp, x + 0.5, y + 0.5) <= half) laneMask[idx(x, y)] = 1; };
  // 산길·골목 먼저, 찻길이 위에 덮이게
  const genKeys = Object.keys(roads).filter(k => roads[k].gen);
  for (const k of ['trail', 'trail2', 'laneA', 'laneB', 'villa', 'south', 'market', 'danji', ...genKeys]) markLane(roads[k]);
  for (const k of ['trail', 'trail2', 'laneA', 'laneB', 'villa', 'south', 'market', 'danji', ...genKeys, 'ave', 'ring', 'blvd']) paint(roads[k]);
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
    { dong: 'danji', x0: 160, y0: 64, x1: 292, y1: 138 },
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
    for (let yy = Math.floor(y); yy < Math.ceil(y + d); yy++) for (let xx = Math.floor(x); xx < Math.ceil(x + w); xx++) if (!OPEN.has(getG(xx, yy)) || laneMask[idx(xx, yy)]) return false;
    if (stairs.some(s => x < s.x1 + 0.5 && s.x0 - 0.5 < x + w && y < s.y1 && s.y0 < y + d)) return false;
    return !buildings.some(b => x < b.x + b.w + 0.4 && b.x - 0.4 < x + w && y < b.y + b.d + 0.4 && b.y - 0.4 < y + d);
  };
  // 그림(지붕)이 골목·찻길이나 남의 문 앞을 덮지 않는가
  const artTop = (spr, y, d) => { const m = typeof ASSET_DATA !== 'undefined' && ASSET_DATA[spr] ? ASSET_DATA[spr].meta : null; return m ? y + d - m.h / CONFIG.ppm : y - 3; };
  const ov = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;
  const artOK = (x, y, w, d, spr) => {
    const top = artTop(spr, y, d);
    for (let yy = Math.floor(top + 0.5); yy < y; yy++) for (let xx = Math.floor(x + 0.5); xx < x + w - 0.5; xx++) {
      if (yy >= 0 && laneMask[idx(xx, yy)]) return false;
      const g = getG(xx, yy); if (g === G.ASPHALT || g === G.SIDEWALK || g === G.WATER || g === G.BRIDGE) return false;
    }
    if (stairs.some(s => x < s.x1 && s.x0 < x + w && top < s.y1 && s.y0 < y)) return false;
    return !buildings.some(b => (ov(x, x + w, b.x + b.w * 0.2, b.x + b.w * 0.8) && top < b.y + b.d + 2 && y + d > b.y + b.d)
      || (ov(b.x, b.x + b.w, x + w * 0.2, x + w * 0.8) && b.y > y + d - 0.5 && artTop(b.sprite, b.y, b.d) < y + d + 2));
  };
  // spec: { sprite, kind, facility, room, label, enter, floors, state }
  function bldg(spec, cx, front, force) {
    const { w, d } = sizeOf(spec.sprite);
    let x = Math.round((cx - w / 2) * 2) / 2, y = Math.round((front - d) * 2) / 2;
    if (!force && !(fits(x, y, w, d) && (!spec.near || artOK(x, y, w, d, spec.sprite)))) {
      if (!spec.near) return null; // 줄 세우기(row)는 자리가 없으면 건너뛴다. 꼭 있어야 할 건물은 근처를 찾아본다
      let ok = false;
      for (let r = 1; r <= 16 && !ok; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, -r / 2], [r, -r / 2], [-r, -r / 2], [0, r / 2], [r, r / 2], [-r, r / 2]]) if (fits(x + dx, y + dy, w, d) && artOK(x + dx, y + dy, w, d, spec.sprite)) { x += dx; y += dy; ok = true; break; }
      if (!ok) { (FIXED.missed || (FIXED.missed = [])).push(spec.sprite + '@' + cx + ',' + front); return null; }
    }
    const r = regionAt(cx, front - 1);
    const b = { x, y, w, d, kind: spec.kind, floors: spec.floors || 2, dong: r.dong, region: r.id, enterable: spec.enter !== false, state: spec.state || null,
      facility: spec.facility || null, sprite: spec.sprite, label: spec.label || null };
    if (spec.room) b.roomType = spec.room;
    if (spec.brand) b.brand = spec.brand;
    if (spec.doors) b.doors = spec.doors; // 판상형 아파트: 출입구(라인)가 둘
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
    // 2026-12-12 하나아파트 단지: 12층 판상형 (계단실형, 라인마다 출입구) · 단지 상가
    slab1: { sprite: 'cb_apt_slab1', kind: 'apt', room: 'aptslab', floors: 12, doors: [0.17, 0.71] },
    slab2: { sprite: 'cb_apt_slab2', kind: 'apt', room: 'aptslab', floors: 12, doors: [0.21, 0.81] },
    sangga: { sprite: 'cb_sangga', kind: 'shop', facility: 'conv', label: null },
  };
  // 길 윗변을 따라 늘어놓는다 (집은 모두 길을 보고 선다). 물러앉음·틈은 집마다 다르게. skip: 비워 둘 x 구간
  // kinds: 종류 목록 또는 x → 목록. at: [[x, 종류]] 이 줄에 꼭 넣을 건물(먼저 놓는다)
  let mixI = 0;
  const tryPlace = (k, spec, x, sb) => {
    const { w, d } = sizeOf(spec.sprite);
    const front = Math.min(edgeTop(k, x + 0.3), edgeTop(k, x + w / 2), edgeTop(k, x + w - 0.3)) - sb;
    const bx = Math.round(x * 2) / 2, by = Math.round((front - d) * 2) / 2;
    if (!fits(bx, by, w, d) || !artOK(bx, by, w, d, spec.sprite)) return null;
    return bldg(spec, bx + w / 2, by + d, true);
  };
  function row(k, x0, x1, kinds, opt = {}) {
    const at = (opt.at || []).slice().sort((p, q) => p[0] - q[0]); // 꼭 넣을 건물은 줄을 채우다 그 자리에 이르면 끼워 넣는다 (틈이 생기지 않게)
    let x = x0;
    while (x < x1) {
      if ((opt.skip || []).some(([a, b]) => x + 2 > a && x < b)) { x += 1; continue; }
      const list = typeof kinds === 'function' ? kinds(x) : kinds, h = hash2(mixI, x | 0, 909);
      const sb = opt.set != null ? opt.set : 0.5 + Math.round(h * 3) / 2;
      let b = null;
      if (at.length && x + sizeOf(S[at[0][1]].sprite).w / 2 >= at[0][0] - 1) {
        if ((b = tryPlace(k, S[at[0][1]], x, Math.min(sb, 1)))) at.shift();
        else if (x > at[0][0] + 10) { (FIXED.missed || (FIXED.missed = [])).push(at[0][1] + '@' + k); at.shift(); }
        if (!b) { x += 1; continue; }
      }
      if (opt.prefer && h < 0.75) for (let t = 0; t < opt.prefer.length && !b; t++) { const spec = S[opt.prefer[(mixI + t) % opt.prefer.length]]; if (x + sizeOf(spec.sprite).w <= x1) b = tryPlace(k, spec, x, sb); } // 높은 건물 먼저
      for (let t = 0; t < list.length && !b; t++) { const spec = S[list[(mixI + t) % list.length]]; if (x + sizeOf(spec.sprite).w > x1) continue; b = tryPlace(k, spec, x, sb); }
      for (const n of opt.small || ['shophouse_grey']) if (!b && x + sizeOf(S[n].sprite).w <= x1) b = tryPlace(k, S[n], x, sb); // 좁은 틈은 작은 집으로
      mixI++;
      if (b) { if (opt.facility) b.facility = opt.facility; b.street = k; x = b.x + b.w + (opt.gap != null ? opt.gap : 0.5 + Math.round(h * 2) / 2); }
      else x += 1;
    }
    for (const [ax, n] of at) (FIXED.missed || (FIXED.missed = [])).push(n + '@' + k + ':' + ax);
  }

  // 하늘산: 연구소(철문), 송신탑
  const lab = bldg({ ...S.lab, near: 1 }, 30, 19.6, true);
  const tower = bldg({ ...S.tower, near: 1 }, 66, 20, true);
  // 비탈마을: 첫 빈집(튜토리얼)은 큰 계단 바로 아래 윗골목
  const firstHouse = bldg({ ...S.house_gate, room: 'home' }, 68, edgeTop('laneA', 68) - 0.5, true); // 첫 집은 한 칸짜리(침대가 바로 보인다)
  firstHouse.state = 'intact'; firstHouse.first = true;
  // (2026-12-11 3차) 동네마다 들어설 수 있는 건물을 정한다: 산비탈(달동네) → 산 아래 주택가·시장 → 큰길 상가 → 시내 빌딩.
  // 남산 북쪽 기슭(해방촌·후암동 → 서울역·남대문)처럼 산에서 멀어질수록 건물이 높아지고, 달동네 집은 산비탈에만 있다.
  const HILL = { small: ['house_small'] };
  row('laneA', 4, 54, ['house_small', 'house_stone', 'house_small', 'villa_beige'], HILL);
  row('laneA', 74, 118, ['house_small', 'house_stone', 'house_small'], HILL);
  row('laneB', 4, 56, ['villa_beige', 'house_small', 'house_gate', 'house_small'], HILL);
  row('laneB', 68, 150, ['house_stone', 'house_small', 'house_gate', 'house_small', 'villa_beige'], HILL);
  // 쓰임새: 큰길가는 가게·상가, 골목 안은 집, 산자락으로 갈수록 오래된 집, 중앙동은 높은 건물
  const OLD = ['house_small', 'hanok', 'house_stone', 'house_small', 'house_gate', 'villa_beige'];       // 산비탈 달동네
  const HOMES = ['villa_red', 'villa_white', 'house_stone', 'villa_beige', 'house_gate', 'villa_red', 'shophouse_grey']; // 산 아래 주택가
  const SHOPS = ['shophouse_red', 'restaurant', 'shophouse_grey', 'bakery', 'villa_beige', 'shophouse_red', 'cafe'];
  const MARKET = ['shophouse_red', 'restaurant', 'bakery', 'shophouse_grey', 'cafe', 'shophouse_red'];
  const UPHILL_E = ['villa_white', 'villa_beige', 'shophouse_red', 'villa_red', 'house_stone'];          // 시내 위 언덕: 빌라·다세대
  const TALL = ['commercial', 'office', 'glass_tower', 'shophouse_grey', 'cafe', 'apt_tower', 'bakery'];
  const TOWERS = ['glass_tower', 'apt_tower', 'office', 'commercial', 'apt_tower'];
  const INNER = ['apt_tower', 'villa_white', 'glass_tower', 'shophouse_red', 'apt_low', 'cafe', 'office', 'shophouse_grey', 'commercial', 'villa_red'];
  // 산자락 위 높은 아파트: 송신탑에서 내려다보면 도시가 솟아 있다
  // (산비탈 한가운데 15층 아파트 둘은 뺐다: 높은 건물은 시내에만)
  row('laneA', 4, 54, OLD, HILL);
  row('laneA', 74, 118, OLD, HILL);
  row('laneB', 4, 56, OLD, HILL);
  row('laneB', 68, 150, ['house_stone', 'house_small', 'hanok', 'house_gate', 'villa_beige'], HILL);
  // 순환로 윗변: 동네 편의점 · 식당 · 집 / 동북 언덕: 주유소·교회·편의점 사이 언덕 집
  row('ring', 4, 100, OLD, { at: [[40, 'restaurant'], [92, 'conv']], skip: [[57, 69]], small: ['house_small'] });
  row('ring', 156, 288, UPHILL_E, { at: [[186, 'gas'], [206, 'church'], [250, 'conv2']] });
  const church = buildings.find(b => b.facility === 'church');
  // 시장골목: 사선 골목 양옆 가게 (정면은 아래쪽)
  for (const [n, yy, side] of [['hardware', 128, 1], ['restaurant', 116, 0], ['bakery', 146, 0], ['cafe', 140, 1]]) {
    const cx = rX('market', yy) + (side ? 1 : -1) * (sizeOf(S[n].sprite).w / 2 + 3); bldg({ ...S[n], near: 1 }, cx, yy + 2);
  }
  // 하나로 북쪽 가게 줄 · 빌라 골목 · 그 위 골목들
  const blvdW = y => vEdge('blvd', y, -1);
  row('ave', 4, blvdW(160) - 1, SHOPS, { at: [[30, 'pharmacy'], [76, 'conv2'], [104, 'bank'], [148, 'police']], skip: [[128, 142]] });
  row('villa', 4, blvdW(134) - 1, x => x < 94 ? HOMES : MARKET, { at: [[40, 'center'], [142, 'pharmacy']] });
  for (const L of GEN_LANES.filter(L => L.block.key === 'w')) row(L.k, 4, blvdW(rY(L.k, 150)) - 1, x => x < 98 ? HOMES : MARKET);
  // 중앙동: 하나로 북쪽은 상가·빌딩, 안쪽 골목은 아파트·오피스텔·가게
  // 하나아파트 (이촌동 모티브): 남향 판상형 12층이 두 줄로 나란히, 단지 안길·놀이터·상가. 하나로 쪽은 이촌로처럼 낮은 상가 줄
  const SANGGA = ['shophouse_red', 'restaurant', 'bakery', 'shophouse_grey', 'cafe', 'shophouse_red'];
  row('ave', vEdge('blvd', 156, 1) + 1, 288, SANGGA, { at: [[172, 'firestation'], [196, 'hospital'], [226, 'conv'], [250, 'post'], [272, 'restaurant']] });
  const danji = [];
  for (const [n, cx, front, no] of [['slab1', 181, 102, 101], ['slab2', 223, 102, 102], ['slab1', 265, 102, 103], ['slab2', 223, 132, 104], ['slab1', 265, 132, 105]]) {
    const b = bldg({ ...S[n], near: 1 }, cx, front); if (b) { b.aptNo = no; b.label = null; danji.push(b); }
  }
  const sangga = bldg({ ...S.sangga, near: 1 }, 184, 130);
  // 하나로 남쪽 (개천 윗골목을 보고 선다): 학교 · 마트 · 지하철 입구(대로·하나로 교차로)
  const subway = bldg({ ...S.subway, near: 1 }, rX('blvd', 170) + 14, 170);
  row('south', 4, 172, ['villa_red', 'apt_low', 'villa_beige', 'shophouse_red', 'villa_white', 'restaurant', 'shophouse_grey'], { at: [[60, 'school'], [120, 'mart']], skip: [[24, 36]] });
  bldg({ ...S.pharmacy, near: 1 }, rX('blvd', 186) - 12, 184);
  bldg({ ...S.commercial, near: 1 }, rX('blvd', 186) + 16, 186);
  bldg({ ...S.apt_low, near: 1 }, 30, 196);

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
  wall(LAB.x0 - 1, LAB.y1, 13.75, 1, 2); wall(LAB.x0 + 14.25, LAB.y1, LAB.x1 - LAB.x0 - 13.25, 1, 2);
  const box = (kind, x, y, w, h, label, opt = {}) => add({ kind, x, y, w, h, hgt: opt.hgt || 1.2, solid: opt.solid !== false, label, searchable: !!opt.search, color: opt.color });
  // 동면 캡슐: 주인공이 깨어나는 것(시작 연출에서 E 연타로 열린다) + 비어 있는 둘
  add({ kind: 'pod_me', x: 330, y: 17, w: 2.4, h: 3.4, hgt: 1.2, solid: true });
  add({ kind: 'capsule', spr: 'cp_pod_empty', x: 336, y: 17, w: 2.4, h: 3.4, hgt: 1.2, solid: true });
  add({ kind: 'capsule', spr: 'cp_pod_empty', x: 342, y: 17, w: 2.4, h: 3.4, hgt: 1.2, solid: true });
  box('desk', 348, 26, 2, 1.4, '책상', { color: '#5a5048', hgt: 1 }); props[props.length - 1].spr = 'prop_labdesk';
  add({ kind: 'elevator', x: 350.25, y: 14.2, w: 2, h: 1.2, hgt: 3, solid: true, label: '멈춘 엘리베이터', color: '#6a6a66', act: 'elevator', actLabel: '전력이 없다' });
  add({ kind: 'flashlight', x: 337.6, y: 25.6, w: 0.8, h: 0.5, hgt: 0.3, solid: false, label: '손전등', color: '#d8c070', act: 'flashlight', actLabel: '손전등 줍기', iy: 25.9 });
  add({ kind: 'bottle_lab', x: 344.2, y: 29.4, w: 0.6, h: 0.5, hgt: 0.3, solid: false, label: '빈 병', color: '#9ab8c0', act: 'labbottle', actLabel: '빈 병 줍기', iy: 29.8 });
  add({ kind: 'labexit', x: LAB.x0 + 12.75, y: LAB.y1 - 0.2, w: 1.5, h: 1.2, hgt: 2.4, solid: true, label: '비상구', color: '#3f6a4a', act: 'labexit', actLabel: '밖으로 나가기', iy: LAB.y1 - 0.9 });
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
  // 빈 마당: 집 뒤로 남은 시멘트 빈터는 주차장·화단으로 (도시에 휑한 광장이 없게)
  const underArt = (x, y, w, h) => buildings.some(b => { const t = artTop(b.sprite, b.y, b.d); return x < b.x + b.w && b.x < x + w && y < b.y && t < y + h; });
  const lotR = [];
  const freeLot = (x, y, w, h) => { if (lotR.some(([a, b]) => x < a + 7 + 3 && a - 3 < x + w && y < b + 6 + 3 && b - 3 < y + h)) return false; for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { const g = getG(xx, yy); if ((g !== G.PLAZA && g !== G.ALLEY) || laneMask[idx(xx, yy)]) return false; } return !occupied(x, y, w, h) && !underArt(x, y, w, h); };
  let lots = 0;
  for (let y = 62; y < 200; y += 1) for (let x = 4; x < TW - 8; x += 1) {
    if (!freeLot(x, y, 7, 6)) continue;
    const r = hash2(x, y, 3131); lotR.push([x, y]);
    if (r < 0.4) { // 주차장: 금 그은 칸, 차는 있을 수도 없을 수도
      add({ kind: 'parking', x, y, w: 7, h: 6, hgt: 0, solid: false });
      if (r < 0.28) car(x + 0.6 + (r < 0.14 ? 4.7 : 0), y + 0.9, 'v', r < 0.2);
    } else { // 화단: 나무 한두 그루, 평상
      tree(x + 1.2, y + 1.5); if (r > 0.7) tree(x + 5.2, y + 3.6);
      if (r < 0.85) add({ kind: 'pyeongsang', x: x + 2.4, y: y + 2.6, w: 2.2, h: 1.4, hgt: 0.5, solid: true });
    }
    lots++; x += 8;
  }
  FIXED.lots = lots;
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
  street('ave', -1, 10, 8, 290); street('ring', 1, 11, 10, 290);

  // 건물 사이 좁은 틈(사람이 못 지나가는 폭)은 담으로 막아, 골목처럼 보이지 않게 한다
  const bs = buildings.filter(b => !b.label && b.kind !== 'tent');
  for (const a of bs) for (const c of bs) {
    const gap = c.x - (a.x + a.w); if (gap <= 0.02 || gap >= CONFIG.footW + 0.05) continue; // 발이 들어가는 틈은 그대로 둔다
    const y0 = Math.max(a.y, c.y), y1 = Math.min(a.y + a.d, c.y + c.d); if (y1 - y0 < 0.6) continue;
    add({ kind: 'gapwall', x: a.x + a.w - 0.3, y: y0, w: gap + 0.6, h: y1 - y0, hgt: 1.8, solid: true });
  }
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
