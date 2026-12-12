// 시드로 하나시 맵을 만든다 (기획서 7장).
// 결과: { seed, W, H, ground(Uint8Array), regions[], buildings[], props[], start, base, riverY(x) }

const G = { LOT: 0, ASPHALT: 1, SIDEWALK: 2, ALLEY: 3, FOREST: 4, WATER: 5, BANK: 6, PARK: 7, FIELD: 8, PLAZA: 9, RUBBLE: 10, RAIL: 11, GRASS: 12, BRIDGE: 13 };
const G_SOLID = new Set([G.FOREST, G.WATER, G.RUBBLE]);

function generateMap(seed) {
  if (typeof buildFixedMap === 'function') return buildFixedMap(seed); // 2026-12-08: 고정 맵으로 전환 (아래 시드 생성기는 참고용으로 남김)
  for (let t = 0; t < CONFIG.maxGenTries; t++) {
    const m = buildMap(seed + t * 7919);
    if (m.valid) { m.seed = seed; m.genTries = t + 1; return m; }
  }
  const m = buildMap(seed); // 마지막 수단: 검증 실패한 맵이라도 연다 (게임이 멈추지 않게)
  m.seed = seed; m.genTries = -1;
  return m;
}

function buildMap(seed) {
  const W = CONFIG.mapW, H = CONFIG.mapH, R = makeRng(seed);
  const ground = new Uint8Array(W * H);
  const idx = (x, y) => y * W + x;
  const setG = (x, y, g) => { if (x >= 0 && y >= 0 && x < W && y < H) ground[idx(x, y)] = g; };
  const getG = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? ground[idx(x, y)] : G.FOREST);
  const fillRect = (x0, y0, w, h, g, onlyIf) => {
    for (let y = Math.max(0, y0 | 0); y < Math.min(H, (y0 + h) | 0); y++)
      for (let x = Math.max(0, x0 | 0); x < Math.min(W, (x0 + w) | 0); x++)
        if (!onlyIf || onlyIf(ground[idx(x, y)])) ground[idx(x, y)] = g;
  };

  // 1. 틀과 산
  const M = CONFIG.mountain;
  const edgeN = (i, k) => Math.round(Math.sin(i * 0.07 + k) * 2 + Math.sin(i * 0.023 + k * 3) * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const m = M + edgeN(x + y, seed % 97);
    if (x < m || y < m || x >= W - m || y >= H - m) ground[idx(x, y)] = G.FOREST;
  }

  // 2. 강: 세로 중간~아래쪽 사이, 완만한 곡선
  const ry = Math.round(R.range(H * 0.52, H * 0.68));
  const amp = R.range(6, 12), f1 = R.range(0.006, 0.012), p1 = R.range(0, 6.28), f2 = R.range(0.017, 0.025), p2 = R.range(0, 6.28);
  const riverY = (x) => ry + amp * Math.sin(x * f1 + p1) + amp * 0.35 * Math.sin(x * f2 + p2);
  const RH = CONFIG.riverHalf, RW = RIVERSIDE_ROAD_W;
  for (let x = 0; x < W; x++) {
    const c = riverY(x);
    for (let y = Math.floor(c - RH - 3 - RW - 6); y <= Math.ceil(c + RH + 3 + RW + 6); y++) {
      const d = y - c;
      const ad = Math.abs(d);
      if (getG(x, y) === G.FOREST && ad > RH) continue;
      if (ad <= RH) setG(x, y, G.WATER);
      else if (ad <= RH + 3) setG(x, y, G.BANK);
      else if (ad <= RH + 3 + RW) setG(x, y, G.ASPHALT);     // 강변도로
      else setG(x, y, G.PARK);                                  // 강변공원 띠
    }
  }
  const riverTop = ry - amp * 1.35 - RH - 3 - RW - 6;    // 위쪽 영역 아래 끝
  const riverBot = ry + amp * 1.35 + RH + 3 + RW + 6;

  // 3. 영역 나누기: 강 위 2개, 아래 1~2개
  const top0 = M + 4, bot1 = H - M - 4, left0 = M + 4, right1 = W - M - 4;
  const splitA = Math.round(R.range(320, 480));
  const fourDongs = (bot1 - riverBot) > 120 && R.chance(0.6);
  const splitB = Math.round(fourDongs ? R.range(300, 500) : R.range(250, 550));
  const half = ARTERIAL_W / 2;
  const regions = [
    { x0: left0, y0: top0, x1: splitA - half, y1: Math.floor(riverTop), side: 'north' },
    { x0: splitA + half, y0: top0, x1: right1, y1: Math.floor(riverTop), side: 'north' },
  ];
  if (fourDongs) {
    regions.push({ x0: left0, y0: Math.ceil(riverBot), x1: splitB - half, y1: bot1, side: 'south' });
    regions.push({ x0: splitB + half, y0: Math.ceil(riverBot), x1: right1, y1: bot1, side: 'south' });
  } else {
    regions.push({ x0: left0, y0: Math.ceil(riverBot), x1: right1, y1: bot1, side: 'south' });
  }

  // 4. 큰길: 위쪽 세로 큰길(splitA), 아래쪽 세로 큰길(splitB, 4동일 때)
  const arterial = (x, y0, y1) => {
    for (let y = Math.floor(y0); y < Math.ceil(y1); y++) for (let dx = -half; dx < half; dx++) {
      const g = getG(x + dx, y);
      if (g === G.WATER) continue;
      setG(x + dx, y, G.ASPHALT);
    }
  };
  arterial(splitA, top0 - 6, riverY(splitA) - RH - 3);
  const bridgeXs = [splitA, fourDongs ? splitB : (Math.abs(splitB - splitA) > 150 ? splitB : (splitA > 400 ? splitA - 220 : splitA + 220))];
  arterial(bridgeXs[1], riverY(bridgeXs[1]) + RH + 3, fourDongs ? bot1 + 6 : riverBot + 2);
  arterial(splitA, riverY(splitA) + RH + 3, riverBot + 2);
  arterial(bridgeXs[1], riverTop - 2, riverY(bridgeXs[1]) - RH - 3);

  // 다리 2개: 하나는 걸어서, 하나는 차량 화재 잔해로 막힘
  const blockedIdx = R.int(0, 1);
  const bridges = [];
  bridgeXs.forEach((bx, i) => {
    const c = riverY(bx);
    for (let y = Math.floor(c - RH - 3); y <= Math.ceil(c + RH + 3); y++) for (let dx = -half + 1; dx < half - 1; dx++) setG(bx + dx, y, G.BRIDGE);
    bridges.push({ x: bx, y0: c - RH - 3, y1: c + RH + 3, blocked: i === blockedIdx });
  });

  // 터널: 위쪽 큰길 끝 + 강변도로 한쪽 끝
  const tunnels = [];
  const carveTunnel = (x0, y0, w, h, tx, ty) => {
    fillRect(x0, y0, w, h, G.ASPHALT);
    tunnels.push({ x: tx, y: ty });
  };
  carveTunnel(splitA - half, 8, ARTERIAL_W, top0, splitA, 10);
  { // 강변도로 왼쪽 또는 오른쪽 끝
    const left = R.chance(0.5);
    const x = left ? 0 : W - M - 6, c = riverY(left ? 15 : W - 15);
    for (let xx = x; xx < x + M + 6; xx++) for (let y = Math.round(c - RH - 3 - RW); y < Math.round(c - RH - 3); y++) setG(xx, y, G.ASPHALT);
    tunnels.push({ x: left ? 10 : W - 10, y: Math.round(c - RH - 3 - RW / 2), side: left ? 'W' : 'E' });
  }

  // 5. 동 고르기: 3~4개, 주거 동 최소 1개
  const keys = Object.keys(DONGS).filter(k => !DONGS[k].fixedOnly);
  let chosen;
  for (;;) {
    chosen = R.shuffle(keys.slice()).slice(0, regions.length);
    if (chosen.some(k => DONGS[k].residential)) break;
  }
  regions.forEach((r, i) => { r.dong = chosen[i]; r.id = i + 1; r.name = DONGS[chosen[i]].name; });

  // 6. 동마다 도로망 → 블록 → 건물
  const buildings = [], props = [];
  const startRegion = R.pick(regions.filter(r => DONGS[r.dong].residential));
  for (const r of regions) layoutRegion(r);

  function layoutRegion(r) {
    const st = DONG_STYLE[DONGS[r.dong].style];
    const groundType = G[st.ground];
    fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, groundType, g => g === G.LOT);
    // 도로 격자
    const cutsX = [], cutsY = [];
    for (let p = r.x0 + R.range(st.blockW[0] * 0.5, st.blockW[1]); p < r.x1 - st.blockW[0] * 0.6; p += R.range(st.blockW[0], st.blockW[1]) + st.road) cutsX.push(Math.round(p));
    for (let p = r.y0 + R.range(st.blockH[0] * 0.6, st.blockH[1]); p < r.y1 - st.blockH[0] * 0.6; p += R.range(st.blockH[0], st.blockH[1]) + st.road) cutsY.push(Math.round(p));
    const roadG = st.road < 5 ? G.ALLEY : G.ASPHALT;
    const isFree = g => g !== G.WATER && g !== G.FOREST && g !== G.BRIDGE;
    for (const cx of cutsX) fillRect(cx, r.y0 - 2, st.road, r.y1 - r.y0 + 4, roadG, isFree);
    for (const cy of cutsY) fillRect(r.x0 - 2, cy, r.x1 - r.x0 + 4, st.road, roadG, isFree);
    // 위쪽 영역의 남쪽 끝(강변공원)과 맞닿는 블록이 도로에 닿도록 남쪽 가장자리 도로
    const xs = [r.x0, ...cutsX.flatMap(c => [c, c + st.road]), r.x1];
    const ys = [r.y0, ...cutsY.flatMap(c => [c, c + st.road]), r.y1];
    r.blocks = [];
    for (let j = 0; j < ys.length; j += 2) for (let i = 0; i < xs.length; i += 2) {
      let b = { x: xs[i], y: ys[j], w: xs[i + 1] - xs[i], h: ys[j + 1] - ys[j] };
      if (b.w < 8 || b.h < 6) continue;
      if (st.sidewalk) { // 보도
        const s = st.sidewalk;
        fillRect(b.x, b.y, b.w, s, G.SIDEWALK, isFree); fillRect(b.x, b.y + b.h - s, b.w, s, G.SIDEWALK, isFree);
        fillRect(b.x, b.y, s, b.h, G.SIDEWALK, isFree); fillRect(b.x + b.w - s, b.y, s, b.h, G.SIDEWALK, isFree);
        b = { x: b.x + s, y: b.y + s, w: b.w - 2 * s, h: b.h - 2 * s };
      }
      r.blocks.push(b);
    }
    // 블록 용도: 일부는 공원·주말농장
    for (const b of r.blocks) {
      b.use = 'bldg';
      const c = blockClear(b);
      if (c < 0.85) { b.use = 'skip'; continue; } // 강·산에 걸친 블록은 비움
    }
    const parkable = r.blocks.filter(b => b.use === 'bldg');
    if (parkable.length > 4 && (r.dong === 'mulangae' || r.dong === 'byeolbit' || R.chance(0.35))) {
      const b = R.pick(parkable); b.use = (r.dong === 'mulangae' || r.dong === 'byeolbit') ? 'farm' : 'park';
      fillRect(b.x, b.y, b.w, b.h, b.use === 'farm' ? G.FIELD : G.PARK);
    }
    if (r.dong === 'cheolgil') { // 녹슨 철길 한 줄
      const b = R.pick(parkable);
      if (b && b.use === 'bldg') { b.use = 'rail'; fillRect(b.x, b.y + Math.floor(b.h / 2) - 2, b.w, 4, G.RAIL); }
    }
    for (const b of r.blocks) if (b.use === 'bldg') fillBlock(r, st, b);
  }

  function blockClear(b) { // 블록 안에 막힌 땅이 없는 비율
    let ok = 0, n = 0;
    for (let y = b.y; y < b.y + b.h; y += 2) for (let x = b.x; x < b.x + b.w; x += 2) { n++; if (!G_SOLID.has(getG(x, y)) && getG(x, y) !== G.BANK) ok++; }
    return n ? ok / n : 0;
  }

  function fillBlock(r, st, b) {
    const rows = [];
    const d0 = R.int(st.bd[0], st.bd[1]);
    // 남쪽 줄(정면이 남쪽 도로를 향함)
    rows.push({ y: b.y + b.h - d0, d: d0 });
    // 블록이 깊으면 북쪽 줄 + 사이 골목
    const alley = st.bldg === 'apt' || st.bldg === 'tower' ? 10 : 3;
    let yCursor = b.y + b.h - d0 - alley;
    while (yCursor - b.y >= st.bd[0] && rows.length < (st.bldg === 'apt' ? 3 : 2)) {
      const d = Math.min(R.int(st.bd[0], st.bd[1]), yCursor - b.y);
      rows.push({ y: yCursor - d, d });
      if (st.bldg !== 'apt' && st.bldg !== 'tower') fillRect(b.x, yCursor, b.w, alley, G.ALLEY);
      yCursor -= d + alley;
    }
    for (const row of rows) {
      let x = b.x + R.int(0, Math.max(0, st.gap[1]));
      while (x + st.bw[0] <= b.x + b.w) {
        const kind = st.bldg;
        const variants = spriteVariants(kind);
        let w, sprite = null;
        if (variants.length) { sprite = R.pick(variants); w = spriteSize(sprite).w; if (x + w > b.x + b.w) break; }
        else { w = Math.min(R.int(st.bw[0], st.bw[1]), b.x + b.w - x); if (w < st.bw[0]) break; }
        const floors = R.int(st.floors[0], st.floors[1]);
        const bl = { x, y: row.y, w, d: row.d, kind, floors, dong: r.dong, region: r.id, enterable: R.chance(0.22), state: null, facility: null };
        if (sprite) { const dS = Math.min(row.d, spriteSize(sprite).d); bl.y = row.y + row.d - dS; bl.d = dS; bl.sprite = sprite; }
        if (!overlapsSolid(bl)) buildings.push(bl);
        x += w + R.int(st.gap[0], st.gap[1]);
      }
    }
  }

  function overlapsSolid(bl) {
    for (let y = bl.y; y < bl.y + bl.d; y++) for (let x = bl.x; x < bl.x + bl.w; x++) {
      const g = getG(x, y);
      if (G_SOLID.has(g) || g === G.ASPHALT || g === G.BRIDGE || g === G.BANK) return true;
    }
    return false;
  }

  // 7. 시설 배치
  assignFacilities();
  function assignFacilities() {
    const small = buildings.filter(b => ['shop', 'house', 'villa', 'shack'].includes(b.kind) && b.w <= 13);
    const takeNear = (pool, n, filter) => {
      const out = [];
      for (const b of R.shuffle(pool.slice())) { if (out.length >= n) break; if (!b.facility && filter(b)) out.push(b); }
      return out;
    };
    // 편의점: 브랜드 A·B·C, 같은 브랜드끼리 300m 이상
    const nConv = R.int(...FACILITY_RULES.conv);
    const convs = [];
    for (const b of R.shuffle(small.slice())) {
      if (convs.length >= nConv) break;
      if (b.facility) continue;
      const brand = 'ABC'[convs.length % 3];
      const far = convs.every(o => o.brand !== brand || Math.hypot(o.x - b.x, o.y - b.y) >= 300);
      const notClustered = convs.every(o => Math.hypot(o.x - b.x, o.y - b.y) >= 60);
      if (far && notClustered) {
        b.facility = 'conv'; b.brand = brand; b.kind = 'shop'; b.floors = 1; convs.push(b);
        fitFacility(b, 'bld_conv');
      }
    }
    { // 약국: 주거·상업 동 우선, 없으면 아무 작은 건물
      const n = R.int(...FACILITY_RULES.pharmacy);
      let ph = takeNear(small, n, b => DONGS[b.dong].residential || b.dong === 'jangteo' || b.dong === 'yurisup');
      if (ph.length < n) ph = ph.concat(takeNear(small.filter(b => !ph.includes(b)), n - ph.length, () => true));
      for (const b of ph) { b.facility = 'pharmacy'; b.kind = 'shop'; b.floors = Math.min(b.floors, 2); fitFacility(b, 'bld_pharmacy'); }
    }
    const hwPool = small.filter(b => b.region !== startRegion.id);
    const hwPref = hwPool.filter(b => b.dong === 'jangteo' || b.dong === 'cheolgil');
    for (const b of takeNear(hwPref.length ? hwPref : hwPool, R.int(...FACILITY_RULES.hardware), () => true)) { b.facility = 'hardware'; b.kind = 'shop'; fitFacility(b, 'bld_hardware'); }
    const big = buildings.filter(b => b.w >= 16 && !b.facility);
    if (chosen.includes('jangteo')) { const m = big.find(b => b.dong === 'jangteo') || small.filter(b => b.dong === 'jangteo').sort((a, c) => c.w - a.w)[0]; if (m) { m.facility = 'mart'; m.kind = 'mart'; m.floors = 2; } }
    if (chosen.includes('yurisup')) { const f = buildings.find(b => b.dong === 'yurisup' && !b.facility); if (f) { f.facility = 'firestation'; } }
    { // 학교: 주거 동에 1
      let pool = buildings.filter(b => DONGS[b.dong].residential && !b.facility && b.w >= 9);
      if (!pool.length) pool = buildings.filter(b => !b.facility && b.w >= 9);
      if (!pool.length) pool = buildings.filter(b => DONGS[b.dong].residential && !b.facility).sort((a, c) => c.w * c.d - a.w * a.d).slice(0, 3);
      const s = R.pick(pool); if (s) { s.facility = 'school'; s.kind = 'school'; s.floors = 3; }
    }
    // 산업시설: 달무리·유리숲·물안개·철길동 중 최대 2곳
    let ind = 0;
    for (const k of R.shuffle(['dalmuri', 'yurisup', 'mulangae', 'cheolgil'])) {
      if (ind >= 2 || !chosen.includes(k)) continue;
      const pool = buildings.filter(b => b.dong === k && !b.facility).sort((a, c) => c.w * c.d - a.w * a.d);
      if (pool[0]) { pool[0].facility = 'industrial'; pool[0].kind = 'plant'; ind++; }
    }
    // 주유소: 큰길·도로에 닿은 자리 1~2곳 (서로 200m 이상)
    const gasN = R.int(...FACILITY_RULES.gas), gas = [];
    const road = g => g === G.ASPHALT || g === G.SIDEWALK;
    const roadSide = b => road(getG(b.x - 1, b.y + b.d - 1)) || road(getG(b.x + b.w, b.y + b.d - 1)) || road(getG(b.x + b.w / 2 | 0, b.y + b.d + 1));
    const gasPool = R.shuffle(buildings.filter(b => !b.facility && b.region !== startRegion.id && roadSide(b)));
    gasPool.sort((a, c) => (c.w >= 8) - (a.w >= 8)); // 그림이 들어갈 만큼 넓은 자리 먼저
    for (const b of gasPool) {
      if (gas.length >= gasN) break;
      if (gas.some(o => Math.hypot(o.x - b.x, o.y - b.y) < 200)) continue;
      b.facility = 'gas'; b.kind = 'shop'; b.floors = 1; fitFacility(b, 'bld_gas'); gas.push(b);
    }
    // 들어갈 수 있는 건물과 가게 상태
    for (const b of buildings) {
      if (b.facility) b.enterable = true;
      if (!b.enterable) continue;
      const lowland = Math.abs(b.y + b.d - riverY(b.x)) < 70;
      const roll = R.next();
      b.state = roll < 0.2 ? 'intact' : roll < 0.65 ? 'looted' : (lowland && roll < 0.75) ? 'flooded' : roll < 0.75 ? 'looted' : 'shuttered';
    }
  }

  // 8. 주유소: 큰길변 빈자리에 작은 구조물
  // (1단계에서는 표시만. 큰길 옆 블록 가장자리에 둔다)

  // 9. 길 위 소품
  placeProps();
  function placeProps() {
    const occupied = (x, y, w, h) => {
      for (const b of buildings) if (x < b.x + b.w + 0.5 && b.x - 0.5 < x + w && y < b.y + b.d + 1.5 && b.y - 0.5 < y + h) return true;
      return false;
    };
    const add = (p) => props.push(p);
    // 큰길·도로 위 멈춘 차
    for (let n = 0; n < 900; n++) {
      const x = R.int(M, W - M), y = R.int(M, H - M);
      const g = getG(x, y);
      if (g !== G.ASPHALT && g !== G.BRIDGE) continue;
      // 도로 방향 추정
      const horiz = getG(x - 3, y) === g && getG(x + 3, y) === g;
      const vert = getG(x, y - 3) === g && getG(x, y + 3) === g;
      const along = horiz && !vert ? 'h' : vert && !horiz ? 'v' : R.chance(0.5) ? 'h' : 'v';
      const w = along === 'h' ? 4.2 : 1.9, h = along === 'h' ? 1.9 : 4.2;
      const cx = x + R.range(-0.5, 0.5), cy = y + R.range(-0.5, 0.5);
      if (props.some(p => p.solid && Math.abs(p.x - cx) < 5 && Math.abs(p.y - cy) < 5)) continue;
      if (g === G.BRIDGE && bridges.some(b => !b.blocked && Math.abs(b.x - x) < half)) { if (R.chance(0.5)) continue; }
      add({ kind: 'car', x: cx - w / 2, y: cy - h / 2, w, h, hgt: 1.4, solid: true, color: R.pick(['#6f6a5e', '#4f5a5c', '#7a5a4a', '#8a8576', '#3e4440']), dir: along, searchable: true });
    }
    // 막힌 다리: 불탄 차 잔해로 완전히 막음
    for (const br of bridges.filter(b => b.blocked)) {
      const yc = (br.y0 + br.y1) / 2;
      for (let dx = -half + 1; dx < half - 1; dx += 2.2) add({ kind: 'wreck', x: br.x + dx, y: yc - 1, w: 2.3, h: 3, hgt: 1.3, solid: true, color: '#2d2a27' });
    }
    // 보도·골목·공원 가장자리 소품
    for (let y = M; y < H - M; y += 2) for (let x = M; x < W - M; x += 2) {
      const g = getG(x, y);
      const r = hash2(x, y, seed);
      if (g === G.SIDEWALK) {
        if (r < 0.09 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true });
        else if (r < 0.13 && !occupied(x, y, 1, 1)) add({ kind: 'pole', x: x + 0.35, y: y + 0.35, w: 0.3, h: 0.3, hgt: 7, solid: true });
        else if (r < 0.15) add({ kind: 'bench', x, y, w: 1.6, h: 0.6, hgt: 0.6, solid: true });
        else if (r < 0.165) add({ kind: 'sign', x: x + 0.4, y: y + 0.4, w: 0.2, h: 0.2, hgt: 2.6, solid: true });
        else if (r < 0.168 && !occupied(x, y, 3, 1)) add({ kind: 'busstop', x, y, w: 3, h: 1, hgt: 2.4, solid: true });
      } else if (g === G.PARK || g === G.GRASS) {
        if (r < 0.05 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true });
        else if (r < 0.16) add({ kind: 'weeds', x, y, w: 1.4, h: 0.8, hgt: 0.7, solid: false });
      } else if (g === G.ALLEY) {
        if (r < 0.025 && !occupied(x, y, 1, 1)) add({ kind: 'pot', x, y, w: 0.6, h: 0.5, hgt: 0.6, solid: false });
        else if (r < 0.04 && !occupied(x, y, 2, 1)) add({ kind: 'bike', x, y, w: 1.6, h: 0.5, hgt: 0.9, solid: false });
      } else if (g === G.PLAZA) {
        if (r < 0.02 && !occupied(x, y, 1, 1)) add({ kind: 'tree', x: x + 0.25, y: y + 0.25, w: 0.5, h: 0.5, hgt: 5, solid: true });
        else if (r < 0.03) add({ kind: 'cart', x, y, w: 0.9, h: 0.6, hgt: 0.9, solid: false });
      } else if (g === G.LOT) {
        if (r < 0.03) add({ kind: 'weeds', x, y, w: 1.4, h: 0.8, hgt: 0.7, solid: false });
      }
      // 어디서나 낙엽 더미·잡초 (빈 화면 방지)
      if ((g === G.ASPHALT || g === G.SIDEWALK || g === G.ALLEY || g === G.PLAZA) && r > 0.97) add({ kind: R.chance(0.5) ? 'leaves' : 'weeds', x, y, w: 1.2, h: 0.7, hgt: 0.3, solid: false });
    }
    // 헌옷수거함·분리수거함: 주거 동 골목, 건물 앞
    const homes = buildings.filter(b => DONGS[b.dong].residential && !b.facility);
    for (const b of R.shuffle(homes.slice()).slice(0, R.int(6, 10))) add({ kind: 'clothesbin', x: b.x + b.w + 0.2, y: b.y + b.d - 1.2, w: 1, h: 0.8, hgt: 1.6, solid: true, searchable: true });
    for (const b of R.shuffle(homes.slice()).slice(0, R.int(6, 10))) add({ kind: 'recyclebin', x: b.x - 1.4, y: b.y + b.d - 1.1, w: 1.2, h: 0.8, hgt: 1.1, solid: true, searchable: true });
    // 사람의 흔적 (2장): 파밍 대상이 아니라 '보는' 대상. 주거 동의 집 앞에
    const TRACE = ['trace_laundry', 'trace_toy']; // 밖에 있을 법한 것만 (식탁·액자가 골목에 나와 있을 리 없고, 다섯 달 지난 라면 그릇도 말이 안 된다)
    const homes2 = R.shuffle(buildings.filter(b => DONGS[b.dong].residential || b.kind === 'house' || b.kind === 'villa').slice());
    let tn = 0;
    for (const b of homes2) {
      if (tn >= 14) break;
      const x = b.x + R.range(0.5, Math.max(0.6, b.w - 2)), y = b.y + b.d + 0.4;
      if (G_SOLID.has(getG(x | 0, (y + 1) | 0))) continue;
      const kind = TRACE[tn % TRACE.length];
      add({ kind, x, y, w: kind === 'trace_table' ? 1.8 : 1.4, h: 0.8, hgt: 0.9, solid: kind === 'trace_table', trace: true });
      tn++;
    }
    // 막힌 터널 앞 돌무더기
    for (const t of tunnels) add({ kind: 'rubble', x: t.x - 6, y: t.y - 3, w: 12, h: 4, hgt: 2.5, solid: true });
  }

  // 10. 시작 지점과 기본 캠프: 시작 동의 집 한 채
  const homes = buildings.filter(b => b.region === startRegion.id && !b.facility && b.kind !== 'apt');
  const cx = (startRegion.x0 + startRegion.x1) / 2, cy = (startRegion.y0 + startRegion.y1) / 2;
  homes.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
  const base = homes[0] || buildings.find(b => b.region === startRegion.id) || buildings[0];
  base.isBase = true; base.enterable = true; base.state = 'intact'; base.facility = base.facility || 'home';
  const start = { x: base.x + base.w / 2, y: base.y + base.d + 1.2 };

  const map = { W, H, ground, regions, buildings, props, start, base, startRegion, riverY, bridges, tunnels, G };
  buildCollision(map);
  map.valid = validate(map);
  return map;
}

// 건물 그림 (에셋): 종류별 변형 목록과 그림 크기(m)
function spriteVariants(kind) {
  if (typeof ASSET_DATA === 'undefined') return [];
  return Object.keys(ASSET_DATA).filter(k => k === 'bld_' + kind || k.startsWith('bld_' + kind + '_')).sort();
}
function spriteSize(name) {
  const m = ASSET_DATA[name].meta;
  return { w: Math.max(2, Math.round(m.w / CONFIG.ppm)), d: Math.max(2, Math.round(m.h / CONFIG.ppm * 0.45)) };
}

// 건물 그림이 있으면 바닥 면적을 그림에 맞춘다 (정면 바닥선은 그대로, 가운데 정렬)
function fitFacility(b, name) { // 시설 그림이 원래 자리보다 넓으면 그림 없이 둔다 (이웃과 겹치지 않게)
  if (typeof ASSET_DATA === 'undefined' || !ASSET_DATA[name]) { b.sprite = null; return; }
  if (spriteSize(name).w > b.w + 0.5) { b.sprite = null; return; }
  fitToSprite(b, name);
}
function fitToSprite(b, name) {
  if (typeof ASSET_DATA === 'undefined' || !ASSET_DATA[name]) return;
  const m = ASSET_DATA[name].meta, wM = m.w / CONFIG.ppm, dM = Math.max(2, Math.round(m.h / CONFIG.ppm * 0.45));
  const cx = b.x + b.w / 2, front = b.y + b.d;
  b.w = Math.max(2, Math.round(wM)); b.x = Math.round(cx - b.w / 2);
  b.d = dM; b.y = front - dM; b.sprite = name;
}

// 0.25m 충돌 격자 (0.5m였을 때는 가구가 그림보다 최대 25cm씩 커져, 눈으로는 지나갈 틈이 막혀 있었다)
function buildCollision(map) {
  const S = 4, CW = map.W * S, CH = map.H * S;
  const col = new Uint8Array(CW * CH);
  for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) if (G_SOLID.has(map.ground[y * map.W + x])) {
    for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) col[(y * S + a) * CW + x * S + b] = 1;
  }
  const mark = (x, y, w, h) => {
    for (let cy = Math.floor(y * S); cy < Math.ceil((y + h) * S); cy++) for (let cx = Math.floor(x * S); cx < Math.ceil((x + w) * S); cx++)
      if (cx >= 0 && cy >= 0 && cx < CW && cy < CH) col[cy * CW + cx] = 1;
  };
  for (const b of map.buildings) mark(b.x, b.y, b.w, b.d);
  for (const p of map.props) if (p.solid && !p.gone) mark(p.x, p.y, p.w, p.h);
  map.col = col; map.colW = CW; map.colH = CH; map.colS = S;
}

// 주인공 발밑 상자(footW×footH)가 (x, y)에 설 수 있는가. Player.collides와 같은 점을 본다
function footFree(map, x, y) {
  const hw = CONFIG.footW / 2, hh = CONFIG.footH, e = 0.001;
  for (const [px, py] of [[x - hw, y - hh], [x + hw - e, y - hh], [x - hw, y - e], [x + hw - e, y - e], [x, y - hh], [x, y - e], [x - hw, y - hh / 2], [x + hw - e, y - hh / 2]])
    if (isBlocked(map, px, py)) return false;
  return true;
}
function isBlocked(map, x, y) { // 월드 좌표(m)
  const cx = Math.floor(x * map.colS), cy = Math.floor(y * map.colS);
  if (cx < 0 || cy < 0 || cx >= map.colW || cy >= map.colH) return true;
  return map.col[cy * map.colW + cx] === 1;
}

// 검증: 시작 지점에서 모든 동과 들어갈 수 있는 건물 입구까지 걸어서 갈 수 있는가 (플러드 필)
function validate(map) {
  const { col, colW: CW, colH: CH, colS: S } = map;
  // 주인공 발밑 상자가 들어가는 칸만 따라 탐색
  const free = (cx, cy) => cx > 0 && cy > 0 && cx < CW - 1 && cy < CH - 1 && footFree(map, (cx + 0.5) / S, (cy + 0.5) / S);
  const seen = new Uint8Array(CW * CH);
  const sx = Math.floor(map.start.x * S), sy = Math.floor(map.start.y * S);
  if (!free(sx, sy)) return false;
  const q = new Int32Array(CW * CH); let h = 0, t = 0;
  q[t++] = sy * CW + sx; seen[sy * CW + sx] = 1;
  while (h < t) {
    const i = q[h++], x = i % CW, y = (i / CW) | 0;
    const nb = [i - 1, i + 1, i - CW, i + CW];
    for (const j of nb) { if (seen[j]) continue; const nx = j % CW, ny = (j / CW) | 0; if (Math.abs(nx - x) > 1) continue; if (free(nx, ny)) { seen[j] = 1; q[t++] = j; } }
  }
  map.reach = seen;
  let bad = 0;
  for (const b of map.buildings) {
    if (!b.enterable) continue;
    const dx = Math.floor((b.x + b.w / 2) * S), dy = Math.floor((b.y + b.d + 0.6) * S);
    let ok = false;
    for (let oy = 0; oy < 2 * S && !ok; oy++) for (let ox = -1.5 * S; ox <= 1.5 * S && !ok; ox++) if (seen[(dy + oy) * CW + dx + ox]) ok = true;
    b.reachable = ok;
    if (!ok) { if (b.facility && b.facility !== 'home') bad++; else b.enterable = false; }
  }
  const regionsOk = map.regions.every(r => {
    if (!map.buildings.some(b => b.region === r.id && b.enterable)) return true; // 들어갈 건물 없는 동(뒷산: 연구소·송신탑뿐)
    for (const b of map.buildings) if (b.region === r.id && b.reachable) return true;
    return false;
  });
  map.unreachableFacilities = bad;
  return bad === 0 && regionsOk;
}
