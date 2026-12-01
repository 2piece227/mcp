// 낮밤 밝기와 조명 마스크 (기획서 14장)
// 어둠은 화면 전체를 짙은 남색으로 덮고, 빛이 있는 곳만 둥글게 밝힌다.

// [시각(시), 어둠 불투명도, 덮는 색 r,g,b, 따뜻한 색조 알파]
const LIGHT_KEYS = [
  [0, 0.93, 8, 10, 24, 0],
  [5, 0.93, 8, 10, 24, 0],
  [6, 0.45, 40, 60, 95, 0],     // 새벽빛, 푸른 기운
  [7, 0.0, 0, 0, 0, 0],
  [12, 0.0, 0, 0, 0, 0.05],     // 한낮에는 살짝 따뜻한 색
  [17, 0.0, 0, 0, 0, 0.0],
  [18, 0.18, 120, 60, 20, 0.12], // 노을, 주황빛
  [19, 0.38, 60, 40, 60, 0.05],
  [21, 0.88, 10, 14, 34, 0],     // 거의 깜깜함
  [24, 0.93, 8, 10, 24, 0],
];

function lightAt(hour) {
  hour = ((hour % 24) + 24) % 24;
  for (let i = 0; i < LIGHT_KEYS.length - 1; i++) {
    const a = LIGHT_KEYS[i], b = LIGHT_KEYS[i + 1];
    if (hour >= a[0] && hour <= b[0]) {
      const t = (hour - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return { dark: lerp(a[1], b[1], t), r: lerp(a[2], b[2], t) | 0, g: lerp(a[3], b[3], t) | 0, b: lerp(a[4], b[4], t) | 0, warm: lerp(a[5], b[5], t) };
    }
  }
  return { dark: 0, r: 0, g: 0, b: 0, warm: 0 };
}

class LightLayer {
  constructor(w, h) {
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h;
    this.g = this.c.getContext('2d');
    this.stars = [];
    for (let i = 0; i < 260; i++) this.stars.push({ x: Math.random(), y: Math.random(), s: Math.random() < 0.15 ? 2 : 1, tw: Math.random() * 6.28 });
  }
  // lights: [{x, y (월드 m), r (m), flicker}]  view: renderer.draw()의 반환값 {left, top, P}
  draw(ctx, hour, lights, view, time, openSky) {
    const L = lightAt(hour);
    const W = this.c.width, H = this.c.height;
    if (L.warm > 0.001) { ctx.fillStyle = `rgba(255,170,90,${L.warm})`; ctx.fillRect(0, 0, W, H); }
    if (L.dark < 0.01) return L;
    const g = this.g;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    g.fillStyle = `rgba(${L.r},${L.g},${L.b},${L.dark})`;
    g.fillRect(0, 0, W, H);
    // 빛이 닿는 곳을 둥글게 지운다 (가장자리는 부드럽게)
    g.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const x = (l.x - view.left) * view.P, y = (l.y - view.top) * view.P;
      const r = l.r * view.P * (l.flicker ? 1 + Math.sin(time * 9 + l.x) * 0.03 + Math.sin(time * 23) * 0.02 : 1);
      const grd = g.createRadialGradient(x, y, r * 0.15, x, y, r);
      grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(0.6, 'rgba(0,0,0,0.85)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.c, 0, 0);
    // 따뜻한 노란 빛
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const x = (l.x - view.left) * view.P, y = (l.y - view.top) * view.P, r = l.r * view.P * 0.8;
      const grd = ctx.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, `rgba(255,190,110,${0.16 * L.dark})`); grd.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // 열린 곳의 어둠 위에 은은한 별빛 점
    if (L.dark > 0.5 && openSky) {
      const a = (L.dark - 0.5) * 1.4;
      for (const s of this.stars) {
        const sx = s.x * W, sy = s.y * H;
        if (!openSky(sx, sy)) continue;
        if (lights.some(l => Math.hypot(sx - (l.x - view.left) * view.P, sy - (l.y - view.top) * view.P) < l.r * view.P)) continue;
        ctx.fillStyle = `rgba(220,225,240,${a * (0.35 + 0.25 * Math.sin(time * 1.3 + s.tw))})`;
        ctx.fillRect(sx | 0, sy | 0, s.s, s.s);
      }
    }
    return L;
  }
}
