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
// 연구소 (2026-12-13): 지하 동면실 → 위쪽 벽의 비상계단 문 → 계단 → 서쪽으로 긴 복도 → 출입문. areas: 바닥 사각형들 [x0, y0, x1, y1]
const LAB = { areas: [[326, 14, 354, 34], [326.6, 6.5, 331.4, 13], [302, 3, 331.4, 6.5]], x0: 326, y0: 14, x1: 354, y1: 34, start: { x: 331.2, y: 21.5 }, exitTo: { x: 30, y: 21.8 }, outDoor: { x: 28.4, y: 19.2, w: 3.2, h: 1.2 } };
const CODE_PROPS = new Set(['labpipe', 'labdoor_open', 'watercooler', 'papers', 'steps', 'retain', 'rail', 'fence', 'crosswalk', 'barrier', 'stall', 'jars', 'pyeongsang', 'briquette', 'mirror', 'lpg', 'awning', 'unitdoor', 'cross', 'chimney', 'parking', 'gapwall', 'notice', 'liftdoor', 'pipepile']);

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

// 길 목록. style: road(아스팔트+차선) · lane(시멘트 골목) · trail(흙길)
// (2026-12-12 전면 개편) 실제 동네 구성: 서울 동부이촌동을 위성사진에서 읽어 남북 순서와 용도를 그대로 옮겼다 (거리는 약 1/2~1/3로 압축).
//   북쪽: 공원 언덕(용산가족공원·박물관 자리 → 하늘산, 연구소) → 경의중앙선 철길과 건널목 → 서빙고로
//   서빙고로~이촌로 사이: 서쪽 단독·다가구 주택가 / 가운데 초등학교·운동장·성당·주민센터 / 동쪽 아파트
//   이촌로: 동네 상가거리 (길 북쪽으로 1~4층 가게가 줄지어 선다), 이촌역 사거리
//   이촌로 남쪽: 서쪽 빌라 골목 / 가운데·동쪽 판상형 아파트 단지, 강변 쪽으로 5층짜리 옛 아파트 줄
//   강변북로(건너는 곳은 나들목 둘) → 한강공원(운동장·매점) → 하나강 / 서쪽 끝 다리는 사고 차량으로 막혔다
const CITY_ROADS = {
  ring:   { name: '서빙고로', style: 'road', w: 8, sw: 2.5, center: 'yellow', pts: [[-6, 69.5], [80, 69], [160, 68.5], [240, 68.2], [302, 68]] },
  ave:    { name: '이촌로', style: 'road', w: 7, sw: 2.5, center: 'yellow', pts: [[-6, 121], [70, 120.4], [150, 119.8], [230, 119.4], [302, 119]] },
  blvd:   { name: '이촌역길', style: 'road', w: 8, sw: 2.5, center: 'yellow', vertical: true, pts: [[100, 64], [100.4, 120], [100.8, 186]] },
  side:   { name: '서빙고 샛길', style: 'road', w: 6, sw: 2, center: 'white', vertical: true, pts: [[212, 64], [211.6, 120], [211.2, 186]] },
  gang:   { name: '강변북로', style: 'road', w: 14, sw: 2, center: 'yellow2', lanes: true, pts: [[-6, 185.5], [100, 185], [200, 184.6], [302, 184.2]] },
  trail:  { name: '등산로', style: 'trail', w: 2.4, sw: 0, pts: [[30, 22], [24, 30], [19, 38], [22, 44], [34, 47], [48, 48], [58, 48.5]] },
  trail2: { name: '전망대 길', style: 'trail', w: 2.2, sw: 0, pts: [[33, 22], [44, 20], [56, 19], [66, 22]] },
};
const STREAM = { name: '하나강', y: x => 216 + 1.2 * Math.sin(x * 0.02 + 0.6), half: 9, walk: 3 };
const MOUNT_FOOT = [[-4, 50], [40, 50], [80, 49], [118, 46], [150, 36], [168, 18], [178, -4]];
const RAIL = { y0: 55.5, y1: 61.5, crossX: [56.5, 62.5] }; // 경의중앙선 철길 · 이촌 건널목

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

  // 1. 바탕: 기본 바닥은 포장된 마당(도시는 거의 다 포장)
  rect(0, 0, W, H, G.FOREST);
  rect(2, 3, TW - 4, TH - 3, G.PLAZA);
  // 북쪽 공원 언덕(하늘산): 서쪽은 산자락, 동쪽은 가족공원 풀밭과 숲
  for (let x = 0; x < TW; x++) { const f = x < 176 ? footY(x + 0.5) : -1; for (let y = 3; y < RAIL.y0 - 0.5; y++) if (y < f || x >= 150) setG(x, y, x >= 150 && y < 34 - 6 * Math.sin(x * 0.05) ? G.FOREST : G.GRASS); }
  for (let x = 2; x < 150; x++) { const f = footY(x + 0.5); for (let y = Math.ceil(f); y < RAIL.y0 - 0.5; y++) setG(x, y, G.GRASS); } // 산자락 아래 철길 둑: 풀
  // 철길 (자갈): 건널목 말고는 울타리로 막혀 있다
  rect(0, RAIL.y0, TW, RAIL.y1 - RAIL.y0, G.LOT);
  // 한강공원: 강변북로와 강 사이 잔디 / 하나강: 물 + 둔치
  for (let x = 0; x < TW; x++) {
    const c = STREAM.y(x + 0.5);
    for (let y = 192; y < H; y++) {
      const d = y + 0.5 - c;
      if (Math.abs(d) <= STREAM.half) setG(x, y, G.WATER);
      else if (d < 0 && d >= -(STREAM.half + STREAM.walk)) setG(x, y, G.BANK);
      else if (d < 0) setG(x, y, G.PARK);
      else setG(x, y, G.FOREST);
    }
  }
  // 동쪽 끝: 무너진 고가도로 잔해 (지나갈 수 없다)
  for (let y = 62; y < 200; y++) for (let x = TW - 6; x < TW - 2; x++) setG(x, y, G.RUBBLE);
  // 아파트 단지 안은 잔디 화단 (판상형 동 사이 녹지: 실제 이촌동 단지처럼). 길·주차장은 그 위에 다시 깐다
  rect(214, 74, 74, 27, G.PARK);
  rect(104, 128, 184, 47, G.PARK);
  rect(0, 0, 2, H, G.FOREST);
  for (const [ax0, ay0, ax1, ay1] of LAB.areas) rect(ax0, ay0, Math.ceil(ax1 - ax0), Math.ceil(ay1 - ay0), G.SIDEWALK); // 연구소 바닥 (빠지면 연구소 안이 통째로 막힌다)

  // 2. 길 (바닥 종류만. 그림은 벡터로 따로 그린다)
  const paint = (r) => {
    const half = r.w / 2, outer = half + r.sw;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of r.sp) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    for (let y = Math.max(0, Math.floor(y0 - outer - 1)); y <= Math.min(H - 1, y1 + outer + 1); y++)
      for (let x = Math.max(0, Math.floor(x0 - outer - 1)); x <= Math.min(W - 1, x1 + outer + 1); x++) {
        const g0 = getG(x, y); if (g0 === G.FOREST || g0 === G.RUBBLE || g0 === G.WATER) { if (!(r.style === 'road' && (x < 3))) continue; }
        const d = distToCurve(r.sp, x + 0.5, y + 0.5);
        if (d <= half) setG(x, y, r.style === 'road' ? G.ASPHALT : r.style === 'trail' ? G.LOT : G.ALLEY);
        else if (d <= outer && g0 !== G.ASPHALT) setG(x, y, G.SIDEWALK);
      }
  };
  // 블록 속 골목: 큰길과 나란히, 집은 골목을 보고 선다 (2026-12-11 방식 그대로)
  const edgeBot = (k, x) => rY(k, x) + roads[k].w / 2 + roads[k].sw;
  const vEdge = (k, y, side) => rX(k, y) + side * (roads[k].w / 2 + roads[k].sw);
  const BLOCKS = [
    // 서빙고로~이촌로 서쪽: 단독·다가구 주택가 (골목 둘)
    { key: 'nw', name: '하나동', base: x => rY('ave', x), offs: [19, 34], x0: 2, x1: 96, west: () => 3, east: y => vEdge('blvd', y, -1), top: x => edgeBot('ring', x), bot: x => edgeTop('ave', x), room: 7, conn: [[48, '하나동 샛길']] },
    // 서빙고로~이촌로 가운데: 학교 앞 골목 하나
    { key: 'nc', name: '학교 앞', base: x => rY('ave', x), offs: [21], x0: 100, x1: 212, west: y => vEdge('blvd', y, 1), east: y => vEdge('side', y, -1), top: x => edgeBot('ring', x), bot: x => edgeTop('ave', x), room: 9 },
    // 이촌로 남쪽 서쪽: 빌라 골목 둘
    { key: 'sw', name: '빌라', base: x => rY('gang', x), offs: [18, 38], x0: 2, x1: 96, west: () => 3, east: y => vEdge('blvd', y, -1), top: x => edgeBot('ave', x), bot: x => edgeTop('gang', x), room: 10, conn: [[40, '빌라 샛길']] },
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
      if (pts.length) { const [lx, ly] = pts[pts.length - 1]; if (lx + 4 >= B.east(ly) - 1) pts.push([B.east(ly) + 2.5, ly]); runs.push(pts.splice(0)); }
      runs = runs.filter(r => r.length >= 4 && r[r.length - 1][0] - r[0][0] >= 14);
      runs.forEach((r, j) => { const k = B.key + i + (j ? '_' + j : ''); GEN_LANES.push({ k, block: B, i }); roads[k] = { name: `${B.name} ${i * 2 + j}길`, style: 'lane', w: 3.2, sw: 0, key: k, gen: true, pts: r, sp: smoothPts(r) }; });
    }
    for (const [cx, nm] of B.conn || []) { // 샛길: 큰길에서 큰길까지 남북으로
      const t = B.top(cx), bt = B.bot(cx), k = B.key + 'c' + cx;
      const pts = [[cx, t - 1.5], [cx + 1.2, t + (bt - t) * 0.35], [cx - 0.8, t + (bt - t) * 0.7], [cx, bt + 1.5]];
      roads[k] = { name: nm, style: 'lane', w: 3, sw: 0, key: k, gen: true, vertical: true, pts, sp: smoothPts(pts) };
    }
  }
  // 아파트 단지 안길: 동마다 출입구 앞을 지난다
  const lane = (k, name, pts, vertical) => { roads[k] = { name, style: 'lane', w: 3.2, sw: 0, key: k, gen: true, vertical: !!vertical, pts, sp: smoothPts(pts) }; };
  lane('dn', '하나아파트 단지 안길', [[211, 103.5], [250, 103.3], [289, 103.2]]);
  lane('ds', '강변아파트 단지 안길', [[96, 159.5], [150, 159.2], [205, 159], [250, 158.8], [289, 158.7]]);
  lane('dsc', '강변아파트 샛길', [[156, 124], [156.4, 140], [156, 158]], true);
  lane('dsc2', '강변아파트 샛길', [[252, 124], [252.4, 140], [252, 158]], true);
  const laneMask = new Uint8Array(W * H);
  const markLane = r => { const half = r.w / 2 + 0.3; for (const [px, py] of r.sp) for (let y = Math.floor(py - half - 1); y <= py + half + 1; y++) for (let x = Math.floor(px - half - 1); x <= px + half + 1; x++) if (x >= 0 && y >= 0 && x < W && y < H && distToCurve(r.sp, x + 0.5, y + 0.5) <= half) laneMask[idx(x, y)] = 1; };
  const genKeys = Object.keys(roads).filter(k => roads[k].gen);
  for (const k of ['trail', 'trail2', ...genKeys]) markLane(roads[k]);
  for (const k of ['trail', 'trail2', ...genKeys, 'side', 'blvd', 'ring', 'ave', 'gang']) paint(roads[k]);
  // 철길은 찻길보다 위: 건널목 말고는 자갈
  for (let x = 0; x < TW; x++) for (let y = Math.floor(RAIL.y0); y < RAIL.y1; y++) if (getG(x, y) !== G.FOREST) setG(x, y, x >= RAIL.crossX[0] && x < RAIL.crossX[1] ? G.SIDEWALK : (y === 57 || y === 59) ? G.RAIL : G.LOT);
  // 강변북로 아래 나들목 (공원으로 내려가는 굴다리 자리는 보도)
  const bridges = [];
  { const bx = 30; for (let y = 193; y < H; y++) for (let x = bx - 8; x < bx + 8; x++) setG(x, y, G.BRIDGE); bridges.push({ x: bx, y0: 200, y1: 226, blocked: true }); }
  // 학교 운동장 (흙)
  rect(118, 76, 46, 16, G.LOT);

  // 계단: 산 → 철길 건널목 → 서빙고로 (걷는 속도가 느려지고 카메라가 물러난다)
  const stairs = [];
  const stair = (x0, x1, ya, yb, main) => { stairs.push({ x0, x1, y0: ya, y1: yb, main }); rect(x0, ya, x1 - x0, yb - ya, G.SIDEWALK); };
  stair(57, 61, 49, RAIL.y0, true);

  // 3. 동(영역): 들어서면 이름이 뜬다
  const regions = [
    { dong: 'haneulsan', x0: 2, y0: 3, x1: 296, y1: 62 },
    { dong: 'sangga', x0: 2, y0: 108, x1: 292, y1: 127 },
    { dong: 'jutaek', x0: 2, y0: 62, x1: 100, y1: 108 },
    { dong: 'hakgyo', x0: 100, y0: 62, x1: 212, y1: 108 },
    { dong: 'danji', x0: 212, y0: 62, x1: 292, y1: 108 },
    { dong: 'villachon', x0: 2, y0: 127, x1: 100, y1: 193 },
    { dong: 'gangbyeon', x0: 100, y0: 127, x1: 292, y1: 193 },
    { dong: 'gongwon', x0: 2, y0: 193, x1: 292, y1: 228 },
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
  // 첫 빈집(튜토리얼): 건널목 건너 서빙고로 바로 아래 주택가 골목
  const firstHouse = bldg({ ...S.house_gate, room: 'home' }, 66, edgeTop('nw2', 66) - 0.5, true);
  firstHouse.state = 'intact'; firstHouse.first = true;
  // 쓰임새 (동부이촌동처럼): 이촌로 북쪽은 상가 줄, 그 뒤 골목은 단독·다가구, 학교 블록, 아파트 단지
  const HOMES = ['house_stone', 'villa_beige', 'house_gate', 'villa_red', 'hanok', 'villa_white', 'house_stone', 'shophouse_grey'];
  const VILLAS = ['villa_red', 'villa_white', 'villa_beige', 'shophouse_grey', 'villa_red', 'house_gate'];
  const SHOPS = ['shophouse_red', 'restaurant', 'bakery', 'shophouse_grey', 'cafe', 'shophouse_red', 'restaurant'];
  // 이촌로 상가 줄 (길 북쪽): 약국 · 편의점 · 파출소 · 우체국 · 의원 · 은행 · 소방서 · 편의점 · 마트 · 주유소
  row('ave', 3, 92, SHOPS, { at: [[14, 'hardware'], [34, 'pharmacy'], [58, 'conv'], [80, 'police']], set: 0.5 });
  row('ave', 108, 205, SHOPS, { at: [[118, 'post'], [150, 'bank'], [180, 'firestation']], set: 0.5 });
  row('ave', 216, 289, SHOPS, { at: [[224, 'conv'], [246, 'mart']], set: 0.5 });
  // 이촌역 출입구: 사거리 남서쪽 모퉁이 (골목 집보다 먼저 자리를 잡는다)
  const subway = bldg({ ...S.subway, near: 1 }, 90, edgeBot('ave', 90) + 7.5);
  // 서쪽 주택가 골목 (단독·다가구)
  for (const L of GEN_LANES.filter(L => L.block.key === 'nw')) row(L.k, 3, 92, HOMES, { at: L.i === 1 ? [[30, 'restaurant']] : [], small: ['house_stone'] });
  // 학교 블록: 초등학교(운동장 앞) · 주민센터 · 성당
  for (const L of GEN_LANES.filter(L => L.block.key === 'nc')) row(L.k, 107, 206, VILLAS, { at: [[112, 'center'], [136, 'school'], [166, 'hospital'], [194, 'church']], small: ['house_stone'] });
  const church = buildings.find(b => b.facility === 'church');
  // 이촌로 남쪽 서쪽: 빌라 골목
  for (const L of GEN_LANES.filter(L => L.block.key === 'sw')) row(L.k, 3, 92, VILLAS, { at: L.i === 2 ? [[24, 'cafe'], [70, 'bakery']] : [], small: ['house_stone'] });
  // 하나아파트 (서빙고로~이촌로 동쪽): 12층 판상형 한 동 + 단지 상가 + 5층 옛 아파트
  const danji = [], apt = (n, cx, front, no) => { const b = bldg({ ...S[n], near: 1 }, cx, front); if (b && no) { b.aptNo = no; b.label = null; danji.push(b); } return b; };
  apt('slab1', 236, rY('dn', 236) - 2, 101);
  bldg({ ...S.sangga, near: 1 }, 266, rY('dn', 266) - 2);
  bldg({ ...S.apt_low, near: 1 }, 283, rY('dn', 283) - 2);
  // 강변 단지 (이촌로~강변북로): 판상형 12층이 남쪽 단지 안길을 보고 서고, 강변북로를 따라 5층 옛 아파트가 줄지어 선다
  apt('slab2', 128, rY('ds', 128) - 2, 102);
  apt('slab1', 182, rY('ds', 182) - 2, 103);
  apt('slab2', 270, rY('ds', 270) - 2, 104);
  bldg({ ...S.sangga, near: 1 }, 230, rY('ds', 230) - 2);
  row('gang', 108, 289, ['apt_low'], { set: 0.5, gap: 2.5, small: [] });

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
  // 동면실: 위쪽 벽에 비상계단 문 자리(328.25~329.75)
  wall(LAB.x0 - 1, LAB.y0 - 1, 3.25, 1.2, 3.2); wall(329.75, LAB.y0 - 1, LAB.x1 + 1 - 329.75, 1.2, 3.2);
  wall(LAB.x0 - 1, LAB.y0, 1, LAB.y1 - LAB.y0 + 1); wall(LAB.x1, LAB.y0, 1, LAB.y1 - LAB.y0 + 1);
  wall(LAB.x0 - 1, LAB.y1, LAB.x1 - LAB.x0 + 2, 1, 2);
  // 비상계단 (동면실 위) · 복도 (서쪽으로 길게)
  wall(325.6, 6.5, 1, 6.5); wall(331.4, 1.8, 1, 11.2);
  wall(301, 1.8, 2.5, 1.2, 3.2); wall(305, 1.8, 26.4, 1.2, 3.2); // 복도 위쪽 벽 (303.5~305: 출입문)
  wall(301, 6.5, 25.6, 1, 2); wall(301, 3, 1, 3.5);
  add({ kind: 'steps', x: 326.6, y: 7.2, w: 4.8, h: 5.0, hgt: 0.05, solid: false, lab: true });
  const box = (kind, x, y, w, h, label, opt = {}) => add({ kind, x, y, w, h, hgt: opt.hgt || 1.2, solid: opt.solid !== false, label, searchable: !!opt.search, color: opt.color });
  // 동면 캡슐: 주인공이 깨어나는 것(시작 연출에서 E 연타로 열린다) + 비어 있는 둘
  add({ kind: 'pod_me', x: 330, y: 17, w: 2.4, h: 3.4, hgt: 1.2, solid: true });
  add({ kind: 'capsule', spr: 'cp_pod_empty', x: 336, y: 17, w: 2.4, h: 3.4, hgt: 1.2, solid: true });
  add({ kind: 'capsule', spr: 'cp_pod_empty', x: 342, y: 17, w: 2.4, h: 3.4, hgt: 1.2, solid: true });
  box('desk', 348, 26, 2, 1.4, '책상', { color: '#5a5048', hgt: 1 }); Object.assign(props[props.length - 1], { spr: 'prop_labdesk', act: 'labdesk', actLabel: '서랍을 뒤진다', iy: 27.8 });
  add({ kind: 'elevator', x: 350.25, y: 14.2, w: 2, h: 1.2, hgt: 3, solid: true, label: '멈춘 엘리베이터', color: '#6a6a66', act: 'elevator', actLabel: '전력이 없다' });
  // 천장에서 떨어진 배관 토막: 휜 비상계단 문을 비틀 지렛대 (손전등을 켜야 보인다). 예전 손전등 자리(소품 수가 같아야 옛 저장이 맞다)
  add({ kind: 'labpipe', x: 327.6, y: 29.2, w: 1.6, h: 0.4, hgt: 0.2, solid: false, label: '쇠파이프', color: '#8a8f94', act: 'labpipe', actLabel: '쇠파이프 줍기', iy: 29.6 });
  add({ kind: 'bottle_lab', x: 307.7, y: 3.6, w: 0.6, h: 0.5, hgt: 0.3, solid: false, label: '빈 병', color: '#9ab8c0', act: 'labbottle', actLabel: '빈 병 줍기', iy: 4.0 });
  add({ kind: 'labexit', x: 328.25, y: 13, w: 1.5, h: 1.2, hgt: 2.4, solid: true, label: '비상계단 문', color: '#3f6a4a', act: 'labexit', actLabel: '문을 연다', iy: 14.8 });
  // 복도: 잠긴 연구실 문, 게시판, 달력, 넘어진 카트, 흩어진 서류, 정수기 옆 빈 병, 끝에 출입문
  add({ kind: 'unitdoor', x: 318.5, y: 3, w: 1.3, h: 0.4, hgt: 2, solid: true, act: 'labroom', actLabel: '문을 연다', label: '연구실 2', iy: 3.9, n: 0 });
  add({ kind: 'unitdoor', x: 309.2, y: 3, w: 1.3, h: 0.4, hgt: 2, solid: true, act: 'labroom', actLabel: '문을 연다', label: '자료실', iy: 3.9, n: 1 });
  add({ kind: 'notice', x: 313.2, y: 3, w: 2, h: 0.3, hgt: 1.7, solid: true, act: 'labnotice', actLabel: '읽기', iy: 3.8 });
  add({ kind: 'notice', x: 323.4, y: 3, w: 0.9, h: 0.3, hgt: 1.7, solid: true, act: 'labcal', actLabel: '달력을 본다', iy: 3.8 });
  add({ kind: 'cart', x: 315.6, y: 5.2, w: 1.4, h: 0.8, hgt: 1, solid: true, label: '넘어진 카트' });
  for (const [px, py] of [[320.6, 5.6], [316.4, 4.4], [311.2, 5.8], [327.6, 5.2]]) add({ kind: 'papers', x: px, y: py, w: 1, h: 0.6, hgt: 0.02, solid: false });
  add({ kind: 'watercooler', x: 306.6, y: 3, w: 0.8, h: 0.6, hgt: 1.4, solid: true, label: '정수기', act: 'labcooler', actLabel: '정수기를 본다', iy: 3.9 });
  add({ kind: 'labexit', x: 303.5, y: 1.8, w: 1.5, h: 1.2, hgt: 2.4, solid: true, label: '출입문', color: '#3f6a4a', act: 'labout', actLabel: '밖으로 나가기', iy: 3.6 });
  add({ kind: 'labdoor', invisible: true, x: LAB.outDoor.x, y: LAB.outDoor.y, w: LAB.outDoor.w, h: LAB.outDoor.h, hgt: 3, solid: false, act: 'labdoor', actLabel: '문을 연다', iy: LAB.outDoor.y + 1.6 });

  // 하늘산: 약수터, 벤치, 쓰러진 나무, 등산 배낭, 이정표
  const spring = sprProp('spring', 17.5, 40.6, 2.4, 1.2, { kind: 'spring', act: 'spring', actLabel: '약수 뜨기', iy: 42.4, hgt: 1.8, around: true });
  add({ kind: 'bench', x: 40, y: 49.2, w: 1.6, h: 0.6, hgt: 0.6, solid: true });
  box('hikerbag', 25, 46.5, 0.9, 0.6, null, { search: true, hgt: 0.6 });
  props[props.length - 1].kind = 'hikerbag';
  sign(36, 24.5, '하늘산 연구소 — 관계자 외 출입 금지');
  sign(26, 33.5, '↓ 약수터 · 하늘계단 · 이촌 건널목 / → 송신탑 전망대');
  sign(56, 52.5, '하늘계단 (계단 316개)');
  sign(70, 23.5, '하늘타워 전망대 — 운영 중단');
  // 계단 그림 + 난간
  for (const s of stairs) {
    add({ kind: 'steps', x: s.x0, y: s.y0, w: s.x1 - s.x0, h: s.y1 - s.y0, hgt: 0.05, solid: false, main: s.main });
    add({ kind: 'rail', x: s.x0 - 0.25, y: s.y0, w: 0.2, h: s.y1 - s.y0, hgt: 1, solid: true }); add({ kind: 'rail', x: s.x1 + 0.05, y: s.y0, w: 0.2, h: s.y1 - s.y0, hgt: 1, solid: true });
  }
  // 철길: 침목·레일, 양쪽 철망 (건널목만 비운다)
  for (let x = 0; x < TW - 7; x += 2) {
    if (x + 2 > RAIL.crossX[0] - 1 && x < RAIL.crossX[1] + 1) continue;
    add({ kind: 'rail', x, y: RAIL.y0 + 0.1, w: 2, h: 0.2, hgt: 1.4, solid: true, horiz: true });
    add({ kind: 'rail', x, y: RAIL.y1 - 0.3, w: 2, h: 0.2, hgt: 1.4, solid: true, horiz: true });
  }
  sign(RAIL.crossX[1] + 0.8, RAIL.y1 + 0.2, '이촌 건널목 — 경의선 · 열차 운행 중단');
  // 공사 자재 더미: 잠긴 문을 비틀 쇠파이프를 처음 구하는 곳 (철길 보수 자재 · 운동장 보수 공사). 늘 그 자리에 파이프가 있다
  const pile = (x, y, loot, label) => add({ kind: 'pipepile', x, y, w: 2.6, h: 0.9, hgt: 0.9, solid: true, searchable: true, size: 'small', label, loot });
  pile(64.2, 52.2, [{ id: 'pipe', n: 1 }, { id: 'scrap', n: 2 }, { id: 'wire', n: 1 }], '철길 보수 자재');
  pile(160, 77.2, [{ id: 'pipe', n: 1 }, { id: 'nails', n: 2 }, { id: 'scrap', n: 1 }], '운동장 공사 자재');
  sign(68.2, 52, '경의선 보수 공사 — 자재 보관');
  // 횡단보도: 이촌역 사거리(이촌로 × 이촌역길), 서빙고로 × 이촌역길, 이촌로 × 서빙고 샛길, 건널목 앞, 강변북로 나들목
  const xw = (x, y, w, h) => add({ kind: 'crosswalk', x, y, w, h, hgt: 0.02, solid: false });
  const xwH = (k, x) => { const y = rY(k, x), r = roads[k]; xw(x - 1.6, y - r.w / 2, 3.2, r.w); }; // 가로 찻길을 남북으로 건너는 줄
  const xwV = (k, y) => { const x = rX(k, y), r = roads[k]; xw(x - r.w / 2, y - 1.6, r.w, 3.2); };
  for (const k of ['ave', 'ring']) { const bx = rX('blvd', rY(k, 100)); xwH(k, bx - 7); xwH(k, bx + 7); xwV('blvd', rY(k, bx) + (k === 'ave' ? 7.5 : 7.5)); }
  xwV('blvd', rY('ave', 100) - 7.5); xwH('ave', rX('side', 119) - 6); xwV('side', 126);
  xwH('ring', (RAIL.crossX[0] + RAIL.crossX[1]) / 2);
  for (const x of [64, 160, 250]) xwH('gang', x);
  // 버스 정류장
  sprProp('busstop', 114, rY('ave', 114) + roads.ave.w / 2 + 0.7, 4.6, 1, { kind: 'busstop', hgt: 2.4 }); // 이촌역 앞 정류장: 길 남쪽 보도 (가게 문 앞을 막지 않게)
  sprProp('busstop', 40, edgeBot('ring', 40) - 1.6, 4.6, 1, { kind: 'busstop', hgt: 2.4 });
  sprProp('busstop', 170, edgeBot('ring', 170) - 1.6, 4.6, 1, { kind: 'busstop', hgt: 2.4 });
  // 멈춘 차들 (찻길 위)
  for (const [k, x] of [['ring', 24], ['ring', 128], ['ring', 186], ['ring', 262], ['ave', 40], ['ave', 140], ['ave', 200], ['ave', 252]]) car(x, rY(k, x) - 1 + (x % 2 ? 1.2 : -1.2) * 0.5, 'h');
  for (const [x, dy] of [[20, -4.5], [48, 1.2], [92, -1.8], [136, 2.6], [178, -4.4], [222, 0.4], [268, -2.2], [286, 3]]) car(x, rY('gang', x) + dy, 'h');
  for (const y of [86, 140, 172]) car(rX('blvd', y) + (y % 2 ? 2.4 : -3.6), y, 'v');
  car(rX('side', 92) - 2.6, 92, 'v');
  // 경계: 서쪽은 침수 지하차도·바리케이드, 서쪽 끝 다리는 사고 차량, 동쪽은 무너진 고가
  add({ kind: 'barrier', x: 3, y: rY('ring', 3) - 4, w: 0.6, h: 8, hgt: 1, solid: true, label: '바리케이드' });
  sign(6, rY('ring', 6) - 5.4, '서빙고 지하차도 — 침수 통제');
  add({ kind: 'barrier', x: 3, y: rY('ave', 3) - 4.5, w: 0.6, h: 9, hgt: 1, solid: true, label: '바리케이드' });
  add({ kind: 'barrier', x: 3, y: rY('gang', 3) - 8, w: 0.6, h: 16, hgt: 1, solid: true, label: '바리케이드' });
  for (const [x, y] of [[-3, 0], [1.6, 1.4], [-1, 3.6], [2.6, 5.4]]) add({ kind: 'wreck', x: 30 + x - 2, y: 204 + y, w: 4, h: 2.4, hgt: 1.3, solid: true });
  add({ kind: 'barrier', x: 22, y: 199.2, w: 16, h: 0.6, hgt: 1, solid: true, label: '바리케이드' });
  sign(40, 197, '하나대교 — 사고 차량으로 통행 불가');
  for (let y = 44; y < 198; y += 5) add({ kind: 'rubble', x: TW - 7 + (y % 3) * 0.6, y, w: 5, h: 4.5, hgt: 2.5, solid: true });
  sign(TW - 10, rY('ring', TW - 10) - 5.6, '통행 금지 — 하늘고가 붕괴');
  sign(TW - 10, rY('ave', TW - 10) - 5, '통행 금지 — 하늘고가 붕괴');
  sign(TW - 12, rY('gang', TW - 12) - 9.4, '강변북로 동쪽 — 고가 붕괴');
  // 강가 난간 (북쪽 산책로 가장자리, 다리·나루 자리는 비운다)
  for (let x = 3; x < TW - 7; x += 2) {
    const c = STREAM.y(x + 1), gap = [110, 196, 236].some(g => Math.abs(x + 1 - g) < 2.2) || Math.abs(x + 1 - 30) < 9;
    if (gap) continue;
    add({ kind: 'rail', x, y: c - STREAM.half - STREAM.walk - 0.35, w: 2, h: 0.2, hgt: 1, solid: true, horiz: true });
  }
  sign(60, STREAM.y(60) - 8.2, '이촌 한강공원 — 강물은 끓여 드세요');
  // 한강공원: 벤치 · 매점 표지 · 농구장 자리
  for (const [x, y] of [[80, 198], [126, 196], [170, 197], [222, 196], [262, 198]]) add({ kind: 'bench', x, y, w: 1.6, h: 0.6, hgt: 0.6, solid: true });
  sign(150, 193.5, '이촌 한강공원 ← 나들목 · 수영장 · 농구장 →');
  // 학교 운동장: 골대 자리 표지
  sign(120, 75, '하나초등학교 운동장');
  // 지하철 입구 안내
  if (subway) sign(subway.x - 0.8, subway.y + subway.d + 0.2, '이촌역 2번 출구 — 침수로 폐쇄');
  // 표지판
  sign(108, edgeBot('ring', 108) + 0.4, '↓ 이촌역 · 이촌로 상가 · 한강공원');
  sign(74, edgeBot('ring', 74) + 0.6, '하나동 주택가 — 건널목 앞 첫 집');
  sign(216, edgeBot('ring', 216) + 0.6, '하나아파트 →');
  // 사람의 흔적: 집 앞
  // 문 앞은 비워 둔다: 드나드는 자리에 분리수거함·흔적이 놓이면 나오자마자 끼인다
  const doorXs = b => (b.doors || [0.5]).map(f => b.x + b.w * f);
  const nearDoor = (x, y, w) => buildings.some(b => b.enterable && doorXs(b).some(dx => x < dx + 2.2 && dx - 2.2 < x + w) && y > b.y + b.d - 1 && y < b.y + b.d + 4);
  const TRACE = ['trace_laundry', 'trace_toy']; // 밖에 있을 법한 것만 (식탁·액자가 골목에 나와 있을 리 없고, 다섯 달 지난 라면 그릇도 말이 안 된다)
  const laneOf = (blk, i) => (GEN_LANES.find(L => L.block.key === blk && L.i === i) || {}).k;
  [[36, laneOf('nw', 1)], [80, laneOf('nw', 2)], [140, laneOf('nc', 1)], [20, laneOf('sw', 1)], [60, laneOf('sw', 2)]].forEach(([x, k], i) => {
    if (!k) return; const y = rY(k, x) + 2.2, kind = TRACE[i % TRACE.length]; if (nearDoor(x, y, 1.8)) return;
    add({ kind, x, y, w: kind === 'trace_table' ? 1.8 : 1.4, h: 0.8, hgt: 0.9, solid: kind === 'trace_table', trace: true });
  });
  // 분리수거함 · 헌옷수거함 (골목·단지 안길)
  for (const [x, k] of [[24, laneOf('nw', 1)], [70, laneOf('nw', 2)], [96, laneOf('sw', 1)], [170, laneOf('nc', 1)], [228, 'dn'], [200, 'ds']]) if (k && !nearDoor(x, rY(k, x) - 3.2, 1.2)) add({ kind: 'recyclebin', x, y: rY(k, x) - 3.2, w: 1.2, h: 0.8, hgt: 1, solid: true, searchable: true });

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
    if (underArt(x, y, 1.4, 1)) continue; // 건물 그림(지붕) 밑에는 아무것도 두지 않는다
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
      tree(x - 0.25, y - 0.25).street = true;
    }
  };
  street('blvd', -1, 9, 74, 180); street('blvd', 1, 9, 74, 180); street('side', -1, 10, 74, 180);
  street('ave', -1, 10, 8, 290); street('ave', 1, 12, 8, 290); street('ring', 1, 11, 10, 290); street('gang', -1, 12, 8, 290);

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
    town: { x0: 0, y0: 0, x1: TW, y1: TH }, stairs, bigRoad: { y0: rY('ave', 150) - 4, y1: rY('ave', 150) + 4 }, roads, stream: STREAM, rail: RAIL, footSp,
    spring, firstHouse, towerB: tower, labB: lab, churchB: church, vec: true };
  buildCollision(map);
  map.valid = validate(map);
  map.seed = seed; map.genTries = 0;
  return map;
}

function onStairs(map, x, y) { return (map.stairs || []).find(s => x >= s.x0 - 0.3 && x <= s.x1 + 0.3 && y >= s.y0 && y <= s.y1) || null; }
