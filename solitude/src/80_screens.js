// 화면: 타이틀, 자정 카드, 결과, 일시정지 메뉴 (기획서 5·15·16장)

// ---- 저장 (localStorage. 막혀 있어도 게임은 돌아간다) ----
const SAVE_KEY = 'solitude.run.v2', META_KEY = 'solitude.meta.v1'; // run v2: 2026-12-10 맵 개편 (옛 저장의 좌표는 새 맵과 맞지 않는다)
function storeGet(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function storeSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function storeDel(k) { try { localStorage.removeItem(k); } catch (e) { /* 무시 */ } }

function saveRun(game) {
  const m = game.map;
  syncInterior(game);
  const bld = [], prp = [];
  m.buildings.forEach((b, i) => { if (b.searched || b.loot || b.state === 'opened' || b.interior) bld.push([i, b.searched ? 1 : 0, b.loot || null, b.state, b.interior || null]); });
  m.props.forEach((p, i) => { if (!p.room && (p.searched || p.loot)) prp.push([i, p.searched ? 1 : 0, p.loot || null]); });
  const trees = []; m.props.forEach((p, i) => { if (p.kind === 'tree' && (p.felled != null || p.hp != null)) trees.push([i, p.felled, p.hp]); });
  return storeSet(SAVE_KEY, {
    v: 1, seed: m.seed, day: game.day, minutes: game.gameMinutes, stats: game.stats, status: game.status,
    mind: game.mind.v, bag: game.bag.slots, quick: game.quick, lantern: game.lantern, drops: game.drops,
    pos: interiorSavePos(game) || [game.player.x, game.player.y], dist: game.player.distance, visited: [...game.visitedDongs],
    today: game.today, history: game.history, bld, prp, camp: game.map.base ? m.buildings.indexOf(game.map.base) : -1, trees, objects: game.objects, tut: game.tut, tutPanel: game.tutPanel && !game.tutPanel.until ? { ...game.tutPanel, t0: 0, tUpd: 0 } : null,
  });
}
function loadRun(game, s) {
  game.newRun(s.seed, true);
  const m = game.map;
  Object.assign(game, { day: s.day, gameMinutes: s.minutes, today: s.today, history: s.history || [], drops: s.drops || [] });
  Object.assign(game.stats, s.stats); Object.assign(game.status, s.status); Object.assign(game.lantern, s.lantern);
  game.mind.v = s.mind; game.bag.slots = s.bag; game.quick = s.quick;
  game.player.x = s.pos[0]; game.player.y = s.pos[1]; game.player.distance = s.dist || 0;
  game.cam.x = game.player.x; game.cam.y = game.player.y;
  game.visitedDongs = new Set(s.visited || []);
  for (const [i, sr, loot, st, inter] of s.bld) { const b = m.buildings[i]; if (!b) continue; b.searched = !!sr; b.loot = loot; b.state = st; if (inter) b.interior = inter; }
  for (const [i, sr, loot] of s.prp) { const p = m.props[i]; if (!p) continue; p.searched = !!sr; p.loot = loot; }
  for (const [i, fel, hp] of s.trees || []) { const p = m.props[i]; if (!p || p.kind !== 'tree') continue; p.hp = hp; if (fel != null) { p.felled = fel; p.solid = false; setCollision(m, p.x, p.y, p.w, p.h, 0); } }
  if (s.camp != null && s.camp >= 0 && m.buildings[s.camp]) game.moveBase(m.buildings[s.camp], true);
  if (s.objects) { game.objects = s.objects; rebuildObjCollision(game); }
  game.tut = s.tut || null; game.tutPanel = s.tutPanel ? { ...s.tutPanel, t0: game.realTime, tUpd: game.realTime } : null;
  game.say('…다시, 여기.');
}
function bestRecord() { const m = storeGet(META_KEY); return m && m.best ? m.best : 0; }
function recordBest(days) { const m = storeGet(META_KEY) || {}; const prev = m.best || 0; if (days > prev) { m.best = days; storeSet(META_KEY, m); } return prev; }

// ---- 타이틀 ----
class TitleScreen {
  constructor(game) {
    this.g = game; this.stars = []; this.seedText = ''; this.askSeed = false;
    for (let i = 0; i < 340; i++) this.stars.push({ x: Math.random(), y: Math.random() * 0.75, s: Math.random() < 0.12 ? 2 : 1, tw: Math.random() * 6.28, b: 0.3 + Math.random() * 0.7 });
    this.skyline = []; let x = 0; const R = makeRng(7);
    while (x < 1920) { const w = R.int(40, 140), h = R.int(60, 260); this.skyline.push({ x, w, h, win: R.chance(0.3) }); x += w + R.int(0, 12); }
  }
  update(inp) {
    if (this.askSeed) {
      for (const k of inp.pressed) { const d = /^Digit(\d)$/.exec(k); if (d && this.seedText.length < 9) this.seedText += d[1]; }
      if (inp.hit('Backspace')) this.seedText = this.seedText.slice(0, -1);
      if (inp.hit('Enter')) this.start();
      if (inp.hit('Escape')) this.askSeed = false;
    } else if (inp.hit('Enter')) { if (storeGet(SAVE_KEY)) this.cont(); else this.askSeed = true; }
  }
  start() { this.g.newRun(this.seedText ? +this.seedText : randomSeed()); this.g.mode = 'play'; }
  cont() { const s = storeGet(SAVE_KEY); if (s) { loadRun(this.g, s); this.g.mode = 'play'; } }
  draw(g, wctx, t) {
    // 월드 캔버스: 밤하늘
    const W = 1920, H = 1080;
    wctx.fillStyle = '#05070d'; wctx.fillRect(0, 0, wctx.canvas.width, wctx.canvas.height);
    g.clearRect(0, 0, W, H);
    const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#04060c'); grd.addColorStop(0.7, '#0d1322'); grd.addColorStop(1, '#151a24');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    const bg = SPRITES.title_bg;
    if (bg && bg.ready) { // 배경 그림 (밤의 하나시) + 그 위로 반짝이는 별 몇 개
      g.imageSmoothingEnabled = false; g.drawImage(bg.img, 0, 0, W, H);
      g.fillStyle = 'rgba(4,6,12,0.25)'; g.fillRect(0, 0, W, H);
      for (const s of this.stars.slice(0, 90)) { g.fillStyle = `rgba(235,238,250,${s.b * 0.6 * Math.max(0, Math.sin(t * 1.5 + s.tw))})`; g.fillRect(s.x * W, s.y * H * 0.6, 2, 2); }
    } else for (const s of this.stars) { g.fillStyle = `rgba(225,228,240,${s.b * (0.55 + 0.45 * Math.sin(t * 1.2 + s.tw))})`; g.fillRect(s.x * W, s.y * H, s.s, s.s); }
    if (!(bg && bg.ready)) { // 은하수 띠 (배경 그림이 없을 때)
    g.save(); g.translate(W * 0.5, H * 0.3); g.rotate(-0.35); const mw = g.createLinearGradient(0, -90, 0, 90);
    mw.addColorStop(0, 'rgba(180,190,220,0)'); mw.addColorStop(0.5, 'rgba(180,190,220,0.07)'); mw.addColorStop(1, 'rgba(180,190,220,0)');
    g.fillStyle = mw; g.fillRect(-1200, -90, 2400, 180); g.restore();
    // 불 꺼진 도시 실루엣
    g.fillStyle = '#080a10';
    for (const b of this.skyline) { g.fillRect(b.x, H - b.h, b.w, b.h); }
    }
    // 로고
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = 'rgba(230,223,204,0.55)'; g.font = `400 22px ${UI_FONT_BODY}`; g.fillText('S O L I T U D E', W / 2, 330);
    g.fillStyle = UI.text; g.font = `700 112px ${UI_FONT_TITLE}`; g.fillText('솔리튜드', W / 2, 450);
    g.fillStyle = UI.dim; g.font = `400 26px ${UI_FONT_TITLE}`; g.fillText('하나시 · 인구 0명', W / 2, 505);
    // 메뉴
    const hasSave = !!storeGet(SAVE_KEY);
    g.textBaseline = 'top';
    let y = 600;
    const item = (label, fn) => { button(this.g, g, W / 2 - 150, y, 300, 52, label, fn); y += 66; };
    if (this.askSeed) {
      panel(g, W / 2 - 260, 590, 520, 200);
      g.fillStyle = UI.text; g.font = `400 22px ${UI_FONT_BODY}`; g.fillText('시드 (비워두면 무작위)', W / 2, 612);
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(W / 2 - 160, 652, 320, 46);
      g.fillStyle = UI.accent; g.font = `400 28px monospace`; g.fillText(this.seedText + (Math.sin(t * 6) > 0 ? '_' : ' '), W / 2, 660);
      y = 716; button(this.g, g, W / 2 - 150, y, 300, 52, '시작 (Enter)', () => this.start());
    } else {
      if (hasSave) item('이어하기', () => this.cont());
      item('새로 시작', () => { this.askSeed = true; });
    }
    if (!this.askSeed) { g.fillStyle = 'rgba(230,223,204,0.45)'; g.font = `400 17px ${UI_FONT_BODY}`; g.fillText('WASD 이동 · E 상호작용 · Tab 가방 · F 랜턴 · Q 혼잣말 · Esc 조작법', W / 2, 800); }
    const best = bestRecord();
    g.fillStyle = UI.dim; g.font = `400 20px ${UI_FONT_BODY}`;
    if (best) g.fillText(`가장 오래 버틴 날: ${best}일`, W / 2, H - 70);
    g.textAlign = 'left';
  }
}

// ---- 자정 카드 ----
function drawCardScreen(game, g, t) {
  const c = game.cards; if (!c) return;
  const W = 1920, H = 1080;
  g.fillStyle = 'rgba(6,8,14,0.82)'; g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  g.fillStyle = UI.dim; g.font = `400 24px ${UI_FONT_TITLE}`; g.fillText(`${game.day}일째 밤`, W / 2, 150);
  g.fillStyle = UI.text; g.font = `400 40px ${UI_FONT_TITLE}`; g.fillText('내일 닥칠 일을 하나 고르세요', W / 2, 190);
  const cw = 340, ch = 480, gap = 60, x0 = W / 2 - (cw * 3 + gap * 2) / 2, y0 = 300;
  c.ids.forEach((id, i) => {
    const d = DISASTERS[id], x = x0 + i * (cw + gap);
    const flip = clamp((t - c.t0 - i * 0.35) / 0.45, 0, 1); // 한 장씩 뒤집히며 나타남
    if (flip <= 0) return;
    const sel = c.sel === i, hov = hovered(game, x, y0, cw, ch);
    const lift = (sel || hov) ? -14 : 0, sx = Math.abs(Math.cos(flip * Math.PI)) || 0.02, face = flip >= 0.5 && !c.hidden;
    g.save(); g.translate(x + cw / 2, y0 + lift + ch / 2); g.scale(flip < 0.5 ? sx : (flip - 0.5) * 2, 1);
    g.fillStyle = face ? '#2a2822' : '#1e2230'; roundRect(g, -cw / 2, -ch / 2, cw, ch, 14); g.fill();
    g.strokeStyle = sel ? UI.accent : 'rgba(216,200,160,0.35)'; g.lineWidth = sel ? 3 : 1.5; g.stroke();
    if (face) {
      // 징조 그림 (에셋이 없으면 재해 색의 단순 문양)
      const art = SPRITES['card_' + id];
      if (art && art.ready) {
        g.imageSmoothingEnabled = false;
        g.save(); roundRect(g, -cw / 2 + 24, -ch / 2 + 24, cw - 48, 200, 10); g.clip();
        g.drawImage(art.img, -cw / 2 + 24, -ch / 2 + 24, cw - 48, 200); g.restore();
        g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2; roundRect(g, -cw / 2 + 24, -ch / 2 + 24, cw - 48, 200, 10); g.stroke();
      } else {
        g.fillStyle = d.icon; g.globalAlpha = 0.28; roundRect(g, -cw / 2 + 24, -ch / 2 + 24, cw - 48, 200, 10); g.fill(); g.globalAlpha = 1;
        g.fillStyle = d.icon; g.beginPath(); g.arc(0, -ch / 2 + 124, 46, 0, 6.283); g.fill();
      }
      g.fillStyle = UI.text; g.font = `400 34px ${UI_FONT_TITLE}`; g.textAlign = 'center'; g.fillText(d.name, 0, -ch / 2 + 268);
      g.fillStyle = UI.accent; g.font = `400 20px ${UI_FONT_TITLE}`; g.fillText(`"${d.omen}"`, 0, -ch / 2 + 312);
      g.fillStyle = UI.dim; g.font = `400 17px ${UI_FONT_BODY}`; g.textAlign = 'left';
      wrapText(g, d.line, -cw / 2 + 28, -ch / 2 + 350, cw - 56, 25);
    } else {
      g.strokeStyle = 'rgba(160,170,200,0.25)'; g.lineWidth = 2;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(0, 0, 30 + k * 22, 0, 6.283); g.stroke(); }
      g.fillStyle = 'rgba(200,205,225,0.5)'; g.font = `400 54px ${UI_FONT_TITLE}`; g.textAlign = 'center'; g.fillText('?', 0, -24);
    }
    g.restore();
    addRegion(game, x, y0, cw, ch, () => { if (c.sel === i) game.chooseCard(i); else c.sel = i; });
  });
  g.textAlign = 'center';
  if (c.sel != null) button(game, g, W / 2 - 120, y0 + ch + 40, 240, 52, '이것으로 정한다', () => game.chooseCard(c.sel));
  g.fillStyle = UI.dim; g.font = `400 16px ${UI_FONT_BODY}`; g.fillText('카드를 두 번 누르거나 1~3, Enter · 시간이 멈춰 있다', W / 2, H - 60);
  g.textAlign = 'left';
}

// ---- 결과 ----
function drawResultScreen(game, g) {
  const o = game.over, t = game.realTime - o.t0, W = 1920;
  const a = clamp(t / 2.5, 0, 1);
  const white = o.kind === 'mind';
  g.fillStyle = white ? `rgba(232,230,222,${0.9 * a})` : `rgba(12,12,12,${0.88 * a})`; g.fillRect(0, 0, 1920, 1080);
  if (t < 1.5) return;
  const ink = white ? '#2a2824' : UI.text, dim = white ? '#6a665c' : UI.dim;
  g.globalAlpha = clamp((t - 1.5) / 1.5, 0, 1); g.textAlign = 'center';
  g.fillStyle = ink; g.font = `400 58px ${UI_FONT_TITLE}`; g.fillText(`하나시 ${o.place}에서 ${o.days}일을 버텼다`, W / 2, 300);
  g.fillStyle = dim; g.font = `400 26px ${UI_FONT_BODY}`; g.fillText(o.text, W / 2, 390);
  g.font = `400 20px ${UI_FONT_BODY}`;
  const lines = [
    `걸은 거리 ${(game.player.distance / 1000).toFixed(1)}km · 들어가 본 동 ${game.visitedDongs.size}개 · 첫 수확 ${game.firstHarvest ? game.firstHarvest + '일째' : '없음'} · 개와 함께한 날 ${game.dogDays || 0}일`,
    `고른 재해  ${game.history.length ? game.history.map(h => `${h.day}일 ${DISASTERS[h.id].name}`).join(' · ') : '없음'}`,
    o.prevBest && o.days > o.prevBest ? `가장 오래 버틴 기록을 넘었다 (이전 ${o.prevBest}일)` : `가장 오래 버틴 날: ${Math.max(o.prevBest, o.days)}일`,
    `시드 ${game.map.seed}`,
  ];
  lines.forEach((l, i) => { g.fillStyle = i === 2 ? (white ? '#8a6a2a' : UI.accent) : dim; g.fillText(l, W / 2, 470 + i * 40); });
  g.textBaseline = 'top';
  button(game, g, W / 2 - 320, 700, 300, 54, '다시 시작 (새 맵)', () => game.newRun(randomSeed()), true, white);
  button(game, g, W / 2 + 20, 700, 300, 54, '타이틀로', () => { game.mode = 'title'; }, true, white);
  g.textAlign = 'left'; g.globalAlpha = 1;
}

// ---- 일시정지 ----
const CONTROLS = [
  ['W A S D', '이동'], ['Shift', '달리기 (스태미나)'], ['E', '뒤지기 · 줍기 · 잠 · 먹이 주기 · 하늘 보기'], ['마우스 왼쪽', '손에 든 도구 휘두르기 (위협)'],
  ['마우스 오른쪽', '퀵슬롯 물건 쓰기'], ['1 ~ 5', '퀵슬롯 고르기'], ['Tab', '가방 · 제작'], ['B', '짓기 (캠프에서)'], ['H', '조작법 보이기·숨기기'], ['M', '지도'], ['F', '랜턴'], ['Q', '혼잣말'], ['휠 / [ ]', '확대 · 축소'], ['Esc', '일시정지'],
];
function drawControls(g, x, y) {
  panel(g, x, y, 470, 40 + CONTROLS.length * 34);
  g.textAlign = 'left'; g.font = `400 18px ${UI_FONT_BODY}`;
  CONTROLS.forEach(([k, v], i) => { g.fillStyle = UI.accent; g.fillText(k, x + 24, y + 22 + i * 34); g.fillStyle = UI.text; g.fillText(v, x + 170, y + 22 + i * 34); });
}
function drawPauseScreen(game, g) {
  g.fillStyle = 'rgba(10,10,10,0.62)'; g.fillRect(0, 0, 1920, 1080);
  drawControls(g, 1920 - 540, 200);
  g.fillStyle = UI.text; g.textAlign = 'center'; g.font = `400 46px ${UI_FONT_TITLE}`;
  g.fillText(`하나시 ${game.placeName() || ''} · ${game.day}일차`, 760, 360);
  g.textBaseline = 'top';
  button(game, g, 760 - 160, 450, 320, 52, '계속하기', () => { game.paused = false; });
  const VOL = [['크게', 1], ['보통', 0.7], ['작게', 0.4], ['끔', 0]];
  const cur = VOL.findIndex(v => Math.abs(v[1] - (SND.enabled ? SND.volume : 0)) < 0.01);
  button(game, g, 760 - 160, 516, 320, 52, `소리: ${VOL[cur >= 0 ? cur : 1][0]}`, () => {
    const nx = VOL[((cur >= 0 ? cur : 1) + 1) % VOL.length]; SND.enabled = nx[1] > 0; SND.setVolume(nx[1] || 0.0001);
    const m = storeGet(META_KEY) || {}; m.volume = nx[1]; storeSet(META_KEY, m);
  });
  button(game, g, 760 - 160, 582, 320, 52, '저장하고 타이틀로', () => { saveRun(game); game.paused = false; game.mode = 'title'; });
  button(game, g, 760 - 160, 648, 320, 52, `동물 테두리: ${game.settings.outlines !== false ? '켜짐' : '꺼짐'}`, () => { game.settings.outlines = game.settings.outlines === false; });
  g.fillStyle = UI.dim; g.font = `400 16px ${UI_FONT_BODY}`; g.fillText('저장은 매일 아침 06:00에도 자동으로 된다', 760, 730);
  g.textAlign = 'left';
}
