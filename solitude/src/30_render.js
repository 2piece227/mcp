// 월드 렌더러: 바닥은 청크 단위로 미리 그려 재사용하고, 서 있는 물체는 발밑 Y값 순서로 그린다 (기획서 4장).
// 에셋이 들어오기 전까지는 임시 도형으로 그린다.

const GROUND_COLORS = {
  0: ['#5d5846', '#605a47', '#5a5544'],        // LOT 맨땅
  1: ['#4a4a48', '#4d4c49', '#474745'],        // ASPHALT
  2: ['#77746b', '#7b776d', '#74716a'],        // SIDEWALK
  3: ['#6b675e', '#6e695f', '#68645b'],        // ALLEY 골목 시멘트
  4: ['#2b3527', '#2e3829', '#283224'],        // FOREST
  5: ['#3d5560', '#3f5862', '#3b525c'],        // WATER
  6: ['#6a6450', '#6d6752', '#67614d'],        // BANK
  7: ['#55603f', '#586342', '#525d3d'],        // PARK
  8: ['#6a5a42', '#6d5d44', '#675740'],        // FIELD
  9: ['#6f6c64', '#726f66', '#6c6961'],        // PLAZA
  10: ['#5a5650', '#5d5953', '#57534d'],       // RUBBLE
  11: ['#4f4840', '#524b42', '#4c453d'],       // RAIL
  12: ['#59633f', '#5c6641', '#56603d'],       // GRASS
  13: ['#5c5a55', '#5f5d58', '#595752'],       // BRIDGE
};

const ROOF = { house: '#6d5a4a', shack: '#5f5a52', apt: '#77746c', tower: '#5e6366', shop: '#6a6458', villa: '#776556', factory: '#5f625e', mart: '#6c6a63', school: '#7a6b58', plant: '#55585a' };
const WALL = { house: '#9a8f7c', shack: '#8b8274', apt: '#a6a196', tower: '#7d8a8e', shop: '#958a77', villa: '#a08e7a', factory: '#868780', mart: '#97928a', school: '#a79a83', plant: '#7c7f7d' };
const BRAND = { A: ['#5f8f86', '#d8cfb5'], B: ['#7b6a8a', '#9a9a9a'], C: ['#b07a4e', '#4a3a2c'] };
const FACILITY_SIGN = { pharmacy: '#7f9c8a', hardware: '#8a7b5c', mart: '#8c8a6a', firestation: '#8f5b50', school: '#6f7f8f', industrial: '#6a6a60' };

class WorldRenderer {
  constructor(map) {
    this.map = map;
    this.CHUNK = 16; // m
    this.chunks = new Map();
    this.chunkOrder = [];
    this.maxChunks = 64;
    this.buildBuckets();
    this.frame = 0;
  }

  buildBuckets() {
    const B = this.CHUNK, m = this.map;
    this.bw = Math.ceil(m.W / B); this.bh = Math.ceil(m.H / B);
    this.buckets = Array.from({ length: this.bw * this.bh }, () => []);
    const objs = [];
    for (const b of m.buildings) objs.push({ t: 'b', o: b, x: b.x, y: b.y, w: b.w, h: b.d, stamp: 0 });
    for (const p of m.props) objs.push({ t: 'p', o: p, x: p.x, y: p.y, w: p.w, h: p.h, stamp: 0 });
    for (const e of objs) {
      for (let by = Math.floor(e.y / B); by <= Math.floor((e.y + e.h) / B); by++)
        for (let bx = Math.floor(e.x / B); bx <= Math.floor((e.x + e.w) / B); bx++)
          if (bx >= 0 && by >= 0 && bx < this.bw && by < this.bh) this.buckets[by * this.bw + bx].push(e);
    }
  }

  propsNear(x, y, r) {
    const B = this.CHUNK, out = [];
    for (let by = Math.floor((y - r) / B); by <= Math.floor((y + r) / B); by++)
      for (let bx = Math.floor((x - r) / B); bx <= Math.floor((x + r) / B); bx++) {
        if (bx < 0 || by < 0 || bx >= this.bw || by >= this.bh) continue;
        for (const e of this.buckets[by * this.bw + bx]) if (e.t === 'p' && !out.includes(e.o)) out.push(e.o);
      }
    return out;
  }

  chunk(cx, cy) {
    if (this.spriteVersion !== SPRITE_VERSION) { this.spriteVersion = SPRITE_VERSION; this.chunks.clear(); this.chunkOrder = []; }
    const key = cy * 1000 + cx;
    let c = this.chunks.get(key);
    if (c) return c;
    const P = CONFIG.ppm, B = this.CHUNK, m = this.map;
    c = document.createElement('canvas'); c.width = c.height = B * P;
    const g = c.getContext('2d');
    const x0 = cx * B, y0 = cy * B;
    for (let ty = 0; ty < B; ty++) for (let tx = 0; tx < B; tx++) {
      const x = x0 + tx, y = y0 + ty;
      const gt = (x < m.W && y < m.H) ? m.ground[y * m.W + x] : 4;
      const pal = GROUND_COLORS[gt] || GROUND_COLORS[0];
      const h = hash2(x, y, 11);
      g.fillStyle = pal[(h * 3) | 0];
      g.fillRect(tx * P, ty * P, P, P);
      this.tileDetail(g, gt, x, y, tx * P, ty * P, P, h);
    }
    if (m.vec) { drawVecGround(g, m, x0, y0, B, P); this.chunks.set(key, c); this.chunkOrder.push(key); if (this.chunkOrder.length > this.maxChunks) this.chunks.delete(this.chunkOrder.shift()); return c; }
    // 연석: 차도와 보도 경계
    g.fillStyle = '#8b877c';
    for (let ty = 0; ty < B; ty++) for (let tx = 0; tx < B; tx++) {
      const x = x0 + tx, y = y0 + ty; if (x >= m.W || y >= m.H) continue;
      const gt = m.ground[y * m.W + x]; if (gt !== 2) continue;
      const nb = (dx, dy) => { const xx = x + dx, yy = y + dy; return xx >= 0 && yy >= 0 && xx < m.W && yy < m.H ? m.ground[yy * m.W + xx] : -1; };
      if (nb(0, 1) === 1) g.fillRect(tx * P, ty * P + P - 3, P, 3);
      if (nb(0, -1) === 1) g.fillRect(tx * P, ty * P, P, 3);
      if (nb(1, 0) === 1) g.fillRect(tx * P + P - 3, ty * P, 3, P);
      if (nb(-1, 0) === 1) g.fillRect(tx * P, ty * P, 3, P);
    }
    this.drawWang(g, x0, y0, B, P);
    this.chunks.set(key, c); this.chunkOrder.push(key);
    if (this.chunkOrder.length > this.maxChunks) this.chunks.delete(this.chunkOrder.shift());
    return c;
  }

  // Wang 타일: 칸 꼭짓점마다 지형이 정해지도록 반 칸 밀린 격자에 그린다 (네 귀퉁이 = 주변 네 칸)
  drawWang(g, x0, y0, B, P) {
    const m = this.map;
    const sets = Object.values(SPRITES).filter(s => s.ready && s.meta.type === 'wang');
    if (!sets.length) return;
    const tk = (x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H) ? null : terrainKey(m.ground[y * m.W + x]);
    g.imageSmoothingEnabled = false;
    for (let ty = -1; ty < B; ty++) for (let tx = -1; tx < B; tx++) {
      const x = x0 + tx, y = y0 + ty;
      const c = [tk(x, y), tk(x + 1, y), tk(x, y + 1), tk(x + 1, y + 1)];
      let drawn = false;
      for (const s of sets) {
        const M = s.meta;
        if (!c.every(k => k === M.lower || k === M.upper)) continue;
        const mask = (c[0] === M.upper ? 8 : 0) | (c[1] === M.upper ? 4 : 0) | (c[2] === M.upper ? 2 : 0) | (c[3] === M.upper ? 1 : 0);
        const src = M.masks[mask]; if (!src) break;
        const dx = tx * P + P / 2, dy = ty * P + P / 2;
        if ((mask === 0 || mask === 15) && hash2(x, y, 71) > 0.5) { // 같은 무늬 반복이 덜 보이게 좌우 뒤집기
          g.save(); g.translate(dx + P, dy); g.scale(-1, 1); g.drawImage(s.img, src[0], src[1], M.tile, M.tile, 0, 0, P, P); g.restore();
        } else g.drawImage(s.img, src[0], src[1], M.tile, M.tile, dx, dy, P, P);
        if (mask === 15 && M.upper === 'forest') { // 숲: 같은 무늬 반복이 덜 보이게 그늘 얼룩
          const h1 = hash2(x, y, 91), h2 = hash2(x, y, 92);
          g.fillStyle = `rgba(10,20,12,${0.12 + h1 * 0.2})`; g.beginPath(); g.arc(dx + P * h2, dy + P * h1, P * (0.35 + h2 * 0.4), 0, 6.283); g.fill();
          if (h1 > 0.6) { g.fillStyle = 'rgba(120,140,80,0.10)'; g.beginPath(); g.arc(dx + P * (1 - h1), dy + P * h2, P * 0.3, 0, 6.283); g.fill(); }
        }
        drawn = true; break;
      }
      if (!drawn && c.some(k => k)) { // 세 지형 이상이 만나는 칸: 가장 많은 지형의 온전한 타일로 채운다
        const cnt = {}; for (const k of c) if (k) cnt[k] = (cnt[k] || 0) + 1;
        const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || (a < b ? -1 : 1))[0];
        const s2 = sets.find(s => s.meta.lower === top || s.meta.upper === top);
        if (s2) { const src = s2.meta.masks[s2.meta.upper === top ? 15 : 0]; if (src) g.drawImage(s2.img, src[0], src[1], s2.meta.tile, s2.meta.tile, tx * P + P / 2, ty * P + P / 2, P, P); }
      }
    }
  }

  tileDetail(g, gt, x, y, px, py, P, h) {
    const h2 = hash2(x, y, 23), h3 = hash2(x, y, 37);
    switch (gt) {
      case 1: case 13: // 갈라진 아스팔트, 흐린 차선
        if (h2 < 0.08) { // 가는 균열
          g.fillStyle = '#3e3e3c'; let cx = px + (h3 * 20) | 0, cy = py + (h * 20) | 0;
          for (let i = 0; i < 7; i++) { g.fillRect(cx, cy, 2, 2); cx += hash2(x + i, y, 51) > 0.5 ? 2 : 0; cy += 2; cx += hash2(x, y + i, 52) > 0.7 ? -2 : 0; }
        }
        if (h2 > 0.93) { g.fillStyle = '#5e6a3e'; g.fillRect(px + (h3 * 26) | 0, py + (h * 26) | 0, 3, 2); } // 틈 잡초
        break;
      case 2: case 9: // 보도블록 줄눈
        g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(px, py + P - 1, P, 1); g.fillRect(px + P - 1, py, 1, P); g.fillRect(px, py + P / 2 - 1, P, 1);
        if (h2 > 0.9) { g.fillStyle = '#5f6b40'; g.fillRect(px + 2, py + P / 2 - 2, 4, 3); }
        break;
      case 3:
        if (h2 > 0.85) { g.fillStyle = '#5f6b40'; g.fillRect(px + (h3 * 26) | 0, py + (h * 26) | 0, 4, 3); }
        if (h2 < 0.06) { g.fillStyle = '#4a5a3a'; g.fillRect(px + 2, py + 2, 5, 4); } // 이끼
        break;
      case 4: // 숲: 나무 수관
        g.fillStyle = h2 > 0.5 ? '#334130' : '#253021';
        g.beginPath(); g.arc(px + P * h3, py + P * h, P * (0.5 + h2 * 0.4), 0, 6.283); g.fill();
        break;
      case 5: // 물결
        if (h2 > 0.8) { g.fillStyle = 'rgba(180,200,200,0.12)'; g.fillRect(px + (h3 * 20) | 0, py + (h * 28) | 0, 10, 1); }
        break;
      case 7: case 12: // 풀
        g.fillStyle = 'rgba(30,40,20,0.25)';
        for (let i = 0; i < 4; i++) g.fillRect(px + (hash2(x + i, y, 5) * P) | 0, py + (hash2(x, y + i, 6) * P) | 0, 1, 3);
        break;
      case 8: // 밭고랑
        g.fillStyle = 'rgba(40,30,20,0.3)'; g.fillRect(px, py + 6, P, 3); g.fillRect(px, py + 20, P, 3);
        break;
      case 11: // 녹슨 철길
        g.fillStyle = '#3e3630'; for (let i = 0; i < P; i += 8) g.fillRect(px + i, py + 6, 4, 20);
        g.fillStyle = '#6f5a48'; g.fillRect(px, py + 10, P, 2); g.fillRect(px, py + 22, P, 2);
        break;
      case 0:
        if (h2 > 0.8) { g.fillStyle = 'rgba(70,80,45,0.5)'; g.fillRect(px + (h3 * 26) | 0, py + (h * 26) | 0, 5, 3); }
        break;
    }
  }

  // cam: {x, y, zoom}; ctx: 내부 해상도 캔버스
  draw(ctx, cam, player, extras) {
    this.frame++;
    const P = CONFIG.ppm * cam.zoom, VW = ctx.canvas.width, VH = ctx.canvas.height;
    const left = cam.x - VW / 2 / P, top = cam.y - VH / 2 / P;
    const sx = (wx) => Math.round((wx - left) * P), sy = (wy) => Math.round((wy - top) * P);
    ctx.imageSmoothingEnabled = false;
    // 바닥
    const B = this.CHUNK;
    for (let cy = Math.floor(top / B); cy <= Math.floor((top + VH / P) / B); cy++)
      for (let cx = Math.floor(left / B); cx <= Math.floor((left + VW / P) / B); cx++) {
        if (cx < 0 || cy < 0 || cx >= this.bw || cy >= this.bh) { ctx.fillStyle = '#283224'; ctx.fillRect(sx(cx * B), sy(cy * B), Math.ceil(B * P), Math.ceil(B * P)); continue; }
        ctx.drawImage(this.chunk(cx, cy), sx(cx * B), sy(cy * B), Math.ceil(B * P), Math.ceil(B * P));
      }
    // 보이는 물체 모으기 (높은 건물은 위로 솟으니 아래쪽을 넉넉히)
    const list = [];
    const qx0 = Math.floor(left / B), qx1 = Math.floor((left + VW / P) / B);
    const qy0 = Math.floor(top / B), qy1 = Math.floor((top + VH / P + 9) / B);
    for (let by = Math.max(0, qy0); by <= Math.min(this.bh - 1, qy1); by++)
      for (let bx = Math.max(0, qx0); bx <= Math.min(this.bw - 1, qx1); bx++)
        for (const e of this.buckets[by * this.bw + bx]) {
          if (e.stamp === this.frame) continue; e.stamp = this.frame;
          const hgt = e.t === 'b' ? bldgHeight(e.o) : e.o.hgt;
          if (e.x > left + VW / P || e.x + e.w < left || e.y + e.h < top || e.y - hgt > top + VH / P) continue;
          list.push(e);
        }
    // 평평한 소품(잡초·낙엽)은 먼저, 나머지는 발밑 Y 정렬
    const flat = [], standing = [];
    for (const e of list) ((e.t === 'p' && !e.o.solid && e.o.hgt <= 0.7) ? flat : standing).push(e);
    for (const e of flat) drawProp(ctx, e.o, sx, sy, P, 1);
    // 캠프 영역: 바닥의 옅은 노란 테두리 (반경 8m)
    const base = this.map.base;
    if (base && this.map.showBaseR) {
      const bx = sx(base.x + base.w / 2), by = sy(base.y + base.d + 0.6), r = CONFIG.baseRadius * P;
      ctx.fillStyle = 'rgba(216,181,106,0.06)'; ctx.beginPath(); ctx.arc(bx, by, r, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(216,181,106,0.45)'; ctx.lineWidth = Math.max(1, P / 16); ctx.setLineDash([P * 0.5, P * 0.35]);
      ctx.beginPath(); ctx.arc(bx, by, r, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const x of extras || []) standing.push(x);
    standing.push({ t: 'player', o: player, y: player.y - 0.25, h: 0.5 });
    standing.sort((a, b) => (a.y + a.h) - (b.y + b.h));
    // 가림 반투명: 주인공보다 아래쪽(앞)에 있고 주인공 그림과 겹치는 물체
    const pr = { x: player.x - 0.5, y: player.y - 1.9, w: 1.0, h: 1.9 };
    for (const e of standing) {
      if (e.t === 'player') { drawPlayer(ctx, e.o, sx, sy, P); continue; }
      if (e.draw) { e.draw(ctx, sx, sy, P); continue; }
      let alpha = 1;
      const base = e.y + e.h;
      if (base > player.y) {
        const hgt = e.t === 'b' ? bldgHeight(e.o) : e.o.hgt;
        const spr = { x: e.x, y: e.y - hgt, w: e.w, h: e.h + hgt };
        if (e.t === 'p' && e.o.kind === 'tree') { spr.x -= 1.6; spr.w += 3.2; }
        if (hgt > 1.2 && rectsOverlap(pr, spr)) alpha = CONFIG.occludeAlpha;
      }
      if (e.t === 'b') drawBuilding(ctx, e.o, sx, sy, P, alpha);
      else drawProp(ctx, e.o, sx, sy, P, alpha);
    }
    return { left, top, P };
  }
}

const FACADES = { apt: 'fac_apt', tower: 'fac_tower', factory: 'fac_factory', plant: 'fac_factory', school: 'fac_school', mart: 'fac_mart' };
function facadeOf(b) { const n = FACADES[b.kind]; return n && typeof ASSET_DATA !== 'undefined' && ASSET_DATA[n] ? n : null; }
function bldgHeight(b) { // 화면상 높이(m): 고층도 3~4층까지만 (높이 압축)
  if (b.sprite && ASSET_DATA[b.sprite]) return ASSET_DATA[b.sprite].meta.h / CONFIG.ppm - b.d;
  const fac = facadeOf(b); if (fac) return ASSET_DATA[fac].meta.h / CONFIG.ppm;
  return Math.min(b.floors, 4) * 1.25 + 0.6;
}

function drawBuilding(ctx, b, sx, sy, P, alpha) {
  if (b.packed) return;
  const sprName = b.sprite && b.facility === 'conv' && b.brand !== 'A' && SPRITES[b.sprite + '_' + b.brand] ? b.sprite + '_' + b.brand : b.sprite;
  const spr = sprName && SPRITES[sprName];
  if (spr && spr.ready) { // 그림: 아래 가운데를 정면 바닥선 가운데에 맞춘다
    const k = P / CONFIG.ppm, w = spr.meta.w * k, h = spr.meta.h * k;
    ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr.img, Math.round(sx(b.x + b.w / 2) - w / 2), Math.round(sy(b.y + b.d) - h), Math.round(w), Math.round(h));
    if (b.searched) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(Math.round(sx(b.x + b.w / 2) - w / 2), Math.round(sy(b.y + b.d) - h), Math.round(w), Math.round(h)); }
    ctx.globalAlpha = 1;
    return;
  }
  if (b.label) { drawPlaceholder(ctx, b.x, b.y, b.w, b.d, b.kind === 'tent' ? (b.owned === false ? 1.3 : 2.2) : Math.min(b.floors, 3) * 1.4, b.label, PH_COLOR[b.kind] || '#7a7468', sx, sy, P, alpha, b.kind === 'tent', b.searched); ctx.globalAlpha = 1; return; }
  const hm = bldgHeight(b);
  const x0 = sx(b.x), x1 = sx(b.x + b.w), yb = sy(b.y + b.d), yRoof0 = sy(b.y - hm), yWall0 = sy(b.y + b.d - hm);
  ctx.globalAlpha = alpha;
  // 그림자 (오른쪽 아래로 길게)
  if (alpha === 1) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x1, yWall0 + 4, Math.max(4, P * 0.8), yb - yWall0 - 4); }
  // 지붕 윗면
  ctx.fillStyle = ROOF[b.kind] || '#6a6458'; ctx.fillRect(x0, yRoof0, x1 - x0, yWall0 - yRoof0);
  const flat = b.kind === 'apt' || b.kind === 'tower' || b.kind === 'factory' || b.kind === 'mart' || b.kind === 'school' || b.kind === 'plant' || b.kind === 'shop';
  if (flat) { // 평지붕: 난간 테두리
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(x0 + 3, yRoof0 + 3, x1 - x0 - 6, yWall0 - yRoof0 - 6);
    ctx.fillStyle = ROOF[b.kind] || '#6a6458'; ctx.fillRect(x0 + 5, yRoof0 + 5, x1 - x0 - 10, yWall0 - yRoof0 - 10);
    for (let i = 0; i < 3; i++) { const h = hash2(b.x * 7 + i, b.y * 3 | 0, 4); ctx.fillStyle = 'rgba(0,0,0,0.07)'; ctx.fillRect(x0 + 8 + h * (x1 - x0 - 30), yRoof0 + 8 + hash2(i, b.x | 0, 5) * (yWall0 - yRoof0 - 24), 14, 8); }
  } else { // 기와·슬레이트 줄무늬와 용마루
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (let yy = yRoof0 + 5; yy < yWall0; yy += 6) ctx.fillRect(x0, yy, x1 - x0, 2);
    const ridge = Math.round((yRoof0 + yWall0) / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x0, yRoof0, x1 - x0, ridge - yRoof0);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0, ridge - 1, x1 - x0, 3);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x0, yWall0 - 3, x1 - x0, 3); // 처마 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0, yRoof0, 2, yb - yRoof0); ctx.fillRect(x1 - 2, yRoof0, 2, yb - yRoof0); // 외곽선
  ctx.fillRect(x0, yRoof0, x1 - x0, 2);
  if (b.kind === 'apt' || b.kind === 'tower' || b.kind === 'factory') { // 옥상 실외기
    for (let i = 0; i < Math.floor(b.w / 8); i++) { ctx.fillStyle = '#8a8a84'; ctx.fillRect(sx(b.x + 3 + i * 8), sy(b.y - hm + 1.5), P * 1.2, P * 0.8); }
  }
  // 정면 벽
  ctx.fillStyle = WALL[b.kind] || '#958a77'; ctx.fillRect(x0, yWall0, x1 - x0, yb - yWall0);
  const facN = facadeOf(b), fac = facN && SPRITES[facN];
  if (fac && fac.ready) { // 조립식: 정면 모듈을 가로로 이어 붙인다
    const k = P / CONFIG.ppm, mw = fac.meta.w * k, mh = fac.meta.h * k;
    ctx.save(); ctx.beginPath(); ctx.rect(x0, yWall0, x1 - x0, yb - yWall0); ctx.clip(); ctx.imageSmoothingEnabled = false;
    for (let xx = x0; xx < x1; xx += Math.floor(mw)) ctx.drawImage(fac.img, Math.round(xx), Math.round(yb - mh), Math.round(mw), Math.round(mh));
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0, yWall0, 2, yb - yWall0); ctx.fillRect(x1 - 2, yWall0, 2, yb - yWall0);
    drawDoorAndState(ctx, b, sx, sy, P, x0, x1, yb, yWall0);
    ctx.globalAlpha = 1; return;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(x0, yb - 4, x1 - x0, 4);
  // 층별 창문
  const floors = Math.min(b.floors, 4), fh = (hm - 0.6) / floors;
  ctx.fillStyle = '#3a3f42';
  for (let f = 0; f < floors; f++) {
    const wy = b.y + b.d - 0.6 - (f + 1) * fh + fh * 0.25;
    if (f === 0 && (b.kind === 'shop' || b.kind === 'mart')) continue;
    for (let wx = b.x + 1; wx < b.x + b.w - 1; wx += 2.2) {
      if (f === 0 && Math.abs(wx + 0.4 - (b.x + b.w / 2)) < 1.3) continue;
      ctx.fillRect(sx(wx), sy(wy), Math.max(2, P * 0.8), Math.max(2, fh * P * 0.5));
      if (hash2(wx * 10 | 0, wy * 10 | 0, 3) > 0.85) { ctx.fillStyle = '#5a6366'; ctx.fillRect(sx(wx) + 2, sy(wy) + 2, 2, 2); ctx.fillStyle = '#3a3f42'; } // 깨진 유리
    }
  }
  // 1층 가게 진열창·간판
  if (b.kind === 'shop' || b.kind === 'mart' || b.facility) {
    let band = FACILITY_SIGN[b.facility] || '#7a7060', band2 = null;
    if (b.facility === 'conv') { band = BRAND[b.brand][0]; band2 = BRAND[b.brand][1]; }
    if (b.facility && b.facility !== 'home') {
      ctx.fillStyle = band; ctx.fillRect(x0 + 2, yWall0 + 2, x1 - x0 - 4, Math.max(3, P * 0.45));
      if (band2) { ctx.fillStyle = band2; ctx.fillRect(x0 + 2, yWall0 + 2 + Math.max(3, P * 0.45), x1 - x0 - 4, Math.max(2, P * 0.12)); }
    }
    if (b.kind === 'shop' || b.kind === 'mart') { ctx.fillStyle = '#4b5559'; ctx.fillRect(x0 + 3, sy(b.y + b.d - 1.6), x1 - x0 - 6, P * 1.1); }
  }
  drawDoorAndState(ctx, b, sx, sy, P, x0, x1, yb, yWall0);
  ctx.globalAlpha = 1;
}

function drawDoorAndState(ctx, b, sx, sy, P, x0, x1, yb, yWall0) {
  // 문 (상태에 따라 다르게)
  const dw = Math.max(4, P * 1.0), dx = Math.round((x0 + x1) / 2 - dw / 2), dh = Math.max(6, P * 1.5);
  const st = b.state;
  if (st === 'shuttered') { ctx.fillStyle = '#7d7f7a'; ctx.fillRect(dx - dw * 0.6, yb - dh, dw * 2.2, dh); ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let i = 2; i < dh; i += 3) ctx.fillRect(dx - dw * 0.6, yb - dh + i, dw * 2.2, 1); }
  else if (b.searched) { ctx.fillStyle = '#121212'; ctx.fillRect(dx - 2, yb - dh, dw + 4, dh); ctx.fillStyle = '#5a5144'; ctx.fillRect(dx + dw, yb - dh, 3, dh); } // 다 뒤진 곳: 문이 활짝 열리고 어두움
  else if (st === 'looted') { ctx.fillStyle = '#1e1f1f'; ctx.fillRect(dx, yb - dh, dw, dh); ctx.fillStyle = '#5a5144'; ctx.fillRect(dx + dw - 2, yb - dh, 2, dh); }
  else { ctx.fillStyle = b.enterable ? '#4a3a2c' : '#5a4c3e'; ctx.fillRect(dx, yb - dh, dw, dh); if (b.enterable) { ctx.fillStyle = '#151515'; ctx.fillRect(dx + dw - 3, yb - dh, 3, dh); } }
  if (st === 'flooded') { ctx.fillStyle = 'rgba(70,95,105,0.55)'; ctx.fillRect(x0, yb - P * 0.5, x1 - x0, P * 0.5); }
  if (b.isBase && !b.sprite) { // 문 앞의 작은 촛불
    ctx.fillStyle = '#5a4a3a'; ctx.fillRect(dx + dw + P * 0.3, yb - P * 0.35, P * 0.3, P * 0.35);
    ctx.fillStyle = '#f0c870'; ctx.fillRect(dx + dw + P * 0.38, yb - P * 0.55, P * 0.14, P * 0.2);
  }
  // 벽 아래 덩굴 (몇 개월 경과)
  if (hash2(b.x | 0, b.y | 0, 9) > 0.6 - VINE_LEVEL) { const vh = P * (0.9 + VINE_LEVEL * 4); ctx.fillStyle = '#4f5d36'; ctx.fillRect(x0, yb - vh, Math.max(4, P * (1.2 + VINE_LEVEL * 3)), vh); }
  if (VINE_LEVEL > 0.15 && hash2(b.x | 0, b.y | 0, 19) > 0.75) { ctx.fillStyle = '#566a3a'; ctx.fillRect(x1 - P * 1.4, yb - P * (VINE_LEVEL * 6), P * 1.2, P * (VINE_LEVEL * 6)); }
}

// 소품 그림: 종류 → 에셋 (변형이 여러 개면 위치로 고른다). 그림이 없으면 아래 임시 도형
const CITY_PROP = { pole: 'cp_streetlight', rubble: 'cp_rubble', vending: 'cp_vending', busstop: 'cp_busstop' };
function propSprite(p) {
  if (typeof ASSET_DATA === 'undefined') return null;
  let cn = p.kind === 'pod_me' ? (POD.open ? 'cp_pod_open' : 'cp_pod_closed') : p.spr || CITY_PROP[p.kind];
  if (!cn && p.kind === 'tree') cn = p.pine ? 'cp_tree_pine' : p.street ? 'cp_tree_street' : 'cp_tree_lawn'; // 가로수만 쇠틀, 화단·잔디 나무는 맨땅
  if (!cn && p.kind === 'car') cn = p.dir === 'h' ? 'cp_car_side' : 'cp_car_front';
  if (!cn && p.kind === 'wreck' && p.bus) cn = 'cp_bus';
  if (cn && SPRITES[cn]) return SPRITES[cn].ready ? SPRITES[cn] : null;
  const base = p.kind === 'car' ? (p.dir === 'h' ? 'prop_car_h' : 'prop_car_v') : 'prop_' + p.kind;
  const names = p._spr || (p._spr = Object.keys(ASSET_DATA).filter(k => k === base || k.startsWith(base + '_')).sort());
  if (!names.length) return null;
  const name = names[Math.floor(hash2(p.x * 3 | 0, p.y * 3 | 0, 77) * names.length)];
  const s = SPRITES[name]; return s && s.ready ? s : null;
}

function drawProp(ctx, p, sx, sy, P, alpha) {
  if (p.gone || p.invisible) return;
  if (p.kind === 'tree' && (p.felled != null || p.shakeT > 0) && !p._inner) return drawTreeState(ctx, p, sx, sy, P, alpha);
  ctx.globalAlpha = alpha;
  const spr = propSprite(p);
  if (spr) { // 발(아래 가운데)을 바닥 면적 아래 가운데에 맞춘다
    const k = P / CONFIG.ppm, w = spr.meta.w * k, h = spr.meta.h * k;
    ctx.imageSmoothingEnabled = false;
    const jig = p.kind === 'pod_me' && POD.shake > 0 ? (Math.random() - 0.5) * P * 0.12 * Math.min(1, POD.shake * 4) : 0; // 안에서 미는 캡슐이 들썩인다
    ctx.drawImage(spr.img, Math.round(sx(p.x + p.w / 2) - w / 2 + (spr.meta.ox || 0) * k + jig), Math.round(sy(p.y + p.h) - h + (p.solid ? 0 : h * 0.15)), Math.round(w), Math.round(h));
    ctx.globalAlpha = 1; return;
  }
  if (CODE_PROPS.has(p.kind)) { drawCodeProp(ctx, p, sx, sy, P); ctx.globalAlpha = 1; return; }
  if (p.kind === 'furn') { const fs = furnSprite(p); if (fs) { drawFurnSprite(ctx, p, fs, sx, sy, P); ctx.globalAlpha = 1; return; } }
  if (p.label) { drawPlaceholder(ctx, p.x, p.y, p.w, p.h, p.hgt || 1, p.label, p.color || '#7a7468', sx, sy, P, alpha, p.kind === 'camptent', p.searched); ctx.globalAlpha = 1; return; }
  const x = sx(p.x), y = sy(p.y), w = Math.max(1, p.w * P), h = Math.max(1, p.h * P);
  switch (p.kind) {
    case 'campspot': { // 텐트 자리: 다져진 흙과 작은 말뚝
      ctx.fillStyle = 'rgba(120,96,64,0.38)'; ctx.fillRect(x + P * 0.3, y + P * 0.3, w - P * 0.6, h - P * 0.6);
      ctx.strokeStyle = 'rgba(232,220,180,0.55)'; ctx.lineWidth = Math.max(1, P / 16); ctx.setLineDash([P * 0.35, P * 0.25]); // 끈으로 두른 자리
      ctx.strokeRect(x + P * 0.45, y + P * 0.45, w - P * 0.9, h - P * 0.9); ctx.setLineDash([]);
      ctx.fillStyle = '#6a5038'; for (const [cx, cy] of [[0.4, 0.4], [p.w - 0.55, 0.4], [0.4, p.h - 0.55], [p.w - 0.55, p.h - 0.55]]) ctx.fillRect(Math.round(x + cx * P), Math.round(y + cy * P - P * 0.3), Math.max(3, P / 8), Math.max(5, P * 0.35));
      ctx.fillStyle = '#c8402a'; ctx.beginPath(); const fx = x + w / 2, fy = y + h * 0.35; ctx.moveTo(fx, fy - P * 0.6); ctx.lineTo(fx + P * 0.5, fy - P * 0.4); ctx.lineTo(fx, fy - P * 0.2); ctx.fill(); // 작은 깃발
      ctx.fillStyle = '#4a3a2a'; ctx.fillRect(fx - 1, fy - P * 0.6, 2, P * 0.7);
      break;
    }
    case 'car': {
      const lift = P * 0.55;
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x + 2, y + 3, w, h);
      ctx.fillStyle = p.color; ctx.fillRect(x, y - lift, w, h + lift * 0.6);
      ctx.fillStyle = '#2e3436'; // 유리
      if (p.dir === 'h') ctx.fillRect(x + w * 0.25, y - lift + 3, w * 0.5, h * 0.55); else ctx.fillRect(x + 3, y - lift + h * 0.22, w - 6, h * 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + h - lift * 0.4, w, lift * 0.4);
      break;
    }
    case 'wreck': ctx.fillStyle = '#2b2725'; ctx.fillRect(x, y - P * 0.4, w, h); ctx.fillStyle = '#4a3a30'; ctx.fillRect(x + 3, y, w - 6, 3); break;
    case 'labwall': { // 연구소 벽: 짙은 콘크리트, 윗면은 조금 밝게
      const hh = P * (p.hgt || 3);
      if (p.room) { // 집 안 벽 (2026-12-12): 윗면(벽 두께)은 어둡게, 방 쪽 앞면은 벽지·몰딩·걸레받이
        const homeTone = p.wallTone === 'ALLEY', face = homeTone ? '#d9cfba' : '#c3c6c0', faceD = homeTone ? '#c2b79f' : '#a9ada7';
        ctx.fillStyle = '#2c2925'; ctx.fillRect(x, y - hh, w, h);
        const fy = y - hh + h, fh = Math.max(0, hh);
        ctx.fillStyle = face; ctx.fillRect(x, fy, w, fh);
        ctx.fillStyle = faceD; ctx.fillRect(x, fy, w, Math.max(2, P * 0.12)); // 천장 몰딩
        if (!homeTone) { ctx.fillStyle = 'rgba(0,0,0,0.06)'; for (let yy = fy + P * 0.9; yy < fy + fh - P * 0.3; yy += P * 0.9) ctx.fillRect(x, Math.round(yy), w, 1); } // 계단실: 페인트 띠
        ctx.fillStyle = homeTone ? '#7a5e44' : '#6e716c'; ctx.fillRect(x, y + h - Math.max(3, P * 0.18), w, Math.max(3, P * 0.18)); // 걸레받이
        break;
      }
      ctx.fillStyle = '#23262a'; ctx.fillRect(x, y - hh, w, h + hh);
      ctx.fillStyle = '#34383d'; ctx.fillRect(x, y - hh, w, Math.min(h, P * 0.6));
      ctx.fillStyle = '#1a1c1f'; ctx.fillRect(x, y + h - 3, w, 3);
      break;
    }
    case 'tree': {
      ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x, y - P * 2.2, w, P * 2.4);
      ctx.fillStyle = '#3c4a30'; ctx.beginPath(); ctx.arc(x + w / 2, y - P * 3.2, P * 1.6, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#4b5a3a'; ctx.beginPath(); ctx.arc(x + w / 2 - P * 0.4, y - P * 3.6, P * 0.9, 0, 6.283); ctx.fill();
      break;
    }
    case 'pole': ctx.fillStyle = '#5a5650'; ctx.fillRect(x, y - P * 6.5, Math.max(2, w), P * 6.7); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x - P * 0.6, y - P * 6.2, P * 1.5, 2); break;
    case 'rock': ctx.fillStyle = '#6a665e'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2 - P * 0.2, w / 2, h / 2 + P * 0.2, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = '#7c776d'; ctx.beginPath(); ctx.ellipse(x + w / 2 - w * 0.1, y + h / 2 - P * 0.35, w / 3, h / 3, 0, 0, 6.283); ctx.fill(); break;
    case 'bench': ctx.fillStyle = '#6a5440'; ctx.fillRect(x, y - P * 0.5, w, h * 0.6); ctx.fillStyle = '#4a3a2c'; ctx.fillRect(x, y - P * 0.8, w, 3); break;
    case 'sign': ctx.fillStyle = '#6a6a66'; ctx.fillRect(x, y - P * 2.4, 2, P * 2.5); ctx.fillStyle = '#4f6a7a'; ctx.fillRect(x - P * 0.4, y - P * 2.6, P * 0.9, P * 0.6); break;
    case 'weeds': ctx.fillStyle = '#56653b'; ctx.fillRect(x, y, w * 0.8, h * 0.7); ctx.fillStyle = '#62713f'; ctx.fillRect(x + w * 0.2, y - 3, w * 0.4, 4); break;
    case 'leaves': ctx.fillStyle = '#7a6440'; ctx.fillRect(x, y, w * 0.7, h * 0.5); ctx.fillStyle = '#8a5a3a'; ctx.fillRect(x + 4, y + 2, 4, 2); break;
    case 'pot': ctx.fillStyle = '#7a5a42'; ctx.fillRect(x, y - P * 0.3, w, h); ctx.fillStyle = '#5a6a3a'; ctx.fillRect(x, y - P * 0.6, w, P * 0.35); break;
    case 'bike': ctx.fillStyle = '#3c3c3c'; ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y - 4, 3, 6); ctx.fillRect(x + w - 3, y - 4, 3, 6); break;
    case 'cart': ctx.fillStyle = '#7a7a76'; ctx.strokeStyle = '#7a7a76'; ctx.strokeRect(x, y - P * 0.6, w, h); break;
    case 'clothesbin': ctx.fillStyle = '#5a6a5a'; ctx.fillRect(x, y - P * 1.2, w, h + P * 1.2); ctx.fillStyle = '#3a4a3a'; ctx.fillRect(x + 3, y - P * 0.9, w - 6, 3); break;
    case 'recyclebin': ctx.fillStyle = '#5a6070'; ctx.fillRect(x, y - P * 0.8, w * 0.5, h + P * 0.8); ctx.fillStyle = '#6a6a56'; ctx.fillRect(x + w * 0.5, y - P * 0.8, w * 0.5, h + P * 0.8); break;
    case 'rubble': ctx.fillStyle = '#5a554d'; ctx.fillRect(x, y - P * 1.5, w, h + P * 1.5); ctx.fillStyle = '#6c665c'; for (let i = 0; i < 6; i++) ctx.fillRect(x + (i * w / 6), y - P * (1 + (i % 3) * 0.4), w / 5, P * 0.8); break;
    default: ctx.fillStyle = '#777'; ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 1;
}

// 주인공이 깨어나는 캡슐의 상태 (시작 연출이 바꾼다). 이어하기·시드 시작이면 늘 열려 있다
const POD = { open: true, shake: 0 };
// 손에 든 도구: 몸 옆에 들고 있다가, 휘두르면 앞쪽으로 크게 돈다
function swingEase(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); } // 빨리 나가서 끝에서 멈춘다
function drawHeldTool(ctx, pl, x, y, P) {
  const at = SPRITES.icons; if (!at || !at.ready || at.meta.map[pl.heldTool] == null || pl.hidden || pl.action) return;
  const v = DIR_VEC[pl.dir] || [0, 1], side = v[0] < -0.1 ? -1 : 1, i = at.meta.map[pl.heldTool], n = at.meta.size, cols = at.meta.cols;
  const sv = pl.swingFx > 0 && pl.swingVec ? pl.swingVec : v;
  const hx = x + side * P * 0.32 + sv[0] * P * 0.12, hy = y - P * 0.7 + sv[1] * P * 0.15, base = Math.atan2(sv[1], sv[0]);
  let ang;
  if (pl.swingFx > 0) { const t = swingEase(1 - pl.swingFx / 0.22), dirS = sv[0] < -0.1 ? -1 : 1; ang = base - dirS * 1.15 + dirS * t * 2.3; } // 겨눈 쪽을 가운데 두고 한 번 쓸어 낸다
  else ang = side < 0 ? -2.4 : -0.75; // 평소: 날을 위로
  const d = Math.round(P * 0.8);
  ctx.save(); ctx.translate(Math.round(hx), Math.round(hy)); ctx.rotate(ang + Math.PI / 4);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(at.img, (i % cols) * n, Math.floor(i / cols) * n, n, n, -d * 0.15, -d * 0.85, d, d);
  ctx.restore();
}
function drawPlayer(ctx, pl, sx, sy, P) {
  if (pl.hidden) return;
  const x = sx(pl.x), y = sy(pl.y);
  if (pl.swingFx > 0) { // 휘두름: 앞쪽 부채꼴 (닿는 범위가 보이게)
    const v = pl.swingVec || DIR_VEC[pl.dir] || [0, 1], a = Math.atan2(v[1], v[0]), t = pl.swingFx / 0.22, R = P * 1.9;
    const cy0 = y - P * 0.5, k = swingEase(1 - t), dirS = v[0] < -0.1 ? -1 : 1, a0 = a - dirS * 1.15, a1 = a0 + dirS * k * 2.3;
    const lo = Math.min(a0, a1), hi = Math.max(a0, a1), tail = Math.max(lo, hi - 0.9); // 휘두른 자리에 남는 잔상 (끝부분이 진하다)
    ctx.fillStyle = `rgba(240,236,220,${t * 0.14})`; ctx.beginPath(); ctx.moveTo(x, cy0); ctx.arc(x, cy0, R, lo, hi); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(250,246,230,${t * 0.9})`; ctx.lineWidth = Math.max(2, P / 6);
    ctx.beginPath(); dirS > 0 ? ctx.arc(x, cy0, R * 0.92, tail, hi) : ctx.arc(x, cy0, R * 0.92, lo, Math.min(hi, lo + 0.9)); ctx.stroke();
  }
  const behind = pl.heldTool && (pl.dir === 'north' || pl.dir === 'north-east' || pl.dir === 'north-west');
  if (behind) drawHeldTool(ctx, pl, x, y, P);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, y, P * 0.42, P * 0.15, 0, 0, 6.283); ctx.fill();
  const walkFps = pl.running ? 13 : 9;
  const hasRun = SPRITES.player && SPRITES.player.meta.anims.run;
  const act = pl.action && SPRITES.player && SPRITES.player.meta.anims[pl.action] ? pl.action : (pl.moving ? (pl.running && hasRun ? 'run' : 'walk') : 'idle');
  const fr = act === 'walk' ? pl.anim * walkFps : act === 'run' ? pl.anim * 12 : act === 'eat' ? Math.min(5, pl.actT * 4) : pl.actT * 7;
  if (drawSprite(ctx, 'player', pl.dir, act, fr, x, y, P / CONFIG.ppm)) { if (pl.heldTool && !behind) drawHeldTool(ctx, pl, x, y, P); return; }
  const w = P * 0.8, h = P * 1.9;
  const bob = pl.moving ? Math.round(Math.sin(pl.anim * 10) * 1.5) : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.55, P * 0.18, 0, 0, 6.283); ctx.fill();
  // 다리, 몸통(올리브 브라운 파카), 머리(검은 머리), 백팩
  ctx.fillStyle = '#2f2f33'; ctx.fillRect(x - w * 0.3, y - h * 0.32, w * 0.25, h * 0.32 + bob); ctx.fillRect(x + w * 0.05, y - h * 0.32, w * 0.25, h * 0.32 - bob);
  ctx.fillStyle = '#5b4a33'; ctx.fillRect(x - w * 0.5, y - h * 0.72 + bob, w, h * 0.42);
  ctx.fillStyle = '#3b3a38'; ctx.fillRect(x - w * 0.5, y - h * 0.74 + bob, w, h * 0.06); // 목도리
  if (pl.face === 'up') { ctx.fillStyle = '#55603a'; ctx.fillRect(x - w * 0.4, y - h * 0.7 + bob, w * 0.8, h * 0.32); }
  ctx.fillStyle = '#c8a888'; ctx.fillRect(x - w * 0.32, y - h + bob, w * 0.64, h * 0.27);
  ctx.fillStyle = '#1c1c1e'; ctx.fillRect(x - w * 0.38, y - h - 2 + bob, w * 0.76, h * (pl.face === 'up' ? 0.27 : 0.13));
  if (pl.face === 'left') ctx.fillRect(x - w * 0.38, y - h + bob, w * 0.3, h * 0.2);
  if (pl.face === 'right') ctx.fillRect(x + w * 0.08, y - h + bob, w * 0.3, h * 0.2);
  if (pl.face === 'down') { ctx.fillStyle = '#55603a'; ctx.fillRect(x + w * 0.38, y - h * 0.66 + bob, w * 0.2, h * 0.28); }
}

// 코드로 그리는 동네 소품 (계단·축대·난간·가림막·건널목·노점 등)
function drawCodeProp(ctx, p, sx, sy, P) {
  const x0 = sx(p.x), x1 = sx(p.x + p.w), y0 = sy(p.y), y1 = sy(p.y + p.h), w = x1 - x0, h = y1 - y0, u = Math.max(1, Math.round(P / 16));
  switch (p.kind) {
    case 'steps': { // 디딤판: 0.45m마다 그림자 선 + 밝은 모서리. 집 앞 골목과 만나는 층계참은 비운다
      ctx.fillStyle = '#8e8a80'; ctx.fillRect(x0, y0, w, h);
      for (let yy = p.y; yy < p.y + p.h - 0.2; yy += 0.45) {
        if ((p.landings || []).some(([a, b]) => yy >= a - 0.2 && yy < b)) { ctx.fillStyle = '#86827a'; ctx.fillRect(x0, sy(yy), w, Math.ceil(0.45 * P)); continue; }
        ctx.fillStyle = '#a19c91'; ctx.fillRect(x0, sy(yy), w, u * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x0, sy(yy + 0.45) - u * 2, w, u * 2);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0, y0, u * 2, h); ctx.fillRect(x1 - u * 2, y0, u * 2, h);
      break;
    }
    case 'rail': { // 쇠 난간 (세로로 길다)
      const top = Math.round(P * 0.95);
      ctx.fillStyle = '#4a5458'; for (let yy = p.y; yy <= p.y + p.h; yy += 1.2) ctx.fillRect(x0, sy(yy) - top, Math.max(2, u * 2), top);
      ctx.fillStyle = '#6c787c'; ctx.fillRect(x0 - u, y0 - top, Math.max(3, u * 3), h);
      break;
    }
    case 'retain': { // 축대: 윗면(위 단의 끝) + 아래로 떨어지는 돌벽
      const face = Math.round(P * 1.1);
      ctx.fillStyle = '#9d978a'; ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = '#7d776b'; ctx.fillRect(x0, y1, w, face);
      ctx.fillStyle = '#625d53';
      const bw = P * 0.9, bh = face / 3;
      for (let r = 0; r < 3; r++) { const yy = Math.round(y1 + r * bh); ctx.fillRect(x0, yy, w, u); for (let xx = x0 + (r % 2 ? bw / 2 : 0); xx < x1; xx += bw) ctx.fillRect(Math.round(xx), yy, u, Math.ceil(bh)); }
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x0, y1 + face, w, u * 3);
      if (hash2(p.x | 0, p.y | 0, 5) > 0.4) { ctx.fillStyle = '#4f5d36'; ctx.fillRect(x0 + Math.round(w * 0.3), y1, Math.round(P * 1.4), Math.round(face * 0.7)); } // 덩굴
      break;
    }
    case 'liftdoor': { // 벽에 박힌 엘리베이터: 스테인리스 문 두 짝 · 층 표시등(꺼짐) · 버튼판
      const hh = Math.round(P * 2.2), top = y1 - hh;
      ctx.fillStyle = '#8c8f8c'; ctx.fillRect(x0 - u * 3, top - u * 3, w + u * 6, hh + u * 3); // 문틀
      const dw = Math.round(w * 0.8), dx = x0 + Math.round((w - dw) / 2);
      ctx.fillStyle = '#b9bdbd'; ctx.fillRect(dx, top + u * 2, dw, hh - u * 2);
      ctx.fillStyle = '#9da2a2'; ctx.fillRect(dx, top + u * 2, Math.round(dw * 0.12), hh - u * 2); ctx.fillRect(dx + Math.round(dw * 0.5), top + u * 2, Math.round(dw * 0.12), hh - u * 2);
      ctx.fillStyle = '#4a4e4e'; ctx.fillRect(dx + Math.round(dw / 2) - u, top + u * 2, u * 2, hh - u * 2); // 가운데 틈
      ctx.fillStyle = '#1e2020'; ctx.fillRect(dx + Math.round(dw * 0.3), top - u * 2 - Math.round(P * 0.3), Math.round(dw * 0.4), Math.round(P * 0.26)); // 꺼진 층 표시등
      ctx.fillStyle = '#7a7e7c'; ctx.fillRect(x1 + u * 4, top + Math.round(hh * 0.45), Math.round(P * 0.22), Math.round(P * 0.42)); // 버튼판
      ctx.fillStyle = '#3a3c3a'; ctx.fillRect(x1 + u * 5, top + Math.round(hh * 0.45) + u * 2, Math.round(P * 0.12), Math.round(P * 0.12)); ctx.fillRect(x1 + u * 5, top + Math.round(hh * 0.45) + u * 2 + Math.round(P * 0.18), Math.round(P * 0.12), Math.round(P * 0.12));
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0 - u * 3, y1 - u * 2, w + u * 6, u * 2);
      break;
    }
    case 'notice': { // 아파트 1층 게시판: 코르크판에 공고문 몇 장
      const hh = Math.round(P * 1.0), top = y1 - Math.round(P * 1.7);
      ctx.fillStyle = '#5a4a36'; ctx.fillRect(x0 - u, top - u, w + u * 2, hh + u * 2); ctx.fillStyle = '#b08a5a'; ctx.fillRect(x0, top, w, hh);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#efe8d6', '#f4e2a0', '#dfe8ef'][i]; ctx.fillRect(x0 + Math.round(w * (0.08 + i * 0.31)), top + Math.round(hh * (0.15 + (i % 2) * 0.2)), Math.round(w * 0.26), Math.round(hh * 0.55)); }
      break;
    }
    case 'gapwall': { // 집과 집 사이 시멘트 담 (위에 깨진 기와 한 줄)
      const hh = Math.round(P * (p.hgt || 1.8));
      ctx.fillStyle = '#8f8a80'; ctx.fillRect(x0, y1 - hh, w, hh);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let yy = y1 - hh + Math.round(P * 0.4); yy < y1; yy += Math.round(P * 0.4)) ctx.fillRect(x0, yy, w, u);
      ctx.fillStyle = '#5e5a54'; ctx.fillRect(x0 - u, y1 - hh - u * 2, w + u * 2, u * 3);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x0, y1, w, u * 2);
      break;
    }
    case 'fence': { // 공사장 가림막: 흰 판 + 파란 띠
      const hh = Math.round(P * (p.hgt || 2.6));
      if (p.w < p.h) { ctx.fillStyle = '#c9c8c0'; ctx.fillRect(x0, y0 - hh, Math.max(w, u * 4), h + hh); ctx.fillStyle = '#3a6090'; ctx.fillRect(x0, y0 - hh, Math.max(w, u * 4), Math.round(P * 0.4)); break; }
      ctx.fillStyle = '#d4d3cb'; ctx.fillRect(x0, y1 - hh, w, hh);
      ctx.fillStyle = '#3a6090'; ctx.fillRect(x0, y1 - hh + Math.round(hh * 0.18), w, Math.round(P * 0.35));
      ctx.fillStyle = '#a9a8a0'; for (let xx = x0; xx < x1; xx += Math.round(P * 2)) ctx.fillRect(xx, y1 - hh, u, hh);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0, y1, w, u * 2);
      break;
    }
    case 'cross': { // 교회 첨탑: 지붕 위로 솟은 탑 + 빨간 십자가 (멀리서 보이는 표지)
      const th = Math.round(P * p.hgt), tw = Math.max(u * 6, w);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0 + u * 2, y1, tw, u * 3);
      ctx.fillStyle = '#d8d2c4'; ctx.fillRect(x0, y1 - th * 0.55, tw, th * 0.55);
      ctx.fillStyle = '#9a8f80'; ctx.fillRect(x0 + tw - u * 2, y1 - th * 0.55, u * 2, th * 0.55);
      ctx.fillStyle = '#7a4038'; ctx.beginPath(); ctx.moveTo(x0 - u * 2, y1 - th * 0.55); ctx.lineTo(x0 + tw / 2, y1 - th * 0.72); ctx.lineTo(x0 + tw + u * 2, y1 - th * 0.55); ctx.fill();
      ctx.fillStyle = '#5a6066'; ctx.fillRect(x0 + tw / 2 - u, y1 - th, u * 2, th * 0.3);
      const cx = x0 + tw / 2, cyy = y1 - th * 0.92;
      ctx.fillStyle = '#c8302a'; ctx.fillRect(cx - u, cyy - u * 7, u * 2, u * 12); ctx.fillRect(cx - u * 4, cyy - u * 4, u * 8, u * 2);
      break;
    }
    case 'chimney': { // 목욕탕 굴뚝: 붉은 벽돌 + 세로 글씨 '목욕탕'
      const th = Math.round(P * p.hgt);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0 + u * 3, y1, w, u * 3);
      ctx.fillStyle = '#8a4a38'; ctx.fillRect(x0, y1 - th, w, th);
      ctx.fillStyle = '#6e3a2c'; ctx.fillRect(x1 - u * 3, y1 - th, u * 3, th);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let yy = y1 - th; yy < y1; yy += u * 4) ctx.fillRect(x0, Math.round(yy), w, u);
      ctx.fillStyle = '#3a3634'; ctx.fillRect(x0 - u, y1 - th - u * 2, w + u * 2, u * 3);
      ctx.fillStyle = '#e8e0d0'; ctx.font = `bold ${Math.max(8, Math.round(P * 0.55))}px sans-serif`; ctx.textAlign = 'center';
      ['목', '욕', '탕'].forEach((c, i) => ctx.fillText(c, x0 + w / 2, y1 - th * 0.8 + i * P * 0.7));
      ctx.textAlign = 'left';
      break;
    }
    case 'parking': { // 주차장: 아스팔트 칸 + 흰 주차선
      ctx.fillStyle = 'rgba(70,70,68,0.55)'; ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = 'rgba(225,222,210,0.7)';
      for (let xx = p.x; xx <= p.x + p.w + 0.01; xx += p.w / 3) ctx.fillRect(sx(xx), y0, Math.max(1, Math.round(P * 0.12)), Math.round(h * 0.82));
      break;
    }
    case 'crosswalk': { // 건널목: 찻길 방향으로 긴 흰 띠
      ctx.fillStyle = 'rgba(222,220,208,0.72)';
      for (let yy = p.y + 0.3; yy < p.y + p.h - 0.3; yy += 1) ctx.fillRect(x0, sy(yy), w, Math.round(P * 0.5));
      break;
    }
    case 'labdoor_open': { // 비틀어 연 비상계단 문: 시커먼 문간 + 안쪽으로 젖혀진 문짝 + 휜 문틀
      const hh = Math.round(P * 2.3), top = y1 - hh;
      ctx.fillStyle = '#4a4e4a'; ctx.fillRect(x0 - u * 3, top - u * 3, w + u * 6, hh + u * 3);
      ctx.fillStyle = '#0c0d0e'; ctx.fillRect(x0, top, w, hh);
      ctx.fillStyle = '#2f4a38'; ctx.fillRect(x0, top + u * 2, Math.round(w * 0.22), hh - u * 2); // 젖혀진 문짝 (옆으로 얇게 보인다)
      ctx.fillStyle = '#1d2a22'; ctx.fillRect(x0 + Math.round(w * 0.22), top + u * 2, u, hh - u * 2);
      ctx.fillStyle = '#6a6e6a'; ctx.fillRect(x1 - u * 2, top + Math.round(hh * 0.45), u * 3, u * 4); // 비틀린 걸쇠 자리
      ctx.fillStyle = '#2a6a3a'; ctx.fillRect(x0 + Math.round(w * 0.3), top - u * 7, Math.round(w * 0.4), u * 4); // 꺼진 비상구 표시
      break;
    }
    case 'watercooler': { // 정수기: 흰 몸통 + 빈 물통(뒤집힌 파란 통)
      const hh = Math.round(P * 1.05), top = y1 - hh;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0 + 1, y1 - 2, w, 4);
      ctx.fillStyle = '#d8dad6'; ctx.fillRect(x0, top, w, hh); ctx.fillStyle = '#b4b7b2'; ctx.fillRect(x1 - u * 3, top, u * 3, hh);
      ctx.fillStyle = '#5a5e60'; ctx.fillRect(x0 + Math.round(w * 0.3), top + Math.round(hh * 0.35), Math.round(w * 0.4), u * 3); // 꼭지
      ctx.fillStyle = 'rgba(150,190,220,0.55)'; ctx.fillRect(x0 + Math.round(w * 0.12), top - Math.round(P * 0.55), Math.round(w * 0.76), Math.round(P * 0.55)); // 빈 물통
      ctx.fillStyle = 'rgba(210,230,245,0.6)'; ctx.fillRect(x0 + Math.round(w * 0.18), top - Math.round(P * 0.5), u * 2, Math.round(P * 0.4));
      break;
    }
    case 'papers': { // 바닥에 흩어진 서류
      ctx.fillStyle = '#d8d4c8'; for (const [dx, dy, a] of [[0.05, 0.1, 0], [0.45, 0.3, 1], [0.6, 0.0, 0], [0.2, 0.38, 1]]) { ctx.fillStyle = a ? '#c8c4b6' : '#e2ded2'; ctx.fillRect(Math.round(x0 + dx * P), Math.round(y0 + dy * P), Math.round(P * 0.32), Math.round(P * 0.22)); }
      ctx.fillStyle = 'rgba(60,60,60,0.35)'; ctx.fillRect(Math.round(x0 + 0.1 * P), Math.round(y0 + 0.16 * P), Math.round(P * 0.2), u);
      break;
    }
    case 'labpipe': { // 천장에서 떨어진 배관 토막 + 부스러진 천장 조각
      if (p.gone) break;
      const ph = Math.max(3, Math.round(P * 0.2)), yy = y1 - ph - 1;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x0 + 2, y1 - 2, w, 4);
      ctx.fillStyle = '#7d8388'; ctx.fillRect(x0, yy, w, ph); ctx.fillStyle = '#a9b0b5'; ctx.fillRect(x0, yy, w, Math.max(1, Math.round(ph * 0.35)));
      ctx.fillStyle = '#5a5f63'; ctx.fillRect(x0, yy - 1, Math.max(2, u * 2), ph + 2); ctx.fillRect(x1 - Math.max(2, u * 2), yy - 1, Math.max(2, u * 2), ph + 2); // 이음새
      ctx.fillStyle = '#8c4a2a'; ctx.fillRect(x0 + Math.round(w * 0.55), yy, Math.max(2, u * 3), ph); // 녹
      ctx.fillStyle = '#b8b4aa'; for (const [dx, dy, s] of [[-0.5, 0.1, 3], [1.9, -0.2, 2], [0.6, 0.35, 2], [2.2, 0.3, 3]]) ctx.fillRect(Math.round(x0 + dx * P), Math.round(y1 + dy * P - s * u), s * u, s * u);
      break;
    }
    case 'pipepile': { // 공사 자재 더미: 받침목 위에 피라미드로 쌓인 쇠파이프 + 세워 둔 합판 + 주황 끈 (파이프를 가져가면 줄어든다)
      const full = !(p.searched && !(p.loot && p.loot.some(q => q.id === 'pipe'))), ph = Math.max(4, Math.round(P * 0.26));
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x0 + 2, y1 - 4, w, 6);
      ctx.fillStyle = '#9a8a62'; ctx.fillRect(x1 - u * 7, y1 - Math.round(P * 1.5), u * 6, Math.round(P * 1.5)); ctx.fillStyle = '#7a6a4a'; ctx.fillRect(x1 - u * 7, y1 - Math.round(P * 1.5), u * 6, 2); // 세워 둔 합판
      ctx.fillStyle = '#5a4632'; ctx.fillRect(x0 + u * 2, y1 - ph, u * 3, ph); ctx.fillRect(x0 + Math.round(w * 0.55), y1 - ph, u * 3, ph); // 받침목
      const rows = full ? [4, 3, 2] : [2];
      rows.forEach((n, r) => { for (let i = 0; i < n; i++) {
        const yy = y1 - ph * (2 + r), pw = Math.round(w * 0.78), xs = x0 + r * u * 2;
        ctx.fillStyle = '#6e757b'; ctx.fillRect(xs, yy, pw, ph - 1); ctx.fillStyle = '#b0b6ba'; ctx.fillRect(xs, yy + 1, pw, 2);
        ctx.fillStyle = '#2e3236'; ctx.fillRect(xs + pw - u * 2, yy, u * 2, ph - 1); ctx.fillStyle = '#4a4f54'; ctx.fillRect(xs + pw - u * 2 + 1, yy + 1, u * 2 - 2, ph - 3); // 파이프 끝 구멍
        if (i < n - 1) break; } });
      ctx.fillStyle = '#d06a30'; ctx.fillRect(x0 + Math.round(w * 0.3), y1 - ph * (1 + rows.length) - 2, u * 2, ph * rows.length + 2); // 묶은 끈
      break;
    }
    case 'barrier': { // 노란·검은 줄무늬 바리케이드
      const hh = Math.round(P * 0.9), vert = p.h > p.w;
      const bx = x0, by = vert ? y0 - hh : y1 - hh, bw2 = vert ? Math.max(w, u * 4) : w, bh2 = vert ? h : Math.round(P * 0.4);
      ctx.fillStyle = '#d0b030'; ctx.fillRect(bx, by, bw2, bh2);
      ctx.fillStyle = '#2a2a28'; if (vert) for (let yy = by; yy < by + bh2; yy += P * 0.6) ctx.fillRect(bx, Math.round(yy), bw2, Math.round(P * 0.3)); else for (let xx = bx; xx < bx + bw2; xx += P * 0.6) ctx.fillRect(Math.round(xx), by, Math.round(P * 0.3), bh2);
      if (!vert) { ctx.fillStyle = '#4a4a46'; ctx.fillRect(x0 + u * 2, y1 - hh + bh2, u * 2, hh - bh2); ctx.fillRect(x1 - u * 4, y1 - hh + bh2, u * 2, hh - bh2); }
      break;
    }
    case 'stall': { // 노점: 좌판 + 줄무늬 차양
      const tH = Math.round(P * 0.7), aY = y0 - Math.round(P * 1.6);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x0 + u * 2, y1 - u, w, u * 3);
      ctx.fillStyle = '#6a5038'; ctx.fillRect(x0, y1 - tH, w, tH);
      ctx.fillStyle = '#8a6a48'; ctx.fillRect(x0, y0, w, h - tH + u);
      const goods = ['#b0503a', '#c89a3a', '#6a8a3a', '#d8c8a0'];
      if (!p.searched) for (let i = 0; i < 5; i++) { ctx.fillStyle = goods[(i + (p.y | 0)) % 4]; ctx.fillRect(x0 + Math.round(w * (0.08 + i * 0.18)), y0 + u * 2, Math.round(P * 0.32), Math.round(P * 0.26)); }
      const c1 = p.tone ? '#3a6a9a' : '#b04a3a';
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#e0dccc' : c1; ctx.fillRect(x0 - u * 2 + Math.round(i * (w + u * 4) / 6), aY, Math.ceil((w + u * 4) / 6), Math.round(P * 0.5)); }
      ctx.fillStyle = '#4a4a46'; ctx.fillRect(x0, aY, u * 2, y1 - aY); ctx.fillRect(x1 - u * 2, aY, u * 2, y1 - aY);
      break;
    }
    case 'jars': { // 장독대: 크고 작은 항아리
      ctx.fillStyle = '#8a8478'; ctx.fillRect(x0, y0 + Math.round(h * 0.4), w, Math.round(h * 0.6));
      const n = 4;
      for (let i = 0; i < n; i++) {
        const cx = x0 + Math.round(w * (0.14 + i * 0.24)), r = Math.round(P * (i % 2 ? 0.26 : 0.36)), cy = y1 - r - u * 2;
        ctx.fillStyle = '#5a3424'; ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 1.1, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#6e4430'; ctx.fillRect(cx - Math.round(r * 0.6), cy - Math.round(r * 1.2), Math.round(r * 1.2), Math.round(r * 0.35));
        ctx.fillStyle = 'rgba(255,240,220,0.18)'; ctx.fillRect(cx - Math.round(r * 0.5), cy - Math.round(r * 0.6), u * 2, Math.round(r * 0.8));
      }
      break;
    }
    case 'pyeongsang': { // 평상: 나무 판 + 다리
      const lift = Math.round(P * 0.45);
      ctx.fillStyle = '#5a4430'; ctx.fillRect(x0 + u * 2, y1 - lift, u * 3, lift); ctx.fillRect(x1 - u * 5, y1 - lift, u * 3, lift);
      ctx.fillStyle = '#9a7a50'; ctx.fillRect(x0, y0 - lift, w, h);
      ctx.fillStyle = '#7a5e3c'; for (let xx = x0 + Math.round(P * 0.4); xx < x1; xx += Math.round(P * 0.4)) ctx.fillRect(xx, y0 - lift, u, h);
      break;
    }
    case 'briquette': { // 연탄 더미 (다 탄 것은 희다)
      for (let i = 0; i < 6; i++) {
        const cx = x0 + Math.round((i % 3) * P * 0.33), cy = y1 - Math.round(P * 0.3) - Math.floor(i / 3) * Math.round(P * 0.3);
        ctx.fillStyle = i < 2 ? '#b8b4aa' : '#2a2826'; ctx.fillRect(cx, cy, Math.round(P * 0.3), Math.round(P * 0.3));
        ctx.fillStyle = i < 2 ? '#8a867c' : '#141312'; ctx.fillRect(cx + u * 2, cy + u, u, u); ctx.fillRect(cx + Math.round(P * 0.15), cy + u, u, u);
      }
      break;
    }
    case 'mirror': { // 골목 볼록거울
      ctx.fillStyle = '#8a8880'; ctx.fillRect(x0, y1 - Math.round(P * 2.4), Math.max(2, u * 2), Math.round(P * 2.4));
      ctx.fillStyle = '#e07830'; ctx.beginPath(); ctx.arc(x0 + u, y1 - Math.round(P * 2.6), Math.round(P * 0.42), 0, 6.283); ctx.fill();
      ctx.fillStyle = '#9fb4bc'; ctx.beginPath(); ctx.arc(x0 + u, y1 - Math.round(P * 2.6), Math.round(P * 0.32), 0, 6.283); ctx.fill();
      break;
    }
    case 'unitdoor': { // 빌라 현관문: 갈색 철문 + 호수 판 + 손잡이
      const hh = Math.round(P * 2.0);
      ctx.fillStyle = '#3a2c22'; ctx.fillRect(x0 - u, y1 - hh - u, w + u * 2, hh + u);
      ctx.fillStyle = '#6a4a34'; ctx.fillRect(x0, y1 - hh, w, hh);
      ctx.fillStyle = '#d8d0b8'; ctx.fillRect(x0 + Math.round(w * 0.3), y1 - hh + Math.round(P * 0.25), Math.round(w * 0.4), Math.round(P * 0.22));
      ctx.fillStyle = '#c8b070'; ctx.fillRect(x1 - Math.round(P * 0.35), y1 - Math.round(hh * 0.5), u * 2, u * 3);
      break;
    }
    case 'lpg': { // LPG 가스통
      const hh = Math.round(P * 1.05);
      ctx.fillStyle = '#9a9c98'; ctx.fillRect(x0, y1 - hh, w, hh);
      ctx.fillStyle = '#7c7e7a'; ctx.fillRect(x0, y1 - hh, w, Math.round(P * 0.18));
      ctx.fillStyle = '#c04030'; ctx.fillRect(x0, y1 - Math.round(hh * 0.55), w, u * 2);
      break;
    }
  }
}

// 에셋이 아직 없는 자리: 회색조 상자(또는 텐트 모양) + 이름표. 배치 검토용 (에셋이 들어오면 사라진다)
const PH_COLOR = { tent: '#c8a860', church: '#9a8a7a', greenhouse: '#a8c0b0', office: '#8a8478' };
function drawPlaceholder(ctx, x, y, w, d, hgt, label, color, sx, sy, P, alpha, tent, dim) {
  ctx.globalAlpha = alpha;
  const x0 = Math.round(sx(x)), x1 = Math.round(sx(x + w)), yb = Math.round(sy(y + d)), yt = Math.round(sy(y)), hh = Math.round(hgt * P);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x0 + 3, yb - 2, x1 - x0, 5);
  if (tent) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x0, yb); ctx.lineTo((x0 + x1) / 2, yb - hh - (yb - yt) * 0.5); ctx.lineTo(x1, yb); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.moveTo((x0 + x1) / 2 - P * 0.35, yb); ctx.lineTo((x0 + x1) / 2, yb - hh * 0.6); ctx.lineTo((x0 + x1) / 2 + P * 0.35, yb); ctx.fill();
  } else {
    ctx.fillStyle = color; ctx.fillRect(x0, yt - hh, x1 - x0, yb - yt + hh);                 // 앞면+윗면을 한 상자로
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x0, yt - hh, x1 - x0, yb - yt);  // 윗면
    ctx.strokeStyle = 'rgba(20,20,20,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, yt - hh + 0.5, x1 - x0 - 1, yb - yt + hh - 1);
  }
  if (dim) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x0, yt - hh, x1 - x0, yb - yt + hh); }
  ctx.font = `${Math.max(8, Math.round(P * 0.32))}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  const tx = (x0 + x1) / 2, ty = yt - hh - 2, tw = ctx.measureText(label).width + 6;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(Math.round(tx - tw / 2), ty - Math.max(8, Math.round(P * 0.32)) - 2, Math.round(tw), Math.max(8, Math.round(P * 0.32)) + 3);
  ctx.fillStyle = '#f0e8d0'; ctx.fillText(label, tx, ty);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

// 나무 베기: 흔들림, 쓰러지는 순간, 그루터기
function drawStump(ctx, p, sx, sy, P) {
  const cx = sx(p.x + p.w / 2), y = sy(p.y + p.h);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(cx, y, P * 0.45, P * 0.15, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#5a4430'; ctx.fillRect(Math.round(cx - P * 0.3), Math.round(y - P * 0.4), Math.round(P * 0.6), Math.round(P * 0.4));
  ctx.fillStyle = '#b8945e'; ctx.beginPath(); ctx.ellipse(cx, y - P * 0.4, P * 0.3, P * 0.12, 0, 0, 6.283); ctx.fill();
  ctx.strokeStyle = '#8a6a40'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, y - P * 0.4, P * 0.15, P * 0.06, 0, 0, 6.283); ctx.stroke();
}
function drawTreeState(ctx, p, sx, sy, P, alpha) {
  p._inner = true;
  if (p.felled != null) {
    drawStump(ctx, p, sx, sy, P);
    if (p.fallT > 0) { // 옆으로 넘어가며 사라진다
      const k = 1 - p.fallT / 0.9, fx = sx(p.x + p.w / 2), fy = sy(p.y + p.h);
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(k * k * 1.45); ctx.translate(-fx, -fy);
      drawProp(ctx, p, sx, sy, P, alpha * Math.min(1, p.fallT / 0.3)); ctx.restore();
    }
  } else {
    const off = Math.sin(p.shakeT * 70) * P * 0.08 * (p.shakeT / 0.3);
    drawProp(ctx, p, v => sx(v) + off, sy, P, alpha);
  }
  p._inner = false; ctx.globalAlpha = 1;
}


// ---- 벡터 바닥 (2026-12-11 도시 맵): 길을 선으로 그려 곡선·사선이 매끈하다 ----
const VG = {};
function vgPattern(g, key, size, paint) {
  if (!VG[key]) { const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size); VG[key] = c; }
  return g.createPattern(VG[key], 'repeat');
}
function vgNoise(g, S, base, dots, seed) {
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (const [col, n, w, h] of dots) { g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect((hash2(i, seed, 1) * S) | 0, (hash2(i, seed, 2) * S) | 0, w, h); }
}
const VG_PAINT = {
  asphalt: (g, S) => { vgNoise(g, S, '#4b4b4d', [['#444446', 180, 2, 2], ['#545456', 140, 2, 2], ['#3f3f41', 30, 3, 2], ['#5b5a57', 20, 1, 1]], 3); },
  sidewalk: (g, S) => { // 보도블록: 엇갈린 벽돌 무늬
    g.fillStyle = '#8c877c'; g.fillRect(0, 0, S, S);
    const bw = 16, bh = 8;
    for (let y = 0; y < S; y += bh) for (let x = -(y / bh % 2) * bw / 2; x < S; x += bw) {
      const h = hash2(x + 99, y, 7); g.fillStyle = h < 0.33 ? '#8a8579' : h < 0.66 ? '#918c80' : '#86817a'; g.fillRect(x + 1, y + 1, bw - 1, bh - 1);
    }
    g.fillStyle = 'rgba(60,56,50,0.35)'; for (let y = 0; y < S; y += bh) g.fillRect(0, y, S, 1);
  },
  plaza: (g, S) => { // 마당·빈터: 오래된 콘크리트 (큰 판, 흐린 줄눈, 얼룩)
    vgNoise(g, S, '#7a776f', [['#75726a', 150, 2, 2], ['#807d74', 130, 2, 2], ['#6d6a62', 18, 4, 3], ['#858278', 10, 3, 2]], 29);
    g.fillStyle = 'rgba(50,48,44,0.16)'; g.fillRect(0, S - 1, S, 1); g.fillRect(S - 1, 0, 1, S);
  },
  alley: (g, S) => { vgNoise(g, S, '#64625c', [['#5e5c56', 160, 2, 2], ['#6b6963', 140, 2, 2], ['#57554f', 24, 3, 2], ['#73716a', 16, 1, 1]], 23); }, // 골목: 마당보다 조금 짙은 낡은 시멘트
  cement: (g, S) => { vgNoise(g, S, '#77746c', [['#716e66', 140, 2, 2], ['#7d7a71', 120, 2, 2], ['#6a675f', 14, 4, 1]], 5); g.fillStyle = 'rgba(50,48,44,0.18)'; g.fillRect(0, S / 2, S, 1); },
  market: (g, S) => { // 시장 바닥: 붉은 보도블록
    g.fillStyle = '#7a6658'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) { const h = hash2(x, y, 41); g.fillStyle = h < 0.5 ? '#806a5b' : '#745f52'; g.fillRect(x + 1, y + 1, 7, 7); }
  },
  trail: (g, S) => { vgNoise(g, S, '#7a6a4e', [['#6f6046', 160, 2, 2], ['#85755a', 120, 2, 1], ['#5e6a40', 12, 3, 2], ['#9a8e74', 10, 2, 2]], 9); },
  grass: (g, S) => { vgNoise(g, S, '#5a6a3e', [['#536238', 260, 1, 3], ['#63743f', 200, 1, 2], ['#4c5a34', 60, 2, 2], ['#6f7d48', 30, 1, 1]], 11); },
  park: (g, S) => { vgNoise(g, S, '#5e6e40', [['#56663a', 240, 1, 3], ['#687944', 200, 1, 2], ['#7a8a50', 20, 1, 1]], 13); },
  forest: (g, S) => { vgNoise(g, S, '#26301f', [['#2d3a26', 120, 6, 5], ['#1f281a', 120, 5, 5], ['#34442b', 40, 4, 3]], 15); },
  bank: (g, S) => { // 개천 산책로: 연한 돌
    g.fillStyle = '#8f8a7c'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 12) for (let x = (y / 12 % 2) * 12; x < S; x += 24) { g.fillStyle = hash2(x, y, 51) < 0.5 ? '#948f81' : '#8a8577'; g.fillRect(x + 1, y + 1, 22, 11); }
  },
  water: (g, S) => { vgNoise(g, S, '#3b5662', [['#41606c', 60, 8, 1], ['#35505b', 60, 6, 1], ['#5a7a84', 14, 5, 1]], 17); },
  rubble: (g, S) => { vgNoise(g, S, '#5d5953', [['#6b6760', 80, 4, 3], ['#4a4743', 80, 3, 3], ['#7a756c', 20, 2, 2]], 19); },
};
const VG_GROUND = { 0: 'trail', 1: 'asphalt', 2: 'sidewalk', 3: 'cement', 4: 'forest', 5: 'water', 6: 'bank', 7: 'park', 8: 'trail', 9: 'plaza', 10: 'rubble', 11: 'cement', 12: 'grass', 13: 'cement' };
function drawVecGround(g, m, x0, y0, B, P) {
  const pat = k => vgPattern(g, k, 64, VG_PAINT[k]);
  g.save(); g.translate(-x0 * P, -y0 * P); g.imageSmoothingEnabled = false;
  // 1) 칸별 바탕 (길이 아닌 곳)
  for (let ty = 0; ty < B; ty++) for (let tx = 0; tx < B; tx++) {
    const x = x0 + tx, y = y0 + ty, gt = (x < m.W && y < m.H) ? m.ground[y * m.W + x] : 4;
    const k = gt === 1 || gt === 2 || gt === 3 ? 'plaza' : VG_GROUND[gt] || 'plaza';
    g.fillStyle = pat(m.ground[y * m.W + x] === 3 && !nearRoadTile(m, x, y) ? 'cement' : k); g.fillRect(x * P, y * P, P + 0.5, P + 0.5);
  }
  // 풀·숲 가장자리를 부드럽게: 이웃이 다른 칸이면 둥근 얼룩
  for (let ty = 0; ty < B; ty++) for (let tx = 0; tx < B; tx++) {
    const x = x0 + tx, y = y0 + ty; if (x >= m.W || y >= m.H) continue;
    const gt = m.ground[y * m.W + x]; if (gt !== 12 && gt !== 4 && gt !== 7) continue;
    if (m.town && x >= m.town.x1) continue; // 동네 바깥(실내 방 자리)에는 풀숲 얼룩을 번지게 하지 않는다
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = m.ground[(y + dy) * m.W + x + dx]; if (n === gt || n == null) continue;
      g.fillStyle = pat(VG_GROUND[gt]); const h = hash2(x, y, dx * 3 + dy);
      g.beginPath(); g.arc((x + 0.5 + dx * 0.55) * P, (y + 0.5 + dy * 0.55) * P, P * (0.45 + h * 0.3), 0, 6.283); g.fill();
    }
  }
  // 2) 길: 보도 → 연석 → 노면 → 차선 (모든 길을 한 단계씩, 교차로가 자연스럽게 겹친다)
  const roads = Object.values(m.roads || {}), X1 = (x0 + B) * P, Y1 = (y0 + B) * P;
  const hit = r => { if (!r._bb) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of r.sp) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } r._bb = [a, b, c, d]; } const o = r.w / 2 + r.sw + 2; return r._bb[0] - o < x0 + B && r._bb[2] + o > x0 && r._bb[1] - o < y0 + B && r._bb[3] + o > y0; };
  const path = r => { g.beginPath(); r.sp.forEach(([x, y], i) => i ? g.lineTo(x * P, y * P) : g.moveTo(x * P, y * P)); };
  const order = { trail: 0, lane: 1, market: 2, road: 3 };
  const vis = roads.filter(hit).sort((a, b) => order[a.style] - order[b.style]);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const r of vis) if (r.sw) { path(r); g.strokeStyle = pat('sidewalk'); g.lineWidth = (r.w + r.sw * 2) * P; g.stroke(); }
  for (const r of vis) if (r.style === 'lane' || r.style === 'market') { path(r); g.strokeStyle = r.style === 'lane' ? 'rgba(52,50,46,0.45)' : 'rgba(60,56,50,0.5)'; g.lineWidth = (r.w + 0.4) * P; g.stroke(); }
  for (const r of vis) if (r.style === 'road') { path(r); g.strokeStyle = '#a49e90'; g.lineWidth = (r.w + 0.5) * P; g.stroke(); } // 연석
  for (const r of vis) { path(r); g.strokeStyle = pat(r.style === 'road' ? 'asphalt' : r.style === 'trail' ? 'trail' : r.style === 'market' ? 'market' : 'alley'); g.lineWidth = r.w * P; g.stroke(); }
  for (const r of vis) if (r.style === 'road') { // 차선 (교차로 가운데는 지운다: 교차로 판정은 다른 찻길까지 거리)
    const others = roads.filter(o => o !== r && o.style === 'road');
    const seg = (col, wd, dash, off) => {
      g.strokeStyle = col; g.lineWidth = wd; g.setLineDash(dash || []);
      let open = false;
      for (let i = 0; i < r.sp.length; i++) {
        const [x, y] = r.sp[i], [nx, ny] = r.sp[Math.min(i + 1, r.sp.length - 1)], [px, py] = r.sp[Math.max(i - 1, 0)];
        const tx = nx - px, ty = ny - py, L = Math.hypot(tx, ty) || 1, ox = -ty / L * off, oy = tx / L * off;
        const inX = others.some(o => distToCurve(o.sp, x, y) < o.w / 2 + o.sw + 0.5);
        if (inX) { if (open) { g.stroke(); open = false; } continue; }
        if (!open) { g.beginPath(); g.moveTo((x + ox) * P, (y + oy) * P); open = true; } else g.lineTo((x + ox) * P, (y + oy) * P);
      }
      if (open) g.stroke(); g.setLineDash([]);
    };
    if (r.center === 'yellow2') { seg('rgba(214,178,70,0.85)', P * 0.12, null, -0.18); seg('rgba(214,178,70,0.85)', P * 0.12, null, 0.18); }
    else if (r.center === 'yellow') seg('rgba(214,178,70,0.8)', P * 0.12, null, 0);
    else seg('rgba(230,228,220,0.7)', P * 0.1, [P * 1.5, P * 1.5], 0);
    if (r.lanes) for (const o of [-r.w / 4, r.w / 4]) seg('rgba(230,228,220,0.55)', P * 0.1, [P * 2, P * 2.5], o);
    // 가장자리 흰 실선
    for (const o of [-(r.w / 2 - 0.35), r.w / 2 - 0.35]) seg('rgba(220,218,210,0.35)', P * 0.08, null, o);
  }
  // 3) 개천: 물가 돌 + 물결
  if (m.stream) {
    const S = m.stream;
    for (let x = x0 - 1; x < Math.min(x0 + B + 1, m.town ? m.town.x1 : m.W); x++) {
      const c = S.y(x + 0.5);
      if (c + S.half + 1 < y0 || c - S.half - 1 > y0 + B) continue;
      g.fillStyle = '#6f6a5e'; g.fillRect(x * P, (c - S.half - 0.35) * P, P + 1, 0.35 * P); g.fillRect(x * P, (c + S.half) * P, P + 1, 0.35 * P);
      g.fillStyle = 'rgba(30,45,52,0.35)'; g.fillRect(x * P, (c - S.half) * P, P + 1, 0.4 * P);
    }
  }
  // 3b) 철길: 자갈 둑 + 침목 + 레일 두 줄 (건널목은 고무 판)
  const railX1 = m.town ? m.town.x1 : m.W; // 철길은 동네 안에만 (동쪽 바깥은 실내 방들이 놓인 자리)
  if (m.rail && x0 < railX1 && y0 < m.rail.y1 + 1 && (y0 + B) > m.rail.y0 - 1) {
    const R = m.rail, xa = x0 - 1, xb = Math.min(x0 + B + 1, railX1);
    g.fillStyle = vgPattern(g, 'rubble', 64, VG_PAINT.rubble); g.fillRect(xa * P, (R.y0 + 0.6) * P, (xb - xa) * P, (R.y1 - R.y0 - 1.2) * P);
    for (const ty of [R.y0 + 1.5, R.y0 + 3.7]) {
      for (let x = Math.floor(xa); x < xb; x += 0.6) { g.fillStyle = hash2(x * 10 | 0, ty | 0, 3) < 0.5 ? '#4a3d30' : '#54453a'; g.fillRect(x * P, (ty - 0.2) * P, 0.32 * P, 1.85 * P); }
      g.fillStyle = '#6d625a'; for (const o of [0.15, 1.3]) g.fillRect(xa * P, (ty + o) * P, (xb - xa) * P, 0.12 * P);
      g.fillStyle = 'rgba(200,190,175,0.35)'; for (const o of [0.15, 1.3]) g.fillRect(xa * P, (ty + o) * P, (xb - xa) * P, 0.04 * P);
    }
    const [c0, c1] = R.crossX; // 건널목: 레일 사이를 메운 판
    g.fillStyle = '#5c5a55'; g.fillRect(c0 * P, (R.y0 + 0.6) * P, (c1 - c0) * P, (R.y1 - R.y0 - 1.2) * P);
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = c0; x < c1; x += 1) g.fillRect(x * P, (R.y0 + 0.6) * P, 1, (R.y1 - R.y0 - 1.2) * P);
    g.fillStyle = '#6d625a'; for (const ty of [R.y0 + 1.5, R.y0 + 3.7]) for (const o of [0.15, 1.3]) g.fillRect(c0 * P, (ty + o) * P, (c1 - c0) * P, 0.12 * P);
    g.fillStyle = 'rgba(214,178,70,0.8)'; g.fillRect(c0 * P, (R.y0 + 0.6) * P, 0.15 * P, (R.y1 - R.y0 - 1.2) * P); g.fillRect((c1 - 0.15) * P, (R.y0 + 0.6) * P, 0.15 * P, (R.y1 - R.y0 - 1.2) * P);
  }
  // 4) 가장자리 그림자: 숲 경계·잔해 위에 어둠
  g.restore();
}
function nearRoadTile(m, x, y) { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = m.ground[(y + dy) * m.W + x + dx]; if (n === 1 || n === 2) return true; } return false; }

// 실내 가구 그림: 가구 종류 + 이름으로 고른다 (같은 '옷장'이라도 단칸집의 자개장, 원룸의 행거는 다른 그림)
const FURN_BY_LABEL = { '깔아 둔 요': 'yo', '아랫목 이불': 'yo', '자개장': 'jagae', '행거': 'hanger', '밥상': 'bapsang', '앉은뱅이 밥상': 'bapsang',
  'TV 장식장': 'tvstand', '책장': 'bookshelf', '신발장': 'shoecab', '화장대': 'vanity', '약 진열대': 'shelf_med', '공구 선반': 'shelf_tool',
  '바 카운터': 'barcounter', '쇼케이스 냉장고': 'showcase', '캐비닛': 'filecab', '대기 의자': 'waitbench', '안방 침대': 'bed_double', '아이 침대': 'bed_kid',
  '업소용 냉장고': 'fridge_steel', '주방 개수대': 'sink_steel', '식재료 선반': 'shelf_food', '냉장 코너': 'fridge_open', '부뚜막 찬장': 'cupboard_old', '반닫이': 'bandaji',
  '빨래 건조대': 'hanger', '옷 행거': 'hanger', '작은 책장': 'bookshelf', '매트리스': 'yo', '접이식 밥상': 'bapsang', '이불 더미': 'futon', '약 바구니': 'medcab' };
const FURN_BY_KEY = { bedf: 'bed', shelf: 'shelf_snack', cabinet: 'filecab' };
function furnSprite(p) {
  if (p._fs !== undefined) return p._fs && p._fs.ready ? p._fs : null;
  const want = ['fu_' + (FURN_BY_LABEL[p.label] || ''), 'fu_' + (FURN_BY_KEY[p.furn] || p.furn)];
  const n = want.find(k => SPRITES[k]); p._fs = n ? SPRITES[n] : null;
  return p._fs && p._fs.ready ? p._fs : null;
}
function drawFurnSprite(ctx, p, spr, sx, sy, P) {
  const iw = spr.img.width, ih = spr.img.height;
  // 바닥 너비에 맞추되 배율은 0.5 단위로 (화면이 2배 확대되므로 픽셀이 고르게 정수배가 된다)
  const k = P / CONFIG.ppm, maxH = (p.hgt + p.h) * P * 1.2;
  let sc = Math.min(p.w * P / iw, maxH / ih) / k; sc = Math.max(1, Math.round(sc * 2 - 0.25) / 2);
  const w = iw * sc * k, h = ih * sc * k;
  const x = Math.round(sx(p.x + p.w / 2) - w / 2), y = Math.round(sy(p.y + p.h) - h);
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x + 3, Math.round(sy(p.y + p.h)) - 3, Math.round(w), 5);
  ctx.imageSmoothingEnabled = false;
  let img = spr.img;
  if (p.searched && !(p.loot && p.loot.length)) { // 다 뒤진 가구는 조금 어둡게 (어디를 봤는지 한눈에)
    if (!spr.dim) { const c = document.createElement('canvas'); c.width = iw; c.height = ih; const g = c.getContext('2d'); g.drawImage(spr.img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(10,10,14,0.38)'; g.fillRect(0, 0, iw, ih); spr.dim = c; }
    img = spr.dim;
  }
  if (p.h >= 2.5 && p.h > p.w * 1.8) { // 긴 진열대(통로): 앞에서 본 진열대를 안쪽에서부터 여러 개 겹쳐 세운다
    const n = Math.max(2, Math.round(p.h / 1.3)), y0 = sy(p.y + 1.0) - h, y1 = y;
    for (let i = 0; i < n; i++) ctx.drawImage(img, x, Math.round(y0 + (y1 - y0) * i / (n - 1)), Math.round(w), Math.round(h));
    return;
  }
  ctx.drawImage(img, x, y, Math.round(w), Math.round(h));
}
