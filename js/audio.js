// v3.1 audio: layered WebAudio-synthesized SFX, looped ki/beam sounds, reverb send, procedural music. No audio files.
'use strict';
(function () {
  const S = KF.settings;
  if (S.volMaster == null) S.volMaster = 0.8;
  if (S.volSfx == null) S.volSfx = 0.9;
  if (S.volMusic == null) S.volMusic = 0.55;
  if (S.music == null) S.music = true;
  const Snd = KF.snd;
  const A = (KF.audio = { voices: 0, last: {}, loops: new Map() });
  // v4.2: audio has its own seeded PRNG, so sound never consumes the game's Math.random sequence
  const rand = (A.rand = (() => { let s = 20261201; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })());

  function makeIR(c, sec, decay) {
    const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (rand() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  function curve(k) { const n = 512, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / (n - 1) - 1; /* v3.7: symmetric curve, no DC offset */ c[i] = (1 + k) * x / (1 + k * Math.abs(x)); } return c; }
  Snd.unlock = function () {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (Snd.ctx) { if (Snd.ctx.state === 'suspended') Snd.ctx.resume().catch(() => {}); return; }
    if (!AC) return;
    let c; try { c = Snd.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { c = Snd.ctx = new AC(); } catch (e2) { return; } }
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.18;
    Snd.master = c.createGain(); Snd.master.connect(comp); comp.connect(c.destination);
    A.sfx = c.createGain(); A.music = c.createGain(); A.sfx.connect(Snd.master); A.mduck = c.createGain(); A.music.connect(A.mduck); A.mduck.connect(Snd.master); // v3.7: mduck = short music dip under big hits
    A.rev = c.createConvolver(); A.rev.buffer = makeIR(c, 1.4, 2.6); A.revIn = c.createGain(); A.revIn.gain.value = 0.22; A.revIn.connect(A.rev); A.rev.connect(Snd.master);
    A.sfx.connect(A.revIn);
    A.musRev = c.createGain(); A.musRev.gain.value = 0.3; A.music.connect(A.musRev); A.musRev.connect(A.rev);
    A.dist = c.createWaveShaper(); A.dist.curve = curve(6); A.distOut = c.createGain(); A.distOut.gain.value = 0.5; A.dist.connect(A.distOut); A.distOut.connect(A.sfx);
    const len = c.sampleRate; Snd.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = Snd.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = rand() * 2 - 1;
    A.applyVolume();
    // iOS/Android: play a silent buffer inside the gesture
    try { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); } catch (e) {}
    if (c.state === 'suspended') c.resume().catch(() => {});
    if (A.wantSong) KF.music.play(A.wantSong, true);
  };
  A.applyVolume = function () {
    if (!Snd.ctx) return;
    const t = Snd.ctx.currentTime;
    Snd.master.gain.setTargetAtTime(S.sound === false ? 0 : 0.55 * S.volMaster, t, 0.03);
    A.sfx.gain.setTargetAtTime(S.volSfx, t, 0.03);
    A.music.gain.setTargetAtTime(S.music === false ? 0 : 0.36 * S.volMusic * (A.duck || 1), t, 0.08);
  };
  // unlock on the very first touch / key / click anywhere
  ['touchstart', 'touchend', 'pointerdown', 'keydown', 'click'].forEach((ev) => addEventListener(ev, () => Snd.unlock(), { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (!Snd.ctx) return; if (document.hidden) Snd.ctx.suspend().catch(() => {}); else Snd.ctx.resume().catch(() => {}); });

  const ready = () => Snd.ctx && Snd.ctx.state === 'running';
  const vary = (v, k) => v * (1 + (rand() * 2 - 1) * (k || 0.06));
  function env(g, t, a, peak, dec, hold) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    if (hold) g.gain.setValueAtTime(Math.max(0.0002, peak), t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + (hold || 0) + dec);
  }
  function track(node, end) { A.voices++; node.onended = () => { A.voices--; }; node.stop(end); }
  // oscillator voice
  function osc(type, f0, f1, dur, vol, o) {
    o = o || {}; const c = Snd.ctx, t = c.currentTime + (A.tOff || 0) + (o.when || 0);
    // v4.2 clean-up rules for sound effects (music voices pass a dest and are left as they were):
    // raw saw / square voices get a gentle low-pass (no fizzy upper harmonics), sweeps stop at 6 kHz, 5 ms minimum attack
    const sfxV = !o.dest || o.dest === A.amb;
    if (sfxV && (type === 'sawtooth' || type === 'square')) { const top = Math.max(f0, f1); if (!o.lp) o = Object.assign({}, o, { lp: Math.min(4200, Math.max(1400, top * 5)) }); if (o.lp1 > 6000) o = Object.assign({}, o, { lp1: 6000 }); }
    if (sfxV && (o.a || 0) < 0.005) o = Object.assign({}, o, { a: 0.005 });
    const v = c.createOscillator(), g = c.createGain();
    v.type = type; v.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) (o.lin ? v.frequency.linearRampToValueAtTime(Math.max(20, f1), t + dur) : v.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur));
    if (o.detune) v.detune.value = o.detune;
    env(g, t, o.a || 0.004, vol, dur, o.hold);
    let out = g;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lp1) f.frequency.exponentialRampToValueAtTime(o.lp1, t + dur); f.Q.value = o.q || 0.7; g.connect(f); out = f; }
    v.connect(g); out.connect(o.dest || (o.dist ? A.dist : A.sfx));
    if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vibAmt || 8; l.connect(lg); lg.connect(v.frequency); l.start(t); l.stop(t + dur + (o.hold || 0) + 0.1); }
    v.start(t); track(v, t + (o.a || 0.004) + (o.hold || 0) + dur + 0.05);
  }
  // filtered noise voice
  function nz(dur, vol, freq, o) {
    o = o || {}; const c = Snd.ctx, t = c.currentTime + (A.tOff || 0) + (o.when || 0);
    // v4.2: sound-effect noise is pink (A.pink, darker = no white hiss); bright high-pass layers become band-limited and
    // quieter, narrow high resonances are softened, nothing sweeps above 9 kHz. Music keeps the original white noise.
    const sfxV = !o.dest || o.dest === A.amb;
    let type = o.type || 'bandpass', q = o.q || 1;
    if (sfxV) {
      if (type === 'highpass' && freq >= 2500) { type = 'bandpass'; freq = Math.min(9000, freq * 1.25); q = 0.8; vol *= 0.6; }
      if (q >= 3 && freq >= 3000) vol *= 0.7;
      freq = Math.min(freq, 9000); if (o.f1 > 9000) o = Object.assign({}, o, { f1: 9000 });
      if ((o.a || 0) < 0.004) o = Object.assign({}, o, { a: 0.004 });
    }
    const s = c.createBufferSource(); s.buffer = (sfxV && A.pink) || Snd.noiseBuf; s.loop = true; s.playbackRate.value = o.rate || 1;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    const g = c.createGain(); env(g, t, o.a || 0.003, vol, dur, o.hold);
    s.connect(f); f.connect(g); g.connect(o.dest || (o.dist ? A.dist : A.sfx));
    s.start(t, rand() * 0.5); track(s, t + (o.a || 0.003) + (o.hold || 0) + dur + 0.05);
  }
  KF.synth = { osc, nz };

  const GAP = { zap: 0.07, scream: 0.6, hit: 0.03, heavy: 0.04, swing: 0.04, block: 0.04, dash: 0.06, blast: 0.05, select: 0.05, back: 0.05, boom: 0.08, land: 0.08, step: 0.09 };
  const SFX = {
    swing(o) { const s = o && o.str; nz(s === 'H' ? 0.16 : 0.1, s === 'H' ? 1.0 : 0.7, vary(700), { f1: vary(2800), q: 0.9 }); if (s === 'H') nz(0.14, 0.4, 300, { f1: 900, q: 0.8 }); },
    hit(o) {
      const s = (o && o.str) || 'L', k = s === 'M' ? 1.25 : 1;
      osc('sine', vary(190) * (s === 'M' ? 0.85 : 1), 55, 0.09 * k, 0.5);
      osc('square', vary(420), 120, 0.035, 0.12, { lp: 2400 });
      nz(0.05 * k, 0.42, vary(2600), { q: 0.9, f1: 900 });
      nz(0.08 * k, 0.3, 700, { type: 'lowpass', q: 0.6 });
      if (s === 'M') nz(0.03, 0.2, 5000, { type: 'highpass' });
    },
    heavy() {
      osc('sine', vary(130), 32, 0.32, 0.75);
      osc('sawtooth', vary(220), 45, 0.2, 0.35, { dist: true, lp: 1800, lp1: 300 });
      nz(0.22, 0.55, 900, { type: 'lowpass', f1: 120, q: 0.7 });
      nz(0.045, 0.45, 4200, { type: 'highpass' });
      nz(0.35, 0.12, 300, { when: 0.04, f1: 80, q: 0.5 });
    },
    block() { osc('triangle', vary(1250), 880, 0.07, 0.24); osc('square', vary(2500), 2100, 0.03, 0.08, { lp: 5000 }); nz(0.06, 0.28, 3600, { q: 2.5 }); nz(0.05, 0.18, 600, { type: 'lowpass' }); },
    blast() { osc('sawtooth', vary(900), 200, 0.16, 0.16, { lp: 3000, lp1: 600 }); osc('sine', 480, 140, 0.18, 0.22); nz(0.16, 0.2, 2600, { f1: 700 }); },
    boom() { osc('sine', vary(95), 28, 0.7, 0.85); osc('sawtooth', 70, 30, 0.4, 0.25, { dist: true, lp: 600 }); nz(0.65, 0.6, 1100, { type: 'lowpass', f1: 90, q: 0.5 }); nz(0.5, 0.18, 2500, { when: 0.05, f1: 400, q: 0.6 }); for (let i = 0; i < 5; i++) nz(0.03, 0.12, 3000 + rand() * 3000, { when: 0.08 + rand() * 0.35, q: 3 }); },
    charge() { nz(0.3, 0.12, 300, { f1: 1200, q: 0.8 }); osc('sine', 110, 220, 0.3, 0.1, { vib: 12, vibAmt: 10 }); },
    dash() { nz(0.18, 1.0, 500, { f1: 3000, q: 1.0 }); nz(0.12, 0.35, 200, { type: 'lowpass', f1: 600 }); },
    vanish() { osc('sine', 1800, 260, 0.12, 0.2); osc('sine', 260, 2200, 0.13, 0.16, { when: 0.08 }); nz(0.12, 0.15, 6000, { type: 'highpass', when: 0.05 }); osc('triangle', 2637, 2637, 0.25, 0.05, { when: 0.12 }); },
    beamcharge() { osc('sawtooth', 110, 620, 0.6, 0.12, { lp: 900, lp1: 3500, vib: 14, vibAmt: 14 }); osc('sine', 220, 880, 0.6, 0.12, { vib: 9 }); nz(0.6, 0.14, 400, { f1: 2600, q: 1.5 }); },
    beam() { osc('sawtooth', 92, 70, 1.0, 0.25, { lp: 1400, vib: 7, vibAmt: 6, hold: 0.1 }); osc('square', 46, 40, 1.0, 0.18, { lp: 400 }); osc('sine', 55, 40, 1.1, 0.5); nz(1.1, 0.34, 800, { f1: 320, q: 0.7 }); nz(0.2, 0.4, 3000, { f1: 800 }); },
    clash() { osc('square', 62, 50, 0.45, 0.22, { lp: 900, vib: 30, vibAmt: 20 }); nz(0.45, 0.4, 300, { type: 'lowpass' }); for (let i = 0; i < 4; i++) nz(0.04, 0.2, 4000, { when: i * 0.08, type: 'highpass' }); },
    transform() { osc('sawtooth', 80, 900, 1.1, 0.2, { lp: 600, lp1: 6000, vib: 6 }); osc('sine', 160, 1200, 1.1, 0.14); nz(1.1, 0.26, 300, { f1: 4000, q: 0.8 }); SFX.boom(); [523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, f, 0.5, 0.06, { when: 0.6 + i * 0.07 })); },
    ko() { osc('sine', 220, 28, 1.0, 0.8); nz(0.9, 0.55, 400, { type: 'lowpass', f1: 60 }); osc('sawtooth', 110, 30, 0.8, 0.2, { dist: true, lp: 700 }); [392, 311, 262].forEach((f, i) => osc('triangle', f, f * 0.98, 0.6, 0.08, { when: 0.25 + i * 0.16 })); },
    select() { osc('sine', 880, 1320, 0.06, 0.16); osc('triangle', 1760, 1760, 0.05, 0.05, { when: 0.03 }); },
    back() { osc('sine', 660, 420, 0.07, 0.15); },
    hover() { osc('sine', 1200, 1200, 0.03, 0.05); },
    announce() { const g = { lp: 2200 }; osc('sawtooth', 440, 440, 0.12, 0.12, g); osc('sawtooth', 443, 443, 0.12, 0.1, g); osc('sawtooth', 660, 660, 0.24, 0.12, Object.assign({ when: 0.12 }, g)); osc('sawtooth', 664, 664, 0.24, 0.1, Object.assign({ when: 0.12 }, g)); osc('sine', 110, 110, 0.3, 0.2, { when: 0.12 }); },
    jump() { osc('triangle', 300, 760, 0.1, 0.13); nz(0.08, 0.08, 1200, { f1: 2400 }); },
    land() { osc('sine', 120, 50, 0.08, 0.25); nz(0.07, 0.16, 500, { type: 'lowpass' }); },
    step() { nz(0.03, 0.05, 900, { type: 'lowpass' }); },
    tag() { nz(0.25, 0.5, 400, { f1: 3500, q: 1.2 }); [659, 880, 1175].forEach((f, i) => osc('triangle', f, f, 0.18, 0.08, { when: i * 0.05 })); },
    assist() { nz(0.2, 0.45, 600, { f1: 3000 }); osc('triangle', 988, 1319, 0.15, 0.08, { when: 0.05 }); },
    meteor() { osc('sawtooth', 50, 400, 1.4, 0.2, { lp: 300, lp1: 5000, vib: 5, vibAmt: 10 }); nz(1.4, 0.24, 200, { f1: 5000, q: 0.6 }); osc('sine', 40, 80, 1.4, 0.4); },
    shard() { [1319, 1760, 2349].forEach((f, i) => osc('sine', f, f, 0.3, 0.07, { when: i * 0.05 })); },
    wish() { [523, 659, 784, 1047, 1319].forEach((f, i) => osc('triangle', f, f, 0.8, 0.07, { when: i * 0.09, vib: 5, vibAmt: 4 })); nz(1.2, 0.1, 3000, { f1: 8000, type: 'highpass' }); },
    reflect() { osc('square', 1500, 600, 0.1, 0.12, { lp: 4000 }); nz(0.08, 0.3, 5000, { type: 'highpass' }); osc('sine', 300, 900, 0.12, 0.2); },
    grab() { nz(0.06, 0.3, 1200, { q: 1 }); osc('sine', 160, 90, 0.08, 0.35); },
    tech() { nz(0.1, 0.2, 2000, { f1: 5000 }); osc('sine', 600, 1400, 0.08, 0.1); },
    // v3.2: golden Ascension — a synthesized battle cry (formant-filtered saw, not a recording), burst and sparks
    scream(o) {
      const c = Snd.ctx, t = c.currentTime, dur = (o && o.dur) || 1.25;
      const v = c.createOscillator(); v.type = 'sawtooth'; v.frequency.setValueAtTime(150, t); v.frequency.exponentialRampToValueAtTime(240, t + dur * 0.7); v.frequency.exponentialRampToValueAtTime(210, t + dur);
      const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 6.5; vg.gain.value = 7; vib.connect(vg); vg.connect(v.frequency);
      const g = c.createGain(); env(g, t, 0.12, 0.5, dur, 0.1);
      for (const [fq, q, k] of [[720, 6, 1], [1150, 7, 0.7], [2500, 8, 0.35]]) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(fq * 0.85, t); f.frequency.linearRampToValueAtTime(fq, t + dur * 0.5); f.Q.value = q; const fg = c.createGain(); fg.gain.value = k; v.connect(f); f.connect(fg); fg.connect(g); }
      g.connect(A.dist); v.start(t); vib.start(t); vib.stop(t + dur + 0.3); track(v, t + dur + 0.25);
      nz(dur, 0.12, 1800, { q: 1.2, f1: 2600, a: 0.1 });
    },
    goldburst() { SFX.boom(); osc('sawtooth', 60, 900, 0.5, 0.18, { lp: 800, lp1: 7000 }); [587, 740, 880, 1175, 1480].forEach((f, i) => osc('triangle', f, f, 0.9, 0.06, { when: 0.05 + i * 0.05, vib: 6, vibAmt: 5 })); nz(0.9, 0.2, 6000, { type: 'highpass', f1: 9000, when: 0.05 }); },
    zap() { for (let i = 0; i < 3; i++) nz(0.03, 0.22, 3500 + rand() * 3000, { when: i * 0.035, q: 4 }); osc('square', 1800, 600, 0.06, 0.05, { lp: 5000 }); },
    stagebreak() { SFX.boom(); nz(1.2, 0.35, 600, { type: 'lowpass', f1: 80, when: 0.1 }); for (let i = 0; i < 10; i++) nz(0.05, 0.16, 1500 + rand() * 4000, { when: 0.1 + rand() * 0.9, q: 2 }); },
  }; A.SFX = SFX; A.osc = osc; A.nz = nz; // v3.4: exposed so new synth sounds can be added
  KF.sfx = function (name, str) {
    if (S.sound === false || !ready()) return;
    const now = Snd.ctx.currentTime;
    if (A.voices > 70 && name !== 'ko' && name !== 'boom') return; // voice cap for phones
    const gap = GAP[name] || 0.02;
    if (A.last[name] && now - A.last[name] < gap) return;
    A.last[name] = now;
    const fn = SFX[name];
    if (fn) try { fn(typeof str === 'string' ? { str } : str || {}); } catch (e) {}
  };

  // ---- sustained loops (ki charge, beam struggle) keyed per owner ----
  KF.sfxLoop = function (key, on, kind) {
    const L = A.loops.get(key);
    if (!on) { if (L) { const t = Snd.ctx.currentTime; L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(0.0001, t, 0.06); setTimeout(() => { try { L.nodes.forEach((n) => n.stop()); } catch (e) {} }, 400); A.loops.delete(key); } return; }
    if (L || S.sound === false || !ready()) return;
    const c = Snd.ctx, t = c.currentTime, g = c.createGain(), nodes = [];
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(kind === 'beam' ? 0.03 : 0.03, t + 0.25);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'beam' ? 1400 : 700; f.Q.value = 3;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = kind === 'beam' ? 9 : 5.5; lg.gain.value = kind === 'beam' ? 500 : 350; lfo.connect(lg); lg.connect(f.frequency);
    for (const [ty, fr, dt] of kind === 'beam' ? [['sawtooth', 82, 0], ['sawtooth', 83.5, 7], ['square', 41, 0]] : [['sawtooth', 110, 0], ['sawtooth', 111.3, -9], ['triangle', 220, 4]]) { const o = c.createOscillator(); o.type = ty; o.frequency.value = fr; o.detune.value = dt; o.connect(f); nodes.push(o); }
    const s = c.createBufferSource(); s.buffer = Snd.noiseBuf; s.loop = true; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = kind === 'beam' ? 900 : 500; nf.Q.value = 0.8; const ng = c.createGain(); ng.gain.value = 0.6; s.connect(nf); nf.connect(ng); ng.connect(g); nodes.push(s);
    // slow rise for the charge loop
    if (kind !== 'beam') nodes.forEach((n) => { if (n.frequency) { n.frequency.setValueAtTime(n.frequency.value, t); n.frequency.linearRampToValueAtTime(n.frequency.value * 1.5, t + 3); } });
    f.connect(g); g.connect(A.sfx);
    nodes.push(lfo); nodes.forEach((n) => n.start(t));
    A.loops.set(key, { g, nodes });
  };
  KF.sfxStopAll = function () { for (const k of [...A.loops.keys()]) KF.sfxLoop(k, false); };

  // ---------------- procedural music ----------------
  const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], harm: [0, 2, 3, 5, 7, 8, 11] };
  // songs: root midi, scale, bpm, progression (scale degrees), style flags
  const SONGS = {
    menu: { root: 50, scale: 'dorian', bpm: 96, prog: [0, 5, 3, 4], drums: 'soft', lead: 0.5, seed: 3 },
    story: { root: 48, scale: 'minor', bpm: 80, prog: [0, 3, 5, 4], drums: 'none', lead: 0.6, seed: 9, pad: 1 },
    wastes: { root: 45, scale: 'phryg', bpm: 138, prog: [0, 0, 5, 6], drums: 'rock', lead: 0.7, seed: 11 },
    temple: { root: 50, scale: 'dorian', bpm: 128, prog: [0, 3, 6, 4], drums: 'break', lead: 0.65, seed: 21 },
    glacier: { root: 52, scale: 'minor', bpm: 124, prog: [0, 5, 2, 6], drums: 'break', lead: 0.6, seed: 33, bell: 1 },
    harbor: { root: 47, scale: 'minor', bpm: 140, prog: [0, 5, 3, 6], drums: 'four', lead: 0.6, seed: 44 },
    citadel: { root: 43, scale: 'harm', bpm: 146, prog: [0, 5, 1, 4], drums: 'rock', lead: 0.75, seed: 55, choir: 1 },
    boss: { root: 41, scale: 'harm', bpm: 152, prog: [0, 1, 5, 4], drums: 'rock', lead: 0.8, seed: 66, choir: 1 },
    victory: { root: 55, scale: 'major', bpm: 120, prog: [0, 3, 4, 0], drums: 'soft', lead: 0.8, seed: 77, once: 1 },
  };
  KF.SONGS = SONGS;
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function buildSong(def) {
    const sc = SCALES[def.scale], r = rng(def.seed * 7919 + 1);
    const deg = (d, oct) => def.root + sc[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + (oct || 0));
    // 2-bar lead motif (32 steps) reused with variation
    const motif = [];
    for (let i = 0; i < 32; i++) motif.push(r() < def.lead * (i % 4 === 0 ? 1 : i % 2 === 0 ? 0.6 : 0.35) ? [0, 2, 4, 1, 3, 5, 6, 7][Math.floor(r() * 8)] : null);
    const lens = motif.map(() => (r() < 0.3 ? 2 : 1));
    return { def, deg, motif, lens };
  }
  const M = (KF.music = { song: null, name: null, step: 0, next: 0, timer: 0 });
  function drum(kind, t, v) {
    const d = A.music;
    if (kind === 'k') { osc('sine', 150, 42, 0.22, 0.9 * v, { when: t, dest: d }); osc('square', 90, 40, 0.03, 0.12 * v, { when: t, dest: d, lp: 800 }); }
    else if (kind === 's') { nz(0.16, 0.45 * v, 1800, { when: t, dest: d, q: 0.7 }); osc('triangle', 220, 160, 0.08, 0.3 * v, { when: t, dest: d }); }
    else if (kind === 'h') nz(0.035, 0.16 * v, 8000, { when: t, dest: d, type: 'highpass' });
    else if (kind === 'o') nz(0.14, 0.12 * v, 7000, { when: t, dest: d, type: 'highpass' });
  }
  const DRUMS = {
    none: { k: '', s: '', h: '' },
    soft: { k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.' },
    rock: { k: 'x..x..x.x.x..x..', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xo' },
    break: { k: 'x.....x...x.....', s: '....x..x....x...', h: 'xxx.xxx.xxx.xxxo' },
    four: { k: 'x...x...x...x...', s: '....x.......x..x', h: '..x...x...x...xo' },
  };
  function schedule(horizon) {
    if (!M.song || !ready()) return;
    const c = Snd.ctx, sd = M.song, def = sd.def, spb = 60 / def.bpm / 4;
    while (M.next < c.currentTime + (horizon || 0.15)) {
      // v3.7: songs alternate an A section and a B section (own progression, lifted lead, drum fill into the turnaround)
      const st = M.step, secLen = 16 * def.prog.length, secB = def.progB && Math.floor(st / secLen) % 2 === 1, prog = secB ? def.progB : def.prog;
      const t = M.next - c.currentTime, bar = Math.floor(st / 16) % prog.length, s16 = st % 16, chord = prog[bar];
      const fill = def.progB && bar === prog.length - 1 && s16 >= 12 && def.drums !== 'none';
      if (t >= -0.02) {
        const when = Math.max(0, t), dm = DRUMS[def.drums] || DRUMS.soft;
        if (fill) drum('s', when, 0.55 + (s16 - 12) * 0.15);
        else for (const k of ['k', 's', 'h']) { const ch = dm[k][s16]; if (ch === 'x') drum(k, when, k === 'h' ? (s16 % 4 ? 0.6 : 1) : 1); else if (ch === 'o') drum('o', when, 1); }
        if (def.anvil && (s16 === 4 || s16 === 12)) { osc('square', 1180, 1150, 0.22, 0.035, { when, dest: A.music, lp: 5000 }); osc('sine', 2950, 2900, 0.35, 0.025, { when, dest: A.music }); }
        if (def.claps && (s16 === 4 || s16 === 12)) nz(0.09, 0.22, 1500, { when, dest: A.music, q: 0.9 });
        // bass: root on 8ths with octave jumps
        if (def.drums !== 'none' ? s16 % 2 === 0 : s16 % 8 === 0) {
          const n = sd.deg(chord, -2) + (s16 % 8 === 6 ? 12 : 0);
          osc('sawtooth', NOTE(n), NOTE(n), spb * 1.6, 0.22, { when, dest: A.music, lp: 900, lp1: 260, q: 4 });
          osc('sine', NOTE(n - 12), NOTE(n - 12), spb * 1.8, 0.25, { when, dest: A.music });
        }
        // pad chord each bar
        if (s16 === 0) for (const o of [0, 2, 4]) { const n = sd.deg(chord + o, 0); osc('triangle', NOTE(n), NOTE(n), spb * 14, 0.05, { when, a: 0.25, dest: A.music, detune: o * 3 }); osc('sawtooth', NOTE(n), NOTE(n), spb * 14, 0.018, { when, a: 0.4, dest: A.music, lp: 1200, detune: -6 }); }
        if (def.choir && s16 === 0) osc('sine', NOTE(sd.deg(chord + 4, 1)), NOTE(sd.deg(chord + 4, 1)), spb * 15, 0.05, { when, a: 0.5, dest: A.music, vib: 5, vibAmt: 3 });
        // arp
        if (def.drums !== 'none' && s16 % 2 === 1) { const n = sd.deg(chord + [0, 2, 4, 7][(s16 >> 1) % 4], 1); osc(def.bell ? 'sine' : 'square', NOTE(n), NOTE(n), spb * 0.9, def.bell ? 0.05 : 0.025, { when, dest: A.music, lp: 2600 }); }
        // lead
        const mi = st % 32, m = sd.motif[mi];
        if (m != null && (st >> 5) % 4 !== 3) { const n = sd.deg(chord + m + (secB ? 2 : 0), 1); osc('sawtooth', NOTE(n), NOTE(n), spb * sd.lens[mi] * 1.4, 0.05, { when, dest: A.music, lp: 2200, vib: 5.5, vibAmt: 4, a: 0.01 }); osc('square', NOTE(n + 12), NOTE(n + 12), spb * sd.lens[mi], 0.012, { when, dest: A.music, lp: 3000 }); }
      }
      M.step++; M.next += spb;
      if (def.once && M.step >= 16 * def.prog.length) { M.stop(); return; }
    }
  }
  M.play = function (name, force) {
    A.wantSong = name;
    if (!SONGS[name]) name = 'menu';
    if (!force && M.name === name && M.song) return;
    M.name = name;
    if (!ready() || S.music === false) { M.song = null; return; }
    M.song = buildSong(SONGS[name]); M.step = 0; M.next = Snd.ctx.currentTime + 0.08;
    clearInterval(M.timer); M.timer = setInterval(schedule, 30);
    A.applyVolume();
  };
  M.schedule = schedule; // v3.7: exposed so the offline level test can render a song
  M.stop = function () { M.song = null; M.name = null; A.wantSong = null; clearInterval(M.timer); };
  M.duck = function (k) { A.duck = k; A.applyVolume(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInterval(M.timer); else if (M.song) { M.next = Snd.ctx.currentTime + 0.05; clearInterval(M.timer); M.timer = setInterval(schedule, 30); } });
})();
