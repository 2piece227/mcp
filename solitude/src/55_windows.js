// 창: 가방·제작(Tab), 뒤지기 창, 상호작용 안내, 진행 막대, 일시정지, 게임 오버 (기획서 16장)
// 모든 좌표는 1920×1080 UI 기준. 클릭 영역은 game.ui.regions에 쌓고 다음 프레임에 처리한다.

const BASE_KINDS = ['house', 'villa', 'shack', 'shop', 'school']; // 문을 잠글 수 있는 건물
const CAMP_KINDS = ['house', 'villa', 'shack', 'oldhouse', 'cafe', 'restaurant']; // 캠프로 삼을 수 있는 건물 (안에 침대가 있는 집)
const ITEM_COLOR = { food: '#b08a5a', water: '#6a8fa0', med: '#9a6a6a', light: '#c9b06a', fire: '#c98a4a', tool: '#8a8a80', mat: '#7a7464', seed: '#7a9a5a', misc: '#8a8a8a' };

function addRegion(game, x, y, w, h, fn, hover) { game.ui.regions.push({ x, y, w, h, fn, hover }); }
function hovered(game, x, y, w, h) { const m = game.input.mouse; return m.ui && m.x >= x && m.x < x + w && m.y >= y && m.y < y + h; }

function drawItemIcon(g, id, x, y, s) {
  const at = SPRITES.icons;
  if (at && at.ready && at.meta.map[id] != null) { // 아이콘 묶음 그림 (32px → 칸에 맞게 정수 배율)
    const i = at.meta.map[id], n = at.meta.size, cols = at.meta.cols, k = Math.max(1, Math.floor(s * 0.8 / n)), d = n * k;
    g.imageSmoothingEnabled = false;
    g.drawImage(at.img, (i % cols) * n, Math.floor(i / cols) * n, n, n, Math.round(x + (s - d) / 2), Math.round(y + (s - d) / 2), d, d);
    return;
  }
  const it = ITEMS[id]; // 에셋 전 임시 아이콘: 분류 색 + 첫 글자
  g.fillStyle = ITEM_COLOR[it.cat] || '#888'; roundRect(g, x + s * 0.15, y + s * 0.15, s * 0.7, s * 0.7, 5); g.fill();
  g.fillStyle = '#1e1d1a'; g.font = `600 ${Math.round(s * 0.34)}px ${UI_FONT_BODY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(it.name[0], x + s / 2, y + s / 2 + 1); g.textAlign = 'left'; g.textBaseline = 'top';
}

function drawSlot(game, g, x, y, s, item, sel, onClick, label) {
  const hov = hovered(game, x, y, s, s);
  g.fillStyle = sel ? 'rgba(216,181,106,0.22)' : hov ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
  roundRect(g, x, y, s, s, 6); g.fill(); g.strokeStyle = sel ? UI.accent : UI.line; g.lineWidth = sel ? 2 : 1; g.stroke();
  if (item) {
    drawItemIcon(g, item.id, x, y, s);
    if (item.n > 1) { g.fillStyle = UI.text; g.font = `600 15px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText(String(item.n), x + s - 6, y + s - 20); g.textAlign = 'left'; }
  }
  if (label) { g.fillStyle = UI.dim; g.font = `400 13px ${UI_FONT_BODY}`; g.fillText(label, x + 5, y + 4); }
  if (onClick) addRegion(game, x, y, s, s, onClick);
  return hov;
}

function button(game, g, x, y, w, h, text, fn, enabled = true, dark = false) {
  const hov = enabled && hovered(game, x, y, w, h);
  g.fillStyle = dark ? (hov ? '#3a372f' : '#2a2824') : !enabled ? 'rgba(255,255,255,0.03)' : hov ? 'rgba(216,181,106,0.3)' : 'rgba(216,181,106,0.14)';
  roundRect(g, x, y, w, h, 6); g.fill(); g.strokeStyle = enabled ? UI.accent : UI.line; g.lineWidth = 1; g.stroke();
  g.fillStyle = enabled ? UI.text : UI.dim; g.font = `400 18px ${UI_FONT_BODY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, x + w / 2, y + h / 2 + 1); g.textAlign = 'left'; g.textBaseline = 'top';
  if (enabled) addRegion(game, x, y, w, h, fn);
}

function itemDetail(game, g, x, y, w, item, actions) {
  if (!item) { g.fillStyle = UI.dim; g.font = `400 17px ${UI_FONT_BODY}`; g.fillText('물건을 고르세요.', x, y); return; }
  const it = ITEMS[item.id];
  g.fillStyle = UI.text; g.font = `400 26px ${UI_FONT_TITLE}`; g.fillText(`${it.name}${item.n > 1 ? ' ×' + item.n : ''}`, x, y);
  g.fillStyle = UI.dim; g.font = `400 17px ${UI_FONT_BODY}`;
  wrapText(g, it.desc, x, y + 42, w, 24);
  let by = y + 120;
  for (const [label, fn, en] of actions) { button(game, g, x, by, 150, 40, label, fn, en !== false); by += 50; }
}

function wrapText(g, text, x, y, w, lh) {
  let line = '', yy = y;
  for (const ch of text) { const t = line + ch; if (g.measureText(t).width > w && line) { g.fillText(line, x, yy); line = ch; yy += lh; } else line = t; }
  if (line) g.fillText(line, x, yy);
  return yy + lh;
}

function drawBagWindow(game, g) {
  const tab = game.ui.tab || 'bag';
  const W = tab === 'craft' ? 1640 : 1040, H = tab === 'craft' ? 880 : 600, x0 = (1920 - W) / 2, y0 = (1080 - H) / 2 - 20; // 제작 탭은 넓게
  panel(g, x0, y0, W, H);
  g.fillStyle = 'rgba(14,13,11,0.86)'; roundRect(g, x0, y0, W, H, 6); g.fill(); // 뒤 세상이 비치지 않게
  const tabBtn = (label, key, x) => {
    const on = tab === key; g.fillStyle = on ? UI.text : UI.dim; g.font = `400 26px ${UI_FONT_TITLE}`; g.fillText(label, x, y0 + 24);
    if (on) { g.fillStyle = UI.accent; g.fillRect(x, y0 + 60, g.measureText(label).width, 2); }
    addRegion(game, x - 6, y0 + 16, g.measureText(label).width + 12, 48, () => { game.ui.tab = key; });
  };
  tabBtn('가방', 'bag', x0 + 32); tabBtn('제작', 'craft', x0 + 120);
  g.fillStyle = UI.dim; g.font = `400 15px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText('시간이 흐르는 중 · Tab 닫기', x0 + W - 32, y0 + 34); g.textAlign = 'left';
  if (tab === 'craft') return drawCraftTab(game, g, x0, y0, W, H);
  g.fillText('칸 위에서 1~5를 누르면 퀵슬롯에 등록', x0 + 220, y0 + 34);
  const s = 84, gap = 10, gx = x0 + 32, gy = y0 + 84, NC = CONFIG.bagCols;
  const sel = game.ui.bagSel;
  game.bag.slots.forEach((item, i) => {
    const cx = gx + (i % NC) * (s + gap), cy = gy + Math.floor(i / NC) * (s + gap);
    const qs = game.quick.indexOf(i);
    if (drawSlot(game, g, cx, cy, s, item, sel === i, () => { game.ui.bagSel = i; }, qs >= 0 ? String(qs + 1) : null)) game.ui.bagHover = i;
    if (item && item.dur != null) { const f = item.dur / CONFIG.toolDurability[item.id]; g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(cx + 8, cy + s - 10, s - 16, 4); g.fillStyle = f < 0.25 ? UI.danger : UI.accent; g.fillRect(cx + 8, cy + s - 10, (s - 16) * f, 4); }
  });
  const item = sel != null ? game.bag.slots[sel] : null;
  const acts = [];
  if (item) {
    acts.push(['쓰기', () => { startUse(game, sel); if (game.using) { game.ui.open = null; game.ui.bagSel = null; } }, !!ITEMS[item.id].use]); // 가방을 닫아 먹는 모습이 바로 보이게
    if (SALVAGE[item.id]) acts.push(['분해', () => { game.bag.take(sel, 1); for (const [id, n] of Object.entries(SALVAGE[item.id])) if (!game.bag.add(id, n)) game.dropItem(id, n); SND.play('craft'); }]);
    acts.push(['버리기', () => { const k = game.bag.take(sel, item.n); game.dropItem(item.id, k); }]);
    if (craftEntries().some(e => e.need[item.id])) acts.push(['쓰임 보기', () => { game.ui.tab = 'craft'; game.ui.craftFilter = item.id; game.ui.craftSel = null; }]);
  }
  itemDetail(game, g, x0 + 32 + NC * (s + gap) + 30, y0 + 90, 400, item, acts);
}

// 제작 탭 (2026-12-10): 마인크래프트 제작법 책처럼 — 왼쪽 재료 목록에서 재료를 고르면 그걸로 만드는 것만 보인다.
// 가방 제작(RECIPES)과 짓기(BUILD)를 한 책에 모았다. 재료 칸을 누르면 그 재료의 쓰임으로 건너뛴다.
function recipeIcon(r) { return r.give || (r.special === 'repair' ? 'hammer' : r.place) || 'scrap'; }
function craftEntries() {
  const out = RECIPES.filter(r => !r.place).map(r => ({ key: 'r:' + r.id, name: r.name, need: r.need, desc: r.desc, bench: r.where === 'bench', icon: recipeIcon(r), r }));
  BUILD.forEach((B, i) => out.push({ key: 'b:' + B.id, name: B.name, need: B.need, desc: B.desc, bench: !!B.bench, B, bi: i }));
  return out;
}
function craftMaterials() { const s = new Set(); for (const e of craftEntries()) for (const k in e.need) s.add(k); return [...s]; }
function entryHasMats(game, e) { return Object.entries(e.need).every(([id, n]) => game.bag.count(id) >= n); }
function entryReady(game, e) { return entryHasMats(game, e) && (!e.bench || !!game.nearObject('workbench', e.B ? 4 : 3)); }
function drawEntryIcon(g, game, e, x, y, s) { if (e.B) buildPreview(g, game, e.B, x, y, s, s); else drawItemIcon(g, e.icon, x, y, s); }
function drawCraftTab(game, g, x0, y0, W, H) {
  const bench = !!game.nearObject('workbench', 3), U = game.ui;
  g.fillStyle = UI.dim; g.font = `400 15px ${UI_FONT_BODY}`;
  g.fillText(bench ? '작업대 앞: 큰 물건도 만들 수 있다' : '재료를 고르면 그걸로 만들 수 있는 것만 보인다', x0 + 220, y0 + 34);
  // 왼쪽: 거르기 (전체 · 지금 가능 · 재료별)
  const fx = x0 + 24, fw = 230; let fy = y0 + 84;
  const chip = (label, key, icon, have) => {
    const on = (U.craftFilter || null) === key, hov = hovered(game, fx, fy, fw, 38);
    g.fillStyle = on ? 'rgba(216,181,106,0.22)' : hov ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.02)'; roundRect(g, fx, fy, fw, 38, 6); g.fill();
    if (on) { g.strokeStyle = UI.accent; g.lineWidth = 1.5; g.stroke(); }
    if (icon) drawItemIcon(g, icon, fx + 4, fy + 2, 34);
    g.fillStyle = have === 0 ? UI.dim : UI.text; g.font = `400 16px ${UI_FONT_BODY}`; g.fillText(label, fx + (icon ? 44 : 12), fy + 10);
    if (have != null) { g.fillStyle = have > 0 ? UI.accent : UI.dim; g.textAlign = 'right'; g.fillText(have > 0 ? `${have}개` : '없음', fx + fw - 10, fy + 10); g.textAlign = 'left'; }
    addRegion(game, fx, fy, fw, 38, () => { U.craftFilter = key; U.craftSel = null; });
    fy += 42;
  };
  chip('전체', null); chip('지금 만들 수 있는 것', '@can');
  g.fillStyle = UI.dim; g.font = `400 13px ${UI_FONT_BODY}`; g.fillText('재료별', fx + 4, fy + 4); fy += 24;
  const mats = craftMaterials().sort((a, b) => (game.bag.count(b) > 0) - (game.bag.count(a) > 0));
  for (const id of mats) chip(ITEMS[id].name, id, id, game.bag.count(id));
  // 가운데: 그림 카드
  const all = craftEntries(), f = U.craftFilter || null;
  const list = all.filter(e => f == null ? true : f === '@can' ? entryReady(game, e) : !!e.need[f]);
  const cw = 112, ch = 130, gap = 10, cols = 6, gx = fx + fw + 24, gy = y0 + 84;
  g.fillStyle = UI.dim; g.font = `400 15px ${UI_FONT_BODY}`;
  g.fillText(f == null ? `전부 ${list.length}가지` : f === '@can' ? `지금 만들 수 있는 것 ${list.length}가지` : `${ITEMS[f].name}(으)로 만드는 것 ${list.length}가지`, gx, y0 + 60);
  if (!list.length) { g.fillStyle = UI.dim; g.font = `400 18px ${UI_FONT_BODY}`; g.fillText(f === '@can' ? '재료가 모자라다. 더 뒤져 보자.' : '없다.', gx + 8, gy + 30); }
  if (!list.find(e => e.key === U.craftSel)) U.craftSel = list.length ? list[0].key : null;
  list.forEach((e, i) => {
    const x = gx + (i % cols) * (cw + gap), y = gy + Math.floor(i / cols) * (ch + gap);
    const ok = entryReady(game, e), mats = entryHasMats(game, e), sel = U.craftSel === e.key, hov = hovered(game, x, y, cw, ch);
    g.fillStyle = sel ? 'rgba(216,181,106,0.22)' : hov ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    roundRect(g, x, y, cw, ch, 8); g.fill(); g.strokeStyle = sel ? UI.accent : UI.line; g.lineWidth = sel ? 2 : 1; g.stroke();
    g.globalAlpha = mats ? 1 : 0.42;
    drawEntryIcon(g, game, e, x + (cw - 84) / 2, y + 4, 84);
    g.fillStyle = UI.text; g.font = `400 15px ${UI_FONT_BODY}`; g.textAlign = 'center'; g.fillText(e.name, x + cw / 2, y + 90); g.textAlign = 'left';
    g.globalAlpha = 1;
    const tag = e.B ? (e.bench ? '짓기·작업대' : '짓기') : e.bench ? '작업대' : '';
    if (tag) { g.fillStyle = UI.dim; g.font = `400 11px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText(tag, x + cw - 6, y + ch - 15); g.textAlign = 'left'; }
    if (ok) { g.fillStyle = UI.accent; g.beginPath(); g.arc(x + 10, y + 12, 4, 0, 6.283); g.fill(); }
    addRegion(game, x, y, cw, ch, () => { U.craftSel = e.key; });
  });
  // 오른쪽: 고른 것
  const e = list.find(q => q.key === U.craftSel), dx = gx + cols * (cw + gap) + 20, dw = x0 + W - 28 - dx;
  g.fillStyle = 'rgba(255,255,255,0.03)'; roundRect(g, dx - 12, gy, dw + 12, H - 150, 8); g.fill();
  if (e) {
    drawEntryIcon(g, game, e, dx, gy + 10, 120);
    g.fillStyle = UI.text; g.font = `400 26px ${UI_FONT_TITLE}`; g.fillText(e.name, dx + 132, gy + 24);
    g.fillStyle = UI.dim; g.font = `400 15px ${UI_FONT_BODY}`;
    g.fillText(e.B ? (INDOOR.has(e.B.id) ? '짓기(B) · 캠프 집 안' : '짓기(B) · 캠프 현관 앞') + (e.bench ? ' · 작업대 필요' : '') : e.bench ? '작업대 앞에서' : '가방에서 바로', dx + 132, gy + 66);
    g.fillStyle = UI.text; g.font = `400 16px ${UI_FONT_BODY}`; wrapText(g, e.desc || '', dx, gy + 148, dw - 10, 23);
    g.fillStyle = UI.dim; g.font = `400 14px ${UI_FONT_BODY}`; g.fillText('재료 (누르면 그 재료의 쓰임)', dx, gy + 214);
    Object.entries(e.need).forEach(([id, n], k) => {
      const sx = dx + k * 96, sy = gy + 240, have = game.bag.count(id), hov = hovered(game, sx, sy, 86, 86);
      g.fillStyle = hov ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.04)'; roundRect(g, sx, sy, 86, 86, 6); g.fill(); g.strokeStyle = have >= n ? UI.line : UI.danger; g.lineWidth = 1; g.stroke();
      drawItemIcon(g, id, sx + 3, sy, 80);
      g.fillStyle = have >= n ? UI.text : UI.danger; g.font = `600 15px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText(`${have}/${n}`, sx + 82, sy + 66); g.textAlign = 'left';
      g.fillStyle = UI.dim; g.font = `400 13px ${UI_FONT_BODY}`; g.textAlign = 'center'; g.fillText(ITEMS[id].name, sx + 43, sy + 92); g.textAlign = 'left';
      addRegion(game, sx, sy, 86, 86, () => { U.craftFilter = id; U.craftSel = null; });
    });
    const mats = entryHasMats(game, e), ok = entryReady(game, e);
    if (e.r) {
      const why = ok ? null : !mats ? '재료가 모자라다' : '작업대 앞으로 가야 한다';
      button(game, g, dx, gy + 350, 180, 46, game.crafting ? '만드는 중…' : '만들기', () => craft(game, e.r), ok && !game.crafting);
      if (why) { g.fillStyle = UI.danger; g.font = `400 15px ${UI_FONT_BODY}`; g.fillText(why, dx + 196, gy + 364); }
    } else {
      const indoor = INDOOR.has(e.B.id), place = !game.camp() ? '먼저 캠프를 정해야 한다' : game.inside && !indoor ? '밖(캠프 현관 앞)에 지어야 한다' : game.inside && !game.inCampHouse() ? '캠프 집에서만 지을 수 있다' : null;
      const why = place || (!mats ? '재료가 모자라다' : (e.bench && !campHasBench(game)) ? '캠프에 작업대가 먼저 있어야 한다' : null);
      button(game, g, dx, gy + 350, 200, 46, '짓기 모드로 (B)', () => { game.ui.open = null; buildToggle(game); if (game.build) game.build.sel = e.bi; }, !place);
      if (why) { g.fillStyle = UI.danger; g.font = `400 15px ${UI_FONT_BODY}`; g.fillText(why, dx + 214, gy + 364); }
    }
  }
  if (game.crafting) { const k = game.crafting.t / game.crafting.dur; g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x0 + 32, y0 + H - 30, W - 64, 6); g.fillStyle = UI.accent; g.fillRect(x0 + 32, y0 + H - 30, (W - 64) * k, 6); }
  g.fillStyle = UI.dim; g.font = `400 15px ${UI_FONT_BODY}`; g.fillText('● 지금 만들 수 있다 · 흐린 것은 재료가 모자란 것', gx, y0 + H - 54);
}

function drawContainerWindow(game, g) {
  const c = game.ui.container; if (!c) return;
  const W = 1100, H = 660, x0 = (1920 - W) / 2, y0 = (1080 - H) / 2 - 20;
  panel(g, x0, y0, W, H);
  g.fillStyle = UI.text; g.font = `400 28px ${UI_FONT_TITLE}`; g.fillText(c.title, x0 + 32, y0 + 24);
  if (c.sub) { g.fillStyle = UI.dim; g.font = `400 17px ${UI_FONT_BODY}`; g.fillText(c.sub, x0 + 32 + g.measureText(c.title).width * 1.6 + 30, y0 + 34); }
  // 왼쪽: 안의 물건
  const items = c.items, s = 78, gap = 8;
  g.fillStyle = UI.dim; g.font = `400 16px ${UI_FONT_BODY}`; g.fillText('안에 있는 것 (누르면 가방으로)', x0 + 32, y0 + 74);
  for (let i = 0; i < 20; i++) {
    const cx = x0 + 32 + (i % 5) * (s + gap), cy = y0 + 104 + Math.floor(i / 5) * (s + gap);
    const it = items[i];
    drawSlot(game, g, cx, cy, s, it || null, false, it ? () => game.takeFromContainer(i) : null);
  }
  if (!items.length) { g.fillStyle = UI.dim; g.font = `400 18px ${UI_FONT_BODY}`; g.fillText(c.emptyText || '쓸 만한 건 남아 있지 않다.', x0 + 40, y0 + 400); }
  button(game, g, x0 + 32, y0 + H - 70, 200, 44, '모두 가져가기', () => { for (let i = items.length - 1; i >= 0; i--) game.takeFromContainer(i); }, items.length > 0);
  const tb = c.target && c.target.type === 'bldg' ? c.target.o : null;
  if (tb && !tb.isBase && BASE_KINDS.includes(tb.kind) && !game.map.rooms) {
    if (c.confirmBase) { g.fillStyle = UI.dim; g.font = `400 15px ${UI_FONT_BODY}`; g.fillText('이전 캠프에 둔 물건과 설치물은 그 자리에 남는다', x0 + 250, y0 + H - 92); }
    button(game, g, x0 + 250, y0 + H - 70, 260, 44, c.confirmBase ? '정말 여기로 옮긴다' : '여기를 캠프로 삼는다', () => { if (c.confirmBase) game.moveBase(tb); else c.confirmBase = true; });
  }
  // 오른쪽: 내 가방 (누르면 여기에 두기)
  const rx = x0 + W / 2 + 40;
  g.fillStyle = UI.dim; g.fillText('내 가방 (누르면 여기에 두기)', rx, y0 + 74);
  game.bag.slots.forEach((item, i) => {
    const cx = rx + (i % 5) * (s + gap), cy = y0 + 104 + Math.floor(i / 5) * (s + gap);
    drawSlot(game, g, cx, cy, s, item, false, item ? () => game.putIntoContainer(i) : null);
  });
  g.fillStyle = UI.dim; g.font = `400 15px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText('E / Esc 닫기 · 시간이 흐르는 중', x0 + W - 32, y0 + H - 50); g.textAlign = 'left';
}

// 대상 위 안내 ("E 뒤지기")와 진행 막대
function drawWorldPrompts(game, g, view) {
  const k = 1920 / CONFIG.viewW, toUI = (wx, wy) => [(wx - view.left) * view.P * k, (wy - view.top) * view.P * k];
  const prog = game.search || game.using;
  if (prog) {
    const p = game.player, [x, y] = toUI(p.x, p.y + 1.1); // 발밑 아래 (말풍선과 겹치지 않게)
    const f = clamp(prog.t / prog.dur, 0, 1);
    g.font = `400 15px ${UI_FONT_BODY}`; const w = Math.max(160, g.measureText(prog.label).width + 40);
    panel(g, x - w / 2, y - 30, w, 40);
    g.fillStyle = UI.dim; g.textAlign = 'center'; g.fillText(prog.label, x, y - 24); g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x - 64, y - 2, 128, 6); g.fillStyle = game.using ? '#8fc98a' : UI.accent; g.fillRect(x - 64, y - 2, 128 * f, 6);
  } else if ((game.target || game.dogTarget) && !game.ui.open) {
    const dog = game.dogTarget, t = dog ? { x: dog.x, y: dog.y - 0.4 } : game.target, [x, y] = toUI(t.x, t.y - (!dog && game.target.type === 'bldg' ? 2.4 : 1.6));
    const held = game.bag.slots[game.quick[game.quickSel]], food = held && ITEMS[held.id].cat === 'food' && ITEMS[held.id].use;
    const label = dog ? (dog.kind === 'lone' && dog.fedDays && dog.fedDays.includes(game.day) ? `오늘은 먹였다 (${dog.fedDays.length}/${CONFIG.tameFeedDays}일)` : food ? (dog.kind === 'lone' ? `먹이 주기 (${(dog.fedDays || []).length}/${CONFIG.tameFeedDays}일)` : '먹이 주기') : dog.kind === 'friend' ? '쓰다듬기' : '먹을 것을 손에 들어야 한다 (하루 한 번씩 사흘)') : interactLabel(game, t);
    const canAct = !label.startsWith('셔터가') && !label.startsWith('먹을 것을') && !label.startsWith('고양이 (');
    g.font = `400 17px ${UI_FONT_BODY}`; const w = g.measureText(label).width + (canAct ? 52 : 24);
    panel(g, x - w / 2, y - 18, w, 34);
    g.textBaseline = 'middle';
    if (canAct) { g.fillStyle = UI.accent; g.fillRect(x - w / 2 + 10, y - 10, 22, 20); g.fillStyle = '#1e1d1a'; g.font = `600 15px ${UI_FONT_BODY}`; g.textAlign = 'center'; g.fillText('E', x - w / 2 + 21, y); g.textAlign = 'left'; }
    g.fillStyle = canAct ? UI.text : UI.dim; g.font = `400 17px ${UI_FONT_BODY}`; g.fillText(label, x - w / 2 + (canAct ? 40 : 12), y);
    g.textBaseline = 'top';
  }
}

function drawToasts(game, g) {
  const now = game.realTime;
  if (game.hitFlash > 0) { g.fillStyle = `rgba(255,255,255,${game.hitFlash * 0.35})`; g.fillRect(0, 0, 1920, 1080); } // 다쳤을 때: 붉은색 대신 하얗게
}

// 하늘 보기 (14장): 화면이 위로 올라가며 밤하늘. 밤마다 다르다 — 달의 모양(하루에 한 칸씩, 8단계로 압축한 한 달),
// 그리고 그날 밤의 일(유성우 · 인공위성 · 밝은 행성 · 엷은 구름). 달이 밝을수록 흐린 별과 은하수가 묻힌다(실제처럼)
const SKY_STARS = Array.from({ length: 520 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() < 0.1 ? 2 : 1, b: 0.25 + Math.random() * 0.75, tw: Math.random() * 6.28 }));
const MOON_PHASES = [
  { name: '그믐', f: 0 }, { name: '초승달', f: 0.125 }, { name: '상현달', f: 0.25 }, { name: '차오르는 달', f: 0.375 },
  { name: '보름달', f: 0.5 }, { name: '기우는 달', f: 0.625 }, { name: '하현달', f: 0.75 }, { name: '그믐달', f: 0.875 }];
const SKY_EVENTS = {
  clear:     { name: null, mind: 1, lines: ['조용하다. 별이 많다.', '목이 아플 때까지 올려다봤다.'] },
  meteors:   { name: '유성우', mind: 1.6, lines: ['또 떨어진다. 세다가 잊어버렸다.', '별똥별이 이렇게 흔한 거였나.'] },
  satellite: { name: '인공위성', mind: 1.1, lines: ['저 점은 움직인다. 인공위성이다. 저건 아직 돌고 있다.', '누가 띄운 건지도 모르는 게 머리 위를 지나간다.'] },
  planet:    { name: '밝은 행성', mind: 1.1, lines: ['저 밝은 건 깜빡이지 않는다. 별이 아니라 행성이다.', '서쪽에 유난히 밝은 게 하나 떠 있다.'] },
  clouds:    { name: '엷은 구름', mind: 0.7, lines: ['구름이 자꾸 가린다. 그래도 사이사이로 보인다.', '오늘은 하늘이 반쯤만 열렸다.'] },
};
// 그날 밤의 하늘: 판 seed와 날짜로 정해진다 (같은 날 다시 봐도 같다)
function nightSky(game) {
  const seed = (game.map && game.map.seed) || 0, day = game.day || 1;
  const phaseI = ((seed % 8) + day + 3) % 8, ph = MOON_PHASES[phaseI];
  const r = hash2(day, seed % 997, 515);
  const event = r < 0.22 ? 'meteors' : r < 0.40 ? 'satellite' : r < 0.56 ? 'planet' : r < 0.70 ? 'clouds' : 'clear';
  const illum = (1 - Math.cos(ph.f * Math.PI * 2)) / 2; // 0 그믐 ~ 1 보름
  const mind = SKY_EVENTS[event].mind * (illum < 0.2 ? 1.2 : 1); // 달 없는 밤은 은하수가 선명하다
  return { phaseI, phase: ph.name, f: ph.f, illum, event, ev: SKY_EVENTS[event], mind, label: [ph.name, SKY_EVENTS[event].name].filter(Boolean).join(' · ') };
}
function skyLine(game) {
  const s = nightSky(game), L = s.event !== 'clear' ? s.ev.lines : s.illum > 0.85 ? ['보름달이 밝아서 그림자가 진다. 별은 좀 묻혔다.', '달빛만으로도 동네가 다 보인다.'] : s.illum < 0.15 ? ['달이 없다. 은하수가 강처럼 흐른다.', '이렇게 깜깜한 서울 하늘은 처음이다.'] : s.ev.lines;
  return L[(game.day + ((game.map && game.map.seed) || 0)) % L.length];
}
// 달 그리기: 밝은 반원 + 명암 경계(타원). 차오를 때는 오른쪽, 기울 때는 왼쪽이 밝다
function drawMoon(g, cx, cy, R, f) {
  const k = Math.cos(f * Math.PI * 2), waxing = f <= 0.5;
  g.save(); g.translate(cx, cy); if (!waxing) g.scale(-1, 1);
  const glow = g.createRadialGradient(0, 0, R * 0.8, 0, 0, R * (2.4 + 2 * (1 - k) / 2)); glow.addColorStop(0, `rgba(230,228,210,${0.10 + 0.18 * (1 - k) / 2})`); glow.addColorStop(1, 'rgba(230,228,210,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(0, 0, R * 4.5, 0, 6.283); g.fill();
  g.fillStyle = 'rgba(40,44,56,0.55)'; g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.fill(); // 지구빛에 희미한 나머지
  if (f > 0.02 && f < 0.98) {
    g.fillStyle = '#ece8d4'; g.beginPath(); g.moveTo(0, -R); g.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false);
    g.ellipse(0, 0, Math.max(0.01, Math.abs(k) * R), R, 0, Math.PI / 2, -Math.PI / 2, k > 0); g.closePath(); g.fill();
    g.clip(); // 바다 무늬는 밝은 쪽에만
    g.fillStyle = 'rgba(160,156,140,0.35)'; for (const [x, y, r] of [[0.3, -0.2, 0.16], [0.45, 0.25, 0.11], [0.1, 0.4, 0.09], [-0.25, -0.1, 0.14], [-0.4, 0.3, 0.1]]) { g.beginPath(); g.arc(x * R, y * R, r * R, 0, 6.283); g.fill(); }
  }
  g.restore();
}
function drawStargaze(game, g) {
  const sg = game.stargazing; if (!sg) return;
  const sky = nightSky(game), dimF = 1 - sky.illum * 0.55, cloudy = sky.event === 'clouds';
  const t = sg.t, a = clamp(t / 1.6, 0, 1), rise = (1 - a) * 500, rt = game.realTime;
  g.save(); g.globalAlpha = a;
  const grd = g.createLinearGradient(0, 0, 0, 1080); const lift = Math.round(sky.illum * 14);
  grd.addColorStop(0, `rgb(${3 + lift},${5 + lift},${11 + lift * 1.5})`); grd.addColorStop(0.75, `rgb(${11 + lift},${16 + lift},${32 + lift})`); grd.addColorStop(1, '#131a28');
  g.fillStyle = grd; g.fillRect(0, 0, 1920, 1080);
  g.translate(0, rise);
  // 은하수: 달이 밝으면 묻힌다
  g.save(); g.translate(960, 420); g.rotate(-0.42);
  for (let k = 0; k < 3; k++) { const mw = g.createLinearGradient(0, -140 + k * 30, 0, 140 - k * 30); mw.addColorStop(0, 'rgba(190,200,230,0)'); mw.addColorStop(0.5, `rgba(190,200,230,${(0.05 + k * 0.02) * (1 - sky.illum * 0.85) * (cloudy ? 0.5 : 1)})`); mw.addColorStop(1, 'rgba(190,200,230,0)'); g.fillStyle = mw; g.fillRect(-1300, -140 + k * 30, 2600, 280 - k * 60); }
  g.restore();
  // 별: 흐린 별부터 달빛에 묻힌다
  for (const s of SKY_STARS) { const vis = s.b - (1 - dimF) * 0.75; if (vis <= 0.05) continue; g.fillStyle = `rgba(228,230,242,${vis * (0.6 + 0.4 * Math.sin(rt * 1.1 + s.tw))})`; g.fillRect(s.x * 1920, s.y * 900, s.s, s.s); }
  // 달: 모양에 따라 떠 있는 자리도 다르다 (초저녁 서쪽 초승달 ~ 동쪽 하현달)
  if (sky.f > 0.02 && sky.f < 0.98) drawMoon(g, 260 + sky.f * 1400, 170 + Math.abs(sky.f - 0.5) * 260, 34, sky.f);
  // 그날 밤의 일
  if (sky.event === 'planet') { g.fillStyle = 'rgba(255,248,220,0.95)'; g.fillRect(330, 610, 4, 4); g.fillStyle = 'rgba(255,248,220,0.18)'; g.beginPath(); g.arc(332, 612, 10, 0, 6.283); g.fill(); }
  if (sky.event === 'satellite') { const p = ((rt % 26) / 26), sx = 200 + p * 1500, sy = 640 - p * 420; if (p < 0.9) { g.fillStyle = `rgba(235,238,245,${0.85 * Math.min(1, (0.9 - p) * 6)})`; g.fillRect(sx, sy, 2, 2); } }
  const meteors = sky.event === 'meteors' ? [[2.3, 0], [3.1, 0.4], [4.2, 0.7], [5.6, 0.2]] : [[7, 0]];
  for (const [per, off] of meteors) {
    const ph = ((rt + off * per) % per) / per; if (ph >= 0.08 * (7 / per)) continue;
    const p = ph / (0.08 * (7 / per)), x0 = 1500 - off * 900, y0 = 120 + off * 200, sx = x0 - p * 600, sy = y0 + p * 260;
    const tr = g.createLinearGradient(sx, sy, sx + 120, sy - 52); tr.addColorStop(0, 'rgba(240,240,255,0.9)'); tr.addColorStop(1, 'rgba(240,240,255,0)'); g.strokeStyle = tr; g.lineWidth = 2; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + 120, sy - 52); g.stroke();
  }
  if (cloudy) for (let i = 0; i < 5; i++) { const cx = ((rt * (8 + i * 3) + i * 520) % 2600) - 340, cy = 140 + i * 150; g.save(); g.translate(cx, cy); g.scale(1, 0.28); const cg = g.createRadialGradient(0, 0, 10, 0, 0, 360); cg.addColorStop(0, 'rgba(46,52,66,0.8)'); cg.addColorStop(0.6, 'rgba(46,52,66,0.45)'); cg.addColorStop(1, 'rgba(46,52,66,0)'); g.fillStyle = cg; g.beginPath(); g.arc(0, 0, 360, 0, 6.283); g.fill(); g.restore(); } // 가장자리가 흐린 구름
  g.restore();
  // 아래쪽: 불 꺼진 건물 실루엣 (보름이면 달빛에 윤곽이 보인다)
  g.globalAlpha = a; g.fillStyle = sky.illum > 0.6 ? '#0c1018' : '#06080e';
  for (let i = 0, x = 0; x < 1920; i++) { const w = 60 + (i * 37) % 110, h = 80 + (i * 53) % 170; g.fillRect(x, 1080 - h, w, h); x += w + 6; }
  g.fillStyle = 'rgba(230,223,204,0.8)'; g.font = `400 26px ${UI_FONT_TITLE}`; g.textAlign = 'center'; g.fillText(`${game.day}일째 밤 · ${sky.label}`, 960, 70);
  g.fillStyle = UI.dim; g.font = `400 17px ${UI_FONT_BODY}`; g.fillText('아무 키나 누르면 돌아온다 · 시간이 빨리 흐른다', 960, 1030); g.textAlign = 'left';
  g.globalAlpha = 1;
}

// 지도 (M): 들러본 곳만 밝게, 동 이름, 캠프, 현재 위치 (16장). 보는 동안에도 시간은 흐른다
function drawBigMap(game, g) {
  const mm = game.minimap, m = game.map, T = m.town || { x0: 0, y0: 0, x1: m.W, y1: m.H }, TWm = T.x1 - T.x0, THm = T.y1 - T.y0;
  const k0 = Math.min(1240 / TWm, 880 / THm), W = Math.round(TWm * k0), H = Math.round(THm * k0), x0 = (1920 - W) / 2, y0 = (1080 - H) / 2;
  g.fillStyle = 'rgba(8,8,8,0.75)'; g.fillRect(0, 0, 1920, 1080);
  panel(g, x0 - 12, y0 - 12, W + 24, H + 24);
  g.imageSmoothingEnabled = false;
  const sc = mm.scale; g.drawImage(mm.base, T.x0 / sc, T.y0 / sc, TWm / sc, THm / sc, x0, y0, W, H); g.drawImage(mm.fog, T.x0 / sc, T.y0 / sc, TWm / sc, THm / sc, x0, y0, W, H);
  const k = W / TWm, tx = wx => x0 + (wx - T.x0) * k, ty = wy => y0 + (wy - T.y0) * k;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const r of m.regions) if (game.visitedDongs.has(r.dong)) { g.fillStyle = 'rgba(230,223,204,0.85)'; g.font = `400 26px ${UI_FONT_TITLE}`; g.fillText(r.name, tx((r.x0 + r.x1) / 2), ty((r.y0 + r.y1) / 2)); }
  const b = m.base; if (b) { g.fillStyle = UI.accent; g.beginPath(); g.moveTo(tx(b.x + b.w / 2), ty(b.y) - 10); g.lineTo(tx(b.x + b.w / 2) + 9, ty(b.y)); g.lineTo(tx(b.x + b.w / 2) - 9, ty(b.y)); g.fill(); g.fillRect(tx(b.x + b.w / 2) - 6, ty(b.y), 12, 9);
  g.font = `400 15px ${UI_FONT_BODY}`; g.fillText('캠프', tx(b.x + b.w / 2), ty(b.y) + 22); }
  for (const bd of m.buildings) if (bd.searched) { g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(tx(bd.x), ty(bd.y), Math.max(2, bd.w * k), Math.max(2, bd.d * k)); }
  const pl = game.player; g.fillStyle = '#e05a4a'; g.beginPath(); g.arc(tx(pl.x), ty(pl.y), 7, 0, 6.283); g.fill();
  g.fillStyle = UI.dim; g.font = `400 16px ${UI_FONT_BODY}`; g.fillText('M 닫기 · 시간이 흐르는 중 · 어둡게 칠한 건물 = 이미 뒤진 곳', 960, y0 + H + 34);
  g.textAlign = 'left'; g.textBaseline = 'top';
}
