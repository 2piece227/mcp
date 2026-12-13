// 게임 본체: 엔진과 무관한 순수 로직. 호스트(OasisW 스크립트 또는 로컬 하니스)가
// worldCanvas(내부 해상도)와 uiCanvas(고해상도)를 받아 화면에 올린다.
class SolitudeGame {
  constructor(opts = {}) {
    loadFonts(); loadSprites();
    this.worldCanvas = document.createElement('canvas');
    this.worldCanvas.width = CONFIG.viewW; this.worldCanvas.height = CONFIG.viewH;
    this.wctx = this.worldCanvas.getContext('2d');
    this.uiCanvas = document.createElement('canvas');
    this.uiCanvas.width = opts.uiW || 1920; this.uiCanvas.height = opts.uiH || 1080;
    this.uctx = this.uiCanvas.getContext('2d');
    this.input = new Input();
    try { // 탭을 숨기거나 창을 닫을 때도 저장
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') autosave(this); });
      window.addEventListener('pagehide', () => autosave(this));
    } catch (e) { /* 무시 */ }
    this.debug = !!opts.debug;
    this.realTime = 0; this.fps = 60;
    this.light = new LightLayer(CONFIG.viewW, CONFIG.viewH);
    this.introEnabled = opts.intro != null ? !!opts.intro : opts.seed == null; // 개발용 시드 시작은 튜토리얼을 건너뛴다
    this.weather = new Weather(CONFIG.viewW, CONFIG.viewH);
    this.newRun(opts.seed != null ? opts.seed : randomSeed());
    this.title = new TitleScreen(this);
    this.mode = opts.seed != null ? 'play' : 'title'; // 시드를 직접 주면(개발용) 바로 시작
  }

  newRun(seed, loading) {
    const t0 = performance.now();
    this.map = generateMap(seed >>> 0);
    this.genMs = performance.now() - t0;
    this.renderer = new WorldRenderer(this.map);
    this.minimap = new Minimap(this.map);
    this.player = new Player(this.map.start.x, this.map.start.y);
    this.cam = { x: this.player.x, y: this.player.y, zoom: CONFIG.zoomDefault };
    this.day = 1; this.gameMinutes = CONFIG.dayStartHour * 60; this.timeScale = 1;
    this.stats = { ...CONFIG.startStats };
    this.status = { sick: 0, wound: 0, warm: 0, tired: false }; // 남은 게임시간
    this.lantern = { on: false, charge: CONFIG.lanternHours, spare: 0, have: true };
    this.bag = new Bag(CONFIG.bagSlots);
    for (const [id, n] of CONFIG.startItems) this.bag.add(id, n);
    this.quick = [0, 1, null, null, null]; this.quickSel = 0;   // 퀵슬롯 = 가방 칸 번호
    this.drops = []; this.nearbyProps = []; this.collected = {};
    this.ui = { open: null, regions: [], bagSel: null, container: null };
    this.search = null; this.using = null; this.target = null; this.speech = null;
    this.fade = 0; this.sleeping = null; this.paused = false; this.over = null;
    this.hud = new Hud(this);
    this.currentPlace = null;
    this.visitedDongs = new Set();
    this.mind = new Mind(this);
    this.settings = this.settings || { outlines: true, keyCard: false }; // 조작법 카드는 접어 둔다 (H로 펼침, 화면 가운데를 가리지 않게)
    this.animals = new AnimalSystem(this);
    this.toasts = []; this.dlg = { cur: null, queue: [] }; this.wild = null; this.swingFx = 0; this.swingCool = 0; this.fires = [];
    this.objects = []; this.inside = null; this.build = null; this.baseLv = 0; this.crafting = null; this.routine = { lastDay: -1, lastHour: 0, streak: 0 }; this.stargazing = null;
    this.status.cold = 0; this.status.coldH = 0; this.status.flu = 0; this.status.hot = false; this.status.infect = false; this.status.torch = 0;
    this.today = null; this.pending = null; this.history = []; this.cards = null; this.cardsDay = 0; this.sleepAfterCard = false;
    this.mode = 'play';
    this.hint = null; this.hintsShown = new Set();
    this.intro = null; this.tut = null; this.tutPanel = null; this.shake = 0; POD.open = true; POD.shake = 0;
    if (!loading) {
      this.say('…아침이다.'); this.showHint('start');
    }
    if (!loading && this.introEnabled && this.map.lab) introStart(this);
    else if (!loading && this.map.firstHouse) { // 튜토리얼을 건너뛴 시작(개발·시험용 시드): 첫 집이 캠프, 그 현관 앞에서
      this.moveBase(this.map.firstHouse, true); const d = this.campDoor();
      this.player.x = d.x; this.player.y = d.y + 0.6; this.cam.x = this.player.x; this.cam.y = this.player.y - 0.9;
    }
  }

  showHint(key) {
    if (this.hintsShown.has(key) || !HINTS[key]) return;
    this.hintsShown.add(key); this.hint = { text: HINTS[key], t0: this.realTime };
  }

  absHours() { return (this.day - 1) * 24 + this.gameMinutes / 60 - CONFIG.dayStartHour; }
  camp() { return this.map.base || null; }
  campDoor() { const b = this.map.base; return b ? { x: b.x + b.w / 2, y: b.y + b.d + 0.6 } : null; }
  inCampHouse() { return !!this.inside && !!this.map.base && this.inside.b === this.map.base; }
  inBaseArea(x, y, margin) { const d = this.campDoor(); if (!d) return false; if (this.inCampHouse()) return true; return Math.hypot(x - d.x, y - d.y) <= baseRadius(this) + (margin ? 2 : 0); }
  isDarkOutside() { return !!this.lightInfo && this.lightInfo.dark > 0.82 && !this.lantern.on && !this.sleeping && !this.inBaseArea(this.player.x, this.player.y); }

  // 자정: 시간이 멈추고 내일의 징조 3장
  openCards() {
    this.cardsDay = this.day;
    const ids = drawCards(this);
    // 징조는 어디서든 읽는다 (캠프는 선택 사항)
    this.cards = { ids, hidden: false, sel: null, t0: this.realTime };
    for (let i = 0; i < 3; i++) SND.burst({ type: 'highpass', freq: 1200, dur: 0.22, gain: 0.07, sweep: 3, attack: 0.03, delay: 0.2 + i * 0.35 });
    this.ui.open = null; this.search = null; this.using = null;
  }
  chooseCard(i) {
    const c = this.cards; if (!c) return;
    this.pending = c.ids[i]; this.cards = null; SND.play('cardPick');
    if (c.hidden) this.say(`…${DISASTERS[this.pending].omen}.`); else this.say(DISASTERS[this.pending].say);
    if (this.sleepAfterCard) { this.sleepAfterCard = false; this.sleeping.t = SLEEP_T.close; this.sleeping.waitCard = false; }
  }

  // 아침 06:00: 밤이 남긴 것, 정신력, 오늘의 재해, 자동 저장
  morning(skipped) {
    const ended = this.today;
    const raid = nightRaid(this, this.today);
    const lost = applyNight(this, this.today, disasterLevel(this));
    this.mind.add(-CONFIG.mindAloneNight);
    if (skipped) { this.mind.add(-CONFIG.mindSkipSleep); this.status.tired = true; }
    else this.mind.add(CONFIG.mindSleep);
    this.day++; this.collected = {};
    this.today = this.pending; this.pending = null;
    if (this.today) this.history.push({ day: this.day, id: this.today });
    applyDayStart(this);
    objectsMorning(this, ended);
    this.animals.morning();
    gatherMorning(this);
    lifeMorning(this);
    if (this.today === 'dogs') this.spawnDogDisaster();
    const st = this.mind.stage();
    if (raid) this.say(raid);
    else if (lost > 0) this.say('쥐똥. 그리고 반쯤 빈 봉지. …밤새 손님이 왔었다.');
    else if (skipped) this.say('한숨도 못 잤다. 머리가 웅웅 울린다.');
    else this.say(st === 'low' || st === 'verylow' ? '일어나야 할 이유를 하나만 찾자. 하나만.' : MORNING_LINES[this.day % MORNING_LINES.length]);
    if (this.today && DISASTERS[this.today]) { const D = DISASTERS[this.today]; this.toast(`오늘의 재난 · ${D.name} — ${D.line}`); }
    saveRun(this);
  }

  hour() { return (this.gameMinutes / 60) % 24; }
  clockText() {
    const m = Math.floor(this.gameMinutes) % (24 * 60);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  canSleep() { return this.gameMinutes >= CONFIG.sleepFromHour * 60; }
  shutterTool() { return this.bag.has('hammer') ? 'hammer' : this.bag.has('pipe') ? 'pipe' : null; }
  sfx(name, opt) { SND.play(name, opt); }
  toast(text) { dlgPush(this, text, 'info'); }
  hurt(n, why) {
    this.stats.hp = Math.max(0, this.stats.hp - n); this.status.wound = Math.max(this.status.wound, 24);
    SND.play('hurt'); this.hitFlash = 0.4; this.toast(why);
    if (!this.saidWound) { this.saidWound = true; this.say(this.mind.stage() === 'low' || this.mind.stage() === 'verylow' ? '아픈데, 아픈 것 같지가 않다.' : '윽. 바보같이.'); }
  }
  noise(x, y, r) { this.noiseAt = { x, y }; for (const a of this.animals.list) if (a.kind === 'pack' && !a.gone && Math.hypot(a.x - x, a.y - y) < r && a.state === 'wander') { a.tx = x; a.ty = y; a.wanderT = 6; a.pause = false; } }
  nearbyTrees(r) {
    const m = this.map, p = this.player;
    if (!m.trees) m.trees = m.props.filter(o => o.kind === 'tree');
    return m.trees.filter(t => Math.abs(t.x - p.x) < r && Math.abs(t.y - p.y) < r);
  }
  toolInHand() { const s = this.bag.slots[this.quick[this.quickSel]]; return s && ITEMS[s.id].cat === 'tool' ? s : null; }
  fireSources() {
    const out = this.objects.filter(o => o.kind === 'campfire' && o.lit && o.fuel > 0).map(o => ({ x: o.x, y: o.y, r: CONFIG.fireRadius }));
    if (this.status.torch > 0) out.push({ x: this.player.x, y: this.player.y, r: 3 });
    for (const o of this.objects) if (torchLit(this, o)) out.push({ x: o.x, y: o.y, r: 5 });
    return out;
  }
  nearObject(kind, r) { return this.objects.find(o => o.kind === kind && objHere(this, o) && Math.hypot(o.x - this.player.x, o.y - this.player.y) < r); }
  openStorage(o) { this.ui.container = { target: { type: 'obj', o, x: o.x, y: o.y }, items: o.items, title: '보관함', sub: '쥐로부터 안전하다', first: false }; this.ui.open = 'container'; SND.play('open'); }
  // 강가: 빈 병으로 더러운 물을 뜬다 / 밤하늘: 불 꺼진 열린 곳에서 별 보기
  envTarget() {
    const p = this.player, m = this.map;
    if (rodInHand(this) && !this.inside && waterAhead(this)) return { type: 'river', x: p.x, y: p.y - 0.5, icy: this.today === 'cold' };
    for (const [dx, dy] of [[0, 1.2], [0, -1.2], [1.2, 0], [-1.2, 0], [0, 0]]) {
      const g = m.ground[((p.y + dy) | 0) * m.W + ((p.x + dx) | 0)];
      if (g === G.WATER) return { type: 'river', x: p.x, y: p.y - 0.5, icy: this.today === 'cold' };
    }
    const L = this.lightInfo;
    if (L && L.dark > 0.6 && !this.lantern.on && !this.status.torch && this.today !== 'rain' && this.today !== 'fog' && !this.inside) { // 지붕 아래(실내)에서는 하늘이 안 보인다
      const g = m.ground[(p.y | 0) * m.W + (p.x | 0)];
      if (OPEN_SKY.has(g) && !this.fireSources().some(f => Math.hypot(f.x - p.x, f.y - p.y) < f.r + 1)) return { type: 'sky', x: p.x, y: p.y };
    }
    return null;
  }
  spawnDogDisaster() { // 굶주린 큰 무리가 한 동네를 하루 종일 돌아다닌다
    const R = makeRng((this.map.seed + this.day * 17) >>> 0), reg = R.pick(this.map.regions), lv = disasterLevel(this);
    const cx = (reg.x0 + reg.x1) / 2, cy = (reg.y0 + reg.y1) / 2;
    const pack = { id: this.animals.packs.length, x: cx, y: cy, size: 5 + lv, temp: true };
    this.animals.packs.push(pack);
    for (let k = 0; k < pack.size; k++) { let x = cx + R.range(-10, 10), y = cy + R.range(-8, 8); if (isBlocked(this.map, x, y)) { x = cx; y = cy; } this.animals.list.push(new Animal('pack', x, y, { pack: pack.id })); }
    this.toast(`멀리서 개 짖는 소리. 들개 무리가 ${reg.name} 쪽을 돌아다닌다.`);
  }
  // 캠프 옮기기 (13장): 이전 캠프에 놓은 것은 그 자리에 남는다
  moveBase(b, quiet) {
    const old = this.map.base; if (old) old.isBase = false;
    b.isBase = true; this.map.base = b;
    if (!b.state || b.state === 'shuttered') b.state = 'opened';
    const f = this.animals.friend(); if (f && !this.inside) { f.x = b.x + b.w / 2 + 1.5; f.y = b.y + b.d + 1; }
    if (quiet) return;
    SND.play('craft'); this.ui.open = null;
    this.say(old ? '이사다. 전에 지은 건 거기 두고 왔다. 누가 쓰겠지. …아니겠지.' : '오늘부터 여기가 내 집이다. 실례 좀 할게요.');
    this.showHint('camp');
  }
  say(text) { this.speech = { text, t0: this.realTime }; dlgPush(this, text, 'say'); }

  placeAt(x, y) { // 현재 위치의 장소: 동, 또는 강·다리 위면 하나강
    const m = this.map, g = m.ground[(clamp(y, 0, m.H - 1) | 0) * m.W + (clamp(x, 0, m.W - 1) | 0)];
    if (g === G.WATER || g === G.BRIDGE || g === G.BANK) return { key: 'river', name: '하나강' };
    for (const r of m.regions) if (x >= r.x0 - 6 && x < r.x1 + 6 && y >= r.y0 - 6 && y < r.y1 + 6) return { key: r.dong, name: r.name };
    return null;
  }
  placeName() { return this.currentPlace ? this.currentPlace.name : ''; }

  dropItem(id, n) {
    if (n <= 0) return;
    const p = this.player;
    let d = this.drops.find(d => dropHere(this, d) && Math.hypot(d.x - p.x, d.y - p.y) < 1);
    if (!d) { d = tagDrop(this, { x: p.x, y: p.y + 0.2, items: [] }); this.drops.push(d); }
    const e = d.items.find(e => e.id === id); if (e) e.n += n; else d.items.push({ id, n });
  }
  takeFromContainer(i) {
    const c = this.ui.container, e = c.items[i]; if (!e) return;
    const k = this.bag.add(e.id, e.n);
    if (k === 0) { this.say('가방이 터지겠다.'); return; }
    onPickup(this, e.id, k);
    e.n -= k; if (e.n <= 0) c.items.splice(i, 1); SND.play('pickup');
  }
  putIntoContainer(slot) {
    const c = this.ui.container, s = this.bag.slots[slot]; if (!s) return;
    const e = c.items.find(e => e.id === s.id);
    if (e) e.n += s.n; else { if (c.items.length >= 12) { this.say('여기엔 더 둘 자리가 없다.'); return; } c.items.push({ id: s.id, n: s.n }); }
    this.bag.slots[slot] = null;
  }
  openContainer(t) {
    const items = containerOf(this, t);
    let title, sub = null;
    if (t.type === 'drop') title = '내려놓은 물건';
    else if (t.type === 'prop') title = { car: '멈춘 차', clothesbin: '헌옷수거함', recyclebin: '분리수거함' }[t.o.kind] || t.o.label || '물건';
    else {
      const b = t.o;
      title = b.facility === 'conv' ? `편의점 ${b.brand}` : FACILITY_NAME[b.facility] || BUILDING_NAME[b.kind] || '건물';
      sub = { intact: '멀쩡하다', looted: '털린 듯하다', flooded: '물에 잠겼었다', shuttered: '셔터를 열었다' }[b.state] || null;
      if (b.state === 'looted' && !b.searched && !this.saidLooted) { this.saidLooted = true; this.say('쥐들이 나보다 부지런했다.'); }
    }
    this.ui.container = { target: t, items, title, sub, first: !t.o.searched, emptyText: t.type === 'bldg' && t.o.state === 'looted' ? '누군가… 아니, 무언가 먼저 휩쓸고 갔다.' : null };
    t.o.searched = true;
    this.ui.open = 'container'; SND.play('open');
  }

  sleep() {
    this.ui.open = null; this.sleeping = { t: 0, waitCard: false, day: this.day, from: this.gameMinutes, dream: pickDream(this) }; SND.play('sleep');
    const p = this.player; p.moving = false;
    const got = Object.entries(this.collected).filter(([id]) => ['water', 'canned', 'ramen', 'rice', 'snack'].includes(id)).map(([id, n]) => `${ITEMS[id].name} ${n}`);
    this.say(got.length ? `오늘 수확은 ${got.slice(0, 2).join(', ')}. 나쁘지 않았다.` : '오늘은 빈손. 내일은 다르겠지.');
  }
  finishSleep() {
    const hours = ((24 + CONFIG.dayStartHour) * 60 - this.gameMinutes) / 60; // 다음 날 06:00까지
    this.decay(hours, true);
    // 집 안 침대든 내가 만든 잠자리든, 잔 곳 가까이에 있으면 푹 잔다
    const p = this.player, nearMe = (o) => Math.hypot(o.x - p.x, o.y - p.y) < 4 || this.inBaseArea(o.x, o.y);
    const bed = !!this.inside || this.objects.some(o => o.kind === 'bed' && objHere(this, o) && nearMe(o));
    if (this.stats.hunger >= 30 && this.stats.thirst >= 30) this.stats.hp = Math.min(100, this.stats.hp + (bed ? CONFIG.sleepHeal : CONFIG.sleepHealNoBed));
    if (this.status.infect === 'treated') this.status.infect = false;
    if (bed || this.objects.some(o => o.kind === 'campfire' && o.lit && nearMe(o))) this.status.flu = 0;
    this.status.coldH = 0;
    this.gameMinutes = CONFIG.dayStartHour * 60;
    this.player.stamina = 100; this.status.tired = false;
    this.morning(false);
    if (this.stats.hp <= 0) this.gameOver('몸이 버티지 못했다', 'body');
  }

  // 생존 수치 감소 (게임시간 h만큼)
  decay(h, asleep) {
    const C = CONFIG, st = this.stats, sickMul = this.status.sick > 0 ? 1.5 : 1;
    st.hunger = Math.max(0, st.hunger - (asleep ? C.hungerSleep : C.hungerAwake) * h);
    st.thirst = Math.max(0, st.thirst - (asleep ? C.thirstSleep : C.thirstAwake) * h * sickMul);
    if (st.hunger <= 0) st.hp -= C.starveHp * h;
    if (st.thirst <= 0) st.hp -= C.dehydrateHp * h;
    for (const k of ['sick', 'warm']) if (this.status[k] > 0) this.status[k] = Math.max(0, this.status[k] - h);
    st.hp = Math.max(0, st.hp);
  }

  // 체온과 질병 (10장): 수치는 숨기지 않고 상태 아이콘으로
  bodyTick(h) {
    const st = this.status, p = this.player, hr = this.hour(), season = seasonOf(this.day);
    const inBase = this.inBaseArea(p.x, p.y);
    const nearFire = this.fireSources().some(f => Math.hypot(f.x - p.x, f.y - p.y) < 3);
    const warm = st.warm > 0 || nearFire || this.sleeping;
    const wet = this.today === 'rain' && !this.holding('umbrella') && !inBase && !this.inside;
    const coldAir = this.today === 'cold' || this.today === 'snow' || (season === 2 && (hr >= 18 || hr < 9)) || wet;
    if (coldAir && !warm) st.coldH += h * (this.today === 'cold' ? 1.6 : 1); else st.coldH = Math.max(0, st.coldH - h * 2);
    st.cold = st.coldH > 1;
    if (st.cold) { this.stats.hp -= CONFIG.coldHp * h; if (st.coldH > (st.vitamin > 0 ? 9 : 4) && !st.flu) { st.flu = 24; this.toast('감기에 걸린 것 같다.'); } if (!this.saidCold) { this.saidCold = true; this.say(this.mind.stage() === 'low' ? '누가 옆에 있으면 조금은 덜 추웠을 텐데.' : '손끝이 얼얼하다. 입김이 하얗다.'); } }
    const heatAir = (this.today === 'heat' && hr >= 11 && hr < 16) || (season === 0 && hr >= 12 && hr < 15 && this.today !== 'rain');
    st.hot = heatAir && p.moving && !inBase;
    if (st.hot && !this.saidHot && !this.inside) { this.saidHot = true; this.say(this.mind.stage() === 'low' ? '매미 소리만 시끄럽다. 사람 소리는 하나도 없는데.' : '아스팔트가 끓는다. 그늘이 필요해.'); }
    if (st.hot) this.stats.thirst = Math.max(0, this.stats.thirst - CONFIG.thirstAwake * 0.5 * h);
    if (st.flu > 0) st.flu = Math.max(0, st.flu - h * (warm ? 2 : 0.5));
    if (st.wound > 0) { this.stats.hp -= CONFIG.woundHp * h; st.wound -= h; if (st.wound <= 0) { st.wound = 0; if (st.clean) { st.clean = false; this.toast('상처가 아물었다.'); } else { st.infect = true; this.toast('상처가 덧났다.'); } } }
    if (st.painkill > 0) st.painkill = Math.max(0, st.painkill - h);
    if (st.vitamin > 0) st.vitamin = Math.max(0, st.vitamin - h);
    if (st.infect) this.stats.hp -= CONFIG.infectHp * h * (st.infect === 'treated' ? 0.3 : 1);
    this.stats.hp = Math.max(0, this.stats.hp);
  }
  holding(id) { const s = this.bag.slots[this.quick[this.quickSel]]; return s && s.id === id; }

  updateSound(dt) {
    const p = this.player, m = this.map;
    if (p.moving) {
      this.stepT = (this.stepT || 0) + dt;
      const stair = !this.inside && onStairs(m, p.x, p.y);
      if (this.stepT >= (p.running ? 0.3 : stair ? 0.36 : 0.42)) {
        this.stepT = 0;
        const gt = m.ground[(p.y | 0) * m.W + (p.x | 0)];
        let surface = [G.PARK, G.GRASS].includes(gt) ? 'grass' : [G.LOT, G.FIELD, G.BANK].includes(gt) ? 'soft' : 'hard';
        if (this.today === 'rain' && surface === 'hard' && Math.random() < 0.5) surface = 'water';
        if (stair) surface = 'stair';
        SND.play('step', { surface, run: p.running });
      }
    } else this.stepT = 0.3;
    if (this.search) { this.searchSndT = (this.searchSndT || 0) - dt; if (this.searchSndT <= 0) { this.searchSndT = this.search.label === '셔터 여는 중' ? 0.6 : 0.22; SND.play(this.search.label === '셔터 여는 중' ? 'shutter' : 'search'); } }
    // 환경음
    const hr = this.hour(), season = seasonOf(this.day), calm = this.today === 'calm', rain = this.today === 'rain';
    const night = hr >= 20 || hr < 5, lv = disasterLevel(this);
    // 건물 안: 방 틀이 지도 동쪽 끝(개천 가까이)에 있어서 바깥 소리를 위치로 재면 안 된다. 창 너머로 작게만
    const inn = !!this.inside, ink = inn ? 0.3 : 1;
    SND.loop('rain', rain ? (0.45 + 0.08 * lv) * ink : 0);
    SND.loop('wind', this.today === 'wind' ? (0.4 + 0.06 * lv) * ink : 0);
    SND.loop('breeze', calm || inn ? 0 : night ? 0.1 : 0.16);
    const heat = this.today === 'heat'; // 겨울 이야기라 벌레 소리는 폭염(이상 고온) 날에만
    SND.loop('cicada', heat && hr >= 9 && hr < 18 ? 0.05 * ink : 0);
    SND.loop('crickets', heat && night ? 0.04 * ink : 0);
    const rd = Math.abs(p.y - m.riverY(p.x));
    SND.loop('river', calm || inn ? 0 : clamp(1 - (rd - 15) / 45, 0, 1) * 0.22);
    musicTick(this, dt); // 배경음악 (assets/bgm)
    const mv = this.mind.v;
    SND.setMuffle(mv >= 55 ? 0 : mv >= 30 ? 0.12 : mv >= 15 ? 0.4 : 0.7);
    if (mv < 30 && Math.random() < dt * (mv < 15 ? 0.025 : 0.008)) SND.play(Math.random() < 0.6 ? 'phantomSteps' : 'phantomRadio');
  }

  gameOver(text, kind) {
    if (this.over) return;
    const prevBest = recordBest(this.day);
    storeDel(SAVE_KEY); // 부활은 없다
    this.over = { t0: this.realTime, text, kind, days: this.day, place: this.placeName() || '하나시', prevBest };
    this.ui.open = null; this.search = null; this.using = null; this.cards = null; this.sleeping = null; this.fade = 0;
  }

  update(dtRaw) {
    const dt = Math.min(dtRaw, 0.05);
    this.realTime += dt;
    this.fps = lerp(this.fps, 1 / Math.max(dtRaw, 1e-3), 0.05);
    const inp = this.input;
    // 클릭 처리: 지난 프레임에 그린 UI 영역
    for (const c of inp.clicks) {
      if (c.button !== 0) continue;
      for (let i = this.ui.regions.length - 1; i >= 0; i--) { const r = this.ui.regions[i]; if (c.x >= r.x && c.x < r.x + r.w && c.y >= r.y && c.y < r.y + r.h) { SND.play('click'); c.ui = true; r.fn(); break; } }
    }
    if (this.mode === 'title') { SND.stopAll(); SND.setMuffle(0); SND.music('end', 0.38, true); this.title.update(inp); inp.endFrame(); return; }
    if (inp.hit('F3')) this.debug = !this.debug;
    if (this.debug && inp.hit('F1')) this.timeScale = this.timeScale === 1 ? 10 : 1;
    if (this.debug && inp.hit('KeyN')) { this.newRun(randomSeed()); inp.endFrame(); return; }
    if (this.over) { SND.stopAll(); SND.music('end', 0.4, true); if (inp.hit('Enter')) this.newRun(randomSeed()); inp.endFrame(); return; }
    if (this.cards) { // 자정: 시간이 멈춘다
      for (let i = 0; i < 3; i++) if (inp.hit('Digit' + (i + 1))) { if (this.cards.sel === i) this.chooseCard(i); else this.cards.sel = i; }
      if (this.cards && inp.hit('Enter') && this.cards.sel != null) this.chooseCard(this.cards.sel);
      inp.endFrame(); return;
    }
    if (inp.hit('Escape')) { if (this.build) buildClose(this); else if (this.ui.open) this.ui.open = null; else this.paused = !this.paused; }
    if (this.paused) { inp.endFrame(); return; }
    if (this.realTime - (this.lastSave || 0) > 20) autosave(this);
    if (this.intro && (this.intro.phase === 'prologue' || this.intro.phase === 'pod')) { // 프롤로그·캡슐: E(와 넘기기 키)만 받는다
      for (const k of [...inp.pressed]) if (!['KeyE', 'Space', 'Enter'].includes(k)) inp.pressed.delete(k);
      inp.clicks.length = 0; inp.wheel = 0;
    }

    // 잠 (2026-12-11 연출): 눈이 감기고(어두워짐) → 밤하늘에 달이 지나가며 시계가 빠르게 돈다 → 동이 트며 'N일차' → 눈을 뜬다
    if (this.sleeping) {
      const sl = this.sleeping, T1 = SLEEP_T.close, T2 = T1 + SLEEP_T.night;
      sl.t += dt;
      this.fade = Math.min(1, sl.t / T1);
      // 21:00~24:00에 잠들면 자정에 잠깐 깨어 징조를 고른 뒤 다시 잠든다
      if (sl.t >= T1 && !sl.done && !sl.waitCard && this.cardsDay !== this.day && this.gameMinutes < 24 * 60) {
        this.decay((24 * 60 - this.gameMinutes) / 60, true); this.gameMinutes = 24 * 60;
        sl.waitCard = true; this.sleepAfterCard = true; this.openCards(); inp.endFrame(); return;
      }
      if (sl.t >= T1 && sl.showFrom == null) sl.showFrom = this.gameMinutes;
      if (sl.t > T2 && !sl.done) { sl.done = true; this.finishSleep(); if (this.over) { inp.endFrame(); return; } SND.play('chime'); }
      if (sl.t > T2) this.fade = Math.max(0, 1 - (sl.t - T2) / SLEEP_T.wake);
      if (sl.t > T2 + SLEEP_T.wake) { this.sleeping = null; this.fade = 0; }
      inp.endFrame(); return;
    }

    if (this.stargazing) {
      const sg = this.stargazing; sg.t += dt;
      SND.music('stars', 0.4, true);
      const gh2 = dt * 4 / CONFIG.secPerGameHour;
      this.gameMinutes += gh2 * 60; this.decay(gh2, false); this.mind.add(CONFIG.mindStars * gh2 * (sg.mind || 1));
      this.animals.update(dt * 4);
      const anyKey = inp.pressed.size > 0 || inp.clicks.length > 0;
      if ((sg.t > 1 && anyKey) || this.gameMinutes >= 24 * 60 && this.cardsDay !== this.day || this.lightInfo && this.lightInfo.dark < 0.5) { this.stargazing = null; }
      const near = this.animals.list.find(a => a.kind === 'pack' && !a.gone && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 10);
      if (near) { this.stargazing = null; this.say('…발소리. 네 발이다.'); }
      if (this.gameMinutes >= 24 * 60 && this.cardsDay !== this.day) { this.gameMinutes = 24 * 60; this.openCards(); }
      inp.endFrame(); return;
    }
    // 확대·축소
    const zl = CONFIG.zoomLevels; if (this.zoomPick == null) this.zoomPick = CONFIG.zoomDefault;
    let zi = Math.max(0, zl.indexOf(this.zoomPick));
    if (!this.ui.open) {
      if (inp.wheel > 0 || inp.hit('BracketLeft')) zi = Math.max(0, zi - 1);
      if (inp.wheel < 0 || inp.hit('BracketRight')) zi = Math.min(zl.length - 1, zi + 1);
    }
    this.zoomPick = zl[zi];
    // 계단에서는 카메라가 물러나 아래 동네가 내려다보인다 (천천히 바뀐다)
    const stairNow = !this.inside && onStairs(this.map, this.player.x, this.player.y);
    if (stairNow && stairNow.main && !this.saidStairs && !introActive(this)) { this.saidStairs = true; this.say('동네가 한눈에 보인다. 불 켜진 창이… 하나도 없다.'); }
    const wantZoom = this.onTower || this.roofView ? 0.3 : stairNow ? Math.min(this.zoomPick, 0.625) : this.zoomPick;
    this.cam.zoom = Math.abs(this.cam.zoom - wantZoom) < 0.004 ? wantZoom : lerp(this.cam.zoom, wantZoom, 1 - Math.exp(-dt * 2.4));
    this.stairLook = lerp(this.stairLook || 0, stairNow ? 5 : 0, 1 - Math.exp(-dt * 2));

    // 시간 (창이 열려 있어도 흐른다)
    const gh = introTimeFrozen(this) ? 0 : dt * this.timeScale / CONFIG.secPerGameHour;
    const before = this.gameMinutes;
    this.gameMinutes += gh * 60;
    if (before < 24 * 60 && this.gameMinutes >= 24 * 60 && this.cardsDay !== this.day) { this.gameMinutes = 24 * 60; this.openCards(); }
    if (this.gameMinutes >= (24 + CONFIG.dayStartHour) * 60) { // 잠들지 못하고 06:00을 넘김
      this.gameMinutes -= 24 * 60; this.morning(true);
    }
    this.decay(gh, false);
    this.mind.tick(gh); this.mind.update(dt);
    this.bodyTick(gh);
    buildTick(this, gh);
    disaster2Tick(this, gh, dt);
    for (const o of this.objects) if (o.kind === 'campfire' && o.lit) {
      o.fuel -= gh; if (o.fuel <= 0) { o.fuel = 0; o.lit = false; }
      if (o.boil > 0 && o.lit) { o.boilT = (o.boilT || 0) + gh; if (o.boilT >= CONFIG.boilHours) { o.boilT = 0; o.boil--; if (!this.bag.add('water', 1)) this.dropItem('water', 1); this.toast('물이 다 끓었다. 깨끗한 물 1병.'); } }
      if (this.today === 'rain' && o.lit && !underShelter(this, o.x, o.y) && Math.random() < gh * 0.5) { o.lit = false; this.toast('비 때문에 모닥불이 꺼졌다.'); }
    }
    if (this.today === 'rain') for (const o of this.objects) if (o.kind === 'collector') { o.acc = (o.acc || 0) + gh; if (o.acc >= 2) { o.acc = 0; o.water = Math.min(6, o.water + 1); } }
    if (this.status.torch > 0) { this.status.torch -= gh; if (this.today === 'rain' || this.today === 'wind') { this.status.torch = 0; this.toast('횃불이 꺼졌다.'); } }
    if (this.stats.hp <= 0) this.gameOver('몸이 버티지 못했다', 'body');
    else if (this.mind.v <= 0) this.gameOver('깊은 잠에 빠져 다시 깨어나지 못했다', 'mind');
    if (inp.hit('KeyQ')) this.mind.onQ();
    // 사람의 흔적 근처: 혼잣말 (같은 종류는 한 번씩, 정신력이 낮으면 다른 말)
    this.tracesSeen = this.tracesSeen || {};
    for (const pr of this.nearbyProps) if (pr.trace && !pr.seen && Math.hypot(pr.x + pr.w / 2 - this.player.x, pr.y + pr.h - this.player.y) < 2.6) {
      pr.seen = true; const n = (this.tracesSeen[pr.kind] = (this.tracesSeen[pr.kind] || 0) + 1);
      const L = TRACE_LINES[pr.kind]; if (L) this.say(L[(n - 1) % L.length]);
    }
    // 막힌 터널과 다리 앞에서 (도시 밖으로 나갈 수 없는 이유)
    if (!this.saidTunnel && this.map.tunnels.some(t => Math.hypot(t.x - this.player.x, t.y - this.player.y) < 12)) { this.saidTunnel = true; this.say('막혔다. 도시 밖으로는 못 나간다.'); }
    if (!this.saidBridge && this.map.bridges.some(b => b.blocked && Math.abs(b.x - this.player.x) < 8 && Math.abs((b.y0 + b.y1) / 2 - this.player.y) < 20)) { this.saidBridge = true; this.say('다리 위가 불탄 차로 꽉 찼다. 다들 저기로 도망치려 했구나.'); }
    // 첫날 안내: 해 질 녘에 캠프로
    const hr = this.hour();
    if (hr >= 17.5 && hr < 24 && !this.hintsShown.has('dusk')) { this.showHint('dusk'); if (!this.inBaseArea(this.player.x, this.player.y)) this.say(this.camp() ? '해가 진다. 캠프로 돌아가자.' : '해가 진다. 문 잠기는 데가 필요해.'); }
    if (this.day === 1 && hr >= 8 && !this.hintsShown.has('search')) this.showHint('search');

    // 랜턴 (F): 건전지 1개로 16게임시간
    if (inp.hit('KeyF') && !this.lantern.have) this.say('주머니가 비었다. 불빛이 없다.');
    else if (inp.hit('KeyF')) {
      SND.play('lantern');
      if (this.lantern.on) this.lantern.on = false;
      else if (this.lantern.charge > 0 || this.lantern.spare > 0) this.lantern.on = true;
      else this.say('딸깍. …건전지가 죽었다.');
    }
    // 밝을 때 바깥에서는 손전등을 저절로 끈다 (건전지를 아끼게). 처음 한 번은 혼잣말로 알려 준다
    if (this.lantern.on && !this.inside && !inLab(this) && this.lightInfo && this.lightInfo.dark < 0.25) {
      this.lantern.on = false; SND.play('lantern');
      if (!this.saidLanternDay) { this.saidLanternDay = true; this.say('밝은데 켜 둘 건 없지. 건전지는 귀하다.'); }
    }
    if (this.lantern.on) {
      this.lantern.charge -= gh;
      if (this.lantern.charge < CONFIG.lanternHours * 0.1 && !this.saidBattery) { this.saidBattery = true; this.say('불빛이 깜빡인다. 조금만 더 버텨 줘.'); }
      if (this.lantern.charge <= 0) {
        if (this.lantern.spare > 0) { this.lantern.spare--; this.lantern.charge = CONFIG.lanternHours; this.saidBattery = false; }
        else { this.lantern.charge = 0; this.lantern.on = false; }
      }
    }

    // 가방(Tab), 퀵슬롯(1~5), 소비품 사용(마우스 오른쪽)
    if (inp.hit('Tab')) this.ui.open = this.ui.open === 'bag' ? null : (this.ui.open ? null : 'bag');
    if (inp.hit('KeyH')) { this.settings.keyCard = this.settings.keyCard === false; }
    if (inp.hit('KeyM')) this.ui.open = this.ui.open === 'map' ? null : 'map';
    if (inp.hit('KeyB') && !introActive(this)) buildToggle(this);
    const buildUsed = buildUpdate(this, inp);
    if (this.roofView) for (let i = 0; i < 3; i++) if (inp.hit('Digit' + (i + 1))) roofUse(this, i); // 옥상: 숫자 키는 옥상 살림
    for (let i = 0; i < 5; i++) if (!this.build && !this.roofView && inp.hit('Digit' + (i + 1))) {
      if (this.ui.open === 'bag' && (this.ui.bagHover != null || this.ui.bagSel != null)) {
        const slot = this.ui.bagHover != null ? this.ui.bagHover : this.ui.bagSel;
        const prev = this.quick.indexOf(slot); if (prev >= 0) this.quick[prev] = null;
        this.quick[i] = slot;
      } else this.quickSel = i;
    }
    this.ui.bagHover = null;
    // 마우스 왼쪽: 손에 든 도구 사용 (위협). 스태미나를 쓴다
    this.swingCool -= dt; this.swingFx = Math.max(0, this.swingFx - dt);
    for (const c of inp.clicks) if (c.button === 0 && !this.build && !buildUsed && !this.ui.open && !c.ui && this.swingCool <= 0) {
      { const qs = this.quick[this.quickSel], it = qs != null && this.bag.slots[qs] && ITEMS[this.bag.slots[qs].id];
        if (it && it.cat !== 'tool' && it.use) { startUse(this, qs); this.swingCool = 0.35; continue; } } // 손에 든 게 먹을 것·약이면 바로 쓴다
      if (this.player.stamina < CONFIG.swingStamina) { this.say('팔이 안 올라간다.'); break; }
      this.swingCool = 0.45; this.swingFx = 0.22; this.player.stamina -= CONFIG.swingStamina; SND.play('swing');
      aimSwing(this, c); this.player.swingFx = this.swingFx; // 마우스 쪽으로 돌아서 휘두른다. 휘두르는 동안 그 방향으로 고정
      const tool = this.toolInHand();
      const hitAnimal = this.animals.swing();
      if (!hitAnimal) { if (!swingAtTree(this, tool)) swingAtFurniture(this, tool); continue; }
      this.shake = Math.max(this.shake || 0, 0.06); // 맞았다는 손맛
      if (tool) {
        wearTool(this, tool);
      }
    }
    for (const c of inp.clicks) if (c.button === 2 && !this.ui.open && !this.build && !buildUsed) {
      const slot = this.quick[this.quickSel];
      if (slot != null && this.bag.slots[slot]) startUse(this, slot); else this.say('손에 든 게 없다.');
    }

    // 이동 (창을 열어도 움직일 수 있다. 뒤지는 중에 움직이면 취소)
    const p = this.player;
    const introLock = introUpdate(this, dt) || tutLock(this, dt);
    // 경계 자세: 가까이서 노려보는 들개가 있으면 그쪽을 본 채 천천히 걷는다
    const watcher = this.inside ? null : this.animals.list.find(a => a.kind === 'pack' && !a.gone && a.alpha > 0.5 && (a.state === 'alert' || a.state === 'threat') && Math.hypot(a.x - p.x, a.y - p.y) < CONFIG.dogDetect * 1.3);
    p.faceTo = null; // 들개 쪽으로 몸이 고정되던 경계 자세는 없앴다 (이상한 뒷걸음 무빙)
    if (watcher) this.showHint('dogs');
    if (introLock) p.moving = false; else p.update(dt, inp, this.map);
    const pk = this.status.painkill > 0;
    const stCap = this.status.tired ? 60 : (this.status.infect === true && !pk) ? 70 : 100;
    p.stamina = Math.min(p.stamina, stCap);
    const regenMul = ((this.status.flu > 0 && !pk) || this.status.hot) ? 0.5 : 1;
    if (p.running) p.stamina = Math.max(0, p.stamina - CONFIG.runStamina * dt);
    else p.stamina = Math.min(stCap, p.stamina + (p.moving ? 3 : 8) * dt * regenMul);
    interiorUpdate(this, dt);
    dlgUpdate(this);
    wildUpdate(this, dt);
    tutUpdate(this);
    if (!inLab(this) && !this.inside) this.minimap.reveal(p.x, p.y);
    this.nearbyProps = this.renderer.propsNear(p.x, p.y, 4);

    // 상호작용
    if (this.search) {
      if (p.moving) { this.search = null; }
      else {
        this.search.t += dt;
        if (this.search.t >= this.search.dur) {
          const t = this.search.target; this.search = null;
          if (t.type === 'bldg' && t.o.state === 'shuttered') { t.o.state = 'opened'; this.noise(p.x, p.y, 35); SND.play('slam'); this.say('…쾅. 너무 컸다. 누가 들었을까.'); }
          if (t.type === 'labpry') labPryDone(this);
          else if (t.type === 'pry') pryDone(this, t);
          else if (t.type === 'bldg' && this.map.rooms) enterBuilding(this, t.o, t.door);
          else if (t.type === 'prop' || t.type === 'bldg') { t.o.searched = true; spillLoot(this, t); }
          else this.openContainer(t);
        }
      }
    }
    this.target = this.search ? this.search.target : (findInteractable(this) || this.envTarget());
    if (!this.search) { const cat = catTarget(this); if (cat && (!this.target || this.target.type === 'river' || this.target.type === 'sky')) this.target = { type: 'cat', o: cat, x: cat.x, y: cat.y - 0.3 }; }
    if (this.crafting) { this.crafting.t += dt; if (this.crafting.t >= this.crafting.dur) { finishCraft(this, this.crafting.r); this.crafting = null; } }
    if (this.ui.open === 'container') {
      const t = this.ui.container.target;
      if (Math.hypot(p.x - t.x, p.y - t.y) > 3.2) this.ui.open = null;
      if (t.type === 'drop' && !t.o.items.length) this.drops = this.drops.filter(d => d.items.length);
    }
    const dogNear = this.animals.list.find(a => (a.kind === 'lone' || a.kind === 'friend') && !a.gone && Math.hypot(a.x - p.x, a.y - p.y) < (a.kind === 'lone' ? 6 : 2.4));
    const tg = this.target, dogFirst = dogNear && (!tg || tg.type === 'river' || tg.type === 'sky' || Math.hypot(dogNear.x - p.x, dogNear.y - p.y) < Math.hypot(tg.x - p.x, tg.y - p.y) - 0.5);
    this.dogTarget = dogFirst ? dogNear : null; // 문·물건이 더 가까우면 그쪽이 먼저 (개에게 밥을 잘못 주지 않게)
    if (inp.hit('KeyE') && !introLock) {
      if (this.ui.open === 'container') this.ui.open = null;
      else if (this.roofView) { if (this.roofView.t > 0.3) roofEnd(this); }
      else if (this.fishing) fishingPress(this);
      else if (this.onTower && !(this.target && this.target.type === 'obj' && this.target.o === this.onTower.o)) leaveTower(this);
    else if (this.sitting && !(this.target && this.target.type === 'obj' && this.target.o === this.sitting.o)) standUp(this);
      else if (this.target && this.target.type === 'river' && rodInHand(this) && !this.target.icy) startFishing(this);
      else if (this.target && this.target.type === 'prop' && this.target.o.act === 'read') this.say(this.target.o.text);
      else if (this.target && this.target.type === 'prop' && this.target.o.act === 'roomexit') leaveRoom(this);
      else if (this.target && this.target.type === 'prop' && this.target.o.act === 'roomlink') useRoomLink(this, this.target.o);
      else if (this.target && this.target.type === 'prop' && this.target.o.act) introAct(this, this.target.o);
      else if (this.dogTarget && !this.search) this.animals.interact(this.dogTarget);
      else if (!this.search && this.target) {
        const t = this.target, label = interactLabel(this, t);
        if (t.type === 'obj') useObject(this, t.o);
        else if (t.type === 'river') { if (t.icy) this.say('강이 얼어 물을 뜰 수 없다.'); else if (this.bag.takeId('bottle', 1)) { this.bag.add('dirty', 1); SND.play('drink'); this.toast('강물을 떴다. 끓여야 마실 수 있다.'); } else this.say('맨손으론 못 뜬다. 병이 필요해.'); }
        else if (t.type === 'sky') { const sky = nightSky(this); this.stargazing = { t: 0, mind: sky.mind }; this.say(skyLine(this)); }
        else if (t.type === 'drop') pickDrop(this, t.o);
        else if (t.type === 'cat') feedCat(this, t.o);
        else if (t.type === 'prop' && t.o.searched && !t.o.act) this.say('여긴 이미 털었다.');
        else if (label === '잠자기') this.sleep();
        else if (label === '여기를 캠프로 삼기') { if (this.camp() && !this.ui.confirmCamp) { this.ui.confirmCamp = this.realTime; { this.say('여기로 옮길까…'); this.toast('캠프를 이 집으로 옮기려면 한 번 더 E.'); }; } else { this.ui.confirmCamp = null; this.moveBase(this.inside.b); } }
        else if (label.startsWith('침대')) this.say('아직 해가 있다. 눕기엔 아깝다.');
        else if (label.startsWith('셔터가')) { this.say('셔터가 내려져 있다. 꿈쩍도 안 한다.'); this.toast('쇠파이프나 망치가 있으면 셔터를 비틀어 열 수 있다.'); }
        else if (label.startsWith('들어가기') || label === '캠프로 들어가기') enterBuilding(this, t.o, t.door);
        else {
          let dur = searchDuration(t);
          if (t.type === 'bldg' && t.o.state === 'shuttered') dur = this.shutterTool() === 'hammer' ? CONFIG.shutterHammer : CONFIG.shutterPipe;
          if (dur <= 0) this.openContainer(t);
          else { this.search = { target: t, t: 0, dur, label: label === '셔터 열기' ? '셔터 여는 중' : '뒤지는 중' }; this.ui.open = null; }
        }
      }
    }
    if (this.drops.length) this.drops = this.drops.filter(d => d.items.length || (this.ui.container && this.ui.container.target.o === d));

    gatherUpdate(this, dt);
    lifeUpdate(this, dt);
    this.animals.update(dt); this.player.swingFx = this.swingFx; { const ht = this.toolInHand(); this.player.heldTool = ht ? ht.id : null; }
    tickUse(this, dt);
    // 불에 닿으면 덴다: 피가 깎이고 한 발 밀려난다
    this.burnCool = Math.max(0, (this.burnCool || 0) - dt);
    for (const o of this.objects) if (o.kind === 'campfire' && o.lit && o.fuel > 0 && objHere(this, o)) {
      const dx = p.x - o.x, dy = p.y - (o.y - 0.15), d = Math.hypot(dx, dy);
      if (d < 0.5 && this.burnCool <= 0) {
        this.burnCool = 0.8; this.hurt(7, '앗, 뜨거워! 불에 데었다.'); this.shake = Math.max(this.shake || 0, 0.25);
        const ux = d > 0.01 ? dx / d : 0, uy = d > 0.01 ? dy / d : 1;
        for (const k of [0.75, 0.6]) { const nx = o.x + ux * k, ny = o.y - 0.15 + uy * k; if (!p.collides(this.map, nx, ny)) { p.x = nx; p.y = ny; break; } }
      }
    }
    p.action = this.search ? 'search' : this.using ? (SPRITES.player && SPRITES.player.meta.anims.eat ? 'eat' : null) : null; p.actT = (this.search || this.using) ? (p.actT || 0) + dt : 0;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    // 소리: 발소리, 뒤지는 소리, 환경음, 정신력에 따른 먹먹함과 환청
    this.updateSound(dt);

    // 카메라: 살짝 늦게 따라오고, 맵 밖을 비추지 않는다
    const k = 1 - Math.exp(-dt / CONFIG.camLag);
    const IR = !this.roofView && this.inside && this.inside.room; // 집 안: 방 가운데를 비춘다 (작은 방이 잘리지 않게)
    const RV = this.roofView, ctx0 = RV ? RV.x : IR ? (IR.x0 + IR.x1) / 2 : p.x, cty0 = RV ? RV.y : IR ? (IR.y0 + IR.y1) / 2 - 0.6 : p.y - 0.9 + (this.stairLook || 0);
    this.cam.x = lerp(this.cam.x, ctx0, k); this.cam.y = lerp(this.cam.y, cty0, k);
    const P = CONFIG.ppm * this.cam.zoom, hw = CONFIG.viewW / 2 / P, hh = CONFIG.viewH / 2 / P;
    this.cam.x = clamp(this.cam.x, hw, this.map.W - hw); this.cam.y = clamp(this.cam.y, inLab(this) ? -hh : hh, this.map.H - hh); // 연구소 복도는 지도 맨 위에 붙어 있다: 위로 더 볼 수 있게 (바깥은 새까맣다)
    introCamera(this); tutCamera(this);
    if (this.shake > 0) { this.shake -= dt; this.cam.x += (Math.random() - 0.5) * 0.35 * this.shake / 0.5; this.cam.y += (Math.random() - 0.5) * 0.35 * this.shake / 0.5; }

    // 동 진입 배너 (경계에서 왔다 갔다 해도 연달아 뜨지 않게)
    const place = this.placeAt(p.x, p.y);
    if (place && !introActive(this) && (!this.currentPlace || place.key !== this.currentPlace.key)) {
      const first = !this.currentPlace;
      this.currentPlace = place;
      if (first || this.realTime - this.hud.lastBannerAt >= CONFIG.bannerMinGap) {
        this.hud.showBanner(place.name, place.key === 'river' ? '' : '인구 0명', this.realTime);
      }
      if (place.key !== 'river' && !this.visitedDongs.has(place.key)) { if (this.visitedDongs.size) this.say(PLACE_FIRST[place.key] || '처음 와 보는 동네다.'); this.visitedDongs.add(place.key); }
    }
    inp.endFrame();
  }

  render() {
    const g = this.wctx;
    if (this.mode === 'title') { this.ui.regions = []; this.uctx.save(); this.uctx.scale(this.uiCanvas.width / 1920, this.uiCanvas.height / 1080); this.title.draw(this.uctx, g, this.realTime); this.uctx.restore(); return; }
    g.fillStyle = '#283224'; g.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    const extras = this.drops.filter(d => dropHere(this, d)).map(d => ({ y: d.y - 0.2, h: 0.2, draw: (ctx, sx, sy, P) => drawLootDrop(ctx, d, sx, sy, P, this) }));
    for (const d of this.animals.drawables()) extras.push(d);
    for (const d of wildDrawables(this)) extras.push(d);
    if (this.roofView) { // 옥상에 선 주인공: 건물 그림 바로 다음에 그린다 (지붕 위에 보이게)
      const RV = this.roofView, pl = this.player;
      for (const d of roofFeatDrawables(this)) extras.push(d);
      extras.push({ y: RV.b.y + RV.b.d + 0.01, h: 0.01, draw: (ctx, sx, sy, P) => { drawSprite(ctx, 'player', pl.dir === 'north' ? 'north' : 'south', 'idle', 0, sx(RV.x), sy(RV.y), P / CONFIG.ppm); } });
    }
    for (const o of this.objects) if (objHere(this, o)) extras.push({ y: o.y - 0.3, h: 0.3, draw: (ctx, sx, sy, P) => drawObject(ctx, o, sx, sy, P, this) });
    // 아래 고정 띠가 화면 아래를 가리므로, 남은 화면 가운데에 캐릭터가 오게 살짝 내려 본다
    const barOff = uiStyle(this) === 'bar' && !(this.intro && this.intro.phase === 'title') ? (BOTTOM_BAR_H / 2) * (CONFIG.viewH / 1080) / (CONFIG.ppm * this.cam.zoom) : 0;
    this.map.showBaseR = !!this.build && !this.inside;
    const view = this.renderer.draw(g, barOff ? { ...this.cam, y: this.cam.y + barOff } : this.cam, this.player, extras);
    const lights = [];
    if (this.lantern.on) lights.push({ x: this.player.x, y: this.player.y - 0.9, r: CONFIG.lanternRadius * this.weather.lightMul(this.today), flicker: this.lantern.charge < CONFIG.lanternHours * 0.1 });
    if (this.map.base && !this.inside) { const b = this.map.base; lights.push({ x: b.x + b.w / 2 + 0.9, y: b.y + b.d + 0.2, r: 2.6, flicker: true }); } // 캠프 현관 촛불
    for (const o of this.objects) if (torchLit(this, o)) lights.push({ x: o.x, y: o.y - 1.9, r: 4.5, flicker: true });
    for (const o of this.objects) if (o.kind === 'campfire' && o.lit && o.fuel > 0 && objHere(this, o)) lights.push({ x: o.x, y: o.y - 0.4, r: CONFIG.fireRadius, flicker: true });
    if (this.status.candle > 0) lights.push({ x: this.player.x + 0.3, y: this.player.y - 1, r: 2.4, flicker: true });
    if (this.status.torch > 0) lights.push({ x: this.player.x + 0.4, y: this.player.y - 1.2, r: CONFIG.torchRadius, flicker: true });
    introLights(this, lights);
    VINE_LEVEL = Math.min(0.5, (this.day - 1) * 0.025);
    const L = lightAt(this.hour());
    const dtR = Math.min(0.05, this.realTime - (this.lastRenderT || this.realTime)); this.lastRenderT = this.realTime;
    if (!this.inside || this.roofView) this.weather.draw(g, this.today, disasterLevel(this), view, this.player, dtR, L.dark);
    if (!this.inside || this.roofView) disaster2Draw(this, g, view, dtR);
    const m = this.map, OPEN = this.today === 'rain' || this.today === 'fog' ? new Set() : OPEN_SKY; // 흐린 날은 별이 안 보인다
    const openSky = (sx, sy) => {
      const wx = view.left + sx / view.P, wy = view.top + sy / view.P + 4; // 지붕 아래가 아닌, 하늘이 트인 땅
      if (wx < 0 || wy < 0 || wx >= m.W || wy >= m.H) return false;
      return OPEN.has(m.ground[(wy | 0) * m.W + (wx | 0)]) && !isBlocked(m, wx, wy);
    };
    this.lightInfo = this.light.draw(g, inLab(this) ? 0 : this.hour(), lights, view, this.realTime, openSky);
    interiorDrawWorld(this, g, view);
    introDrawWorld(this, g, view);
    buildDrawWorld(this, g, view);
    lifeDrawWorld(this, g, view);
    const season = seasonOf(this.day);
    if (season === 1) { g.fillStyle = 'rgba(170,110,50,0.07)'; g.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH); }
    if (season === 2) { g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,0.25)'; g.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(150,170,200,0.08)'; g.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH); }
    this.mind.drawWorld(g, view, this.realTime, dtR);
    this.view = view;
    if (!(this.intro && this.intro.phase === 'title')) this.hud.draw(this.uctx);
    else { this.uctx.clearRect(0, 0, this.uiCanvas.width, this.uiCanvas.height); this.ui.regions = []; }
    this.uctx.save(); this.uctx.scale(this.uiCanvas.width / 1920, this.uiCanvas.height / 1080); introDrawUI(this, this.uctx); buildDrawUI(this, this.uctx); roofDrawUI(this, this.uctx); this.uctx.restore();
  }
}

// 개발용: 브라우저 콘솔에서 game.debugMind = true 로 정신력 값 보기
let VINE_LEVEL = 0; // 날이 갈수록 벽의 덩굴이 짙어진다
const SLEEP_T = { close: 1.4, night: 3.8, wake: 1.8 }; // 잠 연출 길이(실제 초)
const DREAMS = {
  good: ['꿈에서 누가 밥 먹으라고 불렀다.', '바다 꿈을 꿨다. 파도 소리가 아직 귀에 남아 있다.', '아무 꿈도 꾸지 않았다. 그게 좋았다.'],
  normal: ['꿈속의 연구소는 불이 환했다.', '누군가 문을 두드리는 꿈.', '지하철을 타는 꿈. 사람이 가득했다.'],
  low: ['꿈에서도 혼자였다.', '이름을 부르는 소리. 대답하려는데 목소리가 안 나온다.', '복도가 끝나지 않는 꿈.'],
  verylow: ['깨고 싶지 않은 꿈이었다.', '…꿈이었나, 이게.', '눈을 감아도 감은 것 같지가 않다.'],
};
function pickDream(game) { const L = DREAMS[game.mind.stage()] || DREAMS.normal; return L[(game.day * 7 + Math.floor(game.mind.v)) % L.length]; }
// 잠 화면 (HUD 맨 위, 1920x1080 기준)
function drawSleepScreen(game, g) {
  const sl = game.sleeping; if (!sl || game.cards) return;
  const T1 = SLEEP_T.close, T2 = T1 + SLEEP_T.night, t = sl.t, now = game.realTime;
  // 눈이 감기는 동안: 주인공 위로 z z z
  if (t < T1 && game.view) {
    const v = game.view, k2 = 1920 / CONFIG.viewW, px = (game.player.x - v.left) * v.P * k2, py = (game.player.y - v.top) * v.P * k2 - 150;
    g.save(); g.fillStyle = '#e8e2d0'; g.textAlign = 'center';
    for (let i = 0; i < 3; i++) { const q = (t * 0.8 + i / 3) % 1; g.globalAlpha = Math.sin(q * Math.PI) * (1 - t / T1 * 0.6); g.font = `700 ${22 + i * 8}px ${UI_FONT_TITLE}`; g.fillText('z', px + 20 + q * 40 + i * 6, py - q * 70); }
    g.restore(); return;
  }
  if (t <= T2 + 0.01) { // 밤하늘
    const a = clamp((t - T1) / 0.5, 0, 1) * clamp((T2 + 0.6 - t) / 0.6, 0, 1), k = smooth((t - T1) / SLEEP_T.night);
    g.save(); g.globalAlpha = a;
    const sky = g.createLinearGradient(0, 0, 0, 1080);
    sky.addColorStop(0, lerpColor('#070b18', '#3a3c5e', k * k)); sky.addColorStop(1, lerpColor('#141a30', '#c98a5e', k * k * k));
    g.fillStyle = sky; g.fillRect(0, 0, 1920, 1080);
    for (let i = 0; i < 140; i++) { const x = hash2(i, 1, 3) * 1920, y = hash2(i, 2, 3) * 760, tw = 0.5 + 0.5 * Math.sin(now * (1 + hash2(i, 3, 3) * 3) + i); g.fillStyle = `rgba(240,236,220,${(0.25 + tw * 0.6) * (1 - k * 0.8)})`; const r = hash2(i, 4, 3) < 0.1 ? 3 : 2; g.fillRect(x, y, r, r); }
    const mx = lerp(260, 1660, k), my = 620 - Math.sin(k * Math.PI) * 420; // 달이 하늘을 가로지른다
    const glow = g.createRadialGradient(mx, my, 10, mx, my, 160); glow.addColorStop(0, 'rgba(240,232,200,0.35)'); glow.addColorStop(1, 'rgba(240,232,200,0)'); g.fillStyle = glow; g.fillRect(mx - 160, my - 160, 320, 320);
    if (!drawSleepScreen.moon) { const c = document.createElement('canvas'); c.width = c.height = 100; const q = c.getContext('2d'); q.fillStyle = '#efe6c8'; q.beginPath(); q.arc(50, 50, 46, 0, 6.283); q.fill(); q.globalCompositeOperation = 'destination-out'; q.beginPath(); q.arc(68, 40, 42, 0, 6.283); q.fill(); drawSleepScreen.moon = c; } // 초승달 (오려 낸 부분은 하늘이 비친다)
    g.drawImage(drawSleepScreen.moon, mx - 50, my - 50);
    // 도시 실루엣 (불 꺼진 건물들 + 송신탑)
    g.fillStyle = '#05070d';
    for (let i = 0, x = 0; x < 1920; i++) { const w = 60 + hash2(i, 7, 9) * 120, h = 90 + hash2(i, 8, 9) * 220; g.fillRect(x, 1080 - h, w - 6, h); x += w; }
    g.fillRect(1380, 640, 14, 440); g.fillRect(1362, 700, 50, 30); g.beginPath(); g.moveTo(1387, 520); g.lineTo(1383, 640); g.lineTo(1391, 640); g.fill();
    // 시계: 잠든 시각에서 06:00까지 빠르게
    const m = lerp(sl.showFrom != null ? sl.showFrom : sl.from, (24 + CONFIG.dayStartHour) * 60, k) % (24 * 60);
    const hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(Math.floor(m % 60 / 10) * 10).padStart(2, '0');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 12;
    g.fillStyle = 'rgba(232,226,208,0.75)'; g.font = `400 26px ${UI_FONT_TITLE}`; g.fillText(`${sl.day}일차 밤`, 960, 330);
    g.fillStyle = '#efe8d6'; g.font = `300 96px ${UI_FONT_TITLE}`; g.fillText(`${hh}:${mm}`, 960, 420);
    for (let i = 0; i < 3; i++) { const q = (now * 0.35 + i / 3) % 1; g.globalAlpha = a * Math.sin(q * Math.PI) * 0.8; g.font = `700 ${26 + i * 10}px ${UI_FONT_TITLE}`; g.fillText('z', 1060 + q * 60 + i * 14, 470 - q * 90); }
    g.globalAlpha = a * clamp((t - T1 - 1) / 0.8, 0, 1); g.fillStyle = 'rgba(232,226,208,0.8)'; g.font = `italic 400 24px ${UI_FONT_BODY}`; g.fillText(sl.dream, 960, 540);
    g.restore(); return;
  }
  // 동틀 녘: 'N일차'가 떴다가 화면이 밝아진다
  const w = t - T2, a = 1 - smooth(w / SLEEP_T.wake);
  g.save(); g.globalAlpha = a; const sky = g.createLinearGradient(0, 0, 0, 1080); sky.addColorStop(0, '#9fb3c8'); sky.addColorStop(1, '#f1c48a'); g.fillStyle = sky; g.fillRect(0, 0, 1920, 1080);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a2620'; g.font = `400 24px ${UI_FONT_TITLE}`; g.fillText('아침 06:00', 960, 440);
  g.font = `300 92px ${UI_FONT_TITLE}`; g.fillText(`${game.day}일차`, 960, 520);
  const D = game.today && DISASTERS[game.today];
  if (D) { // 어젯밤 고른 재해가 오늘 무엇을 바꾸는지 (핵심 규칙이 눈에 보이게)
    g.fillStyle = '#7a2a1a'; g.font = `700 34px ${UI_FONT_TITLE}`; g.fillText(`오늘의 재난 · ${D.name}`, 960, 620);
    g.fillStyle = '#2a2620'; g.font = `400 24px ${UI_FONT_BODY}`; g.fillText(D.line, 960, 668);
  }
  g.restore();
}
function lerpColor(a, b, k) { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], clamp(k, 0, 1)))).join(',')})`; }
const MORNING_LINES = ['…아침이다. 살아 있다.', '새소리. 그거 하나는 여전하네.', '눈 떴다. 오늘 할 일부터.', '아침 공기가 차다. 정신이 든다.', '또 아침. 다행이다, 아마도.'];
const PLACE_FIRST = { bital: '비탈길에 집들이 다닥다닥. 다들 이 계단을 매일 오르내렸겠지.', villachon: '빌라촌. 베란다마다 빨래가 그대로 걸려 있다.', sijang: '시장이다. 천막 아래 좌판이 그대로다. 냄새는… 상상에 맡기자.', jungang: '중앙대로. 차선이 이렇게 넓었나. 차가 없으니 바다 같다.', danji: '아파트 단지. 베란다마다 빨래가 그대로다. 수천 명이 살던 곳인데, 놀이터 그네만 삐걱인다.', gaecheon: '물소리. 개천이 아직 흐른다.', gongwon: '강이다. 강변북로 아래로 나오니 한강공원. 농구 골대 그물이 바람에 흔들린다.', jutaek: '단독주택 골목. 대문마다 우유 투입구가 있다. 아무도 우유를 꺼내지 않았다.', hakgyo: '학교 앞. 문방구 셔터에 "개학 연기" 종이가 붙어 있다.', sangga: '이촌로. 약국, 편의점, 빵집… 간판 불만 꺼졌지 다 그대로다.', gangbyeon: '강변 아파트. 동 번호가 하나같이 커다랗다. 몇 동에 살았더라, 하는 사람이 없다.', haneulsan: '산 냄새. 저 위가 내가 나온 곳이다.' };
const TRACE_LINES = {
  trace_table: ['식탁 위에 숟가락이 그대로 놓여 있다.', '이 집 사람들은 저녁을 먹다 말았구나.'],
  trace_laundry: ['빨래가 그대로 걸려 있다. 바랬다.', '누군가 걷으러 올 줄 알았겠지.'],
  trace_toy: ['아이 세발자전거다.', '…주인은 어디 갔을까.'],
  trace_photo: ['사진 속 사람들은 아직 웃고 있다.', '시계가 멈춰 있다. 그날 그 시간에.'],
};
const HINTS = {
  fish: '찌가 잠기고 ! 가 뜨면 바로 E. 기다리는 동안 움직이면 줄을 걷는다. 날생선은 하루가 지나면 상한다 — 굽거나(모닥불) 건조대에 말리자.',
  dogs: '들개가 노려본다. 뛰면 끝까지 쫓아온다. 걸어서 천천히 멀어지면 물러선다. 다가오면 휘둘러 쫓아낸다.',
  axe: '도끼를 숫자키로 손에 들고 나무 앞에서 왼쪽 클릭 = 찍기. 손도끼는 닳는다. 찍는 소리는 들개를 부른다.',
  axecraft: '맨손으로는 하루 한 번 가지만 꺾인다. 나무 2 + 고철 2로 손도끼를 만들 수 있다 (Tab → 제작). 소방서에는 부러지지 않는 소방도끼가 있다는데…',
  start: 'WASD 이동 · Shift 달리기 · E 뒤지기 · Tab 가방 · B 짓기 · F 손전등 · Q 혼잣말 · M 지도 (집 모양 = 내 캠프)',
  camp: '캠프: 이 집 안과 현관에서 14m 안에서만 지을 수 있다(B). 집 안에는 작업대·보관함·잠자리 같은 것을, 밖에는 울타리·모닥불·텃밭을. 다른 집 침대에서 E로 캠프를 옮길 수 있다.',
  inside: '가구마다 다가가 E로 뒤진다. 도끼·망치로 낡은 가구를 부수면 나무가 나온다. 문간으로 걸어 나가면 밖.',
  build: '캠프 집 안이나 현관 앞 점선 원 안에 지을 수 있다. 울타리·문·횃대로 캠프를 지키자. 큰 것은 작업대가 있어야 만든다.',
  search: '한 번 뒤진 곳은 다시 채워지지 않는다. 가방은 20칸, 배낭을 메면 더 늘어난다.',
  dusk: '자정이 되면 어디에 있든 내일의 징조 세 장 중 하나를 고른다. 21시부터 침대에서 E로 잔다. 캠프 밖에 둔 음식은 밤에 들개를 부른다 — 보관함·울타리·횃대로 지키자.',
};
const OPEN_SKY = new Set([G.PARK, G.GRASS, G.WATER, G.FIELD, G.BANK, G.LOT, G.PLAZA, G.ASPHALT]);
const FACILITY_NAME = { hospital: '병원', bank: '은행', police: '파출소', post: '우체국', bakery: '빵집·빨래방', center: '주민센터', gas: '주유소', pharmacy: '약국', hardware: '철물점', mart: '대형마트', school: '학교', firestation: '소방서', industrial: '산업시설', home: '집', church: '교회', greenhouse: '비닐하우스', office: '관리사무소', base: '캠프' };
const BUILDING_NAME = { house: '단독주택', shack: '작은 집', apt: '아파트', tower: '빌딩', shop: '작은 가게', villa: '빌라', factory: '공장', plant: '산업시설', mart: '대형마트', school: '학교', tent: '텐트', church: '교회', greenhouse: '비닐하우스', office: '관리사무소' };

// 배경음악 (2026-12-13): 연구소에서는 연구소 곡을 계속 (조금 크게). 바깥에서는 낮엔 도시 곡, 밤엔 밤 곡이 가끔 한 번씩 흐른다 —
// 메인화면·게임 오버는 'end'(The Last Safe House), 별 보기는 'stars'.
// 끝나면 한동안(1분 반~4분) 조용하다가 다시. 늘 깔려 있지 않아서, 흐를 때 더 들린다.
function musicTick(game, dt) {
  const I = game.intro, ph = I && I.phase;
  if (ph === 'prologue' || ph === 'pod' || ph === 'lab') return SND.music('lab', 0.42, true); // 다른 곡보다 조금 크게
  if (ph === 'outside' || ph === 'drink' || ph === 'close') { SND.music(null, 0); game.musGap = 0; return; } // 바깥 첫 공기: 음악 없이 바람 소리
  if (ph === 'title') return SND.music('city', 0.34, false); // 타이틀이 뜨는 순간 도시 곡이 시작된다
  if (game.stargazing) return SND.music('stars', 0.4, true); // 별 보기: 자장가
  const lvl = game.sleeping ? 0 : game.inside ? 0.2 : 0.3, hr = game.hour(), night = hr >= 19 || hr < 5;
  const cur = SND.musicPlaying('city') ? 'city' : SND.musicPlaying('night') ? 'night' : null;
  if (cur) { game.musWas = true; return SND.music(cur, lvl, false); } // 흐르던 곡은 끝까지 (낮밤이 바뀌어도 끊지 않는다)
  if (game.musWas) { game.musWas = false; game.musGap = 90 + Math.random() * 150; } // 막 끝났다: 쉬었다가
  game.musGap = (game.musGap || 0) - dt;
  if (game.musGap <= 0 && !game.sleeping) SND.music(night ? 'night' : 'city', lvl, false); else SND.music(null, 0);
}

