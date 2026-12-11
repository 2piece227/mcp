// 시작 튜토리얼 (2026-12-11 다시 씀): 꺼진 연구소에서 눈을 뜬다 → 손전등 → 빈 병 → 비상구 → 철문이 쾅 닫힘
// → 목이 마르다 → 약수터에서 물을 떠 마신다 → 화면이 조여 닫히고(클로즈 아웃) 도시 위로 「Solitude」
// → 아무 집이나 캠프로 → 작업대 → 모닥불.
// phase: lab(시간 멈춤) → outside → close(조여 닫힘) → title(입력 잠김, 카메라가 도시를 비춘다) → done
// 안내는 두 갈래: 대화 상자의 '안내'(친절한 말투, 무엇을 할지) + 화면 위 화살표(어디로 갈지). 혼잣말은 따로.
const INTRO_TITLE_SEC = 8;    // 타이틀 연출 길이(실제 초)
const INTRO_CLOSE_SEC = 2.6;  // 클로즈 아웃 길이
const INTRO_DRINK_SEC = 3.6;  // 물을 마시고 숨 돌리는 시간 (카메라가 천천히 다가간다)
const INTRO_VIEW = { x: 150, y: 112 }; const INTRO_ZOOM = 0.28; // 타이틀 때 카메라가 내려다보는 곳 (도시 가운데)

function introStart(game) {
  const L = game.map.lab;
  game.intro = { phase: 'lab', t: 0, fadeIn: 2.2 };
  game.player.x = L.start.x; game.player.y = L.start.y; game.player.dir = 'south';
  game.cam.x = game.player.x; game.cam.y = game.player.y - 0.9;
  game.lantern.have = false; game.lantern.on = false;
  game.gameMinutes = CONFIG.dayStartHour * 60;
  game.hint = null; game.speech = null;
  game.hintsShown.add('start'); game.hintsShown.add('search'); // 일반 안내는 튜토리얼이 대신한다
  game.bag.slots.fill(null); // 처음엔 아무것도 없다 (빈 병은 연구소에서 줍는다)
  dlgClear(game);
  game.tut = { step: 'flash', mark: null };
}
// 안내: 대화 상자에 '안내'로, 화면 위에는 짧게 조작키를 붙여 둔다
// 튜토리얼 패널 (2026-12-11): 화면 위 가운데 큰 카드. 단계가 끝날 때까지 계속 떠 있다. 대화 상자는 혼잣말 몫.
const TUT_STEPS = ['flash', 'bottle', 'exit', 'spring', 'house', 'search', 'pick', 'claim', 'bench', 'fire'];
const TUT_TITLE = { flash: '손전등을 줍자', bottle: '빈 병 챙기기', exit: '밖으로', spring: '약수터에서 물 마시기', house: '빈집 찾기', search: '집 안 뒤지기', pick: '물건 줍기', claim: '캠프 정하기', bench: '작업대 놓기', fire: '모닥불 피우기', end: '준비 끝' };
function guide(game, text, keys) {
  const step = game.tut ? game.tut.step : 'end', i = TUT_STEPS.indexOf(step);
  const same = game.tutPanel && game.tutPanel.step === step;
  game.tutPanel = { step, title: TUT_TITLE[step] || '', text, keys: keys || '', n: i >= 0 ? i + 1 : TUT_STEPS.length, t0: same ? game.tutPanel.t0 : game.realTime, tUpd: game.realTime, until: step === 'end' ? game.realTime + 16 : null };
  if (!same) SND.play('chime');
  if (game.hint && game.hint.tut) game.hint = null;
}
function drawTutPanel(game, g) {
  const P = game.tutPanel; if (!P || game.cards || game.sleeping || game.ui.open === 'map') return;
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
function inLab(game) { const L = game.map.lab, p = game.player; return !!L && p.x >= L.x0 - 1 && p.x <= L.x1 + 1 && p.y >= L.y0 - 1 && p.y <= L.y1 + 1; }
function introTimeFrozen(game) { return !!game.intro && (game.intro.phase === 'lab' || game.intro.phase === 'drink' || game.intro.phase === 'close' || game.intro.phase === 'title'); }

// 연구소·철문 소품의 상호작용 (E)
function introAct(game, o) {
  switch (o.act) {
    case 'flashlight': {
      o.gone = true;
      game.lantern.have = true; game.lantern.on = true; game.lantern.charge = CONFIG.lanternHours;
      SND.play('pickup'); SND.play('lantern');
      game.say('손전등. 아직 켜진다.');
      if (game.tut) { game.tut.step = 'bottle'; tutMark(game, labProp(game, 'labbottle'), '빈 병'); }
      guide(game, '손전등은 F로 켜고 끌 수 있어요. 배터리는 닳아요. 저 탁자 위 빈 병도 챙겨 둘까요?', 'F 손전등 · E 줍기');
      return;
    }
    case 'labbottle': {
      o.gone = true; game.bag.add('bottle', 1); SND.play('pickup');
      game.say('빈 병. 뭐라도 담을 수 있겠지.');
      if (game.tut) { game.tut.step = 'exit'; tutMark(game, labProp(game, 'labexit'), '비상구'); }
      guide(game, '좋아요. 이제 초록색 비상구로 나가요. 화살표를 따라가면 돼요.', 'WASD 이동 · E 열기');
      return;
    }
    case 'elevator': game.say(game.lantern.have ? '버튼을 눌러도 아무 반응이 없다. 전기가 끊겼다.' : '어두워서 잘 보이지 않는다.'); SND.play('click'); return;
    case 'labexit':
      if (!game.lantern.have) { game.say('너무 어둡다. 저기 빛나는 것부터…'); return; }
      if (!game.bag.has('bottle') && labProp(game, 'labbottle')) { game.say('…저 병. 가져가는 게 좋겠다.'); return; }
      game.intro.exitT = 0; SND.play('open'); return; // 페이드 후 밖으로 (introUpdate)
    case 'spring': return springAct(game, o);
    case 'labdoor':
      SND.play('rattle');
      game.say(game.intro && game.intro.slamSaid ? '꿈쩍도 하지 않는다.' : '열리지 않는다.');
      return;
  }
}

// 매 프레임 (game.update 안에서 이동 처리 뒤에 부른다). true를 돌려주면 이동 입력을 막는다
function introUpdate(game, dt) {
  const I = game.intro; if (!I || I.phase === 'done') return false;
  I.t += dt;
  if (I.fadeIn > 0) I.fadeIn = Math.max(0, I.fadeIn - dt);
  if (I.phase === 'lab') {
    if (!I.saidWake && I.t > 1.2) { I.saidWake = true; game.say('…여기가 어디지.'); }
    if (!I.hinted && I.t > 2.8) { I.hinted = true; tutMark(game, labProp(game, 'flashlight'), '손전등'); guide(game, 'WASD로 걸을 수 있어요. 바닥에서 빛나는 손전등까지 가서 E를 눌러 주워요.', 'WASD 이동 · E 줍기'); }
    if (I.exitT != null) { // 비상구: 어두워졌다가 밖에서 밝아진다
      I.exitT += dt; game.fade = Math.min(1, I.exitT / 0.7);
      if (I.exitT >= 0.8) {
        const L = game.map.lab; game.player.x = L.exitTo.x; game.player.y = L.exitTo.y; game.player.dir = 'south';
        game.cam.x = game.player.x; game.cam.y = game.player.y - 0.9;
        game.gameMinutes = CONFIG.dayStartHour * 60 + 30; // 새벽 06:30
        I.phase = 'outside'; I.t = 0; I.exitT = null; I.slamT = 0.9; game.hint = null; tutMark(game, null);
        game.stats.thirst = Math.min(game.stats.thirst, 34); // 오래 갇혀 있었다: 목이 탄다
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
  const fl = game.map.props.find(p => p.act === 'flashlight' && !p.gone);
  if (fl) lights.push({ x: fl.x + 0.4, y: fl.y + 0.2, r: 1.6 + Math.sin(game.realTime * 3) * 0.25 });
  lights.push({ x: 340, y: 14.8, r: Math.sin(game.realTime * 2.2) > 0.2 ? 3.2 : 1.2 });
}
function introDrawWorld(game, g, view) {
  if (!inLab(game)) return;
  const on = Math.sin(game.realTime * 2.2) > 0.2;
  if (on) { // 비상등 붉은 빛
    const x = (340 - view.left) * view.P, y = (14.8 - view.top) * view.P, r = 4 * view.P;
    const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, 'rgba(200,30,20,0.35)'); grd.addColorStop(1, 'rgba(200,30,20,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ff5040'; g.fillRect(Math.round(x - 4), Math.round(y - view.P * 2.6), 8, 4);
  }
  const fl = game.map.props.find(p => p.act === 'flashlight' && !p.gone);
  if (fl) { // 손전등에서 나오는 빛줄기
    const x = (fl.x + 0.8 - view.left) * view.P, y = (fl.y + 0.25 - view.top) * view.P, a = 0.35 + Math.sin(game.realTime * 3) * 0.1;
    g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,235,170,${a})`;
    g.beginPath(); g.moveTo(x, y - 2); g.lineTo(x + view.P * 2.6, y - view.P * 0.7); g.lineTo(x + view.P * 2.6, y + view.P * 0.7); g.closePath(); g.fill();
    g.globalCompositeOperation = 'source-over';
  }
}

// UI: 처음 깨어날 때 검은 화면에서 밝아짐, 타이틀 글자
function introDrawUI(game, g) {
  const I = game.intro; if (!I) return;
  if (I.fadeIn > 0) { g.fillStyle = `rgba(0,0,0,${clamp(I.fadeIn / 2.2, 0, 1)})`; g.fillRect(0, 0, 1920, 1080); }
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
    if (game.bag.has('wood') || (game.inside && !game.drops.some(d => d.loot && Math.hypot(d.x - p.x, d.y - p.y) < 12))) tutStep(game, 'claim', '잘했어요. 이제 침대에 다가가 E — 이 집을 캠프로 삼아요. 캠프는 언제든 다른 집으로 옮길 수 있어요.', 'E 침대');
  } else if (t.step === 'claim') {
    if (base) tutStep(game, 'bench', '여기가 캠프예요. B를 눌러 짓기 → 작업대(나무 3 · 고철 2)를 집 안에 놓아요. 재료는 방금 뒤진 곳에서 나왔을 거예요.', 'B 짓기 · 클릭 놓기 · R 돌리기');
  } else if (t.step === 'bench') {
    if (game.objects.some(o => o.kind === 'workbench')) tutStep(game, 'fire', '작업대 앞에서 E를 누르면 무엇을 만들 수 있는지 보여요. 이번엔 밖으로 나가 현관 앞(점선 원 안)에 모닥불을 피워요. B → 모닥불(나무 3).', 'B 짓기 · E 작업대');
  } else if (t.step === 'fire') {
    if (game.objects.some(o => o.kind === 'campfire')) {
      tutEnd(game); SND.play('pickup');
      game.say('불이 있으니 조금은 사람 사는 곳 같다.');
      guide(game, '준비 끝! 낮에는 도시를 뒤지고, 21시부터 캠프 침대에서 E로 자요. 자정이 되면 내일 올 재난의 징조 카드를 한 장 골라요. Tab 가방에서 몸 상태를, Q로 혼잣말을 들을 수 있어요.', null);
    }
  }
}
