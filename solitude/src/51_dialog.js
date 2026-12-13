// 대화 상자 (2026-12-10): 혼잣말과 알림("물을 마셨다")을 화면 아래 네모 상자 하나로. 한 글자씩 찍힌다.
// game.say / game.toast 가 여기로 들어온다. 여러 줄이 겹치면 줄을 서서 차례로 나온다.

const DLG = { cps: 34, hold: 1.5, perChar: 0.045, fade: 0.25, maxQueue: 4 };
const DLG_BOX = { w: 880, h: 132 }; // 왼쪽 아래 상태 카드(24~484)와 겹치지 않게

function dlgPush(game, text, kind) {
  if (!text) return;
  const d = game.dlg || (game.dlg = { cur: null, queue: [] });
  if ((d.cur && d.cur.text === text && game.realTime - d.cur.t0 < 1.2) || d.queue.some(q => q.text === text)) return;
  d.queue.push({ text, kind });
  if (window.__dlgLog) window.__dlgLog.push(`${game.intro ? game.intro.phase : '-'} ${game.player.x.toFixed(0)},${game.player.y.toFixed(0)} [${kind}] ${text}`); // 시험용 기록
  while (d.queue.length > DLG.maxQueue) d.queue.shift();
}
function dlgClear(game) { game.dlg = { cur: null, queue: [] }; }

// 한 줄이 다 찍힌 뒤 머무는 시간: 기다리는 줄이 있으면 짧게
function dlgHold(d, c) { const q = c || d.cur, n = q.text.length; return (d.queue.length ? 0.7 : DLG.hold) + n * DLG.perChar + (q.kind === 'guide' ? 2.5 : 0); }

function dlgUpdate(game) {
  const d = game.dlg; if (!d) return;
  const now = game.realTime;
  if (d.cur) {
    const typeT = d.cur.text.length / d.cur.cps, end = d.cur.t0 + typeT + dlgHold(d);
    // 글자 찍는 소리 (혼잣말만, 두 글자마다 작게)
    const shown = Math.min(d.cur.text.length, Math.floor((now - d.cur.t0) * d.cur.cps));
    if (d.cur.kind === 'say' && shown > d.cur.blip + 1) { d.cur.blip = shown; if (d.cur.text[shown - 1] !== ' ') SND.burst({ type: 'bandpass', freq: 900 + Math.random() * 120, q: 6, dur: 0.03, gain: 0.035 }); }
    if (now > end + DLG.fade) { d.last = d.cur; d.cur = null; }
  }
  if (!d.cur && d.queue.length) { const q = d.queue.shift(); d.cur = { ...q, t0: now, blip: 0, cps: d.queue.length ? DLG.cps * 1.6 : DLG.cps }; }
}

// 대화 상자 모양 (2026-12-10): 'float' = 화면 아래 가운데에 뜨는 상자, 'bar' = 화면 맨 아래 고정 띠(상태·대사·퀵슬롯이 한 줄)
const BOTTOM_BAR_H = 170;
function uiStyle(game) { return game.uiStyle || 'bar'; }
function wrapLines(g, text, maxW) {
  const out = []; let line = '';
  for (const word of text.split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (g.measureText(t).width <= maxW || !line) line = t; else { out.push(line); line = word; }
  }
  if (line) out.push(line);
  return out;
}
function drawDialogText(g, text, x, y, maxW, lh, shown) {
  let left = shown;
  wrapLines(g, text, maxW).forEach((ln, i) => { if (left <= 0) return; g.fillText(ln.slice(0, left), x, y + i * lh); left -= ln.length + 1; });
}
function drawDialog(game, g) {
  const d = game.dlg, bar = uiStyle(game) === 'bar';
  if (!d || (!d.cur && !(bar && d.last))) return;
  const now = game.realTime, c = d.cur || { ...d.last, t0: -999 }, typeT = c.text.length / c.cps, end = c.t0 + typeT + dlgHold(d, c);
  const a = bar ? 1 : now > end ? Math.max(0, 1 - (now - end) / DLG.fade) : Math.min(1, (now - c.t0) / 0.12);
  const shown = Math.min(c.text.length, Math.floor((now - c.t0) * c.cps));
  const info = c.kind === 'info';
  let x, y, W, H;
  if (bar) { x = 510; y = 1080 - BOTTOM_BAR_H + 22; W = 780; H = 126; }
  else {
    W = DLG_BOX.w; H = DLG_BOX.h; x = (1920 - W) / 2; y = 1080 - 24 - 64 - 22 - H;
    g.save(); g.globalAlpha = a;
    g.fillStyle = 'rgba(22,20,17,0.9)'; roundRect(g, x, y, W, H, 10); g.fill();
    g.strokeStyle = UI.line; g.lineWidth = 1.5; g.stroke();
    g.restore();
  }
  g.save(); g.globalAlpha = bar && now > end ? Math.max(0.35, 1 - (now - end) / 1.5) : a;
  // 왼쪽 띠: 혼잣말은 밝은 색, 알림은 금색
  const gd = c.kind === 'guide';
  g.fillStyle = gd ? '#7fc49a' : info ? UI.accent : 'rgba(230,223,204,0.55)'; g.fillRect(x + 22, y + 26, 3, H - 52);
  g.fillStyle = gd ? '#7fc49a' : UI.dim; g.font = `400 14px ${UI_FONT_BODY}`; g.textBaseline = 'top';
  g.fillText(gd ? '안내' : info ? '알림' : '혼잣말', x + 40, y + 22);
  g.fillStyle = gd ? '#d4ecd9' : info ? '#ecdcaa' : UI.text; g.font = `400 24px ${UI_FONT_BODY}`;
  drawDialogText(g, c.text, x + 40, y + 48, W - 80, 34, shown);
  if (shown >= c.text.length && d.queue.length && Math.sin(now * 8) > 0) { g.fillStyle = UI.accent; g.beginPath(); g.moveTo(x + W - 40, y + H - 30); g.lineTo(x + W - 28, y + H - 30); g.lineTo(x + W - 34, y + H - 22); g.fill(); }
  g.restore();
}
// 'bar' 모양: 맨 아래 고정 띠 (상태 카드·대사·퀵슬롯·랜턴이 이 위에 놓인다)
function drawBottomBar(game, g) {
  const H = BOTTOM_BAR_H, y = 1080 - H;
  g.fillStyle = 'rgba(16,15,13,0.96)'; g.fillRect(0, y, 1920, H);
  g.fillStyle = UI.line; g.fillRect(0, y, 1920, 2);
  g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(500, y + 16, 800, H - 32);
}

// 작은 픽셀 그림 (막대 아이콘·날씨). 글자 하나 = 색 하나, '.' = 빈칸
const PIX_ICONS = {
  hp: ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'],
  hunger: ['..BBB..', '.BBBBB.', 'BbBbBbB', 'BBBBBBB', 'BBBBBBB', '.BBBBB.'],
  thirst: ['...D...', '..DDD..', '.DDDDD.', 'DDDDDDD', 'DDdDDDD', '.DDDDD.', '..DDD..'],
  stamina: ['....YY.', '...YY..', '..YYYYY', '.YYYYY.', '...YY..', '..YY...', '.Y.....'],
  sun: ['....Y....', '.Y.....Y.', '...YYY...', '..YYYYY..', 'Y.YYYYY.Y', '..YYYYY..', '...YYY...', '.Y.....Y.', '....Y....'],
  heat: ['....O....', '.O.....O.', '...RRR...', '..RRRRR..', 'O.RRRRR.O', '..RRRRR..', '...RRR...', '.O.....O.', '....O....'],
  moon: ['...WWW...', '..WWW....', '.WWW.....', '.WWW.....', '.WWW.....', '.WWWW....', '..WWWWWW.', '...WWWW..'],
  rain: ['...CCC...', '.CCCCCC..', 'CCCCCCCCC', 'CCCCCCCCC', '.........', '.D..D..D.', 'D..D..D..', '.........', '..D..D...'],
  wind: ['.........', 'WWWWWW...', '......W..', 'WWWWWWW..', '.........', 'WWWWWWWW.', '........W', 'WWWWWWW..'],
  fog: ['.........', 'CCCCCCC..', '.........', '..CCCCCCC', '.........', 'CCCCCCC..', '.........', '..CCCCCCC'],
  cold: ['....S....', '.S..S..S.', '..S.S.S..', '...SSS...', 'SSSSSSSSS', '...SSS...', '..S.S.S..', '.S..S..S.', '....S....'],
};
const PIX_COL = { R: '#c8604e', B: '#c99a56', b: '#e6c27a', D: '#6aa6c8', d: '#bfe2f2', Y: '#e6c64a', O: '#e08a3a', W: '#e8e4d8', C: '#9a9a96', S: '#bfe0f0' };
function drawPixIcon(g, key, x, y, px) {
  const P = PIX_ICONS[key]; if (!P) return;
  P.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === '.') continue; g.fillStyle = PIX_COL[ch]; g.fillRect(Math.round(x + i * px), Math.round(y + j * px), px, px); } });
}
// 오늘의 날씨 그림: 비·바람·안개·폭염·한파는 그 그림, 나머지는 해(밤에는 달)
function weatherKey(game) {
  const t = game.today, hr = game.hour();
  if (t === 'rain') return 'rain'; if (t === 'wind') return 'wind'; if (t === 'fog') return 'fog'; if (t === 'heat') return 'heat'; if (t === 'cold') return 'cold';
  return hr >= 19 || hr < 6 ? 'moon' : 'sun';
}
const WEATHER_NAME = { rain: '비', wind: '강풍', fog: '안개', heat: '폭염', cold: '한파', sun: '맑음', moon: '맑은 밤' };

// 왼쪽 아래 상태 카드: 날짜 · 시각 · 날씨 · 수치 막대(칸 막대)
function drawStatusCard(game, g) {
  const W = 460, H = 156, x = 24, y = uiStyle(game) === 'bar' ? 1080 - BOTTOM_BAR_H + 10 : 1080 - 24 - H;
  g.fillStyle = 'rgba(22,20,17,0.88)'; roundRect(g, x, y, W, H, 10); g.fill(); g.strokeStyle = UI.line; g.lineWidth = 1.5; g.stroke();
  g.textBaseline = 'top';
  g.fillStyle = UI.text; g.font = `700 30px ${UI_FONT_TITLE}`; const dayT = game.mind.dayText(game.day);
  g.fillText(dayT, x + 20, y + 14);
  const dw = g.measureText(dayT).width;
  g.fillStyle = UI.dim; g.font = `600 22px ${UI_FONT_BODY}`; g.fillText(game.clockText(), x + 34 + dw, y + 20);
  // 날씨 그림 + 이름, 날씨가 아닌 재해는 작은 표
  const wk = weatherKey(game);
  drawPixIcon(g, wk, x + W - 60, y + 12, 4);
  g.fillStyle = UI.dim; g.font = `400 14px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText(WEATHER_NAME[wk], x + W - 70, y + 16);
  const t = game.today && DISASTERS[game.today];
  if (t && !['rain', 'wind', 'fog', 'heat', 'cold'].includes(game.today)) { g.fillStyle = t.icon; g.fillText(t.name, x + W - 70, y + 34); }
  g.textAlign = 'left';
  // 칸 막대 2×2
  const bars = [['hp', '체력', game.stats.hp, '#c8604e'], ['hunger', '배고픔', game.stats.hunger, '#c99a56'], ['thirst', '갈증', game.stats.thirst, '#6aa6c8'], ['stamina', '기력', game.player.stamina, '#a8b45a']];
  bars.forEach(([key, name, v, col], i) => {
    const bx = x + 20 + (i % 2) * 218, by = y + 54 + Math.floor(i / 2) * 36;
    const low = key !== 'stamina' && v < 30 && !(key === 'hunger' && game.mind.stage() === 'verylow');
    const blink = low && Math.sin(game.realTime * 5) > 0;
    drawPixIcon(g, key, bx, by + 2, 3);
    const segs = 10, sw = 15, gap = 3, sx = bx + 30, f = clamp(v / 100, 0, 1) * segs;
    for (let s = 0; s < segs; s++) {
      const fill = clamp(f - s, 0, 1);
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(sx + s * (sw + gap), by + 2, sw, 16);
      if (fill > 0) { g.fillStyle = blink ? UI.danger : col; g.fillRect(sx + s * (sw + gap), by + 2, Math.max(2, Math.round(sw * fill)), 16); }
    }
    g.fillStyle = low ? UI.danger : UI.dim; g.font = `400 12px ${UI_FONT_BODY}`; g.fillText(name, sx, by + 20);
  });
  // 마음 (정신력): 말로만, 오르내리면 ▲▼. 마우스를 올리면 돌보는 법
  const my = y + 128, M = game.mind, [word, mc] = MIND_WORD[M.stage()];
  g.fillStyle = UI.dim; g.font = `400 16px ${UI_FONT_BODY}`; g.fillText('마음', x + 20, my);
  g.fillStyle = mc; g.font = `700 18px ${UI_FONT_BODY}`; g.fillText(word, x + 64, my - 1);
  const ww = g.measureText(word).width;
  if (M.pulse) { const a = clamp(M.pulse.t / 0.6, 0, 1); g.globalAlpha = a; g.fillStyle = M.pulse.up ? '#9cc48a' : UI.danger; g.font = `700 16px ${UI_FONT_BODY}`; g.fillText(M.pulse.up ? '▲ 가벼워졌다' : '▼ 무거워졌다', x + 76 + ww, my); g.globalAlpha = 1; }
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.font = `400 13px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText('?', x + W - 20, my + 1); g.textAlign = 'left';
  if (hovered(game, x, my - 6, W, 30)) {
    const tw = 420, th = 24 + MIND_HELP.length * 24, tx = x, ty = y - th - 8;
    g.fillStyle = 'rgba(22,20,17,0.95)'; roundRect(g, tx, ty, tw, th, 8); g.fill(); g.strokeStyle = UI.line; g.stroke();
    MIND_HELP.forEach((l, i) => { g.fillStyle = i === 0 ? UI.accent : i === MIND_HELP.length - 1 ? UI.dim : UI.text; g.font = `${i === 0 ? 700 : 400} 16px ${UI_FONT_BODY}`; g.fillText(l, tx + 14, ty + 12 + i * 24); });
  }
}
