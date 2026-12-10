// 대화 상자 (2026-12-10): 혼잣말과 알림("물을 마셨다")을 화면 아래 검은 상자 하나로.
// 흰 테두리 · 한 글자씩 찍히는 글 · 픽셀 글씨(작게 그려 2배로 키우고 경계를 또렷하게).
// game.say / game.toast 가 여기로 들어온다. 여러 줄이 겹치면 줄을 서서 차례로 나온다.

const DLG = { cps: 34, hold: 1.5, perChar: 0.045, fade: 0.25, maxQueue: 4 };
const DLG_BOX = { w: 880, h: 132 }; // 왼쪽 아래 상태 카드(24~484)와 겹치지 않게

function dlgPush(game, text, kind) {
  if (!text) return;
  const d = game.dlg || (game.dlg = { cur: null, queue: [] });
  if ((d.cur && d.cur.text === text && game.realTime - d.cur.t0 < 1.2) || d.queue.some(q => q.text === text)) return;
  d.queue.push({ text, kind });
  while (d.queue.length > DLG.maxQueue) d.queue.shift();
}
function dlgClear(game) { game.dlg = { cur: null, queue: [] }; }

// 한 줄이 다 찍힌 뒤 머무는 시간: 기다리는 줄이 있으면 짧게
function dlgHold(d) { const n = d.cur.text.length; return (d.queue.length ? 0.7 : DLG.hold) + n * DLG.perChar; }

function dlgUpdate(game) {
  const d = game.dlg; if (!d) return;
  const now = game.realTime;
  if (d.cur) {
    const typeT = d.cur.text.length / d.cur.cps, end = d.cur.t0 + typeT + dlgHold(d);
    // 글자 찍는 소리 (혼잣말만, 두 글자마다 작게)
    const shown = Math.min(d.cur.text.length, Math.floor((now - d.cur.t0) * d.cur.cps));
    if (d.cur.kind === 'say' && shown > d.cur.blip + 1) { d.cur.blip = shown; if (d.cur.text[shown - 1] !== ' ') SND.burst({ type: 'bandpass', freq: 900 + Math.random() * 120, q: 6, dur: 0.03, gain: 0.035 }); }
    if (now > end + DLG.fade) d.cur = null;
  }
  if (!d.cur && d.queue.length) { const q = d.queue.shift(); d.cur = { ...q, t0: now, blip: 0, cps: d.queue.length ? DLG.cps * 1.6 : DLG.cps }; }
}

// 픽셀 글씨: 작은 캔버스에 그린 뒤 알파를 0/1로 끊어서 또렷하게, 정수배로 키워 그린다
const PIX_CACHE = new Map();
function pixLine(text, size, color) {
  const key = size + '|' + color + '|' + text;
  let c = PIX_CACHE.get(key); if (c) return c;
  const m = document.createElement('canvas').getContext('2d');
  m.font = `500 ${size}px ${UI_FONT_BODY}`;
  const w = Math.max(1, Math.ceil(m.measureText(text).width) + 2), h = Math.ceil(size * 1.4);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.font = m.font; g.textBaseline = 'top'; g.fillStyle = color; g.fillText(text, 1, Math.round(size * 0.15));
  const im = g.getImageData(0, 0, w, h), a = im.data;
  for (let i = 3; i < a.length; i += 4) a[i] = a[i] > 110 ? 255 : 0;
  g.putImageData(im, 0, 0);
  // 글자 끝 위치 (한 글자씩 보여줄 때 자르는 자리)
  const ends = []; for (let i = 1; i <= text.length; i++) ends.push(m.measureText(text.slice(0, i)).width + 1);
  c = { cv, w, h, ends };
  if (PIX_CACHE.size > 200) PIX_CACHE.clear();
  PIX_CACHE.set(key, c); return c;
}
// 넓이에 맞춰 줄 나누기 (띄어쓰기 기준, 너무 긴 낱말은 글자 단위)
function pixWrap(text, size, maxW) {
  const m = pixLine('', size, '#fff'), g = m.cv.getContext('2d'); g.font = `500 ${size}px ${UI_FONT_BODY}`;
  const out = []; let line = '';
  for (const word of text.split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (g.measureText(t).width <= maxW || !line) line = t; else { out.push(line); line = word; }
    while (g.measureText(line).width > maxW && line.length > 1) { let k = line.length - 1; while (k > 1 && g.measureText(line.slice(0, k)).width > maxW) k--; out.push(line.slice(0, k)); line = line.slice(k); }
  }
  if (line) out.push(line);
  return out;
}
// shown 글자까지만 그린다. 돌려주는 값: 그린 높이
function drawPixText(g, text, x, y, opts) {
  const size = opts.size || 16, sc = opts.scale || 2, color = opts.color || '#fff', lh = Math.round(size * 1.55) * sc;
  const lines = pixWrap(text, size, (opts.maxW || 800) / sc);
  let left = opts.shown == null ? Infinity : opts.shown;
  g.imageSmoothingEnabled = false;
  lines.forEach((ln, i) => {
    if (left <= 0) return;
    const c = pixLine(ln, size, color), n = Math.min(ln.length, left), cw = n >= ln.length ? c.w : Math.ceil(c.ends[n - 1]);
    if (cw > 0) g.drawImage(c.cv, 0, 0, cw, c.h, Math.round(x), Math.round(y + i * lh), cw * sc, c.h * sc);
    left -= ln.length + 1; // 줄 사이 띄어쓰기 몫
  });
  return lines.length * lh;
}

function drawDialog(game, g) {
  const d = game.dlg; if (!d || !d.cur) return;
  const now = game.realTime, c = d.cur, typeT = c.text.length / c.cps, end = c.t0 + typeT + dlgHold(d);
  const a = now > end ? Math.max(0, 1 - (now - end) / DLG.fade) : Math.min(1, (now - c.t0) / 0.12);
  const shown = Math.min(c.text.length, Math.floor((now - c.t0) * c.cps));
  const W = DLG_BOX.w, H = DLG_BOX.h, x = (1920 - W) / 2, y = 1080 - 24 - 64 - 22 - H;
  g.save(); g.globalAlpha = a;
  g.fillStyle = 'rgba(6,6,6,0.94)'; g.fillRect(x, y, W, H);
  g.fillStyle = '#f2efe6'; const b = 4; // 흰 테두리 (네모, 픽셀처럼)
  g.fillRect(x, y, W, b); g.fillRect(x, y + H - b, W, b); g.fillRect(x, y, b, H); g.fillRect(x + W - b, y, b, H);
  const info = c.kind === 'info', col = info ? '#e9d9a6' : '#f2efe6';
  drawPixText(g, '*', x + 34, y + 28, { size: 16, scale: 2, color: col });
  drawPixText(g, c.text, x + 70, y + 28, { size: 16, scale: 2, color: col, maxW: W - 110, shown });
  // 다 찍혔고 다음 줄이 기다리면 작은 세모
  if (shown >= c.text.length && d.queue.length && Math.sin(now * 8) > 0) { g.fillStyle = col; g.fillRect(x + W - 40, y + H - 34, 12, 4); g.fillRect(x + W - 38, y + H - 30, 8, 4); g.fillRect(x + W - 36, y + H - 26, 4, 4); }
  g.restore();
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
  const W = 460, H = 150, x = 24, y = 1080 - 24 - H;
  g.fillStyle = 'rgba(8,8,8,0.82)'; g.fillRect(x, y, W, H);
  g.fillStyle = 'rgba(242,239,230,0.85)'; const b = 3;
  g.fillRect(x, y, W, b); g.fillRect(x, y + H - b, W, b); g.fillRect(x, y, b, H); g.fillRect(x + W - b, y, b, H);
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
    const bx = x + 20 + (i % 2) * 218, by = y + 66 + Math.floor(i / 2) * 40;
    const low = key !== 'stamina' && v < 30 && !(key === 'hunger' && game.mind.stage() === 'verylow');
    const blink = low && Math.sin(game.realTime * 5) > 0;
    drawPixIcon(g, key, bx, by + 2, 3);
    const segs = 10, sw = 15, gap = 3, sx = bx + 30, f = clamp(v / 100, 0, 1) * segs;
    for (let s = 0; s < segs; s++) {
      const fill = clamp(f - s, 0, 1);
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(sx + s * (sw + gap), by + 2, sw, 16);
      if (fill > 0) { g.fillStyle = blink ? UI.danger : col; g.fillRect(sx + s * (sw + gap), by + 2, Math.max(2, Math.round(sw * fill)), 16); }
    }
    g.fillStyle = low ? UI.danger : UI.dim; g.font = `400 12px ${UI_FONT_BODY}`; g.fillText(name, sx, by + 21);
  });
}
