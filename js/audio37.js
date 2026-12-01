// v3.7 sound pass (all synthesized with WebAudio, no files): punch / kick impacts by strength, layered ki charge,
// beam fire / sustain / clash loops, transformation swell, cut-in sting, finisher, per-stage ambience + crowd reactions,
// and two new stage tracks (forge, ring) plus story tracks. Levels are checked offline (tests/v37audio.js).
'use strict';
(function () {
  const A = KF.audio, Snd = KF.snd, S = KF.settings, SFX = A.SFX, osc = A.osc, nz = A.nz;
  const ready = () => Snd.ctx && Snd.ctx.state === 'running';
  const vary = (v, k) => v * (1 + (Math.random() * 2 - 1) * (k || 0.06));
  const now = () => Snd.ctx.currentTime + (A.tOff || 0);

  // ---------- impacts: punch vs kick, by strength ----------
  // L: tight slap + knuckle click   M: body thump + crack   H: deep boom + crunch + debris tail   X (super): + air burst
  const oHit = SFX.hit, oHeavy = SFX.heavy;
  // v3.7 mix: dip the music bus for a moment under heavy impacts so hits punch through (sidechain-style)
  A.duckHit = function (depth, rel) {
    const g = A.mduck; if (!g || !Snd.ctx) return; const t = now();
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(depth, t, 0.008); g.gain.setTargetAtTime(1, t + 0.06, rel || 0.12);
  };
  function impact(str, kick) {
    if (str !== 'L') A.duckHit(str === 'M' ? 0.82 : str === 'H' ? 0.6 : 0.5);
    const L = str === 'L', M = str === 'M', Hh = str === 'H' || str === 'X';
    const body = kick ? 0.8 : 1;                                                // kicks sit lower, punches snap higher
    if (L) {
      osc('sine', vary(240) * body, 70, 0.07, 0.42);
      nz(0.03, 0.5, vary(kick ? 1800 : 3200), { q: 1.4, f1: 1100 });
      osc('square', vary(kick ? 520 : 760), 200, 0.022, 0.08, { lp: 3000 });
      nz(0.05, 0.18, 600, { type: 'lowpass', q: 0.6 });
    } else if (M) {
      osc('sine', vary(170) * body, 48, 0.13, 0.6);
      osc('triangle', vary(320) * body, 90, 0.06, 0.22);
      nz(0.06, 0.5, vary(kick ? 1500 : 2400), { q: 1.1, f1: 700 });
      nz(0.1, 0.32, 520, { type: 'lowpass', q: 0.7, f1: 160 });
      nz(0.025, 0.22, 5200, { type: 'highpass' });
    } else if (Hh) {
      osc('sine', vary(120) * body, 30, 0.4, 0.78);
      osc('sawtooth', vary(200) * body, 42, 0.22, 0.3, { dist: true, lp: 1600, lp1: 260 });
      nz(0.26, 0.55, 900, { type: 'lowpass', f1: 110, q: 0.7 });
      nz(0.05, 0.42, 4600, { type: 'highpass' });
      nz(0.4, 0.14, 380, { when: 0.05, f1: 90, q: 0.5 });                     // debris tail
      for (let i = 0; i < 3; i++) nz(0.03, 0.08, 2000 + Math.random() * 2500, { when: 0.08 + i * 0.05 + Math.random() * 0.03, q: 3 });
      if (str === 'X') { nz(0.5, 0.25, 260, { f1: 2600, q: 0.6 }); osc('sine', 60, 30, 0.6, 0.45, { when: 0.02 }); }
    }
  }
  SFX.hit = function (o) { const c = A.hitCtx || {}; impact((o && o.str) || 'L', !!c.kick); };
  SFX.heavy = function (o) { const c = A.hitCtx || {}; impact(c.super ? 'X' : 'H', !!c.kick); };
  SFX.hitOld = oHit; SFX.heavyOld = oHeavy;

  // ---------- beam fire / transformation / new stingers ----------
  const oBeam = SFX.beam;
  SFX.beam = function (o) { oBeam(o); nz(0.08, 0.5, 6000, { type: 'highpass' }); osc('sawtooth', 1400, 160, 0.3, 0.1, { lp: 6000, lp1: 900 }); osc('sine', 38, 32, 1.2, 0.35, { when: 0.05 }); };
  const oTr = SFX.transform;
  SFX.transform = function (o) {
    oTr(o);
    // choir swell: three formant-filtered saw voices on a rising major chord
    const c = Snd.ctx, t = now();
    [[220, 0], [277, 0.04], [330, 0.08], [440, 0.12]].forEach(([f0, d]) => {
      const v = c.createOscillator(); v.type = 'sawtooth'; v.frequency.setValueAtTime(f0 * 0.75, t + d); v.frequency.exponentialRampToValueAtTime(f0, t + d + 0.9);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.05, t + d + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.6);
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3;
      v.connect(f); f.connect(g); g.connect(A.sfx); g.connect(A.revIn); v.start(t + d); v.stop(t + d + 1.7);
    });
  };
  SFX.finisher = function () {
    A.duckHit(0.35, 0.4);
    SFX.boom(); osc('sine', 48, 22, 1.6, 0.7); nz(1.6, 0.4, 700, { type: 'lowpass', f1: 50, q: 0.5, when: 0.05 });
    for (let i = 0; i < 12; i++) nz(0.05, 0.12, 1200 + Math.random() * 4000, { when: 0.15 + Math.random() * 1.2, q: 2 }); // rubble
    nz(1.0, 0.18, 3000, { type: 'highpass', f1: 9000, when: 0.02 });
  };
  SFX.cutin = function (o) {
    nz(0.35, 0.5, 400, { f1: 5000, q: 0.9 }); // whoosh
    const lv = (o && o.lv) || 2, base = lv >= 3 ? 330 : 294;
    [0, 4, 7, 12].forEach((s, i) => osc('sawtooth', base * Math.pow(2, s / 12), base * Math.pow(2, s / 12), 0.35, 0.08, { when: 0.06 + i * 0.03, lp: 3200 }));
    osc('square', base / 2, base / 2, 0.5, 0.06, { when: 0.06, lp: 900 });
  };
  SFX.crowd = function (o) { // cheer: formant-filtered noise swell + claps
    const big = o && o.big, c = Snd.ctx, t = now(), dur = big ? 2.2 : 1.1;
    for (const [fq, q, v] of [[650, 2.2, 0.32], [1100, 2.5, 0.22], [2400, 2.8, 0.12]]) nz(dur, v * (big ? 2 : 1.4), fq, { q, a: 0.12 });
    const n = big ? 26 : 10; for (let i = 0; i < n; i++) nz(0.02, 0.14, 1800 + Math.random() * 1500, { when: 0.05 + Math.random() * dur * 0.8, q: 1.5 });
    if (big) osc('sawtooth', 180, 230, 1.4, 0.03, { lp: 900, a: 0.3 }); void c; void t;
  };
  SFX.clashgrind = function () { nz(0.12, 0.3, 240 + Math.random() * 200, { q: 4 }); osc('square', vary(70), 55, 0.1, 0.12, { lp: 700 }); };
  SFX.crumble = function () { for (let i = 0; i < 6; i++) nz(0.06, 0.24, 500 + Math.random() * 1600, { when: i * 0.05 + Math.random() * 0.04, q: 1.8 }); nz(0.5, 0.36, 260, { type: 'lowpass', f1: 80 }); };
  Object.assign(A.GAP || {}, {});

  // ---------- layered loops: ki charge (sub + rising chord + crackle + aura whoosh), beam sustain, clash grind ----------
  const oLoop = KF.sfxLoop;
  KF.sfxLoop = function (key, on, kind) {
    if (kind !== 'charge' && kind !== 'beam' && kind !== 'clash') return oLoop(key, on, kind);
    const L = A.loops.get(key);
    if (!on) { if (L) { const t = now(); L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(0.0001, t, 0.07); setTimeout(() => { try { L.nodes.forEach((n) => n.stop()); } catch (e) {} }, 450); A.loops.delete(key); } return; }
    if (L || S.sound === false || !ready()) return;
    const c = Snd.ctx, t = now(), g = c.createGain(), nodes = [];
    const lvl = kind === 'beam' ? 0.07 : kind === 'clash' ? 0.075 : 0.06;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(lvl, t + 0.3);
    const mk = (type, f, dt, gain, dest) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = dt || 0; const og = c.createGain(); og.gain.value = gain; o.connect(og); og.connect(dest); nodes.push(o); return o; };
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2.5; lp.connect(g);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.connect(lg); lg.connect(lp.frequency); nodes.push(lfo);
    const noise = (fq, q, gain, type) => { const s = c.createBufferSource(); s.buffer = Snd.noiseBuf; s.loop = true; const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = fq; f.Q.value = q; const ng = c.createGain(); ng.gain.value = gain; s.connect(f); f.connect(ng); ng.connect(g); nodes.push(s); return { s, f, ng }; };
    if (kind === 'charge') {
      lp.frequency.value = 650; lfo.frequency.value = 5; lg.gain.value = 300;
      const sub = mk('sine', 46, 0, 1.0, g); sub.frequency.setValueAtTime(46, t); sub.frequency.linearRampToValueAtTime(58, t + 3);
      const trem = c.createOscillator(), tg = c.createGain(); trem.frequency.value = 7; tg.gain.value = lvl * 0.35; trem.connect(tg); tg.connect(g.gain); nodes.push(trem);
      for (const [f, dt] of [[110, 0], [111.2, -9], [165, 5], [220, 3]]) { const o = mk('sawtooth', f, dt, 0.32, lp); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.5, t + 3.2); }
      const cr = noise(5200, 2, 0.12, 'highpass'); const crl = c.createOscillator(), cg = c.createGain(); crl.type = 'square'; crl.frequency.value = 13; cg.gain.value = 0.11; crl.connect(cg); cg.connect(cr.ng.gain); nodes.push(crl); // crackle
      const wh = noise(500, 0.9, 0.4); const wl = c.createOscillator(), wg = c.createGain(); wl.frequency.value = 0.6; wg.gain.value = 300; wl.connect(wg); wg.connect(wh.f.frequency); nodes.push(wl); // aura whoosh
    } else if (kind === 'beam') {
      lp.frequency.value = 1500; lfo.frequency.value = 9; lg.gain.value = 600;
      mk('sawtooth', 82, 0, 0.5, lp); mk('sawtooth', 83.6, 8, 0.5, lp); mk('square', 41, 0, 0.35, lp); mk('sine', 41, 0, 0.9, g);
      mk('triangle', 1318, 0, 0.05, g); mk('triangle', 1325, 0, 0.04, g); // shimmering top
      noise(900, 0.7, 0.55); noise(3200, 1.2, 0.18);
    } else { // clash: two beams grinding against each other
      lp.frequency.value = 900; lfo.frequency.value = 14; lg.gain.value = 500;
      mk('sawtooth', 62, 0, 0.6, lp); mk('sawtooth', 66, 0, 0.6, lp); mk('square', 31, 0, 0.4, lp); mk('sine', 31, 0, 0.8, g);
      const gr = noise(260, 3.5, 0.6); const gl = c.createOscillator(), glg = c.createGain(); gl.type = 'sawtooth'; gl.frequency.value = 11; glg.gain.value = 120; gl.connect(glg); glg.connect(gr.f.frequency); nodes.push(gl);
      noise(4200, 1, 0.16, 'highpass');
    }
    g.connect(A.sfx); g.connect(A.revIn);
    nodes.forEach((n) => n.start(t));
    A.loops.set(key, { g, nodes });
  };

  // ---------- per-stage ambience beds + one-shot events (wind, birds, creaks, rain, horns, furnace, crowd) ----------
  const AMB = {
    wastes: { bed: [[400, 0.6, 0.05, 'lowpass', 0.15], [1800, 1.5, 0.012, 'bandpass', 0.07]], ev: [['wind', 4], ['rock', 9]] },
    temple: { bed: [[900, 0.8, 0.03, 'bandpass', 0.1], [5000, 1, 0.008, 'highpass', 0.2]], ev: [['bird', 3], ['chime', 6]] },
    glacier: { bed: [[700, 1.2, 0.05, 'bandpass', 0.07], [2600, 4, 0.012, 'bandpass', 0.11]], ev: [['creak', 6], ['wind', 5]] },
    harbor: { bed: [[3500, 0.7, 0.04, 'highpass', 0.0], [120, 0.8, 0.06, 'lowpass', 0.05]], ev: [['horn', 14], ['drip', 2]] },
    citadel: { bed: [[200, 1.5, 0.05, 'lowpass', 0.05], [1200, 6, 0.01, 'bandpass', 0.13]], ev: [['whisper', 7], ['drone', 10]] },
    forge: { bed: [[160, 0.7, 0.07, 'lowpass', 0.09], [900, 1, 0.02, 'bandpass', 0.2]], ev: [['clank', 3], ['hiss', 6]] },
    plains: { bed: [[500, 0.7, 0.04, 'lowpass', 0.12], [4200, 1, 0.006, 'highpass', 0.2]], ev: [['wind', 5], ['bird', 4]] },
    ring: { bed: [[700, 1.6, 0.05, 'bandpass', 0.06], [1300, 2, 0.025, 'bandpass', 0.08]], ev: [['cheerSmall', 7], ['clap', 4]] },
  };
  const EV = {
    wind() { nz(2.5, 0.12, 300, { f1: 900, q: 0.8, a: 0.9, dest: ensureBus() }); },
    rock() { for (let i = 0; i < 4; i++) nz(0.05, 0.06, 900 + Math.random() * 900, { when: i * 0.12 + Math.random() * 0.06, q: 2, dest: ensureBus() }); },
    bird() { const f = 2400 + Math.random() * 1200; for (let i = 0; i < 3; i++) osc('sine', f, f * 1.25, 0.07, 0.03, { when: i * 0.11, dest: ensureBus() }); },
    chime() { const f = [1047, 1175, 1319, 1568][(Math.random() * 4) | 0]; osc('sine', f, f, 1.4, 0.025, { dest: ensureBus() }); osc('sine', f * 2.01, f * 2.01, 0.9, 0.01, { dest: ensureBus() }); },
    creak() { osc('sawtooth', 90, 70, 0.6, 0.02, { lp: 500, vib: 20, vibAmt: 15, dest: ensureBus() }); nz(0.4, 0.04, 3000, { q: 6, dest: ensureBus() }); },
    horn() { osc('sawtooth', 73, 73, 1.8, 0.05, { lp: 380, a: 0.3, dest: ensureBus() }); osc('sawtooth', 110, 110, 1.8, 0.03, { lp: 380, a: 0.3, dest: ensureBus() }); },
    drip() { osc('sine', 1800, 700, 0.05, 0.03, { dest: ensureBus() }); },
    whisper() { nz(1.4, 0.05, 1600, { q: 5, f1: 900, a: 0.4, dest: ensureBus() }); nz(1.2, 0.04, 2600, { q: 6, f1: 1700, a: 0.5, when: 0.3, dest: ensureBus() }); },
    drone() { osc('sine', 55, 52, 3, 0.06, { a: 1, dest: ensureBus() }); osc('sine', 82.4, 80, 3, 0.03, { a: 1, dest: ensureBus() }); },
    clank() { const f = 900 + Math.random() * 500; osc('square', f, f * 0.98, 0.25, 0.018, { lp: 4000, dest: ensureBus() }); osc('sine', f * 2.7, f * 2.7, 0.4, 0.01, { dest: ensureBus() }); nz(0.03, 0.05, 3000, { q: 2, dest: ensureBus() }); },
    hiss() { nz(1.2, 0.05, 4500, { type: 'highpass', a: 0.1, dest: ensureBus() }); },
    cheerSmall() { for (const [fq, q] of [[650, 2.2], [1150, 2.5]]) nz(1.3, 0.05, fq, { q, a: 0.3, dest: ensureBus() }); },
    clap() { for (let i = 0; i < 8; i++) nz(0.02, 0.04, 1800 + Math.random() * 1400, { when: Math.random() * 0.6, q: 1.5, dest: ensureBus() }); },
  };
  const amb = (KF.amb = { cur: null, nodes: [], timer: 0 });
  function ensureBus() { if (Snd.ctx && (!A.amb || A.amb.context !== Snd.ctx)) { A.amb = Snd.ctx.createGain(); A.amb.gain.value = 0.9; A.amb.connect(A.sfx); } return A.amb; }
  amb.start = function (id) {
    if (amb.cur === id) return; amb.stop(); amb.cur = id;
    if (!ready() || S.sound === false) return;
    const c = Snd.ctx, d = AMB[id] || AMB.wastes, t = now(), bus = ensureBus();
    for (const [fq, q, vol, type, wob] of d.bed) {
      const s = c.createBufferSource(); s.buffer = Snd.noiseBuf; s.loop = true; s.playbackRate.value = 0.9 + Math.random() * 0.2;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = fq; f.Q.value = q;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 1.5);
      s.connect(f); f.connect(g); g.connect(bus); s.start(t); amb.nodes.push(s);
      if (wob) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = wob; lg.gain.value = vol * 0.6; l.connect(lg); lg.connect(g.gain); l.start(t); amb.nodes.push(l); }
    }
    const tick = () => { if (amb.cur !== id) return; for (const [n, every] of d.ev) if (Math.random() < 1 / every) try { EV[n](); } catch (e) {} };
    amb.timer = setInterval(tick, 1000);
  };
  amb.stop = function () { clearInterval(amb.timer); amb.timer = 0; for (const n of amb.nodes) try { n.stop(); } catch (e) {} amb.nodes = []; amb.cur = null; };
  amb.events = EV; amb.defs = AMB; amb.bus = ensureBus;
  // follow the screen: ambience only while a fight is on screen
  setInterval(() => {
    const ui = KF.ui, g = ui && ui.game;
    if (ui && ui.screen === 'game' && !ui.paused && g && g.stage && ready() && S.sound !== false) amb.start(g.stage.id); else if (amb.cur) amb.stop();
  }, 500);

  // ---------- game glue: punch/kick context for the hit sounds, crowd reactions, clash grind loop, cut-in sting ----------
  const GP = KF.Game.prototype, MOVES = KF.MOVES;
  const oApply = GP.applyHit;
  GP.applyHit = function (att, def, h) {
    const mv = att && att.move && MOVES[att.move], pose = (mv && mv.pose) || '';
    A.hitCtx = { kick: /kick|airK/.test(pose), type: h && h.type, super: !!(h && (h.super || h.str === 'X')) };
    const r = oApply.call(this, att, def, h);
    A.hitCtx = null;
    if (r === 'hit' && this.stage && (this.stage.id === 'ring' || this.stage.id === 'harbor') && h && (h.super || h.str === 'H' || h.type === 'beam') && this.time - (this._crowdT || -999) > 50) { this._crowdT = this.time; KF.sfx('crowd', { big: !!h.super }); }
    return r;
  };
  const oStep = GP.step;
  GP.step = function () {
    const r = oStep.apply(this, arguments);
    if (KF.sfxLoop) KF.sfxLoop('clash37', !!this.clash && this.phase === 'fight', 'clash');
    if (this.clash && this.clash.timer % 6 === 0) KF.sfx('clashgrind');
    return r;
  };
  if (KF.supers37) { const oEv = KF.supers37.onEvent; KF.supers37.onEvent = function (g, type, d) { oEv(g, type, d); if ((type === 'spLevel' && d.lv >= 2) || type === 'superStart' || type === 'meteorStart') KF.sfx('cutin', { lv: type === 'meteorStart' ? 3 : d.lv || 2 }); if (type === 'ko' && g.stage && g.stage.id === 'ring') KF.sfx('crowd', { big: true }); }; }
  if (KF.scenery) { const oB = KF.scenery.blast; KF.scenery.blast = function (g, x, p) { oB(g, x, p); KF.sfx('crumble'); }; }

  // ---------- music: two new stage tracks + story tracks, with an A/B section switch every 8 bars ----------
  Object.assign(KF.SONGS, {
    forge: { root: 40, scale: 'phryg', bpm: 132, prog: [0, 1, 0, 6], progB: [3, 2, 1, 6], drums: 'rock', lead: 0.7, seed: 88, anvil: 1 },
    ring: { root: 50, scale: 'major', bpm: 136, prog: [0, 4, 5, 3], progB: [3, 4, 5, 4], drums: 'four', lead: 0.75, seed: 99, claps: 1 },
    story2: { root: 45, scale: 'dorian', bpm: 84, prog: [0, 5, 3, 4], drums: 'none', lead: 0.55, seed: 123, pad: 1, bell: 1 },
    boss2: { root: 38, scale: 'harm', bpm: 158, prog: [0, 1, 5, 4], progB: [0, 1, 6, 4], drums: 'break', lead: 0.85, seed: 144, choir: 1 },
  });
  const PB = { menu: [3, 4, 0, 5], story: [5, 4, 3, 4], wastes: [5, 6, 5, 4], temple: [3, 4, 6, 4], glacier: [5, 6, 2, 4], harbor: [3, 6, 5, 4], citadel: [5, 1, 5, 4], boss: [5, 1, 0, 4], story2: [3, 4, 5, 4] };
  for (const k in PB) if (KF.SONGS[k] && !KF.SONGS[k].progB) KF.SONGS[k].progB = PB[k];
  KF.SONGS.harbor.claps = 1;
})();
