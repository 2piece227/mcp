// 동물: 들개 무리, 외톨이 개(동료 후보), 멧돼지 (기획서 12장)
// 동물은 쓰러뜨리는 대상이 아니다. 맞으면 하얗게 번쩍이며 물러나고, 몇 번 맞으면 도망쳐 사라진다(다음 날 돌아온다).
// 테두리: 들개 빨강 !, 외톨이 개 노랑 ?, 동료 초록 발바닥, 멧돼지 빨강 !!

const ANIMAL_OUTLINE = { pack: '#c0564a', lone: '#d8b84a', friend: '#6ab06a', boar: '#c0564a', hostile: '#c0564a' };

class Animal {
  constructor(kind, x, y, opt = {}) {
    Object.assign(this, { kind, x, y, vx: 0, vy: 0, dir: 'south', state: 'wander', t: 0, hits: 0, flash: 0, alpha: 1, gone: false, home: { x, y }, cool: 0, anim: 0 }, opt);
    this.wanderT = 0; this.tx = x; this.ty = y;
    if (this.voice == null) this.voice = 0.82 + ((Math.abs(Math.floor(x * 13 + y * 7)) % 37) / 37) * 0.4; // 개마다 목소리 높낮이
  }
  get sprite() { return this.kind === 'boar' ? 'boar' : this.kind === 'pack' ? 'dog_pack' : 'dog_lone'; }
}

class AnimalSystem {
  constructor(game) {
    this.g = game; this.list = []; this.R = makeRng((game.map.seed * 977 + 13) >>> 0);
    this.spawnPacks(); this.spawnLoners();
  }
  spawnPacks() {
    const m = this.g.map, R = this.R, st = this.g.map.start;
    // 무리 영역: 시장·대형마트 주변 우선, 시작점에서 120m 이상 떨어진 곳
    const anchors = m.buildings.filter(b => (b.facility === 'mart' || b.dong === 'jangteo' || b.dong === 'cheolgil' || b.kind === 'shop') && Math.hypot(b.x - st.x, b.y - st.y) > 70 && b.reachable);
    const pool = anchors.length ? anchors : m.buildings.filter(b => b.reachable && Math.hypot(b.x - st.x, b.y - st.y) > 70);
    const nPacks = R.int(...CONFIG.dogPacks);
    this.packs = [];
    for (let i = 0; i < nPacks && pool.length; i++) {
      let c = null;
      for (let tries = 0; tries < 30; tries++) { const b = R.pick(pool); if (this.packs.every(p => Math.hypot(p.x - b.x, p.y - b.y) > 60)) { c = b; break; } }
      if (!c) break;
      const pack = { id: i, x: c.x + c.w / 2, y: c.y + c.d + 3, size: R.int(...CONFIG.dogPackSize) };
      this.packs.push(pack);
    }
    this.refillPacks();
  }
  refillPacks() { // 아침마다: 도망간 개도 무리로 돌아오고, 7일마다 한 마리씩 늘어난다
    this.list = this.list.filter(a => a.kind !== 'pack');
    const extra = Math.floor((this.g.day - 1) / 7);
    for (const p of this.packs) for (let k = 0; k < p.size + extra; k++) {
      const a = new Animal('pack', p.x + this.R.range(-4, 4), p.y + this.R.range(-3, 3), { pack: p.id });
      const f = freeSpotNear(this.g.map, a.x, a.y, 0.35); if (!f) continue; a.x = f.x; a.y = f.y; this.list.push(a); // 막힌 자리에 태어나지 않게
    }
  }
  spawnLoners() {
    const m = this.g.map, R = this.R, st = m.start;
    const homes = m.buildings.filter(b => DONGS[b.dong].residential && b.reachable && Math.hypot(b.x - st.x, b.y - st.y) > 40 && Math.hypot(b.x - st.x, b.y - st.y) < 220);
    R.shuffle(homes);
    // 문 앞은 피한다 (E가 개 대신 문을 고르지 않게): 어느 집 문에서도 5m 넘게 떨어진, 걸을 수 있는 자리
    const freeSpot = (x, y) => !animalBlocked(m, x, y, 0.4) && m.buildings.every(q => Math.hypot(q.x + q.w / 2 - x, q.y + q.d + 0.6 - y) > 5);
    let n = R.int(1, 2);
    for (const b of homes) {
      if (n <= 0) break;
      let spot = null;
      for (const [dx, dy] of [[b.w / 2 + 4, 3], [-4, 3], [b.w / 2 + 6, 1], [-6, 1], [b.w / 2, 5], [b.w + 3, 5]]) if (freeSpot(b.x + dx, b.y + b.d + dy)) { spot = [b.x + dx, b.y + b.d + dy]; break; }
      if (!spot) continue;
      this.list.push(new Animal('lone', spot[0], spot[1], { fed: 0, fedDays: [], hungryDays: 0, lastFed: -1 })); n--;
    }
  }
  spawnBoar(level) {
    const m = this.g.map, p = this.g.player, R = this.R;
    // 산과 맞닿은 동(별빛동 우선)의 숲 가장자리
    const reg = m.regions.find(r => r.dong === 'byeolbit') || R.pick(m.regions);
    const n = 1 + (level > 0 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      for (let tries = 0; tries < 60; tries++) {
        const x = R.range(reg.x0, reg.x1), y = reg.side === 'north' ? reg.y0 + R.range(2, 10) : reg.y1 - R.range(2, 10);
        if (!isBlocked(m, x, y) && Math.hypot(x - p.x, y - p.y) > 30) { this.list.push(new Animal('boar', x, y, { until: this.g.absHours() + 10 })); break; }
      }
    }
  }
  friend() { return this.list.find(a => a.kind === 'friend'); }

  // 플레이어가 휘두름: 앞쪽 부채꼴 안의 동물을 맞힌다
  swing() {
    const p = this.g.player, f = DIR_VEC[p.dir] || [0, 1];
    let hitAny = false;
    for (const a of this.list) {
      if (a.gone || a.kind === 'friend') continue; // 곁의 개는 휘두름에 맞지 않는다 (실수로 떠나보내지 않게)
      const dx = a.x - p.x, dy = a.y - p.y, d = Math.hypot(dx, dy);
      const tl = this.g.toolInHand(), reach = (tl && CONFIG.toolReach[tl.id]) || CONFIG.swingRange;
      if (d > reach || (d > 0.6 && (dx * f[0] + dy * f[1]) / d < 0.0)) continue;
      hitAny = true;
      a.flash = 0.18; a.vx = dx / (d || 1) * 7; a.vy = dy / (d || 1) * 7; a.state = 'knock'; a.t = 0.25;
      SND.play('boop');
      if (a.kind === 'lone' || a.kind === 'friend') { this.betray(a); continue; }
      if (a.kind === 'boar') { a.hits++; if (a.hits >= 4) this.flee(a, '멧돼지가 산 쪽으로 물러났다.'); continue; }
      a.hits += this.g.toolInHand() ? toolPower(this.g.toolInHand()) : 0.5;
      if (a.hits >= CONFIG.dogHitsToFlee) this.flee(a, '들개가 도망쳤다.');
    }
    if (hitAny) { // 무리 전체가 잠시 흩어진다
      for (const a of this.list) if (a.kind === 'pack' && !a.gone && Math.hypot(a.x - p.x, a.y - p.y) < 14) { a.state = 'scatter'; a.t = CONFIG.dogScatterSec; a.chase = false; }
      this.g.noise(p.x, p.y, 40);
    }
    return hitAny;
  }
  flee(a, msg) { a.state = 'flee'; a.t = 2.5; a.gone = true; this.g.toast(msg); }
  betray(a) { // 외톨이 개·동료를 위협하면 다시는 곁을 내주지 않는다
    if (a.kind === 'friend') { this.g.mind.add(-CONFIG.mindDogLeft); this.g.say('…미안해.'); }
    else this.g.mind.add(-CONFIG.mindDogScared);
    a.kind = 'hostile'; a.state = 'flee'; a.t = 3; a.gone = true;
  }

  // 외톨이 개에게 먹이 주기 / 동료 쓰다듬기 (E)
  interact(a) {
    const g = this.g, slot = g.quick[g.quickSel], item = slot != null ? g.bag.slots[slot] : null;
    const isFood = item && ITEMS[item.id].cat === 'food' && ITEMS[item.id].use;
    if (isFood) {
      const need = CONFIG.tameFeedDays;
      if (a.kind === 'lone' && a.fedDays.includes(g.day)) { // 하루에 한 번: 같은 날 더 줘도 마음이 더 열리지 않는다 (먹을 것을 아낀다)
        g.say('오늘은 이만하면 됐다. 내일 다시 오자.'); g.toast(`오늘은 이미 먹였다 · 길들이기 ${a.fedDays.length}/${need}일 — 내일 다시 먹이를 주자`); SND.play('boop'); return;
      }
      g.bag.take(slot, 1);
      a.bowl = { x: (a.x + g.player.x) / 2, y: (a.y + g.player.y) / 2 }; a.state = 'waitBowl';
      g.sfx('use');
      if (a.kind === 'lone') {
        if (!a.fedDays.includes(g.day)) a.fedDays.push(g.day);
        if (a.fedDays.length === 1) g.say(Math.random() < 0.5 ? '…먹어. 안 건드려.' : '말라서 갈비뼈가 보인다.');
        if (a.fedDays.length >= CONFIG.tameFeedDays) { a.kind = 'friend'; a.state = 'follow'; a.lastFed = g.day; a.hungryDays = 0; g.say('오늘은 둘이네.'); g.mind.add(8); g.dogDays = g.dogDays || 0; g.toast('개가 따라온다. 하루에 한 번은 먹을 걸 나눠 주자. (먹을 걸 들고 E)'); }
        else {
          const k = a.fedDays.length;
          if (k === 2) g.say('어제 그 녀석이지? 오늘은 덜 무서워하네.');
          g.toast(`길들이기 ${k}/${need}일 · ${k === 1 ? '조금 물러나 있으면 먹는다. 내일 같은 곳에서 다시 주자' : '꼬리가 조금 움직였다. 하루만 더'}`);
          a.home = { x: a.bowl.x, y: a.bowl.y }; // 먹이를 받은 자리 근처에 머문다 (다음 날 찾을 수 있게)
        }
      } else { a.lastFed = g.day; a.hungryDays = 0; g.toast('개가 꼬리를 흔든다.'); }
      return;
    }
    if (a.kind === 'friend') {
      if (g.pettedDay !== g.day) { g.pettedDay = g.day; g.mind.add(CONFIG.mindPet); }
      a.wag = 1.2; g.say('착하지.');
    } else g.say('먹을 걸 손에 들고 다가가 보자.');
  }

  morning() {
    this.refillPacks();
    this.list = this.list.filter(a => a.kind !== 'boar' && !(a.gone && a.kind === 'hostile' && a.t <= 0));
    const f = this.friend();
    if (f) {
      if (f.lastFed < this.g.day - 1) f.hungryDays++; else f.hungryDays = 0;
      if (f.hungryDays > CONFIG.dogLeaveDays) { this.list = this.list.filter(a => a !== f); this.g.mind.add(-CONFIG.mindDogLeft); this.g.say('개가 떠났다. 내가 줄 게 없었으니까.'); }
      else { if (f.hungryDays > 0) this.g.toast('개가 배고픈 눈으로 나를 본다. 오늘은 먹을 걸 나눠 주자.'); this.g.dogDays = (this.g.dogDays || 0) + 1; const d = this.g.campDoor() || this.g.player; f.x = d.x + 1.5; f.y = d.y + 0.5; }
    }
    if (this.g.today === 'boar') this.spawnBoar(disasterLevel(this.g));
  }

  update(dt) {
    { const g0 = this.g, nt = g0.hour() >= 20 || g0.hour() < 5; // 밤: 가끔 먼 데서 개들이 짖는다 (어느 쪽에 무리가 있는지 귀로 안다)
      this.farT = (this.farT == null ? 20 : this.farT) - dt;
      if (nt && this.farT <= 0 && !g0.sleeping && g0.today !== 'calm') { this.farT = 25 + Math.random() * 40; const pl = g0.player, pk = (this.packs || []).find(q => { const dd = Math.hypot(q.x - pl.x, q.y - pl.y); return dd > 30 && dd < 120; }); if (pk) SND.play('barkFar'); }
    }
    const g = this.g, p = g.inside ? { x: g.inside.out.x, y: g.inside.out.y, running: false } : g.player, night = g.hour() >= 20 || g.hour() < 5, calm = g.today === 'calm';
    const fires = g.fireSources();
    for (const a of this.list) {
      a.flash = Math.max(0, a.flash - dt); a.anim += dt;
      if (a.cool > 0) a.cool -= dt;
      const dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy);
      if (d > 140 && a.kind !== 'friend') continue; // 멀리 있으면 멈춰 둔다
      if (calm && a.kind !== 'friend' && !a.gone) { a.alpha = Math.max(0, a.alpha - dt); continue; } // 고요한 날: 동물조차 나타나지 않는다
      else if (!a.gone) a.alpha = Math.min(1, a.alpha + dt);
      let speed = 0, mx = 0, my = 0;
      const to = (tx, ty, sp) => { const ddx = tx - a.x, ddy = ty - a.y, l = Math.hypot(ddx, ddy); if (l > 0.2) { mx = ddx / l; my = ddy / l; speed = sp; } };
      const away = (sp) => { if (d > 0.01) { mx = -dx / d; my = -dy / d; speed = sp; } };
      if (a.state === 'knock') { // 맞고 밀려날 때도 벽·물건을 뚫지 않는다
        a.t -= dt; const v = Math.hypot(a.vx, a.vy); if (v > 0.05) { const dir = a.dir; this.move(a, a.vx / v, a.vy / v, v, dt, true); a.dir = dir; }
        a.vx *= 0.85; a.vy *= 0.85; if (a.t <= 0) a.state = a.gone ? 'flee' : 'wander'; continue;
      }
      if (a.state === 'flee') { a.t -= dt; away(7); a.alpha = Math.max(0, a.t / 2.5); this.move(a, mx, my, speed, dt); continue; }
      const nearFire = fires.some(f => Math.hypot(f.x - a.x, f.y - a.y) < f.r + 2);
      if (a.kind === 'pack') {
        const det = night ? CONFIG.dogDetect * 1.3 : CONFIG.dogDetect;
        const pack = this.packs[a.pack];
        if (!a.eating) { const food = g.drops.find(dr => dr.items.some(e => ITEMS[e.id].cat === 'food') && Math.hypot(dr.x - a.x, dr.y - a.y) < 18); if (food) a.eating = { x: food.x, y: food.y, t: 6, drop: food }; }
        if (a.eating) { // 땅에 던진 음식으로 몰려간다
          a.eating.t -= dt; to(a.eating.x, a.eating.y, 3.5);
          if (Math.hypot(a.x - a.eating.x, a.y - a.eating.y) < 0.8 && !a.eating.ate) { a.eating.ate = true; const e = a.eating.drop.items.find(e => ITEMS[e.id].cat === 'food'); if (e) { e.n--; a.eating.drop.items = a.eating.drop.items.filter(e => e.n > 0); } }
          if (a.eating.t <= 0) a.eating = null;
        }
        else if (a.state === 'scatter') { a.t -= dt; away(6); if (a.t <= 0) a.state = 'wander'; }
        else if (nearFire || g.sleeping) { a.state = 'wander'; to(pack.x, pack.y, 2); }
        else if (d < 2.2 && a.cool <= 0 && a.state === 'threat' && !g.inside) { // 달려듦: 닿으면 상처, 개는 잠시 물러난다
          a.cool = 3.5; g.hurt(CONFIG.dogBite, '들개에게 물렸다'); a.state = 'scatter'; a.t = 1.2;
        }
        else {
          if (a.ignoreT > 0) a.ignoreT -= dt;
          if (p.running && d < det && !a.chase) { a.chase = true; a.chaseT = 0; if (!g.saidChase) { g.saidChase = true; g.say('…뛰면 안 됐는데! 바보!'); } } // 등을 보이고 뛰었다: 쫓는다
          const fromHome = Math.hypot(a.x - pack.x, a.y - pack.y);
          if (a.chase) { // 영역 밖까지는 안 쫓는다 · 오래 뛰면 지친다 · 멀어지거나 건물로 들어가면 포기
            a.chaseT = (a.chaseT || 0) + dt;
            const out = fromHome > CONFIG.dogTerritory;
            if (d > det * 1.6 || a.chaseT > 12 || g.inside || out) {
              a.chase = false; a.charging = false; a.ignoreT = CONFIG.dogIgnoreSec; a.state = 'border'; a.t = 2.5 + Math.random();
              if (out && !g.saidBorder) { g.saidBorder = true; g.say('…멈췄다. 저기까지가 저놈들 영역인가 보다.'); }
            }
          }
          if (!a.chase && fromHome > CONFIG.dogTerritory * 1.3 && a.state !== 'border') { a.state = 'border'; a.t = 1.5; a.ignoreT = Math.max(a.ignoreT || 0, 6); } // 영역을 벗어났으면 돌아간다
          const lightOn = night && g.lantern && g.lantern.on && !g.inside;
          if (a.state === 'border') { // 영역 끝: 멈춰 서서 짖다가 무리 쪽으로 돌아간다
            a.t -= dt; a.dir = dir8From(dx, dy); if (Math.random() < dt * 1.5) SND.play('bark', { d, pitch: a.voice });
            if (a.t <= 0) { a.state = 'return'; }
          } else if (a.state === 'return') { to(pack.x, pack.y, 2.4); if (fromHome < 10) a.state = 'wander'; }
          else if (a.chase || d < CONFIG.dogThreat - (a.ignoreT > 0 ? 3 : 0)) {
            a.state = 'threat'; a.calm = 0;
            const tire = a.chaseT > 4 ? Math.max(CONFIG.dogChaseTire, CONFIG.dogChaseSpeed - (a.chaseT - 4) * 0.6) : CONFIG.dogChaseSpeed; // 처음엔 사람보다 빠르지만 금방 지친다
            to(p.x, p.y, a.chase ? tire : (a.charging ? 6 : 2.6));
            if (d < 5.5 && Math.random() < dt * 1.6) a.charging = true; // 가까우면 곧 달려든다
            if (Math.random() < dt * 0.8) SND.play('bark', { d, pitch: a.voice });
          } else if (d < det && !(a.ignoreT > 0)) { // 경계: 마주 본 채 물러나면 서서히 풀린다
            a.state = 'alert'; a.charging = false;
            // 풀리는 건 '걸어서 천천히 물러날 때'. 가만히 서 있으면 개가 한 걸음씩 다가온다.
            // (2026-12-11) 몸을 개 쪽으로 고정하던 '경계 자세'는 없앴다: 뛰지 않고 걸어서 멀어지면 풀린다
            const backing = p.moving && !p.running && a.lastD != null && d > a.lastD + 0.001;
            a.calm = Math.max(0, (a.calm || 0) + (backing ? dt : -dt * 0.7));
            if (a.calm > CONFIG.dogCalmSec) { a.state = 'wander'; a.ignoreT = CONFIG.dogIgnoreSec; a.calm = 0; }
            else if (!backing) to(p.x, p.y, 1.1); // 슬금슬금
            a.dir = dir8From(dx, dy);
            if (Math.random() < dt * 0.3) SND.play('growl', { d, pitch: a.voice });
          } else if (lightOn && d < CONFIG.dogLightSee && !(a.ignoreT > 0) && fromHome < CONFIG.dogTerritory) { // 어둠 속 불빛: 무엇인지 보러 다가온다
            a.state = 'curious'; a.charging = false; a.calm = 0; to(p.x, p.y, 1.9);
            if (!g.saidLight) { g.saidLight = true; g.say('…불빛을 보고 뭔가 다가온다. 손전등을 끄는 게 낫겠다.'); }
            if (Math.random() < dt * 0.25) SND.play('bark', { d, pitch: a.voice, n: 1 });
          } else { a.state = a.state === 'return' ? 'return' : 'wander'; a.charging = false; a.calm = 0; this.wander(a, pack.x, pack.y, night ? 40 : 22, 1.3, dt); speed = a.ws; mx = a.wx; my = a.wy; }
          a.lastD = d;
        }
      } else if (a.kind === 'lone') {
        if (a.state === 'waitBowl' && a.bowl) { // 주인공이 물러난 뒤에 먹는다
          if (Math.hypot(p.x - a.bowl.x, p.y - a.bowl.y) > 4) { to(a.bowl.x, a.bowl.y, 2.5); if (Math.hypot(a.x - a.bowl.x, a.y - a.bowl.y) < 0.6) { a.bowl = null; a.state = 'wander'; } }
        } else if (d < 5 - 1.5 * a.fedDays.length) { away(p.running ? 5 : 2.5); a.state = 'wary'; }
        else if (d < 12 - 3 * a.fedDays.length) { a.state = 'wary'; a.dir = dir8From(dx, dy); }
        else if (a.fedDays.length && d < 14 && !p.running) { a.state = 'wary'; a.dir = dir8From(dx, dy); if (d > 6) to(p.x, p.y, 0.9); } // 먹인 적 있으면 멀찍이서 다가와 바라본다
        else { a.state = 'wander'; this.wander(a, a.home.x, a.home.y, 14, 1.2, dt); speed = a.ws; mx = a.wx; my = a.wy; }
        if (a.fedDays.length && !this.lonelySaid) { this.lonelySaid = true; }
      } else if (a.kind === 'friend') {
        if (a.state === 'waitBowl' && a.bowl) { to(a.bowl.x, a.bowl.y, 3); if (Math.hypot(a.x - a.bowl.x, a.y - a.bowl.y) < 0.6) { a.bowl = null; a.state = 'follow'; } }
        else if (g.sleeping && g.campDoor()) { const d = g.campDoor(); to(d.x + 1.5, d.y + 0.5, 3); }
        else if (a.guarding) { /* 아래 지켜 주기에서 움직인다 */ }
        else if (d > 3) to(p.x - 1.2, p.y + 0.6, d > 8 ? 6.5 : 4); else if (d < 1.5) away(1.5);
        // 벽에 걸려 못 따라오면 (멀리 떨어진 채 몇 초) 화면 밖에서 조용히 따라붙는다
        a.lagT = d > 14 ? (a.lagT || 0) + dt : 0;
        if (a.lagT > 4 || d > 60) { for (const [ox, oy] of [[-1.2, 0.6], [1.2, 0.6], [0, 1.2], [-1.2, -0.4], [1.2, -0.4]]) if (!animalBlocked(g.map, p.x + ox, p.y + oy, 0.32)) { a.x = p.x + ox; a.y = p.y + oy; break; } a.lagT = 0; a.state = 'follow'; a.bowl = null; }
        if (a.wag > 0) a.wag -= dt;
        // 지켜 주기: 들개가 주인공에게 으르렁대며 다가오거나(위협·돌진·추격) 8m 안이면, 사이로 뛰어들어 막아서고 쫓아낸다
        const foe = a.state !== 'waitBowl' && !g.inside && this.list.filter(o => o.kind === 'pack' && !o.gone && (o.state === 'threat' || o.chase || o.charging) && Math.hypot(o.x - p.x, o.y - p.y) < 8)
          .sort((o1, o2) => Math.hypot(o1.x - p.x, o1.y - p.y) - Math.hypot(o2.x - p.x, o2.y - p.y))[0];
        a.guardCool = (a.guardCool || 0) - dt;
        if (foe) {
          a.guarding = true; to(foe.x, foe.y, 7);
          if (Math.random() < dt * 1.2) SND.play('bark', { d: 1, pitch: a.voice });
          if (Math.hypot(foe.x - a.x, foe.y - a.y) < 1.6 && a.guardCool <= 0) { // 맞붙는다: 들개가 물러나 한동안 다가오지 않는다
            a.guardCool = 1.2; foe.state = 'scatter'; foe.t = 2.5; foe.chase = false; foe.charging = false; foe.calm = 0; foe.ignoreT = CONFIG.dogIgnoreSec; foe.cool = Math.max(foe.cool || 0, 4);
            SND.play('growl', { d: 1, pitch: a.voice }); a.wag = 0;
            if (!g.saidGuard) { g.saidGuard = true; g.toast('개가 들개 앞을 막아선다. 들개가 물러났다'); }
          }
        } else a.guarding = false;
        // 위험이 20m 안에 오면 먼저 짖는다
        const danger = this.list.find(o => (o.kind === 'pack' || o.kind === 'boar') && !o.gone && Math.hypot(o.x - p.x, o.y - p.y) < CONFIG.friendWarn);
        if (danger && (a.barkCool || 0) <= 0) { a.barkCool = 6; SND.play('bark', { d: 2, pitch: a.voice }); g.say('…개가 어딘가를 보며 짖는다.'); }
        a.barkCool = (a.barkCool || 0) - dt;
      } else if (a.kind === 'boar') {
        if (g.absHours() > a.until) { a.state = 'flee'; a.gone = true; a.t = 3; continue; }
        if (a.state === 'prep') { a.t -= dt; a.shake = 1; if (a.t <= 0) { a.state = 'charge'; a.t = 1.3; const l = Math.hypot(dx, dy) || 1; a.cx = dx / l; a.cy = dy / l; SND.play('snort'); } }
        else if (a.state === 'charge') {
          a.t -= dt; mx = a.cx; my = a.cy; speed = CONFIG.boarCharge;
          if (d < 1.3 && a.cool <= 0) { a.cool = 4; g.hurt(CONFIG.boarHit, '멧돼지에게 받혔다'); }
          if (a.t <= 0) { a.state = 'wander'; a.cool = Math.max(a.cool, 2.5); }
        } else if (a.cool <= 0 && !nearFire && (d < CONFIG.boarNotice || (p.running && d < CONFIG.boarNotice * 1.7))) { a.state = 'prep'; a.t = 0.8; a.dir = dir8From(dx, dy); SND.play('snort'); }
        else { // 텃밭과 음식 냄새에 이끌린다
          const lure = g.drops.find(dr => dr.items.some(e => ITEMS[e.id].cat === 'food') && Math.hypot(dr.x - a.x, dr.y - a.y) < 40);
          if (lure) to(lure.x, lure.y, 1.6); else { this.wander(a, a.home.x, a.home.y, 30, 1.4, dt); speed = a.ws; mx = a.wx; my = a.wy; }
          if (lure && Math.hypot(lure.x - a.x, lure.y - a.y) < 0.8) { for (const e of lure.items) if (ITEMS[e.id].cat === 'food') e.n = 0; lure.items = lure.items.filter(e => e.n > 0); }
        }
      }
      this.move(a, mx, my, speed, dt);
    }
    this.list = this.list.filter(a => !(a.gone && a.alpha <= 0.01 && a.state === 'flee' && a.t <= 0));
  }
  wander(a, cx, cy, r, sp, dt) {
    a.wanderT -= dt;
    if (a.wanderT <= 0 || Math.hypot(a.tx - a.x, a.ty - a.y) < 0.5) { a.wanderT = this.R.range(2, 5); a.tx = cx + this.R.range(-r, r); a.ty = cy + this.R.range(-r * 0.7, r * 0.7); a.pause = this.R.chance(0.4); }
    const dx = a.tx - a.x, dy = a.ty - a.y, l = Math.hypot(dx, dy) || 1;
    a.wx = dx / l; a.wy = dy / l; a.ws = a.pause ? 0 : sp;
  }
  // 몸 반지름만큼 벽·물건을 피해서 움직인다. 막히면 옆으로 비껴 돌아간다(돌진하는 멧돼지와 밀려나는 중은 비끼지 않는다)
  move(a, mx, my, speed, dt, noSteer) {
    a.moving = speed > 0.05;
    if (!a.moving) return;
    const charge = a.kind === 'boar' && a.state === 'charge';
    if (!charge) a.dir = dir8From(mx, my); else if (!a.dirSet) a.dir = dir8From(mx, my);
    const m = this.g.map, r = a.kind === 'boar' ? 0.45 : 0.32, step = speed * dt;
    const stuck = animalBlocked(m, a.x, a.y, r); // 이미 끼어 있으면 중심만 보고 빠져나온다
    const free = (x, y) => stuck ? !isBlocked(m, x, y) : !animalBlocked(m, x, y, r);
    const ang = Math.atan2(my, mx), offs = charge || noSteer ? [0] : [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8];
    for (const o of offs) {
      const ux = Math.cos(ang + o), uy = Math.sin(ang + o), nx = a.x + ux * step, ny = a.y + uy * step;
      if (free(nx, ny)) { a.x = nx; a.y = ny; if (o && !charge) a.dir = dir8From(ux, uy); return; }
      if (o === 0 && free(nx, a.y)) { a.x = nx; return; } // 벽을 따라 미끄러지기
      if (o === 0 && free(a.x, ny)) { a.y = ny; return; }
    }
    a.wanderT = 0; if (charge) a.t = 0;
  }
  // 렌더러에 넘길 서 있는 물체 목록
  drawables() {
    return this.list.filter(a => a.alpha > 0.01).map(a => ({ y: a.y - 0.3, h: 0.3, draw: (ctx, sx, sy, P) => drawAnimal(ctx, a, sx, sy, P, this.g) }));
  }
  nearest(x, y, r) { let best = null, bd = r; for (const a of this.list) { if (a.gone || a.alpha < 0.5) continue; const d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; best = a; } } return best; }
}

const DIR_VEC = { south: [0, 1], 'south-east': [0.71, 0.71], east: [1, 0], 'north-east': [0.71, -0.71], north: [0, -1], 'north-west': [-0.71, -0.71], west: [-1, 0], 'south-west': [-0.71, 0.71] };

// 테두리용 단색 실루엣 캐시
const SILHOUETTES = {};
function silhouette(name, color) {
  const key = name + color, s = SPRITES[name];
  if (!s || !s.ready) return null;
  if (SILHOUETTES[key]) return SILHOUETTES[key];
  const c = document.createElement('canvas'); c.width = s.img.width; c.height = s.img.height;
  const g = c.getContext('2d'); g.drawImage(s.img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return (SILHOUETTES[key] = c);
}

function drawAnimal(ctx, a, sx, sy, P, game) {
  const x = sx(a.x), y = sy(a.y), k = P / CONFIG.ppm, s = SPRITES[a.sprite];
  ctx.globalAlpha = a.alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, y, P * (a.kind === 'boar' ? 0.6 : 0.45), P * 0.15, 0, 0, 6.283); ctx.fill();
  const bob = a.moving ? Math.round(Math.sin(a.anim * 14) * 1.2) : 0;
  const shake = a.state === 'prep' ? Math.round(Math.sin(a.anim * 60) * 1.5) : 0;
  const outline = game.settings.outlines !== false ? ANIMAL_OUTLINE[a.kind] : null;
  if (s && s.ready) {
    const m = s.meta, row = m.dirs.indexOf(a.dir), cols = m.anims[a.moving ? 'walk' : 'idle'] || m.anims.idle;
    const col = cols[Math.floor(a.anim * 10) % cols.length], [cw, ch] = m.cell, [fx, fy] = m.foot;
    const dx = Math.round(x - fx * k + shake), dy = Math.round(y - fy * k + bob), w = Math.round(cw * k), h = Math.round(ch * k);
    ctx.imageSmoothingEnabled = false;
    if (outline) { const sil = silhouette(a.sprite, outline); if (sil) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(sil, col * cw, row * ch, cw, ch, dx + ox, dy + oy, w, h); }
    ctx.drawImage(s.img, col * cw, row * ch, cw, ch, dx, dy, w, h);
    if (a.flash > 0) { const sil = silhouette(a.sprite, '#ffffff'); if (sil) { ctx.globalAlpha = a.alpha * Math.min(1, a.flash * 8); ctx.drawImage(sil, col * cw, row * ch, cw, ch, dx, dy, w, h); ctx.globalAlpha = a.alpha; } }
  } else { // 에셋 전 임시 도형
    const bw = P * (a.kind === 'boar' ? 1.4 : 1.0), bh = P * (a.kind === 'boar' ? 0.8 : 0.6);
    if (outline) { ctx.fillStyle = outline; ctx.fillRect(x - bw / 2 - 1, y - bh - 1 + bob, bw + 2, bh + 2); }
    ctx.fillStyle = a.flash > 0 ? '#fff' : a.kind === 'boar' ? '#4a3e36' : a.kind === 'pack' ? '#3e3632' : '#b09060';
    ctx.fillRect(x - bw / 2 + shake, y - bh + bob, bw, bh);
  }
  // 아이콘 (색약을 고려해 색과 함께)
  if (outline && a.alpha > 0.5) {
    const icon = a.kind === 'boar' ? '!!' : a.kind === 'pack' || a.kind === 'hostile' ? '!' : a.kind === 'lone' ? '?' : '♥';
    ctx.font = `bold ${Math.max(9, Math.round(P * 0.42))}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = outline;
    ctx.fillText(icon, x, y - P * (a.kind === 'boar' ? 1.9 : 1.6)); ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;
}

// ---- 밤의 습격 (2026-12-08): 텐트 주변에 둔 음식 냄새를 맡고 들개가 온다 ----
// 텐트 안(보관함 아님)·바닥에 둔 음식이 있으면 확률로 습격. 울타리로 둘러쳤거나 밤새 불이 타면 막는다.
function baseEnclosed(game) {
  const m = game.map, b = m.base, S = m.colS, R = 13; if (!b) return false;
  const cx = b.x + b.w / 2, cy = b.y + b.d + 0.6, seen = new Set(), q = [[Math.floor(cx * S), Math.floor(cy * S)]];
  while (q.length) {
    const [x, y] = q.pop(), k = y * m.colW + x;
    if (seen.has(k) || m.col[k]) continue;
    if (Math.hypot(x / S - cx, y / S - cy) > R) return false; // 울타리 밖으로 새어 나갔다
    seen.add(k);
    q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return true;
}
function exposedFood(game) {
  const b = game.map.base, out = []; if (!b) return out; const cx = b.x + b.w / 2, cy = b.y + b.d;
  for (const d of game.drops) if (Math.hypot(d.x - cx, d.y - cy) < 12) out.push(d.items);
  return out.filter(items => items.some(e => ITEMS[e.id].cat === 'food'));
}
function nightRaid(game, ended) {
  const b = game.map.base;
  if (!b || game.day < 2) return null;
  const piles = exposedFood(game); if (!piles.length) return null;
  const chance = ended === 'dogs' ? CONFIG.raidChanceDogs : CONFIG.raidChance;
  if (Math.random() >= chance) return null;
  if (baseEnclosed(game)) { game.mind.add(3); return '울타리 밖에 발자국이 어지럽다. 울타리가 버텼다.'; }
  const fire = game.objects.some(o => game.inBaseArea(o.x, o.y) && ((o.kind === 'torchpost' && o.fuel > 0) || (o.kind === 'campfire' && o.lit && o.fuel > 0)));
  if (fire) return '불 둘레를 맴돈 발자국이 있다. 불이 꺼지지 않아 다행이다.';
  if (alarmNearBase(game)) { // 깡통 소리에 깨서 쫓아냈다: 조금만 잃는다
    for (const items of piles) { const e = items.find(e => ITEMS[e.id].cat === 'food'); if (e) { e.n--; if (e.n <= 0) items.splice(items.indexOf(e), 1); break; } }
    game.drops = game.drops.filter(d => d.items.length); game.mind.add(-1);
    return '한밤중 깡통 소리에 벌떡 일어나 들개들을 쫓아냈다. 음식 하나만 잃었다.';
  }
  let n = 2 + disasterLevel(game), eaten = 0;
  for (const items of piles) for (const e of items) { if (ITEMS[e.id].cat !== 'food') continue; const k = Math.min(e.n, n - eaten); e.n -= k; eaten += k; }
  for (const items of piles) for (let i = items.length - 1; i >= 0; i--) if (items[i].n <= 0) items.splice(i, 1);
  game.drops = game.drops.filter(d => d.items.length);
  game.mind.add(-4);
  if (Math.random() < 0.35) { game.hurt(CONFIG.raidBite, '자다가 들개에게 물렸다'); }
  game.raids = (game.raids || 0) + 1;
  return `밤새 들개들이 캠프 앞을 헤집어 놓았다. 음식 ${eaten}개를 잃었다. 보관함이나 울타리가 있었다면…`;
}

// 동물 몸통(반지름 r)이 막힌 칸에 걸리는지: 가운데와 네 귀퉁이
function animalBlocked(m, x, y, r) {
  return isBlocked(m, x, y) || isBlocked(m, x - r, y) || isBlocked(m, x + r, y) || isBlocked(m, x, y - r * 0.6) || isBlocked(m, x, y + r * 0.4);
}
function freeSpotNear(m, x, y, r) {
  for (let k = 0; k <= 12; k++) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, px = x + Math.cos(a) * k * 0.5, py = y + Math.sin(a) * k * 0.5; if (!animalBlocked(m, px, py, r)) return { x: px, y: py }; if (!k) break; }
  return null;
}
