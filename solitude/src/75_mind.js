// 정신력과 혼잣말 (기획서 6장). 정신력은 끝까지 숫자로 보여주지 않는다.
const MIND_STAGES = [ // [하한, 이름]
  [70, 'good'], [40, 'normal'], [15, 'low'], [0, 'verylow'],
];
function mindStage(v) { for (const [lo, n] of MIND_STAGES) if (v >= lo) return n; return 'verylow'; }

const Q_LINES = {
  good: ['오늘은 컨디션이 좋다. 무엇이든 해낼 수 있을 것 같다.', '마음속 응어리가 사라진 홀가분한 느낌이다.', '나쁘지 않은 하루다.'],
  normal: ['언젠가부터 머릿속이 복잡해진다.', '이곳엔 고독 말고 아무도 없다.', '오늘도 조용하다.'],
  low: ['언제부터인가 꿈과 현실이 분간되지 않는다.', '방금 무언가 들렸는데.', '오늘이 어제 같고, 어제가 오늘 같다.'],
  verylow: ['졸음이 쏟아진다. 조금만 자고 싶다.', '오늘이 며칠이더라. 아니, 그게 중요한가.', '너는 무엇을 위해 이러고 있지?'],
};
// 상황별 (기본 / 정신력 낮을 때). 우선순위 순서
const SITUATION_LINES = [
  ['hpLow',  g => g.stats.hp <= 25,      ['몸이 말을 안 듣는다.', '이러다 정말 큰일 나겠어.'], ['아파도 걱정해줄 사람이 없다는 게 더 아프다.']],
  ['thirst', g => g.stats.thirst <= 30,  ['목이 바싹 마른다.', '물부터 찾자.'], ['수도꼭지를 틀어도 안 나올 걸 알면서, 또 틀어보게 된다.']],
  ['hunger', g => g.stats.hunger <= 30,  ['배에서 소리가 난다. 듣는 사람도 없는데.', '뭐라도 먹어야 해.'], ['배가 고픈 건지 아닌지 잘 모르겠다.']],
  ['tired',  g => g.status.tired || g.player.stamina < 5, ['다리가 무겁다. 조금만 쉬자.', '오늘은 너무 많이 걸었다.'], ['눈을 감으면 그대로 잠들어버릴 것 같다.']],
  ['dark',   g => g.isDarkOutside(),     ['랜턴 없이는 한 발짝도 못 가겠다.'], ['어둠 속에 누가 서 있는 것 같다.']],
];

class Mind {
  constructor(game) { this.g = game; this.v = CONFIG.mindStart; this.lastAuto = -999; this.recent = new Map(); this.shadow = null; this.flash = 0; }
  stage() { return mindStage(this.v); }
  add(d) { this.v = clamp(this.v + d, 0, 100); }
  // 게임시간 h만큼 (깨어 있을 때)
  tick(h) {
    const g = this.g, C = CONFIG;
    let loss = C.mindPerHour * (g.today === 'calm' ? 2 : 1);
    if (g.isDarkOutside()) loss += C.mindDark;
    if (g.stats.hunger <= 0 || g.stats.thirst <= 0) loss += 1;
    this.add(-loss * h);
  }
  // 줄 고르기: 같은 대사는 하루 안에 반복하지 않는다
  pick(lines) {
    const now = this.g.absHours();
    const fresh = lines.filter(l => !(this.recent.has(l) && now - this.recent.get(l) < 24));
    const l = (fresh.length ? fresh : lines)[Math.floor(Math.random() * (fresh.length || lines.length))];
    this.recent.set(l, now); return l;
  }
  lowChance() { return { good: 0, normal: 0.15, low: 0.5, verylow: 0.8 }[this.stage()]; }
  onQ() {
    const st = this.stage();
    if (st === 'verylow' && Math.random() < 0.3) return; // 가끔 대답이 없다
    for (const [, cond, base, low] of SITUATION_LINES) if (cond(this.g)) { this.g.say(this.pick(Math.random() < this.lowChance() ? low : base)); return; }
    this.g.say(this.pick(Q_LINES[st]));
  }
  // 저절로 나오는 혼잣말: 최소 간격 60초
  update(dt) {
    const g = this.g;
    this.flash = Math.max(0, this.flash - dt);
    // 처음 '낮음'으로 떨어질 때: 회복할 방법을 넌지시 (별, 개, 일과)
    const st = this.stage();
    if (st !== this.lastStage) {
      if ((st === 'low' && !this.hintedLow) || (st === 'verylow' && !this.hintedVeryLow)) {
        if (st === 'low') this.hintedLow = true; else this.hintedVeryLow = true;
        const hints = ['오늘 밤엔 불 꺼진 곳에서 별이라도 볼까.', '누군가 곁에 있으면 조금은 나을 텐데.', '매일 같은 시간에 할 일이 하나쯤 있으면 좋겠다.'];
        g.say(hints[(this.hintI = ((this.hintI || 0) + 1)) % hints.length]); this.lastAuto = g.realTime;
      }
      this.lastStage = st;
    }
    if (g.realTime - this.lastAuto < CONFIG.autoSayGap) return;
    for (const [key, cond, base, low] of SITUATION_LINES) {
      if (!cond(g)) continue;
      if (this.recent.has(key) && g.absHours() - this.recent.get(key) < 6) continue;
      this.recent.set(key, g.absHours()); this.lastAuto = g.realTime;
      g.say(this.pick(Math.random() < this.lowChance() ? low : base)); return;
    }
    if (this.stage() === 'verylow' && Math.random() < dt * 0.02) { this.lastAuto = g.realTime; g.say(this.pick(Q_LINES.verylow)); }
  }
  // 화면 연출: 채도, 가장자리 어둠, 바램, 사람 그림자
  drawWorld(ctx, view, time, dt) {
    const v = this.v, W = ctx.canvas.width, H = ctx.canvas.height;
    const desat = v >= 70 ? 0 : v >= 40 ? lerp(0.25, 0, (v - 40) / 30) : v >= 15 ? lerp(0.6, 0.25, (v - 15) / 25) : lerp(0.92, 0.6, v / 15);
    if (desat > 0.01) {
      ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = `rgba(128,128,128,${desat})`; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (v < 40) { // 가장자리 어둠
      const a = clamp((40 - v) / 40, 0, 1) * 0.55;
      const grd = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.9);
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, `rgba(0,0,0,${a})`);
      ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    }
    if (v < 15) { // 화면이 밝게 바래는 순간
      if (Math.random() < dt * 0.08) this.flash = 1.6;
      if (this.flash > 0) { ctx.fillStyle = `rgba(240,238,230,${Math.sin(this.flash / 1.6 * Math.PI) * 0.45})`; ctx.fillRect(0, 0, W, H); }
    }
    // 화면 가장자리에 사람 그림자가 스쳐 사라짐 (놀라게 하지 않게, 느낌만)
    if (v < 40 && !this.shadow && Math.random() < dt * (v < 15 ? 0.05 : 0.025)) {
      const left = Math.random() < 0.5;
      this.shadow = { x: left ? W * 0.06 : W * 0.94, y: H * (0.35 + Math.random() * 0.4), t: 0 };
    }
    if (this.shadow) {
      const s = this.shadow; s.t += dt; const a = Math.sin(clamp(s.t / 1.4, 0, 1) * Math.PI) * 0.35;
      ctx.fillStyle = `rgba(15,15,18,${a})`;
      ctx.fillRect(s.x - 7, s.y - 46, 14, 34); ctx.beginPath(); ctx.arc(s.x, s.y - 54, 8, 0, 6.283); ctx.fill(); ctx.fillRect(s.x - 6, s.y - 12, 5, 14); ctx.fillRect(s.x + 1, s.y - 12, 5, 14);
      if (s.t > 1.4) this.shadow = null;
    }
  }
  dayText(day) { // 낮음 이하에서는 날짜가 가끔 '?일차'
    const st = this.stage();
    if ((st === 'low' && Math.sin(this.g.realTime * 0.7) > 0.93) || (st === 'verylow' && Math.sin(this.g.realTime * 0.9) > 0.6)) return '?일차';
    return `${day}일차`;
  }
}
