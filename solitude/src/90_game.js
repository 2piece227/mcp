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
    this.stats = { hp: 100, hunger: 80, thirst: 80 };
    this.lantern = { on: false, charge: CONFIG.lanternHours, spare: 1 }; // 잔량(게임시간), 여분 건전지
    this.light = this.light || new LightLayer(CONFIG.viewW, CONFIG.viewH);
    this.hud = new Hud(this);
    this.currentPlace = null;
    this.visitedDongs = new Set();
  }

  hour() { return (this.gameMinutes / 60) % 24; }

  clockText() {
    const m = Math.floor(this.gameMinutes) % (24 * 60);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  // 현재 위치의 장소 이름: 동, 또는 강·다리 위면 하나강
  placeAt(x, y) {
    const m = this.map, g = m.ground[(clamp(y, 0, m.H - 1) | 0) * m.W + (clamp(x, 0, m.W - 1) | 0)];
    if (g === G.WATER || g === G.BRIDGE || g === G.BANK) return { key: 'river', name: '하나강' };
    for (const r of m.regions) if (x >= r.x0 - 6 && x < r.x1 + 6 && y >= r.y0 - 6 && y < r.y1 + 6) return { key: r.dong, name: r.name };
    return null;
  }
  placeName() { return this.currentPlace ? this.currentPlace.name : ''; }

  update(dtRaw) {
    const dt = Math.min(dtRaw, 0.05);
    this.realTime += dt;
    this.fps = lerp(this.fps, 1 / Math.max(dtRaw, 1e-3), 0.05);
    const inp = this.input;
    // 디버그 키
    if (inp.hit('F3')) this.debug = !this.debug;
    if (this.debug && inp.hit('F1')) this.timeScale = this.timeScale === 1 ? 10 : 1;
    if (this.debug && inp.hit('KeyN')) { this.newRun(randomSeed()); inp.endFrame(); return; }
    // 확대·축소: 정수 배율 단계
    const zl = CONFIG.zoomLevels;
    let zi = zl.indexOf(this.cam.zoom);
    if (inp.wheel > 0 || inp.hit('BracketLeft')) zi = Math.max(0, zi - 1);
    if (inp.wheel < 0 || inp.hit('BracketRight')) zi = Math.min(zl.length - 1, zi + 1);
    this.cam.zoom = zl[zi];

    // 시간
    this.gameMinutes += dt * this.timeScale * 60 / CONFIG.secPerGameHour;
    if (this.gameMinutes >= 24 * 60 + CONFIG.dayStartHour * 60) { this.gameMinutes -= 24 * 60; this.day++; }

    // 랜턴 (F): 건전지 1개로 16게임시간
    const gameHoursDt = dt * this.timeScale / CONFIG.secPerGameHour;
    if (inp.hit('KeyF')) {
      if (this.lantern.on) this.lantern.on = false;
      else if (this.lantern.charge > 0 || this.lantern.spare > 0) this.lantern.on = true;
    }
    if (this.lantern.on) {
      this.lantern.charge -= gameHoursDt;
      if (this.lantern.charge <= 0) {
        if (this.lantern.spare > 0) { this.lantern.spare--; this.lantern.charge = CONFIG.lanternHours; }
        else { this.lantern.charge = 0; this.lantern.on = false; }
      }
    }

    // 이동과 스태미나
    this.player.update(dt, inp, this.map);
    const p = this.player;
    if (p.running) p.stamina = Math.max(0, p.stamina - 10 * dt);
    else p.stamina = Math.min(100, p.stamina + (p.moving ? 3 : 8) * dt);
    this.minimap.reveal(p.x, p.y);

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
      if (place.key !== 'river') this.visitedDongs.add(place.key);
    }
    inp.endFrame();
  }

  render() {
    const g = this.wctx;
    g.fillStyle = '#283224'; g.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
    const view = this.renderer.draw(g, this.cam, this.player);
    const lights = [];
    if (this.lantern.on) lights.push({ x: this.player.x, y: this.player.y - 0.9, r: CONFIG.lanternRadius, flicker: this.lantern.charge < CONFIG.lanternHours * 0.1 });
    const m = this.map, OPEN = new Set([G.PARK, G.GRASS, G.WATER, G.FIELD, G.BANK, G.LOT, G.PLAZA, G.ASPHALT]);
    const openSky = (sx, sy) => {
      const wx = view.left + sx / view.P, wy = view.top + sy / view.P + 4; // 지붕 아래 땅이 아닌, 하늘이 트인 땅
      if (wx < 0 || wy < 0 || wx >= m.W || wy >= m.H) return false;
      return OPEN.has(m.ground[(wy | 0) * m.W + (wx | 0)]) && !isBlocked(m, wx, wy);
    };
    this.lightInfo = this.light.draw(g, this.hour(), lights, view, this.realTime, openSky);
    this.hud.draw(this.uctx);
  }
}
