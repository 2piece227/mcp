// 도시의 생물 (2026-12-10): 사람이 사라진 도시에 남은 것들.
// · 비둘기 떼: 길에서 쪼아 먹다가, 다가가거나 뛰면 한꺼번에 날아오른다 (멀리서 날아오르면 뭔가 지나간다는 뜻)
// · 길고양이: 앉아서 이쪽을 본다. 뛰거나 가까이 가면 달아난다. 천천히 다가가 먹이를 들고 E → 먹인다 (정신력)
// · 쥐: 집에 들어서면 벽을 따라 후다닥 지나간다
// · 첫날 큰길을 가로지르는 들개 무리: 위험이 무엇인지 먼저 보여 준다
const BIRD_GROUND = new Set([G.ASPHALT, G.SIDEWALK, G.PLAZA, G.PARK, G.LOT, G.GRASS, G.FIELD]);
const CAT_GROUND = new Set([G.ALLEY, G.SIDEWALK, G.LOT, G.PLAZA]);
const CAT_FOOD = ['fish', 'fish_grilled', 'fish_dried', 'tuna', 'canned', 'spam', 'spam_grilled'];
const CAT_COLORS = [['#6e6a66', '#8e8a84'], ['#2a2826', '#3c3936'], ['#c98a4a', '#e0a866'], ['#d8d2c6', '#f0ebe0']];

function wildInit(game) { game.wild = { flocks: [], cats: [], rats: [], passers: [], spawnT: 0, R: makeRng((game.map.seed * 131 + 7) >>> 0) }; }
function groundAt(m, x, y) { if (x < 0 || y < 0 || x >= m.W || y >= m.H) return -1; return m.ground[(y | 0) * m.W + (x | 0)]; }

function wildUpdate(game, dt) {
  const W = game.wild || (wildInit(game), game.wild), p = game.player, m = game.map, R = W.R;
  if (game.inside) { ratsUpdate(game, W, dt); return; }
  W.rats.length = 0;
  const running = p.running && p.moving;
  // 새로 놓기: 화면 밖 조금 먼 곳에
  W.spawnT -= dt;
  if (W.spawnT <= 0 && !inLab(game)) {
    W.spawnT = 1.2;
    const night = game.hour() >= 20 || game.hour() < 5;
    for (let k = 0; k < 6 && W.flocks.length < (night ? 1 : 5); k++) {
      const a = R.range(0, 6.283), d = R.range(16, 34), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (BIRD_GROUND.has(groundAt(m, x, y)) && !isBlocked(m, x, y) && !isBlocked(m, x + 1.5, y) && !isBlocked(m, x - 1.5, y)) {
        const n = R.int(3, 7), birds = [];
        for (let i = 0; i < n; i++) birds.push({ x: x + R.range(-1.4, 1.4), y: y + R.range(-0.8, 0.8), h: 0, vx: 0, vy: 0, ph: R.range(0, 6), dir: R.next() < 0.5 ? -1 : 1 });
        W.flocks.push({ x, y, birds, state: 'ground', t: 0 });
      }
    }
    if (W.cats.length < 2 && !night && R.next() < 0.35) {
      const a = R.range(0, 6.283), d = R.range(14, 30), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (CAT_GROUND.has(groundAt(m, x, y)) && !isBlocked(m, x, y)) {
        W.cats.push({ x, y, state: 'sit', t: 0, col: R.pick(CAT_COLORS), face: 1, calm: 0, alpha: 0 });
      }
    }
  }
  // 비둘기
  for (const f of W.flocks) {
    const d = Math.hypot(f.x - p.x, f.y - p.y);
    if (f.state === 'ground' && (d < 4.5 || (running && d < 9) || game.noiseAt && Math.hypot(game.noiseAt.x - f.x, game.noiseAt.y - f.y) < 12)) {
      f.state = 'fly'; f.t = 0;
      const ax = f.x - p.x, ay = f.y - p.y, al = Math.hypot(ax, ay) || 1;
      for (const b of f.birds) { b.vx = (ax / al) * R.range(5, 8) + R.range(-2, 2); b.vy = (ay / al) * R.range(5, 8) + R.range(-2, 2); b.dir = b.vx < 0 ? -1 : 1; }
      if (d < 30) SND.play('flap', { d, n: f.birds.length });
    }
    f.t += dt;
    for (const b of f.birds) {
      b.ph += dt * (f.state === 'fly' ? 22 : 3);
      if (f.state === 'fly') { b.x += b.vx * dt; b.y += b.vy * dt; b.h = Math.min(6, b.h + dt * 4); }
      else if (R.next() < dt * 0.6) { b.x += R.range(-0.25, 0.25); b.dir = R.next() < 0.5 ? -1 : 1; }
    }
  }
  // 가끔 들리는 소리: 앉아 있는 비둘기 구구, 고양이 야옹
  W.ambT = (W.ambT || R.range(4, 9)) - dt;
  if (W.ambT <= 0) {
    W.ambT = R.range(5, 11);
    const gf = W.flocks.filter(f => f.state === 'ground'), sc = W.cats.filter(c => c.state === 'sit' && c.alpha > 0.5);
    if (sc.length && R.next() < 0.35) { const c = sc[0]; SND.play('meow', { d: Math.hypot(c.x - p.x, c.y - p.y) }); }
    else if (gf.length) { const f = gf[0], d = Math.hypot(f.x - p.x, f.y - p.y); if (d < 22) SND.play('coo', { d }); }
  }
  W.flocks = W.flocks.filter(f => !(f.state === 'fly' && f.t > 3) && Math.hypot(f.x - p.x, f.y - p.y) < 55);
  // 고양이
  for (const c of W.cats) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    c.alpha = Math.min(1, c.alpha + dt * 2); c.face = p.x < c.x ? -1 : 1; c.t += dt;
    if (c.state === 'sit' || c.state === 'wary') {
      c.calm = p.moving ? Math.max(0, c.calm - dt) : Math.min(3, c.calm + dt);
      c.state = d < 7 ? 'wary' : 'sit';
      if ((running && d < 10) || (d < 3.2 && p.moving && c.calm < 1) || game.swingFx > 0 && d < 5) { c.state = 'flee'; c.t = 0; SND.play('hiss'); const al = d || 1; c.vx = (c.x - p.x) / al * 6.5; c.vy = (c.y - p.y) / al * 6.5; }
    } else if (c.state === 'flee') {
      const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
      if (!isBlocked(m, nx, ny)) { c.x = nx; c.y = ny; } else { c.vx = -c.vy; c.vy = c.vx; }
      if (c.t > 1.6) c.alpha = Math.max(0, c.alpha - dt * 2.5);
    } else if (c.state === 'fed') {
      if (c.t > 6) { c.state = 'leave'; c.t = 0; }
    } else if (c.state === 'leave') { c.x += dt * 1.6 * c.face * -1; c.alpha = Math.max(0, c.alpha - dt * 0.8); }
  }
  W.cats = W.cats.filter(c => !((c.state === 'flee' || c.state === 'leave') && c.alpha <= 0) && Math.hypot(c.x - p.x, c.y - p.y) < 50);
  passersUpdate(game, W, dt);
  game.noiseAt = null;
}

// 고양이 상호작용
function catTarget(game) {
  const W = game.wild; if (!W || game.inside) return null;
  const p = game.player;
  return W.cats.find(c => (c.state === 'sit' || c.state === 'wary') && Math.hypot(c.x - p.x, c.y - p.y) < 2.6) || null;
}
function heldFood(game) { const s = game.bag.slots[game.quick[game.quickSel]]; return s && CAT_FOOD.includes(s.id) ? s : null; }
function catLabel(game) { return heldFood(game) ? '고양이에게 먹이 주기' : '고양이 (생선이나 통조림을 손에 들면…)'; }
function feedCat(game, c) {
  const s = heldFood(game); if (!s) { game.say('먹을 걸 들고 오면 받아 줄까.'); return; }
  game.bag.takeId(s.id, 1); c.state = 'fed'; c.t = 0;
  game.mind.add(4); SND.play('pickup'); SND.play('meow');
  const fed = game.catsFed = (game.catsFed || 0) + 1;
  game.say(fed === 1 ? '…천천히 먹어. 아무도 안 뺏어 가.' : fed < 4 ? '또 왔구나. 기다렸어.' : '이 동네엔 너랑 나밖에 없나 보다.');
}

// 집 안의 쥐: 들어서면 한두 마리가 벽을 따라 달아난다
function ratsUpdate(game, W, dt) {
  const S = game.inside, r = S.room, R = W.R;
  if (W.ratRoom !== r) {
    W.ratRoom = r; W.rats = [];
    const n = S.b.state === 'looted' ? R.int(1, 3) : R.int(0, 1);
    for (let i = 0; i < n; i++) {
      const y = r.y0 + R.range(1.5, r.y1 - r.y0 - 1.5), fromL = R.next() < 0.5;
      W.rats.push({ x: fromL ? r.x0 + 0.6 : r.x1 - 0.6, y, tx: fromL ? r.x1 - 0.6 : r.x0 + 0.6, t: -R.range(0.4, 1.6), dir: fromL ? 1 : -1 });
    }
  }
  for (const k of W.rats) {
    k.t += dt; if (k.t < 0) continue;
    if (!k.squeak) { k.squeak = true; SND.play('squeak', { d: Math.hypot(k.x - game.player.x, k.y - game.player.y), pan: clamp((k.x - game.player.x) / 8, -0.8, 0.8) }); }
    k.x += k.dir * 7 * dt;
  }
  W.rats = W.rats.filter(k => k.dir > 0 ? k.x < k.tx : k.x > k.tx);
}

// 첫날: 큰길을 가로지르는 들개 무리 (보여 주기만. 가까이 가면 으르렁대며 지나간다)
function passersUpdate(game, W, dt) {
  const p = game.player;
  if (!W.passedOnce && game.day <= 2 && !introActive(game) && p.y > game.map.bigRoad.y0 - 9 && p.y < game.map.bigRoad.y0 + 1 && game.hour() < 18) {
    W.passedOnce = true;
    const dir = p.x < 100 ? 1 : -1, x0 = p.x - dir * 34, y = (game.map.bigRoad.y0 + game.map.bigRoad.y1) / 2;
    for (let i = 0; i < 3; i++) { const a = new Animal('pack', x0 - dir * i * 1.6, y + (i % 2) * 0.9); a.dir = dir > 0 ? 'east' : 'west'; a.moving = true; a.vxp = dir * 4.2; W.passers.push(a); }
    SND.burst({ type: 'lowpass', freq: 500, dur: 0.25, gain: 0.08, buf: 'brown', delay: 0.1 });
  }
  if (W.passers.length && !W.saidPass && W.passers.some(a => Math.abs(a.x - p.x) < 13)) { W.saidPass = true; game.say('…개 떼다. 숨 죽이고, 천천히.'); game.showHint('dogs'); }
  for (const a of W.passers) {
    a.anim += dt; a.x += a.vxp * dt;
    if (Math.hypot(a.x - p.x, a.y - p.y) < 7 && !a.growled) { a.growled = true; SND.burst({ type: 'lowpass', freq: 220, dur: 0.6, gain: 0.16, buf: 'brown' }); game.mind.add(-1); }
  }
  W.passers = W.passers.filter(a => Math.abs(a.x - p.x) < 45);
}

function wildDrawables(game) {
  const W = game.wild, out = []; if (!W) return out;
  if (game.inside) {
    for (const k of W.rats) if (k.t >= 0) out.push({ y: k.y, h: 0.1, draw: (ctx, sx, sy, P) => drawRat(ctx, k, sx, sy, P) });
    return out;
  }
  for (const f of W.flocks) for (const b of f.birds) out.push({ y: b.y + (b.h > 0.5 ? 50 : 0), h: 0.1, draw: (ctx, sx, sy, P) => drawBird(ctx, b, sx, sy, P) });
  for (const c of W.cats) out.push({ y: c.y, h: 0.3, draw: (ctx, sx, sy, P) => drawCat(ctx, c, sx, sy, P, game) });
  for (const a of W.passers) out.push({ y: a.y - 0.3, h: 0.3, draw: (ctx, sx, sy, P) => drawAnimal(ctx, a, sx, sy, P, game) });
  return out;
}

// 옆모습 스프라이트 띠(wl_*): 오른쪽을 보는 그림. flip이면 왼쪽으로 뒤집는다. 발(foot)을 (x, y)에 맞춘다
function drawStrip(ctx, name, anim, t, fps, x, y, scale, flip) {
  const s = SPRITES[name]; if (!s || !s.ready) return false;
  const m = s.meta, cols = m.anims[anim] || Object.values(m.anims)[0], col = cols[Math.floor(t * fps) % cols.length];
  const [cw, ch] = m.cell, [fx, fy] = m.foot, w = cw * scale, h = ch * scale;
  ctx.imageSmoothingEnabled = false;
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1);
  ctx.drawImage(s.img, col * cw, 0, cw, ch, Math.round(-fx * scale), Math.round(-fy * scale), Math.round(w), Math.round(h));
  ctx.restore(); return true;
}
function drawBird(ctx, b, sx, sy, P) {
  const x = sx(b.x), y = sy(b.y), u = Math.max(1, P / 10), lift = b.h * P, k = P / CONFIG.ppm;
  if (b.h < 3) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(x - 2 * u, y - u * 0.5, 4 * u, u); }
  const fly = b.h > 0;
  if (drawStrip(ctx, 'wl_pigeon', fly ? 'fly' : 'peck', b.ph, fly ? 0.6 : 0.9, x, y - lift, k * 0.6, b.dir < 0)) return;
  const by = y - lift - (b.h > 0 ? 0 : Math.abs(Math.sin(b.ph)) * u);
  ctx.fillStyle = '#55555c'; ctx.fillRect(x - 2.5 * u, by - 3 * u, 5 * u, 2.5 * u);
  ctx.fillStyle = '#7a7a84'; ctx.fillRect(x + b.dir * 2 * u - u, by - 4 * u, 2 * u, 2 * u);
  if (b.h > 0) { const w = Math.sin(b.ph) * 3 * u; ctx.fillStyle = '#6a6a72'; ctx.fillRect(x - 5 * u, by - 3 * u - w, 3 * u, u); ctx.fillRect(x + 2 * u, by - 3 * u - w, 3 * u, u); }
}
function drawCat(ctx, c, sx, sy, P, game) {
  const x = sx(c.x), y = sy(c.y), u = Math.max(1, P / 11), [dark, light] = c.col, f = c.face, k = P / CONFIG.ppm;
  ctx.globalAlpha = c.alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, y, 5 * u, 1.5 * u, 0, 0, 6.283); ctx.fill();
  const run = c.state === 'flee' || c.state === 'leave';
  const t = game.realTime + c.x * 0.37;
  if (drawStrip(ctx, 'wl_cat', run ? 'walk' : 'sit', t, c.state === 'leave' ? 9 : run ? 16 : 5, x, y, k, c.state === 'leave' ? f > 0 : run ? c.vx < 0 : f < 0)) {
    // 그림 위에 기분 표시만
  } else if (run) { // 길게 뻗은 몸
    ctx.fillStyle = dark; ctx.fillRect(x - 5 * u, y - 4 * u, 10 * u, 3 * u);
    ctx.fillStyle = light; ctx.fillRect(x + (c.vx > 0 ? 4 : -7) * u, y - 6 * u, 3 * u, 3 * u);
  } else { // 앉은 자세: 몸 + 머리 + 귀 + 꼬리
    ctx.fillStyle = dark; ctx.fillRect(x - 3 * u, y - 6 * u, 6 * u, 6 * u);
    ctx.fillStyle = light; ctx.fillRect(x - 2.5 * u, y - 10 * u, 5 * u, 4 * u);
    ctx.fillStyle = dark; ctx.fillRect(x - 2.5 * u, y - 11 * u, u, u); ctx.fillRect(x + 1.5 * u, y - 11 * u, u, u);
    ctx.fillStyle = '#1a1a18'; ctx.fillRect(x + (f > 0 ? 0 : -2) * u, y - 9 * u, u, u); ctx.fillRect(x + (f > 0 ? 2 : 0) * u - u, y - 9 * u, u, u);
    const sw = Math.sin(game.realTime * 2 + c.x) > 0 ? 1 : 0;
    ctx.fillStyle = dark; ctx.fillRect(x - f * 3 * u - (f > 0 ? 3 : 0) * u, y - (2 + sw) * u, 3 * u, u);
  }
  if (!run) {
    if (c.state === 'wary') { ctx.fillStyle = '#d8b84a'; ctx.font = `bold ${Math.max(8, Math.round(P * 0.35))}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('…', x, y - 12 * u); ctx.textAlign = 'left'; }
    if (c.state === 'fed') { ctx.fillStyle = '#6ab06a'; ctx.font = `bold ${Math.max(8, Math.round(P * 0.35))}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('♥', x, y - 12 * u); ctx.textAlign = 'left'; }
  }
  ctx.globalAlpha = 1;
}
function drawRat(ctx, k, sx, sy, P) {
  const x = sx(k.x), y = sy(k.y), u = Math.max(1, P / 12);
  if (drawStrip(ctx, 'wl_rat', 'run', k.t, 14, x, y, P / CONFIG.ppm * 0.6, k.dir < 0)) return;
  ctx.fillStyle = '#4a4038'; ctx.fillRect(x - 3 * u, y - 2.5 * u, 6 * u, 2.5 * u);
  ctx.fillStyle = '#5a4e44'; ctx.fillRect(x + k.dir * 3 * u - (k.dir > 0 ? 0 : 2 * u), y - 2.5 * u, 2 * u, 2 * u);
  ctx.fillStyle = '#7a6a5e'; ctx.fillRect(x - k.dir * 3 * u - (k.dir > 0 ? 4 * u : 0), y - u, 4 * u, 0.6 * u);
}
