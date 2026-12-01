// Match engine: rounds, hits, projectiles, beam clashes, camera, effects and HUD.
'use strict';
(function () {
  const { clamp, lerp, rand } = KF;

  // ---------------- particles / effects ----------------
  class FX {
    constructor(g) { this.g = g; this.p = []; this.texts = []; }
    add(o) { if (this.p.length > 380) this.p.shift(); this.p.push(Object.assign({ vx: 0, vy: 0, life: 20, max: 20, size: 3, grav: 0, kind: 'dot', color: '#fff' }, o)); }
    spark(x, y, color, heavy) {
      this.add({ x, y, kind: 'flash', life: heavy ? 10 : 7, max: heavy ? 10 : 7, size: heavy ? 26 : 16, color });
      const n = heavy ? 12 : 7;
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = rand(2, heavy ? 8 : 5); this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, kind: 'line', life: 12, max: 12, size: rand(4, 9), color }); }
    }
    blockSpark(x, y) { this.add({ x, y, kind: 'ring', life: 10, max: 10, size: 14, color: '#9fe6ff' }); for (let i = 0; i < 5; i++) { const a = rand(-1, 1) + (Math.random() < 0.5 ? 0 : 3.14); this.add({ x, y, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, kind: 'line', life: 8, max: 8, size: 5, color: '#cff4ff' }); } }
    dust(x, y, n) { for (let i = 0; i < n; i++) this.add({ x: x + rand(-10, 10), y: y - 2, vx: rand(-2.5, 2.5), vy: rand(-1.8, -0.3), kind: 'dust', life: 26, max: 26, size: rand(4, 8), color: '#d8c8b0' }); }
    muzzle(x, y, color) { this.add({ x, y, kind: 'glow', life: 8, max: 8, size: 18, color }); }
    ring(x, y, color, size) { this.add({ x, y, kind: 'ring', life: 22, max: 22, size, color }); this.add({ x, y, kind: 'glow', life: 16, max: 16, size: size * 0.8, color }); }
    chargeParticles(f, big) {
      const c = f.kiColor();
      for (let i = 0; i < (big ? 3 : 2); i++) this.add({ x: f.x + rand(-18, 18) * f.S, y: f.y - rand(0, 20), vx: rand(-0.3, 0.3), vy: rand(-4, -2), kind: 'line', life: 18, max: 18, size: rand(5, 10), color: c });
      if (!f.flying && Math.random() < 0.5) this.add({ x: f.x + rand(-30, 30), y: f.y - 1, vx: rand(-1, 1) * 2, vy: rand(-2, -0.5), kind: 'dot', life: 22, max: 22, size: 2, color: '#bba98f', grav: 0.08 });
    }
    beamCharge(f) {
      const h = f.handPos(), c = f.kiColor();
      const a = Math.random() * 6.28, r = rand(18, 32);
      this.add({ x: h.x - f.facing * 6 + Math.cos(a) * r, y: h.y + 6 + Math.sin(a) * r, vx: -Math.cos(a) * r / 10, vy: -Math.sin(a) * r / 10, kind: 'dot', life: 10, max: 10, size: 2.2, color: c });
    }
    vanishPuff(f) { for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; this.add({ x: f.x, y: f.y - 36 * f.S, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, kind: 'line', life: 10, max: 10, size: 7, color: '#ffffff' }); } this.add({ x: f.x, y: f.y - 36 * f.S, kind: 'ring', life: 10, max: 10, size: 30, color: '#ffffff' }); }
    sparkStr(x, y, color, str) {
      const big = str === 'H' || str === 'X', mid = str === 'M';
      const sz = big ? 34 : mid ? 22 : 15;
      this.add({ x, y, kind: 'flash', life: big ? 12 : 8, max: big ? 12 : 8, size: sz, color });
      this.add({ x, y, kind: 'ring', life: big ? 14 : 9, max: big ? 14 : 9, size: sz * 1.1, color: '#ffffff' });
      const n = big ? 16 : mid ? 10 : 6;
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = rand(2, big ? 10 : 6); this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, kind: 'line', life: 12, max: 12, size: rand(5, big ? 14 : 9), color }); }
    }
    wallBounce(x, y) { this.add({ x, y, kind: 'ring', life: 16, max: 16, size: 46, color: '#ffffff' }); for (let i = 0; i < 10; i++) this.add({ x, y: y + rand(-40, 40), vx: rand(-3, 3), vy: rand(-2, 2), kind: 'line', life: 14, max: 14, size: 10, color: '#ffe8a0' }); }
    crater(x) { this.dust(x, 0, 16); this.add({ x, y: -2, kind: 'ring', life: 18, max: 18, size: 60, color: '#ffd9a0' }); for (let i = 0; i < 10; i++) this.add({ x: x + rand(-20, 20), y: -2, vx: rand(-4, 4), vy: rand(-7, -2), kind: 'dot', life: 30, max: 30, size: 3, color: '#a89070', grav: 0.35 }); }
    tag(f, text) { this.texts.push({ x: f.x, y: f.y - 70 * f.S, text, life: 36, color: '#ffffff', size: 10 }); }
    noKi(f) { if (f.input.isHuman) this.texts.push({ x: f.x, y: f.y - 90 * f.S, text: 'NEED KI', life: 40, color: '#9fd8ff', size: 11 }); }
    announceSmall(f, text, color) { this.texts.push({ x: f.x, y: f.y - 96 * f.S, text, life: 70, color: color || f.kiColor(), size: 13, follow: f }); }
    update() {
      for (let i = this.p.length - 1; i >= 0; i--) { const q = this.p[i]; q.x += q.vx; q.y += q.vy; q.vy += q.grav; if (q.kind === 'dust') { q.vx *= 0.93; q.vy *= 0.93; } if (--q.life <= 0) this.p.splice(i, 1); }
      for (let i = this.texts.length - 1; i >= 0; i--) { const q = this.texts[i]; if (q.follow) { q.x = q.follow.x; q.y = q.follow.y - 96 * q.follow.S; } q.y -= 0.25; if (--q.life <= 0) this.texts.splice(i, 1); }
    }
    draw(ctx) {
      ctx.globalCompositeOperation = 'lighter';
      for (const q of this.p) {
        const k = q.life / q.max;
        if (q.kind === 'dust') continue;
        if (q.kind === 'glow') KF.drawGlow(ctx, q.color, q.x, q.y, q.size * (1.2 - k * 0.2), k);
        else if (q.kind === 'flash') {
          const s = q.size * (1.3 - k * 0.6);
          KF.drawGlow(ctx, q.color, q.x, q.y, s * 1.6, k);
          ctx.fillStyle = `rgba(255,255,255,${k})`;
          ctx.beginPath();
          for (let i = 0; i < 8; i++) { const a = i * 0.785 + q.x, r = i % 2 ? s * 0.25 : s; ctx.lineTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r); }
          ctx.closePath(); ctx.fill();
        } else if (q.kind === 'line') {
          const n = Math.hypot(q.vx, q.vy) || 1;
          ctx.strokeStyle = KF.rgba(q.color, k); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx / n * q.size, q.y - q.vy / n * q.size); ctx.stroke();
        } else if (q.kind === 'ring') {
          ctx.strokeStyle = KF.rgba(q.color, k); ctx.lineWidth = 3 * k + 0.5;
          ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (1.1 - k), 0, 6.3); ctx.stroke();
        } else { ctx.fillStyle = KF.rgba(q.color, k); ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size); }
      }
      ctx.globalCompositeOperation = 'source-over';
      for (const q of this.p) if (q.kind === 'dust') { const k = q.life / q.max; ctx.fillStyle = `rgba(220,205,180,${k * 0.55})`; ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (1.6 - k), 0, 6.3); ctx.fill(); }
    }
  }

  // ---------------- game ----------------
  class Game {
    constructor(opts) {
      this.opts = opts; // {p1, p2, inputs:[i1,i2], stage, mode, difficulty}
      KF.v3.initTeams(this, opts); // sets this.team, this.f (active pair), assists, shards…
      this.stage = KF.buildStage(opts.stage, Math.min(2, window.devicePixelRatio || 1));
      this.fx = new FX(this);
      this.cam = { x: 0, y: -60, zoom: 1, groundY: -60 };
      this.round = 0; this.time = 0; this.winsNeeded = this.teamMode ? 1 : (opts.rounds || KF.settings.rounds || 2);
      this.projectiles = []; this.clash = null;
      this.hitstop = 0; this.shake = 0; this.flashScreen = 0; this.slow = 0;
      this.banner = null; this.comboText = [null, null];
      this.result = null; this.paused = false;
      this.training = opts.mode === 'training' || !!opts.training;
      this.gradeText = [null, null]; this.lastCombo = null; this.cine = null; this.vanishHold = null; this.superFlash = 0; this.kick = 0; this.camSnap = 0; this.camPunch = 0;
      this.dummyMode = 'stand'; this.infiniteKi = false; this.comboLog = [];
      this.newRound();
    }
    other(f) { return this.f[1 - f.side]; }
    newRound() {
      this.round++;
      KF.v3.resetSides(this);
      this.projectiles.length = 0; this.clash = null;
      this.timer = this.training || this.opts.time === Infinity ? Infinity : (this.opts.time || KF.settings.time || 99) * 60;
      this.cine = null; this.vanishHold = null; this.gradeText = [null, null]; this.comboText = [null, null];
      this.phase = 'intro'; this.phaseT = 0;
      const final = this.f[0].wins === this.winsNeeded - 1 && this.f[1].wins === this.winsNeeded - 1;
      if (this.training) { this.setBanner('TRAINING', 60, '#7ff0ff'); this.phaseT = 60; }
      else if (this.winsNeeded === 1 && this.round === 1) this.setBanner((this.opts.teams || []).some((t) => t && t.length > 1) ? 'TEAM BATTLE' : 'ONE ROUND', 80);
      else this.setBanner(final ? 'FINAL ROUND' : 'ROUND ' + this.round, 80);
      KF.v3.setupIntro(this);
      KF.sfx('announce');
    }
    setBanner(text, life, color, sub, small) { this.banner = { text, life, max: life, color: color || '#ffe14a', sub, small }; }

    step() {
      this.time++;
      if (this.banner && --this.banner.life <= 0) this.banner = null;
      if (this.flashScreen > 0) this.flashScreen--;
      if (this.superFlash > 0) this.superFlash--;
      if (this.kick > 0) this.kick *= 0.85;
      if (this.camPunch > 0) { this.camPunch *= 0.9; if (this.camPunch < 0.003) this.camPunch = 0; }
      this.shake *= 0.86; if (this.shake < 0.3) this.shake = 0;
      this.phaseT++;
      if (this.phase === 'intro') {
        if (this.phaseT === (this.introLen || 100) - 20) { this.setBanner('FIGHT!', 45, '#ff5a3a'); KF.sfx('announce'); }
        if (this.phaseT >= (this.introLen || 100)) { this.phase = 'fight'; for (const f of this.f) f.setState('idle'); }
      }
      if (KF.v3.preStep(this)) return;
      if (this.hitstop > 0) { this.hitstop--; for (const f of this.f) if (f.flash > 0 && this.hitstop % 2 === 0) f.flash--; this.fx.update(); this.updateCamera(); for (const f of this.f) f.jitter = f.inCombo() || f.state === 'cine' ? (this.hitstop % 2 ? 1 : -1) * Math.min(3, this.hitstop * 0.4) : 0; for (const inp of this.opts.inputs) inp.endFrame && inp.endFrame(true); return; }
      for (const f of this.f) f.jitter = 0;
      if (this.cine) { this.updateCine(); this.fx.update(); this.updateCamera(); for (const inp of this.opts.inputs) inp.endFrame && inp.endFrame(); return; }
      if (this.slow > 0) { this.slow--; if (this.slow % 3 !== 0) { this.updateCamera(); return; } }
      for (const inp of this.opts.inputs) inp.update && inp.update(this);
      for (const f of this.f) f.update(this);
      this.pushApart();
      this.updateProjectiles();
      this.updateBeams();
      KF.v3.midStep(this);
      this.trackCombos();
      if (this.training) this.trainingStep();
      this.fx.update();
      this.updateCamera();
      for (const inp of this.opts.inputs) inp.endFrame && inp.endFrame();
      if (this.phase === 'fight') {
        if (this.timer > 0 && !this.clash) this.timer--;
        if (this.timer <= 0) this.endRound(null, true);
      } else if (this.phase === 'ko') {
        const done = this.f.every((f) => f.state === 'ko' || f.state === 'win' || (f.state !== 'launch' && f.state !== 'hit' && !f.airborne)) ;
        if (this.phaseT === 70 || (this.phaseT > 70 && done && !this.winPosed)) {
          this.winPosed = true;
          const w = this.roundWinner;
          if (w) { w.setState('win'); w.flying = false; this.setBanner((w.side === 0 ? (this.opts.mode === 'cpu' ? 'YOU WIN' : 'P1 WINS') : (this.opts.mode === 'cpu' ? 'CPU WINS' : 'P2 WINS')), 110, '#ffe14a', w.def.name); }
          else this.setBanner('DRAW', 110);
        }
        if (this.phaseT > 200) {
          const w = this.roundWinner;
          if (w && w.wins >= this.winsNeeded) { this.phase = 'over'; this.result = { winner: w }; this.onMatchEnd && this.onMatchEnd(this.result); }
          else if (!w && (this.f[0].wins >= this.winsNeeded || this.f[1].wins >= this.winsNeeded)) { this.phase = 'over'; this.result = { winner: null }; this.onMatchEnd && this.onMatchEnd(this.result); }
          else this.newRound();
        }
      }
    }
    endRound(loser, timeUp) {
      if (this.phase !== 'fight') return;
      if (this.training) { if (loser) loser.hp = 1; return; }
      if (KF.v3.onKO(this, loser, timeUp)) return;
      this.phase = 'ko'; this.phaseT = 0; this.winPosed = false;
      if (this.clash) this.endClash(null);
      let w = null;
      if (loser) w = this.other(loser);
      else if (timeUp) { const a = KF.v3.hpRatio(this, 0), b = KF.v3.hpRatio(this, 1); w = a > b ? this.f[0] : b > a ? this.f[1] : null; }
      if (w) w.wins++; else { this.f[0].wins++; this.f[1].wins++; }
      this.roundWinner = w;
      KF.v3.afterKO(this, loser, w, timeUp);
      if (timeUp) { this.setBanner('TIME', 70, '#ffffff'); for (const f of this.f) if (f.canAct() || f.state === 'charge') f.setState(f.idleState()); }
      else { this.setBanner('K.O.', 90, '#ff3a3a'); this.slow = 60; this.shake = 14; this.camPunch = Math.max(this.camPunch || 0, 0.12); this.flashScreen = 12; KF.sfx('ko'); KF.buzz(200); }
    }

    // ---- hits ----
    applyHit(att, def, h) {
      if (!h.cine && (def.inv > 0 || def.state === 'ko' || def.state === 'vanish' || def.state === 'down' || def.state === 'tech' || def.state === 'burst' || def.state === 'cine' || this.phase === 'over')) return null;
      if (this.phase !== 'fight' && this.phase !== 'ko') return null;
      if (att.noCombo) return null;
      if (KF.v3.reflectHit(this, att, def, h)) return 'blocked';
      const facingAtt = def.facing === Math.sign(att.x - def.x || -def.facing) || h.type !== 'melee';
      const blocked = !h.cine && def.state === 'block' && facingAtt && !h.unblockable;
      const px = h.px != null ? h.px : def.x, py = h.py != null ? h.py : def.y - 40 * def.S;
      if (blocked) {
        const chip = h.type === 'melee' ? 0 : h.dmg * 0.18;
        def.hp = Math.max(1, def.hp - chip);
        def.blockstun = Math.round(8 + (h.hs || 14) * 0.45);
        def.vx = h.dir * Math.min(h.kb, 5) * 0.7;
        def.addKi(1.5);
        this.fx.blockSpark(px, py); KF.sfx('block');
        this.hitstop = Math.max(this.hitstop, 3);
        return 'blocked';
      }
      // ---- combo bookkeeping ----
      let C = def.combo;
      if (!C || !(def.inCombo() || def.state === 'cine' || def.state === 'grabbed' || this.vanishHold === def)) {
        if (C) this.endCombo(def);
        C = def.combo = { by: att, hits: 0, dmg: 0, jp: 0, launched: false, gb: false, wb: false, sd: 0, vanish: 0, super: false, hold: false, route: [], t0: this.time };
      }
      const juggled = def.state === 'launch' || (def.airborne && !def.flying && def.state === 'hit');
      if (juggled && !h.cine) {
        C.jp += h.jug || 1;
        if (C.jp > att.jugMax()) { // juggle limit: the defender techs out
          def.setState('tech'); def.inv = 20; def.vx = -h.dir * 3; def.vy = -4; def.spin = 0;
          this.fx.tag(def, 'TECH'); this.fx.ring(def.x, def.y - 36 * def.S, '#ffffff', 40); KF.sfx('vanish');
          this.endCombo(def);
          return 'tech';
        }
      }
      const scale = h.move === 'METEOR' ? Math.max(0.85, 1 - 0.015 * C.hits) : h.super ? Math.max(0.6, 1 - 0.04 * C.hits) : Math.max(0.35, 1 - 0.075 * C.hits);
      const defMult = 1 + (def.formMult - 1) * 0.35;
      let dmg = 0.85 * h.dmg * att.def.power * att.formMult * scale / (def.def.defense * defMult) * (h.bonus || 1) * (att.sparkT > 0 ? 1.12 : 1) * (att.dmgMul || 1) / (def.defMul || 1);
      if (this.training) dmg = Math.min(dmg, Math.max(0, def.hp - 1));
      def.hp = Math.max(0, def.hp - dmg);
      def.recHp = Math.min(def.maxHp - def.hp, (def.recHp || 0) + dmg * 0.4);
      this.lastHit = { att, def, h, str: h.str || (h.heavy || h.type === 'beam' ? 'H' : 'L') };
      C.hits++; C.dmg += dmg; C.route.push(h.move || h.type);
      if (h.super) C.super = true;
      def.flash = 2;
      def.addKi(1.2);
      if (def.beam && def.beam.phase === 'start') def.beam = null; // interrupted
      if (def.state === 'beam' && !def.beam) def.setState('idle');
      def.floaty = 0;
      const ko = def.hp <= 0 && !this.training;
      const wasAir = def.airborne;
      const decay = Math.max(0.5, 1 - 0.03 * C.hits);
      const str = h.str || (h.heavy || h.type === 'beam' ? 'H' : 'L');
      if (!h.cine) {
        def.vx = h.dir * h.kb;
        const toLaunch = (vy) => { def.flying = false; def.y = Math.min(def.y, -1); def.vy = vy; def.setState('launch'); def.spin = 0; };
        if (h.launch) { toLaunch(C.launched ? -7.5 : h.launch); C.launched = true; def.vx = h.dir * 1.2; }
        else if (h.slam) {
          if (!C.gb) { C.gb = true; def.flying = false; def.y = -1; def.vy = -9.8; def.vx = h.dir * 1.2; def.setState('launch'); def.spin = 0; this.fx.crater(def.x); this.fx.tag(def, 'GROUND BOUNCE'); this.shake = Math.max(this.shake, 9); }
          else toLaunch(-4);
        }
        else if (h.spike && (wasAir || juggled)) { toLaunch(h.spike); def.vx = h.dir * 1.5; def.gbPending = !C.gb; if (!C.gb) C.gb = true; }
        else if (h.wb) { toLaunch(wasAir ? -4.5 : -3.5); def.vx = h.dir * h.kb; if (!C.wb) { C.wb = true; def.wbT = 45; def.wbFrom = def.x; } }
        else if (h.pop) { toLaunch(h.pop); def.vx = h.dir * 2.5; }
        else if (h.kd || ko) { toLaunch(ko ? Math.min(-6, h.float || -6) : (h.lift || -4)); def.vx = h.dir * Math.max(h.kb, ko ? 7 : 4); }
        else if (h.type === 'ki' && C.hits > 1) { toLaunch(att.C.blastFloat ? -6 : -5); def.vx = h.dir * 1.6; } // ki cancel pops the foe up for a chase
        else if (juggled || (wasAir && !def.flying && h.float)) {
          const fl = h.float || (h.type === 'ki' ? (att.C.blastFloat ? -4 : -2.6) : -3);
          toLaunch(fl); def.vx = h.dir * Math.min(h.kb, 2);
        } else {
          def.setState('hit'); def.hitstun = Math.round((h.hs || 14) * decay);
          if (def.flying) { def.vy = (h.float || 0) * 0.3; }
        }
        if (h.type === 'melee' && att.y < -1 && def.state === 'launch' && !h.spike && !h.wb) { // keep air combos close and level
          def.vx = h.dir * Math.min(Math.abs(def.vx), 2.2);
        }
      }
      // ---- effects ----
      const color = att.kiColor();
      this.fx.sparkStr(px, py, color, ko || h.type === 'beam' ? 'H' : str);
      const stop = h.stop || (str === 'H' ? 10 : str === 'M' ? 7 : 4);
      this.hitstop = Math.max(this.hitstop, ko ? 18 : stop);
      if (str === 'H' || ko || h.type === 'beam') { this.shake = Math.max(this.shake, h.type === 'beam' ? 12 : 7); this.kick = Math.max(this.kick, 0.07); KF.buzz(h.type === 'beam' ? 90 : 35); }
      def.sq = str === 'H' || ko ? 0.15 : str === 'M' ? 0.1 : 0.06;
      KF.sfx(str === 'H' || ko ? 'heavy' : 'hit', str);
      att.addKi(2);
      if (C.hits >= 2) this.comboText[att.side] = { n: C.hits, dmg: Math.round(C.dmg), life: 90, pop: 6 };
      if (ko && !this.cine) this.endRound(def, false);
      return 'hit';
    }
    // combo is over once the defender is back in neutral (or knocked down)
    trackCombos() {
      for (const def of this.f) {
        const C = def.combo; if (!C) continue;
        const att = this.other(def);
        const alive = def.inCombo() || def.state === 'cine' || def.state === 'grabbed' || this.vanishHold === def || att.state === 'super' || att.state === 'vanish' ||
          (att.state === 'sdash' && C.sd > 0) || (C.hold && att.state === 'beam' && att.beam && !att.beam.hit);
        if (!alive) this.endCombo(def);
      }
    }
    endCombo(def, broken) {
      const C = def.combo; if (!C) return;
      def.combo = null;
      const att = this.other(def);
      const hits = C.hits, dmg = Math.round(C.dmg);
      let grade = null;
      if (!broken) {
        if (C.super || hits >= 15 || dmg >= 450) grade = 'LEGENDARY';
        else if (hits >= 11 || dmg >= 330) grade = 'AWESOME';
        else if (hits >= 7 || dmg >= 200) grade = 'GREAT';
        else if (hits >= 4) grade = 'GOOD';
      }
      if (hits >= 2) {
        this.gradeText[att.side] = { grade, n: hits, dmg, life: grade ? 110 : 60, broken };
        if (grade === 'LEGENDARY') { KF.sfx('announce'); }
      }
      this.comboText[att.side] = null;
      this.lastCombo = { by: att.side, hits, dmg, grade, route: C.route.slice(-24), broken, gb: C.gb, wb: C.wb, sd: C.sd, vanish: C.vanish, meteor: !!C.meteor, rush: !!C.rush, superHit: !!C.super, tagged: !!C.tagged, assisted: !!C.assisted, fighter: att.def.id, victim: def.def.id };
      KF.v3.onComboEnd(this, att, this.lastCombo);
      if (this.training && def.side === 1) this.refillT = 50;
      this.onCombo && this.onCombo(this.lastCombo);
    }
    trainingStep() {
      if (this.refillT > 0 && --this.refillT === 0) { for (const f of this.f) { if (!f.combo && !f.inCombo()) { f.hp = f.maxHp; f.redHp = f.maxHp; } } this.f[1].breakerUsed = false; this.f[0].breakerUsed = false; }
      const d = this.f[1];
      if (d.hp < d.maxHp && !d.combo && !d.inCombo() && !this.refillT) this.refillT = 50;
      if (this.infiniteKi) { this.f[0].ki = 100; if (this.opts.fillKi2 && !this.cine) this.f[0].ki2 = 100; }
      if (this.sparkUsed && this.sparkUsed[0] && this.f[0].sparkT <= 0) { this._sparkRe = (this._sparkRe || 0) + 1; if (this._sparkRe > 300) { this.sparkUsed[0] = false; this._sparkRe = 0; } }
    }
    resetPositions() {
      for (const f of this.f) { const w = f.wins, x = f.side ? 120 : -120; f.reset(x); f.wins = w; f.setState('idle'); }
      this.projectiles.length = 0; this.cine = null; this.vanishHold = null; this.clash = null; this.gradeText = [null, null]; this.comboText = [null, null];
      this._camInit = false;
    }
    // ---- level 3 super cinematic ----
    startCinematic(att, def, meteor) {
      if (!def.combo || !(def.inCombo())) { if (def.combo) this.endCombo(def); def.combo = { by: att, hits: 0, dmg: 0, jp: 0, launched: false, gb: false, wb: false, sd: 0, vanish: 0, super: true, hold: true, route: [], t0: this.time }; }
      def.combo.super = true; if (meteor) def.combo.meteor = true;
      if (def.beam) def.beam = null;
      this.cine = { att, def, t: 0, cx: (att.x + def.x) / 2, cy: Math.min(def.y, -40), meteor: !!meteor };
      this.emit(meteor ? 'meteorStart' : 'superStart', { side: att.side, fighter: att.def.id });
      att.setState('cine'); def.setState('cine'); att.inv = 999; def.flying = false; att.ghosts.length = 0; def.ghosts.length = 0;
      def.cinePose = 'hit'; att.cinePose = 'jab';
      def.y = Math.min(def.y, -30); def.vx = def.vy = att.vx = att.vy = 0;
      this.hitstop = 0; this.flashScreen = 10; this.shake = 8; KF.sfx('heavy'); KF.buzz(60);
      this.applyHit(att, def, { dmg: 30, cine: true, super: true, str: 'H', stop: 0, type: 'melee', dir: att.facing, move: 'super' });
    }
    updateCine() {
      const Q = this.cine, a = Q.att, d = Q.def;
      Q.t++;
      if (Q.meteor) return KF.v3.updateMeteor(this, Q);
      const S = (a.S + d.S) / 2;
      // the victim hangs in the air, pushed up slowly
      d.y = lerp(d.y, -70, 0.06); d.x = clamp(d.x, -KF.ARENA + 60, KF.ARENA - 60);
      d.spin = 0; a.cur.rot = 0;
      for (const f of this.f) { for (let i = f.ghosts.length - 1; i >= 0; i--) { f.ghosts[i].a -= 0.06; if (f.ghosts[i].a <= 0) f.ghosts.splice(i, 1); } f.animate(this); }
      if (Q.t >= 16 && Q.t < 78) {
        const k = (Q.t - 16) % 10;
        if (k === 0) {
          const n = ((Q.t - 16) / 10) | 0, sideSign = n % 2 ? 1 : -1, high = n % 3 === 2;
          a.x = d.x + sideSign * 30 * S; a.y = d.y + (high ? -26 : 4); a.facing = -sideSign;
          a.cinePose = ['jab', 'kickB', 'straight', 'airK2', 'elbow', 'smash'][n % 6]; a.anim = this.time;
          this.fx.vanishPuff(a); a.ghosts.push({ x: a.x - a.facing * 26, y: a.y, a: 0.22, cur: Object.assign({}, a.cur), facing: a.facing });
          const p = { x: (a.x + d.x) / 2, y: d.y - 38 * d.S };
          this.applyHit(a, d, { dmg: 26, cine: true, super: true, str: n % 2 ? 'H' : 'M', type: 'melee', dir: a.facing, px: p.x, py: p.y, move: 'super' });
          d.cinePose = n % 2 ? 'launch' : 'hit'; d.x += a.facing * 6;
          this.hitstop = 3;
        }
      } else if (Q.t === 78) {
        a.x = d.x - (d.x >= 0 ? 1 : -1) * 120; a.y = Math.min(-20, d.y + 10); a.facing = d.x >= a.x ? 1 : -1; a.cinePose = 'beamStart';
        this.fx.vanishPuff(a); d.cinePose = 'launch';
      } else if (Q.t > 78 && Q.t < 106) {
        if (Q.t % 2 === 0) { this.fx.chargeParticles(a, true); this.fx.beamCharge(a); this.fx.beamCharge(a); }
        this.shake = Math.max(this.shake, 2);
      } else if (Q.t === 106) {
        a.cinePose = 'beamFire';
        a.beam = { phase: 'fire', t: 0, len: 0, hit: true, color: a.kiColor(), core: a.def.ki.core, ox: a.x + a.facing * 24 * a.S, oy: a.y - 40 * a.S, ang: 0, owner: a, bonus: 1, cine: true, w: 2.2 };
        a.beam.ang = Math.atan2(d.y - 38 * d.S - a.beam.oy, d.x - a.beam.ox);
        KF.sfx('beam'); this.flashScreen = 14; this.shake = 16; KF.buzz(150);
      } else if (Q.t > 106 && Q.t < 140) {
        a.beam.len = Math.min(900, a.beam.len + 40);
        if (Q.t === 112) {
          this.applyHit(a, d, { dmg: 150, cine: true, super: true, str: 'X', type: 'beam', dir: a.facing, px: d.x, py: d.y - 38 * d.S, move: 'super' });
          this.hitstop = 0; this.flashScreen = 12; this.fx.ring(d.x, d.y - 38 * d.S, '#ffffff', 160);
        }
        if (Q.t > 112 && Q.t % 4 === 0) this.fx.sparkStr(d.x + rand(-14, 14), d.y - 38 * d.S + rand(-14, 14), a.kiColor(), 'M');
        this.shake = Math.max(this.shake, 6);
        d.x += a.facing * 1.4; d.y -= 0.6;
      } else if (Q.t >= 140) {
        a.beam = null; a.inv = 10; a.setState(a.idleState()); a.cinePose = null;
        if (a.y < -1) { a.flying = true; a.setState('fly'); }
        d.flying = false; d.setState('launch'); d.vx = a.facing * 7; d.vy = -6; d.spin = 0; d.noCombo = false;
        this.cine = null; this.camSnap = 40; // snap the camera for the flight and the landing so nobody sits under DASH
        if (d.hp <= 0 && !this.training) { d.combo && (d.combo.super = true); this.endRound(d, false); }
      }
    }
    pushApart() {
      const [a, b] = this.f;
      if (a.state === 'vanish' || b.state === 'vanish' || a.state === 'sdash' || b.state === 'sdash' || a.state === 'burst' || b.state === 'burst' || a.state === 'down' || b.state === 'down' || a.state === 'ko' || b.state === 'ko') return;
      const minD = 11 * a.S + 11 * b.S, dx = b.x - a.x;
      if (Math.abs(dx) < minD && Math.abs(a.y - b.y) < 55) {
        const push = (minD - Math.abs(dx)) / 2, s = dx === 0 ? (a.side ? -1 : 1) : Math.sign(dx);
        a.x -= s * push; b.x += s * push;
        const A = KF.ARENA;
        if (a.x < -A || a.x > A) { const o = clamp(a.x, -A, A) - a.x; a.x += o; b.x += o; }
        if (b.x < -A || b.x > A) { const o = clamp(b.x, -A, A) - b.x; b.x += o; a.x += o; }
      }
      // keep both on camera
      const maxSep = 760;
      if (Math.abs(b.x - a.x) > maxSep) { const mid = (a.x + b.x) / 2, s = Math.sign(b.x - a.x); a.x = mid - s * maxSep / 2; b.x = mid + s * maxSep / 2; }
    }
    updateProjectiles() {
      const P = this.projectiles;
      for (let i = P.length - 1; i >= 0; i--) {
        const q = P[i]; if (!q) continue; // v3.4: a KO / tag / cinematic inside applyHit can clear the list mid-loop
        q.x += q.vx; q.y += q.vy; q.t++;
        if (--q.life <= 0 || q.y > 4 || Math.abs(q.x) > KF.ARENA + 200) { if (q.y > 4) this.fx.dust(q.x, 0, 3); P.splice(i, 1); continue; }
        const tgt = this.other(q.owner);
        // blast vs blast
        let gone = false;
        for (let j = P.length - 1; j >= 0; j--) {
          const r = P[j]; if (r === q || r.owner === q.owner) continue;
          if (Math.hypot(r.x - q.x, r.y - q.y) < q.r + r.r) { this.fx.spark((q.x + r.x) / 2, (q.y + r.y) / 2, q.color, false); P.splice(Math.max(i, j), 1); P.splice(Math.min(i, j), 1); i--; gone = true; break; }
        }
        if (gone) continue;
        const hb = tgt.hurtbox();
        if (q.x + q.r > hb.x && q.x - q.r < hb.x + hb.w && q.y + q.r > hb.y && q.y - q.r < hb.y + hb.h) {
          const res = this.applyHit(q.owner, tgt, { dmg: q.dmg / q.owner.def.power / q.owner.formMult, hs: 14, kb: q.kind === 'boulder' ? 5 : 3, type: 'ki', dir: Math.sign(q.vx) || 1, px: q.x, py: q.y, heavy: q.kind === 'boulder', str: q.kind === 'boulder' ? 'M' : 'L', stop: 3, jug: 1, move: 'KI' });
          if (res) { this.fx.add({ x: q.x, y: q.y, kind: 'glow', life: 10, max: 10, size: 24, color: q.color }); P.splice(i, 1); }
        }
      }
    }
    updateBeams() {
      const [a, b] = this.f;
      const fa = a.beam && a.beam.phase === 'fire', fb = b.beam && b.beam.phase === 'fire';
      if (this.clash) { this.updateClash(); return; }
      if (fa && fb) {
        // beams meet? closest distance between the two segments
        const A0 = { x: a.beam.ox, y: a.beam.oy }, A1 = a.beamHead(), B0 = { x: b.beam.ox, y: b.beam.oy }, B1 = b.beamHead();
        const d = segDist(A0, A1, B0, B1);
        if (d.dist < 20) { this.startClash(a, b, d.p); return; }
      }
      for (const f of this.f) {
        const B = f.beam; if (!B || B.phase !== 'fire') continue;
        const o = this.other(f), H = f.beamHead(), O = { x: B.ox, y: B.oy };
        // eat ki blasts
        for (let i = this.projectiles.length - 1; i >= 0; i--) { const q = this.projectiles[i]; if (q.owner !== f && pointSegDist(q, O, H) < 14 + q.r) { this.fx.spark(q.x, q.y, B.color, false); this.projectiles.splice(i, 1); } }
        const hb = o.hurtbox();
        const c = { x: clamp(H.x, hb.x, hb.x + hb.w), y: clamp(H.y, hb.y, hb.y + hb.h) };
        const touching = pointSegDist(c, O, H) < 13;
        // counter beam: the target was already charging its own beam, so fire it now and clash
        const near = pointSegDist(c, O, H) < 60;
        if (near && o.beam && o.beam.phase === 'start' && o.beam.t >= 8 && o.state === 'beam' && !B.bonusHit) {
          const OB = o.beam; OB.phase = 'fire'; OB.t = 0; OB.len = 0;
          OB.ox = o.x + o.facing * 24 * o.S; OB.oy = o.y - 40 * o.S; OB.ang = Math.atan2(O.y - OB.oy, O.x - OB.ox);
          KF.sfx('beam');
          this.startClash(f, o, { x: OB.ox + Math.cos(B.ang + Math.PI) * 30, y: OB.oy + Math.sin(B.ang + Math.PI) * 30 });
          return;
        }
        if (touching) {
          if ((o.state === 'block' || o.state === 'reflect') && !B.bonusHit && o.facing === Math.sign(f.x - o.x || 1)) {
            o.blockstun = 8; o.vx = Math.cos(B.ang) * 2.4; o.hp = Math.max(1, o.hp - 0.9 * f.def.power * f.formMult);
            if (this.time % 4 === 0) this.fx.blockSpark(c.x, c.y);
            B.len = Math.hypot(c.x - O.x, c.y - O.y);
          } else if (!B.hit) {
            B.hit = true;
            this.applyHit(f, o, { dmg: 170 * (B.bonus || 1), hs: 30, kb: 8, kd: true, type: 'beam', move: 'BEAM', str: 'H', stop: 12, jug: 3, dir: Math.cos(B.ang) >= 0 ? 1 : -1, px: c.x, py: c.y, heavy: true, unblockable: B.bonusHit });
          }
        }
      }
    }
    startClash(a, b, p) {
      const A0 = { x: a.beam.ox, y: a.beam.oy }, B0 = { x: b.beam.ox, y: b.beam.oy };
      const tot = Math.hypot(B0.x - A0.x, B0.y - A0.y) || 1;
      let t = Math.hypot(p.x - A0.x, p.y - A0.y) / tot;
      this.clash = { a, b, t: clamp(t, 0.3, 0.7), timer: 0, A0, B0, pa: 0, pb: 0 };
      a.beam.phase = 'clash'; b.beam.phase = 'clash';
      this.setBanner('BEAM CLASH!', 34, '#ffffff'); // v3.7: short banner (the tug bar already says MASH!) so it doesn't hide an airborne fighter / the clash orb
      KF.sfx('clash'); this.shake = 8; this.flashScreen = 6; KF.buzz(60);
      for (const f of [a, b]) f.input.clashStart && f.input.clashStart();
    }
    updateClash() {
      const C = this.clash, { a, b } = C;
      C.timer++;
      if (!a.beam || !b.beam || a.state !== 'beam' || b.state !== 'beam') { this.endClash(a.beam ? a : b.beam ? b : null); return; }
      a.beam.t = 0; b.beam.t = 0; a.inv = Math.max(a.inv, 2); b.inv = Math.max(b.inv, 2);
      const pw = (f) => (0.0125 + 0.004 * f.form) * (0.85 + f.def.power * 0.15);
      const ma = a.input.mashCount(), mb = b.input.mashCount();
      C.pa += ma; C.pb += mb;
      C.t += ma * pw(a) - mb * pw(b);
      C.t += Math.sin(C.timer * 0.07) * 0.0008;
      if (C.timer < 70) C.t = clamp(C.t, 0.14, 0.86); // v3.7: every struggle lasts at least ~1.2 s, even when the beams met close to one fighter
      if (C.timer % 9 === 0) KF.sfx('clash');
      this.shake = Math.max(this.shake, 2.5);
      const P = { x: lerp(C.A0.x, C.B0.x, C.t), y: lerp(C.A0.y, C.B0.y, C.t) };
      C.p = P;
      a.beam.len = Math.hypot(P.x - a.beam.ox, P.y - a.beam.oy); a.beam.ang = Math.atan2(P.y - a.beam.oy, P.x - a.beam.ox);
      b.beam.len = Math.hypot(P.x - b.beam.ox, P.y - b.beam.oy); b.beam.ang = Math.atan2(P.y - b.beam.oy, P.x - b.beam.ox);
      if (this.time % 2 === 0) { const c = Math.random() < 0.5 ? a.beam.color : b.beam.color, an = Math.random() * 6.28, s = rand(2, 7); this.fx.add({ x: P.x, y: P.y, vx: Math.cos(an) * s, vy: Math.sin(an) * s, kind: 'line', life: 14, max: 14, size: 10, color: c }); }
      if (C.t >= 0.9) this.endClash(a);
      else if (C.t <= 0.1) this.endClash(b);
      else if (C.timer > 360) this.endClash(C.t > 0.5 ? a : C.t < 0.5 ? b : null);
    }
    endClash(winner) {
      const C = this.clash; if (!C) return;
      this.clash = null;
      for (const f of [C.a, C.b]) f.input.clashEnd && f.input.clashEnd();
      if (!winner) { // both explode
        for (const f of [C.a, C.b]) { if (f.beam) { f.beam = null; } if (f.state === 'beam') f.setState(f.idleState()); }
        if (C.p) { this.fx.ring(C.p.x, C.p.y, '#ffffff', 140); this.fx.spark(C.p.x, C.p.y, '#ffffff', true); }
        this.shake = 14; this.flashScreen = 10; KF.sfx('boom');
        return;
      }
      const loser = winner === C.a ? C.b : C.a;
      if (loser.beam) loser.beam = null;
      if (loser.state === 'beam') { loser.setState('hit'); loser.hitstun = 40; }
      if (winner.beam) { winner.beam.phase = 'fire'; winner.beam.t = 20; winner.beam.bonus = 1.45; winner.beam.bonusHit = true; winner.beam.hit = false; }
      if (C.p) this.fx.ring(C.p.x, C.p.y, winner.beam ? winner.beam.color : '#fff', 110);
      this.shake = 12; this.flashScreen = 8; KF.sfx('boom');
      this.setBanner(winner.side === 0 ? (this.opts.mode === 'cpu' ? 'YOU WIN THE CLASH!' : 'P1 WINS THE CLASH!') : (this.opts.mode === 'cpu' ? 'CPU WINS THE CLASH!' : 'P2 WINS THE CLASH!'), 55, '#ffe14a');
    }

    // ---- camera ----
    // Keep both fighters inside the rectangle the touch buttons, joystick, HUD and (in training) the toolbar leave clear.
    clearRect() {
      const vw = this.vw, vh = this.vh, two = this.opts.mode === '2p';
      const clearL = two ? 110 : Math.max(130, (KF.padClearL || 130)) + (KF.safeLeft || 0);
      const clearR = two ? vw - 110 : (KF.padClearR || vw - 270 - (KF.safeRight || 0));
      // training toolbar sits at y≈70–98; pause is at y≈40–66. Leave a little headroom so high launches don't sit under them.
      const clearTop = Math.max(this.training ? 118 : 80, this.clash ? 124 : 0); // v3.7: during a beam clash keep fighters below the tug bar + MASH! label (air-vs-ground)
      const clearBot = vh - 16;
      return { clearL, clearR, clearTop, clearBot, vw, vh, two };
    }
    fighterBounds() {
      const out = [];
      for (const f of this.f) {
        if (f.state === 'vanish' || f.alpha === 0) continue;
        const S = f.S, pad = 16 * S * (KF.CAM.drawK || 1);
        out.push({ f, l: f.x - pad, r: f.x + pad, t: f.y - 86 * S * (KF.CAM.drawK || 1), b: f.y + 2 }); // 86 covers hair spikes
      }
      return out;
    }
    // Snap the camera so every fighter's body stays inside the clear rectangle. Call after the usual lerp so a sudden wall-bounce or the end of a super can't leave someone under a button for a few frames.
    keepFightersClear(cam) {
      const C = this.clearRect(), { clearL, clearR, clearTop, clearBot, vw, vh } = C;
      const bs = this.fighterBounds(); if (!bs.length) return cam.zoom;
      const roomW = Math.max(80, clearR - clearL), roomH = Math.max(80, clearBot - clearTop);
      let minL = Infinity, maxR = -Infinity, minT = Infinity, maxB = -Infinity;
      for (const b of bs) { minL = Math.min(minL, b.l); maxR = Math.max(maxR, b.r); minT = Math.min(minT, b.t); maxB = Math.max(maxB, b.b); }
      let z = cam.zoom;
      const needW = (maxR - minL) + 8, needH = (maxB - minT) + 8;
      if (needW * z > roomW) z = roomW / needW;
      if (needH * z > roomH) z = Math.min(z, roomH / needH);
      z = Math.max(0.5, z);
      cam.zoom = z;
      // Shift so no edge overflows. Right (the button cluster) is applied first, then left, then vertical.
      const sx = (wx) => vw / 2 + (wx - cam.x) * z;
      const sy = (wy) => vh / 2 + (wy - cam.y) * z;
      if (sx(maxR) > clearR) cam.x += (sx(maxR) - clearR) / z;
      if (sx(minL) < clearL) cam.x -= (clearL - sx(minL)) / z;
      // If both still overflow (shouldn't after the zoom-out), pin the right edge so nobody sits under DASH
      if (sx(maxR) > clearR) cam.x += (sx(maxR) - clearR) / z;
      if (sy(minT) < clearTop) cam.y -= (clearTop - sy(minT)) / z;
      if (sy(maxB) > clearBot) cam.y += (sy(maxB) - clearBot) / z;
      if (sy(minT) < clearTop) cam.y -= (clearTop - sy(minT)) / z;
      return z;
    }
    updateCamera(instant) {
      const vw = this.vw, vh = this.vh; if (!vw) return;
      const [a, b] = this.f;
      const { clearL, clearR, clearTop, clearBot } = this.clearRect();
      // v3.6 camera: much closer at close range (cap vh/150 instead of vh/235), tighter framing pads, ground lower on screen.
      // The zoom still falls off with distance through the fit-to-clear-rectangle terms, so far-apart fighters always fit.
      const CAM = KF.CAM, zBase = vh / 235, zMax = vh / CAM.maxDiv;
      const needW = Math.abs(a.x - b.x) + 16 * (a.S + b.S) * (CAM.drawK || 1) + CAM.padW;
      const fitW = Math.max(200, clearR - clearL);
      const DK = CAM.drawK || 1, topY = Math.min(a.y - 84 * a.S * DK, b.y - 84 * b.S * DK), botY = Math.max(a.y, b.y);
      const fitH = Math.max(80, clearBot - clearTop);
      const needH = (botY - topY) + CAM.padH;
      let z = Math.min(zMax, fitW / needW, fitH / needH);
      z = Math.max(z, 0.55);
      const cam = this.cam;
      const Q = this.cine || this.camFocus;
      const closeUp = Q && (Q.meteor ? Q.t < 236 : Q.t < 80); // dramatic close-up only during the teleport-strike phase
      if (closeUp) {
        const shot = KF.supers37 && this.cine === Q ? KF.supers37.cineShot(this, Q) : null; // v3.7 shot list (push-ins / two-shot)
        const zc = zBase * 1.65 * (shot ? shot.zk : 1);
        const fx = shot ? shot.fx : Q.def.x, fy = shot ? shot.fy : Q.def.y - 40;
        cam.zoom = lerp(cam.zoom, zc, 0.12);
        const camY0c = -0.31 * vh / cam.zoom;
        cam.x = lerp(cam.x, clamp(fx - ((clearL + clearR) / 2 - vw / 2) / cam.zoom, -KF.ARENA, KF.ARENA), 0.15);
        cam.y = lerp(cam.y, Math.max(Math.min(camY0c, fy), -400), 0.15);
        // still honour the clear rectangle — a close-up must not put anyone under the buttons or the training toolbar
        z = this.keepFightersClear(cam);
        cam.groundY = camY0c; cam.zoomFx = this.punchZoom(cam, z); return;
      }
      // After a super (or any other snap request) catch up immediately instead of easing over many frames
      if (this.camSnap > 0) { instant = true; this.camSnap--; }
      // ease in gently when the fighters close the gap, ease out faster when they split (keepFightersClear still snaps if needed)
      cam.zoom = instant ? z : lerp(cam.zoom, z, z < cam.zoom ? CAM.easeOut : CAM.easeIn);
      z = cam.zoom;
      const camY0 = -CAM.ground * vh / z;
      let cy = Math.min(camY0, topY + (vh / 2 - clearTop) / z);
      cy = Math.max(cy, botY - (vh / 2 - (vh - clearBot)) / z);
      let cx = (a.x + b.x) / 2 - ((clearL + clearR) / 2 - vw / 2) / z;
      const half = vw / 2 / z, lim = KF.ARENA + 60 - half;
      const padR = Math.max(0, vw - clearR + 40) / z, padL = Math.max(0, clearL + 10) / z;
      cx = lim > 0 ? clamp(cx, -lim - padL, lim + padR) : clamp(cx, -padL, padR);
      cam.x = instant ? cx : lerp(cam.x, cx, CAM.follow);
      cam.y = instant ? cy : lerp(cam.y, cy, CAM.follow * 0.9);
      z = this.keepFightersClear(cam);
      cam.groundY = camY0; cam.zoomFx = this.punchZoom(cam, z);
    }
    // hit kick + v3.6 zoom punch (beam fire, supers, K.O.), limited so nobody is pushed under the controls
    punchZoom(cam, z) {
      let zf = z * (1 + this.kick + (this.camPunch || 0));
      if (zf > z) {
        const C = this.clearRect(), vw = this.vw;
        for (const b of this.fighterBounds()) {
          const dl = b.l - cam.x, dr = b.r - cam.x;
          if (dl < 0) zf = Math.min(zf, (vw / 2 - C.clearL) / -dl);
          if (dr > 0) zf = Math.min(zf, (C.clearR - vw / 2) / dr);
          const dt = b.t - cam.y, db = b.b - cam.y;
          if (dt < 0) zf = Math.min(zf, (this.vh / 2 - C.clearTop) / -dt);
          if (db > 0) zf = Math.min(zf, (C.clearBot - this.vh / 2) / db);
        }
        zf = Math.max(z, zf);
      }
      return zf;
    }

    // ---- rendering ----
    draw(ctx, vw, vh) {
      this.vw = vw; this.vh = vh;
      if (!this._camInit) { this._camInit = true; this.updateCamera(true); }
      const cam = this.cam, z = cam.zoomFx || cam.zoom;
      ctx.save();
      const sx = this.shake ? rand(-this.shake, this.shake) : 0, sy = this.shake ? rand(-this.shake, this.shake) * 0.7 : 0;
      ctx.translate(sx, sy);
      const roll = KF.supers37 ? KF.supers37.roll(this) : 0; // v3.7 dutch angle (over-scaled so the corners never show)
      if (roll) { ctx.translate(vw / 2, vh / 2); ctx.rotate(roll); const k = 1 + Math.abs(roll) * 2.4; ctx.scale(k, k); ctx.translate(-vw / 2, -vh / 2); }
      KF.drawStage(ctx, this.stage, Object.assign({}, cam, { zoom: z }), vw, vh, this.time);
      const dark = this.cine ? Math.min(0.72, this.cine.t / 10 * 0.72) * KF.v3.cineFade(this.cine) : this.drama ? Math.min(0.62, this.drama.t / 12 * 0.62) : this.superFlash > 0 ? 0.5 * this.superFlash / 22 : 0;
      if (dark > 0) {
        ctx.fillStyle = `rgba(6,2,14,${dark})`; ctx.fillRect(-20, -20, vw + 40, vh + 40);
        // radial speed lines
        const by = this.cine ? this.cine.att : this.superBy;
        if (by) {
          ctx.strokeStyle = KF.rgba(by.kiColor(), 0.35 * dark / 0.72); ctx.lineWidth = 2;
          const cx = vw / 2, cy = vh * 0.45; ctx.beginPath();
          for (let i = 0; i < 36; i++) { const a = i * 0.1745 + (this.time % 7) * 0.025, r0 = 70 + ((i * 53 + this.time * 31) % 90), r1 = r0 + 140 + (i % 3) * 60; ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); }
          ctx.stroke();
        }
      }
      if (KF.supers37) KF.supers37.drawBehind(this, ctx, vw, vh);
      // world
      ctx.save();
      ctx.translate(vw / 2, vh / 2); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y);
      // shadows
      if (!(KF.v40 && KF.v40.shadows(this, ctx))) for (const f of this.f) { // v4.0: reflections, cast + contact shadows, light pools
        if (f.alpha === 0) continue;
        const h = clamp(1 + f.y / 200, 0.3, 1);
        ctx.fillStyle = `rgba(0,0,0,${0.3 * h})`; ctx.beginPath(); ctx.ellipse(f.x, 1, 18 * f.S * h, 4 * h, 0, 0, 6.3); ctx.fill();
      }
      // v3.6 camera pass: fighters, ghosts, auras and charge orbs are drawn DK x larger about their feet (visual only)
      const DK = KF.CAM.drawK || 1, big = (x, y, fn) => { if (DK === 1) return fn(); ctx.save(); ctx.translate(x, y); ctx.scale(DK, DK); ctx.translate(-x, -y); fn(); ctx.restore(); };
      // auras
      for (const f of this.f) {
        if (f.alpha === 0) continue;
        f.anim = this.time;
        if (f.state === 'charge' || f.state === 'transform') big(f.x, f.y, () => KF.drawAura(ctx, f, f.kiColor(), f.state === 'transform' ? 1.25 : 1));
        else if (f.form > 0) big(f.x, f.y, () => KF.drawAura(ctx, f, f.kiColor(), 0.55 + Math.sin(this.time * 0.2) * 0.04));
      }
      KF.v3.drawWorldBack(this, ctx);
      // ghosts
      if (!KF.fxLow) { ctx.globalCompositeOperation = 'lighter'; for (const f of this.f) { const kc = f.kiColor(); for (const gh of f.ghosts) KF.drawGlow(ctx, kc, gh.x, gh.y - 36 * f.S * DK, 30 * f.S * DK, gh.a * 0.7); } ctx.globalCompositeOperation = 'source-over'; }
      for (const f of this.f) for (const gh of f.ghosts) { ctx.globalAlpha = gh.a; big(gh.x, gh.y, () => KF.drawFighter(ctx, { def: f.def, form: f.form, pal: f.pal, costume: f.costume, cur: gh.cur, x: gh.x, y: gh.y, facing: gh.facing, flash: 1, anim: this.time, alpha: gh.a })); ctx.globalAlpha = 1; }
      // fighters: attacker on top
      const atk = (f) => f.state === 'attack' || f.state === 'sdash' || (f.state === 'cine' && this.cine && this.cine.att === f);
      const order = atk(this.f[0]) ? [this.f[1], this.f[0]] : [this.f[0], this.f[1]];
      for (const f of order) { if (f.alpha === 0) continue; f.anim = this.time; if (f.jitter) { ctx.save(); ctx.translate(f.jitter, 0); big(f.x, f.y, () => KF.drawFighter(ctx, f)); ctx.restore(); } else big(f.x, f.y, () => KF.drawFighter(ctx, f)); }
      // beam charge orbs
      for (const f of this.f) if (f.beam && f.beam.phase === 'start') { const h0 = f.handPos(), h = { x: f.x + (h0.x - f.x) * DK, y: f.y + (h0.y - f.y) * DK }, k = Math.min(1, f.beam.t / 32); KF.drawGlow(ctx, f.beam.color, h.x - f.facing * 4, h.y + 4, 10 + 16 * k + Math.sin(this.time * 0.8) * 2, 1); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(h.x - f.facing * 4, h.y + 4, 2 + 4 * k, 0, 6.3); ctx.fill(); }
      this.drawBeams(ctx);
      this.drawProjectiles(ctx);
      KF.v3.drawWorld(this, ctx);
      this.fx.draw(ctx);
      if (KF.scenery) KF.scenery.drawFront(this, ctx); // v3.7 dust clouds in front of the feet
      if (KF.supers37) KF.supers37.drawWorld(this, ctx);
      if (KF.polish) KF.polish.drawWorldTop(this, ctx);
      for (const q of this.fx.texts) { ctx.globalAlpha = Math.min(1, q.life / 15); outlineText(ctx, q.text, q.x, q.y, q.size, q.color, 'center'); ctx.globalAlpha = 1; }
      ctx.restore();
      KF.drawAmbient(ctx, this.stage, vw, vh, this.time);
      ctx.restore();
      if (KF.supers37) KF.supers37.drawScreen(this, ctx, vw, vh);
      if (KF.polish) KF.polish.drawScreen(this, ctx, vw, vh);
      if (this.flashScreen > 0) { ctx.fillStyle = `rgba(255,250,235,${Math.min(0.6, Math.pow(this.flashScreen / 14, 1.3) * 0.75)})`; /* v3.1: softer, photosensitivity-friendlier flash */ ctx.fillRect(0, 0, vw, vh); }
      this.drawHUD(ctx, vw, vh);
      KF.v3.drawOverlay(this, ctx, vw, vh);
    }
    drawBeams(ctx) {
      ctx.globalCompositeOperation = 'lighter';
      for (const f of this.f) {
        const B = f.beam; if (!B || B.phase === 'start') continue;
        const DK = KF.CAM.drawK || 1, OX = f.x + (B.ox - f.x) * DK, OY = f.y + (B.oy - f.y) * DK; // v3.6: start at the scaled-up hand (visual only)
        const k = B.phase === 'end' ? Math.max(0, 1 - B.t / 10) : 1;
        const H = { x: B.ox + Math.cos(B.ang) * B.len, y: B.oy + Math.sin(B.ang) * B.len }; // head stays on the true (gameplay) beam tip
        const w = (14 + Math.sin(this.time * 0.9 + f.side) * 2) * k * (1 + f.form * 0.08) * (B.w || 1);
        const angV = Math.atan2(H.y - OY, H.x - OX), lenV = Math.hypot(H.x - OX, H.y - OY); // v3.7: decorations follow the drawn beam (hand -> tip)
        ctx.lineCap = 'round';
        ctx.strokeStyle = KF.rgba(B.color, 0.22); ctx.lineWidth = w * 2.4; line(ctx, OX, OY, H.x, H.y);
        ctx.strokeStyle = KF.rgba(B.color, 0.6); ctx.lineWidth = w * 1.3; line(ctx, OX, OY, H.x, H.y);
        ctx.strokeStyle = KF.rgba(B.core, 0.95); ctx.lineWidth = w * 0.55; line(ctx, OX, OY, H.x, H.y);
        if (!KF.fxLow) {
          ctx.strokeStyle = KF.rgba(B.color, 0.12 + 0.06 * Math.sin(this.time * 0.7)); ctx.lineWidth = w * 3.6; line(ctx, OX, OY, H.x, H.y);
          ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1.5, w * 0.22); line(ctx, OX, OY, H.x, H.y);
          // spiral bands travelling down the beam
          const ca2 = Math.cos(angV), sa2 = Math.sin(angV); ctx.strokeStyle = KF.rgba(B.core, 0.55); ctx.lineWidth = 1.6; ctx.beginPath();
          for (let d = (this.time * 14) % 26; d < lenV - 8; d += 26) { const cx2 = OX + ca2 * d, cy2 = OY + sa2 * d; ctx.moveTo(cx2 - sa2 * w * 0.9 + ca2 * 3, cy2 + ca2 * w * 0.9 + sa2 * 3); ctx.quadraticCurveTo(cx2 + ca2 * 10, cy2 + sa2 * 10, cx2 + sa2 * w * 0.9 + ca2 * 3, cy2 - ca2 * w * 0.9 + sa2 * 3); }
          ctx.stroke();
        }
        // wavy energy lines along the beam
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2;
        const n = Math.floor(lenV / 30), ca = Math.cos(angV), sa = Math.sin(angV);
        ctx.beginPath();
        for (let i = 0; i < n; i++) { const d = ((i * 30 + this.time * 9) % Math.max(1, lenV)), off = Math.sin(i * 1.7 + this.time * 0.3) * w * 0.45; const x = OX + ca * d - sa * off, y = OY + sa * d + ca * off; ctx.moveTo(x, y); ctx.lineTo(x + ca * 10, y + sa * 10); }
        ctx.stroke();
        KF.drawGlow(ctx, B.color, OX, OY, w * 1.6, k);
        if (B.phase !== 'clash') { KF.drawGlow(ctx, B.color, H.x, H.y, w * 2.4, k); ctx.fillStyle = KF.rgba(B.core, k); ctx.beginPath(); ctx.arc(H.x, H.y, w * 0.7, 0, 6.3); ctx.fill(); }
      }
      if (this.clash && this.clash.p) {
        const P = this.clash.p, t = this.time;
        const r = 30 + Math.sin(t * 0.6) * 6;
        const C0 = this.clash, la = Math.atan2(C0.B0.y - C0.A0.y, C0.B0.x - C0.A0.x), lx = Math.cos(la) * 6, ly = Math.sin(la) * 6; // glows sit along the clash line
        KF.drawGlow(ctx, C0.a.beam ? C0.a.beam.color : '#fff', P.x - lx, P.y - ly, r * 2.2, 0.9);
        KF.drawGlow(ctx, C0.b.beam ? C0.b.beam.color : '#fff', P.x + lx, P.y + ly, r * 2.2, 0.9);
        ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(P.x, P.y, r * 0.55, 0, 6.3); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6;
        for (let i = 0; i < 4; i++) { // lightning arcs
          let x = P.x, y = P.y; const a = Math.random() * 6.28; ctx.beginPath(); ctx.moveTo(x, y);
          for (let j = 0; j < 5; j++) { x += Math.cos(a) * 9 + rand(-6, 6); y += Math.sin(a) * 9 + rand(-6, 6); ctx.lineTo(x, y); }
          ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    drawProjectiles(ctx) {
      ctx.globalCompositeOperation = 'lighter';
      for (const q of this.projectiles) {
        const ang = Math.atan2(q.vy, q.vx);
        // trail
        ctx.strokeStyle = KF.rgba(q.color, 0.35); ctx.lineWidth = q.r * 1.6; ctx.lineCap = 'round';
        line(ctx, q.x, q.y, q.x - Math.cos(ang) * q.r * 3.5, q.y - Math.sin(ang) * q.r * 3.5);
        KF.drawGlow(ctx, q.color, q.x, q.y, q.r * 3, 1);
        ctx.fillStyle = q.core;
        if (q.kind === 'crescent' || q.kind === 'blade') {
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(ang);
          ctx.beginPath(); ctx.arc(-q.r * 0.6, 0, q.r * 1.3, -1.2, 1.2); ctx.arc(-q.r * 1.3, 0, q.r * 1.3, 1.0, -1.0, true); ctx.fill();
          ctx.restore();
        } else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r * 0.6, 0, 6.3); ctx.fill(); }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    drawTrainingHUD(ctx, vw, vh, pad) {
      const inp = this.f[0].input, log = inp.log || [];
      const x0 = pad + 2, y0 = Math.max(92, vh * 0.3) + 38, RH = 12, NR = Math.max(3, Math.min(6, Math.floor((vh - 170 - y0) / RH)));
      ctx.fillStyle = 'rgba(10,6,16,0.5)'; roundRect(ctx, x0 - 4, y0 - 10, 86, Math.min(NR, log.length) * RH + 5, 4); if (log.length) ctx.fill();
      ctx.font = '800 10px system-ui, sans-serif'; ctx.textAlign = 'left';
      for (let i = 0; i < Math.min(NR, log.length); i++) {
        const e = log[log.length - 1 - i];
        ctx.globalAlpha = 1 - i * 0.1;
        ctx.fillStyle = '#9fb0c8'; ctx.fillText(e.d, x0, y0 + i * RH);
        ctx.fillStyle = { P: '#ff9a5a', K: '#ffc04a', B: '#5ad8ff', S: '#ff5a8a', D: '#c9a5ff', T: '#ffe06a', G: '#c0c8d8', U: '#ffffff' }[e.k] || '#fff';
        ctx.fillText(e.label, x0 + 20, y0 + i * RH);
        ctx.fillStyle = '#6f7d92'; ctx.fillText(String(e.f), x0 + 60, y0 + i * RH);
      }
      ctx.globalAlpha = 1;
      const L = this.lastCombo;
      if (L && L.by === 0) {
        const t = 'LAST: ' + L.hits + ' hits · ' + L.dmg + ' dmg' + (L.grade ? ' · ' + L.grade : '');
        outlineText(ctx, t, vw / 2, vh - Math.max(KF.badgeInset || 0, 10) - 10, 11, '#d8e6ff', 'center');
      }
    }
    drawHUD(ctx, vw, vh) {
      const [a, b] = this.f;
      const bw = Math.min(330, vw * 0.36), bh = 13, top = 10;
      const pad = Math.max(10, KF.safeLeft || 0);
      for (const f of this.f) {
        const right = f.side === 1;
        const x0 = right ? vw - pad - bw : pad;
        // frame
        ctx.fillStyle = 'rgba(10,6,16,0.75)'; roundRect(ctx, x0 - 3, top - 3, bw + 6, bh + 6, 4); ctx.fill();
        const fr = f.hp / f.maxHp, rr = f.redHp / f.maxHp;
        const fill = (k, col) => { const w = bw * k; ctx.fillStyle = col; ctx.fillRect(right ? x0 + bw - w : x0, top, w, bh); };
        fill(rr, '#e8303a');
        const grd = ctx.createLinearGradient(0, top, 0, top + bh);
        const low = fr < 0.3;
        grd.addColorStop(0, low ? '#ffb04a' : '#c9ff5a'); grd.addColorStop(1, low ? '#e8641a' : '#2fbf3a');
        fill(fr, grd);
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(right ? x0 + bw - bw * fr : x0, top, bw * fr, 3);
        // v3.1: frame accent + moving shimmer
        ctx.strokeStyle = KF.rgba(f.kiColor(), 0.55); ctx.lineWidth = 1; roundRect(ctx, x0 - 2.5, top - 2.5, bw + 5, bh + 5, 4); ctx.stroke();
        if (!KF.fxLow && fr > 0.02) { const sw = bw * fr, sx0 = right ? x0 + bw - sw : x0, ph = ((this.time * 3 + f.side * 90) % (sw + 80)) - 40; ctx.save(); ctx.beginPath(); ctx.rect(sx0, top, sw, bh); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.moveTo(sx0 + ph, top + bh); ctx.lineTo(sx0 + ph + 10, top); ctx.lineTo(sx0 + ph + 22, top); ctx.lineTo(sx0 + ph + 12, top + bh); ctx.fill(); ctx.restore(); }
        // name + form
        ctx.font = '700 11px system-ui, sans-serif';
        const form = f.def.forms[f.form];
        const label = f.def.name + (f.form ? ' · ' + form.name : '');
        outlineText(ctx, label, right ? x0 + bw : x0, top + bh + 13, 11, f.form ? form.aura : '#ffffff', right ? 'right' : 'left');
        // round pips
        for (let i = 0; i < this.winsNeeded; i++) {
          const px = right ? x0 + 6 + i * 13 : x0 + bw - 6 - i * 13;
          ctx.fillStyle = i < f.wins ? '#ffd23a' : 'rgba(255,255,255,0.25)';
          ctx.beginPath(); ctx.arc(px, top + bh + 9, 4, 0, 6.3); ctx.fill();
          ctx.strokeStyle = '#140c16'; ctx.lineWidth = 1.5; ctx.stroke();
        }
        // ki bar
        const kw = bw * 0.62, kh = 8, ky = top + bh + 20, kx = right ? x0 + bw - kw : x0;
        ctx.fillStyle = 'rgba(10,6,16,0.75)'; roundRect(ctx, kx - 2, ky - 2, kw + 4, kh + 4, 3); ctx.fill();
        const kc = f.kiColor();
        const kf = f.ki / 100, kwF = kw * kf;
        if (f.ki >= 100 && !KF.fxLow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, kc, right ? kx + kw - kwF / 2 : kx + kwF / 2, ky + kh / 2, kw * 0.32, 0.35 + 0.15 * Math.sin(this.time * 0.3)); ctx.restore(); }
        if (f.ki >= 100) ctx.fillStyle = this.time % 20 < 10 ? '#ffffff' : kc;
        else { const kg = ctx.createLinearGradient(0, ky, 0, ky + kh); kg.addColorStop(0, KF.shade(kc, 0.35)); kg.addColorStop(1, KF.shade(kc, -0.25)); ctx.fillStyle = kg; }
        ctx.fillRect(right ? kx + kw - kwF : kx, ky, kwF, kh);
        ctx.fillStyle = 'rgba(10,6,16,0.9)';
        for (let i = 1; i < 4; i++) if (!KF.v34 || i === 2) ctx.fillRect(kx + kw * i / 4 - (KF.v34 ? 1.5 : 1), ky, KF.v34 ? 3 : 2, kh); // v3.4: two ki bars
        if (KF.v34) KF.v34.drawKiLabel(ctx, f, right, kx, kw, ky, this);
        else if (f.ki >= 50) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '800 8px system-ui, sans-serif'; ctx.textAlign = right ? 'right' : 'left'; ctx.fillText(f.ki >= 100 && f.form < f.topForm() ? 'POWER UP READY' : 'BEAM READY', right ? kx - 6 : kx + kw + 6, ky + 7.5); }
        // combo
        const cb = this.comboText[f.side], gt = this.gradeText[f.side];
        const cx = right ? vw - pad - 4 : pad + 4, al = right ? 'right' : 'left', cyb = Math.max(96, vh * 0.3);
        if (cb && this.other(f).combo && cb.life < 30) cb.life = 30; // keep the counter up for the whole combo
        if (cb && cb.life > 0) {
          cb.life--; if (cb.pop > 0) cb.pop--;
          const sz = 30 + cb.pop * 1.6 + Math.min(10, cb.n * 0.5);
          const col = cb.n >= 15 ? '#ff6af0' : cb.n >= 11 ? '#ff8a3a' : cb.n >= 7 ? '#ffd23a' : '#ffffff';
          ctx.globalAlpha = Math.min(1, cb.life / 20);
          outlineText(ctx, String(cb.n), cx, cyb, sz, col, al, true);
          outlineText(ctx, 'HITS', right ? cx - ctx.measureText(String(cb.n)).width - 6 : cx + ctx.measureText(String(cb.n)).width + 6, cyb, 14, col, al, true);
          outlineText(ctx, cb.dmg + ' DMG', cx, cyb + 18, 12, '#ffffff', al);
          ctx.globalAlpha = 1;
        } else if (gt && gt.life > 0) {
          gt.life--;
          const age = (gt.grade ? 110 : 60) - gt.life, k = Math.min(1, age / 7);
          ctx.globalAlpha = Math.min(1, gt.life / 18);
          outlineText(ctx, gt.n + ' HITS  ' + gt.dmg + ' DMG', cx, cyb + 18, 12, '#ffffff', al);
          if (gt.grade) {
            const col = { GOOD: '#9fe6ff', GREAT: '#ffd23a', AWESOME: '#ff8a3a', LEGENDARY: '#ff6af0' }[gt.grade];
            const sz = (gt.grade === 'LEGENDARY' ? 30 : 26) * (1.5 - 0.5 * k);
            if (gt.grade === 'LEGENDARY' && this.time % 8 < 4) KF.drawGlow(ctx, col, right ? cx - 80 : cx + 80, cyb - 8, 90, 0.35);
            outlineText(ctx, gt.grade + '!', cx, cyb, sz, col, al, true);
          } else if (gt.broken) outlineText(ctx, 'BROKEN', cx, cyb, 20, '#9fe6ff', al, true);
          ctx.globalAlpha = 1;
        }
      }
      // timer
      const secs = Math.ceil(this.timer / 60);
      ctx.fillStyle = 'rgba(10,6,16,0.75)'; roundRect(ctx, vw / 2 - 22, 4, 44, 30, 6); ctx.fill();
      outlineText(ctx, this.timer === Infinity ? '∞' : String(Math.max(0, secs)), vw / 2, 28, 22, secs <= 10 ? '#ff5a4a' : '#ffffff', 'center');
      if (this.training) this.drawTrainingHUD(ctx, vw, vh, pad);
      if (this.cine && this.cine.t < (this.cine.meteor ? 140 : 100)) {
        const Q = this.cine, k = Math.min(1, Q.t / 8), cxT = this.opts.mode === '2p' ? vw / 2 : (130 + vw - 270) / 2, yT = vh - Math.max(KF.badgeInset || 0, 20) - 34;
        ctx.globalAlpha = k * Math.min(1, ((Q.meteor ? 140 : 100) - Q.t) / 12);
        ctx.fillStyle = 'rgba(10,6,16,0.6)'; ctx.fillRect(cxT - 170 * k, yT - 26, 340 * k, 36);
        ctx.fillStyle = Q.att.kiColor(); ctx.fillRect(cxT - 170 * k, yT - 26, 340 * k, 2); ctx.fillRect(cxT - 170 * k, yT + 8, 340 * k, 2);
        outlineText(ctx, Q.name || (Q.meteor ? (Q.att.def.meteorName || Q.att.def.superName) : Q.att.def.superName), cxT + (1 - k) * 60, yT, 22, '#ffffff', 'center', true);
        ctx.globalAlpha = 1;
      }
      // clash tug bar
      if (this.clash) {
        const C = this.clash, w = Math.min(320, vw * 0.4), x = vw / 2 - w / 2, y = 80;
        ctx.fillStyle = 'rgba(10,6,16,0.8)'; roundRect(ctx, x - 4, y - 4, w + 8, 16, 5); ctx.fill();
        const left = C.a.side === 0 ? C.a : C.b, tLeft = C.a.side === 0 ? C.t : 1 - C.t;
        ctx.fillStyle = left.kiColor(); ctx.fillRect(x, y, w * tLeft, 8);
        ctx.fillStyle = this.other(left).kiColor(); ctx.fillRect(x + w * tLeft, y, w * (1 - tLeft), 8);
        ctx.fillStyle = '#fff'; ctx.fillRect(x + w * tLeft - 2, y - 3, 4, 14);
        if (this.time % 24 < 16) outlineText(ctx, 'MASH!', vw / 2, y + 30, 18, '#ffffff', 'center');
      }
      // banner
      const B = this.banner;
      if (B) {
        const age = B.max - B.life, k = Math.min(1, age / 8), out = Math.min(1, B.life / 10);
        const size = Math.min(56, vw * 0.075) * (1.6 - 0.6 * k) * (B.small ? 0.55 : 1);
        ctx.globalAlpha = out;
        outlineText(ctx, B.text, vw / 2, B.small ? vh * 0.3 : vh * 0.42, size, B.color, 'center', true);
        if (B.sub) outlineText(ctx, B.sub, vw / 2, vh * 0.42 + size * 0.7, Math.max(12, size * 0.32), '#ffffff', 'center');
        ctx.globalAlpha = 1;
      }
    }
  }
  function line(ctx, x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function outlineText(ctx, s, x, y, size, color, align, italic) {
    ctx.font = `${italic ? 'italic ' : ''}900 ${size}px "Arial Black", system-ui, sans-serif`;
    ctx.textAlign = align || 'left'; ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size * 0.16); ctx.strokeStyle = '#140c16'; ctx.strokeText(s, x, y);
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
  KF.outlineText = outlineText;
  function pointSegDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2, 0, 1);
    return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
  }
  function segDist(a0, a1, b0, b1) {
    // sample-based closest approach (cheap and robust enough for two beams)
    let best = { dist: 1e9, p: null };
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, p = { x: lerp(a0.x, a1.x, t), y: lerp(a0.y, a1.y, t) };
      const d = pointSegDist(p, b0, b1);
      if (d < best.dist) best = { dist: d, p };
    }
    // also check b's head against a
    const d2 = pointSegDist(b1, a0, a1); if (d2 < best.dist) best = { dist: d2, p: b1 };
    const d3 = pointSegDist(a1, b0, b1); if (d3 < best.dist) best = { dist: d3, p: a1 };
    return best;
  }
  KF.Game = Game;
  KF.FX = FX;
})();
