// 효과음과 환경음: 파일 없이 Web Audio로 합성한다 (기획서 18장)
// 소리의 중심은 음악이 아니라 '사람 소리가 없는 도시의 소리'. 갑자기 큰 소리로 놀라게 하지 않는다.
class SoundEngine {
  constructor() {
    this.ctx = null; this.enabled = true; this.volume = 0.7; this.loops = {}; this.muffle = 0; this.musicOn = true;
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
    this.samples = {}; // 녹음한 효과음 (개 짖는 소리). 읽히기 전·못 읽으면 합성음
    if (typeof SFX_DATA !== 'undefined') for (const [k, url] of Object.entries(SFX_DATA)) {
      try { const bin = atob(url.split(',')[1]), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        c.decodeAudioData(u8.buffer).then(b => { this.samples[k] = b; }).catch(() => {}); } catch (e) {}
    }
  }
  // 녹음 한 토막: 거리(far 0~1)만큼 작고 먹먹하게, rate로 목소리 높낮이
  sample(name, { gain = 0.3, rate = 1, delay = 0, far = 0, pan = 0 } = {}) {
    const b = this.samples && this.samples[name]; if (!b || !this.ok()) return false;
    const c = this.ctx, t = c.currentTime + delay, src = c.createBufferSource(); src.buffer = b; src.playbackRate.value = rate;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000 * Math.pow(0.08, far);
    const g = c.createGain(); g.gain.value = gain; src.connect(f); f.connect(g);
    let node = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
    node.connect(this.sfxBus); src.start(t); return true;
  }
  // 개마다 목소리: 낮은 목소리는 큰 개, 높으면 작은 개 (같은 개는 늘 같은 녹음 무리에서)
  barkClip(pitch) { const big = ['bark_big1', 'bark_big2', 'bark_big3'], g = pitch < 0.98 ? big : pitch < 1.1 ? ['bark_mid', 'bark_big3'] : ['bark_small', 'bark_mid']; return g[Math.floor(Math.random() * g.length)]; }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  setMuffle(m) { // 0 = 맑음, 1 = 매우 먹먹함
    if (!this.ctx || Math.abs(m - this.muffle) < 0.01) return;
    this.muffle = m; this.lp.frequency.setTargetAtTime(18000 * Math.pow(0.06, m), this.ctx.currentTime, 0.5);
  }
  ok() { return this.ctx && this.enabled && this.ctx.state === 'running'; }

  // 배경음악 (assets/bgm). 파일이 없으면 조용히 아무것도 안 한다. name이 바뀌면 천천히 엇갈려 바뀐다
  musicTracks() { return typeof AUDIO_DATA === 'undefined' ? [] : Object.keys(AUDIO_DATA); }
  musicPlaying(name) { return !!(this.mus && this.mus[name]) || !!(this.musLoading && this.musLoading[name]); }
  // loop=false: 한 번 끝까지 틀고 끝난다 (마인크래프트처럼 가끔 흐르는 곡). 끝나면 musicEnded[name]에 시각을 남긴다
  music(name, level, loop = true) {
    if (!this.ctx) return;
    const c = this.ctx, have = this.musicTracks();
    if (name && !have.includes(name)) name = null;
    if (!this.musicOn) name = null;
    this.mus = this.mus || {};
    if (!this.musBus) { this.musBus = c.createGain(); this.musBus.gain.value = 1; this.musBus.connect(this.lp); }
    for (const [k, M] of Object.entries(this.mus)) { // 다른 곡은 줄여서 끄기
      const want = k === name ? level : 0;
      if (Math.abs(M.level - want) > 0.005) { M.level = want; M.g.gain.setTargetAtTime(want, c.currentTime, want > 0 ? 1.2 : 0.8); }
      if (want === 0) { M.off = (M.off || 0) + 1; if (M.off > 240) { try { M.src.stop(); } catch (e) {} delete this.mus[k]; } } else M.off = 0; // 꺼진 채 몇 초 지나면 완전히 멈춘다 (다음엔 처음부터)
    }
    if (!name || level <= 0 || this.mus[name] || (this.musLoading && this.musLoading[name])) return;
    (this.musLoading = this.musLoading || {})[name] = true;
    let bytes; try { const b64 = AUDIO_DATA[name].split(',')[1], bin = atob(b64); bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); } catch (e) { return; }
    c.decodeAudioData(bytes.buffer).then(buf => {
      delete this.musLoading[name];
      const src = c.createBufferSource(); src.buffer = buf; src.loop = loop;
      const g = c.createGain(); g.gain.value = 0; src.connect(g); g.connect(this.musBus); src.start();
      const M = this.mus[name] = { src, g, level: 0 };
      src.onended = () => { if (this.mus[name] === M) { delete this.mus[name]; (this.musicEnded = this.musicEnded || {})[name] = c.currentTime; } };
    }).catch(() => { this.musLoading[name] = 'bad'; /* 읽지 못하는 파일이면 음악 없이 (다시 시도하지 않는다) */ });
  }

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

  // 개 짖는 소리 한 번 ('컹'): 성대(톱니파)가 짧게 올랐다 떨어지고, 입·목의 울림(포먼트 두 개)을 지난다. 멀수록 고음이 깎인다
  woof({ pitch = 1, gain = 0.12, delay = 0, far = 0, pan = 0 }) {
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime + delay, f0 = 340 * pitch * (0.94 + Math.random() * 0.12), dur = 0.15 + Math.random() * 0.05;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.9, t); o.frequency.linearRampToValueAtTime(f0 * 1.25, t + 0.025); o.frequency.exponentialRampToValueAtTime(f0 * 0.62, t + dur);
    const sh = c.createWaveShaper(); const cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 2.4); } sh.curve = cv; // 거친 목소리
    const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 780 * pitch; f1.Q.value = 3.5;
    const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1650 * pitch; f2.Q.value = 5;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200 - far * 3300; lp.Q.value = 0.7;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.setValueAtTime(gain * 0.8, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = c.createGain(); g2.gain.value = 0.55;
    o.connect(sh); sh.connect(f1); sh.connect(f2); f1.connect(lp); f2.connect(g2); g2.connect(lp); lp.connect(g);
    let node = g; if (pan && c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = pan; g.connect(pn); node = pn; }
    node.connect(this.sfxBus); o.start(t); o.stop(t + dur + 0.05);
    this.burst({ freq: 1400 * pitch, q: 1.2, dur: dur * 0.7, gain: gain * 0.25, delay, attack: 0.006 }); // 숨소리
  }
  // 으르렁: 낮은 성대음이 잘게 떨리고(초당 20번쯤), 목 울림이 붕붕거린다
  growl({ gain = 0.08, dur = 0.9, delay = 0, pitch = 1 }) {
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(92 * pitch, t); o.frequency.linearRampToValueAtTime(104 * pitch, t + dur * 0.6); o.frequency.linearRampToValueAtTime(88 * pitch, t + dur);
    const lfo = c.createOscillator(); lfo.frequency.value = 18 + Math.random() * 6; const lg = c.createGain(); lg.gain.value = 0.45;
    const trem = c.createGain(); trem.gain.value = 0.55; lfo.connect(lg); lg.connect(trem.gain);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 1.6;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.18); g.gain.setValueAtTime(gain, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(trem); trem.connect(f); f.connect(lp); lp.connect(g); g.connect(this.sfxBus);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    this.burst({ type: 'lowpass', freq: 300, q: 2, dur, gain: gain * 0.35, buf: 'brown', attack: 0.15, delay });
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
      case 'bark': { // 한 마리가 '컹, 컹' (거리에 따라 작고 먹먹해진다). opt.pitch: 개마다 목소리
        const d = opt.d || 0, far = clamp((d - 4) / 40, 0, 1), g = clamp(0.16 - d * 0.0035, 0.025, 0.16), n = opt.n || (Math.random() < 0.5 ? 2 : Math.random() < 0.6 ? 1 : 3);
        const pt = opt.pitch || 1, rate = 0.94 + (pt - 1) * 0.35; // 녹음은 목소리 차이만 살짝 (너무 바꾸면 만화 같다)
        if (this.samples && this.samples.bark_mid) { let tt = 0; for (let i = 0; i < Math.min(n, 2); i++) { const k = this.barkClip(pt); this.sample(k, { gain: g * 2.1 * (1 - i * 0.1), rate: rate * (1 + (Math.random() - 0.5) * 0.04), delay: tt, far }); tt += (this.samples[k] ? this.samples[k].duration / rate : 0.4) * 0.85 + 0.08; } break; }
        for (let i = 0; i < n; i++) this.woof({ pitch: (opt.pitch || 1) * (1 - i * 0.03), gain: g * (1 - i * 0.12), delay: i * (0.24 + Math.random() * 0.08), far });
        break; }
      case 'barkFar': { // 밤에 먼 데서 들려오는 개들 (여러 마리가 엇갈려)
        if (this.samples && this.samples.bark_big_run) { this.sample('bark_big_run', { gain: 0.07, rate: 0.9 + Math.random() * 0.1, far: 1, pan: (Math.random() - 0.5) * 1.2 }); this.sample(Math.random() < 0.5 ? 'bark_mid' : 'bark_big2', { gain: 0.05, rate: 1.05, delay: 0.7 + Math.random(), far: 1, pan: (Math.random() - 0.5) * 1.4 }); break; }
        for (let k = 0; k < 3; k++) { const pt = 0.8 + Math.random() * 0.5, st = k * 0.5 + Math.random() * 0.4; for (let i = 0; i < 2; i++) this.woof({ pitch: pt, gain: 0.03, delay: st + i * 0.28, far: 1, pan: (Math.random() - 0.5) * 1.4 }); }
        break; }
      case 'growl': { const g = clamp(0.1 - (opt.d || 0) * 0.004, 0.015, 0.1); this.growl({ gain: g, dur: 0.8 + Math.random() * 0.5, pitch: opt.pitch || 1 }); break; }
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
      // 동물 소리 (거리 opt.d에 따라 작아진다)
      case 'squeak': { // 쥐: 찍찍 (짧고 높은 두세 번)
        const g = clamp(0.06 - (opt.d || 0) * 0.004, 0.012, 0.06), n = 2 + (Math.random() < 0.5 ? 1 : 0), pan = opt.pan || 0;
        for (let i = 0; i < n; i++) { const f = 3400 + Math.random() * 900; this.tone({ freq: f, to: f * 1.25, dur: 0.045, gain: g, type: 'triangle', delay: i * 0.085, pan }); this.tone({ freq: f * 1.5, to: f * 1.3, dur: 0.03, gain: g * 0.4, type: 'sine', delay: i * 0.085 + 0.01, pan }); }
        break;
      }
      case 'flap': { // 비둘기 떼가 날아오르는 날갯짓: 퍼덕퍼덕 + 구구
        const g = clamp(0.13 - (opt.d || 0) * 0.004, 0.02, 0.13), n = opt.n || 5;
        for (let i = 0; i < 10; i++) { const k = 1 - i / 11; this.burst({ type: 'bandpass', freq: 520 + Math.random() * 260, q: 0.9, dur: 0.055, gain: g * k * (0.7 + Math.random() * 0.5), buf: 'brown', attack: 0.004, delay: i * 0.072 + Math.random() * 0.02, pan: (Math.random() - 0.5) * 0.6 }); }
        for (let b = 1; b < Math.min(n, 4); b++) for (let i = 0; i < 6; i++) this.burst({ type: 'bandpass', freq: 600 + Math.random() * 300, q: 0.9, dur: 0.05, gain: g * 0.45 * (1 - i / 7), buf: 'brown', delay: 0.03 * b + i * 0.08, pan: (Math.random() - 0.5) * 0.8 });
        this.burst({ type: 'highpass', freq: 2400, dur: 0.3, gain: g * 0.18, attack: 0.03, delay: 0.02 });
        break;
      }
      case 'coo': { // 비둘기 구구
        const g = clamp(0.035 - (opt.d || 0) * 0.002, 0.008, 0.035);
        this.tone({ freq: 330, to: 410, dur: 0.16, gain: g, type: 'sine' }); this.tone({ freq: 400, to: 300, dur: 0.3, gain: g, type: 'sine', delay: 0.18 });
        break;
      }
      case 'caw': { // 까마귀: 까악 (거친 톱니 + 잡음)
        const g = clamp(0.07 - (opt.d || 0) * 0.002, 0.015, 0.07), n = opt.n || (1 + (Math.random() * 2 | 0)), pan = opt.pan || 0;
        for (let i = 0; i < n; i++) { const f = 470 + Math.random() * 90, dl = i * 0.32; this.tone({ freq: f, to: f * 0.78, dur: 0.22, gain: g, type: 'sawtooth', delay: dl, pan }); this.tone({ freq: f * 2.02, to: f * 1.5, dur: 0.2, gain: g * 0.35, type: 'square', delay: dl, pan }); this.burst({ freq: 1400, q: 2, dur: 0.2, gain: g * 0.5, delay: dl, pan }); }
        break;
      }
      case 'meow': { // 고양이: 야옹
        const g = clamp(0.05 - (opt.d || 0) * 0.003, 0.01, 0.05);
        this.tone({ freq: 560, to: 860, dur: 0.16, gain: g, type: 'triangle' }); this.tone({ freq: 860, to: 470, dur: 0.32, gain: g, type: 'triangle', delay: 0.15 }); this.tone({ freq: 1720, to: 940, dur: 0.3, gain: g * 0.25, type: 'sine', delay: 0.15 });
        break;
      }
      case 'hiss': this.burst({ type: 'highpass', freq: 3000, dur: 0.45, gain: 0.05, attack: 0.03 }); break; // 고양이가 놀라 달아날 때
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
try { const m = JSON.parse(localStorage.getItem('solitude.meta.v1') || '{}'); if (m.volume != null) { SND.volume = m.volume || 0.0001; SND.enabled = m.volume > 0; } if (m.music === false) SND.musicOn = false; } catch (e) { /* 저장소가 막혀 있으면 기본값 */ }
