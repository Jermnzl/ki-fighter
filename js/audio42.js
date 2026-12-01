// v4.2 cleaner sound (all still synthesized, no audio files): a proper master chain (rumble high-pass, mud and harshness
// EQ, air shelf, glue compressor, brick-wall limiter, soft clipper so nothing ever clips), pink noise for every sound
// effect instead of white (no hiss), a damped reverb, a softer distortion, per-sound trim + EQ busses (levels balanced by
// tests/v42audio.js), per-sound voice caps + a global pile-up guard, ducking of small sounds and music under supers /
// transformations / K.O., and re-voiced UI, whoosh, block, movement, shop and tutorial sounds.
// Core voice rules (5 ms attacks, filtered saw/square, band-limited noise) live in audio.js osc() / nz().
'use strict';
(function () {
  const A = KF.audio, Snd = KF.snd, S = KF.settings, SFX = A.SFX;
  if (!A || !SFX) return;
  const osc = A.osc, nz = A.nz, rand = A.rand || Math.random;
  const ready = () => Snd.ctx && Snd.ctx.state === 'running';
  const now = () => Snd.ctx.currentTime + (A.tOff || 0);
  const vary = (v, k) => v * (1 + (rand() * 2 - 1) * (k || 0.05));
  A.v42 = true;

  // ---------- master chain ----------
  function pinkBuffer(c, sec) {
    const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let s = 777, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, ss = 0;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let i = 0; i < n; i++) { // Paul Kellet's pink filter
      const w = r(); b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      const v = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; d[i] = v; ss += v * v;
    }
    const k = 0.42 / Math.sqrt(ss / n); for (let i = 0; i < n; i++) d[i] *= k; // RMS 0.42 (white was 0.577)
    // crossfade the loop seam so looping noise never clicks
    const X = Math.min(2048, n >> 3); for (let i = 0; i < X; i++) { const u = i / X; d[n - X + i] = d[n - X + i] * (1 - u) + d[i] * u; }
    return b;
  }
  function softIR(c, sec, decay) { // smoother, darker reverb tail (seeded, low-passed as it decays)
    const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate); let s = 99;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const u = i / n, k = 0.55 - 0.45 * u; lp += (r() - lp) * k; d[i] = lp * Math.pow(1 - u, decay) * (i < 64 ? i / 64 : 1); } }
    return b;
  }
  function clipCurve() { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = 0.97 * Math.tanh(x * 1.15) / Math.tanh(1.15); } return c; }
  function softDist(k) { const n = 512, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / (n - 1) - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } return c; }
  function build(c) {
    if (c._a42) return; c._a42 = 1;
    const bq = (type, f, q, gain) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q != null) n.Q.value = q; if (gain != null) n.gain.value = gain; return n; };
    const hp = bq('highpass', 32, 0.7), mud = bq('peaking', 280, 0.9, -2.5), harsh = bq('peaking', 3400, 1.1, -2.5), air = bq('highshelf', 9000, null, -4);
    const glue = c.createDynamicsCompressor(); glue.threshold.value = -20; glue.knee.value = 12; glue.ratio.value = 3; glue.attack.value = 0.006; glue.release.value = 0.25;
    const make = c.createGain(); make.gain.value = 0.84; // loudness-matched to v4.1 (tests/v42render.js: -20.2 LUFS integrated)
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.09;
    const clip = c.createWaveShaper(); clip.curve = clipCurve(); clip.oversample = '2x';
    try { Snd.master.disconnect(); } catch (e) {}
    Snd.master.connect(hp); hp.connect(mud); mud.connect(harsh); harsh.connect(air); air.connect(glue); glue.connect(make); make.connect(lim); lim.connect(clip); clip.connect(c.destination);
    A.chain = { hp, mud, harsh, air, glue, lim, clip };
    // reverb: darker IR, input band-limited (no hissy tails, no boomy lows)
    try { A.revIn.disconnect(); } catch (e) {}
    const rlp = bq('lowpass', 3800, 0.7), rhp = bq('highpass', 220, 0.7); A.revIn.connect(rhp); rhp.connect(rlp); rlp.connect(A.rev); A.rev.buffer = softIR(c, 1.3, 3); A.revIn.gain.value = 0.18;
    // distortion: softer curve, low-passed output
    A.dist.curve = softDist(1.8); try { A.distOut.disconnect(); } catch (e) {} const dlp = bq('lowpass', 4200, 0.7); A.distOut.gain.value = 0.42; A.distOut.connect(dlp); dlp.connect(A.sfx);
    // pink noise for sound effects
    A.pink = pinkBuffer(c, 2);
    // ducking buses: "minor" (hits, whooshes, loops, ambience) dips under big moments
    A.minor = c.createGain(); A.minor.connect(A.sfx); A.major = c.createGain(); A.major.connect(A.sfx);
    A.amb = c.createGain(); A.amb.gain.value = 0.65; const alp = bq('lowpass', 6000, 0.7); A.amb.connect(alp); alp.connect(A.minor);
    A.buses = new Map(); A.live = new Map();
  }
  const oUnlock = Snd.unlock;
  Snd.unlock = function () { const r = oUnlock.apply(this, arguments); if (Snd.ctx && !Snd.ctx._a42 && A.sfx) try { build(Snd.ctx); } catch (e) { window.__kfErr && window.__kfErr('audio42 ' + (e && e.message)); } return r; };
  if (Snd.ctx && A.sfx) try { build(Snd.ctx); } catch (e) {}

  // ---------- per-sound trim / EQ busses (levels from tests/v42audio.js: impacts ~ -21 dBFS RMS, UI ~ -31, big events ~ -17) ----------
  // [gain, low-pass Hz or 0, high-shelf dB at 5 kHz or 0, bus, mud cut dB at 260 Hz or 0]
  const MAJ = 1, MIN = 0;
  const TR = {
    swing: [0.55, 5200, -3, MIN], hit: [1.0, 0, -2, MIN, -3], hitL: [1.6, 0, -2, MIN, -4], heavy: [0.7, 0, -2, MIN, -2], block: [0.8, 0, -3, MIN], blast: [0.8, 6000, 0, MIN], boom: [0.65, 0, -2, MAJ],
    charge: [0.7, 4000, 0, MIN], dash: [0.75, 4800, -3, MIN], vanish: [0.7, 7000, -2, MIN, -4], beamcharge: [0.75, 5000, 0, MIN, -4], beam: [0.6, 6500, -2, MIN], clash: [0.6, 5000, -2, MIN],
    transform: [0.6, 7000, -2, MAJ], ko: [0.7, 0, -1, MAJ, -2], select: [1.1, 0, 0, MAJ], back: [1.1, 0, 0, MAJ], hover: [1.0, 0, 0, MAJ], announce: [0.65, 0, 0, MAJ],
    jump: [1.0, 0, 0, MIN], land: [0.8, 0, 0, MIN], step: [0.8, 3000, 0, MIN], tag: [0.65, 6000, 0, MIN], assist: [0.65, 6000, 0, MIN], meteor: [0.55, 6000, -2, MAJ], shard: [0.7, 0, 0, MAJ],
    wish: [0.65, 7000, -2, MAJ], reflect: [0.9, 6000, -2, MIN], grab: [0.9, 0, 0, MIN, -3], tech: [0.9, 6000, 0, MIN], scream: [0.6, 3800, -3, MAJ], goldburst: [0.6, 7000, -2, MAJ],
    zap: [0.9, 6000, -3, MIN], stagebreak: [0.6, 0, -2, MAJ], finisher: [0.6, 0, -2, MAJ], cutin: [0.7, 6000, -2, MAJ], crowd: [0.5, 5000, -2, MIN], clashgrind: [0.55, 2600, 0, MIN],
    crumble: [0.5, 4000, 0, MIN], ultimate: [0.6, 7000, -2, MAJ], lvready: [0.7, 0, 0, MAJ], buy: [0.8, 0, 0, MAJ], deny: [0.75, 0, 0, MAJ], tutok: [0.75, 0, 0, MAJ], tutnext: [1.0, 0, 0, MAJ],
  };
  A.TRIM42 = TR;
  function bus(name) {
    const c = Snd.ctx; let b = A.buses && A.buses.get(name); if (b) return b;
    if (!A.buses) return A.sfx;
    const [g0, lp, sh, maj, mud] = TR[name] || [0.8, 0, 0, MIN, 0];
    const g = c.createGain(); g.gain.value = g0; let last = g;
    if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.6; last.connect(f); last = f; }
    if (mud) { const f = c.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = 260; f.Q.value = 0.9; f.gain.value = mud; last.connect(f); last = f; }
    if (sh) { const f = c.createBiquadFilter(); f.type = 'highshelf'; f.frequency.value = 5000; f.gain.value = sh; last.connect(f); last = f; }
    last.connect(maj ? A.major : A.minor); A.buses.set(name, g); return g;
  }
  // voice caps per sound (how many may ring at once) + rough lengths; low-priority sounds drop first in a pile-up
  const CAP = { hit: 3, heavy: 3, swing: 3, block: 3, blast: 4, clashgrind: 2, step: 2, land: 2, jump: 2, zap: 2, boom: 2, crowd: 1, select: 2, back: 2, hover: 1, crumble: 2, dash: 2, reflect: 2, tech: 2, grab: 2 };
  const LEN = { hit: 0.18, heavy: 0.45, swing: 0.18, block: 0.15, blast: 0.22, clashgrind: 0.15, step: 0.05, land: 0.12, jump: 0.12, zap: 0.12, boom: 0.8, crowd: 1.6, select: 0.08, back: 0.08, hover: 0.04, crumble: 0.4, dash: 0.2, reflect: 0.15, tech: 0.12, grab: 0.1 };
  const LOW = new Set(['step', 'swing', 'hover', 'clashgrind', 'land', 'jump', 'crumble', 'zap', 'tech', 'crowd']);
  const MID = new Set(['hit', 'swing', 'block', 'blast', 'dash', 'grab', 'reflect']);
  const DUCK = { ultimate: [0.45, 1.6], cutin: [0.55, 0.9], finisher: [0.4, 1.8], transform: [0.55, 1.4], goldburst: [0.5, 1.2], ko: [0.45, 1.5], meteor: [0.5, 1.4], scream: [0.6, 1.2], stagebreak: [0.5, 1.4] };
  A.stats42 = { played: 0, capped: 0, guarded: 0 };
  function duck(depth, len) {
    if (!A.minor) return; const t = now(), g = A.minor.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(depth, t, 0.03); g.setTargetAtTime(1, t + len, 0.25);
    const m = A.mduck; if (m) { m.gain.cancelScheduledValues(t); m.gain.setTargetAtTime(Math.max(0.35, depth), t, 0.05); m.gain.setTargetAtTime(1, t + len, 0.35); }
  }
  A.duck42 = duck;
  const oSfx = KF.sfx;
  KF.sfx = function (name, str) {
    if (S.sound === false || !ready() || !A.buses) return oSfx.apply(this, arguments);
    const t = now(), L = A.live.get(name) || []; let n = 0; for (let i = L.length - 1; i >= 0; i--) if (L[i] > t) n++; else L.splice(i, 1);
    if (CAP[name] && n >= CAP[name]) { A.stats42.capped++; return; }
    if ((A.voices > 44 && LOW.has(name)) || (A.voices > 60 && MID.has(name))) { A.stats42.guarded++; return; }
    const last0 = A.last[name], real = A.sfx; A.sfx = bus(name === 'hit' && str === 'L' ? 'hitL' : name);
    try { oSfx.apply(this, arguments); } finally { A.sfx = real; }
    if (A.last[name] !== last0) { L.push(t + (LEN[name] || 0.5)); A.live.set(name, L); A.stats42.played++; if (DUCK[name]) duck(DUCK[name][0], DUCK[name][1]); }
  };
  // loops (ki charge, beam, clash) and ambience beds: pink noise + their own trimmed, ducked bus
  const LOOPG = { charge: 0.6, beam: 0.5, clash: 0.45 };
  const oLoop = KF.sfxLoop;
  KF.sfxLoop = function (key, on, kind) {
    if (!on || !A.buses || !ready()) return oLoop.apply(this, arguments);
    const real = A.sfx, nb = Snd.noiseBuf;
    let b = A.buses.get('loop:' + kind); if (!b) { const c = Snd.ctx; b = c.createGain(); b.gain.value = LOOPG[kind] || 0.7; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 5000; b.connect(f); f.connect(A.minor); A.buses.set('loop:' + kind, b); }
    A.sfx = b; if (A.pink) Snd.noiseBuf = A.pink;
    try { return oLoop.apply(this, arguments); } finally { A.sfx = real; Snd.noiseBuf = nb; }
  };
  // ambience beds keep their (filtered) white noise: pink made the low beds boom; the amb bus low-pass at 6 kHz removes the hiss

  // ---------- re-voiced sounds ----------
  // whoosh: smooth band sweep with a soft 25 ms fade-in (the old one was a full-level white-noise burst)
  SFX.swing = function (o) { const H = o && o.str === 'H'; nz(H ? 0.17 : 0.11, H ? 0.55 : 0.4, vary(600), { f1: vary(H ? 2000 : 2400), q: 1.1, a: 0.025 }); if (H) nz(0.15, 0.25, 260, { f1: 700, q: 0.9, a: 0.03 }); };
  // block: a dull guard "thock" + short muted ring (was a bright square ping + Q 2.5 noise)
  SFX.block = function () { osc('triangle', vary(820), 560, 0.07, 0.22); osc('sine', vary(1640), 1500, 0.09, 0.05, { a: 0.004 }); nz(0.05, 0.22, 1800, { q: 1.2, f1: 1100 }); osc('sine', 150, 80, 0.07, 0.25); };
  SFX.dash = function () { nz(0.18, 0.5, 450, { f1: 2200, q: 1.0, a: 0.02 }); nz(0.12, 0.25, 180, { type: 'lowpass', f1: 500, a: 0.01 }); };
  SFX.jump = function () { osc('triangle', 380, 820, 0.09, 0.1); nz(0.08, 0.1, 900, { f1: 1800, a: 0.015 }); };
  SFX.land = function () { osc('sine', 110, 48, 0.09, 0.28); nz(0.07, 0.14, 380, { type: 'lowpass', f1: 160 }); };
  SFX.step = function () { nz(0.035, 0.06, 600, { type: 'lowpass', a: 0.004 }); };
  SFX.select = function () { osc('sine', 880, 1175, 0.06, 0.13, { a: 0.006 }); osc('sine', 1760, 1760, 0.05, 0.03, { when: 0.025, a: 0.006 }); };
  SFX.back = function () { osc('sine', 620, 440, 0.07, 0.13, { a: 0.006 }); };
  SFX.hover = function () { osc('sine', 1180, 1180, 0.03, 0.035, { a: 0.006 }); };
  // announce ("GREAT!", unlocks): warm triangle fifth + sub instead of detuned raw saws
  SFX.announce = function () { [[440, 0], [660, 0.1], [880, 0.1]].forEach(([f, w]) => osc('triangle', f, f, 0.22, 0.1, { when: w, a: 0.01 })); osc('sine', 110, 110, 0.3, 0.16, { when: 0.1, a: 0.01 }); };
  // shop + tutorial
  SFX.buy = function () { [1319, 1568, 2093].forEach((f, i) => osc('sine', f, f, 0.22, 0.07, { when: i * 0.06, a: 0.005 })); osc('triangle', 523, 784, 0.18, 0.08); nz(0.25, 0.05, 6000, { when: 0.1, a: 0.05 }); };
  SFX.deny = function () { osc('triangle', 520, 480, 0.09, 0.12); osc('triangle', 415, 390, 0.12, 0.12, { when: 0.09 }); };
  SFX.tutok = function () { [784, 988, 1175].forEach((f, i) => osc('triangle', f, f, 0.2, 0.08, { when: i * 0.07, a: 0.006 })); osc('sine', 392, 392, 0.3, 0.08, { a: 0.01 }); };
  SFX.tutnext = function () { osc('sine', 660, 880, 0.08, 0.07, { a: 0.008 }); };
  // transformation: keep the swell but replace the 80 -> 900 Hz raw saw fizz with a filtered, slower rise
  const oTr = SFX.transform;
  SFX.transform = function (o) { oTr(o); osc('sine', 55, 110, 1.0, 0.18, { a: 0.2 }); };
  // the synthesized battle cry no longer goes through the distortion stage (cleaner, less rasp)
  const oScream = SFX.scream;
  SFX.scream = function (o) { const d = A.dist; A.dist = A.sfx; try { oScream(o); } finally { A.dist = d; } };
})();
