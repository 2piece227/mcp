// 창: 가방·제작(Tab), 뒤지기 창, 상호작용 안내, 진행 막대, 일시정지, 게임 오버 (기획서 16장)
// 모든 좌표는 1920×1080 UI 기준. 클릭 영역은 game.ui.regions에 쌓고 다음 프레임에 처리한다.

const ITEM_COLOR = { food: '#b08a5a', water: '#6a8fa0', med: '#9a6a6a', light: '#c9b06a', fire: '#c98a4a', tool: '#8a8a80', mat: '#7a7464', seed: '#7a9a5a', misc: '#8a8a8a' };

function addRegion(game, x, y, w, h, fn, hover) { game.ui.regions.push({ x, y, w, h, fn, hover }); }
function hovered(game, x, y, w, h) { const m = game.input.mouse; return m.ui && m.x >= x && m.x < x + w && m.y >= y && m.y < y + h; }

function drawItemIcon(g, id, x, y, s) { // 에셋 전까지 임시 아이콘: 분류 색 + 첫 글자
  const it = ITEMS[id];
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

function button(game, g, x, y, w, h, text, fn, enabled = true) {
  const hov = enabled && hovered(game, x, y, w, h);
  g.fillStyle = !enabled ? 'rgba(255,255,255,0.03)' : hov ? 'rgba(216,181,106,0.3)' : 'rgba(216,181,106,0.14)';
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
  const W = 980, H = 560, x0 = (1920 - W) / 2, y0 = (1080 - H) / 2 - 20;
  panel(g, x0, y0, W, H);
  g.fillStyle = UI.text; g.font = `400 28px ${UI_FONT_TITLE}`; g.fillText('가방', x0 + 32, y0 + 24);
  g.fillStyle = UI.dim; g.font = `400 15px ${UI_FONT_BODY}`; g.fillText('제작은 4단계에서 열립니다 · 칸 위에서 1~5를 누르면 퀵슬롯에 등록', x0 + 120, y0 + 34);
  g.textAlign = 'right'; g.fillText('시간이 흐르는 중', x0 + W - 32, y0 + 34); g.textAlign = 'left';
  const s = 92, gap = 10, gx = x0 + 32, gy = y0 + 84;
  const sel = game.ui.bagSel;
  game.bag.slots.forEach((item, i) => {
    const cx = gx + (i % 4) * (s + gap), cy = gy + Math.floor(i / 4) * (s + gap);
    const qs = game.quick.indexOf(i);
    if (drawSlot(game, g, cx, cy, s, item, sel === i, () => { game.ui.bagSel = i; }, qs >= 0 ? String(qs + 1) : null)) game.ui.bagHover = i;
  });
  const item = sel != null ? game.bag.slots[sel] : null;
  itemDetail(game, g, x0 + 32 + 4 * (s + gap) + 30, y0 + 90, 380, item, item ? [
    ['쓰기', () => useItem(game, sel), !!ITEMS[item.id].use],
    ['버리기', () => { const k = game.bag.take(sel, item.n); game.dropItem(item.id, k); }],
  ] : []);
}

function drawContainerWindow(game, g) {
  const c = game.ui.container; if (!c) return;
  const W = 1100, H = 560, x0 = (1920 - W) / 2, y0 = (1080 - H) / 2 - 20;
  panel(g, x0, y0, W, H);
  g.fillStyle = UI.text; g.font = `400 28px ${UI_FONT_TITLE}`; g.fillText(c.title, x0 + 32, y0 + 24);
  if (c.sub) { g.fillStyle = UI.dim; g.font = `400 17px ${UI_FONT_BODY}`; g.fillText(c.sub, x0 + 32 + g.measureText(c.title).width * 1.6 + 30, y0 + 34); }
  // 왼쪽: 안의 물건
  const items = c.items, s = 84, gap = 10;
  g.fillStyle = UI.dim; g.font = `400 16px ${UI_FONT_BODY}`; g.fillText('안에 있는 것 (누르면 가방으로)', x0 + 32, y0 + 74);
  for (let i = 0; i < 12; i++) {
    const cx = x0 + 32 + (i % 4) * (s + gap), cy = y0 + 104 + Math.floor(i / 4) * (s + gap);
    const it = items[i];
    drawSlot(game, g, cx, cy, s, it || null, false, it ? () => game.takeFromContainer(i) : null);
  }
  if (!items.length) { g.fillStyle = UI.dim; g.font = `400 18px ${UI_FONT_BODY}`; g.fillText(c.emptyText || '쓸 만한 건 남아 있지 않다.', x0 + 40, y0 + 400); }
  button(game, g, x0 + 32, y0 + H - 70, 200, 44, '모두 가져가기', () => { for (let i = items.length - 1; i >= 0; i--) game.takeFromContainer(i); }, items.length > 0);
  // 오른쪽: 내 가방 (누르면 여기에 두기)
  const rx = x0 + W / 2 + 40;
  g.fillStyle = UI.dim; g.fillText('내 가방 (누르면 여기에 두기)', rx, y0 + 74);
  game.bag.slots.forEach((item, i) => {
    const cx = rx + (i % 4) * (s + gap), cy = y0 + 104 + Math.floor(i / 4) * (s + gap);
    drawSlot(game, g, cx, cy, s, item, false, item ? () => game.putIntoContainer(i) : null);
  });
  g.fillStyle = UI.dim; g.font = `400 15px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText('E / Esc 닫기 · 시간이 흐르는 중', x0 + W - 32, y0 + H - 50); g.textAlign = 'left';
}

// 대상 위 안내 ("E 뒤지기")와 진행 막대
function drawWorldPrompts(game, g, view) {
  const k = 1920 / CONFIG.viewW, toUI = (wx, wy) => [(wx - view.left) * view.P * k, (wy - view.top) * view.P * k];
  if (game.search) {
    const p = game.player, [x, y] = toUI(p.x, p.y + 1.1); // 발밑 아래 (말풍선과 겹치지 않게)
    const f = clamp(game.search.t / game.search.dur, 0, 1);
    panel(g, x - 80, y - 30, 160, 40);
    g.fillStyle = UI.dim; g.font = `400 15px ${UI_FONT_BODY}`; g.textAlign = 'center'; g.fillText(game.search.label, x, y - 24); g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x - 64, y - 2, 128, 6); g.fillStyle = UI.accent; g.fillRect(x - 64, y - 2, 128 * f, 6);
  } else if (game.target && !game.ui.open) {
    const t = game.target, [x, y] = toUI(t.x, t.y - (t.type === 'bldg' ? 2.4 : 1.6));
    const label = interactLabel(game, t), canAct = !label.startsWith('셔터가');
    g.font = `400 17px ${UI_FONT_BODY}`; const w = g.measureText(label).width + (canAct ? 52 : 24);
    panel(g, x - w / 2, y - 18, w, 34);
    g.textBaseline = 'middle';
    if (canAct) { g.fillStyle = UI.accent; g.fillRect(x - w / 2 + 10, y - 10, 22, 20); g.fillStyle = '#1e1d1a'; g.font = `600 15px ${UI_FONT_BODY}`; g.textAlign = 'center'; g.fillText('E', x - w / 2 + 21, y); g.textAlign = 'left'; }
    g.fillStyle = canAct ? UI.text : UI.dim; g.font = `400 17px ${UI_FONT_BODY}`; g.fillText(label, x - w / 2 + (canAct ? 40 : 12), y);
    g.textBaseline = 'top';
  }
  // 혼잣말 말풍선 (머리 위, 약 3초)
  if (game.speech && game.realTime - game.speech.t0 < 3.2) {
    const p = game.player, [x, y] = toUI(p.x, p.y - 2.5);
    const a = Math.min(1, (3.2 - (game.realTime - game.speech.t0)) / 0.4);
    g.globalAlpha = a; g.font = `400 19px ${UI_FONT_BODY}`;
    const w = Math.min(560, g.measureText(game.speech.text).width + 32);
    g.fillStyle = 'rgba(235,228,210,0.92)'; roundRect(g, x - w / 2, y - 44, w, 38, 10); g.fill();
    g.beginPath(); g.moveTo(x - 6, y - 7); g.lineTo(x + 6, y - 7); g.lineTo(x, y + 2); g.fill();
    g.fillStyle = '#2a2824'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(game.speech.text, x, y - 25); g.textAlign = 'left'; g.textBaseline = 'top';
    g.globalAlpha = 1;
  }
}

function drawOverlayScreens(game, g) {
  if (game.fade > 0) { g.fillStyle = `rgba(0,0,0,${clamp(game.fade, 0, 1)})`; g.fillRect(0, 0, 1920, 1080); }
  if (game.paused) {
    g.fillStyle = 'rgba(10,10,10,0.6)'; g.fillRect(0, 0, 1920, 1080);
    g.fillStyle = UI.text; g.textAlign = 'center'; g.font = `400 46px ${UI_FONT_TITLE}`;
    g.fillText(`하나시 ${game.placeName() || ''} · ${game.day}일차`, 960, 400);
    g.font = `400 22px ${UI_FONT_BODY}`; g.fillStyle = UI.dim; g.fillText('Esc 계속하기', 960, 480);
    g.textAlign = 'left';
  }
  if (game.over) {
    const t = game.realTime - game.over.t0, a = clamp(t / 2.5, 0, 1);
    g.fillStyle = `rgba(12,12,12,${0.85 * a})`; g.fillRect(0, 0, 1920, 1080);
    if (t > 1.5) {
      g.globalAlpha = clamp((t - 1.5) / 1.5, 0, 1); g.textAlign = 'center';
      g.fillStyle = UI.text; g.font = `400 54px ${UI_FONT_TITLE}`; g.fillText(`하나시 ${game.over.place}에서 ${game.over.days}일을 버텼다`, 960, 380);
      g.fillStyle = UI.dim; g.font = `400 26px ${UI_FONT_BODY}`; g.fillText(game.over.text, 960, 470);
      g.font = `400 20px ${UI_FONT_BODY}`; g.fillText(`걸은 거리 ${Math.round(game.player.distance)}m · 들어가 본 동 ${game.visitedDongs.size}개`, 960, 540);
      g.fillText('Enter  다시 시작 (새 맵)', 960, 640);
      g.textAlign = 'left'; g.globalAlpha = 1;
    }
  }
}
