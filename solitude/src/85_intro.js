// 시작 튜토리얼 (2026-12-11 다시 씀): 꺼진 연구소에서 눈을 뜬다 → 손전등 → 빈 병 → 비상구 → 철문이 쾅 닫힘
// → 목이 마르다 → 약수터에서 물을 떠 마신다 → 화면이 조여 닫히고(클로즈 아웃) 도시 위로 「Solitude」
// → 아무 집이나 캠프로 → 작업대 → 모닥불.
// phase: lab(시간 멈춤) → outside → close(조여 닫힘) → title(입력 잠김, 카메라가 도시를 비춘다) → done
// 안내는 두 갈래: 대화 상자의 '안내'(친절한 말투, 무엇을 할지) + 화면 위 화살표(어디로 갈지). 혼잣말은 따로.
const INTRO_TITLE_SEC = 8;    // 타이틀 연출 길이(실제 초)
const INTRO_CLOSE_SEC = 2.6;  // 클로즈 아웃 길이
const INTRO_DRINK_SEC = 3.6;  // 물을 마시고 숨 돌리는 시간 (카메라가 천천히 다가간다)
const INTRO_VIEW = { x: 150, y: 112 }; const INTRO_ZOOM = 0.28; // 타이틀 때 카메라가 내려다보는 곳 (도시 가운데)

// 프롤로그 (2026-12-11): 검은 화면에 글자가 한 줄씩 → 연구소, 몸은 캡슐 안 (체력 칸은 이미 떠 있다)
// → 혼잣말 → 'E 연타' → 캡슐이 들썩이다 김을 뿜으며 열리고 주인공이 걸어 나온다 → 손전등부터 원래 튜토리얼
const PROLOGUE = ['2047년 12월, 하나시.', '사람들이 사라진 지 다섯 달째 되는 겨울.', '도시 아래, 불 꺼진 동면 연구소에서', '캡슐 하나가 아직 깨어나지 않았다.'];
const PROLOGUE_CPS = 13;      // 글자/초
const POD_PUSH = 0.16, POD_DECAY = 0.04; // E 한 번에 차는 양, 초당 빠지는 양 (7번쯤 누르면 열린다, 느리게 눌러도 12번이면 열린다)
function podProp(game) { return game.map.props.find(p => p.kind === 'pod_me'); }
function introStart(game) {
  const L = game.map.lab;
  game.intro = { phase: 'prologue', t: 0, fadeIn: 0, line: 0, ch: 0, hold: 0, steam: [] };
  POD.open = false; POD.shake = 0;
  const pod = podProp(game);
  game.player.x = pod ? pod.x + pod.w / 2 : L.start.x; game.player.y = pod ? pod.y + pod.h - 0.6 : L.start.y; game.player.dir = 'south';
  game.player.hidden = true;
  game.cam.x = game.player.x; game.cam.y = game.player.y - 0.9;
  game.lantern.have = false; game.lantern.on = false;
  game.stats.thirst = 36; // 다섯 달을 누워 있었다: 깨어날 때부터 목이 탄다 (나가는 순간 갑자기 줄지 않게)
  game.gameMinutes = CONFIG.dayStartHour * 60;
  game.hint = null; game.speech = null;
  game.hintsShown.add('start'); game.hintsShown.add('search'); // 일반 안내는 튜토리얼이 대신한다
  game.bag.slots.fill(null); // 처음엔 아무것도 없다 (빈 병은 연구소에서 줍는다)
  dlgClear(game);
  game.tut = { step: 'flash', mark: null };
}
// 안내: 대화 상자에 '안내'로, 화면 위에는 짧게 조작키를 붙여 둔다
// 튜토리얼 패널 (2026-12-11): 화면 위 가운데 큰 카드. 단계가 끝날 때까지 계속 떠 있다. 대화 상자는 혼잣말 몫.
const TUT_STEPS = ['flash', 'exit', 'pipe', 'bottle', 'out', 'spring', 'house', 'search', 'pick', 'claim', 'bench', 'fire'];
const TUT_TITLE = { flash: '손전등 찾기', exit: '비상계단으로', pipe: '지렛대 찾기', bottle: '복도 · 빈 병 챙기기', out: '밖으로', spring: '약수터에서 물 마시기', house: '빈집 찾기', search: '집 안 뒤지기', pick: '물건 줍기', claim: '캠프 정하기', bench: '작업대 놓기', fire: '모닥불 피우기', end: '준비 끝' };
function guide(game, text, keys) {
  const step = game.tut ? game.tut.step : 'end', i = TUT_STEPS.indexOf(step);
  const same = game.tutPanel && game.tutPanel.step === step;
  game.tutPanel = { step, title: TUT_TITLE[step] || '', text, keys: keys || '', n: i >= 0 ? i + 1 : TUT_STEPS.length, t0: same ? game.tutPanel.t0 : game.realTime, tUpd: game.realTime, until: step === 'end' ? game.realTime + 16 : null };
  if (!same) SND.play('chime');
  if (game.hint && game.hint.tut) game.hint = null;
}
function drawTutPanel(game, g) {
  const P = game.tutPanel; if (!P || game.cards || game.sleeping || game.ui.open === 'map' || game.build) return; // 짓기 메뉴와 겹치지 않게
  if (introActive(game) && (game.intro.phase === 'title' || game.intro.phase === 'close' || game.intro.phase === 'drink')) return;
  const now = game.realTime; if (P.until && now > P.until) { game.tutPanel = null; return; }
  const age = now - P.t0, pop = Math.min(1, age / 0.35), fadeOut = P.until ? clamp((P.until - now) / 1, 0, 1) : 1;
  const W = game.inside ? 470 : 900, x = game.inside ? 24 : 960 - W / 2, y = 24 - (1 - smooth(pop)) * 30; // 집 안: 방을 가리지 않게 왼쪽 위
  g.save(); g.globalAlpha = smooth(pop) * fadeOut; g.font = `400 26px ${UI_FONT_BODY}`;
  const lines = wrapLines(g, P.text, W - 80), H = 96 + lines.length * 36 + (P.keys ? 62 : 8);
  // 새 단계: 테두리가 몇 번 반짝인다
  const glow = age < 2.4 ? 0.5 + 0.5 * Math.sin(age * 9) : 0;
  g.fillStyle = 'rgba(14,22,17,0.94)'; roundRect(g, x, y, W, H, 14); g.fill();
  g.lineWidth = 3; g.strokeStyle = `rgba(127,196,154,${0.55 + glow * 0.45})`; g.stroke();
  if (glow) { g.shadowColor = '#7fc49a'; g.shadowBlur = 24 * glow; g.stroke(); g.shadowBlur = 0; }
  g.textBaseline = 'top'; g.textAlign = 'left';
  g.fillStyle = '#7fc49a'; g.font = `700 18px ${UI_FONT_BODY}`; g.fillText(P.step === 'end' ? '튜토리얼 완료' : `튜토리얼  ${P.n} / ${TUT_STEPS.length}`, x + 40, y + 22);
  g.fillStyle = '#f2f6ef'; g.font = `700 32px ${UI_FONT_TITLE}`; g.fillText(P.title, x + 40, y + 46);
  g.fillStyle = '#d4ecd9'; g.font = `400 26px ${UI_FONT_BODY}`; lines.forEach((ln, i) => g.fillText(ln, x + 40, y + 96 + i * 36));
  if (P.keys) { // 키캡
    let kx = x + 40; const ky = y + 96 + lines.length * 36 + 12;
    for (const seg of P.keys.split(' · ')) {
      const sp = seg.indexOf(' '), key = sp > 0 ? seg.slice(0, sp) : seg, label = sp > 0 ? seg.slice(sp + 1) : '';
      g.font = `700 20px ${UI_FONT_BODY}`; const kw = Math.max(40, g.measureText(key).width + 22);
      g.fillStyle = '#e8e2d0'; roundRect(g, kx, ky, kw, 36, 6); g.fill(); g.fillStyle = '#9a9484'; g.fillRect(kx + 3, ky + 31, kw - 6, 3);
      g.fillStyle = '#1a1814'; g.textAlign = 'center'; g.fillText(key, kx + kw / 2, ky + 7); g.textAlign = 'left'; kx += kw + 10;
      if (label) { g.fillStyle = '#c9d8cc'; g.font = `400 20px ${UI_FONT_BODY}`; g.fillText(label, kx, ky + 7); kx += g.measureText(label).width + 26; }
    }
  }
  // 단계가 길어지면 (25초) '여기예요' 하고 한 번 더 조른다
  if (game.tut && game.tut.mark && !game.inside && now - P.tUpd > 25 && Math.sin(now * 4) > 0) { g.fillStyle = '#ffd890'; g.font = `700 20px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText('화살표를 따라가요 ▶', x + W - 30, y + 24); }
  g.restore();
}
function tutMark(game, o, label) { if (game.tut) game.tut.mark = o ? { x: o.x + (o.w || 0) / 2, y: o.y + (o.h || o.d || 0), label } : null; }
function labProp(game, act) { return game.map.props.find(p => p.act === act && !p.gone); }
function introActive(game) { return !!game.intro && game.intro.phase !== 'done'; }
function inLab(game) { const L = game.map.lab, p = game.player; return !!L && (L.areas || [[L.x0, L.y0, L.x1, L.y1]]).some(([a, b, c, d]) => p.x >= a - 1 && p.x <= c + 1 && p.y >= b - 1 && p.y <= d + 1); }
function introTimeFrozen(game) { return !!game.intro && (game.intro.phase === 'prologue' || game.intro.phase === 'pod' || game.intro.phase === 'lab' || game.intro.phase === 'drink' || game.intro.phase === 'close' || game.intro.phase === 'title'); }

// 연구소·철문 소품의 상호작용 (E)
function introAct(game, o) {
  switch (o.act) {
    case 'labdesk': { // 책상 서랍: 꺼진 손전등. 그 뒤엔 붙어 있는 메모
      if (!game.lantern.have) {
        game.lantern.have = true; game.lantern.on = false; game.lantern.charge = CONFIG.lanternHours;
        SND.play('open'); SND.play('pickup');
        game.say('서랍 안에… 손전등. 켜질까.');
        if (game.tut) { game.tut.step = 'flash'; tutMark(game, null); }
        guide(game, '손전등을 찾았어요. F를 눌러 켜 봐요. 켜 두면 건전지가 닳아요.', 'F 손전등');
        return;
      }
      const I = game.intro || {}; I.memo = (I.memo || 0) + 1;
      game.say(I.memo === 1 ? '모니터 옆에 메모. "7/14 전력 자율 모드로 전환. 3번 캡슐은 깰 때까지 둔다."' : I.memo === 2 ? '7월 14일. …다섯 달 전이다. 3번 캡슐이 내 거였나.' : '서랍은 비었다. 볼펜 한 자루뿐.');
      SND.play('click'); return;
    }
    case 'labpipe': {
      o.gone = true; game.bag.add('pipe', 1); SND.play('pickup');
      game.say('천장에서 떨어진 배관이다. 묵직하다. 이거면 비틀 수 있겠다.');
      if (game.tut && game.tut.step === 'pipe') { tutMark(game, labProp(game, 'labexit'), '비상계단 문'); guide(game, '쇠파이프가 생겼어요. 비상계단 문 앞에서 E — 잠시 가만히 서서 문틈을 비틀어요.', 'E 문 비틀기'); }
      return;
    }
    case 'labbottle': {
      o.gone = true; game.bag.add('bottle', 1); game.bag.add('lighter', 1); game.bag.add('canned', 1); SND.play('pickup');
      game.say('빈 병… 옆에 라이터와 통조림 하나. 누가 두고 갔다.');
      game.toast('빈 병 · 라이터 · 통조림을 챙겼다.');
      if (game.tut) { game.tut.step = 'out'; tutMark(game, labProp(game, 'labout'), '출입문'); }
      guide(game, '좋아요. 통조림은 Tab 가방에서 바로 먹을 수 있어요. 복도 끝 출입문으로 나가요.', 'WASD 이동 · E 열기');
      return;
    }
    case 'aptelev': { SND.play('click'); const f = (game.inside && game.inside.floor) || 1;
      game.say(['버튼을 눌러도 불이 안 들어온다. 계단이다.', `층 표시등이 꺼져 있다. 마지막으로 멈춘 층은… 모르겠다.`, '문틈으로 깜깜한 승강로가 보인다. 바람 소리만 올라온다.'][f % 3]); return; }
    case 'elevator': game.say(game.lantern.have ? '버튼을 눌러도 아무 반응이 없다. 전기가 끊겼다.' : '어두워서 잘 보이지 않는다.'); SND.play('click'); return;
    case 'labexit': {
      if (!game.lantern.have) { game.say('문인가. …너무 어둡다. 불빛부터 찾자.'); return; }
      if (!game.shutterTool()) { // 계단으로 가는 문이 휘어서 안 열린다: 연구소 바닥에서 지렛대를 찾는다
        SND.play('rattle'); game.shake = Math.max(game.shake || 0, 0.12);
        const I = game.intro; I.jam = (I.jam || 0) + 1;
        game.say(I.jam === 1 ? '…안 열린다. 문틀이 휘었다. 위층이 내려앉았나.' : I.jam === 2 ? '틈은 있다. 지렛대로 쓸 만한 게 있으면…' : '맨손으로는 꿈쩍도 안 한다.');
        if (game.tut && game.tut.step === 'exit') {
          game.tut.step = 'pipe'; tutMark(game, null); I.pipeT = 0;
          guide(game, '문이 휘어서 안 열려요. 지렛대로 쓸 만한 게 이 방 바닥 어딘가에 있을 거예요. 손전등으로 바닥을 비춰 봐요.', 'F 손전등 · E 줍기');
        }
        return;
      }
      game.search = { target: { type: 'labpry', o, x: o.x + o.w / 2, y: o.iy }, t: 0, dur: 2.4, label: '문 비트는 중' };
      SND.play('rattle'); return;
    }
    case 'labout': // 복도 끝 출입문 → 밖으로
      if (!game.bag.has('bottle') && labProp(game, 'labbottle')) { game.say('…정수기 옆에 빈 병. 가져가는 게 좋겠다.'); return; }
      game.intro.exitT = 0; SND.play('open'); return; // 페이드 후 밖으로 (introUpdate)
    case 'labroom': SND.play('rattle'); game.say(o.n === 0 ? '연구실 2. 잠겼다. 문 유리 너머로 의자가 쓰러져 있다.' : '자료실. 잠겼다. 안쪽에서 무언가 막고 있다.'); return;
    case 'labnotice': SND.play('click'); game.say('게시판. "동면 프로젝트 2차 피험자 대기 — 7월". 이름 대부분에 줄이 그어져 있다.'); return;
    case 'labcal': { SND.play('click'); const I = game.intro || {}; I.cal = (I.cal || 0) + 1;
      game.say(I.cal === 1 ? '벽 달력. 9월 장이 펼쳐져 있다. 날짜마다 X가 쳐져 있다.' : '9월 20일에서 X가 멈췄다. 7월 이후에도 누군가 여기 있었다.'); return; }
    case 'labcooler': SND.play('click'); game.say(game.bag.has('bottle') || !labProp(game, 'labbottle') ? '물통이 바싹 말랐다. 한 방울도 없다.' : '정수기 물통이 비었다. …옆에 빈 병이 하나 있다.'); return;
    case 'spring': return springAct(game, o);
    case 'labdoor':
      SND.play('rattle');
      game.say(game.intro && game.intro.slamSaid ? '꿈쩍도 하지 않는다.' : '열리지 않는다.');
      return;
  }
}

// 연구소 안 혼잣말: 그 자리에 처음 갔을 때 한 번씩 (짧게, 담담하게)
const LAB_LINES = [
  { id: 'pods', x: 339.2, y: 22, r: 2.6, line: '옆 캡슐 두 개는 비어 있다. 뚜껑이 안에서 열렸다.' },
  { id: 'pods2', x: 343.2, y: 22, r: 2.0, after: 'pods', line: '…먼저 깬 사람이 있다. 어디로 갔을까.' },
  { id: 'redlamp', x: 340, y: 16.2, r: 2.4, line: '비상등만 깜빡인다. 전기가 아주 조금 남았다.' },
  { id: 'dark', x: 334, y: 30, r: 4, dark: true, line: '벽을 더듬는다. 차갑다.' },
  { id: 'ceiling', x: 328.4, y: 29.4, r: 3.2, lit: true, line: '천장 배관이 내려앉았다. 여기도 무너지는 중인가.' },
  { id: 'elev', x: 351.2, y: 16.4, r: 2.2, line: '엘리베이터. 표시등이 꺼져 있다.' },
  { id: 'thirst', x: 331.2, y: 21.5, r: 99, lit: true, line: '목이 바짝 탄다. 물… 물부터.' },
  { id: 'stairs', x: 329, y: 10.5, r: 2.4, line: '계단. 한 층, 두 층… 생각보다 깊이 묻혀 있었다.' },
  { id: 'hall', x: 326.5, y: 4.8, r: 2.6, line: '복도. 형광등 하나가 겨우 버틴다.' },
  { id: 'cart', x: 316.4, y: 5.4, r: 2.4, line: '카트가 넘어져 있다. 다들 서둘러 나갔다.' },
  { id: 'papers', x: 311.6, y: 5.8, r: 2.0, line: '바닥에 서류. 밟힌 발자국이 말라붙었다.' },
];
function labMonologue(game, I, p) {
  if (game.dlg && game.dlg.cur) return; // 말이 겹치지 않게
  I.seenLines = I.seenLines || {};
  for (const L of LAB_LINES) {
    if (I.seenLines[L.id] || Math.hypot(p.x - L.x, p.y - L.y) > L.r) continue;
    if (L.after && !I.seenLines[L.after]) continue;
    if (L.dark && game.lantern.on) continue;
    if (L.lit && !game.lantern.on) continue;
    I.seenLines[L.id] = true; game.say(L.line); return;
  }
}
// 휜 비상계단 문을 쇠파이프로 비틀어 열었다 → 계단을 올라 밖으로 (introUpdate의 exitT가 페이드)
function labPryDone(game) {
  SND.play('slam'); game.shake = Math.max(game.shake || 0, 0.3);
  game.say('…끼익. 열렸다. 계단 위에서 찬 바람이 내려온다.');
  const o = labProp(game, 'labexit');
  if (o) { o.kind = 'labdoor_open'; o.solid = false; delete o.act; setCollision(game.map, o.x, o.y, o.w, o.h, 0); }
  const S = game.tut; if (S) { S.step = 'bottle'; tutMark(game, labProp(game, 'labbottle'), '빈 병'); }
  guide(game, '문이 열렸어요. 계단을 올라가 복도를 따라가요. 가는 길에 빈 병이 있어요 — 물을 담을 수 있어요.', 'WASD 이동 · E 줍기');
}
// 매 프레임 (game.update 안에서 이동 처리 뒤에 부른다). true를 돌려주면 이동 입력을 막는다
function introUpdate(game, dt) {
  const I = game.intro; if (!I || I.phase === 'done') return false;
  I.t += dt;
  if (I.fadeIn > 0) I.fadeIn = Math.max(0, I.fadeIn - dt);
  const inp = game.input, press = inp.hit('KeyE') || inp.hit('Space') || inp.hit('Enter');
  if (I.phase === 'prologue') {
    const line = PROLOGUE[I.line];
    if (I.out != null) { I.out += dt; if (I.out >= 1.4) { I.phase = 'pod'; I.t = 0; I.out = null; I.fadeIn = 1.6; } return true; }
    if (I.ch < line.length) { I.ch = Math.min(line.length, I.ch + dt * PROLOGUE_CPS); if (press) I.ch = line.length; if (Math.floor(I.ch) !== I.lastCh) { I.lastCh = Math.floor(I.ch); if (I.lastCh % 2) SND.play('click'); } }
    else { I.hold += dt; if (press || I.hold > (I.line === PROLOGUE.length - 1 ? 2.2 : 1.1)) { I.hold = 0; if (I.line < PROLOGUE.length - 1) { I.line++; I.ch = 0; } else I.out = 0; } }
    return true;
  }
  if (I.phase === 'pod') {
    POD.shake = Math.max(0, POD.shake - dt);
    if (!I.s1 && I.t > 1.4) { I.s1 = true; game.say('…춥다.'); }
    if (!I.s2 && I.t > 3.4) { I.s2 = true; game.say('눈앞이 뿌옇다. 유리…? 갇혀 있다.'); }
    if (I.mash == null && I.t > 5.6) { I.mash = 0; game.say('밀어야 한다. 힘껏.'); SND.play('chime'); }
    if (I.mash != null && I.openT == null) {
      I.mash = Math.max(0, I.mash - POD_DECAY * dt);
      if (press) { I.mash = Math.min(1, I.mash + POD_PUSH); POD.shake = 0.25; game.shake = Math.max(game.shake || 0, 0.12); SND.play('chop'); I.pressed = (I.pressed || 0) + 1; if (I.pressed >= 12) I.mash = 1; }
      if (!I.s3 && I.mash > 0.5) { I.s3 = true; game.say('…조금만 더.'); }
      if (I.mash >= 1) { // 열린다: 쉭 — 김이 뿜어져 나오고 뚜껑이 젖혀진다
        I.openT = 0; POD.open = true; POD.shake = 0; game.shake = 0.5; SND.play('static'); SND.play('shutter');
        const pod = podProp(game); if (pod) for (let i = 0; i < 60; i++) { const a = Math.random() * 6.283, v = 0.8 + Math.random() * 2.2; I.steam.push({ x: pod.x + pod.w / 2 + (Math.random() - 0.5) * 1.4, y: pod.y + 0.5 + Math.random() * 2.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 0.6, t: 0, life: 1.2 + Math.random() * 1.6, r: 0.12 + Math.random() * 0.22 }); }
      }
    }
    if (I.openT != null) {
      I.openT += dt; const pod = podProp(game), p = game.player;
      if (I.openT > 0.9 && p.hidden) { p.hidden = false; p.dir = 'south'; game.say('…하아.'); }
      if (!p.hidden && I.openT < 1.9 && pod) { // 한 걸음씩 걸어 나온다
        const L = game.map.lab, f = smooth(clamp((I.openT - 0.9) / 1.0, 0, 1));
        p.x = lerp(pod.x + pod.w / 2, L.start.x, f); p.y = lerp(pod.y + pod.h + 0.15, L.start.y, f); p.moving = f < 1; p.anim += dt;
      }
      if (I.openT >= 2.2) { I.phase = 'lab'; I.t = 0; I.saidWake = true; game.player.moving = false; game.say('여긴… 어디지.'); }
    }
    return true;
  }
  if (I.phase === 'lab') {
    if (!I.saidWake && I.t > 1.2) { I.saidWake = true; game.say('…여기가 어디지.'); }
    const T = game.tut, p = game.player;
    if (!I.hinted && I.t > 2.8 && T && T.step === 'flash' && !game.lantern.have) { I.hinted = true; guide(game, 'WASD로 걸을 수 있어요. 불이 다 나갔어요. 손전등 같은 게 어딘가 있을 거예요 — 책상·서랍 앞에서 E로 뒤져 봐요.', 'WASD 이동 · E 뒤지기'); }
    if (I.hinted && !I.markDesk && I.t > 16 && !game.lantern.have) { I.markDesk = true; tutMark(game, labProp(game, 'labdesk'), '책상'); game.say('저 구석… 책상인가. 서랍이 있겠지.'); }
    if (T && T.step === 'flash' && game.lantern.have && game.lantern.on) { // 손전등을 켰다 → 비상계단 문
      T.step = 'exit'; tutMark(game, labProp(game, 'labexit'), '비상계단 문'); SND.play('click');
      game.say('…켜진다. 다행이다.');
      guide(game, '손전등은 F로 켜고 끌 수 있어요. 켜 두면 건전지가 닳아요. 위쪽 벽의 비상계단 문으로 가 봐요.', 'F 손전등 · E 열기');
    }
    if (T && T.step === 'pipe' && I.pipeT != null) { I.pipeT += dt; if (I.pipeT > 14 && !I.markPipe && labProp(game, 'labpipe')) { I.markPipe = true; tutMark(game, labProp(game, 'labpipe'), '쇠파이프'); } }
    labMonologue(game, I, p);
    if (I.exitT != null) { // 비상계단: 어두워졌다가 밖에서 밝아진다
      I.exitT += dt; if (I.exitT < 0) return true; game.fade = Math.min(1, I.exitT / 0.7);
      if (I.exitT >= 0.8) {
        const L = game.map.lab; game.player.x = L.exitTo.x; game.player.y = L.exitTo.y; game.player.dir = 'south';
        game.cam.x = game.player.x; game.cam.y = game.player.y - 0.9;
        game.gameMinutes = CONFIG.dayStartHour * 60 + 30; // 새벽 06:30
        I.phase = 'outside'; I.t = 0; I.exitT = null; I.slamT = 0.9; game.hint = null; tutMark(game, null); game.tutPanel = null; dlgClear(game); // 연구소에서 밀린 말은 밖으로 끌고 나오지 않는다
      }
      return true;
    }
    return false;
  }
  if (I.phase === 'outside') {
    game.fade = Math.max(0, game.fade - dt * 1.5);
    if (I.slamT != null) {
      I.slamT -= dt;
      if (I.slamT <= 0) { I.slamT = null; SND.play('slam'); game.shake = 0.5; I.slamSaid = true; game.say('…!'); I.sayLater = 1.6; }
    }
    if (I.sayLater != null) { I.sayLater -= dt; if (I.sayLater <= 0) { I.sayLater = null; game.say('닫혔다. 안에서 잠긴 것처럼.'); I.thirstT = 2.4; } }
    if (I.thirstT != null) {
      I.thirstT -= dt;
      if (I.thirstT <= 0) {
        I.thirstT = null; game.say('목이 탄다. 얼마나 누워 있었던 거지.');
        const sp = game.map.props.find(p => p.act === 'spring');
        if (game.tut) { game.tut.step = 'spring'; tutMark(game, sp, '약수터'); }
        guide(game, '길 아래에 약수터가 있어요. 화살표를 따라가서 E — 빈 병에 물을 떠 마셔요.', 'WASD 이동 · E 물 뜨기');
      }
    }
    return false;
  }
  if (I.phase === 'drink') { // 마시고 숨 돌리기: 잠깐 서서, 내려다본다
    game.player.moving = false;
    if (!I.drinkSaid && I.t > 1.8) { I.drinkSaid = true; game.say('…이제 좀 살겠다. 근데 여긴 어디지.'); }
    if (I.t >= INTRO_DRINK_SEC) { I.phase = 'close'; I.t = 0; }
    return true;
  }
  if (I.phase === 'close') { // 클로즈 아웃: 화면이 동그랗게 조여 닫힌다
    game.player.moving = false;
    if (I.t >= INTRO_CLOSE_SEC + 0.6) { I.phase = 'title'; I.t = 0; SND.play('title'); dlgClear(game); }
    return true;
  }
  if (I.phase === 'title') {
    game.player.moving = false;
    if (I.t > 2.5 && I.t < INTRO_TITLE_SEC - 1.1 && (game.input.hit('Enter') || game.input.hit('Escape') || game.input.hit('Space'))) I.t = INTRO_TITLE_SEC - 1.1;
    if (I.t >= INTRO_TITLE_SEC) {
      I.phase = 'done'; game.cam.zoom = CONFIG.zoomDefault; game.fade = 1;
      game.cam.x = game.player.x; game.cam.y = game.player.y - 0.9;
      game.gameMinutes = Math.max(game.gameMinutes, 7 * 60);
      game.currentPlace = null; game.hud.lastBannerAt = -999;
      tutAfterTitle(game);
    }
    return true;
  }
  return false;
}

// 카메라 (game.update의 카메라 계산 뒤에 덮어쓴다)
function introCamera(game) {
  const I = game.intro; if (!I) return;
  if (I.phase === 'drink' || I.phase === 'close') { // 천천히 주인공에게 다가간다
    const k = I.phase === 'drink' ? smooth(I.t / INTRO_DRINK_SEC) : 1;
    game.cam.zoom = CONFIG.zoomDefault * (1 + 0.35 * k); game.cam.x = game.player.x; game.cam.y = game.player.y - 0.9; return;
  }
  if (I.phase !== 'title') return;
  // 검은 화면이 걷히면 이미 도시 위: 천천히 옆으로 흘러간다 (끝은 다시 검게 → 주인공에게)
  const t = I.t;
  game.cam.zoom = INTRO_ZOOM + t * 0.004;
  const P = CONFIG.ppm * game.cam.zoom, hw = CONFIG.viewW / 2 / P, hh = CONFIG.viewH / 2 / P;
  game.cam.x = clamp(INTRO_VIEW.x - 14 + t * 3.2, hw, FIXED.townW - hw); game.cam.y = clamp(INTRO_VIEW.y - t * 0.8, hh, game.map.H - hh);
}
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

// 연구소 안의 빛: 붉은 비상등과 바닥에서 빛나는 손전등
function introLights(game, lights) {
  if (!inLab(game)) return;
  if (!game.lantern.have) lights.push({ x: 349, y: 26.4, r: 1.1 + Math.sin(game.realTime * 1.3) * 0.12 }); // 책상 모니터의 대기 불빛
  lights.push({ x: 340, y: 14.8, r: Math.sin(game.realTime * 2.2) > 0.2 ? 3.2 : 1.2 });
  const t = game.realTime, flick = Math.sin(t * 13) + Math.sin(t * 7.3) > 1.3 ? 0.4 : 1; // 복도 형광등: 하나는 깜빡이고 하나는 겨우
  lights.push({ x: 326.2, y: 4.4, r: 3.4 * flick }); lights.push({ x: 313, y: 4.4, r: Math.sin(t * 0.7) > 0.85 ? 2.2 : 0.6 });
  lights.push({ x: 304.25, y: 3.4, r: 1.6 }); // 출입문 위 비상구 표시등
  lights.push({ x: 329, y: 9.6, r: 1.2 });
  const pod = podProp(game); // 캡슐 계기판 불빛: 닫혀 있을 땐 푸르게 숨 쉬고, 열린 뒤엔 은은하게 남는다
  if (pod) lights.push({ x: pod.x + pod.w / 2, y: pod.y + pod.h * 0.6, r: POD.open ? 2.6 : 3.6 + Math.sin(game.realTime * 2) * 0.4 });
}
function introDrawWorld(game, g, view) {
  if (!inLab(game)) return;
  const I = game.intro, L = game.map.lab;
  if (L.areas) { // 연구소 바깥은 새까맣게 (벽 높이만큼 위로 여유)
    g.save(); // 바닥 사각형마다 '그 바깥'으로 잘라 겹치면 = 모든 바닥의 바깥
    for (const [a, b, c, d] of L.areas) { const x0 = (a - 1 - view.left) * view.P, y0 = (b - 3.5 - view.top) * view.P, x1 = (c + 1 - view.left) * view.P, y1 = (d + 0.98 - view.top) * view.P; g.beginPath(); g.rect(0, 0, CONFIG.viewW, CONFIG.viewH); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip('evenodd'); }
    g.fillStyle = '#050505'; g.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH); g.restore();
  }
  if (I && I.steam && I.steam.length) { // 캡슐이 열릴 때 뿜어 나오는 찬 김
    const dt = 1 / 60;
    for (const s of I.steam) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.97; s.vy *= 0.97; }
    I.steam = I.steam.filter(s => s.t < s.life);
    for (const s of I.steam) { const a = (1 - s.t / s.life) * 0.22, r = (s.r + s.t * 0.45) * view.P; g.fillStyle = `rgba(215,228,236,${a})`; g.beginPath(); g.arc((s.x - view.left) * view.P, (s.y - view.top) * view.P - view.P * 0.8, r, 0, 6.283); g.fill(); }
  }
  if (I && I.phase === 'pod' && !POD.open) { // 캡슐 안의 푸른 불빛이 숨 쉬듯
    const pod = podProp(game); if (pod) { const x = (pod.x + pod.w / 2 - view.left) * view.P, y = (pod.y + pod.h * 0.5 - view.top) * view.P - view.P, r = 3 * view.P, a = 0.18 + 0.08 * Math.sin(game.realTime * 2);
      const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, `rgba(120,190,255,${a})`); grd.addColorStop(1, 'rgba(120,190,255,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; }
  }
  const on = Math.sin(game.realTime * 2.2) > 0.2;
  if (on) { // 비상등 붉은 빛
    const x = (340 - view.left) * view.P, y = (14.8 - view.top) * view.P, r = 4 * view.P;
    const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, 'rgba(200,30,20,0.35)'); grd.addColorStop(1, 'rgba(200,30,20,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ff5040'; g.fillRect(Math.round(x - 4), Math.round(y - view.P * 2.6), 8, 4);
  }
}

// UI: 처음 깨어날 때 검은 화면에서 밝아짐, 타이틀 글자
function introDrawUI(game, g) {
  const I = game.intro; if (!I) return;
  if (I.phase === 'prologue') { // 검은 화면에 한 줄씩 찍히는 글
    g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, 1920, 1080);
    const fade = I.out != null ? 1 - clamp(I.out / 1.2, 0, 1) : 1;
    g.globalAlpha = fade; g.textAlign = 'left'; g.textBaseline = 'middle';
    const x0 = 560, y0 = 400;
    for (let i = 0; i <= I.line; i++) {
      const txt = i < I.line ? PROLOGUE[i] : PROLOGUE[i].slice(0, Math.floor(I.ch));
      g.fillStyle = i === 0 ? '#e8dcc0' : 'rgba(230,224,208,0.88)'; g.font = i === 0 ? `700 44px ${UI_FONT_TITLE}` : `400 34px ${UI_FONT_TITLE}`;
      g.fillText(txt + (i === I.line && I.ch < PROLOGUE[i].length && Math.sin(game.realTime * 12) > 0 ? '▌' : ''), x0, y0 + i * 70 + (i ? 20 : 0));
    }
    g.fillStyle = 'rgba(230,224,208,0.4)'; g.font = `400 20px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText('E · 넘기기', 1880, 1040);
    g.restore(); return;
  }
  if (I.fadeIn > 0) { g.fillStyle = `rgba(0,0,0,${clamp(I.fadeIn / 1.6, 0, 1)})`; g.fillRect(0, 0, 1920, 1080); }
  if (I.phase === 'pod' && I.mash != null && I.openT == null) { // E 연타 게이지
    const t = game.realTime, bob = Math.abs(Math.sin(t * 9)) * 6, cx = 960, y = 690, W = 560;
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(10,14,18,0.86)'; roundRect(g, cx - W / 2 - 30, y - 70, W + 60, 170, 16); g.fill();
    g.strokeStyle = 'rgba(140,200,255,0.7)'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#e8e2d0'; roundRect(g, cx - 160, y - 50 - bob, 64, 60, 8); g.fill(); g.fillStyle = '#9a9484'; g.fillRect(cx - 156, y + 4 - bob, 56, 5);
    g.fillStyle = '#1a1814'; g.font = `700 36px ${UI_FONT_BODY}`; g.fillText('E', cx - 128, y - 21 - bob);
    g.fillStyle = '#f2f6ef'; g.font = `700 34px ${UI_FONT_TITLE}`; g.textAlign = 'left'; g.fillText('연타!  캡슐 열기', cx - 76, y - 20);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(cx - W / 2, y + 40, W, 22);
    const f = I.mash; g.fillStyle = f > 0.75 ? '#ffd890' : '#8cc8ff'; g.fillRect(cx - W / 2, y + 40, W * f, 22);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.strokeRect(cx - W / 2, y + 40, W, 22);
    g.restore();
  }
  if (I.phase === 'close') {
    const v = game.view, k2 = 1920 / CONFIG.viewW, p = game.player;
    const cx = v ? (p.x - v.left) * v.P * k2 : 960, cy = v ? (p.y - 0.9 - v.top) * v.P * k2 : 540;
    const t = I.t, r = t < 1.5 ? lerp(1200, 120, smooth(t / 1.5)) : t < 2.0 ? 120 : lerp(120, 0, smooth((t - 2.0) / (INTRO_CLOSE_SEC - 2.0))); // 주인공만 남기고 조였다가, 잠깐 멈춘 뒤 닫힌다
    g.save(); g.fillStyle = '#000'; g.beginPath(); g.rect(0, 0, 1920, 1080);
    if (r > 1) { g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, Math.PI * 2); } // evenodd라 방향 상관없이 구멍 (반시계 0→6.283은 거의 0도짜리 호가 된다)
    g.fill('evenodd'); g.restore();
    return;
  }
  if (I.phase !== 'title') return;
  const t = I.t, T = INTRO_TITLE_SEC;
  const blk = t < 1.6 ? 1 - smooth(t / 1.6) : t > T - 1.1 ? smooth((t - (T - 1.1)) / 1.1) : 0; // 검은 화면에서 도시가 밝아지고, 끝에 다시 검게
  if (blk > 0) { g.fillStyle = `rgba(0,0,0,${blk})`; g.fillRect(0, 0, 1920, 1080); }
  const a = t < 1.8 ? 0 : t < 3.6 ? (t - 1.8) / 1.8 : t < T - 1.4 ? 1 : Math.max(0, (T - t) / 1.4);
  // 위아래 영화 띠
  const bar = 110 * smooth(Math.min(1, (T - t) / 1.2));
  g.fillStyle = '#000'; g.fillRect(0, 0, 1920, bar); g.fillRect(0, 1080 - bar, 1920, bar);
  if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 18;
  g.fillStyle = '#efe8d6'; g.font = `300 148px ${UI_FONT_TITLE}`;
  if ('letterSpacing' in g) g.letterSpacing = '18px';
  g.fillText('Solitude', 960, 470);
  if ('letterSpacing' in g) g.letterSpacing = '6px';
  g.font = `400 30px ${UI_FONT_TITLE}`; g.fillStyle = 'rgba(239,232,214,0.85)';
  g.fillText('하나시 · 인구 0명', 960, 590);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.restore();
}


// 약수터 (E): 빈 병마다 깨끗한 물을 받는다. 병이 없으면 손으로 떠 마신다.
function springAct(game, o) {
  const I = game.intro;
  if (I && I.phase === 'outside' && game.tut && game.tut.step === 'spring') {
    if (!game.bag.takeId('bottle', 1)) { game.say('담을 게 없다.'); return; }
    SND.play('drink'); game.stats.thirst = Math.min(100, game.stats.thirst + 45);
    game.bag.add('water', 1); // 한 병 더 받아 둔다
    game.say('…차다. 살 것 같다.');
    game.hint = null; tutMark(game, null); game.tut.step = 'title'; game.tutPanel = null;
    I.phase = 'drink'; I.t = 0; game.player.moving = false;
    return;
  }
  if (game.season && game.season() === 'winter' && game.today === 'cold') { game.say('약수가 얼어붙었다.'); return; }
  let n = 0; while (game.bag.takeId('bottle', 1)) { game.bag.add('water', 1); n++; }
  SND.play('drink');
  if (n) game.toast(`약수를 받았다. 깨끗한 물 ${n}병.`);
  else { game.stats.thirst = Math.min(100, game.stats.thirst + 20); game.say('손으로 떠 마셨다. 병이 있으면 담아 갈 텐데.'); }
}

// 타이틀 뒤 튜토리얼 (2026-12-11): 아무 집이나 캠프로 → 작업대(집 안) → 모닥불(현관 앞) → 밤과 징조
// 첫 집(map.firstHouse)을 가리키지만, 다른 집을 캠프로 삼아도 다음 단계로 넘어간다.
function tutAfterTitle(game) {
  game.tut = { step: 'house', mark: null };
  const f = game.map.firstHouse; tutMark(game, f, '빈집');
  game.say('밤이 오기 전에 지낼 곳부터.');
  guide(game, '마을까지 내려가요. 화살표가 가리키는 집이 비어 있는 것 같아요. Shift를 누른 채 걸으면 달려요.', 'WASD 이동 · Shift 달리기 · M 지도');
}
function tutEnd(game) { game.tut = null; if (game.hint && game.hint.tut) game.hint = null; }
function tutStep(game, step, text, keys) { game.tut.step = step; SND.play('click'); guide(game, text, keys); }
function tutLock() { return false; }
function tutCamera() {}
function tutUpdate(game) {
  const t = game.tut; if (!t || introActive(game)) return;
  const f = game.map.firstHouse, p = game.player, base = game.map.base;
  if (t.step === 'house') {
    if (game.inside) { tutMark(game, null); tutStep(game, 'search', '안이 조용해요. 냉장고·찬장 같은 가구 앞에서 E를 누르고 있으면 뒤져요.', 'E 뒤지기'); }
    else if (f && Math.hypot(f.x + f.w / 2 - p.x, f.y + f.d - p.y) < 4 && !t.doorSaid) { t.doorSaid = true; guide(game, '문 앞이에요. E로 들어가요.', 'E 들어가기'); }
  } else if (t.step === 'search') {
    const R = game.inside && game.inside.room;
    if (!game.inside) { t.step = 'house'; tutMark(game, f, '빈집'); }
    else if (R && R.furn.some(q => q.searchable && q.searched)) tutStep(game, 'pick', '물건이 바닥에 튀어나왔어요. 다가가 E로 주워요. 주운 건 Tab 가방에서 볼 수 있어요.', 'E 줍기 · Tab 가방');
  } else if (t.step === 'pick') {
    if (game.bag.has('wood') || (game.inside && !game.drops.some(d => d.loot && dropHere(game, d) && Math.hypot(d.x - p.x, d.y - p.y) < 12))) tutStep(game, 'claim', '잘했어요. 이제 침대에 다가가 E — 이 집을 캠프로 삼아요. 캠프는 언제든 다른 집으로 옮길 수 있어요.', 'E 침대');
  } else if (t.step === 'claim') {
    if (base) tutStep(game, 'bench', '여기가 캠프예요. B를 눌러 짓기 → 작업대(나무 3 · 고철 2)를 집 안에 놓아요. 재료는 방금 뒤진 곳에서 나왔을 거예요.', 'B 짓기 · 클릭 놓기 · R 돌리기');
  } else if (t.step === 'bench') {
    if (game.objects.some(o => o.kind === 'workbench')) tutStep(game, 'fire', '작업대 앞에서 E를 누르면 무엇을 만들 수 있는지 보여요. 이번엔 밖으로 나가 현관 앞(점선 원 안)에 모닥불을 피워요. B → 모닥불(나무 3).', 'B 짓기 · E 작업대');
  } else if (t.step === 'fire') {
    const cf = game.objects.find(o => o.kind === 'campfire');
    if (cf && !cf.lit && !t.lightSaid) { t.lightSaid = true; tutMark(game, { x: cf.x - 0.5, y: cf.y - 0.6, w: 1, h: 0.6 }, '모닥불'); guide(game, '모닥불을 놓았어요. 다가가 E를 누르면 라이터로 불을 붙여요.', 'E 불 붙이기'); }
    if (cf && cf.lit) {
      tutMark(game, null);
      tutEnd(game); SND.play('pickup');
      game.say('불이 있으니 조금은 사람 사는 곳 같다.');
      guide(game, '준비 끝! 낮에는 도시를 뒤지고, 21시부터 캠프 침대에서 E로 자요. 자정이 되면 내일 올 재난의 징조 카드를 한 장 골라요. Tab 가방에서 몸 상태를, Q로 혼잣말을 들을 수 있어요.', null);
    }
  }
}
