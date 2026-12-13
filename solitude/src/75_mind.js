// 정신력과 혼잣말 (기획서 6장). 정신력은 끝까지 숫자로 보여주지 않는다.
const MIND_STAGES = [ // [하한, 이름]
  [70, 'good'], [40, 'normal'], [15, 'low'], [0, 'verylow'],
];
function mindStage(v) { for (const [lo, n] of MIND_STAGES) if (v >= lo) return n; return 'verylow'; }

// 혼잣말 (2026-12-11 다시 씀): 짧은 반말, 눈앞의 구체적인 것, 마른 농담. 조작법·수치 안내는 절대 넣지 않는다 (그건 '안내'와 '알림'의 몫).
const Q_LINES = {
  good: ['괜찮다. 오늘은 진짜로 괜찮다.', '바람이 좋다. 이 도시를 혼자 쓰는 것도 나쁘지 않네.', '어제보다 조금 더 잘하고 있다.', '휘파람이 나온다. 들어 줄 사람은 없지만.', '할 일이 있다는 게 이렇게 든든할 줄이야.'],
  normal: ['신호등이 아직 깜빡인다. 건너는 사람도 없는데.', '조용하다. 귀가 멍할 만큼.', '그 연구소에서 나는 뭘 하고 있었던 걸까.', '말을 안 하면 목소리를 잊어버릴 것 같아서, 그냥 해 본다.', '사람들은 다 어디로 간 걸까. 다 같이, 한꺼번에.'],
  low: ['방금 누가 내 이름을 불렀다. …아니겠지.', '어제 한 일을 오늘 또 하고 있다.', '거울 속 얼굴이 낯설다.', '대답 없는 질문을 너무 많이 했다.', '창문마다 누가 서 있는 것 같다.'],
  verylow: ['조금만 눈 붙이자. 조금만.', '오늘이 며칠이더라. …상관없나.', '이렇게까지 버티는 이유가 뭐였지.', '아무도 없으면, 나는 누구한테 살아 있는 거지.'],
};
// 상황별 (기본 / 정신력 낮을 때). 우선순위 순서
const SITUATION_LINES = [
  ['hpLow',  g => g.stats.hp <= 25,      ['몸이 말을 안 듣는다. 무리했다.', '여기서 쓰러지면, 아무도 모른다.'], ['아파도 걱정해 줄 사람이 없다는 게 더 아프다.']],
  ['thirst', g => g.stats.thirst <= 30,  ['혀가 입천장에 붙는다. 물.', '목이 탄다. 물부터.'], ['수도꼭지를 또 틀어 봤다. 나올 리가 없는데.']],
  ['hunger', g => g.stats.hunger <= 30,  ['배에서 소리가 난다. 듣는 사람도 없는데.', '뭐라도 씹고 싶다. 뭐라도.'], ['배가 고픈 건지 아닌지도 모르겠다.']],
  ['tired',  g => g.status.tired || g.player.stamina < 5, ['다리가 후들거린다. 숨 좀 돌리자.', '오늘은 너무 많이 걸었다.'], ['눈을 감으면 그대로 잠들 것 같다. 길 한가운데서.']],
  ['dark',   g => g.isDarkOutside(),     ['한 치 앞도 안 보인다. 불빛이 필요해.'], ['어둠 속에 누가 서 있다. …전봇대겠지.']],
];

class Mind {
  constructor(game) { this.g = game; this.v = CONFIG.mindStart; this.lastAuto = -999; this.recent = new Map(); this.shadow = null; this.flash = 0; }
  stage() { return mindStage(this.v); }
  add(d) { // 오르내림은 상태 카드의 '마음' 줄에 잠깐 ▲▼로 보인다
    const before = this.v; this.v = clamp(this.v + d, 0, 100);
    this.acc = (this.acc || 0) + (this.v - before);
    if (this.acc >= 1.5) { this.pulse = { up: true, t: 2.2 }; this.acc = 0; }
    else if (this.acc <= -2.5) { this.pulse = { up: false, t: 2.2 }; this.acc = 0; }
  }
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
    if (typeof introActive === 'function' && introActive(this.g)) { this.g.say(inLab(this.g) ? '…여기서 나가는 게 먼저다.' : '…물. 물부터 찾자.'); return; }
    if (st === 'verylow' && Math.random() < 0.3) return; // 가끔 대답이 없다
    for (const [, cond, base, low] of SITUATION_LINES) if (cond(this.g)) { this.g.say(this.pick(Math.random() < this.lowChance() ? low : base)); return; }
    this.g.say(this.pick(Q_LINES[st]));
  }
  // 저절로 나오는 혼잣말: 최소 간격 60초
  update(dt) {
    const g = this.g;
    this.flash = Math.max(0, this.flash - dt);
    if (this.pulse) { this.pulse.t -= dt; if (this.pulse.t <= 0) this.pulse = null; }
    if (!this.hintedCard && this.v < 60) { this.hintedCard = true; g.toast('마음이 조금씩 지쳐 간다. 왼쪽 아래 \'마음\'에 마우스를 올리면 돌보는 법이 보인다.'); }
    // 처음 '낮음'으로 떨어질 때: 회복할 방법을 넌지시 (별, 개, 일과)
    const st = this.stage();
    if (st !== this.lastStage) {
      if ((st === 'low' && !this.hintedLow) || (st === 'verylow' && !this.hintedVeryLow)) {
        if (st === 'low') this.hintedLow = true; else this.hintedVeryLow = true;
        const hints = ['오늘 밤엔 불빛 없는 데서 별이라도 볼까.', '그 개… 다시 만날 수 있을까. 누구라도 곁에 있으면.', '매일 같은 시간에 할 일이 하나쯤 있으면 좋겠다. 물 주기라도.'];
        g.say(hints[(this.hintI = ((this.hintI || 0) + 1)) % hints.length]); this.lastAuto = g.realTime;
      }
      this.lastStage = st;
    }
    if (g.realTime - this.lastAuto < CONFIG.autoSayGap) return;
    if (typeof introActive === 'function' && introActive(g)) { this.lastAuto = g.realTime; return; } // 오프닝(연구소·첫 산길)엔 그 장면 전용 혼잣말만: 동네·가게 얘기가 끼지 않게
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
    const desat = v >= 60 ? 0 : v >= 40 ? lerp(0.25, 0, (v - 40) / 20) : v >= 15 ? lerp(0.6, 0.25, (v - 15) / 25) : lerp(0.92, 0.6, v / 15);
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
    if (v < 30 && !this.shadow && Math.random() < dt * (v < 15 ? 0.04 : 0.015)) {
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

// 상태 카드의 말 (숫자는 끝까지 보여주지 않는다)
const MIND_WORD = { good: ['맑음', '#9cc48a'], normal: ['괜찮음', '#c9c2a8'], low: ['무거움', '#c99a56'], verylow: ['무너지는 중', '#c8604e'] };
const MIND_HELP = ['마음을 돌보는 법', '· 침대에서 푹 자기 (밤새우면 크게 깎인다)', '· 모닥불 곁 의자에 앉아 쉬기', '· 맑은 밤, 불빛 없는 곳에서 별 보기', '· 일기 쓰기 · 라디오 켜 두기', '· 개 길들이고 쓰다듬기', '· 텃밭 물 주기 같은 매일의 일과', '· 초콜릿·황도처럼 단 것', '깎이는 것: 어둠 속을 헤매기, 굶주림, 외로운 밤'];
