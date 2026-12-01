// v3 battle systems: 3v3 teams + tag, assists, meteor supers, Sparking Blast, Rush Grab, reflect,
// Star Shards + wishes, stage break, dramatic finish, intros. Hooks are called from game.js.
'use strict';
(function () {
  const { clamp, lerp, rand } = KF;
  const V = (KF.v3 = {});
  const FP = KF.Fighter.prototype;
  const A = () => KF.ARENA;

  // ---------------- fighter extensions ----------------
  FP.addKi = function (n, passive) {
    if (this.ki < 100) {
      this.ki += n;
      if (this.ki > 100) { const over = this.ki - 100; this.ki = 100; if (!passive) this.ki2 = Math.min(100, (this.ki2 || 0) + over * 0.55); }
    } else if (!passive || this.sparkT > 0) this.ki2 = Math.min(100, (this.ki2 || 0) + n * 0.55);
  };
  FP.topForm = function () { return this.formCap != null ? this.formCap : this.def.forms.length - 1; };
  FP.trySparking = function (g, o, fromAttack) {
    if (!g.sparkUsed || g.sparkUsed[this.side] || g.phase !== 'fight' || this.sparkT > 0) return false;
    if (fromAttack && !o.inCombo()) return false;
    g.sparkUsed[this.side] = true;
    const team = g.team[this.side], dead = team.filter((m) => m.hp <= 0).length;
    this.sparkT = 480 + dead * 200 + (team.length === 1 ? 150 : 0);
    g.flashScreen = 10; g.shake = 10; KF.sfx('transform'); KF.buzz(90);
    g.fx.ring(this.x, this.y - 36 * this.S, '#ffffff', 150); g.fx.ring(this.x, this.y - 36 * this.S, '#7fe6ff', 100);
    g.setBanner('SPARKING BLAST!', 50, '#bff4ff', null, true);
    g.emit('sparking', { side: this.side, fighter: this.def.id });
    if (fromAttack) g.hitstop = Math.max(g.hitstop, 22);
    else { this.setState('burst'); this.inv = 20; const dx = o.x - this.x; if (Math.abs(dx) < 120 && o.canAct()) o.vx = Math.sign(dx || 1) * 8; }
    return true;
  };
  FP.startGrab = function (g, o) {
    if (this.grabCd > 0) return false;
    this.setState('grab'); this.grabCd = 50; this.faceTo(o);
    this.vx = this.facing * 8.5 * this.speedMult;
    if (this.flying) this.vy = clamp((o.y - this.y) * 0.15, -5, 5);
    KF.sfx('dash'); g.fx.ring(this.x + this.facing * 10, this.y - 36 * this.S, this.kiColor(), 26);
    return true;
  };
  V.grabbable = (o) => o.inv <= 0 && ['idle', 'walk', 'block', 'charge', 'blast', 'dash', 'air', 'fly', 'beam', 'attack', 'reflect', 'grab'].indexOf(o.state) >= 0 && !(o.state === 'beam' && o.beam && o.beam.phase !== 'start');
  FP.grabUpdate = function (g, o) {
    if (this.t <= 14) {
      this.vx *= 0.93; if (this.flying) this.vy *= 0.9;
      if (this.t % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, a: 0.4, cur: Object.assign({}, this.cur), facing: this.facing });
      if (this.t >= 3 && Math.abs(o.x - this.x) < 30 * (this.S + o.S) / 2 + 8 && Math.abs(o.y - this.y) < 50 && V.grabbable(o)) { V.startRush(g, this, o); return; }
    } else { this.vx *= 0.7; if (this.flying) this.vy *= 0.7; }
    if (this.t >= 30) this.setState(this.idleState());
  };
  FP.startReflect = function (g) {
    if (this.reflectCd > 0) return false;
    this.setState('reflect'); this.reflectCd = 45; this.blockstun = 0;
    KF.sfx('block'); g.fx.ring(this.x + this.facing * 16 * this.S, this.y - 40 * this.S, '#bff4ff', 30);
    return true;
  };

  // ---------------- setup ----------------
  // v3.2: every unlocked form is usable; locked ones are skipped when powering up (so a locked golden tier
  // never blocks a later free form). f.formOK[i] says whether form i is allowed this match.
  function formCap(f, all) {
    const fs = f.def.forms; let top = 0;
    f.formOK = fs.map((x, i) => i === 0 || !!all || !x.locked || !!(KF.progress && KF.progress.formUnlocked(f.def.id, i)));
    f.formOK.forEach((ok, i) => { if (ok) top = i; });
    return top;
  }
  FP.nextForm = function () { const fs = this.def.forms; for (let i = this.form + 1; i < fs.length; i++) if (!this.formOK || this.formOK[i]) return i; return -1; };
  FP.bestFormUpTo = function (n) { let b = 0; for (let i = 0; i <= Math.min(n, this.def.forms.length - 1); i++) if (!this.formOK || this.formOK[i]) b = i; return b; };
  V.formCap = formCap;
  V.initTeams = function (g, opts) {
    const mods = opts.mods || [];
    const mk = (ids, side) => (Array.isArray(ids) ? ids : [ids]).filter(Boolean).map((id, i) => {
      const f = new KF.Fighter(KF.fighterById(id), side, opts.inputs[side]);
      const m = mods[side] || {};
      f.slot = i; f.pal = (opts.pals && opts.pals[side] && opts.pals[side][i]) || 0;
      f.hpMul = m.hpMul || 1; f.dmgMul = m.power || 1; f.defMul = m.defense || 1; f.startForm = m.form || 0;
      f.formCap = formCap(f, m.allForms);
      if (opts.startHp && opts.startHp[side] && opts.startHp[side][i] != null) f.startHpRatio = opts.startHp[side][i];
      return f;
    });
    const T0 = mk(opts.teams ? opts.teams[0] : opts.p1, 0), T1 = mk(opts.teams ? opts.teams[1] : opts.p2, 1);
    g.team = [T0, T1]; g.f = [T0[0], T1[0]];
    g.teamMode = T0.length > 1 || T1.length > 1;
    g.assists = []; g.leavers = []; g.assistCd = [[0, 0, 0], [0, 0, 0]]; g.tagCd = [0, 0];
    g.sparkUsed = [false, false]; g.shards = [0, 0]; g.wishUsed = [false, false]; g.wish = null; g.wishPending = null;
    g.swap = null; g.drama = null; g.rush = null; g.stageBreak = null; g.dramaDone = false; g.camFocus = null; g.stageBroken = false;
    g.events = [];
    g.emit = function (type, d) { d = d || {}; g.events.push({ type, d, t: g.time }); if (g.events.length > 300) g.events.shift(); if (g.onEvent) try { g.onEvent(type, d, g); } catch (e) { window.__kfErr && window.__kfErr('event ' + type + ': ' + (e && e.message)); } };
  };
  V.resetSides = function (g) {
    const first = g.round === 1;
    for (let s = 0; s < 2; s++) {
      const x = s ? 120 : -120;
      const list = first ? g.team[s] : [g.f[s]];
      for (const f of list) {
        const w = f.wins || 0; f.reset(x); f.wins = w;
        if (f.hpMul !== 1) { f.maxHp = Math.round(f.def.hp * f.hpMul); f.hp = f.redHp = f.maxHp; }
        if (first && f.startHpRatio != null) { f.hp = f.redHp = Math.max(1, Math.round(f.maxHp * f.startHpRatio)); }
        if (f.startForm) f.form = f.bestFormUpTo(f.startForm);
      }
      if (first && g.opts.startKi && g.opts.startKi[s] != null) g.f[s].ki = g.opts.startKi[s];
    }
    g.assists.length = 0; g.leavers.length = 0;
  };
  V.setupIntro = function (g) {
    g.introLines = null; g.introLen = 100;
    if (g.round !== 1 || g.training || g.opts.noIntro) return;
    const a = g.f[0], b = g.f[1], seed = (g.opts.seed || 0) + a.def.id.length * 7 + b.def.id.length;
    g.introLines = [KF.introLine(a.def, b.def, seed), KF.introLine(b.def, a.def, seed + 1)];
    const r = KF.rivalry(a.def.id, b.def.id); g.rivalName = r ? r.name : null;
    g.introLen = 175;
    if (r) g.emit('rivalMeet', { a: a.def.id, b: b.def.id });
  };
  V.hpRatio = function (g, s) {
    const T = g.teamMode ? g.team[s] : [g.f[s]];
    let h = 0, m = 0; for (const f of T) { h += Math.max(0, f.hp); m += f.maxHp; }
    return m ? h / m : 0;
  };
  V.benchMate = function (g, s, n) {
    if (!g.teamMode) return null;
    const list = g.team[s].filter((m) => m !== g.f[s]);
    const m = list[n - 1];
    return m && m.hp > 0 ? m : null;
  };
  V.benchList = (g, s) => g.team[s].filter((m) => m !== g.f[s]);

  // ---------------- per-frame ----------------
  function frameTail(g, fx) {
    if (fx !== false) g.fx.update();
    g.updateCamera();
    for (const inp of g.opts.inputs) inp.endFrame && inp.endFrame();
  }
  V.preStep = function (g) {
    if (g.phase === 'intro' && g.introLen > 100 && g.phaseT < g.introLen - 30) {
      for (const inp of g.opts.inputs) if (inp.isHuman && (inp.peek('P') || inp.peek('K'))) { inp.consume('P'); inp.consume('K'); g.phaseT = g.introLen - 30; }
    }
    if (g.wish) { updateWish(g); return true; }
    if (g.drama) { updateDrama(g); return true; }
    if (g.rush) { updateRush(g); return true; }
    return false;
  };
  V.midStep = function (g) {
    for (let s = 0; s < 2; s++) { if (g.tagCd[s] > 0) g.tagCd[s]--; for (let i = 0; i < 3; i++) if (g.assistCd[s][i] > 0) g.assistCd[s][i]--; }
    if (g.phase === 'fight') for (let s = 0; s < 2; s++) teamInput(g, s);
    else for (const inp of g.opts.inputs) for (const k of ['A1', 'A2', 'X1', 'X2']) inp.consume && inp.consume(k);
    updateAssists(g); updateLeavers(g); reflectProjectiles(g); bench(g); sparking(g); updateSwap(g); updateStageBreak(g);
    if (g.wishPending != null && g.phase === 'fight' && !g.cine) { const s = g.wishPending; g.wishPending = null; startWish(g, s); }
  };
  function teamInput(g, s) {
    const I = g.opts.inputs[s]; if (!I || !I.consume) return;
    for (const n of [1, 2]) {
      const tag = I.peek('X' + n), call = I.peek('A' + n);
      if (!tag && !call) continue;
      const k = tag ? 'X' + n : 'A' + n, last = I.buf[k] <= 1;
      if (!g.teamMode) { I.consume(k); continue; }
      const mate = V.benchMate(g, s, n);
      if (!mate) { I.consume(k); if (I.isHuman) g.fx.texts.push({ x: g.f[s].x, y: g.f[s].y - 90 * g.f[s].S, text: 'NO TEAMMATE', life: 30, color: '#9fd8ff', size: 10 }); continue; }
      // buffered: retried every frame until it works or the buffer runs out
      const ok = tag ? V.tagIn(g, s, mate, !last) : V.callAssist(g, s, mate, !last);
      if (ok || last) I.consume(k);
    }
  }
  // ---------------- tag ----------------
  V.tagIn = function (g, s, m, quiet) {
    const out = g.f[s], o = g.f[1 - s];
    if (g.leavers.some((l) => l.f === m) || g.cine || g.rush) return false;
    const comboing = o.inCombo() && (out.cancelWindow() || out.state === 'sdash' || out.canAct()) && !(o.combo && o.combo.tagged);
    const neutral = out.canAct() && g.tagCd[s] <= 0;
    if (!comboing && !neutral) { if (out.input.isHuman && !quiet) g.fx.texts.push({ x: out.x, y: out.y - 90 * out.S, text: 'CAN\'T TAG NOW', life: 30, color: '#9fd8ff', size: 10 }); return false; }
    const ai = g.assists.findIndex((a) => a.f === m); if (ai >= 0) g.assists.splice(ai, 1);
    out.beam = null; out.pendingShots.length = 0; out.setState('tagout');
    g.leavers.push({ f: out, t: 0, vx: -out.facing * 7, vy: -7 });
    Object.assign(m, { state: 'air', t: 0, alpha: 1, combo: null, beam: null, hitstun: 0, blockstun: 0, inv: 20, noCombo: false, vanishExt: false, cinePose: null, spin: 0, floaty: 0, move: null, hitDone: false });
    m.ghosts.length = 0; m.pendingShots = [];
    m.ki = out.ki; m.ki2 = out.ki2; m.sparkT = out.sparkT; out.sparkT = 0; m.breakerUsed = out.breakerUsed; m.wins = out.wins;
    m.x = clamp(out.x - out.facing * 70, -A() + 30, A() - 30); m.y = -150; m.vx = out.facing * 2; m.vy = 3; m.flying = false; m.facing = out.facing;
    m.cur = Object.assign({}, KF.POSES.fall);
    g.f[s] = m;
    if (comboing) { o.combo.tagged = true; m.y = Math.min(-60, o.y - 60); m.x = clamp(o.x - out.facing * 160, -A() + 20, A() - 20); m.flying = true; m.startSuperDash(g, o); if (o.combo) o.combo.sd = Math.max(0, o.combo.sd - 1); m.inv = 10; }
    g.tagCd[s] = 90; KF.sfx('dash'); g.fx.ring(m.x, m.y - 36 * m.S, m.kiColor(), 50); g.fx.tag(m, 'TAG IN!');
    if (m.input.route) m.input.route = [];
    g.emit('tag', { side: s, fighter: m.def.id, combo: comboing });
    return true;
  };
  function updateLeavers(g) {
    for (let i = g.leavers.length - 1; i >= 0; i--) {
      const L = g.leavers[i], f = L.f; L.t++;
      if (!L.dead) { f.x += L.vx; f.y += L.vy; L.vy -= 0.2; }
      f.animate(g); f.alpha = Math.max(0, 1 - L.t / (L.dead ? 30 : 22));
      if (L.t >= (L.dead ? 30 : 22)) { g.leavers.splice(i, 1); if (!L.dead) f.state = 'idle'; f.alpha = 1; f.vx = f.vy = 0; f.ghosts.length = 0; }
    }
  }

  // ---------------- assists ----------------
  V.ASSIST_CD = 420;
  V.callAssist = function (g, s, m, quiet) {
    const f = g.f[s], o = g.f[1 - s];
    if (g.cine || g.rush) return false;
    if (g.assistCd[s][m.slot] > 0 || g.assists.some((a) => a.f === m) || g.leavers.some((l) => l.f === m)) { if (quiet) return false; if (f.input.isHuman) g.fx.texts.push({ x: f.x, y: f.y - 90 * f.S, text: 'ASSIST RECHARGING', life: 30, color: '#9fd8ff', size: 10 }); return false; }
    const ok = f.canAct() || f.state === 'attack' || f.state === 'dash' || f.state === 'blast' || f.state === 'sdash' || f.state === 'charge';
    if (!ok || f.inCombo()) return false;
    Object.assign(m, { x: clamp(f.x - f.facing * 30 * f.S, -A() + 20, A() - 20), y: f.airborne ? f.y : 0, state: 'assist', t: 0, cinePose: 'charge', alpha: 0, vx: 0, vy: 0, hitDone: false, combo: null, beam: null, flash: 0, inv: 0, noCombo: false, spin: 0 });
    m.facing = o.x >= m.x ? 1 : -1; m.ghosts.length = 0; m.cur = Object.assign({}, KF.POSES.guard);
    const def = m.assistDef || m.def.assist || { type: 'rush', name: 'Assist' };
    g.assists.push({ f: m, side: s, t: 0, type: def.type, hit: false, end: { rush: 40, blade: 42, quake: 42, barrier: 46, rail: 40, shadow: 36, gravity: 46 }[def.type] || 40 });
    g.assistCd[s][m.slot] = V.ASSIST_CD;
    if (o.combo) o.combo.assisted = true;
    KF.sfx('vanish'); g.fx.vanishPuff(m); g.fx.tag(m, def.name.toUpperCase());
    g.emit('assist', { side: s, fighter: m.def.id, type: def.type });
    return true;
  };
  function hurtAssist(g, A2, dmg) {
    const m = A2.f;
    A2.hurt = true; A2.hurtT = 0;
    m.hp = Math.max(1, m.hp - dmg * 0.9);
    g.fx.sparkStr(m.x, m.y - 38 * m.S, '#ffffff', 'M'); KF.sfx('hit'); g.fx.tag(m, 'ASSIST HIT!');
    g.assistCd[A2.side][m.slot] += 240;
    g.emit('assistHit', { side: A2.side });
  }
  function assistBox(m, w, h, fwd) { const S = m.S; return { x: m.facing > 0 ? m.x + (fwd || 0) * S : m.x - ((fwd || 0) + w) * S, y: m.y - h * S, w: w * S, h: h * S }; }
  function updateAssists(g) {
    for (let i = g.assists.length - 1; i >= 0; i--) {
      const Q = g.assists[i], m = Q.f, o = g.f[1 - Q.side], me = g.f[Q.side]; Q.t++;
      const t = Q.t, dir = m.facing;
      m.t = t;
      if (Q.hurt) { Q.hurtT++; m.y -= 2; m.cinePose = 'hit'; m.animate(g); m.alpha = Math.max(0, 1 - Q.hurtT / 12); if (Q.hurtT > 12) { endAssist(g, i); } continue; }
      // the enemy can hit an assist
      if (o.state === 'attack') {
        const mv = KF.MOVES[o.move];
        if (mv && !mv.recoveryOnly && o.t > mv.s && o.t <= mv.s + mv.a && o._assistHit !== Q) {
          const b = mv.box, S = o.S;
          const hb = { x: o.facing > 0 ? o.x + b[0] * S : o.x - (b[0] + b[2]) * S, y: o.y + b[1] * S, w: b[2] * S, h: b[3] * S };
          if (KF.overlap(hb, m.hurtbox())) { o._assistHit = Q; hurtAssist(g, Q, mv.dmg); continue; }
        }
      }
      let hitByShot = false;
      for (let j = g.projectiles.length - 1; j >= 0; j--) {
        const q = g.projectiles[j]; if (q.owner.side === Q.side) continue;
        const hb = m.hurtbox();
        if (q.x + q.r > hb.x && q.x - q.r < hb.x + hb.w && q.y + q.r > hb.y && q.y - q.r < hb.y + hb.h) { g.projectiles.splice(j, 1); hurtAssist(g, Q, q.dmg * 0.7); hitByShot = true; break; }
      }
      if (hitByShot) continue;
      const hit = (h) => { if (Q.hit) return; Q.hit = true; g.applyHit(m, o, Object.assign({ type: 'melee', dir, move: 'ASSIST', jug: 2, stop: 9, str: 'H' }, h)); };
      switch (Q.type) {
        case 'rush':
          if (t < 8) m.cinePose = 'charge';
          else if (t <= 24) {
            m.cinePose = 'sdash'; m.x = clamp(m.x + dir * 11, -A(), A());
            if (t % 2 === 0) m.ghosts.push({ x: m.x, y: m.y, a: 0.45, cur: Object.assign({}, m.cur), facing: dir });
            if (!Q.hit && KF.overlap(assistBox(m, 34, 70, -4), o.hurtbox())) { hit({ dmg: 55, hs: 30, kb: 1.5, launch: -11, px: o.x, py: o.y - 40 * o.S }); m.cinePose = 'upper'; }
          } else { m.cinePose = 'upper'; m.y -= 3; }
          break;
        case 'blade':
          m.cinePose = 'blast';
          if (t === 10 || t === 18 || t === 26) m.fireShot(g, o, dir > 0 ? 0 : Math.PI);
          break;
        case 'quake':
          if (t < 14) { m.cinePose = 'hammerW'; m.y = -Math.sin(t / 14 * Math.PI) * 60 - 1; m.x += dir * 2; }
          else if (t === 14) {
            m.y = 0; m.cinePose = 'hammer'; g.fx.crater(m.x); g.shake = Math.max(g.shake, 10); KF.sfx('heavy'); KF.buzz(40);
            if (Math.abs(o.x - m.x) < 140 && o.y > -50) hit({ dmg: 60, hs: 30, kb: 2, slam: true, dir: Math.sign(o.x - m.x) || dir, px: o.x, py: o.y - 20 });
          }
          break;
        case 'barrier':
          m.cinePose = 'blast';
          if (t >= 4 && t <= 40) for (let j = g.projectiles.length - 1; j >= 0; j--) { const q = g.projectiles[j]; if (q.owner.side !== Q.side && Math.hypot(q.x - m.x, q.y - (m.y - 38 * m.S)) < 70) { g.fx.spark(q.x, q.y, m.kiColor(), false); g.projectiles.splice(j, 1); } }
          if (t === 18) { const base = dir > 0 ? 0 : Math.PI; for (const a of [-0.22, 0, 0.22]) m.fireShot(g, o, base + a); }
          break;
        case 'rail': {
          m.cinePose = t < 16 ? 'beamStart' : 'beamFire';
          if (t < 16 && t % 2 === 0) g.fx.beamCharge(m);
          if (t === 16) { const h = m.handPos(); Q.rail = { x: h.x, y: h.y, t: 0 }; KF.sfx('beam'); g.shake = Math.max(g.shake, 5); }
          if (Q.rail) {
            Q.rail.t++;
            const ry = Q.rail.y, oc = o.y - 38 * o.S;
            if (!Q.hit && Q.rail.t <= 6 && Math.sign(o.x - m.x) === dir && Math.abs(oc - ry) < 36 * o.S) hit({ dmg: 62, hs: 34, kb: 3, float: -5, type: 'ki', str: 'H', px: o.x - dir * 8, py: ry });
          }
          break;
        }
        case 'shadow':
          if (t === 6) {
            g.fx.vanishPuff(m);
            const away = Math.sign(o.x - me.x) || dir;
            m.x = clamp(o.x + away * 34 * o.S, -A() + 10, A() - 10); m.y = o.y; m.facing = -away; g.fx.vanishPuff(m);
          }
          m.cinePose = t < 6 ? 'charge' : t < 10 ? 'kickBW' : 'kickB';
          if (t === 12 && Math.abs(o.x - m.x) < 70 && Math.abs(o.y - m.y) < 60) hit({ dmg: 48, hs: 30, kb: 6, pop: -8, dir: m.facing, px: o.x, py: o.y - 40 * o.S });
          break;
        case 'gravity': {
          m.cinePose = 'blast';
          if (t >= 6 && t < 30 && !Q.hit && o.inv <= 0 && o.state !== 'cine' && Math.abs(o.x - m.x) < 340) { o.x += Math.sign(m.x - o.x) * 2.4; if (t % 3 === 0) g.fx.add({ x: o.x + rand(-20, 20), y: o.y - 38 * o.S + rand(-24, 24), vx: Math.sign(m.x - o.x) * 3, vy: 0, kind: 'line', life: 10, max: 10, size: 10, color: m.kiColor() }); }
          if (t === 30 && Math.abs(o.x - m.x) < 110 && Math.abs(o.y - m.y) < 80) hit({ dmg: 44, hs: 30, kb: 1, launch: -10, type: 'ki', dir: Math.sign(o.x - m.x) || dir, px: o.x, py: o.y - 38 * o.S });
          break;
        }
      }
      m.animate(g);
      for (let k = m.ghosts.length - 1; k >= 0; k--) { m.ghosts[k].a -= 0.05; if (m.ghosts[k].a <= 0) m.ghosts.splice(k, 1); }
      m.alpha = t < 6 ? t / 6 : t > Q.end - 8 ? Math.max(0, (Q.end - t) / 8) : 1;
      if (t >= Q.end) endAssist(g, i);
    }
  }
  function endAssist(g, i) { const Q = g.assists[i]; g.assists.splice(i, 1); const m = Q.f; m.state = 'idle'; m.alpha = 1; m.ghosts.length = 0; m.cinePose = null; }

  // ---------------- reflect ----------------
  V.reflectHit = function (g, att, def, h) {
    if (def.state !== 'reflect' || def.t > 20 || h.cine || h.unblockable) return false;
    if (h.type === 'melee') {
      if (def.facing !== (Math.sign(att.x - def.x) || def.facing)) return false;
      att.vx = -h.dir * 7; def.vx = h.dir * 1;
      if (att.state === 'attack') { att.setState('hit'); att.hitstun = 10; }
      g.fx.ring(def.x + def.facing * 14, def.y - 40 * def.S, '#bff4ff', 44); KF.sfx('block'); g.hitstop = Math.max(g.hitstop, 4);
      g.emit('reflect', { side: def.side, fighter: def.def.id, melee: true });
      return true;
    }
    return h.type === 'ki';
  };
  function reflectProjectiles(g) {
    for (let s = 0; s < 2; s++) {
      const f = g.f[s]; if (f.state !== 'reflect' || f.t > 20) continue;
      const c = f.center(); c.x += f.facing * 12;
      for (const q of g.projectiles) {
        if (q.owner.side === s) continue;
        if (Math.hypot(q.x - c.x, q.y - c.y) < 36 * f.S + q.r) {
          q.vx = -q.vx * 1.15; q.vy = -q.vy * 0.4; q.owner = f; q.color = f.kiColor(); q.life = 120;
          g.fx.ring(q.x, q.y, '#bff4ff', 26); KF.sfx('block');
          g.emit('reflect', { side: s, fighter: f.def.id });
        }
      }
    }
  }

  // ---------------- bench recovery / sparking ----------------
  function bench(g) {
    for (let s = 0; s < 2; s++) for (const m of g.team[s]) {
      if (m.hp <= 0) continue;
      if (m !== g.f[s]) { if (m.recHp > 0 && m.state !== 'assist') { const r = Math.min(m.recHp, 0.55); m.hp = Math.min(m.maxHp, m.hp + r); m.recHp -= r; m.redHp = m.hp; } }
      else if (m.recHp > 0 && !m.inCombo() && m.sparkT <= 0) m.recHp = Math.max(0, m.recHp - 0.03);
    }
  }
  function sparking(g) {
    for (const f of g.f) {
      if (f.sparkT <= 0) continue;
      if (!g.cine) f.sparkT--;
      if (f.recHp > 0 && f.hp > 0 && !f.inCombo()) { const r = Math.min(f.recHp, 0.45); f.hp = Math.min(f.maxHp, f.hp + r); f.recHp -= r; }
      if (g.time % 4 === 0) g.fx.add({ x: f.x + rand(-16, 16) * f.S, y: f.y - rand(10, 70) * f.S, vx: rand(-1, 1), vy: rand(-3, -1), kind: 'line', life: 10, max: 10, size: 8, color: '#bff4ff' });
      if (f.sparkT === 0) g.fx.tag(f, 'SPARKING OVER');
    }
  }

  // ---------------- KO / swap / stage break / drama ----------------
  V.onKO = function (g, loser, timeUp) {
    if (timeUp || !loser) return false;
    const s = loser.side, alive = g.team[s].filter((m) => m.hp > 0 && m !== loser);
    const last = g.lastHit, heavy = !!(last && last.def === loser && (last.h.super || last.h.cine || last.str === 'H' || last.str === 'X' || last.h.type === 'beam' || last.h.type === 'ki' || last.h.wb || last.h.slam || last.h.kd || (last.h.launch && last.h.dmg >= 40) || (loser.combo && loser.combo.hits >= 8)));
    const w = g.other(loser);
    g.emit('ko', { side: s, fighter: loser.def.id, by: w.def.id, heavy, super: !!(last && last.h.super), meteor: !!(last && last.h.move === 'METEOR') });
    if (g.teamMode && alive.length) {
      g.phase = 'swap'; g.phaseT = 0; g.swap = { side: s, t: 0, next: alive[0], dead: loser };
      if (g.clash) g.endClash(null);
      g.setBanner('K.O.', 70, '#ff3a3a', loser.def.name + ' IS DOWN', false);
      g.slow = 40; g.shake = 12; g.flashScreen = 10; KF.sfx('ko'); KF.buzz(150);
      V.maybeStageBreak(g, loser, heavy);
      return true;
    }
    const finalKO = !alive.length && (g.teamMode || (w.wins + 1 >= g.winsNeeded));
    if (finalKO && !g.dramaDone && !g.training && !g.opts.noDrama) {
      const r = KF.rivalry(w.def.id, loser.def.id);
      if (r && r.drama) { startDrama(g, w, loser, r); return true; }
    }
    if (!finalKO) V.maybeStageBreak(g, loser, heavy);
    return false;
  };
  V.afterKO = function (g, loser, w, timeUp) { if (timeUp) g.emit('timeUp', { winner: w ? w.side : -1 }); };
  V.maybeStageBreak = function (g, loser, heavy) {
    if (!heavy || g.stageBroken || g.training || g.stageBreak || !g.stage || g.opts.noStageBreak) return;
    if (Math.abs(loser.x) < KF.ARENA - 150) return;
    g.stageBreak = { t: 0, dir: Math.sign(loser.x) || 1, f: loser };
  };
  function updateStageBreak(g) {
    const S = g.stageBreak; if (!S) return;
    S.t++;
    const wx = S.dir * KF.ARENA;
    if (S.t < 26) {
      S.f.vx = S.dir * 6; g.shake = Math.max(g.shake, 6);
      if (S.t % 2 === 0) g.fx.add({ x: wx + rand(-10, 10), y: rand(-160, 0), vx: -S.dir * rand(1, 5), vy: rand(-6, -1), kind: 'dot', life: 40, max: 40, size: rand(3, 7), color: '#c8b8a0', grav: 0.3 });
    }
    if (S.t === 26) {
      g.flashScreen = 9; g.shake = 22; KF.sfx('boom'); KF.buzz(250);
      for (let i = 0; i < 30; i++) g.fx.add({ x: wx, y: rand(-200, 0), vx: -S.dir * rand(2, 9), vy: rand(-8, 2), kind: 'dot', life: 50, max: 50, size: rand(3, 9), color: i % 2 ? '#8a7a6a' : '#ffd9a0', grav: 0.3 });
      g.fx.ring(wx, -60, '#ffffff', 220);
      try { g.stage = KF.buildStage(g.stage.id, Math.min(2, window.devicePixelRatio || 1), true); } catch (e) { window.__kfErr && window.__kfErr('stage break: ' + e.message); }
      g.stageBroken = true;
      if (KF.scenery) try { KF.scenery.blast(g, wx * 0.85, 2.6); } catch (e) { /* visual only */ }
      g.setBanner('STAGE BREAK!', 80, '#ffb04a', null, true);
      g.emit('stageBreak', { stage: g.stage.id });
      if (g.swap) g.swap.reset = true;
    }
    if (S.t >= 70) g.stageBreak = null;
  }
  function updateSwap(g) {
    const W = g.swap; if (!W) return;
    W.t++;
    if (W.t === 70 || (W.t > 70 && !W.done && !g.stageBreak)) {
      if (g.stageBreak) return;
      W.done = true;
      const dead = W.dead, next = W.next, s = W.side, o = g.f[1 - s];
      g.leavers.push({ f: dead, t: 0, vx: 0, vy: 0, dead: true });
      Object.assign(next, { state: 'air', t: 0, alpha: 1, combo: null, beam: null, hitstun: 0, blockstun: 0, inv: 30, noCombo: false, cinePose: null, spin: 0, floaty: 0, vx: 0, vy: 3, flying: false });
      next.ghosts.length = 0; next.pendingShots = [];
      next.ki = Math.max(next.ki, dead.ki); next.ki2 = dead.ki2 || 0; next.breakerUsed = false; next.wins = dead.wins;
      if (W.reset) { o.x = s ? -120 : 120; o.y = 0; o.vx = 0; o.setState(o.idleState()); next.x = s ? 120 : -120; }
      else next.x = clamp(o.x + (s ? 1 : -1) * 190, -A() + 40, A() - 40);
      next.y = -170; next.facing = s ? -1 : 1; next.cur = Object.assign({}, KF.POSES.fall);
      g.f[s] = next;
      if (next.input.route) next.input.route = [];
      g.setBanner(next.def.name, 50, next.kiColor(), 'ENTERS THE FIGHT', true);
      KF.sfx('announce'); g.fx.ring(next.x, -120, next.kiColor(), 60);
      g._camInit = false; g.camSnap = 20;
      g.emit('memberIn', { side: s, fighter: next.def.id });
    }
    if (W.done && W.t >= 110 && !g.f[W.side].airborne) {
      g.swap = null; g.phase = 'fight'; g.phaseT = 0;
      for (const f of g.f) if (f.state !== 'ko') { f.setState(f.idleState()); }
      g.setBanner('FIGHT!', 35, '#ff5a3a', null, true);
    }
    if (W.t > 400) { g.swap = null; g.phase = 'fight'; } // safety
  }
  function startDrama(g, w, l, r) {
    g.phase = 'drama'; g.phaseT = 0;
    if (g.clash) g.endClash(null);
    const lose = r.drama[l.def.id], win = r.drama[w.def.id];
    g.drama = { w, l, t: 0, name: r.name, lines: [{ who: l, text: lose ? lose[0] : '...' }, { who: w, text: win ? win[1] : 'It ends here.' }] };
    for (const f of [w, l]) { f.beam = null; f.setState('cine'); f.vx = f.vy = 0; }
    w.cinePose = 'guard'; l.cinePose = 'hit'; w.inv = 999; l.y = Math.min(l.y, -20);
    w.faceTo(l); l.faceTo(w);
    g.projectiles.length = 0; g.assists.length = 0;
    g.camFocus = { def: l, t: 0 };
    g.flashScreen = 14; g.shake = 10; KF.sfx('heavy'); KF.buzz(120);
  }
  function updateDrama(g) {
    const D = g.drama, w = D.w, l = D.l; D.t++;
    const t = D.t;
    l.y = lerp(l.y, -50, 0.05);
    if (t > 30 && t < 200) for (const inp of g.opts.inputs) if (inp.isHuman && (inp.consume('P') || inp.consume('K'))) { D.t = 200; break; }
    if (t === 210) { g.fx.vanishPuff(w); w.x = clamp(l.x - (Math.sign(l.x - w.x) || 1) * 110, -A(), A()); w.y = l.y - 10; w.faceTo(l); w.cinePose = 'beamStart'; g.fx.vanishPuff(w); KF.sfx('beamcharge'); }
    if (t > 210 && t < 250 && t % 2 === 0) { g.fx.chargeParticles(w, true); g.fx.beamCharge(w); g.shake = Math.max(g.shake, 2); }
    if (t === 250) { w.cinePose = 'beamFire'; l.cinePose = 'launch'; g.flashScreen = 18; g.shake = 20; KF.sfx('beam'); KF.sfx('boom'); KF.buzz(250); g.fx.ring(l.x, l.y - 38 * l.S, '#ffffff', 220); g.fx.ring(l.x, l.y - 38 * l.S, w.kiColor(), 160); D.beam = true; }
    if (t > 250) { l.x = clamp(l.x + w.facing * 6, -A() - 100, A() + 100); l.y -= 1.5; l.spin = (l.spin || 0) + 0.3; l.cur.rot = l.spin; }
    for (const f of [w, l]) { for (let i = f.ghosts.length - 1; i >= 0; i--) { f.ghosts[i].a -= 0.06; if (f.ghosts[i].a <= 0) f.ghosts.splice(i, 1); } f.animate(g); }
    if (t >= 292) {
      g.drama = null; g.camFocus = null; w.inv = 0; w.cinePose = null; w.setState(w.idleState());
      l.cinePose = null; l.flying = false; l.setState('launch'); l.vx = w.facing * 5; l.vy = -4; l.x = clamp(l.x, -A(), A());
      g.dramaDone = true; g.phase = 'fight';
      g.endRound(l, false);
      g.setBanner('DRAMATIC FINISH', 120, '#ffd23a', D.name);
      g.emit('drama', { winner: w.def.id, loser: l.def.id, side: w.side });
    }
    frameTail(g);
  }

  // ---------------- rush grab ----------------
  V.startRush = function (g, a, o) {
    g.rush = { a, d: o, t: 0 };
    a.setState('rush'); o.setState('grabbed'); o.beam = null; a.beam = null;
    a.vx = a.vy = o.vx = o.vy = 0; a.cinePose = 'straight';
    a.x = o.x - a.facing * 24 * (a.S + o.S) / 2; a.y = o.y;
    if (o.input.buf) { o.input.buf.P = 0; o.input.buf.K = 0; o.input.buf.B = 0; }
    g.camFocus = { def: o, t: 0 };
    g.fx.sparkStr(o.x, o.y - 40 * o.S, a.kiColor(), 'M'); KF.sfx('heavy'); KF.buzz(40); g.shake = Math.max(g.shake, 5);
    g.setBanner('RUSH GRAB!', 30, '#ffd23a', null, true);
    g.emit('rush', { side: a.side, fighter: a.def.id });
  };
  function updateRush(g) {
    const R = g.rush, a = R.a, d = R.d; R.t++;
    const t = R.t;
    for (const inp of g.opts.inputs) inp.update && inp.update(g);
    const end = () => { g.rush = null; g.camFocus = null; };
    if (t >= 6 && t <= 20 && !R.hitStarted) {
      const I = d.input;
      if (I.consume('P') || I.consume('K') || I.consume('B')) {
        a.vx = -a.facing * 6; d.vx = a.facing * 6; a.setState(a.idleState()); d.setState(d.idleState()); a.inv = d.inv = 14;
        g.fx.ring((a.x + d.x) / 2, d.y - 40 * d.S, '#ffffff', 90); KF.sfx('block'); g.shake = 8;
        g.setBanner('RUSH BREAK!', 40, '#9fe6ff', null, true);
        g.emit('rushBreak', { side: d.side, fighter: d.def.id });
        end(); frameTail(g); return;
      }
    }
    const S = (a.S + d.S) / 2;
    if (t === 22 || t === 30 || t === 38) {
      R.hitStarted = true;
      const n = (t - 22) / 8, side = n % 2 ? 1 : -1;
      g.fx.vanishPuff(a);
      a.x = d.x + side * 28 * S; a.y = d.y; a.facing = -side; a.cinePose = ['jab', 'kickA', 'elbow'][n]; a.anim = g.time;
      g.applyHit(a, d, { dmg: 22, cine: true, str: 'M', type: 'melee', dir: a.facing, move: 'RUSH', px: d.x, py: d.y - 40 * d.S });
      if (d.combo) d.combo.rush = true;
      d.cinePose = n % 2 ? 'launch' : 'hit';
      if (d.hp <= 0) { d.setState('launch'); d.vy = -5; d.vx = a.facing * 4; a.setState(a.idleState()); end(); if (!g.training) g.endRound(d, false); frameTail(g); return; }
    }
    if (t === 46) {
      a.x = d.x - a.facing * 26 * S; a.cinePose = 'upper';
      d.setState('hit');
      g.applyHit(a, d, { dmg: 40, hs: 30, kb: 1.5, launch: -12, type: 'melee', dir: a.facing, str: 'H', stop: 9, jug: 2, move: 'RUSH', unblockable: true, px: d.x, py: d.y - 40 * d.S });
      a.setState('attack'); a.move = 'launch'; a.t = KF.MOVES.launch.s + KF.MOVES.launch.a; a.hitDone = true;
      end();
    }
    for (const f of [a, d]) { f.animate(g); for (let i = f.ghosts.length - 1; i >= 0; i--) { f.ghosts[i].a -= 0.06; if (f.ghosts[i].a <= 0) f.ghosts.splice(i, 1); } }
    frameTail(g);
  }

  // ---------------- star shards / wishes ----------------
  V.onComboEnd = function (g, att, L) {
    g.emit('combo', Object.assign({ side: att.side }, L));
    if (g.training && !g.opts.shardsInTraining) return;
    let n = 0;
    if (L.hits >= 10) n = 1;
    if (L.hits >= 18 || L.grade === 'LEGENDARY') n = 2;
    if (L.meteor) n = Math.max(n, 2);
    const s = att.side;
    if (!n || g.wishUsed[s] || L.broken) return;
    g.shards[s] = Math.min(7, g.shards[s] + n);
    g.shardFlash = { side: s, n, t: 90 };
    g.emit('shard', { side: s, n, total: g.shards[s] });
    if (g.shards[s] >= 7) g.wishPending = s;
  };
  function startWish(g, s) {
    if (g.wish || g.wishUsed[s]) return;
    const human = !!(g.opts.inputs[s] && g.opts.inputs[s].isHuman);
    g.wish = { side: s, t: 0, human };
    KF.sfx('announce'); g.flashScreen = 8;
    g.emit('wishReady', { side: s });
    if (human && g.onWish) g.onWish(s, V.wishOptions(g, s));
  }
  V.wishOptions = function (g, s) { return { revive: g.team[s].some((m) => m.hp <= 0), heal: true, ki: true }; };
  V.autoWish = function (g, s) {
    if (g.team[s].some((m) => m.hp <= 0)) return 'revive';
    return V.hpRatio(g, s) < 0.55 ? 'heal' : 'ki';
  };
  function updateWish(g) {
    const W = g.wish; W.t++;
    // a real player in front of the wish box can take up to 30s; headless / KF.debug.freeze tests have no one to click, so auto-grant like the CPU
    const uiWait = W.human && g.onWish && !(KF.ui && KF.ui.frozen);
    if ((!uiWait && W.t >= 50) || (uiWait && W.t > 1800)) V.grantWish(g, W.side, V.autoWish(g, W.side));
    for (const inp of g.opts.inputs) inp.endFrame && inp.endFrame(true);
  }
  V.grantWish = function (g, s, choice) {
    if (!g.wish) return;
    const T = g.team[s];
    if (choice === 'revive' && !T.some((m) => m.hp <= 0)) choice = 'heal';
    if (choice === 'revive') { for (const m of T) if (m.hp <= 0) { m.hp = m.redHp = Math.round(m.maxHp * 0.6); m.recHp = 0; m.state = 'idle'; m.alpha = 1; break; } }
    else if (choice === 'heal') { for (const m of T) if (m.hp > 0) { m.hp = m.redHp = m.maxHp; m.recHp = 0; } }
    else { g.f[s].ki = 100; g.f[s].ki2 = 100; }
    g.wish = null; g.wishUsed[s] = true; g.shards[s] = 0;
    const f = g.f[s];
    g.fx.ring(f.x, f.y - 38 * f.S, '#ffd86a', 160); g.fx.ring(f.x, f.y - 38 * f.S, '#ffffff', 110); g.flashScreen = 12; KF.sfx('transform');
    g.setBanner('WISH GRANTED', 70, '#ffd86a', { revive: 'A FALLEN ALLY RETURNS', heal: 'FULL HEALTH RESTORED', ki: 'KI AND METEOR GAUGE FULL' }[choice], true);
    g.emit('wish', { side: s, choice });
  };

  // ---------------- meteor super ----------------
  V.cineFade = function (Q) { const end = Q.meteor ? 250 : 140; return Q.t > end - 10 ? Math.max(0, (end - Q.t) / 10) : 1; };
  V.updateMeteor = function (g, Q) {
    const a = Q.att, d = Q.def, t = Q.t, S = (a.S + d.S) / 2;
    d.spin = 0; a.cur.rot = 0;
    for (const f of [a, d]) { for (let i = f.ghosts.length - 1; i >= 0; i--) { f.ghosts[i].a -= 0.06; if (f.ghosts[i].a <= 0) f.ghosts.splice(i, 1); } f.animate(g); }
    if (t < 100) { d.y = lerp(d.y, -70, 0.06); d.x = clamp(d.x, -A() + 60, A() - 60); }
    if (t >= 16 && t < 96 && (t - 16) % 8 === 0) {
      const n = (t - 16) / 8, sideSign = n % 2 ? 1 : -1, high = n % 3 === 2;
      a.x = d.x + sideSign * 30 * S; a.y = d.y + (high ? -26 : 4); a.facing = -sideSign;
      a.cinePose = ['jab', 'kickB', 'straight', 'airK2', 'elbow', 'smash'][n % 6]; a.anim = g.time;
      g.fx.vanishPuff(a); a.ghosts.push({ x: a.x - a.facing * 26, y: a.y, a: 0.22, cur: Object.assign({}, a.cur), facing: a.facing });
      g.applyHit(a, d, { dmg: 18, cine: true, super: true, str: n % 2 ? 'H' : 'M', type: 'melee', dir: a.facing, px: (a.x + d.x) / 2, py: d.y - 38 * d.S, move: 'METEOR' });
      d.cinePose = n % 2 ? 'launch' : 'hit'; g.hitstop = 2;
    }
    if (t === 100) { a.x = d.x - a.facing * 26 * S; a.y = d.y + 6; a.cinePose = 'upper'; d.cinePose = 'launch'; g.applyHit(a, d, { dmg: 20, cine: true, super: true, str: 'H', type: 'melee', dir: a.facing, move: 'METEOR' }); g.flashScreen = 8; g.shake = 10; KF.sfx('heavy'); }
    if (t > 100 && t < 180) { d.y = lerp(d.y, -330, 0.09); d.cinePose = 'launch'; if (t % 3 === 0) g.fx.add({ x: d.x + rand(-6, 6), y: d.y + 10, vx: 0, vy: 4, kind: 'line', life: 10, max: 10, size: 16, color: '#ffffff' }); }
    if (t === 128) { g.fx.vanishPuff(a); a.x = d.x - a.facing * 10; a.y = d.y - 110; a.cinePose = 'beamStart'; g.fx.vanishPuff(a); Q.orb = { x: a.x, y: a.y - 46 * a.S, r: 4 }; KF.sfx('beamcharge'); }
    if (t > 128 && t < 180) {
      a.x = lerp(a.x, d.x - a.facing * 10, 0.2); a.y = lerp(a.y, d.y - 110, 0.2);
      Q.orb.x = a.x; Q.orb.y = a.y - 46 * a.S - Q.orb.r * 0.6; Q.orb.r = Math.min(64, Q.orb.r + 1.3);
      if (t % 2 === 0) { const an = Math.random() * 6.28, rr = Q.orb.r + rand(20, 50); g.fx.add({ x: Q.orb.x + Math.cos(an) * rr, y: Q.orb.y + Math.sin(an) * rr, vx: -Math.cos(an) * rr / 9, vy: -Math.sin(an) * rr / 9, kind: 'dot', life: 9, max: 9, size: 2.5, color: a.kiColor() }); }
      g.shake = Math.max(g.shake, 2 + (t - 128) / 20);
    }
    if (t === 180) { a.cinePose = 'hammer'; KF.sfx('beam'); g.shake = 12; Q.fall = true; }
    if (Q.fall && Q.orb) {
      Q.orb.x = lerp(Q.orb.x, d.x, 0.35); Q.orb.y = Math.min(Q.orb.y + 16, d.y - 30 * d.S);
      if (t >= 186) { d.y = Math.min(0, d.y + 14); Q.orb.y = d.y - 30 * d.S; d.cinePose = 'launch'; }
      if (t === 186) g.applyHit(a, d, { dmg: 40, cine: true, super: true, str: 'H', type: 'beam', dir: a.facing, move: 'METEOR' });
      if (d.y >= 0 && !Q.boom) {
        Q.boom = t; Q.orb = null; Q.fall = false; d.y = 0;
        g.applyHit(a, d, { dmg: 230, cine: true, super: true, str: 'X', type: 'beam', dir: a.facing, px: d.x, py: -20, move: 'METEOR' });
        g.hitstop = 0; g.flashScreen = 22; g.shake = 26; KF.sfx('boom'); KF.sfx('ko'); KF.buzz(260);
        g.fx.crater(d.x); g.fx.ring(d.x, -20, '#ffffff', 260); g.fx.ring(d.x, -20, a.kiColor(), 200); g.fx.ring(d.x, -10, '#ffd9a0', 140);
        for (let i = 0; i < 24; i++) g.fx.add({ x: d.x + rand(-40, 40), y: -4, vx: rand(-7, 7), vy: rand(-11, -3), kind: 'dot', life: 46, max: 46, size: rand(3, 6), color: '#a89070', grav: 0.35 });
      }
    }
    if (Q.boom) { a.y = lerp(a.y, 0, 0.15); a.x = lerp(a.x, d.x - a.facing * 130, 0.12); a.cinePose = 'guard'; if (t % 3 === 0) g.fx.dust(d.x + rand(-50, 50), 0, 2); }
    if (t >= 250 || (Q.boom && t - Q.boom > 40)) {
      a.beam = null; a.inv = 10; a.y = 0; a.flying = false; a.setState('idle'); a.cinePose = null;
      d.flying = false; d.setState('launch'); d.vx = a.facing * 5; d.vy = -7; d.spin = 0; d.noCombo = false; d.cinePose = null;
      g.cine = null; g.camSnap = 40;
      if (d.combo) d.combo.meteor = true;
      g.emit('meteor', { side: a.side, fighter: a.def.id });
      if (d.hp <= 0 && !g.training) g.endRound(d, false);
    }
  };

  // ---------------- drawing ----------------
  const iconCache = new Map();
  V.icon = function (def, pal, form) {
    const k = def.id + ':' + (pal || 0) + ':' + (form || 0);
    let c = iconCache.get(k);
    // v3.9.2: icons are shown up to 64 css px (shop, collection), so render 44-unit layouts at 64/44 x devicePixelRatio, and redraw an
    // icon that was cached before the Blender sprite / HD frames loaded (it used to keep the old code-drawn figure for good)
    if (!c || (c._lo && c._gen !== KF.spriteGen)) { try { c = KF.renderPortrait(def, form || 0, 44, 44, { zoom: 1.25, footY: (17 + 56.4 * def.scale * 1.25) / 44, dx: -4 * def.scale, pal: pal || 0, dpr: 64 / 44 * Math.min(3, Math.max(1, devicePixelRatio || 1)) }); } catch (e) { c = document.createElement('canvas'); } iconCache.set(k, c); }
    return c;
  };
  V.drawWorldBack = function (g, ctx) {
    for (const f of g.f) if (f.sparkT > 0 && f.alpha !== 0) { f.anim = g.time; KF.drawAura(ctx, f, '#9fe8ff', 1.05 + Math.sin(g.time * 0.3) * 0.05); }
    for (const Q of g.assists) if (Q.f.alpha > 0.2) { Q.f.anim = g.time; KF.drawAura(ctx, Q.f, Q.f.kiColor(), 0.45 * Q.f.alpha); }
  };
  V.drawWorld = function (g, ctx) {
    for (const L of g.leavers) { const f = L.f; if (f.alpha <= 0) continue; f.anim = g.time; KF.drawFighter(ctx, f); }
    for (const Q of g.assists) {
      const m = Q.f;
      for (const gh of m.ghosts) { ctx.globalAlpha = gh.a; KF.drawFighter(ctx, { def: m.def, form: m.form, pal: m.pal, costume: m.costume, cur: gh.cur, x: gh.x, y: gh.y, facing: gh.facing, flash: 1, anim: g.time, alpha: gh.a }); ctx.globalAlpha = 1; }
      if (m.alpha > 0) { m.anim = g.time; KF.drawFighter(ctx, m); }
      if (Q.type === 'barrier' && Q.t >= 4 && Q.t <= 40 && !Q.hurt) {
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = KF.rgba(m.kiColor(), 0.7); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(m.x, m.y - 38 * m.S, 60 + Math.sin(g.time * 0.5) * 3, 0, 6.3); ctx.stroke();
        KF.drawGlow(ctx, m.kiColor(), m.x, m.y - 38 * m.S, 70, 0.35); ctx.globalCompositeOperation = 'source-over';
      }
      if (Q.rail && Q.rail.t < 14) {
        const k = 1 - Q.rail.t / 14, x0 = Q.rail.x, y0 = Q.rail.y, x1 = x0 + m.facing * 760;
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = KF.rgba(m.kiColor(), 0.5 * k); ctx.lineWidth = 18 * k; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${0.9 * k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0);
        for (let x = 30; x <= 760; x += 30) ctx.lineTo(x0 + m.facing * x, y0 + rand(-7, 7) * k);
        ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      }
    }
    for (const f of g.f) if (f.state === 'reflect' && f.t <= 20) {
      const c = f.center(), k = 1 - f.t / 22;
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(190,244,255,${0.85 * k})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x + f.facing * 6, c.y, 30 * f.S, f.facing > 0 ? -1.2 : Math.PI - 1.2, f.facing > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    const Q = g.cine;
    if (Q && Q.orb) {
      const o = Q.orb, col = Q.att.kiColor();
      ctx.globalCompositeOperation = 'lighter';
      KF.drawGlow(ctx, col, o.x, o.y, o.r * 2.6, 1); KF.drawGlow(ctx, '#ffffff', o.x, o.y, o.r * 1.3, 0.8);
      ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 0.62, 0, 6.3); ctx.fill();
      ctx.strokeStyle = KF.rgba(col, 0.8); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * (0.9 + Math.sin(g.time * 0.5) * 0.06), 0, 6.3); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    const B = g.stageBreak;
    if (B && B.t < 40) {
      const wx = B.dir * KF.ARENA, k = Math.min(1, B.t / 20);
      ctx.strokeStyle = `rgba(255,240,210,${0.9 * (1 - Math.max(0, B.t - 26) / 14)})`; ctx.lineWidth = 2.2;
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.33; let x = wx, y = -70; ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 5; j++) { x += -B.dir * Math.abs(Math.cos(a)) * 14 * k + rand(-3, 3); y += Math.sin(a) * 18 * k + rand(-3, 3); ctx.lineTo(x, y); } ctx.stroke(); }
    }
  };
  function bubble(ctx, text, x, y, color, vw) {
    ctx.font = '800 12px system-ui, sans-serif';
    const words = String(text).split(' '), lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > 190 && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18, h = lines.length * 15 + 10;
    const bx = clamp(x - w / 2, 8, vw - w - 8), by = Math.max(84, y - h - 10);
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.strokeStyle = color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(bx + 8, by); ctx.arcTo(bx + w, by, bx + w, by + h, 8); ctx.arcTo(bx + w, by + h, bx, by + h, 8);
    ctx.lineTo(clamp(x + 6, bx + 14, bx + w - 8), by + h); ctx.lineTo(clamp(x, bx + 8, bx + w - 8), by + h + 9); ctx.lineTo(clamp(x - 6, bx + 6, bx + w - 14), by + h);
    ctx.arcTo(bx, by + h, bx, by, 8); ctx.arcTo(bx, by, bx + w, by, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#140c16'; ctx.textAlign = 'left';
    lines.forEach((l, i) => ctx.fillText(l, bx + 9, by + 18 + i * 15));
  }
  function toScreen(g, x, y) { const cam = g.cam, z = cam.zoomFx || cam.zoom; return { x: g.vw / 2 + (x - cam.x) * z, y: g.vh / 2 + (y - cam.y) * z }; }
  function star(ctx, x, y, r, fill) {
    ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#140c16'; ctx.stroke();
  }
  V.star = star;
  V.drawOverlay = function (g, ctx, vw, vh) {
    const bw = Math.min(330, vw * 0.36), bh = 13, top = 10, pad = Math.max(10, KF.safeLeft || 0);
    for (const f of g.f) {
      const right = f.side === 1, x0 = right ? vw - pad - bw : pad, s = f.side;
      // recoverable (blue) health
      if (f.recHp > 0.5 && f.hp > 0) {
        const fr = f.hp / f.maxHp, rr = Math.min(1 - fr, f.recHp / f.maxHp);
        ctx.fillStyle = 'rgba(90,200,255,0.8)';
        ctx.fillRect(right ? x0 + bw - bw * (fr + rr) : x0 + bw * fr, top, bw * rr, bh);
      }
      // meteor gauge under the ki bar
      const kw = bw * 0.62, ky = top + bh + 20 + 10, kx = right ? x0 + bw - kw : x0;
      if (f.ki >= 100 || f.ki2 > 0) {
        ctx.fillStyle = 'rgba(10,6,16,0.75)'; ctx.fillRect(kx - 1, ky - 1, kw + 2, 5);
        const k2 = (f.ki2 || 0) / 100, full = k2 >= 1;
        ctx.fillStyle = full ? (g.time % 16 < 8 ? '#ffffff' : '#ffd23a') : '#e0a020'; ctx.fillRect(right ? kx + kw - kw * k2 : kx, ky, kw * k2, 3);
        if (full && !KF.v34) { ctx.font = '900 8px system-ui, sans-serif'; ctx.textAlign = right ? 'right' : 'left'; ctx.fillStyle = '#ffd23a'; ctx.fillText('METEOR READY', right ? kx - 6 : kx + kw + 6, ky + 4); }
      }
      // bench icons, assist cooldown, star shards, sparking
      let ix = right ? vw - pad - 13 : pad + 13; const iy = 72;
      if (g.teamMode) {
        const list = V.benchList(g, s);
        list.forEach((m, i) => {
          const cx = ix, cy = iy;
          ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, 11, 0, 6.3); ctx.fillStyle = 'rgba(10,6,16,0.8)'; ctx.fill(); ctx.clip();
          if (m.hp > 0) ctx.drawImage(V.icon(m.def, m.pal, 0), cx - 15, cy - 13, 30, 30);
          ctx.restore();
          const hr = Math.max(0, m.hp / m.maxHp);
          ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.arc(cx, cy, 12, 0, 6.3); ctx.stroke();
          if (m.hp > 0) { ctx.strokeStyle = hr < 0.3 ? '#ffb04a' : '#7dff5a'; ctx.beginPath(); ctx.arc(cx, cy, 12, -Math.PI / 2, -Math.PI / 2 + hr * 6.283); ctx.stroke(); }
          const cd = g.assistCd[s][m.slot] / V.ASSIST_CD;
          if (m.hp > 0 && cd > 0) { ctx.fillStyle = 'rgba(10,6,16,0.6)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 11, -Math.PI / 2, -Math.PI / 2 + Math.min(1, cd) * 6.283); ctx.closePath(); ctx.fill(); }
          if (m.hp <= 0) { ctx.strokeStyle = '#ff3a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 6, cy - 6); ctx.lineTo(cx + 6, cy + 6); ctx.moveTo(cx + 6, cy - 6); ctx.lineTo(cx - 6, cy + 6); ctx.stroke(); }
          ctx.font = '900 7px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.fillText('A' + (i + 1), cx, cy + 20);
          ix += right ? -28 : 28;
        });
      }
      const SF = g.shardFlash;
      if (SF && SF.side === s && SF.t > 0) {
        SF.t--; ctx.globalAlpha = Math.min(1, SF.t / 20);
        KF.outlineText(ctx, '+' + SF.n + ' STAR SHARD' + (SF.n > 1 ? 'S' : ''), right ? ix - 50 : ix + 50, iy + 24 - (90 - SF.t) * 0.1, 11, '#ffd86a', right ? 'right' : 'left');
        ctx.globalAlpha = 1;
      }
      if (g.shards[s] > 0 && !g.wishUsed[s]) {
        star(ctx, ix, iy, 7, '#ffd86a');
        ctx.font = '900 10px system-ui, sans-serif'; ctx.textAlign = right ? 'right' : 'left'; ctx.fillStyle = '#ffe9a8';
        ctx.fillText(g.shards[s] + '/7', right ? ix - 10 : ix + 10, iy + 4);
        ix += right ? -40 : 40;
      }
      if (f.sparkT > 0) { ctx.font = '900 9px system-ui, sans-serif'; ctx.textAlign = right ? 'right' : 'left'; ctx.fillStyle = g.time % 20 < 12 ? '#bff4ff' : '#ffffff'; ctx.fillText('SPARKING ' + Math.ceil(f.sparkT / 60) + 's', ix, iy + 4); }
    }
    // mission / mode objective
    if (g.opts.objective) {
      ctx.font = '800 11px system-ui, sans-serif'; const t = g.opts.objective + (g.objectiveDone ? '  ✓' : '');
      const w = ctx.measureText(t).width + 18;
      ctx.fillStyle = g.objectiveDone ? 'rgba(40,140,60,0.85)' : 'rgba(10,6,16,0.75)'; ctx.fillRect(vw / 2 - w / 2, 72, w, 18);
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText(t, vw / 2, 85);
    }
    // intro speech
    if (g.phase === 'intro' && g.introLines) {
      const t = g.phaseT;
      const sp = t >= 10 && t < 78 ? 0 : t >= 80 && t < 148 ? 1 : -1;
      if (sp >= 0 && g.introLines[sp]) { const f = g.f[sp], p = toScreen(g, f.x, f.y - 92 * f.S * ((KF.CAM && KF.CAM.drawK) || 1)); bubble(ctx, g.introLines[sp], p.x, p.y, f.kiColor(), vw); }
      if (g.rivalName && t < 150) { ctx.globalAlpha = Math.min(1, t / 10); KF.outlineText(ctx, 'RIVALS · ' + g.rivalName.toUpperCase(), vw / 2, vh * 0.25, 13, '#ffd23a', 'center', true); ctx.globalAlpha = 1; }
      if (t < g.introLen - 30) { ctx.font = '700 9px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.textAlign = 'center'; ctx.fillText('P / K: skip', vw / 2, vh - Math.max(KF.badgeInset || 0, 20) - 4); }
    }
    // dramatic finish letterbox + dialogue
    const D = g.drama;
    if (D) {
      const k = Math.min(1, D.t / 12), bar = vh * 0.11 * k;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, vw, bar); ctx.fillRect(0, vh - bar, vw, bar);
      KF.outlineText(ctx, 'DRAMATIC FINISH', Math.max(14, KF.safeLeft || 0), bar - 10, 14, '#ffd23a', 'left', true);
      const line = D.t >= 20 && D.t < 118 ? D.lines[0] : D.t >= 118 && D.t < 205 ? D.lines[1] : null;
      if (line) {
        const bwid = Math.min(520, vw - 60), bx = vw / 2 - bwid / 2, by = Math.max(bar + 10, 50);
        ctx.fillStyle = 'rgba(10,6,16,0.82)'; ctx.fillRect(bx, by, bwid, 46);
        ctx.fillStyle = line.who.kiColor(); ctx.fillRect(bx, by, 4, 46);
        ctx.font = '900 11px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = line.who.kiColor(); ctx.fillText(line.who.def.name, bx + 12, by + 16);
        ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
        const shown = String(line.text).slice(0, Math.floor((D.t - (D.t < 118 ? 20 : 118)) * 1.2));
        ctx.fillText(shown, bx + 12, by + 35);
      }
      if (D.t > 30 && D.t < 200) { ctx.font = '700 9px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.textAlign = 'center'; ctx.fillText('P: skip', vw / 2, vh - bar + 34); }
    }
    // rush break prompt for a human victim
    if (g.rush && g.rush.t >= 4 && g.rush.t <= 20 && g.rush.d.input.isHuman) {
      const p = toScreen(g, g.rush.d.x, g.rush.d.y - 100 * g.rush.d.S);
      if (g.time % 6 < 4) KF.outlineText(ctx, 'BREAK! P / K', p.x, Math.max(96, p.y), 18, '#9fe6ff', 'center', true);
    }
    // wish
    if (g.wish) {
      ctx.fillStyle = 'rgba(6,2,14,0.6)'; ctx.fillRect(0, 0, vw, vh);
      const cx = vw / 2, cy = vh * 0.36;
      for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + i * 6.283 / 7 + g.time * 0.01; star(ctx, cx + Math.cos(a) * 46, cy + Math.sin(a) * 46, 9, '#ffd86a'); }
      KF.drawGlow(ctx, '#ffd86a', cx, cy, 80, 0.5);
      KF.outlineText(ctx, (g.wish.side ? (g.opts.mode === 'cpu' || g.opts.mode === 'run' ? 'CPU' : 'P2') : 'P1') + ' GATHERED 7 STAR SHARDS', cx, cy + 82, 16, '#ffe9a8', 'center', true);
      if (!g.wish.human) KF.outlineText(ctx, 'MAKING A WISH…', cx, cy + 104, 12, '#ffffff', 'center');
    }
  };
})();
