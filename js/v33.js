// v3.3 battle systems (FighterZ-style gaps, all original): command specials (↓+KI / BLK+KI), per-fighter traits,
// counter hits, throw tech, guard cancel, Limit Break, super chains, assist A/B/C, 8-way air dash, timed forms,
// a raid-boss ruleset, per-fighter super cut-ins, rival intros and battle damage. Everything here is deterministic
// (no Math.random in the simulation) so local replays stay in sync.
'use strict';
(function () {
  const { clamp } = KF;
  const F = KF.Fighter.prototype, GP = KF.Game.prototype, V = KF.v3, MOVES = KF.MOVES;
  const X = (KF.v33 = {});
  const hr = (g, k) => ((((g.time + 1) * 2654435761 + (k | 0) * 40503) >>> 0) % 1000) / 1000; // deterministic 0..1
  X.hr = hr;
  const AI_SKILL = { easy: 0.15, normal: 0.4, hard: 0.65, legend: 0.85 };
  const skill = (g, f) => (f.input && f.input.isHuman ? 1 : AI_SKILL[(f.input && f.input.L && f.input.L.name) || g.opts.difficulty] || 0.4);

  // ---------------- helpers ----------------
  function box(f, fwd, top, w, h) { const S = f.S; return { x: f.facing > 0 ? f.x + fwd * S : f.x - (fwd + w) * S, y: f.y + top * S, w: w * S, h: h * S }; }
  function hitBox(f, g, o, bx, h) {
    if (!KF.overlap(bx, o.hurtbox())) return null;
    return g.applyHit(f, o, Object.assign({ type: 'melee', dir: f.facing, px: o.x - f.facing * 8 * o.S, py: o.y - 40 * o.S, move: 'SPECIAL', str: 'M', stop: 7, jug: 2, hs: 24, kb: 2 }, h));
  }
  function spShot(f, g, o, kind, ang, spd, dmg, r, hit, extra) {
    const h = f.handPos();
    const q = Object.assign({ owner: f, x: h.x, y: h.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r, dmg: dmg * f.def.power * f.formMult, life: 120, color: f.kiColor(), core: f.def.ki.core, kind, t: 0, sp: { h: hit } }, extra || {});
    g.projectiles.push(q); g.fx.muzzle(h.x, h.y, f.kiColor()); KF.sfx('blast');
    return q;
  }
  function aimAt(f, o, lim) { const h = f.handPos(), c = o.center(); const base = f.facing > 0 ? 0 : Math.PI; let d = Math.atan2(c.y - h.y, c.x - h.x) - base; d = Math.atan2(Math.sin(d), Math.cos(d)); return base + clamp(d, -lim, lim); }
  X.box = box;

  // ---------------- command specials ----------------
  // each: { len, startup, inv: [from,to], air: bool, run(f,g,o,t,P) }
  const SPEC = {
    kaizen: [
      { len: 34, startup: 5, inv: [1, 9], run(f, g, o, t, P) {
        if (t <= 5) { f.cinePose = 'upperW'; f.vx *= 0.5; return; }
        if (t === 6) { f.vy = -10; f.vx = f.facing * 2.5; f.flying = false; KF.sfx('swing', 'H'); g.fx.ring(f.x, f.y - 30 * f.S, f.kiColor(), 30); }
        f.cinePose = t < 20 ? 'upper' : 'jump';
        if (t === 7 || t === 13) { P.hitDone = false; }
        if ((t >= 7 && t <= 10) || (t >= 13 && t <= 16)) if (!P.hitDone) { const r = hitBox(f, g, o, box(f, -4, -86, 40, 80), t < 13 ? { dmg: 38, float: -6, hs: 26 } : { dmg: 46, launch: -12, str: 'H', stop: 9 }); if (r) { P.hitDone = true; if (r === 'hit') P.hit = true; } }
        if (t > 20 && !f.airborne) P.end = true;
      } },
      { len: 26, startup: 6, inv: [1, 9], run(f, g, o, t, P) {
        if (t < 6) { f.cinePose = 'charge'; f.alpha = 1 - t / 7; f.vx *= 0.6; return; }
        if (t === 6) { g.fx.vanishPuff(f); const s = Math.sign(o.x - f.x) || 1; let nx = o.x + s * 34 * o.S; if (Math.abs(nx) > KF.ARENA - 10) nx = o.x - s * 34 * o.S; f.x = nx; f.y = o.y; if (f.y < -1) f.flying = true; f.faceTo(o); g.fx.vanishPuff(f); KF.sfx('vanish'); f.alpha = 1; }
        f.cinePose = t < 10 ? 'kickBW' : 'kickB';
        if (t >= 10 && t <= 13 && !P.hitDone) { const r = hitBox(f, g, o, box(f, 0, -70, 44, 54), { dmg: 52, hs: 30, kb: 12, wb: true, str: 'H', stop: 10 }); if (r) { P.hitDone = true; if (r === 'hit') P.hit = true; } }
      } },
    ],
    sora: [
      { len: 28, startup: 4, run(f, g, o, t, P) {
        if (t < 4) { f.cinePose = 'kickAW'; return; }
        if (t <= 20) { f.vx = f.facing * 5 * f.speedMult; if (f.flying) f.vy *= 0.8; }
        f.cinePose = ((t / 4) | 0) % 2 ? 'kickB' : 'kickA'; f.poseRate = 0.8;
        if (t === 6 || t === 11 || t === 16) P.hitDone = false;
        if (t >= 6 && t <= 18 && !P.hitDone) { const last = t >= 16; const r = hitBox(f, g, o, box(f, -10, -64, 52, 50), last ? { dmg: 30, pop: -8, str: 'H' } : { dmg: 22, hs: 22, kb: 1 }); if (r) { P.hitDone = true; if (r === 'hit') P.hit = true; } }
        if (t > 20) f.vx *= 0.7;
      } },
      { len: 22, startup: 6, air: true, run(f, g, o, t) {
        f.cinePose = 'blast'; f.vx *= 0.8; if (f.flying || f.airborne) f.vy *= 0.8;
        if (t === 7 || t === 12) spShot(f, g, o, 'blade', aimAt(f, o, 0.4), 12.5, 26, 6, { dmg: 26, kb: 3, float: -3, str: 'L' });
      } },
    ],
    brakk: [
      { len: 32, startup: 12, ground: true, run(f, g, o, t, P) {
        f.vx *= 0.7;
        if (t < 12) { f.cinePose = 'hammerW'; return; }
        f.cinePose = 'hammer';
        if (t === 12) {
          g.fx.crater(f.x + f.facing * 24 * f.S); g.shake = Math.max(g.shake, 10); KF.sfx('heavy'); KF.buzz(40);
          if (KF.polish && KF.polish.shock) KF.polish.shock(g.fx, f.x, -1, 10, 200, 22, '#ffd9a0', 5, true);
          if (o.y > -34 && Math.abs(o.x - f.x) < 170 * f.S) { const r = g.applyHit(f, o, { dmg: 58, hs: 30, kb: 4, kd: true, lift: -5, type: 'melee', dir: Math.sign(o.x - f.x) || f.facing, px: o.x, py: o.y - 10, str: 'H', stop: 10, move: 'SPECIAL' }); if (r === 'hit') P.hit = true; }
        }
      } },
      { len: 36, startup: 6, ground: true, grab: true, run(f, g, o, t, P) {
        if (!P.grab) {
          f.cinePose = 'straight';
          if (t <= 10) f.vx = f.facing * 6 * f.speedMult; else f.vx *= 0.7;
          if (t >= 3 && t <= 12 && Math.abs(o.x - f.x) < 34 * (f.S + o.S) / 2 + 12 && Math.abs(o.y - f.y) < 50 && V.grabbable(o)) {
            P.grab = t; f.vx = 0; o.x = f.x + f.facing * 26 * f.S;
            g.applyHit(f, o, { dmg: 30, hs: 40, kb: 0.4, unblockable: true, type: 'melee', dir: f.facing, str: 'M', stop: 8, move: 'SPECIAL' });
            g.fx.tag(f, 'METEOR GRIP!'); P.hit = true;
          }
          return;
        }
        const k = t - P.grab;
        f.cinePose = k < 8 ? 'upper' : 'hammer';
        if (k < 8 && o.inCombo()) { o.x = f.x + f.facing * 22 * f.S; o.y = Math.min(o.y, -10 - k * 6); o.vy = 0; }
        if (k === 8 && o.inCombo()) { g.applyHit(f, o, { dmg: 70, hs: 30, kb: 2, slam: true, unblockable: true, type: 'melee', dir: f.facing, str: 'H', stop: 12, move: 'SPECIAL' }); g.fx.crater(o.x); g.shake = Math.max(g.shake, 12); }
        if (k > 22) P.end = true;
      } },
    ],
    nyra: [
      { len: 22, startup: 7, run(f, g, o, t) {
        f.cinePose = 'blast'; f.vx *= 0.8;
        if (t === 8) { const q = spShot(f, g, o, 'crescent', f.facing > 0 ? 0 : Math.PI, 7.5, 34, 7, { dmg: 34, pop: -7, kb: 2, str: 'M' }); q.y = Math.min(f.y - 12, -12); q.life = 90; }
      } },
      { len: 30, startup: 3, counter: [3, 24], run(f, g, o, t, P) {
        f.vx *= 0.6; f.cinePose = P.countered ? 'upper' : 'guard';
        if (!P.countered && t % 6 === 3) g.fx.ring(f.x + f.facing * 10, f.y - 38 * f.S, '#7dff9a', 26);
        if (P.countered === 'go') {
          P.countered = true; f.inv = 16; g.fx.vanishPuff(f);
          const s = Math.sign(o.x - f.x) || 1; f.x = clamp(o.x - s * 26 * o.S, -KF.ARENA + 10, KF.ARENA - 10); f.faceTo(o);
          g.applyHit(f, o, { dmg: 60, launch: -12, hs: 40, unblockable: true, type: 'melee', dir: f.facing, str: 'H', stop: 12, move: 'SPECIAL', px: o.x, py: o.y - 40 * o.S });
          g.fx.tag(f, 'JADE COUNTER!'); KF.sfx('heavy'); P.hit = true; P.endAt = t + 14;
        }
        if (P.endAt && t >= P.endAt) P.end = true;
      } },
    ],
    kiro: [
      { len: 26, startup: 5, run(f, g, o, t, P) {
        if (t < 5) { f.cinePose = 'dash'; return; }
        f.cinePose = 'sdash';
        if (t <= 19) { f.vx = f.facing * 8 * f.speedMult; if (f.flying) f.vy *= 0.6; if (t % 2 === 0) f.ghosts.push({ x: f.x, y: f.y, a: 0.4, cur: Object.assign({}, f.cur), facing: f.facing }); } else f.vx *= 0.6;
        if (t % 4 === 2 && t <= 18) P.hitDone = false;
        if (t >= 6 && t <= 19 && !P.hitDone) { const last = t >= 18; const r = hitBox(f, g, o, box(f, 0, -62, 40, 44), last ? { dmg: 30, kd: true, kb: 6, str: 'H' } : { dmg: 15, hs: 18, kb: 0.5, str: 'L', stop: 4 }); if (r) { P.hitDone = true; if (r === 'hit') { P.hit = true; f.x = o.x - f.facing * 26 * f.S; } } }
      } },
      { len: 16, startup: 5, run(f, g, o, t) {
        f.cinePose = 'blast'; f.vx *= 0.7;
        if (t === 6) {
          for (let i = g.projectiles.length - 1; i >= 0; i--) if (g.projectiles[i].owner === f && g.projectiles[i].sp && g.projectiles[i].sp.mine) g.projectiles.splice(i, 1);
          const q = spShot(f, g, o, 'spread', 0, 0, 60, 9, { dmg: 60, pop: -9, kb: 3, str: 'H' }, { life: 360 });
          q.x = clamp(f.x + f.facing * 46 * f.S, -KF.ARENA, KF.ARENA); q.y = Math.min(-12, f.y - 12); q.vx = 0; q.vy = 0; q.sp.mine = true; q.color = '#7fe6ff';
        }
      } },
    ],
    vela: [
      { len: 22, startup: 5, air: true, run(f, g, o, t) {
        f.cinePose = 'blast'; f.vx *= 0.8;
        if (t === 6) spShot(f, g, o, 'shade', f.facing > 0 ? -0.62 : Math.PI + 0.62, 9.5, 40, 8, { dmg: 40, kb: 4, float: -6, pop: -6, str: 'M' });
      } },
      { len: 40, startup: 8, run(f, g, o, t, P) {
        if (t === 1) { if (!f.airborne && !f.flying) { f.vy = -9.5; f.vx = f.facing * 1.5; } P.dive = 0; KF.sfx('jump'); }
        if (!P.dive) { f.cinePose = 'jump'; if (t >= 9) { P.dive = t; f.faceTo(o); const c = o.center(), me = f.center(); const dx = c.x - me.x, dy = Math.max(30, c.y - me.y), d = Math.hypot(dx, dy) || 1; P.dvx = dx / d * 9; P.dvy = dy / d * 9; f.flying = false; KF.sfx('dash'); } return; }
        f.cinePose = 'smash'; f.vx = P.dvx; f.vy = P.dvy;
        if (t % 2 === 0) f.ghosts.push({ x: f.x, y: f.y, a: 0.45, cur: Object.assign({}, f.cur), facing: f.facing });
        if (!P.hitDone) { const r = hitBox(f, g, o, box(f, -6, -60, 44, 56), o.airborne ? { dmg: 48, spike: 14, gb: true, str: 'H', stop: 10 } : { dmg: 46, kd: true, lift: -4, kb: 5, str: 'H', stop: 10 }); if (r) { P.hitDone = true; if (r === 'hit') P.hit = true; f.vy = -5; f.vx = -f.facing * 2; P.endAt = t + 10; } }
        if (!f.airborne && t > P.dive + 1) { g.fx.dust(f.x, 0, 6); P.end = true; }
        if (P.endAt && t >= P.endAt) P.end = true;
      } },
    ],
    zerath: [
      { len: 34, startup: 6, run(f, g, o, t, P) {
        f.cinePose = 'blast'; f.vx *= 0.6;
        if (t >= 6 && t < 28 && o.inv <= 0 && o.state !== 'cine' && o.state !== 'ko' && Math.abs(o.x - f.x) < 330) {
          o.x += Math.sign(f.x - o.x) * 2.6;
          if (t % 3 === 0) g.fx.add({ x: o.x + (t % 7 - 3) * 6, y: o.y - 38 * o.S + (t % 5 - 2) * 8, vx: Math.sign(f.x - o.x) * 3, vy: 0, kind: 'line', life: 10, max: 10, size: 10, color: f.kiColor() });
        }
        if (t === 28 && Math.abs(o.x - f.x) < 110 && Math.abs(o.y - f.y) < 90) { const r = g.applyHit(f, o, { dmg: 46, hs: 30, kb: 1, launch: -10, type: 'ki', dir: Math.sign(o.x - f.x) || f.facing, px: o.x, py: o.y - 38 * o.S, str: 'H', move: 'SPECIAL' }); if (r === 'hit') P.hit = true; }
      } },
      { len: 18, startup: 6, run(f, g, o, t) {
        f.cinePose = 'blast'; f.vx *= 0.7;
        if (t === 7) { (g._orbs = g._orbs || []).push({ owner: f, x: o.x, y: o.y - 38 * o.S, t: 0, color: f.kiColor() }); KF.sfx('beamcharge'); }
      } },
    ],
    mira: [
      { len: 24, startup: 4, run(f, g, o, t, P) {
        if (t < 4) { f.cinePose = 'straightW'; return; }
        f.cinePose = 'straight';
        if (t <= 11 && !P.hitDone) { f.vx = f.facing * 11 * f.speedMult; if (f.flying) f.vy *= 0.5; if (t % 2 === 0) f.ghosts.push({ x: f.x, y: f.y, a: 0.45, cur: Object.assign({}, f.cur), facing: f.facing }); } else f.vx *= 0.6;
        if (t >= 5 && t <= 12 && !P.hitDone) { const r = hitBox(f, g, o, box(f, 4, -60, 56, 26), { dmg: 50, kb: 12, wb: true, str: 'H', stop: 10, hs: 30 }); if (r) { P.hitDone = true; if (r === 'hit') P.hit = true; f.vx *= 0.2; } }
      } },
      { len: 30, startup: 8, inv: [1, 12], air: true, run(f, g, o, t, P) {
        f.cinePose = t < 9 ? 'charge' : 'burst'; f.vx *= 0.6; if (f.flying || f.airborne) f.vy *= 0.6;
        if (t === 9) {
          const cy = f.y - 38 * f.S;
          g.fx.ring(f.x, cy, '#ffffff', 120); g.fx.ring(f.x, cy, f.kiColor(), 90); g.flashScreen = Math.max(g.flashScreen, 6); KF.sfx('boom');
          for (let i = g.projectiles.length - 1; i >= 0; i--) { const q = g.projectiles[i]; if (q.owner.side !== f.side && Math.hypot(q.x - f.x, q.y - cy) < 120) { g.fx.spark(q.x, q.y, f.kiColor(), false); g.projectiles.splice(i, 1); } }
          if (Math.hypot(o.x - f.x, (o.y - 38 * o.S) - cy) < 84 * f.S) { const r = g.applyHit(f, o, { dmg: 52, pop: -9, kb: 5, hs: 30, type: 'ki', dir: Math.sign(o.x - f.x) || f.facing, px: o.x, py: o.y - 38 * o.S, str: 'H', stop: 9, move: 'SPECIAL' }); if (r === 'hit') P.hit = true; }
        }
      } },
    ],
    juno: [
      { len: 30, startup: 4, armor: [1, 20], run(f, g, o, t, P) {
        const hits = [5, 12, 19];
        const k = hits.indexOf(t); if (k >= 0) { P.hitDone = false; f.vx = f.facing * 4 * f.speedMult; KF.sfx('swing', k === 2 ? 'H' : 'M'); }
        f.cinePose = t < 5 ? 'jabW' : t < 12 ? 'jab' : 'straight'; f.vx *= 0.85;
        for (let i = 0; i < 3; i++) if (t >= hits[i] && t <= hits[i] + 3 && !P.hitDone) { const r = hitBox(f, g, o, box(f, 2, -62, 40, 26), i === 2 ? { dmg: 40, kd: true, kb: 7, str: 'H', stop: 9 } : { dmg: 24, hs: 22, kb: 1.2 }); if (r) { P.hitDone = true; if (r === 'hit') P.hit = true; } }
      } },
      { len: 26, startup: 8, air: true, run(f, g, o, t) {
        f.cinePose = t < 8 ? 'straightW' : 'straight'; f.vx *= 0.7;
        if (t === 9) { spShot(f, g, o, 'boulder', aimAt(f, o, 0.3), 12, 60, 10, { dmg: 60, kb: 9, wb: true, str: 'H' }); KF.sfx('heavy'); g.shake = Math.max(g.shake, 4); }
      } },
    ],
  };
  SPEC.colossus = SPEC.zerath;
  X.SPEC = SPEC;
  function startSpecial(f, g, o, n) {
    const S = SPEC[f.def.id] && SPEC[f.def.id][n]; if (!S) return false;
    f._sp = { id: f.def.id + (n + 1), n, S, t: 0, startup: S.startup, hitDone: false, hit: false, end: false };
    f.setState('special'); f.faceTo(o); f.hitDone = false; f.cinePose = null;
    const sp = f.def.specials[n]; g.fx.announceSmall(f, sp.name.toUpperCase(), f.kiColor());
    KF.sfx('swing', 'M');
    g.emit('special', { side: f.side, fighter: f.def.id, n });
    return true;
  }
  X.startSpecial = startSpecial;
  function specialUpdate(f, g, o) {
    const P = f._sp; if (!P) { f.setState(f.idleState()); return; }
    P.t = f.t; const t = f.t, S = P.S;
    if (S.inv && t >= S.inv[0] && t <= S.inv[1]) f.inv = Math.max(f.inv, 2);
    S.run(f, g, o, t, P);
    if (t > 1 && f.state !== 'special') return; // got hit / cinematic took over
    // cancels after a hit (late in the move): super, beam, vanish, other special
    if (P.hit && t > Math.min(S.len - 6, S.startup + 8) && f.cancels(g, o, f.input, true)) { f._sp = null; return; }
    if (P.end || t >= S.len) { f._sp = null; f.alpha = 1; f.poseRate = 0; f.cinePose = null; f.setState(f.idleState()); }
  }

  // ---------------- fighter wrappers ----------------
  const oUpd = F.update;
  F.update = function (g) {
    const o = g.other(this);
    if (this._airDash > 0) { this._airDash--; if (this.state === 'dash') this.vy = (this.dashDy || 0) * 7; }
    const r = oUpd.apply(this, arguments);
    if (g.vanishHold === this) return r;
    if (this.state === 'special') specialUpdate(this, g, o);
    if (!this.airborne) this._airDashed = false;
    const id = this.def.id;
    // traits
    if (id === 'sora' && (this.state === 'dash' || this.state === 'sdash')) this.x = clamp(this.x + this.vx * 0.12, -KF.ARENA, KF.ARENA);
    else if (id === 'kiro' && this.state === 'charge') this.addKi(0.62 * 0.35 * this.def.kiRate);
    else if (id === 'nyra' && this.recHp > 0 && this.hp > 0 && !this.inCombo() && this.state !== 'ko') { const h = Math.min(this.recHp, 0.12); this.hp = Math.min(this.maxHp, this.hp + h); this.recHp -= h; }
    if (this._veil > 0) { this._veil--; if (this.state !== 'vanish') this.alpha = this._veil > 6 ? 0.45 : 1; }
    if (id === 'vela' && this.state === 'vanish' && this.t === 1) this._veil = 46;
    // timed forms (GOLD SURGE)
    const fm = this.def.forms[this.form];
    if (fm && fm.timed) {
      if (this._formFor !== this.form) { this._formFor = this.form; this._formT = fm.timed; }
      if (g.phase === 'fight' && this.state !== 'transform' && this.state !== 'cine') this._formT--;
      if (this._formT <= 0) {
        let b = 0; for (let i = 0; i < this.form; i++) if ((!this.formOK || this.formOK[i]) && !this.def.forms[i].timed) b = i;
        this.form = b; this._formFor = null; this.flash = 4;
        g.fx.ring(this.x, this.y - 36 * this.S, '#ffffff', 70); g.fx.announceSmall(this, fm.name + ' FADES', '#ffe9a8'); KF.sfx('vanish');
      }
    } else this._formFor = null;
    return r;
  };
  const oCan = F.cancels;
  F.cancels = function (g, o, I, fromAttack) {
    if (I.peek('B') && this.def.specials && SPEC[this.def.id] && g.phase === 'fight') {
      const down = I.y > 0.5 && !this.flying, blk = !!I.held.block;
      if ((down || blk) && (!fromAttack || o.inCombo())) {
        const n = blk ? 1 : 0, S = SPEC[this.def.id][n], sp = this.def.specials[n];
        if (!(S.ground && (this.airborne || this.flying))) {
          I.consume('B');
          if (this.ki < sp.cost) { g.fx.noKi(this); return false; }
          this.ki -= sp.cost; startSpecial(this, g, o, n); return true;
        }
      }
    }
    if (I.peek('D') && !I.held.block && !fromAttack && this.state === 'air' && !this.flying && this.airborne && !this._airDashed && !o.inCombo()) {
      const toward = Math.sign(o.x - this.x) || this.facing;
      const ix = Math.abs(I.x) > 0.5 ? Math.sign(I.x) : 0, iy = Math.abs(I.y) > 0.5 ? Math.sign(I.y) : 0;
      const isToward = ix === toward && iy === 0;
      if ((ix || iy) && (!isToward || !this.canSD(o))) {
        I.consume('D'); this._airDashed = true; this._airDash = 11;
        this.dashDir = ix; this.dashDy = iy; this.setState('dash'); KF.sfx('dash');
        g.fx.ring(this.x, this.y - 36 * this.S, this.kiColor(), 22); g.emit('airDash', { side: this.side });
        return true;
      }
    }
    return oCan.call(this, g, o, I, fromAttack);
  };

  // ---------------- hits: counter hits, armour, counters, raid boss, traits ----------------
  function isCounterState(d) {
    if (d.state === 'attack') { const m = MOVES[d.move]; return !!(m && !m.recoveryOnly && d.t <= m.s); }
    if (d.state === 'special') return !!(d._sp && d.t <= d._sp.startup);
    if (d.state === 'grab') return d.t < 4;
    if (d.state === 'blast') return d.t < 4;
    if (d.state === 'beam') return !!(d.beam && d.beam.phase === 'start');
    return false;
  }
  const oHit = GP.applyHit;
  GP.applyHit = function (att, def, h) {
    if (!h) return oHit.apply(this, arguments);
    const live = !h.cine && (this.phase === 'fight' || this.phase === 'ko') && def.inv <= 0 && !att.noCombo;
    // Vela's Night Veil: ki blasts pass through
    if (def._veil > 6 && h.type === 'ki' && !h.cine) return null;
    // Nyra's Jade Ward counter stance
    if (live && def.state === 'special' && def._sp && def._sp.S.counter && !def._sp.countered && h.type === 'melee' && !h.super && def.t >= def._sp.S.counter[0] && def.t <= def._sp.S.counter[1]) {
      def._sp.countered = 'go'; this.hitstop = Math.max(this.hitstop, 10); this.fx.ring(def.x, def.y - 38 * def.S, '#7dff9a', 60); KF.sfx('block');
      this.emit('counterStance', { side: def.side }); return 'blocked';
    }
    // super armour: Brakk heavy start-up, Juno Piston Jab, raid boss vs light hits
    const armourHeavy = def.def.id === 'brakk' && def.state === 'attack' && (def.move === 'H' || def.move === 'HS' || def.move === 'launch') && MOVES[def.move] && def.t <= MOVES[def.move].s + 1;
    const armourSp = def.state === 'special' && def._sp && def._sp.S.armor && def.t >= def._sp.S.armor[0] && def.t <= def._sp.S.armor[1];
    if (live && (armourHeavy || armourSp) && h.type === 'melee' && !h.super && !h.unblockable && (def._armorAt == null || this.time - def._armorAt > 30)) {
      def._armorAt = this.time;
      const dmg = 0.42 * h.dmg * att.def.power * att.formMult / def.def.defense;
      def.hp = Math.max(1, def.hp - dmg); def.recHp = Math.min(def.maxHp - def.hp, (def.recHp || 0) + dmg * 0.4); def.flash = 3;
      this.fx.sparkStr(h.px != null ? h.px : def.x, h.py != null ? h.py : def.y - 40 * def.S, '#ffffff', 'M'); this.fx.tag(def, 'ARMOUR'); KF.sfx('block');
      this.hitstop = Math.max(this.hitstop, 6); this.emit('armor', { side: def.side });
      return 'armor';
    }
    let hh = h;
    // traits that scale damage
    let bonus = h.bonus || 1;
    if (att.def.id === 'mira' && att.hp > att.maxHp * 0.7) bonus *= 1.1;
    if (def.def.id === 'juno' && (h.type === 'ki' || h.type === 'beam')) bonus *= 0.85;
    // counter hit
    let counter = false;
    if (live && !h.super && def.state !== 'block' && (isCounterState(def) || (this.alwaysCounter && def.side === 1 && !def.inCombo()))) {
      counter = true; bonus *= 1.15;
    }
    if (bonus !== (h.bonus || 1) || counter) hh = Object.assign({}, h, { bonus, hs: counter ? Math.round((h.hs || 14) * 1.6) : h.hs, stop: counter ? (h.stop || 6) + 4 : h.stop });
    const raid = def.def.raid && !h.cine && !h.super;
    const wasFlying = def.flying;
    const res = oHit.call(this, att, def, hh);
    if (res === 'hit') {
      if (counter) {
        this.fx.texts.push({ x: def.x, y: def.y - 92 * def.S, text: 'COUNTER!', life: 40, color: '#ffcf3a', size: 14 });
        this.fx.ring(h.px != null ? h.px : def.x, h.py != null ? h.py : def.y - 40 * def.S, '#ffcf3a', 40); KF.sfx('heavy', 'H');
        this.emit('counter', { side: att.side, fighter: att.def.id });
      }
      if (raid && def.hp > 0) { // the colossus barely flinches
        if (def.state === 'launch' || def.state === 'hit') { def.setState('hit'); def.hitstun = Math.min(def.hitstun || 8, 9); def.flying = wasFlying; def.vy = 0; def.vx *= 0.25; def.spin = 0; def.gbPending = false; def.wbT = 0; }
      }
    } else if (res === 'blocked' && h.type === 'ki' && def.def.id === 'zerath') def.addKi(4);
    return res;
  };
  // projectile specials (mines, lances...) use their own hit data
  const oProj = GP.updateProjectiles;
  GP.updateProjectiles = function () {
    const P = this.projectiles;
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i]; if (!q || !q.sp) continue;
      const tgt = this.other(q.owner), hb = tgt.hurtbox();
      if (q.x + q.r > hb.x && q.x - q.r < hb.x + hb.w && q.y + q.r > hb.y && q.y - q.r < hb.y + hb.h) {
        const res = this.applyHit(q.owner, tgt, Object.assign({ hs: 20, kb: 3, type: 'ki', dir: Math.sign(q.vx) || Math.sign(tgt.x - q.x) || 1, px: q.x, py: q.y, str: 'M', stop: 6, jug: 2, move: 'SPECIAL' }, q.sp.h, { dmg: q.sp.h.dmg }));
        if (res) { this.fx.add({ x: q.x, y: q.y, kind: 'glow', life: 14, max: 14, size: 36, color: q.color }); if (q.sp.mine) { this.fx.ring(q.x, q.y, q.color, 60); KF.sfx('boom'); } P.splice(i, 1); }
      }
    }
    return oProj.apply(this, arguments);
  };

  // ---------------- throw tech ----------------
  const oRush = V.startRush;
  V.startRush = function (g, a, o) {
    const I = o.input;
    let tech = o.state === 'grab' && o.t <= 14;
    if (!tech && I && I.isHuman && I.held.block && I.peek('P')) { tech = true; I.consume('P'); }
    if (!tech && I && !I.isHuman && hr(g, 77) < skill(g, o) * 0.35) tech = true;
    if (tech && g.phase === 'fight') {
      const d = Math.sign(o.x - a.x) || 1;
      for (const [f, s] of [[a, -d], [o, d]]) { f.setState(f.idleState()); f.vx = s * 6; f.inv = 12; f.grabCd = 30; }
      g.fx.ring((a.x + o.x) / 2, Math.min(a.y, o.y) - 40, '#ffffff', 60); g.fx.texts.push({ x: (a.x + o.x) / 2, y: Math.min(a.y, o.y) - 90, text: 'THROW TECH!', life: 40, color: '#bff4ff', size: 13 });
      KF.sfx('block'); g.hitstop = Math.max(g.hitstop, 6); g.emit('throwTech', { side: o.side });
      return;
    }
    return oRush.apply(this, arguments);
  };

  // ---------------- guard cancel (tag while blocking, 50 ki) ----------------
  const oTag = V.tagIn;
  V.tagIn = function (g, s, m, quiet) {
    const out = g.f[s], o = g.f[1 - s];
    if (out.state === 'block' && out.blockstun > 0 && !g.cine && !g.rush) {
      if (out.ki < 50) { if (out.input.isHuman && !quiet) g.fx.texts.push({ x: out.x, y: out.y - 90 * out.S, text: 'GUARD CANCEL NEEDS 50 KI', life: 34, color: '#9fd8ff', size: 10 }); return false; }
      if (g.leavers.some((l) => l.f === m)) return false;
      const ox = out.x, oy = out.y, fl = out.flying, cd = g.tagCd[s];
      out.ki -= 50; out.blockstun = 0; out.setState(out.idleState()); g.tagCd[s] = 0;
      const ok = oTag.call(this, g, s, m, true);
      if (!ok) { out.ki += 50; g.tagCd[s] = cd; return false; }
      m.x = clamp(ox, -KF.ARENA + 20, KF.ARENA - 20); m.y = oy; m.flying = fl || oy < -2; m.vx = 0; m.vy = 0; m.faceTo(o);
      m.startMove(m.flying ? 'aFin' : 'H', o); m.inv = 22; m.cur = Object.assign({}, KF.POSES.dash);
      g.fx.tag(m, 'GUARD CANCEL!'); g.flashScreen = Math.max(g.flashScreen, 6); KF.sfx('vanish'); g.fx.ring(m.x, m.y - 36 * m.S, '#ffffff', 70);
      g.tagCd[s] = 150; g.emit('guardCancel', { side: s, fighter: m.def.id });
      return true;
    }
    return oTag.apply(this, arguments);
  };

  // ---------------- assist A/B/C and team setup ----------------
  const oInit = V.initTeams;
  V.initTeams = function (g, opts) {
    oInit.apply(this, arguments);
    const pick = opts.assistPick || [];
    for (let s = 0; s < 2; s++) g.team[s].forEach((f, i) => {
      const list = f.def.assists; let k = pick[s] && pick[s][i] != null ? pick[s][i] : null;
      if (k == null && s === 0 && KF.progress && KF.progress.data && KF.progress.data.assistPick && !opts.cpuP1) k = KF.progress.data.assistPick[f.def.id];
      if (k == null && s === 1 && opts.mode !== '2p') k = ((g.opts.seed || 0) + i * 7 + f.def.id.length) % 3;
      f.assistIdx = list ? clamp(k || 0, 0, list.length - 1) : 0; f.assistDef = list ? list[f.assistIdx] : null;
    });
    g.lb = [false, false]; g.chainQ = null; g._orbs = []; g._cut = null;
  };

  // ---------------- per-frame (limit break, super chain, orbs, raid shockwave) ----------------
  const oStep = GP.step;
  GP.step = function () {
    // super chain: during your own super cinematic, tap A1/A2 (or hold) with 100 ki
    const Q = this.cine;
    if (Q && this.teamMode && !this.chainQ && this.phase === 'fight') {
      const s = Q.att.side, I = this.opts.inputs[s], a = Q.att;
      if (I && I.peek) for (const n of [1, 2]) {
        const human = I.isHuman, want = human ? (I.peek('A' + n) || I.peek('X' + n)) : (Q.t === 30 + n && hr(this, 13 + n) < skill(this, a) * 0.5);
        if (!want) continue;
        const m = V.benchMate(this, s, n);
        if (human) { I.consume('A' + n); I.consume('X' + n); }
        if (!m || a.ki < 100 || m.hp <= 0) { if (human) this.fx.texts.push({ x: a.x, y: a.y - 90 * a.S, text: a.ki < 100 ? 'CHAIN NEEDS 100 KI' : 'NO TEAMMATE', life: 30, color: '#9fd8ff', size: 10 }); continue; }
        a.ki -= 100; this.chainQ = { s, m, def: Q.def };
        this.fx.texts.push({ x: a.x, y: a.y - 96 * a.S, text: 'SUPER CHAIN!', life: 50, color: '#ffe14a', size: 14 });
        this.emit('chainQueued', { side: s }); break;
      }
    }
    const r = oStep.apply(this, arguments);
    if (this.chainQ && !this.cine && !this.rush && !this.drama) {
      const C = this.chainQ; this.chainQ = null;
      const out = this.f[C.s], d = this.f[1 - C.s];
      if (this.phase === 'fight' && d.hp > 0 && C.m.hp > 0) {
        out.setState(out.idleState()); out.blockstun = 0; this.tagCd[C.s] = 0;
        const kiKeep = out.ki;
        if (oTag.call(V, this, C.s, C.m, true)) {
          const m = this.f[C.s]; m.ki = kiKeep; m.x = clamp(d.x - (Math.sign(d.x - out.x) || 1) * 50, -KF.ARENA + 20, KF.ARENA - 20); m.y = Math.min(-20, d.y); m.faceTo(d);
          this.startCinematic(m, d, false); this.emit('superChain', { side: C.s, fighter: m.def.id });
        }
      }
    }
    if (this.phase === 'fight' && !this.cine) {
      // Limit Break: the last fighter standing in a team gets +20% damage and 50 ki
      if (this.teamMode) for (let s = 0; s < 2; s++) {
        const T = this.team[s]; if (T.length < 2 || this.lb[s]) continue;
        const alive = T.filter((m) => m.hp > 0);
        if (alive.length === 1 && alive[0] === this.f[s] && this.f[s].state !== 'tagout') {
          this.lb[s] = true; const f = this.f[s]; f.limitBreak = true; f.dmgMul = (f.dmgMul || 1) * 1.2; f.ki = Math.min(100, f.ki + 50);
          this.fx.ring(f.x, f.y - 36 * f.S, '#ff3a3a', 110); this.setBanner('LIMIT BREAK!', 50, '#ff5a4a', f.def.name, true); KF.sfx('goldburst'); KF.buzz(80);
          this.emit('limitBreak', { side: s, fighter: f.def.id });
        }
      }
      // Collapse Orbs
      if (this._orbs && this._orbs.length && this.hitstop <= 0) for (let i = this._orbs.length - 1; i >= 0; i--) {
        const B = this._orbs[i]; B.t++;
        if (B.t === 40) {
          const tgt = this.other(B.owner); const c = tgt.center();
          this.fx.ring(B.x, B.y, '#ffffff', 90); this.fx.ring(B.x, B.y, B.color, 120); this.shake = Math.max(this.shake, 8); KF.sfx('boom');
          if (Math.hypot(c.x - B.x, c.y - B.y) < 62) this.applyHit(B.owner, tgt, { dmg: 80, hs: 30, kb: 2, launch: -11, type: 'ki', dir: Math.sign(c.x - B.x) || 1, px: c.x, py: c.y, str: 'H', stop: 10, move: 'SPECIAL' });
        }
        if (B.t > 48) this._orbs.splice(i, 1);
      }
      // raid boss shockwave every 7 s
      for (const f of this.f) if (f.def.raid && f.hp > 0) {
        f._quake = (f._quake || 0) + 1;
        if (f._quake === 360) { this.fx.announceSmall(f, 'SHOCKWAVE! JUMP!', '#ff5a8a'); KF.sfx('beamcharge'); }
        if (f._quake >= 420) {
          f._quake = 0; const o = this.other(f);
          this.fx.crater(f.x); this.shake = Math.max(this.shake, 14); KF.sfx('boom'); KF.buzz(90);
          if (KF.polish && KF.polish.shock) KF.polish.shock(this.fx, f.x, -1, 14, 420, 34, '#ff8ac8', 6, true);
          if (o.y > -26 && o.inv <= 0 && Math.abs(o.x - f.x) < 420) this.applyHit(f, o, { dmg: 70, hs: 30, kb: 6, kd: true, lift: -6, type: 'ki', dir: Math.sign(o.x - f.x) || 1, px: o.x, py: o.y - 10, str: 'H', stop: 10, move: 'SHOCKWAVE' });
        }
      }
    }
    if (this._cut) { this._cut.t++; if (this._cut.t > 56) this._cut = null; }
    return r;
  };
  // per-fighter super cut-in
  const oCine = GP.startCinematic;
  GP.startCinematic = function (att, def, meteor) {
    const r = oCine.apply(this, arguments);
    this._cut = { f: att, t: 0, name: (meteor ? att.def.meteorName : att.def.superName) || 'SUPER', meteor: !!meteor };
    return r;
  };
  // Kaizen's Crimson Heat
  const oCE = V.onComboEnd;
  V.onComboEnd = function (g, att, L) {
    const r = oCE.apply(this, arguments);
    if (att && att.def.id === 'kaizen' && L && L.hits >= 10 && att.hp > 0) { att.ki = Math.min(100, att.ki + 20); g.fx.announceSmall(att, 'CRIMSON HEAT +20 KI', '#ff5a4a'); }
    return r;
  };

  // ---------------- CPU uses the new tools ----------------
  const AP = KF.AI.prototype;
  const oTok = AP.pressTok;
  AP.pressTok = function (me, tk) {
    if (tk === 'SP1') { this.held.block = false; this.y = 1; this.dHold = 3; this.press('B'); return; }
    return oTok.call(this, me, tk);
  };
  const oAI = AP.update;
  AP.update = function (g) {
    const r = oAI.apply(this, arguments);
    const me = this.meOverride || g.f.find((f) => f.input === this); if (!me || g.phase !== 'fight' || g.clash) return r;
    const o = g.other(me), L = this.L, adx = Math.abs(o.x - me.x);
    if (me.def.specials && !this.route.length && me.canAct() && !me.inCombo() && this.dHold <= 0) {
      const sp = me.def.specials, roll = Math.random();
      if (roll < 0.01 * (L.aggr || 0.5) && me.ki >= sp[0].cost + 10 && adx < 160) { this.y = 1; this.dHold = 3; this.press('B'); }
      else if (roll > 1 - 0.006 * (L.aggr || 0.5) && me.ki >= sp[1].cost + 10 && adx < 220) { this.held.block = true; this.blockPulse = 2; this.press('B'); }
    }
    if (g.teamMode && me.state === 'block' && me.blockstun > 0 && me.ki >= 60 && Math.random() < (L.vanish || 0.1) * 0.03) this.press('X' + (1 + (Math.random() < 0.5 ? 1 : 0)));
    if (me.state === 'grabbed' || (o.state === 'grab' && adx < 60 && Math.random() < (L.block || 0.3) * 0.05)) { /* tech is resolved in the sim */ }
    return r;
  };
  // remember the difficulty name for deterministic CPU rolls
  const oAICtor = KF.AI;
  for (const k in KF.AI_LEVELS) if (KF.AI_LEVELS[k] && typeof KF.AI_LEVELS[k] === 'object') KF.AI_LEVELS[k].name = k;

  // ---------------- drawing: orbs, timers, limit break, rival intros, cut-ins, damage ----------------
  const oDW = V.drawWorld;
  V.drawWorld = function (g, ctx) {
    const r = oDW.apply(this, arguments);
    if (g._orbs) for (const B of g._orbs) {
      const k = Math.min(1, B.t / 30), rr = B.t < 40 ? 10 + k * 24 : 34 + (B.t - 40) * 8;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(B.x, B.y, 0, B.x, B.y, rr * 1.6); gr.addColorStop(0, B.t < 40 ? 'rgba(0,0,0,0.9)' : 'rgba(255,255,255,0.8)'); gr.addColorStop(0.5, KF.rgba(B.color, 0.55 * (B.t < 40 ? 1 : Math.max(0, 1 - (B.t - 40) / 8)))); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(B.x, B.y, rr * 1.6, 0, 6.3); ctx.fill(); ctx.restore();
      if (B.t < 40) { ctx.fillStyle = '#05010a'; ctx.beginPath(); ctx.arc(B.x, B.y, rr * 0.55, 0, 6.3); ctx.fill(); ctx.strokeStyle = KF.rgba(B.color, 0.9); ctx.lineWidth = 2; ctx.stroke(); }
    }
    for (const f of g.f) {
      if (f._formFor != null && f._formT > 0 && f.alpha > 0) { // timed form bar above the head
        const fm = f.def.forms[f.form], k = f._formT / (fm.timed || 1), w = 34, x = f.x - w / 2, y = f.y - 104 * f.S;
        ctx.fillStyle = 'rgba(10,6,16,0.7)'; ctx.fillRect(x - 1, y - 1, w + 2, 5); ctx.fillStyle = k < 0.25 && g.time % 10 < 5 ? '#ffffff' : fm.aura; ctx.fillRect(x, y, w * k, 3);
      }
      if (f.limitBreak && f.hp > 0 && f.alpha > 0 && !KF.fxLow && g.time % 3 === 0) {
        ctx.save(); ctx.strokeStyle = 'rgba(255,70,60,0.85)'; ctx.lineWidth = 1.4; ctx.beginPath();
        const s = g.time * 13; let x = f.x + ((s % 30) - 15) * f.S, y = f.y - 70 * f.S; ctx.moveTo(x, y);
        for (let j = 0; j < 4; j++) { x += (((s >> j) % 9) - 4) * 1.6; y += 12 * f.S; ctx.lineTo(x, y); } ctx.stroke(); ctx.restore();
      }
    }
    return r;
  };
  const oDB = V.drawWorldBack;
  V.drawWorldBack = function (g, ctx) {
    const r = oDB.apply(this, arguments);
    if (g.phase === 'intro' && g.rivalName && g.round === 1 && g.introLen > 100) { // rival face-off: auras flare and clash in the middle
      const t = g.phaseT, k = Math.min(1, Math.max(0, (t - 20) / 30)) * Math.max(0, Math.min(1, (g.introLen - 25 - t) / 20));
      if (k > 0) {
        for (const f of g.f) { f.anim = g.time; KF.drawAura(ctx, f, f.kiColor(), 0.4 + k * 0.7); }
        const a = g.f[0], b = g.f[1], mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 40;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const rr = 30 + k * 40 + Math.sin(g.time * 0.5) * 6;
        const gr = ctx.createRadialGradient(mx, my, 0, mx, my, rr); gr.addColorStop(0, KF.rgba('#ffffff', 0.7 * k)); gr.addColorStop(0.4, KF.rgba(a.kiColor(), 0.35 * k)); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(mx, my, rr, 0, 6.3); ctx.fill();
        ctx.strokeStyle = KF.rgba(b.kiColor(), 0.7 * k); ctx.lineWidth = 2; ctx.beginPath(); let x = a.x + 20, y = my; ctx.moveTo(x, y);
        for (let j = 1; j <= 8; j++) { x = a.x + (b.x - a.x) * j / 8; y = my + ((((g.time * 7 + j * 13) % 17) - 8) * 1.5); ctx.lineTo(x, y); } ctx.stroke();
        ctx.restore();
      }
    }
    return r;
  };
  const portraitCache = {};
  function cutPortrait(def, form, pal) {
    const k = def.id + ':' + form + ':' + pal; const o = portraitCache[k]; if (o && !(o._lo && o._gen !== KF.spriteGen)) return o; // v3.9.2: redraw early low-res copies
    let c = null; try { c = KF.renderPortrait(def, form, 200, 150, { zoom: 3.4, footY: (16 + 72 * 3.4) / 150, dx: 8, pal, pose: { head: 0.1 } }); } catch (e) {}
    portraitCache[k] = c; return c;
  }
  if (KF.polish) {
    const oScr = KF.polish.drawScreen;
    KF.polish.drawScreen = function (g, ctx, vw, vh) {
      oScr && oScr.call(this, g, ctx, vw, vh);
      const C = g._cut; if (!C) return;
      const t = C.t, inK = Math.min(1, t / 8), outK = Math.max(0, Math.min(1, (56 - t) / 10)), k = inK * outK; if (k <= 0) return;
      const f = C.f, side = f.side, H = Math.min(150, vh * 0.34), y0 = vh * 0.3, slant = 40;
      ctx.save();
      ctx.globalAlpha = k;
      const off = (1 - inK) * vw * (side ? 1 : -1);
      ctx.translate(off, 0);
      ctx.beginPath(); ctx.moveTo(0, y0 + slant); ctx.lineTo(vw, y0); ctx.lineTo(vw, y0 + H); ctx.lineTo(0, y0 + H + slant); ctx.closePath();
      const gr = ctx.createLinearGradient(0, y0, vw, y0 + H); gr.addColorStop(0, 'rgba(8,4,16,0.92)'); gr.addColorStop(0.5, KF.rgba(f.kiColor(), 0.55)); gr.addColorStop(1, 'rgba(8,4,16,0.92)');
      ctx.fillStyle = gr; ctx.fill(); ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) { const yy = y0 + ((i * 37 + t * 23) % (H + slant)); ctx.beginPath(); ctx.moveTo(((i * 97 + t * 40) % vw), yy); ctx.lineTo(((i * 97 + t * 40) % vw) - 120, yy + 6); ctx.stroke(); }
      const pc = cutPortrait(f.def, f.form, f.pal || 0);
      if (pc) { const ph = H + slant, pw = ph * pc.width / pc.height, px = side ? vw - pw - vw * 0.08 : vw * 0.08; ctx.save(); if (side) { ctx.translate(px + pw, 0); ctx.scale(-1, 1); ctx.drawImage(pc, 0, y0 - 4, pw, ph); } else ctx.drawImage(pc, px, y0 - 4, pw, ph); ctx.restore(); }
      ctx.restore();
      ctx.font = `900 ${Math.round(Math.min(30, vw * 0.034))}px system-ui, sans-serif`; ctx.textAlign = side ? 'left' : 'right'; ctx.textBaseline = 'middle';
      const tx = side ? vw * 0.12 : vw * 0.88, ty = y0 + H * 0.55 + slant * 0.5;
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(C.name, tx, ty); ctx.fillStyle = C.meteor ? '#ffd23a' : '#ffffff'; ctx.fillText(C.name, tx, ty);
      ctx.font = '800 12px system-ui, sans-serif'; ctx.lineWidth = 4; ctx.strokeText(f.def.name, tx, ty - 26); ctx.fillStyle = f.kiColor(); ctx.fillText(f.def.name, tx, ty - 26);
      ctx.restore();
    };
  }
  // battle damage: scuffs under 50% health, torn clothes, bruises and sweat under 25% / on KO
  KF.drawDamage = function (ctx, f, P) {
    if (!f.maxHp || (KF.settings && KF.settings.damage === false)) return;
    const k = f.hp / f.maxHp, ko = f.state === 'ko' || f.state === 'down' && f.hp <= 0;
    if (k > 0.5 && !ko) return;
    const lv = ko || k < 0.25 ? 2 : 1, pal = P.pal, lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    ctx.save(); ctx.globalAlpha *= 0.9;
    const mid = lerp(P.hip, P.neck, 0.45), chest = lerp(P.hip, P.neck, 0.72);
    ctx.fillStyle = 'rgba(40,18,20,0.28)';
    for (const [p, rx, ry] of [[mid, 3.2, 2], [P.fK, 2.4, 1.8], [chest, 2.2, 1.4]]) { ctx.beginPath(); ctx.ellipse(p[0] + 1, p[1], rx, ry, 0.4, 0, 6.3); ctx.fill(); }
    const tear = (p, s, col) => { ctx.beginPath(); ctx.moveTo(p[0] - 2.6 * s, p[1] - 1.2 * s); ctx.lineTo(p[0] - 0.8 * s, p[1] + 0.4 * s); ctx.lineTo(p[0] - 1.6 * s, p[1] + 2.2 * s); ctx.lineTo(p[0] + 0.6 * s, p[1] + 1.1 * s); ctx.lineTo(p[0] + 2.4 * s, p[1] + 2.4 * s); ctx.lineTo(p[0] + 2.2 * s, p[1] - 0.6 * s); ctx.lineTo(p[0] + 0.4 * s, p[1] - 1.8 * s); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = 'rgba(20,10,14,0.8)'; ctx.stroke(); };
    const bareTop = pal.top === pal.skin;
    ctx.strokeStyle = 'rgba(120,20,30,0.55)'; ctx.lineWidth = 0.7;
    if (bareTop || lv === 1) { for (const [dx, dy] of [[-1.5, -1], [0.5, 1.5]]) { ctx.beginPath(); ctx.moveTo(mid[0] + dx - 2, mid[1] + dy - 1.4); ctx.lineTo(mid[0] + dx + 2, mid[1] + dy + 1.2); ctx.stroke(); } }
    if (lv === 2) {
      if (!bareTop) { tear(mid, 1.0, pal.skin); tear(lerp(P.hip, P.neck, 0.85), 0.7, pal.skin); }
      tear(lerp(P.hip, P.fK, 0.85), 0.75, pal.skin); tear(lerp(P.hip, P.bK, 0.9), 0.6, pal.skin);
      ctx.fillStyle = 'rgba(150,40,70,0.35)'; ctx.beginPath(); ctx.ellipse(P.hc[0] + P.r * 0.45, P.hc[1] + P.r * 0.35, 1.6, 1.1, 0, 0, 6.3); ctx.fill();
      if (!ko) { const s = (P.t % 40) / 40; ctx.fillStyle = 'rgba(190,230,255,0.85)'; ctx.beginPath(); const sx = P.hc[0] + P.r * 0.95, sy = P.hc[1] - P.r * 0.1 + s * 5; ctx.moveTo(sx, sy - 1.6); ctx.quadraticCurveTo(sx + 1.1, sy, sx, sy + 0.9); ctx.quadraticCurveTo(sx - 1.1, sy, sx, sy - 1.6); ctx.fill(); }
    }
    ctx.restore();
  };
})();
