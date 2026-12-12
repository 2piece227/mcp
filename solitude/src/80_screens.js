// 화면: 타이틀, 자정 카드, 결과, 일시정지 메뉴 (기획서 5·15·16장)

// ---- 저장 (localStorage. 막혀 있어도 게임은 돌아간다) ----
const SAVE_KEY = 'solitude.run.v2', META_KEY = 'solitude.meta.v1'; // run v2: 2026-12-10 맵 개편 (옛 저장의 좌표는 새 맵과 맞지 않는다)
// localStorage가 막힌 곳(샌드박스 iframe 등)에서도 같은 창 안에서는 이어하기가 되도록 메모리 사본을 함께 둔다
const MEM_STORE = {};
function storeGet(k) { try { const v = localStorage.getItem(k); if (v) return JSON.parse(v); } catch (e) { /* 막힘 */ } return MEM_STORE[k] ? JSON.parse(MEM_STORE[k]) : null; }
function storeSet(k, v) { const j = JSON.stringify(v); MEM_STORE[k] = j; try { localStorage.setItem(k, j); return true; } catch (e) { return false; } }
function storeDel(k) { delete MEM_STORE[k]; try { localStorage.removeItem(k); } catch (e) { /* 무시 */ } }
// 자동 저장: 실시간 20초마다, 건물을 드나들 때, 창을 숨기거나 닫을 때 (캡슐·프롤로그·자정 카드·사망 중엔 하지 않는다)
function canAutosave(game) { return game.mode === 'play' && !game.over && !game.cards && !game.roofView && !game.sleeping && !(game.intro && introTimeFrozen(game)) && game.map && game.player; }
function autosave(game) { if (canAutosave(game)) { saveRun(game); game.lastSave = game.realTime; } }

function saveRun(game) {
  const m = game.map;
  syncInterior(game);
  const bld = [], prp = [];
  m.buildings.forEach((b, i) => { if (b.searched || b.loot || b.state === 'opened' || b.interior) bld.push([i, b.searched ? 1 : 0, b.loot || null, b.state, b.interior || null]); });
  m.props.forEach((p, i) => { if (!p.room && (p.searched || p.loot)) prp.push([i, p.searched ? 1 : 0, p.loot || null]); });
  const trees = []; m.props.forEach((p, i) => { if (p.kind === 'tree' && (p.felled != null || p.hp != null)) trees.push([i, p.felled, p.hp]); });
  return storeSet(SAVE_KEY, {
    v: 1, nb: m.buildings.length, np: m.props.length, seed: m.seed, day: game.day, minutes: game.gameMinutes, stats: game.stats, status: game.status,
    mind: game.mind.v, bag: game.bag.slots, quick: game.quick, lantern: game.lantern, drops: game.drops,
    pos: interiorSavePos(game) || [game.player.x, game.player.y], dist: game.player.distance, visited: [...game.visitedDongs],
    today: game.today, history: game.history, bld, prp, camp: game.map.base ? m.buildings.indexOf(game.map.base) : -1, trees, objects: game.build && game.build.moving ? [...game.objects, Object.assign({}, game.build.moving, game.build.movingFrom)] : game.objects, /* 옮기는 중인 것은 원래 자리로 저장 */ dogs: game.animals.list.filter(a => a.kind === 'lone' || a.kind === 'friend' || a.kind === 'hostile').map(a => ({ kind: a.kind, x: a.x, y: a.y, home: a.home, fedDays: a.fedDays || [], lastFed: a.lastFed, hungryDays: a.hungryDays || 0 })), petted: game.pettedDay, dogDays: game.dogDays, tut: game.tut, tutPanel: game.tutPanel && !game.tutPanel.until ? { ...game.tutPanel, t0: 0, tUpd: 0 } : null,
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
  const sameMap = s.nb === m.buildings.length && s.np === m.props.length;
  if (!sameMap) { // 지도가 바뀐 뒤의 옛 저장: 몸·가방·날짜는 살리고 동네 상태는 새로 (캠프 앞에서 깨어난다)
    game.player.x = m.start.x; game.player.y = m.start.y; game.cam.x = m.start.x; game.cam.y = m.start.y;
    s = { ...s, bld: [], prp: [], trees: [], camp: -1, objects: null, dogs: null };
    game.drops = game.drops.filter(d => !d.room); // 집 번호가 바뀌었으니 방 안 더미는 주인을 알 수 없다
  }
  for (const [i, sr, loot, st, inter] of s.bld) { const b = m.buildings[i]; if (!b) continue; b.searched = !!sr; b.loot = loot; b.state = st; if (inter) b.interior = inter; }
  for (const [i, sr, loot] of s.prp) { const p = m.props[i]; if (!p) continue; p.searched = !!sr; p.loot = loot; }
  for (const [i, fel, hp] of s.trees || []) { const p = m.props[i]; if (!p || p.kind !== 'tree') continue; p.hp = hp; if (fel != null) { p.felled = fel; p.solid = false; setCollision(m, p.x, p.y, p.w, p.h, 0); } }
  if (s.camp != null && s.camp >= 0 && m.buildings[s.camp]) game.moveBase(m.buildings[s.camp], true);
  if (s.objects) { game.objects = s.objects; rebuildObjCollision(game); }
  if (s.dogs) { // 외톨이 개·길들인 개 (멀어진 개는 돌아오지 않는다)
    game.animals.list = game.animals.list.filter(a => a.kind !== 'lone' && a.kind !== 'friend');
    for (const d of s.dogs) if (d.kind !== 'hostile') game.animals.list.push(new Animal(d.kind, d.x, d.y, { home: d.home || { x: d.x, y: d.y }, fedDays: d.fedDays, lastFed: d.lastFed, hungryDays: d.hungryDays, state: d.kind === 'friend' ? 'follow' : 'wander' }));
    game.pettedDay = s.petted; game.dogDays = s.dogDays;
  }
  game.tut = s.tut || null; game.tutPanel = s.tutPanel ? { ...s.tutPanel, t0: game.realTime, tUpd: game.realTime } : null;
  game.say('…다시, 여기.');
}
function bestRecord() { const m = storeGet(META_KEY); return m && m.best ? m.best : 0; }
function recordBest(days) { const m = storeGet(META_KEY) || {}; const prev = m.best || 0; if (days > prev) { m.best = days; storeSet(META_KEY, m); } return prev; }

// ---- 타이틀 ----
class TitleScreen {
  constructor(game) {
    this.g = game; this.stars = [];
    for (let i = 0; i < 340; i++) this.stars.push({ x: Math.random(), y: Math.random() * 0.75, s: Math.random() < 0.12 ? 2 : 1, tw: Math.random() * 6.28, b: 0.3 + Math.random() * 0.7 });
    this.skyline = []; let x = 0; const R = makeRng(7);
    while (x < 1920) { const w = R.int(40, 140), h = R.int(60, 260); this.skyline.push({ x, w, h, win: R.chance(0.3) }); x += w + R.int(0, 12); }
  }
  update(inp) { // 지도가 하나로 정해졌으므로 시드는 묻지 않는다 (개발용 ?seed= 주소만 남김)
    if (inp.hit('Enter') || inp.hit('Space')) { if (storeGet(SAVE_KEY)) this.cont(); else this.start(); }
    if (inp.hit('KeyN') && storeGet(SAVE_KEY)) this.start();
  }
  start() { this.g.newRun(randomSeed()); this.g.mode = 'play'; }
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
    if (hasSave) { item('이어하기 (Enter)', () => this.cont()); item('처음부터 (N)', () => this.start()); }
    else item('시작하기 (Enter)', () => this.start());
    g.textAlign = 'center'; g.fillStyle = 'rgba(230,223,204,0.7)'; g.font = `400 18px ${UI_FONT_BODY}`; g.fillText('WASD 이동 · E 상호작용 · Tab 가방 · F 손전등 · H 조작법 · Esc 일시정지', W / 2, y + 20);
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
  ];
  lines.forEach((l, i) => { g.fillStyle = i === 2 ? (white ? '#8a6a2a' : UI.accent) : dim; g.fillText(l, W / 2, 470 + i * 40); });
  g.textBaseline = 'top';
  button(game, g, W / 2 - 320, 700, 300, 54, '처음부터 다시', () => game.newRun(randomSeed()), true, white);
  button(game, g, W / 2 + 20, 700, 300, 54, '타이틀로', () => { game.mode = 'title'; }, true, white);
  g.textAlign = 'left'; g.globalAlpha = 1;
}

// ---- 일시정지 ----
const CONTROLS = [
  ['W A S D', '이동'], ['Shift', '달리기 (스태미나)'], ['E', '뒤지기 · 줍기 · 잠 · 먹이 주기 · 하늘 보기'], ['마우스 왼쪽', '손에 든 도구 휘두르기 (위협)'],
  ['마우스 오른쪽', '퀵슬롯 물건 쓰기'], ['1 ~ 5', '퀵슬롯 고르기'], ['Tab', '가방 · 제작'], ['B', '짓기 (캠프에서)'], ['H', '조작법 보이기·숨기기'], ['M', '지도'], ['F', '손전등'], ['Q', '혼잣말'], ['휠 / [ ]', '확대 · 축소'], ['Esc', '일시정지'],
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
  let ny = 730;
  if (SND.musicTracks().length) { ny = 796; button(game, g, 760 - 160, 714, 320, 52, `배경음악: ${SND.musicOn ? '켜짐' : '꺼짐'}`, () => { SND.musicOn = !SND.musicOn; const m = storeGet(META_KEY) || {}; m.music = SND.musicOn; storeSet(META_KEY, m); }); }
  g.fillStyle = UI.dim; g.font = `400 16px ${UI_FONT_BODY}`; g.fillText('저장은 매일 아침 06:00에도 자동으로 된다', 760, ny);
  g.textAlign = 'left';
}
