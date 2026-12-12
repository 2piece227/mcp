// 재해가 켜는 세상 상태의 화면 표현 (얇은 버전): 비, 바람에 날리는 잎, 안개
class Weather {
  constructor(w, h) {
    this.W = w; this.H = h; this.drops = []; this.leaves = [];
    this.fogC = document.createElement('canvas'); this.fogC.width = w; this.fogC.height = h;
    for (let i = 0; i < 260; i++) this.drops.push({ x: Math.random() * w, y: Math.random() * h, s: 0.7 + Math.random() * 0.6 });
    for (let i = 0; i < 40; i++) this.leaves.push({ x: Math.random() * w, y: Math.random() * h, s: 0.6 + Math.random(), r: Math.random() * 6.28, c: Math.random() < 0.5 ? '#8a6a3a' : '#6a7a3a' });
  }
  // 랜턴 반경 배율 (비와 안개 속에서는 빛이 덜 퍼진다)
  lightMul(today) { return today === 'rain' ? 0.85 : today === 'fog' ? 0.75 : 1; }
  draw(ctx, today, level, view, player, dt, dark) {
    const W = this.W, H = this.H;
    if (today === 'rain') {
      ctx.fillStyle = `rgba(30,40,50,${0.18 + 0.04 * level})`; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = `rgba(190,205,215,${dark > 0.6 ? 0.18 : 0.35})`; ctx.lineWidth = 1; ctx.beginPath();
      const n = Math.min(this.drops.length, 160 + level * 50);
      for (let i = 0; i < n; i++) {
        const d = this.drops[i];
        d.y += 520 * d.s * dt; d.x -= 90 * d.s * dt;
        if (d.y > H) { d.y -= H + 20; d.x = Math.random() * (W + 60); }
        if (d.x < -10) d.x += W + 20;
        ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3 * d.s, d.y + 12 * d.s);
      }
      ctx.stroke();
    } else if (today === 'wind') {
      for (const l of this.leaves) {
        l.x += (220 + 60 * level) * l.s * dt; l.y += Math.sin(l.r += dt * 4) * 30 * dt + 20 * dt;
        if (l.x > W + 10) { l.x = -10; l.y = Math.random() * H; }
        if (l.y > H) l.y = 0;
        ctx.fillStyle = l.c; ctx.fillRect(l.x | 0, l.y | 0, 7, 4);
      }
      // 바람 줄기: 옅은 흰 선이 옆으로 스친다 (강풍이 한눈에 보이게)
      ctx.strokeStyle = 'rgba(235,240,230,0.22)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < 14; i++) { const k = (performance.now() / 1000 * (0.55 + (i % 5) * 0.12) + i * 0.137) % 1, y = (i * 97 + Math.sin(i * 3.1) * 60) % H, x = k * (W + 400) - 200; ctx.moveTo(x, y); ctx.lineTo(x + 90 + (i % 3) * 40, y + 4); }
      ctx.stroke();
    } else if (today === 'fog') {
      // 주인공 주변만 트이고 바깥은 짙은 안개
      const g = this.fogC.getContext('2d'), px = (player.x - view.left) * view.P, py = (player.y - 0.9 - view.top) * view.P;
      g.clearRect(0, 0, W, H);
      const a = Math.min(0.92, 0.72 + 0.06 * level) * (1 - dark * 0.6);
      g.fillStyle = `rgba(190,192,188,${a})`; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'destination-out';
      const r = (7 - Math.min(3, level)) * view.P;
      const grd = g.createRadialGradient(px, py, r * 0.3, px, py, r);
      grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(px, py, r, 0, 6.283); g.fill();
      g.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.fogC, 0, 0);
    }
  }
}

// 하루가 시작될 때 재해가 세상에 남기는 것
function applyDayStart(game) {
  const t = game.today, lv = disasterLevel(game), m = game.map, R = makeRng((m.seed + game.day * 131) >>> 0);
  if (t === 'wind') {
    // 떨어진 나뭇가지: 가로수·공원 나무 아래에 나무 재료가 생긴다
    const trees = m.props.filter(p => p.kind === 'tree' && Math.hypot(p.x - game.player.x, p.y - game.player.y) < 160);
    R.shuffle(trees);
    for (const tr of trees.slice(0, 14 + lv * 6)) game.drops.push({ x: tr.x + R.range(-1.2, 1.2), y: tr.y + R.range(0.6, 1.6), items: [{ id: 'wood', n: R.int(1, 2) }], natural: true });
    // 캠프 밖에 둔 물건이 흩어진다
    for (const d of game.drops) if (!d.natural && !d.room && !game.inBaseArea(d.x, d.y)) { d.x += R.range(-4, 4); d.y += R.range(-4, 4); }
  }
}

// 밤이 지날 때: 쌓아둔 식량을 쥐가 갉아먹는다 (캠프 바닥, 내려놓은 더미)
function applyNight(game, endedDisaster, level) {
  const rate = endedDisaster === 'rats' ? Math.min(0.6, CONFIG.ratNightRats + 0.15 * level) : CONFIG.ratNight;
  const eat = (items) => {
    let lost = 0;
    for (const e of items) if (ITEMS[e.id].cat === 'food' || e.id === 'potato') { const k = Math.min(e.n, Math.floor(e.n * rate + Math.random())); /* 확률적 반올림 */ e.n -= k; lost += k; }
    for (let i = items.length - 1; i >= 0; i--) if (items[i].n <= 0) items.splice(i, 1);
    return lost;
  };
  let lost = 0;
  for (const d of game.drops) lost += eat(d.items);
  game.drops = game.drops.filter(d => d.items.length);
  return lost;
}
