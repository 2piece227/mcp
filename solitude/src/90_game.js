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
    this.debug = !!opts.debug;
    this.realTime = 0; this.fps = 60;
    this.light = new LightLayer(CONFIG.viewW, CONFIG.viewH);
    this.newRun(opts.seed != null ? opts.seed : randomSeed());
  }

  newRun(seed) {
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
    this.lantern = { on: false, charge: CONFIG.lanternHours, spare: 0 };
    this.bag = new Bag(CONFIG.bagSlots);
    for (const [id, n] of CONFIG.startItems) this.bag.add(id, n);
    this.quick = [0, 1, null, null, null]; this.quickSel = 0;   // 퀵슬롯 = 가방 칸 번호
    this.drops = []; this.nearbyProps = []; this.collected = {};
    this.ui = { open: null, regions: [], bagSel: null, container: null };
    this.search = null; this.target = null; this.speech = null;
    this.fade = 0; this.sleeping = null; this.paused = false; this.over = null;
    this.hud = new Hud(this);
    this.currentPlace = null;
    this.visitedDongs = new Set();
    this.say('또 하루가 시작됐다.');
  }

  hour() { return (this.gameMinutes / 60) % 24; }
  clockText() {
    const m = Math.floor(this.gameMinutes) % (24 * 60);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  canSleep() { return this.gameMinutes >= CONFIG.sleepFromHour * 60; }
  shutterTool() { return this.bag.has('hammer') ? 'hammer' : this.bag.has('pipe') ? 'pipe' : null; }
  say(text) { this.speech = { text, t0: this.realTime }; }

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
    let d = this.drops.find(d => Math.hypot(d.x - p.x, d.y - p.y) < 1);
    if (!d) { d = { x: p.x, y: p.y + 0.2, items: [] }; this.drops.push(d); }
    const e = d.items.find(e => e.id === id); if (e) e.n += n; else d.items.push({ id, n });
  }
  takeFromContainer(i) {
    const c = this.ui.container, e = c.items[i]; if (!e) return;
    const k = this.bag.add(e.id, e.n);
    if (k === 0) { this.say('더 들 수 없다.'); return; }
    if (c.first && ITEMS[e.id].cat === 'food' && e.id !== 'spoiled' && !this.saidFood) { this.saidFood = true; this.say(e.id === 'canned' ? '통조림이다. 오늘은 버틸 수 있겠다.' : '유통기한… 아직 괜찮겠지.'); }
    if (e.id === 'potato' && !this.saidPotato) { this.saidPotato = true; this.say('너도 혼자 버티고 있었구나.'); }
    e.n -= k; if (e.n <= 0) c.items.splice(i, 1);
    this.collected[e.id] = (this.collected[e.id] || 0) + k;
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
    else if (t.type === 'prop') title = { car: '멈춘 차', clothesbin: '헌옷수거함', recyclebin: '분리수거함' }[t.o.kind] || '물건';
    else {
      const b = t.o;
      title = b.isBase ? '거점' : b.facility === 'conv' ? `편의점 ${b.brand}` : FACILITY_NAME[b.facility] || BUILDING_NAME[b.kind] || '건물';
      sub = { intact: '멀쩡하다', looted: '털린 듯하다', flooded: '물에 잠겼었다', shuttered: '셔터를 열었다' }[b.state] || null;
      if (b.state === 'looted' && !b.searched && !this.saidLooted) { this.saidLooted = true; this.say('쥐들이 나보다 빨랐다.'); }
    }
    this.ui.container = { target: t, items, title, sub, first: !t.o.searched, emptyText: t.type === 'bldg' && t.o.state === 'looted' ? '누군가… 아니, 무언가 먼저 휩쓸고 갔다.' : null };
    t.o.searched = true;
    this.ui.open = 'container';
  }

  sleep() {
    this.ui.open = null; this.sleeping = { t: 0 };
    const p = this.player; p.moving = false;
    const got = Object.entries(this.collected).filter(([id]) => ['water', 'canned', 'ramen', 'rice', 'snack'].includes(id)).map(([id, n]) => `${ITEMS[id].name} ${n}`);
    this.say(got.length ? `오늘은 ${got.slice(0, 2).join(', ')}. 나쁘지 않다.` : '내일도 무사히 일어나자.');
  }
  finishSleep() {
    const hours = ((24 + CONFIG.dayStartHour) * 60 - this.gameMinutes) / 60; // 다음 날 06:00까지
    this.decay(hours, true);
    if (this.stats.hunger >= 30 && this.stats.thirst >= 30) this.stats.hp = Math.min(100, this.stats.hp + CONFIG.sleepHeal);
    this.gameMinutes = CONFIG.dayStartHour * 60; this.day++;
    this.player.stamina = 100; this.status.tired = false; this.collected = {};
    this.say('또 하루가 시작됐다.');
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

  gameOver(text) {
    if (this.over) return;
    this.over = { t0: this.realTime, text, days: this.day, place: this.placeName() || '하나시' };
    this.ui.open = null; this.search = null;
  }

  update(dtRaw) {
    const dt = Math.min(dtRaw, 0.05);
    this.realTime += dt;
    this.fps = lerp(this.fps, 1 / Math.max(dtRaw, 1e-3), 0.05);
    const inp = this.input;
    // 클릭 처리: 지난 프레임에 그린 UI 영역
    for (const c of inp.clicks) {
      if (c.button !== 0) continue;
      for (let i = this.ui.regions.length - 1; i >= 0; i--) { const r = this.ui.regions[i]; if (c.x >= r.x && c.x < r.x + r.w && c.y >= r.y && c.y < r.y + r.h) { r.fn(); break; } }
    }
    if (inp.hit('F3')) this.debug = !this.debug;
    if (this.debug && inp.hit('F1')) this.timeScale = this.timeScale === 1 ? 10 : 1;
    if (this.debug && inp.hit('KeyN')) { this.newRun(randomSeed()); inp.endFrame(); return; }
    if (this.over) { if (inp.hit('Enter')) this.newRun(randomSeed()); inp.endFrame(); return; }
    if (inp.hit('Escape')) { if (this.ui.open) this.ui.open = null; else this.paused = !this.paused; }
    if (this.paused) { inp.endFrame(); return; }

    // 잠: 화면이 어두워졌다가 06:00에 깬다
    if (this.sleeping) {
      this.sleeping.t += dt;
      this.fade = Math.min(1, this.sleeping.t / 1.2);
      if (this.sleeping.t > 2.2 && !this.sleeping.done) { this.sleeping.done = true; this.finishSleep(); }
      if (this.sleeping.t > 2.2) this.fade = Math.max(0, 1 - (this.sleeping.t - 2.2) / 1.2);
      if (this.sleeping.t > 3.4) { this.sleeping = null; this.fade = 0; }
      inp.endFrame(); return;
    }

    // 확대·축소
    const zl = CONFIG.zoomLevels; let zi = zl.indexOf(this.cam.zoom);
    if (!this.ui.open) {
      if (inp.wheel > 0 || inp.hit('BracketLeft')) zi = Math.max(0, zi - 1);
      if (inp.wheel < 0 || inp.hit('BracketRight')) zi = Math.min(zl.length - 1, zi + 1);
    }
    this.cam.zoom = zl[zi];

    // 시간 (창이 열려 있어도 흐른다)
    const gh = dt * this.timeScale / CONFIG.secPerGameHour;
    this.gameMinutes += gh * 60;
    if (this.gameMinutes >= (24 + CONFIG.dayStartHour) * 60) { // 잠들지 못하고 06:00을 넘김
      this.gameMinutes -= 24 * 60; this.day++; this.status.tired = true; this.collected = {};
      this.say('밤을 새웠다. 다리가 무겁다.');
    }
    this.decay(gh, false);
    if (this.stats.hp <= 0) this.gameOver('몸이 버티지 못했다');

    // 랜턴 (F): 건전지 1개로 16게임시간
    if (inp.hit('KeyF')) {
      if (this.lantern.on) this.lantern.on = false;
      else if (this.lantern.charge > 0 || this.lantern.spare > 0) this.lantern.on = true;
      else this.say('건전지가 없다.');
    }
    if (this.lantern.on) {
      this.lantern.charge -= gh;
      if (this.lantern.charge < CONFIG.lanternHours * 0.1 && !this.saidBattery) { this.saidBattery = true; this.say('불빛이 깜빡인다. 건전지가 얼마 안 남았어.'); }
      if (this.lantern.charge <= 0) {
        if (this.lantern.spare > 0) { this.lantern.spare--; this.lantern.charge = CONFIG.lanternHours; this.saidBattery = false; }
        else { this.lantern.charge = 0; this.lantern.on = false; }
      }
    }

    // 가방(Tab), 퀵슬롯(1~5), 소비품 사용(마우스 오른쪽)
    if (inp.hit('Tab')) this.ui.open = this.ui.open === 'bag' ? null : (this.ui.open ? null : 'bag');
    for (let i = 0; i < 5; i++) if (inp.hit('Digit' + (i + 1))) {
      if (this.ui.open === 'bag' && (this.ui.bagHover != null || this.ui.bagSel != null)) {
        const slot = this.ui.bagHover != null ? this.ui.bagHover : this.ui.bagSel;
        const prev = this.quick.indexOf(slot); if (prev >= 0) this.quick[prev] = null;
        this.quick[i] = slot;
      } else this.quickSel = i;
    }
    this.ui.bagHover = null;
    for (const c of inp.clicks) if (c.button === 2 && !this.ui.open) {
      const slot = this.quick[this.quickSel];
      if (slot != null && this.bag.slots[slot]) useItem(this, slot); else this.say('손에 든 게 없다.');
    }

    // 이동 (창을 열어도 움직일 수 있다. 뒤지는 중에 움직이면 취소)
    const p = this.player;
    p.update(dt, inp, this.map);
    if (this.status.tired) p.stamina = Math.min(p.stamina, 60);
    if (p.running) p.stamina = Math.max(0, p.stamina - CONFIG.runStamina * dt);
    else p.stamina = Math.min(this.status.tired ? 60 : 100, p.stamina + (p.moving ? 3 : 8) * dt);
    this.minimap.reveal(p.x, p.y);
    this.nearbyProps = this.renderer.propsNear(p.x, p.y, 4);

    // 상호작용
    if (this.search) {
      if (p.moving) { this.search = null; }
      else {
        this.search.t += dt;
        if (this.search.t >= this.search.dur) {
          const t = this.search.target; this.search = null;
          if (t.type === 'bldg' && t.o.state === 'shuttered') t.o.state = 'opened';
          this.openContainer(t);
        }
      }
    }
    this.target = this.search ? this.search.target : findInteractable(this);
    if (this.ui.open === 'container') {
      const t = this.ui.container.target;
      if (Math.hypot(p.x - t.x, p.y - t.y) > 3.2) this.ui.open = null;
      if (t.type === 'drop' && !t.o.items.length) this.drops = this.drops.filter(d => d.items.length);
    }
    if (inp.hit('KeyE')) {
      if (this.ui.open === 'container') this.ui.open = null;
      else if (!this.search && this.target) {
        const t = this.target, label = interactLabel(this, t);
        if (label === '잠자기') this.sleep();
        else if (label.startsWith('셔터가')) this.say('셔터가 내려져 있다. 쇠파이프나 망치가 있으면…');
        else {
          let dur = searchDuration(t);
          if (t.type === 'bldg' && t.o.state === 'shuttered') dur = this.shutterTool() === 'hammer' ? CONFIG.shutterHammer : CONFIG.shutterPipe;
          if (dur <= 0) this.openContainer(t);
          else { this.search = { target: t, t: 0, dur, label: label === '셔터 열기' ? '셔터 여는 중' : '뒤지는 중' }; this.ui.open = null; }
        }
      }
    }
    if (this.drops.length) this.drops = this.drops.filter(d => d.items.length || (this.ui.container && this.ui.container.target.o === d));

    // 카메라: 살짝 늦게 따라오고, 맵 밖을 비추지 않는다
    const k = 1 - Math.exp(-dt / CONFIG.camLag);
    this.cam.x = lerp(this.cam.x, p.x, k); this.cam.y = lerp(this.cam.y, p.y - 0.9, k);
    const P = CONFIG.ppm * this.cam.zoom, hw = CONFIG.viewW / 2 / P, hh = CONFIG.viewH / 2 / P;
    this.cam.x = clamp(this.cam.x, hw, this.map.W - hw); this.cam.y = clamp(this.cam.y, hh, this.map.H - hh);

    // 동 진입 배너 (경계에서 왔다 갔다 해도 연달아 뜨지 않게)
    const place = this.placeAt(p.x, p.y);
    if (place && (!this.currentPlace || place.key !== this.currentPlace.key)) {
      const first = !this.currentPlace;
      this.currentPlace = place;
      if (first || this.realTime - this.hud.lastBannerAt >= CONFIG.bannerMinGap) {
        this.hud.showBanner(place.name, place.key === 'river' ? '' : '인구 0명', this.realTime);
      }
      if (place.key !== 'river' && !this.visitedDongs.has(place.key)) { if (this.visitedDongs.size) this.say('여기까지 와본 건 처음이다.'); this.visitedDongs.add(place.key); }
    }
    inp.endFrame();
  }

  render() {
    const g = this.wctx;
    g.fillStyle = '#283224'; g.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    const extras = this.drops.map(d => ({ y: d.y - 0.2, h: 0.2, draw: (ctx, sx, sy, P) => {
      ctx.fillStyle = '#6a5a44'; ctx.fillRect(sx(d.x) - P * 0.35, sy(d.y) - P * 0.45, P * 0.7, P * 0.45);
      ctx.fillStyle = '#4a3e30'; ctx.fillRect(sx(d.x) - P * 0.35, sy(d.y) - P * 0.45, P * 0.7, 2);
    } }));
    const view = this.renderer.draw(g, this.cam, this.player, extras);
    const lights = [];
    if (this.lantern.on) lights.push({ x: this.player.x, y: this.player.y - 0.9, r: CONFIG.lanternRadius, flicker: this.lantern.charge < CONFIG.lanternHours * 0.1 });
    const m = this.map, OPEN = OPEN_SKY;
    const openSky = (sx, sy) => {
      const wx = view.left + sx / view.P, wy = view.top + sy / view.P + 4; // 지붕 아래가 아닌, 하늘이 트인 땅
      if (wx < 0 || wy < 0 || wx >= m.W || wy >= m.H) return false;
      return OPEN.has(m.ground[(wy | 0) * m.W + (wx | 0)]) && !isBlocked(m, wx, wy);
    };
    this.lightInfo = this.light.draw(g, this.hour(), lights, view, this.realTime, openSky);
    this.view = view;
    this.hud.draw(this.uctx);
  }
}

const OPEN_SKY = new Set([G.PARK, G.GRASS, G.WATER, G.FIELD, G.BANK, G.LOT, G.PLAZA, G.ASPHALT]);
const FACILITY_NAME = { pharmacy: '약국', hardware: '철물점', mart: '대형마트', school: '학교', firestation: '소방서', industrial: '산업시설', home: '집' };
const BUILDING_NAME = { house: '단독주택', shack: '작은 집', apt: '아파트', tower: '빌딩', shop: '작은 가게', villa: '빌라', factory: '공장', plant: '산업시설', mart: '대형마트', school: '학교' };
