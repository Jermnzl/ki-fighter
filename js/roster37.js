// v3.7 roster: two new original fighters (TAVI RUNE, HALDEN FROST) with their own specials, traits, SP levels,
// gold forms, signature accessories (orbiting glyph stones / frost gauntlets), missions and unlocks; plus an
// unlockable alternate outfit (with its own colour palette) for every fighter, saved in progress.
'use strict';
(function () {
  const R = KF.ROSTER, P = KF.progress, V = KF.v3, X33 = KF.v33, X34 = KF.v34;
  const hr = X33.hr, box = X33.box;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const alive = (o) => o.hp > 0 && o.state !== 'ko' && o.inv <= 0;
  function hitBox(f, g, o, bx, h) {
    if (!KF.overlap(bx, o.hurtbox())) return null;
    return g.applyHit(f, o, Object.assign({ type: 'melee', dir: f.facing, px: o.x - f.facing * 8 * o.S, py: o.y - 40 * o.S, move: 'SPECIAL', str: 'M', stop: 7, jug: 2, hs: 24, kb: 2 }, h));
  }
  function shot(f, g, kind, x, y, ang, spd, r, h, extra) {
    const q = Object.assign({ owner: f, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r, dmg: h.dmg * f.def.power * f.formMult, life: 120, color: f.kiColor(), core: f.def.ki.core, kind, t: 0, sp: { h } }, extra || {});
    g.projectiles.push(q); return q;
  }
  function aim(f, o, lim) { const h = f.handPos(), c = o.center(); const base = f.facing > 0 ? 0 : Math.PI; let d = Math.atan2(c.y - h.y, c.x - h.x) - base; d = Math.atan2(Math.sin(d), Math.cos(d)); return base + clamp(d, -lim, lim); }
  function ghost(f, a) { f.ghosts.push({ x: f.x, y: f.y, a: a || 0.45, cur: Object.assign({}, f.cur), facing: f.facing }); }
  const E = (g) => g._r37 || (g._r37 = { seals: [], wards: [], frost: [] });

  // glyph blast: cheap, slow, gently homing (Tavi)
  KF.BLAST.glyph = { cost: 5, spd: 6.8, dmg: 30, r: 7, n: 1 };

  // ---------------- the fighters ----------------
  R.push(
    {
      id: 'tavi', name: 'TAVI RUNE', title: 'Glyph Warden',
      desc: 'Rune-scribe with three floating glyph stones. Cheap homing glyphs, ground seals that erupt, and a ward that turns ki blasts around.',
      scale: 0.98, hp: 960, speed: 0.98, power: 0.97, defense: 1.0, kiRate: 1.12,
      stats: { power: 3, speed: 3, ki: 5, defense: 3 },
      build: { chest: 13, waist: 9.5, arm: 5, leg: 8, female: true },
      c: { skin: '#e8c09c', hair: '#f4f1ff', eye: '#ff6ab8', top: '#1f5a5e', sleeve: '#1f5a5e', wrist: '#d8a64a',
           pants: '#183a40', belt: '#d8a64a', boots: '#3a2a22', accent: '#d8a64a', brow: '#c8c0d8' },
      ki: { core: '#ffe6f4', glow: '#ff4fa8' },
      hair: [[-26, 10, 1.15, 0.3], [-48, 14, 1.2, -0.5], [-72, 17, 0.55, -1.3], [-100, 17, -0.4, -1.3], [-128, 17, -1.15, -0.9],
             [-156, 14, -1.4, 0.2], [-182, 11, -1.3, 1.1], [-204, 9, -0.8, 1.45]], hairInner: [-0.35, 0.2],
      blast: 'glyph', beamName: 'SIGIL LANCE', vanishCost: 20,
      forms: [
        { name: 'BASE', hair: '#f4f1ff', aura: '#ff4fa8', eye: '#ff6ab8', mult: 1 },
        { name: 'GILDED SCRIPT', hair: '#ffd23a', aura: '#ffc21a', eye: '#fff2b0', mult: 1.28, gold: 1 },
        { name: 'ARCANUM', hair: '#ffa8dc', aura: '#ff6ac8', eye: '#ffffff', mult: 1.4, locked: true },
      ],
      combo: { lights: 3, sdMax: 2, vanishMax: 1, vanishCost: 20 },
      superName: 'CODEX OF A THOUSAND SEALS', meteorName: 'FINAL INSCRIPTION',
      assist: { name: 'Glyph Sentinel', type: 'barrier', note: 'A glyph wall that eats ki blasts, then a spread shot.' },
      signature: { name: 'Seal and Send', note: 'Chain into Glyph Seal (↓+KI): the rune erupts under the foe and pops them up for a beam.',
        steps: ['P', 'P', 'K', '↓+KI', 'DASH', 'P', 'K', '↓K', 'SP'],
        ai: ['P', 'P', 'K', 'SP1', 'D', 'P', 'K', 'dK', 'S'] },
      extras: ['longhair', 'collar', 'sashTail'],
      locked: true,
    },
    {
      id: 'halden', name: 'HALDEN FROST', title: 'Rime Duelist',
      desc: 'Fast mountain brawler with frost gauntlets. Low slides, an ice uppercut and long rush combos. Hits harder against airborne foes.',
      scale: 1.02, hp: 1000, speed: 1.08, power: 1.0, defense: 0.96, kiRate: 1.0,
      stats: { power: 4, speed: 5, ki: 3, defense: 3 },
      build: { chest: 15.5, waist: 10.5, arm: 6, leg: 9 },
      c: { skin: '#d6a07a', hair: '#d8ecff', eye: '#9ff0ff', top: '#e9eff6', sleeve: '#33507c', wrist: '#9fd8ff',
           pants: '#26324c', belt: '#9fd8ff', boots: '#1c2436', accent: '#9fd8ff', brow: '#8aa8c8' },
      ki: { core: '#f0f8ff', glow: '#6fa8ff' },
      hair: [[-30, 9, 0.95, -0.45], [-52, 12, 0.35, -1.35], [-76, 12, -0.6, -1.75], [-100, 12, -1.5, -1.55], [-124, 12, -2.2, -1.05],
             [-150, 11, -2.45, -0.35], [-176, 10, -2.0, 0.35]], hairInner: [-0.2, -0.45],
      blast: 'double', beamName: 'WHITEOUT CANNON', vanishCost: 20,
      forms: [
        { name: 'BASE', hair: '#d8ecff', aura: '#6fa8ff', eye: '#9ff0ff', mult: 1 },
        { name: 'GOLDEN FROST', hair: '#ffe07a', aura: '#ffc21a', eye: '#bff6ff', mult: 1.28, gold: 1 },
        { name: 'ABSOLUTE ZERO', hair: '#ffffff', aura: '#bfe2ff', eye: '#6fa8ff', mult: 1.42, locked: true },
      ],
      combo: { lights: 4, sdMax: 2, vanishMax: 1, vanishCost: 20 },
      superName: 'GLACIER BREAKER', meteorName: 'AVALANCHE OF THE NORTH',
      assist: { name: 'Ice Rush', type: 'rush', note: 'Dashes in with a launching uppercut.' },
      signature: { name: 'Rime Rush', note: 'Four-hit chain into Frostbite Slide (↓+KI), dash, then Shatter Hook (BLK+KI) into the air.',
        steps: ['P', 'P', 'P', 'K', '↓+KI', 'DASH', 'P', 'P', 'K', '↓K', 'DASH', 'P', 'K', 'SP'],
        ai: ['P', 'P', 'P', 'K', 'SP1', 'D', 'P', 'P', 'K', 'dK', 'D', 'P', 'K', 'S'] },
      extras: ['jacket', 'collar', 'undercut'],
      locked: true,
    }
  );
  const TAVI = R.find((d) => d.id === 'tavi'), HAL = R.find((d) => d.id === 'halden');
  TAVI.specials = [{ name: 'Glyph Seal', cost: 15, note: 'Writes a rune under the foe. It erupts a moment later and pops them up.' }, { name: 'Rune Ward', cost: 20, note: 'A glyph ward in front of her sends ki blasts back and refunds ki.' }];
  HAL.specials = [{ name: 'Frostbite Slide', cost: 15, note: 'Low sliding kick that travels and pops the foe up.' }, { name: 'Shatter Hook', cost: 20, note: 'Invincible rising ice uppercut. A strong anti-air.' }];
  TAVI.trait = { name: 'Scribe', note: 'Glyph blasts cost only 5 ki and curve toward the foe. Charges ki 12% faster.' };
  HAL.trait = { name: 'Cold Snap', note: '+8% damage against airborne foes.' };
  const NOTE = { rush: 'Dashes in with a launching uppercut.', blade: 'Three blades straight ahead.', quake: 'Leaps and slams the ground. Ground bounce.',
    barrier: 'A barrier that eats ki blasts, then a spread shot.', rail: 'A fast horizontal beam.', shadow: 'Appears behind the foe and kicks them toward you.', gravity: 'Drags the foe in and pops them up.' };
  TAVI.assists = [TAVI.assist, { name: 'Rune Rail', type: 'rail', note: NOTE.rail }, { name: 'Seal Pull', type: 'gravity', note: NOTE.gravity }];
  HAL.assists = [HAL.assist, { name: 'Shard Blades', type: 'blade', note: NOTE.blade }, { name: 'Frost Quake', type: 'quake', note: NOTE.quake }];

  KF.LINES.tavi = { intro: ['Every fight is a sentence. Let me finish yours.', 'Stones, wake up. We have a guest.', 'I read your moves before you made them.'],
    win: ['Sealed and filed.', 'That chapter is closed.', 'The stones liked you. A little.'] };
  KF.LINES.halden = { intro: ['Cold up here, isn\'t it? Let\'s warm up.', 'Mind the ice. It bites.', 'I climbed a mountain for this. Don\'t waste it.'],
    win: ['Chilled.', 'Stay down, the snow is comfortable.', 'Next time, bring a coat.'] };
  Object.assign(KF.RIVALS, {
    'tavi|zerath': { name: 'Ink and Void',
      intro: { tavi: 'The old seals held you once, Zerath.', zerath: 'Paper walls, little scribe.' },
      win: { tavi: 'Rewritten. Stay in the margins.', zerath: 'Your stones crumble like your ancestors did.' },
      drama: { tavi: ['The ink... is running...', 'Final line. SEALED!'], zerath: ['These runes... burn...', 'Erase her.'] } },
    'halden|sora': { name: 'Wind and Snow',
      intro: { halden: 'Your wind keeps blowing snow into my camp.', sora: 'Then move your camp, frost-brain!' },
      win: { halden: 'The wind died down.', sora: 'Blizzard? More like a light breeze.' },
      drama: { halden: ['My hands... can\'t feel them...', 'Whiteout. Now!'], sora: ['Too cold... can\'t breathe...', 'Gale, carry me!'] } },
    'halden|kaizen': { name: 'Fire and Frost',
      intro: { halden: 'They say your fire melts anything.', kaizen: 'Let\'s find out what happens to ice.' },
      win: { halden: 'Steam. That\'s all your fire made.', kaizen: 'Melted.' },
      drama: { halden: ['Too... hot...', 'Freeze, Sovereign!'], kaizen: ['My flame... is going out...', 'Burn through it!'] } },
  });

  // ---------------- command specials (↓+KI and BLK+KI) ----------------
  X33.SPEC.tavi = [
    { len: 24, startup: 6, air: true, run(f, g, o, t) { // Glyph Seal
      f.cinePose = t < 6 ? 'charge' : 'blast'; f.vx *= 0.7; if (f.flying || f.airborne) f.vy *= 0.7;
      if (t === 6) {
        const x = clamp(o.x + o.vx * 6, -KF.ARENA + 30, KF.ARENA - 30);
        E(g).seals.push({ owner: f, xs: [x], y: Math.min(0, o.y > -40 ? 0 : o.y), t: 0, fuse: 26, color: f.kiColor(), dmg: 64, big: false });
        KF.sfx('zap'); g.fx.ring(x, Math.min(0, o.y) - 4, f.kiColor(), 40);
      }
    } },
    { len: 34, startup: 4, run(f, g, o, t, P) { // Rune Ward
      f.cinePose = t < 4 ? 'charge' : 'block'; f.vx *= 0.6;
      if (t === 4) { E(g).wards.push({ owner: f, t: 0, life: 26, color: f.kiColor() }); KF.sfx('reflect'); }
      if (t >= 4 && t <= 30) {
        const wx = f.x + f.facing * 26 * f.S, wy = f.y - 40 * f.S;
        for (const q of g.projectiles) if (q.owner && q.owner.side !== f.side && !q._ward && Math.abs(q.x - wx) < 40 && Math.abs(q.y - wy) < 60) {
          q._ward = true; q.owner = f; q.vx = -q.vx * 1.15; q.vy *= -0.4; q.color = f.kiColor(); q.core = f.def.ki.core; q.life = Math.max(q.life, 80);
          g.fx.spark(q.x, q.y, f.kiColor(), true); g.fx.tag(f, 'WARD!'); if (!P.refund) { P.refund = true; f.ki = Math.min(100, f.ki + 10); }
          KF.sfx('reflect');
        }
      }
    } },
  ];
  X33.SPEC.halden = [
    { len: 30, startup: 5, run(f, g, o, t, P) { // Frostbite Slide
      if (t < 5) { f.cinePose = 'kickAW'; f.vx *= 0.5; return; }
      f.cinePose = 'kickB';
      if (t <= 18) { f.vx = f.facing * 7.8 * f.speedMult; if (t % 2 === 0) { ghost(f, 0.35); g.fx.add({ x: f.x - f.facing * 8, y: -2, vx: -f.facing * 1.5, vy: -1.2, kind: 'dot', life: 22, max: 22, size: 3, color: '#dff4ff', grav: 0.05 }); } } else f.vx *= 0.6;
      if (t >= 6 && t <= 18 && !P.hitDone) { const r = hitBox(f, g, o, box(f, -4, -32, 50, 32), { dmg: 42, pop: -8, str: 'M', hs: 26, kb: 1.5 }); if (r) { P.hitDone = true; if (r === 'hit') { P.hit = true; f.vx *= 0.3; E(g).frost.push({ x: o.x, y: o.y - 30 * o.S, t: 0 }); } } }
    } },
    { len: 32, startup: 4, inv: [1, 9], run(f, g, o, t, P) { // Shatter Hook
      if (t < 4) { f.cinePose = 'upperW'; f.vx *= 0.5; return; }
      if (t === 4) { f.vy = -9.5; f.vx = f.facing * 2; f.flying = false; KF.sfx('swing', 'H'); g.fx.ring(f.x, f.y - 30 * f.S, '#dff4ff', 30); }
      f.cinePose = t < 18 ? 'upper' : 'jump';
      if (t >= 5 && t <= 12 && !P.hitDone) { const r = hitBox(f, g, o, box(f, -4, -88, 40, 82), { dmg: 58, launch: -12.5, str: 'H', hs: 30, stop: 9 }); if (r) { P.hitDone = true; if (r === 'hit') { P.hit = true; E(g).frost.push({ x: o.x, y: o.y - 40 * o.S, t: 0, big: true }); g.fx.tag(o, 'SHATTER!'); } } }
      if (t > 18 && !f.airborne) P.end = true;
    } },
  ];

  // ---------------- SP levels (LV1 / LV2; LV3 is the shared cinematic) ----------------
  X34.MOVES.tavi = {
    1: { name: 'Glyph Barrage', type: 'Homing volley', note: 'Four glyphs that curve toward the foe.', S: { len: 30, startup: 5, air: true, run(f, g, o, t) {
      f.cinePose = 'blast'; f.vx *= 0.75; if (f.flying || f.airborne) f.vy *= 0.75;
      if (t >= 6 && (t - 6) % 4 === 0 && (t - 6) / 4 < 4) {
        const i = (t - 6) / 4, h = f.handPos(), a = aim(f, o, 0.6) + (i - 1.5) * 0.22;
        const q = shot(f, g, 'glyph', h.x, h.y, a, 7.5, 7, { dmg: 28, kb: 1.5, hs: 18, str: i === 3 ? 'M' : 'L', stop: 4, lv: 1 }, { life: 100 });
        q.sp.home = o; g.fx.muzzle(h.x, h.y, f.kiColor()); KF.sfx('blast');
      }
    } } },
    2: { name: 'Grand Seal', type: 'Trap', note: 'Writes three seals around the foe. They hum, then erupt together in pillars of rune light.', S: { len: 28, startup: 8, air: true, inv: [1, 8], run(f, g, o, t) {
      f.cinePose = t < 8 ? 'charge' : 'blast'; f.vx *= 0.6; if (f.flying || f.airborne) f.vy *= 0.6;
      if (t === 8) {
        const Z = E(g); for (let i = Z.seals.length - 1; i >= 0; i--) if (Z.seals[i].owner === f) Z.seals.splice(i, 1);
        const base = clamp(o.x + o.vx * 8, -KF.ARENA + 80, KF.ARENA - 80);
        Z.seals.push({ owner: f, xs: [base - 70, base, base + 70], y: 0, t: 0, fuse: 44, color: f.kiColor(), dmg: 150, big: true, chip: true });
        KF.sfx('beamcharge'); g.fx.ring(base, -10, f.kiColor(), 110); g.flashScreen = Math.max(g.flashScreen, 5);
      }
    } } },
    3: { fx: 'glyph', type: 'Ultimate', note: 'A wheel of glowing seals turns behind the barrage.' },
  };
  X34.MOVES.halden = {
    1: { name: 'Blizzard Flurry', type: 'Rush combo', note: 'A sliding five-hit flurry of icy jabs that ends in a launching kick.', S: { len: 38, startup: 5, run(f, g, o, t, P) {
      if (t < 5) { f.cinePose = 'dash'; f.vx *= 0.5; return; }
      if (t <= 26) { f.vx = f.facing * 7 * f.speedMult; if (f.flying) f.vy *= 0.6; if (t % 2 === 0) ghost(f, 0.35); } else f.vx *= 0.6;
      const hits = [7, 10, 13, 17, 23], k = hits.indexOf(t); if (k >= 0) { P.hitDone = false; KF.sfx('swing', k === 4 ? 'H' : 'L'); }
      f.cinePose = ['jab', 'straight', 'jab', 'elbow', 'kickB'][Math.min(4, Math.max(0, hits.filter((x) => t >= x).length - 1))];
      for (let i = 0; i < 5; i++) if (t >= hits[i] && t <= hits[i] + 2 && !P.hitDone) {
        const r = hitBox(f, g, o, box(f, -2, -66, 46, 54), i === 4 ? { dmg: 44, launch: -11, str: 'H', stop: 9, lv: 1 } : { dmg: 20, hs: 20, kb: 0.6, stop: 4, lv: 1 });
        if (r) { P.hitDone = true; if (r === 'hit') { P.hit = true; f.vx *= 0.3; if (i === 4) E(g).frost.push({ x: o.x, y: o.y - 40 * o.S, t: 0 }); } }
      }
    } } },
    2: { name: 'Avalanche Drop', type: 'Dive super', note: 'Vanishes, reappears high above the foe and dives down: the impact sends out a ring of ice spikes.', S: { len: 50, startup: 8, inv: [1, 22], air: true, run(f, g, o, t, P) {
      if (t < 8) { f.cinePose = 'charge'; f.vx *= 0.5; if (f.flying || f.airborne) f.vy *= 0.5; return; }
      if (t === 8) { g.fx.vanishPuff(f); f.x = clamp(o.x - f.facing * 6, -KF.ARENA + 20, KF.ARENA - 20); f.y = Math.min(o.y, 0) - 150; f.vx = 0; f.vy = 0; f.flying = true; f.faceTo(o); g.fx.vanishPuff(f); KF.sfx('vanish'); }
      if (t > 8 && t < 14) { f.cinePose = 'hammerW'; f.vy = 0; f.vx = 0; return; }
      if (!P.landed) {
        f.cinePose = 'hammer'; f.flying = false; f.vy = 13; f.vx = (o.x - f.x) * 0.08; if (t % 2 === 0) ghost(f, 0.4);
        if (!P.hitDone) { const r = hitBox(f, g, o, box(f, -10, -70, 60, 80), { dmg: 70, str: 'H', hs: 28, kb: 2, float: 3, stop: 6, super: true, lv: 2 }); if (r) P.hitDone = true; }
        if (f.y >= -1) {
          P.landed = t; f.y = 0; f.vy = 0; g.shake = Math.max(g.shake, 14); g.flashScreen = Math.max(g.flashScreen, 8); KF.sfx('boom');
          g.fx.crater && g.fx.crater(f.x); E(g).frost.push({ x: f.x, y: -10, t: 0, big: true, spikes: true });
          if (KF.polish && KF.polish.shock) KF.polish.shock(g.fx, f.x, -1, 8, 140, 18, '#cfeaff', 4, true);
          if (alive(o) && Math.abs(o.x - f.x) < 120 && o.y > -90) { const r = g.applyHit(f, o, { dmg: 120, launch: -12, kb: 4, super: true, lv: 2, type: 'ki', dir: Math.sign(o.x - f.x) || f.facing, px: o.x, py: o.y - 40 * o.S, str: 'H', stop: 12, move: 'SP' }); if (r === 'hit') P.hit = true; }
        }
      } else { f.cinePose = t - P.landed < 10 ? 'smash' : 'guard'; f.vx *= 0.7; if (t - P.landed > 16) P.end = true; }
    } } },
    3: { fx: 'frost', type: 'Ultimate', note: 'A blizzard of ice shards spirals around the barrage.' },
  };

  // ---------------- traits + world entities ----------------
  const GP = KF.Game.prototype;
  const oApply = GP.applyHit;
  GP.applyHit = function (att, def, h) {
    if (att && def && att.def && att.def.id === 'halden' && h && h.dmg && (def.airborne || def.y < -30)) h = Object.assign({}, h, { dmg: h.dmg * 1.08 });
    return oApply.call(this, att, def, h);
  };
  const oStep = GP.step;
  GP.step = function () {
    const r = oStep.apply(this, arguments);
    try { stepWorld(this); } catch (e) { if (window.__kfErr) window.__kfErr('roster37: ' + (e && e.message)); }
    return r;
  };
  function stepWorld(g) {
    // glyph blasts curve gently toward the foe (Scribe trait); homing glyphs from LV1 use the v3.4 homing too
    for (const q of g.projectiles) if (q.kind === 'glyph' && q.owner && !q.sp) {
      const o = g.other(q.owner); if (!o) continue; const c = o.center(); const dy = c.y - q.y;
      q.vy = clamp(q.vy + Math.sign(dy) * 0.09, -2.4, 2.4);
    }
    const Z = g._r37; if (!Z) return;
    for (let i = Z.seals.length - 1; i >= 0; i--) {
      const T = Z.seals[i], f = T.owner, o = g.other(f); T.t++;
      if (!f || f.hp <= 0 || f.state === 'ko' || (g.phase !== 'fight' && g.phase !== 'ko')) { Z.seals.splice(i, 1); continue; }
      const lo = T.xs[0], hi = T.xs[T.xs.length - 1];
      if (T.chip && !T.hit && T.t > 10 && T.t < T.fuse && T.t % 10 === 0 && o.x > lo - 30 && o.x < hi + 30 && o.y > -120 && alive(o)) {
        const res = g.applyHit(f, o, { dmg: 18, hs: 22, kb: 0, float: -2, super: true, lv: 2, type: 'ki', dir: 0, px: o.x, py: o.y - 40 * o.S, str: 'L', stop: 3, move: 'SP' });
        if (res === 'hit') o.vx *= 0.2;
      }
      if (T.t === T.fuse) {
        g.shake = Math.max(g.shake, T.big ? 12 : 6); KF.sfx(T.big ? 'boom' : 'zap'); if (T.big) g.flashScreen = Math.max(g.flashScreen, 7);
        for (const x of T.xs) { g.fx.ring(x, -30, '#ffffff', T.big ? 80 : 50); g.fx.spark(x, -40, T.color, true); }
        if (alive(o) && T.xs.some((x) => Math.abs(o.x - x) < (T.big ? 62 : 40)) && o.y > -130) {
          const r = g.applyHit(f, o, { dmg: T.dmg, launch: T.big ? -12.5 : -10, kb: 1.5, super: !!T.big, lv: T.big ? 2 : 0, type: 'ki', dir: Math.sign(o.x - f.x) || f.facing, px: o.x, py: o.y - 40 * o.S, str: 'H', stop: T.big ? 12 : 8, move: T.big ? 'SP' : 'SPECIAL', hs: 30 });
          if (r === 'hit') T.hit = true;
        }
      }
      if (T.t > T.fuse + 16) Z.seals.splice(i, 1);
    }
    for (let i = Z.wards.length - 1; i >= 0; i--) { const W = Z.wards[i]; W.t++; if (W.t > W.life || !W.owner || W.owner.state !== 'special') Z.wards.splice(i, 1); }
    for (let i = Z.frost.length - 1; i >= 0; i--) if (++Z.frost[i].t > (Z.frost[i].spikes ? 40 : 26)) Z.frost.splice(i, 1);
  }
  const oNR = GP.newRound; GP.newRound = function () { this._r37 = null; return oNR.apply(this, arguments); };
  function hexPath(ctx, x, y, r, rot) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = rot + k * Math.PI / 3; k ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
  function glyphMark(ctx, x, y, r, rot, col, lw) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(0, r * 0.6); ctx.moveTo(-r * 0.55, -r * 0.25); ctx.lineTo(r * 0.55, -r * 0.25); ctx.moveTo(-r * 0.4, r * 0.35); ctx.lineTo(0, r * 0.6); ctx.lineTo(r * 0.4, r * 0.35);
    ctx.stroke(); ctx.restore();
  }
  const oDW = V.drawWorld;
  V.drawWorld = function (g, ctx) {
    oDW.apply(this, arguments);
    const Z = g._r37; if (!Z) return;
    const T0 = g.time;
    for (const T of Z.seals) {
      const k = Math.min(1, T.t / 8), pre = T.t < T.fuse, post = T.t - T.fuse;
      for (const x of T.xs) {
        ctx.save(); ctx.translate(x, T.y);
        if (pre) {
          const R0 = (T.big ? 34 : 26) * k, pulse = 0.6 + 0.4 * Math.sin(T.t * 0.5);
          ctx.save(); ctx.scale(1, 0.32); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = KF.rgba(T.color, 0.85 * pulse); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R0, 0, 6.3); ctx.stroke();
          ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, R0 * 0.7, 0, 6.3); ctx.stroke();
          hexPath(ctx, 0, 0, R0 * 0.62, T.t * 0.06); ctx.stroke();
          for (let j = 0; j < 6; j++) { const a = T.t * -0.05 + j * 1.047; glyphMark(ctx, Math.cos(a) * R0 * 0.85, Math.sin(a) * R0 * 0.85, 4, a, KF.rgba('#ffffff', 0.8 * pulse), 1.4); }
          ctx.restore();
          if (!KF.fxLow) KF.drawGlow(ctx, T.color, 0, -4, R0 * 1.2, 0.35 * pulse);
          if (T.fuse - T.t < 10) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = KF.rgba(T.color, 0.25 * (1 - (T.fuse - T.t) / 10)); ctx.fillRect(-R0 * 0.4, -140, R0 * 0.8, 140); }
        } else if (post < 16) {
          const a = 1 - post / 16, w = (T.big ? 30 : 22) * (0.6 + 0.6 * a), hgt = T.big ? 260 : 170;
          ctx.globalCompositeOperation = 'lighter';
          const gr = ctx.createLinearGradient(0, -hgt, 0, 0); gr.addColorStop(0, KF.rgba(T.color, 0)); gr.addColorStop(0.4, KF.rgba(T.color, 0.6 * a)); gr.addColorStop(1, KF.rgba('#ffffff', 0.95 * a));
          ctx.fillStyle = gr; ctx.fillRect(-w / 2, -hgt, w, hgt);
          ctx.fillStyle = KF.rgba('#ffffff', 0.8 * a); ctx.fillRect(-w * 0.15, -hgt * 0.9, w * 0.3, hgt * 0.9);
          for (let j = 0; j < 4; j++) glyphMark(ctx, (j % 2 ? 1 : -1) * w * 0.8, -30 - j * 40 - post * 3, 6, j, KF.rgba('#ffffff', a), 1.6);
        }
        ctx.restore();
      }
    }
    for (const W of Z.wards) {
      const f = W.owner, a = Math.min(1, W.t / 4) * Math.min(1, (W.life - W.t) / 5), x = f.x + f.facing * 26 * f.S, y = f.y - 40 * f.S;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(0.42, 1);
      ctx.strokeStyle = KF.rgba(W.color, 0.9 * a); ctx.lineWidth = 3; hexPath(ctx, 0, 0, 46, Math.PI / 6); ctx.stroke();
      ctx.fillStyle = KF.rgba(W.color, 0.18 * a); ctx.fill(); ctx.lineWidth = 1.5; hexPath(ctx, 0, 0, 32, Math.PI / 6 + T0 * 0.05); ctx.stroke();
      glyphMark(ctx, 0, 0, 14, 0, KF.rgba('#ffffff', 0.9 * a), 2.4);
      ctx.restore();
    }
    for (const F of Z.frost) {
      const a = 1 - F.t / (F.spikes ? 40 : 26);
      ctx.save(); ctx.translate(F.x, F.y);
      if (F.spikes) {
        for (let j = -4; j <= 4; j++) { if (!j) continue; const h = (34 - Math.abs(j) * 5) * Math.min(1, F.t / 5), x = j * 18; ctx.fillStyle = KF.rgba('#dff4ff', 0.9 * a); ctx.beginPath(); ctx.moveTo(x - 6, 10); ctx.lineTo(x + (j > 0 ? 3 : -3), 10 - h); ctx.lineTo(x + 6, 10); ctx.closePath(); ctx.fill(); ctx.strokeStyle = KF.rgba('#6fa8ff', 0.8 * a); ctx.lineWidth = 1; ctx.stroke(); }
      } else {
        ctx.globalCompositeOperation = 'lighter';
        for (let j = 0; j < (F.big ? 8 : 5); j++) { const an = j * 2.4 + F.t * 0.02, rr = (F.big ? 26 : 16) + F.t * 1.6; ctx.save(); ctx.translate(Math.cos(an) * rr, Math.sin(an) * rr); ctx.rotate(an); ctx.fillStyle = KF.rgba('#e8f8ff', 0.85 * a); ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(0, -2.2); ctx.lineTo(6, 0); ctx.lineTo(0, 2.2); ctx.closePath(); ctx.fill(); ctx.restore(); }
        if (!KF.fxLow) KF.drawGlow(ctx, '#bfe6ff', 0, 0, (F.big ? 40 : 26) * a + 8, 0.4 * a);
      }
      ctx.restore();
    }
  };
  // glyph projectiles get their own look (a turning hexagon with a rune), the rest draw as before
  const oDP = GP.drawProjectiles;
  GP.drawProjectiles = function (ctx) {
    const all = this.projectiles, gl = all.filter((q) => q.kind === 'glyph');
    if (!gl.length) return oDP.apply(this, arguments);
    this.projectiles = all.filter((q) => q.kind !== 'glyph');
    try { oDP.apply(this, arguments); } finally { this.projectiles = all; }
    for (const q of gl) {
      ctx.save(); ctx.translate(q.x, q.y);
      if (!KF.fxLow) { ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, q.color, 0, 0, q.r * 3.4, 0.55); ctx.globalCompositeOperation = 'source-over'; }
      const rot = (q.t || 0) * 0.18 + q.x * 0.01;
      hexPath(ctx, 0, 0, q.r * 1.25, rot); ctx.fillStyle = 'rgba(30,12,40,0.85)'; ctx.fill(); ctx.strokeStyle = q.color; ctx.lineWidth = 2; ctx.stroke();
      glyphMark(ctx, 0, 0, q.r * 0.8, rot * 0.5, q.core || '#ffffff', 1.6);
      ctx.restore();
    }
  };

  // ---------------- looks: render2 LOOK + render36 LOOK35 + signature accessories ----------------
  KF.LOOK.tavi = { bangs: [[-22, 13, 1.04, -0.06], [-42, 13, 0.72, 0.02], [-64, 10, 0.34, -0.04]], gi: 0, tight: 0, belt: 'knot', beltTails: 1, bootCuff: 1, wrap: 0, muscle: 0.82, glove: null, bodyLines: 'robe' };
  KF.LOOK.halden = { bangs: [[-30, 10, 1.0, -0.4]], gi: 0, tight: 0, belt: 'buckle', beltTails: 0, bootCuff: 1, wrap: 1, muscle: 1.05, glove: '#cfe6ff', bodyLines: 'jacket' };
  KF.LOOK35.tavi = { head: 1.03, sidelock: 1, bootStyle: 'slipper', robeTrim: 1, lash: 1, beads: 1, coatTails: 1 };
  KF.LOOK35.halden = { head: 1.0, foreWrap: '#e9f2fb', cuffs: 1, bootStyle: 'heavy', zip: 1, abs: 1, knuckles: 1 };

  // signature accessories, drawn around the v3.6 body in the fighter's own space (uses the head / hand points the
  // renderer exposes). Tavi: three orbiting glyph stones (back ones behind the body). Halden: ice-crystal gauntlet + breath mist.
  function inFighterSpace(ctx, f, fn) {
    const S = f.def.scale * (f.sizeMul || 1); ctx.save(); ctx.translate(f.x, f.y); ctx.scale((f.facing || 1) * S, S); try { fn(); } finally { ctx.restore(); }
  }
  function stones(ctx, f, front) {
    const h = f._head; if (!h) return; const t = f.anim != null ? f.anim : (f.t || 0);
    const fm = f.def.forms[f.form || 0] || {}, gold = !!fm.gold, glow = gold ? '#ffd23a' : (fm.aura || f.def.ki.glow);
    for (let i = 0; i < 3; i++) {
      const a = t * 0.045 + i * 2.094, z = Math.sin(a); if ((z >= 0) !== front) continue;
      const x = h[0] - 4 + Math.cos(a) * 17, y = h[1] + 12 + Math.sin(a * 2) * 2.5 + z * 3.5, s = 3.6 + z * 0.7;
      if (!KF.fxLow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, glow, x, y, s * 3, 0.32); ctx.restore(); }
      hexPath(ctx, x, y, s, a * 0.5); ctx.fillStyle = gold ? '#8a6a20' : '#3a3f52'; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = '#120c18'; ctx.stroke();
      hexPath(ctx, x - 0.5, y - 0.6, s * 0.62, a * 0.5); ctx.fillStyle = gold ? '#c8a040' : '#555c74'; ctx.fill();
      glyphMark(ctx, x, y, s * 0.55, 0, glow, 0.8);
    }
  }
  function gauntlet(ctx, f) {
    const p = f._hand; if (!p) return; const t = f.anim != null ? f.anim : (f.t || 0);
    const fm = f.def.forms[f.form || 0] || {}, col = fm.gold ? '#ffe07a' : '#dff4ff';
    for (let i = 0; i < 3; i++) {
      const a = -1.9 + i * 0.75, L = 4.6 + (i === 1 ? 1.6 : 0);
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, -1.4); ctx.lineTo(L, 0); ctx.lineTo(0, 1.4); ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = '#2a4a78'; ctx.stroke(); ctx.restore();
    }
    if (!KF.fxLow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, fm.gold ? '#ffd23a' : '#9fd8ff', p[0], p[1], 7 + Math.sin(t * 0.2), 0.3); ctx.restore(); }
    // breath mist every couple of seconds while idle-ish
    const h = f._head; if (h && !KF.fxLow && (t % 130) < 40 && (f.state === 'idle' || f.state === 'walk' || f.state == null)) {
      const k = (t % 130) / 40; ctx.save(); ctx.globalAlpha *= 0.35 * (1 - k); ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(h[0] + 8 + k * 9, h[1] + 3 - k * 3, 2 + k * 4, 1.4 + k * 2.4, 0, 0, 6.3); ctx.fill(); ctx.restore();
    }
  }

  // ---------------- alternate outfits (one per fighter, each with its own palette) ----------------
  const COST = {
    kaizen: { name: 'Crimson Gi', // v3.8: Lauren's all-red outfit (Blender sprite body_red); same cut as the navy gi
      c: { top: '#c6222f', pants: '#c6222f', belt: '#22202a', accent: '#22202a' } },
    sora: { name: 'Sky Courier', extras: ['ribbon', 'scarf', 'jacket'], look: { gi: 0, bodyLines: 'jacket', beltTails: 0 }, l35: { wristRibbon: 0, coatTails: 1, shinWrap: null, bootStyle: 'sneaker' },
      c: { top: '#f4f4f0', sleeve: '#2b6f8a', pants: '#22303c', accent: '#ff7aa8', wrist: '#ff7aa8', belt: '#ff7aa8', boots: '#2b2f3a' } },
    brakk: { name: 'Forge Master', extras: ['horns', 'harness', 'sash'], look: { bodyLines: 'vest', glove: '#3a2a20' }, l35: { chain: 0, rivets: 1, pouch: 1, steam: 1 },
      c: { top: '#5a3a22', pants: '#2c1e14', accent: '#ff9a2a', belt: '#ff9a2a', wrist: '#ff9a2a', boots: '#24180e' } },
    nyra: { name: 'Bloom Guard', extras: ['ponytail', 'pauldron', 'sashTail', 'circlet'], look: { gi: 0, tight: 1, bodyLines: 'armor', belt: 'buckle', beltTails: 0 }, l35: { armPlates: 1, shinPlates: 1, orb: 0, robeTrim: 0, beads: 0, bootStyle: 'greave' },
      c: { top: '#e8f2e2', sleeve: '#e8f2e2', pants: '#3a5a3a', accent: '#ffd860', belt: '#ffd860', wrist: '#ffd860', boots: '#4a3a22' } },
    kiro: { name: 'Street Volt', extras: ['goggles', 'scarfY', 'undercut'], look: { gi: 0, bodyLines: 'tank', wrap: 1, glove: '#1a1a22' }, l35: { coatTails: 0, zip: 0, cuffs: 1, bolt: 1 },
      c: { top: '#1e1e28', sleeve: '#1e1e28', pants: '#3a3a50', accent: '#3ad0ff', belt: '#3ad0ff', wrist: '#3ad0ff', boots: '#e8e8f0' } },
    vela: { name: 'Moon Court', extras: ['longhair', 'robe', 'circlet', 'collar'], look: { gi: 0, tight: 0, bodyLines: 'robe', belt: 'knot', beltTails: 1 }, l35: { thighBoot: 0, panels: 0, bootStyle: 'slipper', robeTrim: 1, choker: 0 },
      c: { top: '#2a1a3a', sleeve: '#2a1a3a', pants: '#1a1028', accent: '#e8e0ff', belt: '#e8e0ff', wrist: '#e8e0ff', boots: '#1a1028' } },
    zerath: { name: 'Crownless', extras: ['horns', 'robe'], look: { bodyLines: 'robe', tight: 0 }, l35: { cape: 0, armPlates: 0, shinPlates: 0, robeTrim: 1, gems: 1 },
      c: { top: '#e6dff0', sleeve: '#e6dff0', pants: '#3a2a4a', accent: '#9b4dff', belt: '#9b4dff', wrist: '#9b4dff', boots: '#2a1a3a' } },
    mira: { name: 'Off-Duty', extras: ['ponytail', 'scarf'], look: { tight: 0, gi: 1, bodyLines: 'wrap', belt: 'knot', beltTails: 1, glove: null }, l35: { armPlates: 0, shinPlates: 0, tabard: 0, bootStyle: 'light', trim: 'accent' },
      c: { top: '#fff4e0', sleeve: '#fff4e0', pants: '#5a6a8a', accent: '#ff7a2e', belt: '#ff7a2e', wrist: '#ff7a2e', boots: '#3a3048' } },
    juno: { name: 'Pit Crew', extras: ['undercut', 'harness'], look: { bodyLines: 'tank' }, l35: { pouch: 1, steam: 1 },
      c: { top: '#e8a020', sleeve: '#e8a020', pants: '#24242c', accent: '#1a1a1a', belt: '#1a1a1a', wrist: '#e8a020', boots: '#1a1a1a' } },
    tavi: { name: 'Archive Robes', extras: ['longhair', 'robe', 'circlet'], look: { bodyLines: 'robe', beltTails: 1 }, l35: { coatTails: 0, robeTrim: 1, beads: 1 },
      c: { top: '#f0e6d2', sleeve: '#f0e6d2', pants: '#7a2a3a', accent: '#7a2a3a', belt: '#b8862a', wrist: '#b8862a', boots: '#4a2a22' } },
    halden: { name: 'Summit Gear', extras: ['scarf', 'collar', 'undercut', 'goggles'], look: { bodyLines: 'jacket', glove: '#e8562a' }, l35: { zip: 1, cuffs: 1, bootStyle: 'heavy', coatTails: 1 },
      c: { top: '#e8562a', sleeve: '#e8562a', pants: '#2a2a34', accent: '#ffd23a', belt: '#ffd23a', wrist: '#ffd23a', boots: '#3a2a22' } },
  };
  KF.COSTUMES = COST;
  const altCache = {};
  KF.costumeDef = function (def, k) {
    const C = k && def && COST[def.id]; if (!C) return def;
    const key = def.id + '@alt'; let a = altCache[key];
    if (a && a._base === def) return a;
    a = Object.assign({}, def, { id: key, baseId: def.id, extras: C.extras || def.extras, c: Object.assign({}, def.c, C.c), _base: def, costumeName: C.name });
    KF.LOOK[key] = Object.assign({}, KF.LOOK[def.id] || {}, C.look || {});
    KF.LOOK35[key] = Object.assign({}, KF.LOOK35[def.id] || {}, C.l35 || {});
    altCache[key] = a; return a;
  };
  const baseId = (def) => (def && def.baseId) || (def && def.id);
  const oDraw = KF.drawFighter;
  KF.drawFighter = function (ctx, f) {
    const def0 = f.def; let swapped = false;
    if (f.costume && def0 && COST[def0.id]) { f.def = KF.costumeDef(def0, f.costume); swapped = true; }
    try {
      const id = baseId(f.def), sig = id === 'tavi' || id === 'halden';
      const ghostly = f.flash > 0 && f.alpha != null && f.alpha < 1;
      if (sig && id === 'tavi' && !ghostly) inFighterSpace(ctx, f, () => stones(ctx, f, false));
      oDraw.call(this, ctx, f);
      if (sig && !ghostly) inFighterSpace(ctx, f, () => (id === 'tavi' ? stones(ctx, f, true) : gauntlet(ctx, f)));
    } finally { if (swapped) f.def = def0; }
  };
  // v3.8: the Blender sprite renderer (sprite38.js, which wraps this) calls these so the stones / frost gauntlet stay on the new art
  KF.SIG37 = {
    pre(ctx, f) { if (baseId(f.def) === 'tavi' && !(f.flash > 0 && f.alpha != null && f.alpha < 1)) inFighterSpace(ctx, f, () => stones(ctx, f, false)); },
    post(ctx, f) { const id = baseId(f.def); if ((id === 'tavi' || id === 'halden') && !(f.flash > 0 && f.alpha != null && f.alpha < 1)) inFighterSpace(ctx, f, () => (id === 'tavi' ? stones(ctx, f, true) : gauntlet(ctx, f))); },
  };
  const oPortrait = KF.renderPortrait;
  KF.renderPortrait = function (def, form, w, h, opts) {
    if (opts && opts.costume) def = KF.costumeDef(def, opts.costume);
    return oPortrait.call(this, def, form, w, h, opts);
  };

  // costume unlocks: saved in progress (un.costume) + the last outfit you picked per fighter (cos37)
  P.costumeUnlocked = (id) => P.has('costume', id);
  P.costumePref = function (id) { const d = P.data; return (d && d.cos37 && d.cos37[id] && P.costumeUnlocked(id)) ? 1 : 0; };
  P.setCostumePref = function (id, k) { const d = P.data; if (!d) return; d.cos37 = d.cos37 || {}; d.cos37[id] = k ? 1 : 0; P.save(); };
  const oName = P.nameOf;
  P.nameOf = function (kind, key) { if (kind === 'costume') { const d = KF.fighterById(key); return (d ? d.name : key) + ' · ' + ((COST[key] && COST[key].name) || 'Alt') + ' outfit'; } return oName.apply(this, arguments); };
  for (const id of Object.keys(COST)) {
    P.HOW['costume:' + id] = 'Win 5 matches with this fighter, clear a Story Arc 7 chapter with them, or Shop (250 crystals)';
    P.SHOP.push({ kind: 'costume', key: id, cost: 250 });
  }
  Object.assign(P.HOW, {
    'fighter:tavi': 'Finish Story Arc 7 chapter 7-1, or reach level 14',
    'fighter:halden': 'Finish Story Arc 7 chapter 7-2, or reach level 22',
    'form:tavi:2': 'Finish Story Arc 7, or reach level 40',
    'form:halden:2': 'Beat the Arc 7 boss on Hard, or reach level 46',
  });
  for (const id of ['tavi', 'halden']) { P.SHOP.unshift({ kind: 'pal', key: id + ':3', cost: 200 }); P.SHOP.push({ kind: 'pal', key: id + ':5', cost: 300 }); }
  const oCheck = P.checkAll;
  P.checkAll = function () {
    oCheck.apply(this, arguments);
    try {
      const d = P.data, s = d.stats || {}, fs = s.fighters || {}, dn = d.story.done, fl = d.story.flags;
      const Rq = (cond, kind, key) => { if (cond && !P.has(kind, key)) P.grant(kind, key); };
      Rq(dn['7-1'] || d.level >= 14, 'fighter', 'tavi');
      Rq(dn['7-2'] || d.level >= 22, 'fighter', 'halden');
      Rq(fl.arc7 || d.level >= 40, 'form', 'tavi:2');
      Rq((d.story37 && d.story37.bossHard) || d.level >= 46, 'form', 'halden:2');
      const cl = (d.story37 && d.story37.clearedWith) || {};
      for (const id of Object.keys(COST)) Rq(((fs[id] || {}).wins || 0) >= 5 || cl[id], 'costume', id);
      Rq(fl.arc7, 'title', 'story-7');
    } catch (e) { if (window.__kfErr) window.__kfErr('roster37 unlocks: ' + (e && e.message)); }
  };
  if (P.TITLES) P.TITLES['story-7'] = 'Warden of the Peaks';
  P.HOW['title:story-7'] = 'Finish Story Arc 7 (The Frozen Codex)';

  // which outfit each fighter wears: explicit opts.costumes, else the human player's last pick, else the classic look
  const oInit = V.initTeams;
  V.initTeams = function (g, opts) {
    const r = oInit.apply(this, arguments);
    try {
      (g.team || []).forEach((T, side) => T.forEach((f, i) => {
        const ex = opts.costumes && opts.costumes[side] && opts.costumes[side][i];
        const human = opts.inputs && opts.inputs[side] && opts.inputs[side].isHuman;
        f.costume = ex != null ? (ex ? 1 : 0) : human && P.costumePref ? P.costumePref(f.def.id) : 0;
      }));
    } catch (e) { /* cosmetic */ }
    return r;
  };

  // ---------------- missions for the new fighters ----------------
  if (KF.MISSIONS) {
    const base = KF.MISSIONS.filter((m) => m.fighter === 'kaizen' && /^kaizen:[1-6]$/.test(m.id));
    for (const id of ['tavi', 'halden']) {
      if (KF.MISSIONS.some((m) => m.fighter === id)) continue;
      for (const m of base) {
        const c = Object.assign({}, m, { id: id + m.id.slice(6), fighter: id });
        if (m.id === 'kaizen:1') { const n = id === 'tavi' ? 11 : 14; c.desc = `Land a ${n}+ hit combo.`; c.test = (t, d) => t === 'combo' && d.side === 0 && d.hits >= n; }
        KF.MISSIONS.push(c);
      }
      const seen = {};
      KF.MISSIONS.push({ id: id + ':lv', fighter: id, name: 'Level Up', desc: 'Land all three SP levels (LV1, LV2, LV3) in one session. Charge with CHG between them.', dummy: 'stand', count: 3,
        test: (t, d) => { if (t !== 'spLevelHit' || d.side !== 0) return false; const k = id + d.lv; if (seen[k]) return false; seen[k] = 1; return true; } });
    }
  }
  KF.ROSTER37 = { COST, ids: ['tavi', 'halden'],
    // used by story bosses: write seal(s) at world x positions that erupt after `fuse` frames
    addSeal(g, owner, xs, fuse, dmg, big) { E(g).seals.push({ owner, xs: xs.map((x) => clamp(x, -KF.ARENA + 30, KF.ARENA - 30)), y: 0, t: 0, fuse: fuse || 36, color: owner.kiColor(), dmg: dmg || 60, big: !!big }); } };
})();
