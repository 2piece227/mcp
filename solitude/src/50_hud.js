// HUD: UI 캔버스(고해상도)에 그린다. 게임 화면을 최대한 가리지 않는 작고 차분한 패널 (기획서 16장)
const UI_FONT_TITLE = '"Gowun Batang", "Nanum Myeongjo", serif';
const UI_FONT_BODY = '"IBM Plex Sans KR", "Noto Sans KR", "Malgun Gothic", sans-serif';
const UI = { panel: 'rgba(20,20,18,0.62)', line: 'rgba(216,200,160,0.28)', text: '#e6dfcc', dim: '#a8a08c', accent: '#d8b56a', danger: '#b06a5a', water: '#6a8fa0' };

function loadFonts() {
  try {
    if (document.getElementById('sol-fonts')) return;
    const l = document.createElement('link'); l.id = 'sol-fonts'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;600&display=swap';
    document.head.appendChild(l);
  } catch (e) { /* 글꼴이 없어도 기본 글꼴로 동작 */ }
}

function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function panel(g, x, y, w, h) { g.fillStyle = UI.panel; roundRect(g, x, y, w, h, 6); g.fill(); g.strokeStyle = UI.line; g.lineWidth = 1; g.stroke(); }

class Minimap {
  constructor(map) {
    this.map = map; this.scale = 4; // 1px = 4m
    const W = Math.ceil(map.W / this.scale), H = Math.ceil(map.H / this.scale);
    this.base = document.createElement('canvas'); this.base.width = W; this.base.height = H;
    const g = this.base.getContext('2d'); const img = g.createImageData(W, H);
    const col = { 0: [92, 87, 70], 1: [64, 64, 62], 2: [110, 106, 98], 3: [100, 96, 88], 4: [38, 50, 35], 5: [58, 82, 94], 6: [100, 94, 76], 7: [80, 92, 60], 8: [100, 86, 64], 9: [104, 100, 92], 10: [90, 86, 80], 11: [80, 72, 64], 12: [84, 94, 60], 13: [92, 90, 85] };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const gt = map.ground[Math.min(map.H - 1, y * this.scale + 2) * map.W + Math.min(map.W - 1, x * this.scale + 2)];
      const c = col[gt] || [90, 90, 90]; const i = (y * W + x) * 4; img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = 'rgb(140,128,110)';
    for (const b of map.buildings) g.fillRect(b.x / this.scale, b.y / this.scale, Math.max(1, b.w / this.scale), Math.max(1, b.d / this.scale));
    this.fog = document.createElement('canvas'); this.fog.width = W; this.fog.height = H;
    const f = this.fog.getContext('2d'); f.fillStyle = '#0d0e0c'; f.fillRect(0, 0, W, H);
    this.lastReveal = { x: -999, y: -999 };
  }
  reveal(x, y, r = 40) {
    if (Math.hypot(x - this.lastReveal.x, y - this.lastReveal.y) < 2) return;
    this.lastReveal = { x, y };
    const f = this.fog.getContext('2d'); f.globalCompositeOperation = 'destination-out';
    f.beginPath(); f.arc(x / this.scale, y / this.scale, r / this.scale, 0, 6.283); f.fill(); f.globalCompositeOperation = 'source-over';
  }
  // (cx,cy) 중심의 view 크기 영역을 g에 그린다
  draw(g, dx, dy, dw, dh, px, py, base, zoom = 1) {
    const s = this.scale, vw = dw / zoom, vh = dh / zoom;
    let sx0 = px / s - vw / 2, sy0 = py / s - vh / 2;
    sx0 = clamp(sx0, 0, Math.max(0, this.base.width - vw)); sy0 = clamp(sy0, 0, Math.max(0, this.base.height - vh));
    g.imageSmoothingEnabled = false;
    g.drawImage(this.base, sx0, sy0, vw, vh, dx, dy, dw, dh);
    g.drawImage(this.fog, sx0, sy0, vw, vh, dx, dy, dw, dh);
    const tx = (wx) => dx + (wx / s - sx0) * zoom, ty = (wy) => dy + (wy / s - sy0) * zoom;
    for (const c of this.map.campSpots || []) { // 텐트 자리: 작은 세모 (안개 밖도 표시 — 처음부터 아는 곳)
      const cx = tx(c.x), cy = ty(c.y - 1.5); if (cx < dx || cy < dy || cx > dx + dw || cy > dy + dh) continue;
      g.strokeStyle = 'rgba(216,181,106,0.85)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy - 4); g.lineTo(cx + 4, cy + 3); g.lineTo(cx - 4, cy + 3); g.closePath(); g.stroke();
    }
    if (base) { // 캠프: 집 모양
      const hx = tx(base.x + base.w / 2), hy = ty(base.y + base.d / 2);
      g.fillStyle = UI.accent; g.beginPath(); g.moveTo(hx, hy - 8); g.lineTo(hx + 7, hy - 1); g.lineTo(hx - 7, hy - 1); g.fill(); g.fillRect(hx - 5, hy - 1, 10, 7);
    }
    g.fillStyle = '#e05a4a'; g.beginPath(); g.arc(tx(px), ty(py), 3.5, 0, 6.283); g.fill();
  }
}

class Hud {
  constructor(game) {
    this.game = game; this.banner = null; this.lastBannerAt = -999; this.lastRegionKey = null;
  }
  showBanner(title, sub, now) {
    this.banner = { title, sub, t0: now }; SND.play('chime');
    this.lastBannerAt = now;
  }
  draw(g) {
    const game = this.game, W = g.canvas.width, H = g.canvas.height, k = W / 1920; // 1920 기준 크기
    g.clearRect(0, 0, W, H);
    g.save(); g.scale(k, k);
    game.ui.regions = [];
    if (game.view) drawWorldPrompts(game, g, game.view);
    // 왼쪽 아래: 날짜·시각·날씨·수치 (51_dialog.js). 'bar' 모양이면 먼저 맨 아래 띠
    if (uiStyle(game) === 'bar') drawBottomBar(game, g);
    drawStatusCard(game, g);
    // 상태 이상 아이콘
    const sts = [];
    if (game.status.sick > 0) sts.push(['배탈', '#9a7a5a']);
    if (game.status.wound > 0) sts.push(['상처', UI.danger]);
    if (game.status.flu > 0) sts.push(['감기', '#6a8aa0']);
    if (game.status.infect === true) sts.push(['감염', '#a0503a']); else if (game.status.infect === 'treated') sts.push(['감염(치료)', '#8a7a5a']);
    if (game.status.tired) sts.push(['피로', '#7a7a9a']);
    if (game.status.painkill > 0) sts.push(['진통제', '#9a8aa0']);
    if (game.status.vitamin > 0) sts.push(['비타민', '#a0a050']);
    if (game.status.warm > 0) sts.push(['따뜻함', '#c98a4a']);
    sts.forEach(([t, c], i) => { const w = t.length > 3 ? 104 : 70, x = 24 + sts.slice(0, i).reduce((a, [tt]) => a + (tt.length > 3 ? 110 : 76), 0), y = uiStyle(game) === 'bar' ? 1080 - BOTTOM_BAR_H - 38 : 1080 - 24 - 150 - 36; panel(g, x, y, w, 28); g.fillStyle = c; g.fillRect(x + 8, y + 9, 10, 10); g.fillStyle = UI.text; g.font = `400 14px ${UI_FONT_BODY}`; g.fillText(t, x + 24, y + 6); });
    // 오른쪽 위: 미니맵과 현재 동
    const mmW = 260, mmH = 190, mx = 1920 - 24 - mmW, my = 24;
    panel(g, mx - 6, my - 6, mmW + 12, mmH + 52);
    game.minimap.draw(g, mx, my, mmW, mmH, game.player.x, game.player.y, game.map.base, 3);
    if (game.today === 'fog') { g.fillStyle = 'rgba(160,162,158,0.75)'; g.fillRect(mx, my, mmW, mmH); }
    g.fillStyle = UI.text; g.font = `400 22px ${UI_FONT_TITLE}`; g.textAlign = 'center';
    g.fillText(game.placeName(), mx + mmW / 2, my + mmH + 12);
    g.textAlign = 'left';
    drawKeyCard(game, g, mx - 6, my + mmH + 58, mmW + 12);
    // 아래 가운데: 퀵슬롯 5칸
    const qs = 64, bar = uiStyle(game) === 'bar', qx = bar ? 1330 : 1920 / 2 - (qs * 5 + 8 * 4) / 2, qy = bar ? 1080 - BOTTOM_BAR_H / 2 - qs / 2 : 1080 - 24 - qs;
    for (let i = 0; i < 5; i++) {
      const x = qx + i * (qs + 8), slot = game.quick[i], item = slot != null ? game.bag.slots[slot] : null;
      g.fillStyle = UI.panel; roundRect(g, x, qy, qs, qs, 6); g.fill();
      g.strokeStyle = i === game.quickSel ? UI.accent : UI.line; g.lineWidth = i === game.quickSel ? 2 : 1; g.stroke();
      if (item) { drawItemIcon(g, item.id, x, qy, qs); if (item.n > 1) { g.fillStyle = UI.text; g.font = `600 14px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText(String(item.n), x + qs - 5, qy + qs - 19); g.textAlign = 'left'; } }
      g.fillStyle = UI.dim; g.font = `400 14px ${UI_FONT_BODY}`; g.fillText(String(i + 1), x + 6, qy + 5);
    }
    // 아래 오른쪽: 랜턴과 건전지 잔량
    {
      const lx = 1920 - 24 - 150, ly = uiStyle(game) === 'bar' ? 1080 - BOTTOM_BAR_H / 2 - 32 : 1080 - 24 - 64, L = game.lantern;
      if (L.have) {
      panel(g, lx, ly, 150, 64);
      g.fillStyle = L.on ? UI.accent : UI.dim; g.fillRect(lx + 18, ly + 18, 18, 26); g.fillStyle = '#2a2a26'; g.fillRect(lx + 22, ly + 12, 10, 6);
      if (L.on) { g.fillStyle = 'rgba(216,181,106,0.25)'; g.beginPath(); g.arc(lx + 27, ly + 31, 20, 0, 6.283); g.fill(); }
      const frac = L.charge / CONFIG.lanternHours;
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(lx + 50, ly + 22, 84, 8);
      g.fillStyle = frac < 0.1 ? UI.danger : UI.accent; g.fillRect(lx + 50, ly + 22, 84 * clamp(frac, 0, 1), 8);
      g.fillStyle = UI.dim; g.font = `400 14px ${UI_FONT_BODY}`; g.fillText(`F  여분 ${L.spare}`, lx + 50, ly + 36);
      }
    }
    // 위 가운데: 동 진입 배너
    if (this.banner) {
      const t = game.realTime - this.banner.t0, dur = CONFIG.bannerSec;
      const a = t < 0.6 ? t / 0.6 : t < dur ? 1 : Math.max(0, 1 - (t - dur) / 1.2);
      if (a <= 0) this.banner = null;
      else {
        g.globalAlpha = a; g.textAlign = 'center'; g.fillStyle = UI.text;
        g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 8;
        g.font = `400 20px ${UI_FONT_TITLE}`; g.fillText('하나시', 960, 70);
        g.font = `700 54px ${UI_FONT_TITLE}`; g.fillText(this.banner.title, 960, 98);
        if (this.banner.sub) { g.font = `400 20px ${UI_FONT_BODY}`; g.fillStyle = UI.dim; g.fillText(this.banner.sub, 960, 164); }
        g.shadowBlur = 0; g.globalAlpha = 1; g.textAlign = 'left';
      }
    }
    // 저녁 이후, 캠프가 화면 밖이면 가장자리에 방향과 거리
    const hr = game.hour();
    const tutMark = game.tut && game.tut.mark, bb = game.map.base;
    const mark = tutMark ? tutMark : (hr >= 17 || hr < 6) && bb ? { x: bb.x + bb.w / 2, y: bb.y + bb.d, label: '캠프' } : null;
    if (game.view && mark && !game.cards && !game.inside) {
      const v = game.view, k2 = 1920 / CONFIG.viewW;
      const bx = (mark.x - v.left) * v.P * k2, by = (mark.y - v.top) * v.P * k2;
      if (tutMark && bx >= 40 && bx <= 1880 && by >= 40 && by <= 1040) { // 화면 안: 대상 위에서 통통 튀는 화살표
        const bob = Math.sin(game.realTime * 5) * 10, ay = Math.max(90, by - 150) + bob;
        g.save(); g.fillStyle = UI.accent; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(bx, ay + 30); g.lineTo(bx - 22, ay); g.lineTo(bx - 9, ay); g.lineTo(bx - 9, ay - 26); g.lineTo(bx + 9, ay - 26); g.lineTo(bx + 9, ay); g.lineTo(bx + 22, ay); g.closePath(); g.stroke(); g.fill();
        g.fillStyle = UI.text; g.font = `700 18px ${UI_FONT_BODY}`; g.textAlign = 'center'; g.shadowColor = '#000'; g.shadowBlur = 6; g.fillText(mark.label, bx, ay - 36); g.restore();
      }
      if (bx < 40 || bx > 1880 || by < 40 || by > 1040) {
        const cx = 960, cy = 540, ang = Math.atan2(by - cy, bx - cx);
        const ex = clamp(cx + Math.cos(ang) * 2000, 70, 1800), ey = clamp(cy + Math.sin(ang) * 2000, 280, 880);
        const dist = Math.round(Math.hypot(mark.x - game.player.x, mark.y - game.player.y));
        g.save(); g.translate(ex, ey); g.rotate(ang);
        g.fillStyle = UI.accent; g.beginPath(); g.moveTo(18, 0); g.lineTo(-8, -11); g.lineTo(-8, 11); g.fill(); g.restore();
        g.fillStyle = UI.text; g.font = `400 16px ${UI_FONT_BODY}`; g.textAlign = 'center';
        g.fillText(`${mark.label} ${dist}m`, ex - Math.cos(ang) * 36, ey - Math.sin(ang) * 30 - 8); g.textAlign = 'left';
      }
    }
    // 안내 문구 (아래 가운데, 약 7초)
    if (game.hint && !game.tutPanel && (game.hint.sticky || game.realTime - game.hint.t0 < 7)) {
      const a = game.hint.sticky ? 1 : Math.min(1, (7 - (game.realTime - game.hint.t0)) / 0.8);
      g.globalAlpha = a; g.font = `400 18px ${UI_FONT_BODY}`;
      const w = g.measureText(game.hint.text).width + 40;
      panel(g, 960 - w / 2, 20, w, 40); // 위 가운데 (아래는 대화 상자 자리)
      g.fillStyle = UI.text; g.textAlign = 'center'; g.fillText(game.hint.text, 960, 30); g.textAlign = 'left'; g.globalAlpha = 1;
    }
    drawTutPanel(game, g);
    drawStargaze(game, g);
    drawToasts(game, g);
    if (game.ui.open === 'map') drawBigMap(game, g);
    if (game.ui.open === 'bag') drawBagWindow(game, g);
    if (game.ui.open === 'container') drawContainerWindow(game, g);
    drawDialog(game, g);
    if (game.fade > 0) { g.fillStyle = `rgba(0,0,0,${clamp(game.fade, 0, 1)})`; g.fillRect(0, 0, 1920, 1080); }
    if (game.sleeping) drawSleepScreen(game, g);
    if (game.cards) drawCardScreen(game, g, game.realTime);
    if (game.paused) drawPauseScreen(game, g);
    if (game.over) drawResultScreen(game, g);
    // 개발용 디버그 표시 (F3)
    if (game.debug) {
      panel(g, 24, 1080 - 234, 560, 210);
      g.fillStyle = '#c9e0b0'; g.font = `400 16px monospace`;
      const p = game.player, m = game.map;
      const lines = [
        `seed ${m.seed}  tries ${m.genTries}  gen ${game.genMs | 0}ms`,
        `fps ${game.fps.toFixed(0)}  zoom ${game.cam.zoom}`,
        `pos ${p.x.toFixed(1)}, ${p.y.toFixed(1)}  ground ${m.ground[(p.y | 0) * m.W + (p.x | 0)]}`,
        `dongs ${m.regions.map(r => r.name).join(', ')}`,
        `buildings ${m.buildings.length}  enterable ${m.buildings.filter(b => b.enterable).length}  props ${m.props.length}`,
        `facilities ${Object.entries(m.buildings.reduce((a, b) => { if (b.facility) a[b.facility] = (a[b.facility] || 0) + 1; return a; }, {})).map(([k, v]) => k + ':' + v).join(' ')}`,
        `mind ${game.mind.v.toFixed(1)} (${game.mind.stage()})  today ${game.today || '-'}  pending ${game.pending || '-'}`,
        `F1 시간 x10  F3 디버그  [ ] 줌  N 새 시드`,
      ];
      lines.forEach((l, i) => g.fillText(l, 40, 1080 - 220 + i * 24));
    }
    g.restore();
  }
}

// 오른쪽: 늘 보이는 조작 안내 (H로 접기). 처음 하는 사람이 키를 잊어도 화면에서 찾을 수 있게
const KEY_CARD = [['WASD', '이동'], ['Shift', '달리기'], ['E', '조사·줍기·들어가기'], ['Tab', '가방·제작'], ['우클릭', '손에 든 것 먹기·쓰기'], ['좌클릭', '휘두르기'], ['1~5', '손에 들 것 고르기'], ['B', '짓기 (캠프)'], ['F', '손전등'], ['M', '지도'], ['Esc', '일시정지·전체 조작']];
function drawKeyCard(game, g, x, y, w) {
  if (game.settings.keyCard === false) {
    panel(g, x, y, w, 34); g.textBaseline = 'middle';
    keycap(g, x + 12, y + 17, 'H'); g.fillStyle = UI.dim; g.font = `400 16px ${UI_FONT_BODY}`; g.fillText('조작법 보기', x + 46, y + 17);
    g.textBaseline = 'top'; return;
  }
  const lh = 27, h = 44 + KEY_CARD.length * lh;
  panel(g, x, y, w, h); g.textBaseline = 'middle';
  g.fillStyle = UI.dim; g.font = `400 14px ${UI_FONT_BODY}`; g.fillText('조작법 · H 숨기기', x + 12, y + 18);
  KEY_CARD.forEach(([k, v], i) => {
    const yy = y + 44 + i * lh;
    const kw = keycap(g, x + 12, yy, k);
    g.fillStyle = UI.text; g.font = `400 16px ${UI_FONT_BODY}`; g.fillText(v, x + 12 + Math.max(kw, 58) + 10, yy);
  });
  g.textBaseline = 'top';
}
function keycap(g, x, y, k) {
  g.font = `600 14px ${UI_FONT_BODY}`; const w = Math.max(26, g.measureText(k).width + 14);
  g.fillStyle = 'rgba(232,220,190,0.14)'; g.fillRect(x, y - 11, w, 22); g.strokeStyle = 'rgba(232,220,190,0.45)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y - 10.5, w - 1, 21);
  g.fillStyle = UI.accent; g.textAlign = 'center'; g.fillText(k, x + w / 2, y + 1); g.textAlign = 'left';
  return w;
}
