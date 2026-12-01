// v3.4 SUPER LEVELS: the SP button picks a different move by how many bars are full.
//   LV1 = 1 ki bar (50)  · a quick special (rush, volley or fast beam)
//   LV2 = 2 ki bars (100) · a big, distinct super (giant beam, sky rain, grab, counter, trap, dive, bomb, nova, armour rush)
//   LV3 = 2 ki bars + the gold bar · the fighter's cinematic ultimate (cut-in, camera, unique VFX and SFX)
// All original names and code-drawn effects. Simulation randomness only uses the deterministic hr() so replays stay in sync.
'use strict';
(function () {
  const { clamp } = KF;
  const F = KF.Fighter.prototype, GP = KF.Game.prototype, V = KF.v3, X3 = KF.v33;
  const hr = X3.hr, box = X3.box;
  const X = (KF.v34 = {});
  const level = (f) => (f.ki >= 100 && f.ki2 >= 100 ? 3 : f.ki >= 100 ? 2 : f.ki >= 50 ? 1 : 0);
  X.level = level;
  const LVC = ['#888', '#7ff0ff', '#ffd23a', '#ff5ad2'];
  X.LVC = LVC;

  // ---------------- helpers ----------------
  function hitBox(f, g, o, bx, h) {
    if (!KF.overlap(bx, o.hurtbox())) return null;
    return g.applyHit(f, o, Object.assign({ type: 'melee', dir: f.facing, px: o.x - f.facing * 8 * o.S, py: o.y - 40 * o.S, move: 'SP', str: 'M', stop: 7, jug: 2, hs: 24, kb: 2 }, h));
  }
  function shot(f, g, kind, x, y, ang, spd, r, h, extra) {
    const q = Object.assign({ owner: f, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r, dmg: h.dmg * f.def.power * f.formMult, life: 120, color: f.kiColor(), core: f.def.ki.core, kind, t: 0, sp: { h } }, extra || {});
    g.projectiles.push(q); return q;
  }
  function aim(f, o, lim) { const h = f.handPos(), c = o.center(); const base = f.facing > 0 ? 0 : Math.PI; let d = Math.atan2(c.y - h.y, c.x - h.x) - base; d = Math.atan2(Math.sin(d), Math.cos(d)); return base + clamp(d, -lim, lim); }
  function ghost(f, a) { f.ghosts.push({ x: f.x, y: f.y, a: a || 0.45, cur: Object.assign({}, f.cur), facing: f.facing }); }
  function blinkTo(g, f, o, side) { g.fx.vanishPuff(f); let nx = o.x + side * 34 * o.S; if (Math.abs(nx) > KF.ARENA - 10) nx = o.x - side * 34 * o.S; f.x = nx; f.y = o.y; f.flying = f.y < -1; f.faceTo(o); g.fx.vanishPuff(f); KF.sfx('vanish'); }
  const alive = (o) => o.hp > 0 && o.state !== 'ko' && o.inv <= 0;

  // ---------------- per-fighter move sets ----------------
  // beam moves reuse the real beam (so beam clashes still work); scripted moves run in the v3.3 'special' state.
  const beamL1 = (name) => ({ name, type: 'Fast beam', beam: true, bonus: 0.8, w: 1, note: 'Fires almost instantly. Can still clash with other beams.' });
  const RUSH1 = (name, note) => ({ name, type: 'Rush combo', note, S: { len: 34, startup: 5, run(f, g, o, t, P) {
    if (t < 5) { f.cinePose = 'dash'; f.vx *= 0.5; return; }
    if (t <= 22) { f.vx = f.facing * 7.5 * f.speedMult; if (f.flying) f.vy *= 0.6; if (t % 2 === 0) ghost(f, 0.4); } else f.vx *= 0.6;
    const hits = [7, 11, 15, 20], k = hits.indexOf(t); if (k >= 0) { P.hitDone = false; KF.sfx('swing', k === 3 ? 'H' : 'M'); }
    f.cinePose = ['jab', 'straight', 'kickA', 'upper'][Math.min(3, Math.max(0, hits.filter((x) => t >= x).length - 1))];
    for (let i = 0; i < 4; i++) if (t >= hits[i] && t <= hits[i] + 3 && !P.hitDone) {
      const r = hitBox(f, g, o, box(f, -2, -66, 46, 54), i === 3 ? { dmg: 46, launch: -11, str: 'H', stop: 9, lv: 1 } : { dmg: 26, hs: 22, kb: 0.8, stop: 5, lv: 1 });
      if (r) { P.hitDone = true; if (r === 'hit') { P.hit = true; f.vx *= 0.3; } }
    }
  } } });
  const VOLLEY1 = (name, kind, n, spd, dmg, note, home) => ({ name, type: home ? 'Homing volley' : 'Ki volley', note, S: { len: 18 + n * 3, startup: 5, air: true, run(f, g, o, t) {
    f.cinePose = 'blast'; f.vx *= 0.75; if (f.flying || f.airborne) f.vy *= 0.75;
    if (t >= 6 && (t - 6) % 3 === 0 && (t - 6) / 3 < n) {
      const i = (t - 6) / 3, h = f.handPos(), a = aim(f, o, 0.5) + (hr(g, i * 7 + f.side) - 0.5) * 0.28;
      const q = shot(f, g, kind, h.x, h.y, a, spd, kind === 'boulder' ? 9 : 6, { dmg, kb: 1.5, hs: 18, str: i === n - 1 ? 'M' : 'L', stop: 4, lv: 1 }, { life: 90 });
      if (home) q.sp.home = o;
      g.fx.muzzle(h.x, h.y, f.kiColor()); KF.sfx(kind === 'double' ? 'zap' : 'blast');
    }
  } } });

  const M = {
    kaizen: {
      1: RUSH1('Ember Barrage', 'A dashing four-hit flurry that ends in a launcher.'),
      2: { name: 'Sovereign Cannon MAX', type: 'Giant beam', beam: true, bonus: 1.55, w: 2.1, note: 'A beam twice as thick. Huge damage, wins most clashes.' },
      3: { fx: 'flame', type: 'Ultimate', note: 'Crimson pillars of fire erupt around the barrage.' },
    },
    sora: {
      1: beamL1('Gale Lance'),
      2: { name: 'Thousand Gale Squall', type: 'Projectile rain', note: 'Raises a storm: wind blades rain down around the foe.', S: { len: 44, startup: 8, air: true, inv: [1, 8], run(f, g, o, t) {
        f.cinePose = t < 8 ? 'charge' : 'blast'; f.vx *= 0.7; if (f.flying || f.airborne) f.vy *= 0.7;
        if (t === 8) { g.fx.ring(f.x, f.y - 80 * f.S, f.kiColor(), 60); KF.sfx('beamcharge'); g._v34.clouds.push({ x: o.x, y: Math.min(o.y, 0) - 215, t: 0, life: 40, color: f.kiColor() }); }
        if (t >= 12 && t <= 36 && t % 2 === 0) {
          const i = (t - 12) / 2, x = o.x + (hr(g, i * 13 + 3) - 0.5) * 130 + o.vx * 6, y = Math.min(o.y, 0) - 215;
          const tx = o.x + (hr(g, i * 5 + 9) - 0.5) * 50, a = Math.atan2((o.y - 30) - y, tx - x);
          shot(f, g, 'blade', x, y, a, 11, 9, { dmg: 30, kb: 1, hs: 20, str: i === 12 ? 'H' : 'L', stop: 4, super: true, lv: 2, dir: Math.sign(o.x - f.x) || f.facing }, { life: 40 });
          if (i % 2 === 0) KF.sfx('swing', 'L');
        }
      } } },
      3: { fx: 'wind', type: 'Ultimate', note: 'A spiralling gale tears the sky open.' },
    },
    brakk: {
      1: VOLLEY1('Magma Volley', 'boulder', 3, 10.5, 40, 'Three molten boulders hurled in a fan.'),
      2: { name: 'Titan Crusher', type: 'Grab super', note: 'A charging command grab (cannot be blocked) that leads into a full cinematic.', S: { len: 36, startup: 5, ground: true, inv: [1, 5], run(f, g, o, t, P) {
        if (!P.grab) {
          f.cinePose = t < 5 ? 'hammerW' : 'straight';
          if (t >= 4 && t <= 16) { f.vx = f.facing * 7.5 * f.speedMult; if (t % 2 === 0) ghost(f, 0.3); } else f.vx *= 0.7;
          if (t >= 4 && t <= 17 && Math.abs(o.x - f.x) < 36 * (f.S + o.S) / 2 + 14 && Math.abs(o.y - f.y) < 60 && (V.grabbable(o) || (o.inCombo() && o.state !== 'down' && o.hp > 0))) {
            P.grab = t; f.vx = 0; o.x = f.x + f.facing * 26 * f.S;
            g.applyHit(f, o, { dmg: 24, hs: 40, kb: 0.3, unblockable: true, super: true, lv: 2, type: 'melee', dir: f.facing, str: 'H', stop: 10, move: 'SP' });
            g.fx.tag(f, 'GOTCHA!'); g.shake = Math.max(g.shake, 8); KF.sfx('heavy'); P.hit = true;
          }
          return;
        }
        const k = t - P.grab; f.cinePose = 'upper';
        if (k === 6) { if (o.inCombo() && o.hp > 0) { f._cutName = 'TITAN CRUSHER'; g.startCinematic(f, o, false); } else P.end = true; }
        if (k > 10) P.end = true;
      } } },
      3: { fx: 'magma', type: 'Ultimate', note: 'The ground splits and molten rock rains down.' },
    },
    nyra: {
      1: beamL1('Verdant Ray'),
      2: { name: 'Sanctuary Bloom', type: 'Counter super', note: 'A guard stance. If a melee hit lands on it, Nyra blinks in and blooms three jade pillars.', S: { len: 44, startup: 2, counter: [2, 38], run(f, g, o, t, P) {
        f.vx *= 0.6;
        if (t === 1) P.auto = o.inCombo(); // cancelled from a hit: bloom straight away
        if (P.auto && t === 4 && !P.countered) P.countered = 'go';
        if (!P.countered) { f.cinePose = 'guard'; if (t % 5 === 1) g.fx.ring(f.x + f.facing * 8, f.y - 38 * f.S, f.kiColor(), 30 + (t % 10)); return; }
        if (P.countered === 'go') {
          P.countered = true; P.at = t; f.inv = 30; blinkTo(g, f, o, -(Math.sign(o.x - f.x) || 1));
          g.fx.tag(f, 'SANCTUARY!'); g.flashScreen = Math.max(g.flashScreen, 8); KF.sfx('goldburst'); P.hit = true;
        }
        const k = t - P.at; f.cinePose = k < 8 ? 'upper' : 'burst';
        if (k === 1 || k === 9 || k === 17) {
          const x = o.x; g.fx.ring(x, o.y - 30, '#9dffb0', 70 + k * 3); if (KF.polish && KF.polish.shock) KF.polish.shock(g.fx, x, -1, 8, 120, 18, '#7dff9a', 4, true);
          (g._v34.pillars).push({ x, t: 0, color: f.kiColor() });
          g.applyHit(f, o, { dmg: k === 17 ? 90 : 60, launch: k === 17 ? -13 : -7, hs: 36, unblockable: true, super: true, lv: 2, type: 'ki', dir: f.facing, str: 'H', stop: 8, move: 'SP', px: o.x, py: o.y - 40 * o.S });
          KF.sfx('boom');
        }
        if (k > 26) P.end = true;
      } } },
      3: { fx: 'jade', type: 'Ultimate', note: 'A constellation of jade stars locks around the foe.' },
    },
    kiro: {
      1: VOLLEY1('Spark Volley', 'double', 5, 14, 27, 'Five rapid lightning shots.'),
      2: { name: 'Storm Cage', type: 'Trap', note: 'Plants three lightning posts around the foe. The cage zaps, then all three posts detonate.', S: { len: 26, startup: 6, air: true, run(f, g, o, t) {
        f.cinePose = t < 6 ? 'charge' : 'blast'; f.vx *= 0.7; if (f.flying || f.airborne) f.vy *= 0.7;
        if (t === 7) {
          for (let i = g._v34.traps.length - 1; i >= 0; i--) if (g._v34.traps[i].owner === f) g._v34.traps.splice(i, 1);
          const base = clamp(o.x + o.vx * 8, -KF.ARENA + 80, KF.ARENA - 80);
          g._v34.traps.push({ owner: f, xs: [base - 80, base, base + 80], y: Math.min(0, o.y), t: 0, fuse: 46, color: f.kiColor(), hit: false });
          KF.sfx('zap'); g.fx.ring(base, Math.min(0, o.y) - 30, f.kiColor(), 90);
        }
      } } },
      3: { fx: 'volt', type: 'Ultimate', note: 'Lightning bolts hammer down from a black sky.' },
    },
    vela: {
      1: { name: 'Umbral Cut', type: 'Teleport rush', note: 'Three blinks: front, behind, above. Each one slashes.', S: { len: 34, startup: 4, inv: [1, 4], air: true, run(f, g, o, t, P) {
        const at = [4, 13, 22], k = at.indexOf(t);
        if (k >= 0) { if (k === 0 || P.hit) { blinkTo(g, f, o, k === 1 ? (Math.sign(o.x - f.x) || 1) : -(Math.sign(o.x - f.x) || 1)); if (k === 2) { f.y = Math.min(f.y, o.y - 50); f.flying = true; } P.hitDone = false; } else P.end = true; }
        f.cinePose = t < 4 ? 'charge' : t < 13 ? 'kickB' : t < 22 ? 'elbow' : 'smash'; f.vx *= 0.6; if (f.flying) f.vy *= 0.6;
        for (let i = 0; i < 3; i++) if (t >= at[i] + 1 && t <= at[i] + 4 && !P.hitDone) {
          const r = hitBox(f, g, o, box(f, -8, -76, 52, 70), i === 2 ? { dmg: 44, spike: 10, kd: true, str: 'H', stop: 9, lv: 1 } : { dmg: 32, hs: 26, kb: 0.6, stop: 6, lv: 1 });
          if (r) { P.hitDone = true; if (r === 'hit') P.hit = true; }
        }
      } } },
      2: { name: 'Eclipse Dive', type: 'Dive smash', note: 'Vanishes into the sky, then crashes down on the foe with a shockwave.', S: { len: 80, startup: 10, inv: [1, 30], run(f, g, o, t, P) {
        if (t === 1) { f.vy = -15; f.vx = 0; f.flying = false; KF.sfx('jump'); g.fx.ring(f.x, f.y - 30, f.kiColor(), 50); }
        if (t < 22) { f.cinePose = 'jump'; f.alpha = Math.max(0, 1 - t / 14); f.vx *= 0.8; return; }
        if (t === 22) { f.x = clamp(o.x + o.vx * 6, -KF.ARENA + 20, KF.ARENA - 20); f.y = Math.min(o.y, 0) - 300; f.alpha = 1; f.faceTo(o); f.vx = 0; f.vy = 24; f.flying = true; KF.sfx('dash'); }
        if (P.land) { f.cinePose = 'hammer'; f.vx = 0; f.vy = 0; if (t > P.land + 18) P.end = true; return; }
        f.cinePose = 'smash'; f.vx = clamp((o.x - f.x) * 0.15, -6, 6); f.vy = 24; if (t % 2 === 0) ghost(f, 0.5);
        if (!P.hitDone) { const r = hitBox(f, g, o, box(f, -24, -70, 48, 80), { dmg: 80, spike: 14, gb: true, super: true, lv: 2, str: 'H', stop: 12 }); if (r) { P.hitDone = true; if (r === 'hit') P.hit = true; } }
        if (f.y >= -2 || t > 70) {
          f.y = 0; f.flying = false; P.land = t; g.fx.crater(f.x); g.shake = Math.max(g.shake, 14); g.flashScreen = Math.max(g.flashScreen, 6); KF.sfx('boom'); KF.buzz(60);
          if (KF.polish && KF.polish.shock) KF.polish.shock(g.fx, f.x, -1, 10, 220, 24, f.kiColor(), 6, true);
          if (Math.abs(o.x - f.x) < 150 && o.y > -90 && alive(o)) { const r = g.applyHit(f, o, { dmg: 130, kd: true, lift: -6, kb: 6, super: true, lv: 2, type: 'ki', dir: Math.sign(o.x - f.x) || f.facing, px: o.x, py: o.y - 20, str: 'H', stop: 12, move: 'SP' }); if (r === 'hit') P.hit = true; }
        }
      } } },
      3: { fx: 'eclipse', type: 'Ultimate', note: 'A black sun rises behind the foe.' },
    },
    zerath: {
      1: VOLLEY1('Void Needles', 'void', 4, 9, 30, 'Four needles that curve toward the foe.', true),
      2: { name: 'Singularity Bomb', type: 'Giant ki bomb', note: 'Grows a huge void bomb overhead and throws it. It explodes in a wide blast.', S: { len: 46, startup: 12, run(f, g, o, t, P) {
        f.cinePose = t < 30 ? 'beamStart' : 'hammer'; f.vx *= 0.6; if (f.flying || f.airborne) f.vy *= 0.6;
        if (t === 2) { P.b = { owner: f, x: f.x, y: f.y - 110 * f.S, r: 6, t: 0, vx: 0, vy: 0, thrown: false, color: f.kiColor() }; g._v34.bombs.push(P.b); KF.sfx('beamcharge'); }
        if (P.b && !P.b.thrown) { P.b.x = f.x; P.b.y = f.y - 110 * f.S; P.b.r = Math.min(46, P.b.r + 1.6); g.shake = Math.max(g.shake, 1 + t / 20); }
        if (t === 30 && P.b) { const c = o.center(), d = Math.hypot(c.x - P.b.x, c.y - P.b.y) || 1; P.b.vx = (c.x - P.b.x) / d * 6.5; P.b.vy = (c.y - P.b.y) / d * 6.5; P.b.thrown = true; KF.sfx('beam'); }
      } } },
      3: { fx: 'void', type: 'Ultimate', note: 'A black hole swallows the light around the foe.' },
    },
    mira: {
      1: beamL1('Zenith Spear'),
      2: { name: 'Corona Nova', type: 'Area blast', note: 'Mira becomes a small sun: two expanding rings burn everything near her and erase ki blasts.', S: { len: 46, startup: 12, inv: [1, 28], air: true, run(f, g, o, t, P) {
        f.cinePose = t < 12 ? 'charge' : 'burst'; f.vx *= 0.5; if (f.flying || f.airborne) f.vy *= 0.5;
        if (t < 12 && t % 3 === 0) g.fx.ring(f.x, f.y - 38 * f.S, '#fff2b0', 70 - t * 4);
        if (t === 12 || t === 24) {
          const cy = f.y - 38 * f.S, R = t === 12 ? 175 : 235;
          g._v34.novas.push({ x: f.x, y: cy, t: 0, R, color: f.kiColor() });
          g.flashScreen = Math.max(g.flashScreen, 8); g.shake = Math.max(g.shake, 10); KF.sfx('boom');
          for (let i = g.projectiles.length - 1; i >= 0; i--) { const q = g.projectiles[i]; if (q.owner.side !== f.side && Math.hypot(q.x - f.x, q.y - cy) < R) { g.fx.spark(q.x, q.y, f.kiColor(), false); g.projectiles.splice(i, 1); } }
          if (Math.hypot(o.x - f.x, (o.y - 38 * o.S) - cy) < R * f.S && alive(o)) { const r = g.applyHit(f, o, t === 12 ? { dmg: 120, pop: -9, kb: 5, hs: 34, super: true, lv: 2, type: 'ki', dir: Math.sign(o.x - f.x) || f.facing, px: o.x, py: o.y - 38 * o.S, str: 'H', stop: 10, move: 'SP' } : { dmg: 80, launch: -12, kb: 8, super: true, lv: 2, type: 'ki', dir: Math.sign(o.x - f.x) || f.facing, px: o.x, py: o.y - 38 * o.S, str: 'H', stop: 10, move: 'SP' }); if (r === 'hit') P.hit = true; }
        }
      } } },
      3: { fx: 'sun', type: 'Ultimate', note: 'A rotating crown of sun rays burns behind the barrage.' },
    },
    juno: {
      1: beamL1('Furnace Cannon'),
      2: { name: 'Piston Storm', type: 'Armoured rush', note: 'Plows forward with super armour: five piston punches and a rocket uppercut.', S: { len: 52, startup: 6, armor: [1, 40], run(f, g, o, t, P) {
        const hits = [8, 14, 20, 26, 32, 40], k = hits.indexOf(t);
        if (k >= 0) { P.hitDone = false; KF.sfx('swing', k === 5 ? 'H' : 'M'); if (k < 5) f.vx = f.facing * 5 * f.speedMult; const h = f.handPos(); g.fx.ring(h.x + f.facing * 8, h.y, '#ffb070', 22); g.fx.add({ x: f.x - f.facing * 14, y: f.y - 50 * f.S, vx: -f.facing * 2, vy: -1.5, kind: 'glow', life: 16, max: 16, size: 22, color: '#d8d8e8' }); }
        if (t < 6) { f.cinePose = 'straightW'; f.vx *= 0.5; if (t % 2 === 0) g.fx.ring(f.x, f.y - 30 * f.S, '#ffb070', 26); return; }
        f.cinePose = t >= 40 ? 'upper' : (t / 3 | 0) % 2 ? 'straight' : 'jab'; f.vx *= 0.86; if (t % 3 === 0) ghost(f, 0.25);
        for (let i = 0; i < hits.length; i++) if (t >= hits[i] && t <= hits[i] + 3 && !P.hitDone) {
          const r = hitBox(f, g, o, box(f, 0, -64, 46, 34), i === 5 ? { dmg: 88, launch: -13, str: 'H', stop: 11, super: true, lv: 2 } : { dmg: 34, hs: 26, kb: 1, stop: 5, super: true, lv: 2 });
          if (r) { P.hitDone = true; if (r === 'hit') { P.hit = true; g.shake = Math.max(g.shake, 4); } }
        }
      } } },
      3: { fx: 'forge', type: 'Ultimate', note: 'Gears and forge sparks spin around the foe.' },
    },
  };
  M.colossus = {
    1: VOLLEY1('Colossal Shards', 'void', 3, 8, 36, 'Three heavy void shards.', true),
    2: { name: 'Colossus Quake', type: 'Area blast', note: 'Stomps the ground: a wide shockwave and falling debris.', S: M.mira[2].S },
    3: { fx: 'void', type: 'Ultimate', note: 'The raid boss version of the Hollow collapse.' },
  };
  X.MOVES = M;
  X.moves = (f) => M[f.def.id] || M.kaizen;
  X.name = (d, lv) => { const S = M[d.id] || M.kaizen; return lv === 3 ? (d.meteorName || 'ULTIMATE') : S[lv].name; };

  // ---------------- starting a level ----------------
  function startLevel(f, g, o, lv, fromAttack) {
    if (g.banner && g.banner.text === 'FIGHT!') g.banner = null; // also drop it at LV3 startup, not only when the cine connects
    const S = X.moves(f), mv = S[lv], hit = o.inCombo();
    f._lvSerial = (f._lvSerial || 0) + 1; f._lvHitFor = 0;
    f._lvKi = mv && (mv.S && /volley|rain/i.test(mv.type)) ? { lv, until: g.time + 160 } : null;
    g.emit('spLevel', { side: f.side, fighter: f.def.id, lv, name: X.name(f.def, lv) });
    if (lv === 3) {
      f._ult = true; f.startSuper(g, o, true); f.inv = 44;
      g.superFlash = 30; KF.sfx('ultimate', { lv: 3, id: f.def.id });
      g.fx.ring(f.x, f.y - 38 * f.S, '#ffffff', 120); g.fx.ring(f.x, f.y - 38 * f.S, f.kiColor(), 90);
      return true;
    }
    if (mv.beam) {
      const n = g.fx.texts.length;
      f.startBeam(g, o, lv === 1 ? true : fromAttack && hit); if (lv === 2) f.ki = Math.max(0, f.ki - 50);
      if (g.fx.texts.length > n) g.fx.texts.length = n; // replace the default beam name
      g.fx.announceSmall(f, mv.name.toUpperCase(), LVC[lv]);
      const B = f.beam; if (B) { B.bonus = mv.bonus; B.w = mv.w || 1; B.lv = lv; }
      if (lv === 2) { g.superFlash = 16; g.superBy = f; KF.sfx('ultimate', { lv: 2, id: f.def.id }); f.inv = Math.max(f.inv, 10); }
      return true;
    }
    if (mv.S.ground && (f.airborne || f.flying)) { // ground-only move used in the air: drop to the floor first
      f.flying = false; f.vy = Math.max(f.vy, 9);
    }
    f.ki = Math.max(0, f.ki - (lv === 1 ? 50 : 100));
    f._sp = { id: f.def.id + 'L' + lv, n: 9 + lv, S: mv.S, t: 0, startup: mv.S.startup, hitDone: false, hit: false, end: false, lv };
    f.setState('special'); f.faceTo(o); f.hitDone = false; f.cinePose = null; f.alpha = 1;
    g.fx.announceSmall(f, mv.name.toUpperCase(), LVC[lv]);
    if (lv === 2) { g.superFlash = 16; g.superBy = f; g.hitstop = Math.max(g.hitstop, 8); f.inv = Math.max(f.inv, 8); KF.sfx('ultimate', { lv: 2, id: f.def.id }); if (o.combo) o.combo.hold = true; }
    else KF.sfx('ultimate', { lv: 1, id: f.def.id });
    return true;
  }
  X.startLevel = startLevel;

  const oCan = F.cancels;
  F.cancels = function (g, o, I, fromAttack) {
    if (I.peek('S')) {
      const lv = level(this);
      if (lv) { I.consume('S'); return startLevel(this, g, o, lv, fromAttack); }
    }
    return oCan.call(this, g, o, I, fromAttack);
  };
  const oUpd = F.update;
  F.update = function (g) {
    const r = oUpd.apply(this, arguments);
    if (this._ult && this.state !== 'super' && !(g.cine && g.cine.att === this)) this._ult = false;
    if (this._cutName && !(g.cine && g.cine.att === this) && this.state !== 'special') this._cutName = null;
    // a small chime when a new level becomes ready (players only)
    const lv = level(this);
    if (this._lvSeen != null && lv > this._lvSeen && this.input && this.input.isHuman && g.phase === 'fight' && !g.cine) { KF.sfx('lvready', { lv }); this._lvFlash = 24; }
    this._lvSeen = lv; if (this._lvFlash > 0) this._lvFlash--;
    // failsafe: no move state should last forever (hung special scripts, leaked vanishHold, a beam with no object, etc.)
    const cap = { special: 140, beam: 180, super: 90, attack: 100, tech: 50, down: 90, blast: 40, grab: 90, grabbed: 90, reflect: 50, burst: 50, vanish: 60, dash: 50, sdash: 60 };
    const lim = cap[this.state];
    if (lim && this.t > lim && g.phase !== 'intro') {
      if (this.state === 'special') this._sp = null;
      if (this.state === 'beam') this.beam = null;
      this.alpha = 1; this.poseRate = 0; this.cinePose = null; this.spin = 0;
      this.setState(this.idleState()); this.inv = Math.max(this.inv, 6);
    }
    return r;
  };

  // ---------------- cut-in names, hit events, FIGHT! banner fix ----------------
  const oCine = GP.startCinematic;
  GP.startCinematic = function (att, def, meteor) {
    if (this.banner && this.banner.text === 'FIGHT!') this.banner = null; // leftover intro banner sat on top of LV3 cines
    X.wipe(this);
    const r = oCine.apply(this, arguments);
    if (this._cut) {
      if (meteor && att._ult) { this._cut.lv = 3; this._cut.fx = (X.moves(att)[3] || {}).fx; }
      if (!meteor && att._cutName) { this._cut.name = att._cutName; this._cut.lv = 2; if (this.cine) this.cine.name = att._cutName; }
      const fm = att.def.forms[att.form]; if (fm && fm.gold) this._cut.gold = true;
    }
    if (att._ult || att._cutName) this.emitLv(att, att._ult ? 3 : 2);
    return r;
  };
  GP.emitLv = function (att, lv) {
    if (!att._lvSerial || att._lvHitFor === att._lvSerial) return;
    att._lvHitFor = att._lvSerial; this.emit('spLevelHit', { side: att.side, fighter: att.def.id, lv });
  };
  const oAH = GP.applyHit;
  GP.applyHit = function (att, def, h) {
    if (this.banner && this.banner.text === 'FIGHT!' && !h.cine) this.banner = null; // the leftover banner used to sit under COUNTER!
    const r = oAH.apply(this, arguments);
    if (r === 'hit' && att && h && !h.cine) {
      const lv = h.lv || (h.type === 'beam' && att.beam && att.beam.lv) || (h.type === 'ki' && att._lvKi && this.time < att._lvKi.until ? att._lvKi.lv : 0);
      if (lv) this.emitLv(att, lv);
    }
    return r;
  };

  // ---------------- world entities: traps, bombs, pillars, novas, homing ----------------
  function E(g) { return g._v34 || (g._v34 = { traps: [], bombs: [], pillars: [], novas: [], clouds: [] }); }
  X.wipe = function (g) { if (g) g._v34 = { traps: [], bombs: [], pillars: [], novas: [], clouds: [] }; };
  const oNR = GP.newRound;
  GP.newRound = function () { const r = oNR.apply(this, arguments); X.wipe(this); return r; };
  const oER = GP.endRound;
  GP.endRound = function () { const r = oER.apply(this, arguments); X.wipe(this); return r; };
  // cap hitstop / leaked vanish holds / a cinematic that never ends (runs even during hitstop, since midStep does not)
  const oStep = GP.step;
  GP.step = function () {
    if (this.hitstop > 40) this.hitstop = 40;
    if (this.vanishHold) { this._vhT = (this._vhT || 0) + 1; if (this._vhT > 50) { this.vanishHold = null; this._vhT = 0; } }
    else this._vhT = 0;
    const Q = this.cine;
    if (Q && Q.t > (Q.meteor ? 280 : 160)) {
      const a = Q.att, d = Q.def;
      if (a) { a.beam = null; a.inv = 10; a.cinePose = null; a.setState(a.idleState()); }
      if (d) { d.flying = false; d.cinePose = null; if (d.hp <= 0) d.setState('ko'); else { d.setState('launch'); d.vy = -6; d.vx = (a && a.facing) || 1; } }
      this.cine = null; this.camSnap = 40;
      if (d && d.hp <= 0 && !this.training) this.endRound(d, false);
    }
    return oStep.apply(this, arguments);
  };
  const oMid = V.midStep;
  V.midStep = function (g) {
    const r = oMid.apply(this, arguments);
    const Z = E(g);
    for (const q of g.projectiles) if (q.sp && q.sp.home && q.t < 46) {
      const c = q.sp.home.center(), a = Math.atan2(c.y - q.y, c.x - q.x), sp = Math.hypot(q.vx, q.vy) || 1, cur = Math.atan2(q.vy, q.vx);
      const d = Math.atan2(Math.sin(a - cur), Math.cos(a - cur)), n = cur + clamp(d, -0.07, 0.07); q.vx = Math.cos(n) * sp; q.vy = Math.sin(n) * sp;
    }
    if (g.cine || g.wish || g.rush || g.drama || (g.phase !== 'fight' && g.phase !== 'ko')) { X.wipe(g); return r; }
    for (let i = Z.traps.length - 1; i >= 0; i--) {
      const T = Z.traps[i], f = T.owner, o = g.other(f); T.t++;
      if (!f || f.hp <= 0 || f.state === 'ko' || g.phase !== 'fight' && g.phase !== 'ko') { Z.traps.splice(i, 1); continue; }
      const lo = T.xs[0], hi = T.xs[2];
      if (!T.hit && T.t > 8 && T.t < T.fuse && o.x > lo - 6 && o.x < hi + 6 && o.y > T.y - 110 && alive(o) && T.t % 10 === 0) {
        const res = g.applyHit(f, o, { dmg: 22, hs: 26, kb: 0, float: -2, super: true, lv: 2, type: 'ki', dir: 0, px: o.x, py: o.y - 40 * o.S, str: 'L', stop: 3, move: 'SP' });
        if (res === 'hit') { o.vx *= 0.2; KF.sfx('zap'); }
      }
      if (T.t === T.fuse) {
        g.flashScreen = Math.max(g.flashScreen, 8); g.shake = Math.max(g.shake, 12); KF.sfx('boom'); KF.sfx('zap');
        for (const x of T.xs) { g.fx.ring(x, T.y - 30, '#ffffff', 80); g.fx.ring(x, T.y - 30, T.color, 60); g.fx.spark(x, T.y - 30, T.color, true); }
        if (alive(o) && T.xs.some((x) => Math.abs(o.x - x) < 70) && o.y > T.y - 140) g.applyHit(f, o, { dmg: 140, launch: -12, kb: 4, super: true, lv: 2, type: 'ki', dir: Math.sign(o.x - f.x) || f.facing, px: o.x, py: o.y - 40 * o.S, str: 'H', stop: 12, move: 'SP' });
      }
      if (T.t > T.fuse + 12) Z.traps.splice(i, 1);
    }
    for (let i = Z.bombs.length - 1; i >= 0; i--) {
      const B = Z.bombs[i], f = B.owner, o = g.other(f); B.t++;
      if (!f || f.hp <= 0 || f.state === 'ko') { Z.bombs.splice(i, 1); continue; }
      if (!B.thrown) { if (f.state !== 'special' || !f._sp || f._sp.lv !== 2) { g.fx.ring(B.x, B.y, B.color, B.r * 1.5); Z.bombs.splice(i, 1); } continue; }
      if (B.boom) { if (++B.boom > 16) Z.bombs.splice(i, 1); continue; }
      B.x += B.vx; B.y += B.vy;
      const c = o.center(), near = Math.hypot(c.x - B.x, c.y - B.y) < B.r + 18;
      if (near || B.y > -B.r * 0.5 || Math.abs(B.x) > KF.ARENA + 40 || B.t > 140) {
        B.boom = 1; g.flashScreen = Math.max(g.flashScreen, 14); g.shake = Math.max(g.shake, 18); KF.sfx('boom'); KF.sfx('stagebreak'); KF.buzz(120);
        g.fx.ring(B.x, B.y, '#ffffff', 170); g.fx.ring(B.x, B.y, B.color, 130);
        if (KF.polish && KF.polish.shock) KF.polish.shock(g.fx, B.x, Math.min(-1, B.y), 12, 260, 26, B.color, 7, B.y > -60);
        if (alive(o) && Math.hypot(c.x - B.x, c.y - B.y) < 150) g.applyHit(f, o, { dmg: 230, launch: -12, kb: 9, kd: true, super: true, lv: 2, type: 'ki', dir: Math.sign(o.x - B.x) || f.facing, px: c.x, py: c.y, str: 'X', stop: 14, move: 'SP' });
      }
    }
    for (let i = Z.pillars.length - 1; i >= 0; i--) if (++Z.pillars[i].t > 22) Z.pillars.splice(i, 1);
    for (let i = Z.novas.length - 1; i >= 0; i--) if (++Z.novas[i].t > 20) Z.novas.splice(i, 1);
    for (let i = Z.clouds.length - 1; i >= 0; i--) if (++Z.clouds[i].t > Z.clouds[i].life) Z.clouds.splice(i, 1);
    return r;
  };

  // ---------------- drawing ----------------
  const oDW = V.drawWorld;
  V.drawWorld = function (g, ctx) {
    const r = oDW.apply(this, arguments);
    const Z = g._v34; if (!Z) { ultFx(g, ctx); return r; }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const T of Z.traps) {
      const live = T.t < T.fuse, k = Math.min(1, T.t / 8);
      for (const x of T.xs) {
        const y = T.y; ctx.fillStyle = KF.rgba(T.color, 0.8 * k); ctx.fillRect(x - 2, y - 70, 4, 70);
        KF.drawGlow(ctx, T.color, x, y - 72, 18, live ? 0.6 + 0.3 * Math.sin(g.time * 0.8 + x) : 0.2);
        if (live && T.fuse - T.t < 14 && g.time % 4 < 2) KF.drawGlow(ctx, '#ffffff', x, y - 40, 40, 0.5);
      }
      if (live && k >= 1) { // zigzag cage lines
        ctx.strokeStyle = KF.rgba('#ffffff', 0.85); ctx.lineWidth = 1.6;
        for (let j = 0; j < 2; j++) for (const yy of [T.y - 66, T.y - 22]) {
          ctx.beginPath(); ctx.moveTo(T.xs[j], yy);
          for (let s = 1; s <= 6; s++) ctx.lineTo(T.xs[j] + (T.xs[j + 1] - T.xs[j]) * s / 6, yy + (s < 6 ? Math.sin(g.time * 1.7 + s * 2.3 + j) * 8 : 0));
          ctx.stroke();
        }
      }
    }
    for (const B of Z.bombs) {
      if (B.boom) { const rr = 40 + B.boom * 14; const gr = ctx.createRadialGradient(B.x, B.y, 0, B.x, B.y, rr); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, KF.rgba(B.color, 0.6 * (1 - B.boom / 17))); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(B.x, B.y, rr, 0, 6.3); ctx.fill(); continue; }
      KF.drawGlow(ctx, B.color, B.x, B.y, B.r * 2.2, 0.7);
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#07010e'; ctx.beginPath(); ctx.arc(B.x, B.y, B.r * 0.8, 0, 6.3); ctx.fill();
      ctx.strokeStyle = KF.rgba(B.color, 0.95); ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(B.x, B.y, B.r * (0.95 + 0.08 * Math.sin(g.time * 0.6)), g.time * 0.2, g.time * 0.2 + 4); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
    }
    for (const Pl of Z.pillars) {
      const k = 1 - Pl.t / 22, w = 26 + Pl.t * 1.4;
      const gr = ctx.createLinearGradient(Pl.x - w, 0, Pl.x + w, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, KF.rgba('#ffffff', 0.85 * k)); gr.addColorStop(0.7, KF.rgba(Pl.color, 0.6 * k)); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(Pl.x - w, -420, w * 2, 420);
    }
    for (const N of Z.novas) {
      const k = N.t / 20, rr = N.R * (0.3 + 0.7 * k);
      const gr = ctx.createRadialGradient(N.x, N.y, rr * 0.4, N.x, N.y, rr); gr.addColorStop(0, KF.rgba('#fff6c0', 0.5 * (1 - k))); gr.addColorStop(0.8, KF.rgba(N.color, 0.55 * (1 - k))); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(N.x, N.y, rr, 0, 6.3); ctx.fill();
      ctx.strokeStyle = KF.rgba('#ffffff', 0.8 * (1 - k)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(N.x, N.y, rr, 0, 6.3); ctx.stroke();
    }
    for (const C of Z.clouds) { // storm cloud over the foe (projectile rain)
      const k = Math.min(1, C.t / 6) * Math.min(1, (C.life - C.t) / 8);
      ctx.globalCompositeOperation = 'source-over';
      for (let j = 0; j < 7; j++) { const x = C.x + (j - 3) * 26 + Math.sin(g.time * 0.1 + j) * 6, y = C.y + Math.cos(j * 1.7) * 8; ctx.fillStyle = `rgba(30,36,60,${0.75 * k})`; ctx.beginPath(); ctx.arc(x, y, 26 + (j % 3) * 6, 0, 6.3); ctx.fill(); }
      ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, C.color, C.x, C.y + 10, 90, 0.35 * k);
      if (g.time % 6 < 2) { ctx.strokeStyle = KF.rgba('#ffffff', 0.8 * k); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(C.x - 40, C.y + 14); ctx.lineTo(C.x - 28, C.y + 30); ctx.lineTo(C.x - 34, C.y + 34); ctx.lineTo(C.x - 20, C.y + 52); ctx.stroke(); }
    }
    ctx.restore();
    // level glow on fighters holding LV2+
    if (!KF.fxLow) for (const f of g.f) {
      const lv = level(f); if (lv < 2 || f.hp <= 0 || f.alpha <= 0 || g.cine) continue;
      if ((g.time + f.side * 7) % 6 < 3) { const c = LVC[lv], a = (g.time * 0.21 + f.side) % 6.28, rr = 30 * f.S; ctx.save(); ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, c, f.x + Math.cos(a) * rr, f.y - 40 * f.S + Math.sin(a) * rr, 6, 0.8); ctx.restore(); }
    }
    ultFx(g, ctx);
    return r;
  };
  // a gold super aura behind any fighter doing a LV2 move
  const oDB = V.drawWorldBack;
  V.drawWorldBack = function (g, ctx) {
    const r = oDB.apply(this, arguments);
    if (!KF.fxLow) for (const f of g.f) if (f.state === 'special' && f._sp && f._sp.lv === 2 && f.alpha > 0.3) {
      const fm = f.def.forms[f.form]; f.anim = g.time; KF.drawAura(ctx, f, fm && fm.gold ? '#ffe066' : '#ffd23a', 0.85);
    }
    return r;
  };
  // the LV3 ultimate overlay: one style per fighter, tinted by the current form (gold forms add a gold shimmer)
  function ultFx(g, ctx) {
    const Q = g.cine; if (!Q || !Q.meteor || !Q.att._ult || KF.fxLow === 'off') return;
    const a = Q.att, d = Q.def, t = Q.t, c = a.kiColor(), fm = a.def.forms[a.form], gold = !!(fm && fm.gold);
    const type = (X.moves(a)[3] || {}).fx || 'flame', k = Math.min(1, t / 20) * Math.max(0, Math.min(1, (240 - t) / 30));
    if (k <= 0) return;
    const cx = d.x, cy = d.y - 38 * d.S, T = g.time;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (type === 'flame' || type === 'forge') {
      for (let i = 0; i < 7; i++) {
        const x = cx + (i - 3) * 46, h = (150 + 60 * Math.sin(T * 0.3 + i * 1.7)) * k;
        const gr = ctx.createLinearGradient(0, 0, 0, -h); gr.addColorStop(0, KF.rgba(type === 'forge' ? '#ff9a40' : '#ff4a2a', 0.55 * k)); gr.addColorStop(0.6, KF.rgba(c, 0.35 * k)); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x - 16, 0); ctx.quadraticCurveTo(x + 10 * Math.sin(T * 0.4 + i), -h * 0.6, x, -h); ctx.quadraticCurveTo(x - 6, -h * 0.5, x + 16, 0); ctx.fill();
      }
      if (type === 'forge') { ctx.strokeStyle = KF.rgba('#ffd080', 0.7 * k); ctx.lineWidth = 4; for (let j = 0; j < 12; j++) { const an = T * 0.08 + j * 0.5236; ctx.beginPath(); ctx.arc(cx, cy, 92, an, an + 0.3); ctx.stroke(); } }
    } else if (type === 'wind') {
      ctx.strokeStyle = KF.rgba(c, 0.7 * k); ctx.lineWidth = 2.5;
      for (let j = 0; j < 5; j++) { ctx.beginPath(); for (let s = 0; s < 40; s++) { const an = s * 0.35 + T * 0.25 + j * 1.26, rr = 20 + s * 3.4; const x = cx + Math.cos(an) * rr, y = cy + Math.sin(an) * rr * 0.55; s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    } else if (type === 'magma') {
      for (let i = 0; i < 9; i++) { const x = cx + ((i * 97 + T * 3) % 360) - 180, y = -380 + ((T * 9 + i * 71) % 400); KF.drawGlow(ctx, '#ff6a20', x, y, 14, 0.7 * k); }
      ctx.strokeStyle = KF.rgba('#ffb040', 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); for (let i = -4; i <= 4; i++) { ctx.moveTo(cx + i * 40, 0); ctx.lineTo(cx + i * 40 + 12, -6); ctx.lineTo(cx + i * 40 + 30, 2); } ctx.stroke();
    } else if (type === 'jade') {
      const pts = []; for (let i = 0; i < 7; i++) { const an = i * 0.8976 + T * 0.02; pts.push([cx + Math.cos(an) * 110, cy + Math.sin(an) * 70]); }
      ctx.strokeStyle = KF.rgba('#9dffb0', 0.55 * k); ctx.lineWidth = 1.5; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke();
      for (const p of pts) KF.drawGlow(ctx, '#d8ffe0', p[0], p[1], 12 + 4 * Math.sin(T * 0.5 + p[0]), 0.9 * k);
    } else if (type === 'volt') {
      ctx.strokeStyle = KF.rgba('#ffffff', 0.9 * k); ctx.lineWidth = 2.4;
      for (let j = 0; j < 3; j++) { if ((T + j * 3) % 8 > 3) continue; let x = cx + (j - 1) * 70 + ((T * 37 + j * 11) % 30) - 15, y = -420; ctx.beginPath(); ctx.moveTo(x, y); while (y < 0) { y += 40; x += ((T * 13 + y) % 36) - 18; ctx.lineTo(x, y); } ctx.stroke(); KF.drawGlow(ctx, c, x, 0, 40, 0.6 * k); }
    } else if (type === 'eclipse') {
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = KF.rgba('#05000c', 0.75 * k); ctx.beginPath(); ctx.arc(cx, cy - 20, 92, 0, 6.3); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = KF.rgba(c, 0.9 * k); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy - 20, 94, 0, 6.3); ctx.stroke();
      KF.drawGlow(ctx, c, cx + 60, cy - 70, 50, 0.4 * k);
    } else if (type === 'void') {
      for (let j = 0; j < 5; j++) { const rr = ((T * 3 + j * 40) % 200) ; ctx.strokeStyle = KF.rgba(c, 0.6 * k * (1 - rr / 200)); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, 200 - rr, (200 - rr) * 0.4, 0, 0, 6.3); ctx.stroke(); }
    } else if (type === 'sun') {
      for (let j = 0; j < 16; j++) { const an = j * 0.3927 + T * 0.03; ctx.fillStyle = KF.rgba(j % 2 ? '#fff2a0' : c, 0.35 * k); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(an - 0.06) * 260, cy + Math.sin(an - 0.06) * 260); ctx.lineTo(cx + Math.cos(an + 0.06) * 260, cy + Math.sin(an + 0.06) * 260); ctx.fill(); }
    }
    if (gold) for (let i = 0; i < 10; i++) { const an = i * 0.628 + T * 0.1; KF.drawGlow(ctx, '#ffe066', a.x + Math.cos(an) * 40, a.y - 40 + Math.sin(an) * 40, 7, 0.9 * k); }
    ctx.restore();
  }

  // cut-in: LV badge on the super cut-in (drawn after the v3.3 cut-in)
  const oDH = GP.drawHUD;
  GP.drawHUD = function (ctx, vw, vh) {
    const r = oDH.apply(this, arguments);
    const C = this._cut;
    if (C && C.lv && C.t != null && C.t < 70 && this.cine) {
      const k = Math.min(1, C.t / 6) * Math.min(1, (70 - C.t) / 10), right = C.f.side === 1;
      ctx.save(); ctx.globalAlpha = k; ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = right ? 'left' : 'right';
      const txt = 'LV' + C.lv + (C.gold ? ' ★ GOLD' : ''), x = right ? 18 : vw - 18, y = vh * 0.78;
      ctx.lineWidth = 4; ctx.strokeStyle = '#140c16'; ctx.strokeText(txt, x, y); ctx.fillStyle = C.gold ? '#ffe066' : LVC[C.lv]; ctx.fillText(txt, x, y); ctx.restore();
    }
    return r;
  };
  // the label next to the ki bar (called from game.js)
  X.drawKiLabel = function (ctx, f, right, kx, kw, ky, g) {
    const lv = level(f), x0 = right ? kx - 6 : kx + kw + 6, dir = right ? -1 : 1;
    for (let i = 1; i <= 3; i++) { // three level pips
      const px = x0 + dir * (i - 1) * 9 + dir * 3, on = lv >= i;
      ctx.beginPath(); ctx.arc(px, ky + 4, 3.2, 0, 6.3); ctx.fillStyle = on ? ((f._lvFlash > 0 && lv === i && g.time % 6 < 3) ? '#ffffff' : LVC[i]) : 'rgba(10,6,16,0.7)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (!lv) return;
    let txt = 'LV' + lv + ' ' + X.name(f.def, lv).toUpperCase();
    if (f.ki >= 100 && f.form < f.topForm()) txt += ' · PWR';
    ctx.font = '800 8px system-ui, sans-serif'; ctx.textAlign = right ? 'right' : 'left'; ctx.fillStyle = lv === 3 && g.time % 16 < 8 ? '#ffffff' : LVC[lv];
    ctx.fillText(txt, x0 + dir * 30, ky + 7.5);
  };

  // ---------------- touch SP button shows the level ----------------
  if (KF.TouchPad) {
    const oSync = KF.TouchPad.prototype.sync;
    KF.TouchPad.prototype.sync = function (g) {
      const r = oSync.apply(this, arguments);
      for (const pl of this.players) {
        const f = g.f[pl.i]; if (!f) continue;
        const lv = level(f);
        for (const b of pl.btns) if (b.id === 'S' && b._lv !== lv) {
          b._lv = lv; b.el.dataset.lv = lv; const cap = b.el.querySelector('i'); if (cap) cap.textContent = lv ? 'LV' + lv : 'SUPER';
        }
      }
      return r;
    };
  }

  // ---------------- extra synth sounds ----------------
  const A = KF.audio;
  if (A && A.SFX && A.osc && A.nz) {
    const TONE = { kaizen: 220, sora: 330, brakk: 110, nyra: 294, kiro: 392, vela: 247, zerath: 98, mira: 349, juno: 165, colossus: 82 };
    A.SFX.ultimate = (o) => {
      const lv = o.lv || 1, b = TONE[o.id] || 220;
      if (lv === 1) { A.osc('triangle', b * 2, b * 4, 0.18, 0.08); return; }
      if (lv === 2) { A.osc('sawtooth', b * 0.5, b * 2, 0.45, 0.14, { lp: 900, lp1: 5000 }); A.nz(0.4, 0.16, 2000, { f1: 300, q: 0.8 }); [1, 1.25, 1.5].forEach((m, i) => A.osc('triangle', b * 2 * m, b * 2 * m, 0.35, 0.05, { when: 0.05 + i * 0.06 })); return; }
      A.SFX.goldburst(); A.osc('sawtooth', b * 0.25, b * 3, 1.2, 0.16, { lp: 500, lp1: 8000, vib: 5 });
      [1, 1.26, 1.5, 2, 2.52].forEach((m, i) => A.osc('triangle', b * 2 * m, b * 2 * m, 1.0, 0.05, { when: 0.15 + i * 0.08, vib: 6, vibAmt: 4 }));
    };
    A.SFX.lvready = (o) => { const f = [0, 660, 880, 1175][o.lv || 1]; A.osc('triangle', f, f, 0.14, 0.07); A.osc('triangle', f * 1.5, f * 1.5, 0.16, 0.05, { when: 0.07 }); };
  }

  // ---------------- CPU uses the levels ----------------
  const AP = KF.AI.prototype;
  const RANGE = { 'Fast beam': 'far', 'Giant beam': 'far', 'Projectile rain': 'far', 'Ki volley': 'far', 'Homing volley': 'far', Trap: 'mid', 'Giant ki bomb': 'far', 'Rush combo': 'near', 'Teleport rush': 'any', 'Grab super': 'near', 'Counter super': 'counter', 'Dive smash': 'any', 'Area blast': 'near', 'Armoured rush': 'near' };
  const oAI = AP.update;
  AP.update = function (g) {
    const r = oAI.apply(this, arguments);
    const me = this.meOverride || g.f.find((f) => f.input === this); if (!me || g.phase !== 'fight' || g.clash || g.cine) return r;
    if (g.training && g.dummyMode !== 'cpu') return r;
    const o = g.other(me), adx = Math.abs(o.x - me.x), ag = (this.L && this.L.aggr) || 0.5, roll = Math.random();
    const lv = level(me);
    if (this._v34chg > 0) { this._v34chg--; if (lv >= 3 || adx < 170 || me.inCombo()) this._v34chg = 0; else { this.held.charge = true; this.held.block = false; this.x = 0; return r; } }
    if (!lv || this.route.length || !me.canAct() || me.inCombo()) return r;
    if (lv === 2 && (adx > 200 || o.state === 'down') && !o.beam && roll < 0.04 * ag) { this._v34chg = 70; return r; }
    if (lv === 3) { if (adx < 300 && roll < 0.03 * ag) this.press('S'); return r; }
    const rg = RANGE[X.moves(me)[lv].type] || 'any';
    if (lv === 2 && me.ki2 > 55 && roll > 0.2) return r; // save up for the ultimate
    if (lv === 1 && me.ki > 75 && roll > 0.3) return r; // nearly two bars: hold on
    let p = 0;
    if (rg === 'far') p = adx > 180 ? 0.014 : 0.003;
    else if (rg === 'near') p = adx < 130 ? 0.02 : 0;
    else if (rg === 'mid') p = adx > 90 && adx < 320 ? 0.012 : 0;
    else if (rg === 'counter') p = (o.state === 'attack' || o.state === 'special' || o.state === 'sdash') && adx < 140 ? 0.3 : 0;
    else p = 0.008;
    if (roll < p * ag * 1.6) this.press('S');
    return r;
  };

  // ---------------- training: pick the SP level ----------------
  X.trLv = 0;
  function holdLevel(f, lv) {
    if (['special', 'super', 'beam', 'cine'].indexOf(f.state) >= 0) return;
    f.ki = lv >= 2 ? 100 : 50; f.ki2 = lv === 3 ? 100 : 0;
  }
  const oTS = GP.trainingStep;
  GP.trainingStep = function () {
    const r = oTS.apply(this, arguments);
    const T = this._tut, L = T && KF.LESSONS[T.i];
    if (L && L.lv) holdLevel(this.f[0], L.lv);
    else if (!T && X.trLv) holdLevel(this.f[0], X.trLv);
    return r;
  };
  function addTrainBtn() {
    const tb = document.getElementById('trainBar'); if (!tb || tb.querySelector('[data-v34=lv]')) return;
    const b = document.createElement('button'); b.dataset.v34 = 'lv'; b.innerHTML = 'SP LV: <b id="trLv">AUTO</b>';
    const ki = tb.querySelector('[data-tr=ki]'); if (ki && ki.nextSibling) tb.insertBefore(b, ki.nextSibling); else tb.appendChild(b);
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('select'); X.trLv = (X.trLv + 1) % 4; document.getElementById('trLv').textContent = X.trLv ? String(X.trLv) : 'AUTO'; });
  }
  addTrainBtn();

  // ---------------- tutorial lessons and missions ----------------
  if (KF.LESSONS) {
    const L = KF.LESSONS;
    const evd = (T, type, f) => T && T.ev && T.ev.some(([t, d]) => t === type && d && d.side === 0 && (!f || f(d)));
    const mk = (lv) => ({ t: 'SP level ' + lv, lv, d: [null,
      'You have 1 ki bar (50). Tap SP (I key) for your quick LEVEL 1 move.',
      'Now 2 bars (100). Tap SP for your big LEVEL 2 super. Each fighter has a different kind!',
      'Both ki bars plus the gold bar: tap SP near the foe for your LEVEL 3 ultimate cinematic.'][lv],
      ok: (g, T) => evd(T, 'spLevel', (d) => d.lv === lv) });
    const iBeam = L.findIndex((x) => x.t === 'Ki beam'); if (iBeam >= 0) L.splice(iBeam, 1, mk(1));
    const iSup = L.findIndex((x) => x.t === 'Super move'); if (iSup >= 0) L.splice(iSup, 1, mk(2), mk(3)); else L.push(mk(2), mk(3));
  }
  if (KF.MISSIONS) {
    const seen = {};
    const ids = (KF.ROSTER || []).map((d) => d.id);
    for (const id of ids) {
      if (KF.MISSIONS.some((m) => m.id === id + ':lv')) continue;
      const m2 = KF.MISSIONS.find((m) => m.id === id + ':2'); if (m2) m2.desc = 'End a 6+ hit combo with a Level 2 or 3 SP.';
      KF.MISSIONS.push({ id: id + ':lv', fighter: id, name: 'Level Up', desc: 'Land all three SP levels (LV1, LV2, LV3) in one session. Charge with CHG between them.', dummy: 'stand', count: 3,
        test: (t, d) => { if (t !== 'spLevelHit' || d.side !== 0) return false; const k = id + d.lv; if (seen[k]) return false; seen[k] = 1; return true; } });
    }
    X.resetMissionSeen = () => { for (const k in seen) delete seen[k]; };
  }

  // ---------------- move list / how to play ----------------
  X.levelListHTML = function (def) {
    const list = def ? [def] : (KF.ROSTER || []);
    let h = '';
    for (const d of list) {
      const S = M[d.id] || M.kaizen;
      h += `<div class="route sig lvl"><b>${d.name}: SP levels</b>` + [1, 2, 3].map((lv) => `<div class="lvrow"><i class="lv lv${lv}">LV${lv}</i> <b>${X.name(d, lv)}</b> <em>${S[lv].type}</em><span>${S[lv].note || ''}</span></div>`).join('') + '</div>';
    }
    return h;
  };
  function patchHowto() {
    const li = Array.from(document.querySelectorAll('#howto li')).find((x) => /^SP:/.test(x.textContent.trim()));
    if (li) li.innerHTML = '<b>SP:</b> your super. The move depends on how many bars are full: <b>LV1</b> (1 ki bar, 50) a quick special, <b>LV2</b> (2 bars, 100) a big super, <b>LV3</b> (2 bars + the gold bar) a cinematic ultimate. Fast beams can still <b>clash</b>: mash to win.';
  }
  patchHowto();
})();
