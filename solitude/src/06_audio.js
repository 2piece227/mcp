// 효과음과 환경음: 파일 없이 Web Audio로 합성한다 (기획서 18장)
// 소리의 중심은 음악이 아니라 '사람 소리가 없는 도시의 소리'. 갑자기 큰 소리로 놀라게 하지 않는다.
class SoundEngine {
  constructor() {
    this.ctx = null; this.enabled = true; this.volume = 0.7; this.loops = {}; this.muffle = 0;
    const unlock = () => this.start();
    window.addEventListener('keydown', unlock); window.addEventListener('mousedown', unlock);
  }
  start() { // 브라우저는 사용자 입력 뒤에만 소리를 낼 수 있다
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.volume;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; // 정신력이 낮으면 먹먹해진다
    this.lp.connect(this.master); this.master.connect(c.destination);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.lp);
    this.ambBus = c.createGain(); this.ambBus.gain.value = 0.7; this.ambBus.connect(this.lp);
    // 노이즈 버퍼: 흰 노이즈, 갈색 노이즈
    const mk = (fn) => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); fn(d); return b; };
    this.white = mk(d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    this.brown = mk(d => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  setMuffle(m) { // 0 = 맑음, 1 = 매우 먹먹함
    if (!this.ctx || Math.abs(m - this.muffle) < 0.01) return;
    this.muffle = m; this.lp.frequency.setTargetAtTime(18000 * Math.pow(0.06, m), this.ctx.currentTime, 0.5);
  }
  ok() { return this.ctx && this.enabled && this.ctx.state === 'running'; }

  // 짧은 노이즈 한 번 (필터 + 감쇠)
  burst({ type = 'bandpass', freq = 1200, q = 1, dur = 0.08, gain = 0.3, buf = 'white', attack = 0.004, pan = 0, sweep = 0, delay = 0 }) {
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime + delay;
    const src = c.createBufferSource(); src.buffer = this[buf]; src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * sweep), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
    src.connect(f); f.connect(g); node.connect(this.sfxBus);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  tone({ freq = 880, dur = 0.3, gain = 0.15, type = 'sine', to = 0, delay = 0, pan = 0 }) {
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
    o.connect(g); node.connect(this.sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }

  // ---- 효과음 ----
  play(name, opt = {}) {
    switch (name) {
      case 'step': { // 바닥 재질별 발소리
        const s = opt.surface || 'hard', run = opt.run ? 1.3 : 1;
        if (s === 'hard') { this.burst({ freq: 1500 + Math.random() * 500, q: 1.2, dur: 0.055, gain: 0.12 * run }); this.burst({ type: 'lowpass', freq: 300, dur: 0.07, gain: 0.1 * run, buf: 'brown' }); }
        else if (s === 'soft') { this.burst({ type: 'lowpass', freq: 700, dur: 0.09, gain: 0.14 * run, buf: 'brown' }); this.burst({ type: 'highpass', freq: 3500, dur: 0.06, gain: 0.025 * run }); }
        else if (s === 'grass') { this.burst({ type: 'highpass', freq: 2500, dur: 0.11, gain: 0.05 * run, attack: 0.02 }); this.burst({ type: 'lowpass', freq: 500, dur: 0.08, gain: 0.08 * run, buf: 'brown' }); }
        else if (s === 'stair') { this.burst({ freq: 1100 + Math.random() * 300, q: 1.5, dur: 0.05, gain: 0.13 * run }); this.burst({ type: 'lowpass', freq: 220, dur: 0.1, gain: 0.14 * run, buf: 'brown' }); }
        else if (s === 'water') { this.burst({ freq: 900, q: 2, dur: 0.14, gain: 0.08 * run, sweep: 0.5 }); }
        break;
      }
      case 'search': this.burst({ freq: 2200 + Math.random() * 1500, q: 0.8, dur: 0.12 + Math.random() * 0.1, gain: 0.05, attack: 0.02 }); break;
      case 'shutter': this.burst({ freq: 700, q: 6, dur: 0.25, gain: 0.12 }); this.burst({ type: 'highpass', freq: 3000, dur: 0.2, gain: 0.04, delay: 0.05 }); break;
      case 'pickup': this.tone({ freq: 660, to: 990, dur: 0.09, gain: 0.05, type: 'triangle' }); this.burst({ freq: 3000, q: 1, dur: 0.04, gain: 0.03 }); break;
      case 'use': this.burst({ type: 'lowpass', freq: 900, dur: 0.12, gain: 0.08, buf: 'brown' }); this.burst({ freq: 1800, q: 2, dur: 0.07, gain: 0.04, delay: 0.1 }); break;
      case 'drink': for (let i = 0; i < 3; i++) this.burst({ freq: 500 + i * 80, q: 4, dur: 0.12, gain: 0.07, sweep: 1.6, delay: i * 0.16 }); break;
      case 'click': this.burst({ type: 'highpass', freq: 4000, dur: 0.025, gain: 0.04 }); break;
      case 'open': this.burst({ type: 'bandpass', freq: 800, q: 0.7, dur: 0.18, gain: 0.05, sweep: 2.5 }); break;
      case 'lantern': this.burst({ freq: 2600, q: 3, dur: 0.03, gain: 0.06 }); break;
      case 'card': this.burst({ type: 'highpass', freq: 1200, dur: 0.22, gain: 0.07, sweep: 3, attack: 0.03 }); break;
      case 'cardPick': this.tone({ freq: 392, dur: 1.2, gain: 0.06 }); this.tone({ freq: 587, dur: 1.4, gain: 0.04, delay: 0.08 }); break;
      case 'chime': this.tone({ freq: 1318, dur: 1.6, gain: 0.035 }); this.tone({ freq: 1976, dur: 1.2, gain: 0.015, delay: 0.02 }); break;
      case 'sleep': this.tone({ freq: 220, dur: 2.2, gain: 0.05 }); this.tone({ freq: 330, dur: 2.4, gain: 0.03, delay: 0.3 }); break;
      case 'boop': this.tone({ freq: 330, to: 160, dur: 0.12, gain: 0.12, type: 'square' }); break; // 레트로한 '부' 소리 (피 없음)
      case 'bark': { const g = clamp(0.12 - (opt.d || 0) * 0.004, 0.02, 0.12); this.burst({ freq: 700, q: 3, dur: 0.09, gain: g, sweep: 0.6 }); this.burst({ freq: 600, q: 3, dur: 0.1, gain: g * 0.8, sweep: 0.6, delay: 0.16 }); break; }
      case 'growl': { const g = clamp(0.08 - (opt.d || 0) * 0.003, 0.015, 0.08); this.burst({ type: 'lowpass', freq: 260, q: 6, dur: 0.7, gain: g, buf: 'brown', attack: 0.1 }); break; }
      case 'snort': this.burst({ freq: 400, q: 2, dur: 0.25, gain: 0.1, sweep: 0.5 }); this.burst({ freq: 300, q: 2, dur: 0.2, gain: 0.08, delay: 0.28 }); break;
      case 'swing': this.burst({ type: 'highpass', freq: 1500, dur: 0.12, gain: 0.05, sweep: 0.4, attack: 0.02 }); break;
      case 'craft': for (let i = 0; i < 3; i++) this.burst({ freq: 1200 + i * 300, q: 3, dur: 0.06, gain: 0.06, delay: i * 0.12 }); break;
      case 'fire': this.burst({ freq: 2000, q: 0.5, dur: 0.4, gain: 0.05, attack: 0.1 }); break;
      case 'hurt': this.burst({ type: 'lowpass', freq: 400, dur: 0.25, gain: 0.2, buf: 'brown' }); break;
      // 연구소 철문: 쾅 닫힘 / 잠긴 손잡이 / 타이틀
      case 'slam':
        this.burst({ type: 'lowpass', freq: 160, dur: 0.6, gain: 0.5, buf: 'brown' }); this.burst({ type: 'lowpass', freq: 420, dur: 0.25, gain: 0.25, buf: 'brown' });
        this.tone({ freq: 196, to: 180, dur: 1.4, gain: 0.05, type: 'triangle', delay: 0.02 }); this.tone({ freq: 523, to: 500, dur: 0.9, gain: 0.02, delay: 0.03 });
        for (let i = 0; i < 4; i++) this.burst({ freq: 2400 + i * 300, q: 6, dur: 0.05, gain: 0.03, delay: 0.25 + i * 0.07 }); break;
      case 'chop': this.burst({ type: 'lowpass', freq: 520, dur: 0.12, gain: 0.32, buf: 'brown' }); this.burst({ freq: 1300, q: 3, dur: 0.05, gain: 0.08 }); this.tone({ freq: 150, to: 110, dur: 0.1, gain: 0.08, type: 'triangle' }); break;
      case 'timber': for (let i = 0; i < 6; i++) this.burst({ freq: 900 - i * 80, q: 4, dur: 0.06, gain: 0.05, delay: i * 0.09 }); this.burst({ type: 'lowpass', freq: 140, dur: 0.7, gain: 0.45, buf: 'brown', delay: 0.6 }); break;
      case 'splash': this.burst({ type: 'lowpass', freq: 900, dur: 0.35, gain: 0.12, buf: 'brown', sweep: 0.5 }); this.burst({ freq: 2400, q: 1, dur: 0.2, gain: 0.03, delay: 0.05 }); break;
      case 'bite': this.burst({ type: 'lowpass', freq: 600, dur: 0.15, gain: 0.14, buf: 'brown' }); this.tone({ freq: 880, dur: 0.08, gain: 0.05, type: 'triangle', delay: 0.05 }); break;
      case 'static': this.burst({ type: 'bandpass', freq: 2500, q: 0.4, dur: 0.7, gain: 0.035, attack: 0.05 }); break;
      case 'snap': this.burst({ freq: 2200, q: 2, dur: 0.04, gain: 0.1 }); this.burst({ freq: 1500, q: 3, dur: 0.05, gain: 0.06, delay: 0.05 }); break;
      case 'rattle': for (let i = 0; i < 5; i++) this.burst({ freq: 1600 + Math.random() * 600, q: 5, dur: 0.04, gain: 0.05, delay: i * 0.08 }); this.burst({ type: 'lowpass', freq: 250, dur: 0.15, gain: 0.1, buf: 'brown', delay: 0.42 }); break;
      case 'title': [[220, 0], [330, 0.4], [440, 0.9], [554, 1.5], [659, 2.2]].forEach(([f, d]) => this.tone({ freq: f, dur: 5 - d, gain: 0.04, delay: d })); this.tone({ freq: 110, dur: 6, gain: 0.05, delay: 0 }); break;
      // 환청: 먼 발소리, 라디오 잡음 (느낌만)
      case 'phantomSteps': { const pan = Math.random() < 0.5 ? -0.8 : 0.8; for (let i = 0; i < 4; i++) this.burst({ freq: 1300, q: 1.2, dur: 0.05, gain: 0.025, pan, delay: i * 0.45 }); break; }
      case 'phantomRadio': this.burst({ freq: 1800, q: 0.6, dur: 0.9, gain: 0.03, attack: 0.15, pan: Math.random() * 1.6 - 0.8 }); break;
    }
  }

  // ---- 환경음 (계속 흐르는 소리): 목표 음량으로 천천히 바뀐다 ----
  loop(name, level) {
    if (!this.ctx) return;
    let L = this.loops[name];
    if (!L) {
      if (level <= 0.001) return;
      L = this.loops[name] = this.makeLoop(name);
    }
    L.g.gain.setTargetAtTime(this.enabled ? level : 0, this.ctx.currentTime, 0.8);
  }
  makeLoop(name) {
    const c = this.ctx, g = c.createGain(); g.gain.value = 0; g.connect(this.ambBus);
    const src = c.createBufferSource(); src.loop = true;
    const f = c.createBiquadFilter();
    if (name === 'rain') { src.buffer = this.white; f.type = 'lowpass'; f.frequency.value = 2600; const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 300; src.connect(h); h.connect(f); }
    else if (name === 'wind') {
      src.buffer = this.brown; f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.8; src.connect(f);
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 250; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    } else if (name === 'breeze') { src.buffer = this.brown; f.type = 'lowpass'; f.frequency.value = 350; src.connect(f); }
    else if (name === 'campfire') { // 모닥불 타닥임: 노이즈 + 잦은 튐
      src.buffer = this.brown; f.type = 'lowpass'; f.frequency.value = 900; src.connect(f);
    }
    else if (name === 'river') { src.buffer = this.white; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.5; src.connect(f); }
    else if (name === 'cicada' || name === 'crickets') { // 매미(여름 낮), 귀뚜라미(밤): 높은 대역 + 떨림
      src.buffer = this.white; f.type = 'bandpass'; f.frequency.value = name === 'cicada' ? 5200 : 4300; f.Q.value = name === 'cicada' ? 3 : 12; src.connect(f);
      const am = c.createGain(); am.gain.value = 0.5; const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = name === 'cicada' ? 38 : 6; lg.gain.value = 0.5; lfo.connect(lg); lg.connect(am.gain); lfo.start();
      f.connect(am); am.connect(g); src.start(); return { g, src };
    }
    f.connect(g); src.start(0, Math.random()); return { g, src };
  }
  stopAll() { for (const k of Object.keys(this.loops)) this.loop(k, 0); }
}
const SND = new SoundEngine();
try { const m = JSON.parse(localStorage.getItem('solitude.meta.v1') || '{}'); if (m.volume != null) { SND.volume = m.volume || 0.0001; SND.enabled = m.volume > 0; } } catch (e) { /* 저장소가 막혀 있으면 기본값 */ }
