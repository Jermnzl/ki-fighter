// Fighter simulation v2: auto-combo, gatlings, launcher / super dash / air combos,
// wall + ground bounce, vanish extenders, ki/beam cancels, level-3 super, combo breaker.
'use strict';
(function () {
  const { clamp, lerp } = KF;
  const GRAV = 0.55, JUMP = -11, MAXH = 380;
  // box: [forward offset, top (negative = up from feet), width, height] before scaling
  // str: L / M / H strength (spark + hitstop). stop: hitstop frames. jug: juggle points when the target is airborne.
  const MOVES = (KF.MOVES = {
    L1: { s: 4, a: 2, r: 13, dmg: 30, hs: 22, kb: 1.6, box: [4, -58, 34, 18], pose: 'jab', wind: 'jabW', str: 'L', stop: 5, jug: 1, lunge: 2.4 },
    L2: { s: 4, a: 2, r: 13, dmg: 32, hs: 22, kb: 1.6, box: [4, -58, 34, 18], pose: 'straight', wind: 'straightW', str: 'L', stop: 5, jug: 1, lunge: 1.8 },
    L3: { s: 5, a: 3, r: 14, dmg: 38, hs: 23, kb: 2.0, box: [4, -60, 36, 22], pose: 'elbow', wind: 'elbowW', str: 'L', stop: 6, jug: 1, lunge: 2.4 },
    L4: { s: 5, a: 3, r: 14, dmg: 34, hs: 23, kb: 2.0, box: [4, -50, 38, 20], pose: 'kickA', wind: 'kickAW', str: 'L', stop: 6, jug: 1, lunge: 2.4 },
    M: { s: 7, a: 3, r: 16, dmg: 48, hs: 25, kb: 2.6, box: [4, -50, 40, 22], pose: 'kickA', wind: 'kickAW', str: 'M', stop: 7, jug: 2, lunge: 2.6 },
    H: { s: 10, a: 4, r: 20, dmg: 72, hs: 30, kb: 13, wb: true, box: [2, -68, 40, 30], pose: 'kickB', wind: 'kickBW', str: 'H', stop: 10, jug: 2, lunge: 3.5 },
    HS: { s: 11, a: 4, r: 20, dmg: 78, hs: 30, kb: 2, slam: true, box: [2, -62, 42, 62], pose: 'hammer', wind: 'hammerW', str: 'H', stop: 11, jug: 2, lunge: 3 },
    launch: { s: 8, a: 4, r: 18, dmg: 58, hs: 40, kb: 1.5, launch: -13, box: [2, -78, 32, 36], pose: 'upper', wind: 'upperW', str: 'H', stop: 9, jug: 2, lunge: 2 },
    aL1: { s: 4, a: 3, r: 10, dmg: 28, hs: 20, kb: 1.4, float: -3.4, box: [2, -62, 34, 26], pose: 'airP', wind: 'jump', air: true, str: 'L', stop: 5, jug: 1 },
    aL2: { s: 4, a: 3, r: 11, dmg: 30, hs: 20, kb: 1.4, float: -3.4, box: [2, -62, 34, 26], pose: 'airP2', wind: 'airP', air: true, str: 'L', stop: 5, jug: 1 },
    aM: { s: 6, a: 4, r: 14, dmg: 42, hs: 22, kb: 1.8, float: -4, box: [2, -56, 38, 28], pose: 'airK2', wind: 'jump', air: true, str: 'M', stop: 7, jug: 2 },
    smash: { s: 9, a: 4, r: 18, dmg: 68, hs: 30, kb: 2, spike: 14, gb: true, box: [-4, -60, 42, 46], pose: 'smash', wind: 'smashW', air: true, str: 'H', stop: 12, jug: 2 },
    aFin: { s: 8, a: 4, r: 20, dmg: 62, hs: 30, kb: 12, wb: true, kd: true, box: [2, -66, 40, 34], pose: 'kickB', wind: 'kickBW', air: true, str: 'H', stop: 11, jug: 2 },
    vstrike: { s: 2, a: 3, r: 14, dmg: 50, hs: 30, kb: 6, pop: -8, box: [-2, -70, 44, 50], pose: 'kickB', wind: 'kickBW', air: true, str: 'H', stop: 9, jug: 3 },
    sdHit: { s: 0, a: 0, r: 6, dmg: 0, pose: 'airP', wind: 'airP', air: true, recoveryOnly: true },
  });
  const BLAST = {
    crescent: { cost: 7, spd: 8, dmg: 34, r: 7, n: 1 },
    blade: { cost: 6, spd: 10.5, dmg: 28, r: 6, n: 1 },
    boulder: { cost: 10, spd: 5.5, dmg: 50, r: 11, n: 1 },
    spread: { cost: 9, spd: 7.5, dmg: 19, r: 5.5, n: 3 },
    double: { cost: 7, spd: 9.5, dmg: 21, r: 5.5, n: 2 },
  };
  KF.BLAST = BLAST;
  KF.JMAX = 18;

  class Fighter {
    constructor(def, side, input) {
      this.def = def; this.side = side; this.input = input;
      this.wins = 0;
      this.reset(side ? 130 : -130);
    }
    reset(x) {
      const d = this.def;
      Object.assign(this, {
        x, y: 0, vx: 0, vy: 0, facing: this.side ? -1 : 1, hp: d.hp, maxHp: d.hp, redHp: d.hp, ki: 30, form: 0,
        state: 'intro', t: 0, move: null, hitDone: false, flying: false, inv: 0, hitstun: 0, blockstun: 0,
        combo: null, flash: 0, alpha: 1, walkPhase: 0, blastCd: 0, beam: null, dashDir: 1, ghosts: [], pendingShots: [],
        cur: Object.assign({}, KF.POSES.guard), spin: 0, floaty: 0, sdCd: 0, breakerUsed: false, gbPending: false, wbT: 0, wbFrom: 0,
        vanishExt: false, superT: 0, jitter: 0, noCombo: false, cinePose: null,
        ki2: 0, sparkT: 0, reflectCd: 0, grabCd: 0, recHp: 0, meteorPending: false,
      });
      this.input && this.input.clear && this.input.clear();
    }
    get S() { return this.def.scale; }
    get C() { return this.def.combo || {}; }
    get formMult() { return this.def.forms[this.form].mult; }
    get speedMult() { return this.def.speed * (1 + (this.formMult - 1) * 0.45); }
    get airborne() { return this.y < -0.5; }
    canAct() { return (this.state === 'idle' || this.state === 'walk' || this.state === 'air' || this.state === 'fly' || this.state === 'block') && this.blockstun <= 0; }
    inCombo() { return this.state === 'hit' || this.state === 'launch'; }
    setState(s) { this.state = s; this.t = 0; }
    hurtbox() { const S = this.S; if (this.state === 'down' || this.state === 'ko') return { x: this.x - 22 * S, y: this.y - 14 * S, w: 44 * S, h: 14 * S }; return { x: this.x - 12 * S, y: this.y - 68 * S, w: 24 * S, h: 68 * S }; }
    center() { return { x: this.x, y: this.y - 38 * this.S }; }
    handPos() { const S = this.S; return { x: this.x + this.facing * 22 * S, y: this.y - 42 * S }; }
    idleState() { return this.flying ? 'fly' : this.airborne ? 'air' : 'idle'; }
    faceTo(o) { if (Math.abs(o.x - this.x) > 1) this.facing = o.x > this.x ? 1 : -1; }
    jugMax() { return KF.JMAX + (this.C.jugBonusPerForm || 0) * Math.min(3, this.form); }
    kiColor() { return this.form ? this.def.forms[this.form].aura : this.def.ki.glow; }

    // ------------- main update -------------
    update(g) {
      const o = g.other(this), I = this.input;
      if (g.vanishHold === this) { this.jitter = 0; return; } // frozen while the attacker vanishes behind them
      this.t++;
      if (this.inv > 0) this.inv--;
      if (this.flash > 0) this.flash--;
      if (this.blastCd > 0) this.blastCd--;
      if (this.sdCd > 0) this.sdCd--;
      if (this.reflectCd > 0) this.reflectCd--;
      if (this.grabCd > 0) this.grabCd--;
      if (this.blockstun > 0) this.blockstun--;
      if (this.floaty > 0) this.floaty--;
      this.addKi((this.form > 0 ? 0.045 : 0.018) * this.def.kiRate * (this.sparkT > 0 ? 3 : 1), true);
      if (g.infiniteKi && this.side === 0) this.ki = 100;
      if (this.redHp > this.hp) { if (!this.inCombo()) this.redHp = Math.max(this.hp, this.redHp - 3); } else this.redHp = this.hp;
      for (let i = this.pendingShots.length - 1; i >= 0; i--) { const s = this.pendingShots[i]; if (--s.d <= 0) { this.fireShot(g, o, s.a); this.pendingShots.splice(i, 1); } }

      // combo breaker
      if (this.inCombo() && I.consume('G')) this.tryBreaker(g, o);

      const free = this.canAct() && g.phase === 'fight';
      if (free) {
        this.faceTo(o);
        if (this.act(g, o, I)) return this.physics(g);
      }
      switch (this.state) {
        case 'intro': case 'win': this.vx *= 0.8; break;
        case 'idle': case 'walk': this.groundMove(I, free); break;
        case 'air': this.airMove(I, free); break;
        case 'fly': this.flyMove(I, free); break;
        case 'block':
          this.vx *= 0.8; if (this.flying) this.vy *= 0.8;
          if (this.blockstun <= 0 && !(I.held.block && g.phase === 'fight')) this.setState(this.idleState());
          break;
        case 'attack': this.attackUpdate(g, o, I); break;
        case 'dash': this.dashUpdate(g, o, I); break;
        case 'sdash': this.sdashUpdate(g, o, I); break;
        case 'vanish': this.vanishUpdate(g, o); break;
        case 'blast':
          this.vx *= 0.8; if (this.flying || this.floaty) this.vy *= 0.8;
          if (this.t === 4) this.fireBlast(g, o);
          if (this.t >= 13 && this.cancels(g, o, I, o.inCombo())) return this.physics(g);
          if (this.t >= 16) this.setState(this.idleState());
          break;
        case 'charge':
          this.vx *= 0.7; this.vy = this.flying ? this.vy * 0.7 : this.vy;
          this.addKi(0.62 * this.def.kiRate);
          if (this.t % 3 === 0) g.fx.chargeParticles(this);
          if (this.t % 16 === 1) KF.sfx('charge');
          if (!I.held.charge || (this.ki >= 100 && this.ki2 >= 100) || g.phase !== 'fight') this.setState(this.idleState());
          break;
        case 'beam': this.beamUpdate(g, o, I); break;
        case 'super': this.superUpdate(g, o); break;
        case 'cine': case 'rush': case 'grabbed': case 'assist': this.vx = 0; this.vy = 0; break;
        case 'grab': this.grabUpdate(g, o); break;
        case 'reflect': this.vx *= 0.8; if (this.flying) this.vy *= 0.8; if (this.t >= 22) this.setState(this.idleState()); break;
        case 'transform': this.transformUpdate(g, o); break;
        case 'burst':
          this.vx *= 0.8; this.vy *= 0.8; this.inv = 3;
          if (this.t >= 26) { this.setState(this.idleState()); this.inv = 10; }
          break;
        case 'tech':
          this.inv = 3; this.spin += 0.45 * -this.facing; this.vx *= 0.95;
          if (this.t >= 18) { this.spin = 0; this.setState(this.idleState()); this.inv = 6; }
          break;
        case 'hit':
          this.vx *= this.airborne && !this.flying ? 0.98 : 0.86;
          if (this.flying) this.vy *= 0.85;
          if (--this.hitstun <= 0) this.setState(this.idleState());
          break;
        case 'launch': this.launchUpdate(g, o); break;
        case 'down':
          this.vx *= 0.8; this.inv = 2;
          if (this.t > 38) { this.setState('idle'); this.inv = 18; }
          break;
        case 'ko': this.vx *= 0.9; break;
      }
      this.physics(g);
    }

    // ---- choose the next normal for a button (auto-combo + gatlings) ----
    resolve(key, o, I) {
      const air = this.airborne || this.flying;
      const down = I.y > 0.5, side = Math.abs(I.x) > 0.5;
      const cur = this.state === 'attack' ? this.move : null;
      const C = o.combo, lights = this.C.lights || 3;
      const oAir = o.inCombo() && o.y < -25;
      if (!air) {
        if (key === 'K' && down) return 'launch';
        if (key === 'P') {
          if (oAir && (cur === 'launch' || cur === null || cur === 'H' || cur === 'HS' || cur === 'L1') && this.canSD(o)) return 'SD';
          if (cur === null) return 'L1';
          if (cur === 'L1') return 'L2';
          if (cur === 'L2') return lights >= 3 ? 'L3' : 'launch';
          if (cur === 'L3') return lights >= 4 ? 'L4' : side ? this.heavyId() : 'launch';
          if (cur === 'L4') return side ? this.heavyId() : 'launch';
          if (cur === 'launch' && oAir && this.canSD(o)) return 'SD';
          return null;
        }
        if (key === 'K') {
          if (cur === null || cur[0] === 'L') return 'M';
          if (cur === 'M') return this.heavyId();
          return null;
        }
      } else {
        if (key === 'K' && down) return (C && C.gb) ? 'aFin' : 'smash';
        if (key === 'P') {
          if (cur === null || cur === 'sdHit' || cur === 'vstrike') return 'aL1';
          if (cur === 'aL1') return 'aL2';
          if (cur === 'aL2') return (C && C.gb) ? 'aFin' : 'smash';
          if ((cur === 'smash' || cur === 'aFin') && oAir && this.canSD(o)) return 'SD';
          return null;
        }
        if (key === 'K') {
          if (cur === null || cur === 'sdHit' || cur === 'vstrike' || cur === 'aL1' || cur === 'aL2') return 'aM';
          if (cur === 'aM') return (C && C.gb) ? 'aFin' : 'smash';
          return null;
        }
      }
      return null;
    }
    heavyId() { return this.C.groundSlam ? 'HS' : 'H'; }
    canSD(o) { const C = o.combo; if (C) return C.sd < (this.C.sdMax || 2); return this.sdCd <= 0; }
    // can the current attack be cancelled into something else now?
    cancelWindow() {
      if (this.state !== 'attack') return false;
      const m = MOVES[this.move];
      if (m.recoveryOnly) return this.t >= 2;
      return this.t >= m.s + m.a && (this.hitDone || this.t >= m.s + m.a + 3);
    }
    // shared by free states and cancel windows. Returns true if something started.
    cancels(g, o, I, fromAttack) {
      const hit = o.inCombo();
      if (I.consume('T')) { if (!fromAttack && this.ki >= 100 && this.form < this.topForm()) { this.startTransform(g); return true; } if (this.trySparking(g, o, fromAttack)) return true; }
      if (I.peek('S')) {
        if (this.ki >= 100 && this.ki2 >= 100 && hit) { I.consume('S'); this.startSuper(g, o, true); return true; }
        if (this.ki >= 100 && hit) { I.consume('S'); this.startSuper(g, o); return true; }
        if (this.ki >= 50) { I.consume('S'); this.startBeam(g, o, fromAttack && hit); return true; }
        I.consume('S'); g.fx.noKi(this);
      }
      if (I.peek('D')) {
        I.consume('D');
        if (I.held.block) {
          const ext = hit && o.combo && o.combo.vanish < (this.C.vanishMax || 1);
          const cost = ext ? (this.C.vanishCost || 25) : this.def.vanishCost;
          if (this.ki >= cost && (ext || !fromAttack)) { this.startVanish(g, o, cost, ext); return true; }
          g.fx.noKi(this);
        } else if ((this.airborne || this.flying || (hit && (o.state === 'launch' || o.y < -30)) || (o.airborne && !fromAttack)) && this.canSD(o)) { this.startSuperDash(g, o); return true; }
        else if (!fromAttack && this.blockstun <= 0) { this.startDash(I); return true; }
      }
      if (I.peek('B')) {
        const b = BLAST[this.def.blast];
        I.consume('B');
        const comboCancel = fromAttack && hit;
        if ((this.blastCd <= 0 || (comboCancel && (this.C.blastFloat || this.blastCd < 8))) && this.ki >= b.cost) { this.ki -= b.cost; this.setState('blast'); this.blastCd = 18; this.faceTo(o); return true; }
        else if (this.ki < b.cost) g.fx.noKi(this);
      }
      if (I.held.block && !fromAttack) {
        if (I.peek('P')) { I.consume('P'); if (this.startGrab(g, o)) return true; }
        if (I.peek('K')) { I.consume('K'); if (this.startReflect(g)) return true; }
      }
      for (const k of ['P', 'K']) {
        if (I.peek(k)) {
          const id = this.resolve(k, o, I);
          if (id) { I.consume(k); if (id === 'SD') this.startSuperDash(g, o); else this.startMove(id, o); return true; }
          if (!fromAttack) I.consume(k);
        }
      }
      return false;
    }
    act(g, o, I) {
      if (this.state === 'block' && this.blockstun > 0) { if (I.held.block && I.peek('K') && this.reflectCd <= 0) { I.consume('K'); return this.startReflect(g); } if (I.held.block && I.peek('D')) return this.cancels(g, o, I); return false; }
      if (this.cancels(g, o, I, false)) return true;
      const air = this.airborne && !this.flying;
      if (I.held.charge && !air && !(this.ki >= 100 && this.ki2 >= 100)) { this.setState('charge'); return true; }
      if (I.held.block) { if (this.state !== 'block') this.setState('block'); return false; }
      if (I.consume('U')) {
        if (!this.airborne && !this.flying) { this.vy = JUMP; this.vx = I.x * 3 * this.speedMult; this.setState('air'); this.sq = -0.14; KF.sfx('jump'); g.fx.dust(this.x, 0, 6); return true; }
        if (!this.flying) { this.flying = true; this.vy = -1; this.setState('fly'); return true; }
      }
      return false;
    }
    groundMove(I, free) {
      const sp = 2.7 * this.speedMult;
      if (free && Math.abs(I.x) > 0.25) {
        this.vx = lerp(this.vx, Math.sign(I.x) * sp * Math.min(1, Math.abs(I.x) * 1.4), 0.4);
        if (this.state !== 'walk') this.setState('walk');
        this.walkPhase += 0.22 * Math.sign(I.x) * this.facing;
      } else { this.vx *= 0.7; if (this.state !== 'idle') this.setState('idle'); }
    }
    airMove(I, free) { if (free) this.vx = clamp(this.vx + I.x * 0.3, -3.4 * this.speedMult, 3.4 * this.speedMult); }
    flyMove(I, free) {
      const sp = 3.8 * this.speedMult;
      const ix = free ? I.x : 0, iy = free ? I.y : 0;
      this.vx = lerp(this.vx, ix * sp, 0.18);
      this.vy = lerp(this.vy, iy * sp, 0.18);
      if (free && this.y > -14 && iy > 0.5) { this.flying = false; this.vy = 0; this.y = 0; this.setState('idle'); }
    }
    startMove(id, o) {
      const m = MOVES[id];
      this.move = id; this.hitDone = false; this.setState('attack');
      if (o) this.faceTo(o);
      const adx = o ? Math.abs(o.x - this.x) : 99;
      const comboing = o && o.inCombo();
      if (!m.air) {
        // step in so chains stay in range
        const step = comboing ? clamp((adx - 24 * this.S) * 0.22, 0.5, 6) : (m.lunge || 1);
        this.vx = this.facing * Math.max(step, (m.lunge || 1) * 0.6) * this.speedMult;
        if (this.flying) this.vy *= 0.3;
      } else {
        this.floaty = Math.max(this.floaty, 16);
        if (comboing) {
          this.vx = this.facing * clamp((adx - 24 * this.S) * 0.2, 0, 4.5);
          const dy = (o.y - 4) - this.y; this.vy = clamp(dy * 0.18, -4, 4);
        }
      }
      KF.sfx('swing', (MOVES[id] && MOVES[id].str) || 'L');
    }
    attackUpdate(g, o, I) {
      const m = MOVES[this.move];
      const air = m.air;
      if (!air) { this.vx *= 0.82; if (this.flying) this.vy *= 0.8; }
      else if (this.floaty > 0 || this.flying) { this.vx *= 0.9; this.vy *= 0.88; }
      if (!m.recoveryOnly && this.t > m.s && this.t <= m.s + m.a && !this.hitDone) {
        const S = this.S, b = m.box;
        const hb = { x: this.facing > 0 ? this.x + b[0] * S : this.x - (b[0] + b[2]) * S, y: this.y + b[1] * S, w: b[2] * S, h: b[3] * S };
        if (KF.overlap(hb, o.hurtbox())) {
          this.hitDone = true;
          const res = g.applyHit(this, o, Object.assign({ type: 'melee', dir: this.facing, px: (this.facing > 0 ? hb.x + hb.w * 0.75 : hb.x + hb.w * 0.25), py: clamp(o.y - 40 * o.S, hb.y, hb.y + hb.h), move: this.move }, m));
          if (res === 'hit') { this.addKi(3); if (air) { this.floaty = 34; this.vy = -0.8; } }
          else if (res === 'blocked') { this.vx = -this.facing * 2.5; }
        }
      }
      if (this.cancelWindow() && this.cancels(g, o, I, true)) return;
      if (air && !this.airborne && !this.flying && this.t > 2) { this.floaty = 0; this.setState('idle'); return; }
      if (this.t >= m.s + m.a + m.r) this.setState(this.idleState());
    }
    startDash(I) {
      let dx = Math.abs(I.x) > 0.3 ? Math.sign(I.x) : this.facing, dy = 0;
      if (this.flying && Math.abs(I.y) > 0.4) { dy = Math.sign(I.y); if (Math.abs(I.x) <= 0.3) dx = 0; }
      this.dashDir = dx; this.dashDy = dy;
      this.setState('dash'); KF.sfx('dash');
    }
    dashUpdate(g, o, I) {
      const sp = 9.5 * this.speedMult;
      const n = Math.hypot(this.dashDir, this.dashDy) || 1;
      this.vx = this.dashDir / n * sp; if (this.flying || this.dashDy) this.vy = this.dashDy / n * sp;
      if (this.t % 3 === 0) this.ghosts.push({ x: this.x, y: this.y, a: 0.45, cur: Object.assign({}, this.cur), facing: this.facing });
      if (this.t > 4 && (I.peek('P') || I.peek('K'))) { const k = I.peek('P') ? 'P' : 'K'; I.consume(k); const id = this.resolve(k, o, I) || (k === 'P' ? 'L1' : 'M'); if (id === 'SD') this.startSuperDash(g, o); else { this.startMove(id, o); this.vx *= 2; } return; }
      if (this.t >= 12) { this.vx *= 0.4; if (this.flying) this.vy *= 0.3; this.setState(this.idleState()); }
    }
    // ---- super dash: homing rush toward the foe (chases launched / wall-bounced foes) ----
    startSuperDash(g, o) {
      if (o.combo) o.combo.sd++; else this.sdCd = 40;
      this.setState('sdash'); this.faceTo(o); KF.sfx('dash'); this.hitDone = false;
      g.fx.ring(this.x, this.y - 36 * this.S, this.kiColor(), 30);
    }
    sdashUpdate(g, o, I) {
      const c = o.center(), me = this.center();
      const dx = c.x - me.x, dy = c.y - me.y, d = Math.hypot(dx, dy) || 1;
      const sp = 12.5 * this.speedMult;
      this.vx = dx / d * sp; this.vy = dy / d * sp; this.facing = dx >= 0 ? 1 : -1;
      if (this.t % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, a: 0.5, cur: Object.assign({}, this.cur), facing: this.facing });
      if (this.t % 3 === 0) g.fx.add({ x: me.x, y: me.y, vx: -dx / d * 3, vy: -dy / d * 3, kind: 'line', life: 10, max: 10, size: 14, color: this.kiColor() });
      if (d < 30 * (this.S + o.S) / 2) {
        this.vx = 0; this.vy = 0;
        this.x = o.x - this.facing * 26 * (this.S + o.S) / 2; this.y = Math.min(this.y, o.y);
        if (this.y > -2 && o.y > -2) this.y = 0;
        const res = g.applyHit(this, o, { dmg: 26, hs: 28, kb: 0.8, float: -3, jug: 2, str: 'M', stop: 6, type: 'melee', dir: this.facing, px: c.x - this.facing * 8, py: c.y, move: 'SD' });
        if (res === 'blocked') { this.vx = -this.facing * 4; this.vy = -3; this.setState(this.idleState()); return; }
        if (res === 'hit') { this.floaty = 34; this.move = 'sdHit'; this.hitDone = true; this.setState('attack'); this.vy = -0.6; return; }
        this.setState(this.idleState()); return;
      }
      if (this.t > 34) { this.vx *= 0.3; this.vy *= 0.3; this.setState(this.idleState()); }
    }
    // ---- vanish: teleport behind. During a combo it is an extender into an auto strike ----
    startVanish(g, o, cost, ext) {
      this.ki -= cost + (this.blockstun > 0 ? 10 : 0); this.blockstun = 0;
      this.vanishExt = !!ext;
      if (ext) { o.combo.vanish++; g.vanishHold = o; }
      this.setState('vanish'); this.inv = 18; KF.sfx('vanish');
      g.fx.vanishPuff(this);
    }
    vanishUpdate(g, o) {
      this.vx = 0; this.vy = 0; this.alpha = 0;
      const T = this.vanishExt ? 6 : 8;
      if (this.t === T) {
        const side = Math.sign(o.x - this.x) || 1;
        let nx = o.x + side * 34 * o.S;
        if (Math.abs(nx) > KF.ARENA - 10) nx = o.x - side * 34 * o.S;
        this.x = nx; this.y = o.y;
        if (this.y < -1 && !this.vanishExt) this.flying = true;
        this.faceTo(o);
        g.fx.vanishPuff(this);
      }
      if (this.t >= T + 4) {
        this.alpha = 1;
        if (this.vanishExt) { if (g.vanishHold === o) g.vanishHold = null; this.vanishExt = false; this.startMove('vstrike', o); this.floaty = 30; }
        else this.setState(this.idleState());
      }
    }
    fireBlast(g, o) {
      const b = BLAST[this.def.blast];
      const h = this.handPos(), c = o.center();
      let a = Math.atan2(c.y - h.y, (c.x - h.x));
      const base = this.facing > 0 ? 0 : Math.PI;
      let d = Math.atan2(Math.sin(a - base), Math.cos(a - base));
      const lim = o.inCombo() ? 1.3 : 0.7; // aim up at juggled foes so ki cancels connect
      d = clamp(d, -lim, lim); a = base + d;
      this.fireShot(g, o, a);
      if (b.n === 2) this.pendingShots.push({ d: 6, a });
      if (b.n === 3) { this.fireShot(g, o, a - 0.22); this.fireShot(g, o, a + 0.22); }
      KF.sfx('blast');
    }
    fireShot(g, o, a) {
      const b = BLAST[this.def.blast], h = this.handPos(), pw = this.def.power * this.formMult;
      g.projectiles.push({ owner: this, x: h.x, y: h.y, vx: Math.cos(a) * b.spd, vy: Math.sin(a) * b.spd, r: b.r * (this.form ? 1.15 : 1), dmg: b.dmg * pw, life: 120, color: this.kiColor(), core: this.def.ki.core, kind: this.def.blast, t: 0 });
      g.fx.muzzle(h.x, h.y, this.kiColor());
    }
    startBeam(g, o, fast) {
      this.ki -= 50;
      this.setState('beam'); this.faceTo(o);
      this.beam = { phase: 'start', t: fast ? 20 : 0, len: 0, hit: false, color: this.kiColor(), core: this.def.ki.core, ox: 0, oy: 0, ang: 0, owner: this, bonus: 1, fast };
      KF.sfx('beamcharge');
      g.fx.announceSmall(this, this.def.beamName);
      if (o.combo) o.combo.hold = true;
    }
    beamUpdate(g, o, I) {
      const B = this.beam;
      this.vx *= 0.7; if (this.flying || this.floaty) this.vy *= 0.7;
      if (!B) { this.setState(this.idleState()); return; }
      B.t++;
      const S = this.S;
      if (B.phase === 'start') {
        if (this.t % 2 === 0) g.fx.beamCharge(this);
        if (B.t >= 32) {
          B.phase = 'fire'; B.t = 0; g.camPunch = Math.max(g.camPunch || 0, 0.07); /* v3.6 camera punch (render only) */
          // v3.7: the beam starts at the drawn hand of the beamFire pose (not a fixed offset), so air-vs-ground beams line up
          const hl = KF.beamHand ? KF.beamHand(this) : null;
          B.ox = hl ? this.x + this.facing * S * hl[0] : this.x + this.facing * 24 * S; B.oy = hl ? this.y + S * hl[1] : this.y - 40 * S;
          // aim: if the foe is charging / firing a beam too, aim at their beam hand so both beams sit on one shared clash line
          const OB = o.beam, oh = OB && OB.phase === 'fire' ? { x: OB.ox, y: OB.oy } : OB && OB.phase === 'start' && KF.beamHand ? (() => { const q = KF.beamHand(o); return q ? { x: o.x + o.facing * o.S * q[0], y: o.y + o.S * q[1] } : o.center(); })() : null;
          const c = oh || o.center();
          let a = Math.atan2(c.y - B.oy, c.x - B.ox);
          const base = this.facing > 0 ? 0 : Math.PI;
          let d = Math.atan2(Math.sin(a - base), Math.cos(a - base));
          d = clamp(d, oh ? -1.25 : -0.85, oh ? 1.25 : 0.85); B.ang = base + d;
          KF.sfx('beam'); g.shake = Math.max(g.shake, 5); KF.buzz(40);
        }
      } else if (B.phase === 'fire') {
        B.len = Math.min(1100, B.len + 19);
        if (B.t > 70) { B.phase = 'end'; B.t = 0; }
      } else if (B.phase === 'end') {
        if (B.t > 10) { this.beam = null; this.setState(this.idleState()); }
      }
    }
    beamHead() { const B = this.beam; return { x: B.ox + Math.cos(B.ang) * B.len, y: B.oy + Math.sin(B.ang) * B.len }; }
    // ---- level 3 super: invulnerable rush, cinematic on hit ----
    startSuper(g, o, meteor) {
      this.meteorPending = !!meteor; if (meteor) { this.ki2 = 0; g.fx.announceSmall(this, this.def.meteorName || 'METEOR', '#ffd23a'); }
      this.ki -= 100; this.setState('super'); this.inv = 40; this.faceTo(o);
      g.superFlash = 22; g.superBy = this; KF.sfx('transform'); KF.buzz(60); g.camPunch = Math.max(g.camPunch || 0, 0.1); // v3.6 camera punch (render only)
      g.hitstop = Math.max(g.hitstop, 14);
      if (o.combo) o.combo.hold = true;
    }
    superUpdate(g, o) {
      if (this.t < 10) { this.vx = 0; if (this.airborne) this.vy = 0; if (this.t % 2 === 0) g.fx.chargeParticles(this, true); return; }
      const sp = 14 * this.speedMult;
      const c = o.center(), me = this.center();
      const dx = c.x - me.x, dy = c.y - me.y, d = Math.hypot(dx, dy) || 1;
      this.vx = dx / d * sp; this.vy = (this.airborne || o.airborne) ? dy / d * sp : 0;
      this.facing = dx >= 0 ? 1 : -1;
      if (this.t % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, a: 0.55, cur: Object.assign({}, this.cur), facing: this.facing });
      if (d < 34 * (this.S + o.S) / 2) {
        this.vx = 0; this.vy = 0;
        if (o.state === 'block' && !o.inCombo() && o.facing === Math.sign(this.x - o.x || 1)) {
          o.hp = Math.max(1, o.hp - 40); o.blockstun = 30; o.vx = this.facing * 6; g.fx.blockSpark(c.x, c.y); KF.sfx('block'); this.setState(this.idleState()); return;
        }
        if (o.inv > 0 || o.state === 'down' || o.state === 'ko' || o.state === 'vanish') { this.setState(this.idleState()); return; }
        g.startCinematic(this, o, this.meteorPending); this.meteorPending = false; return;
      }
      if (this.t > 34) { this.vx *= 0.2; this.vy *= 0.2; this.setState(this.idleState()); this.inv = 0; }
    }
    tryBreaker(g, o) {
      const C = this.combo;
      if (this.breakerUsed || !C || C.hits < 3 || this.ki < 50 || g.cine || this.state === 'ko') { if (this.input.isHuman && !this.breakerUsed && this.ki < 50) g.fx.noKi(this); return; }
      this.ki -= 50; this.breakerUsed = true;
      g.endCombo(this, true);
      this.setState('burst'); this.inv = 30; this.vx = 0; this.vy = this.airborne ? -1 : 0;
      g.fx.ring(this.x, this.y - 36 * this.S, '#ffffff', 130); g.fx.ring(this.x, this.y - 36 * this.S, this.kiColor(), 90);
      g.shake = 10; g.flashScreen = 8; KF.sfx('boom'); KF.buzz(80);
      g.setBanner('COMBO BREAKER!', 40, '#9fe6ff', null, true);
      // blow the attacker away
      const dir = Math.sign(o.x - this.x) || 1;
      if (o.beam) o.beam = null;
      o.flying = false; o.vx = dir * 10; o.vy = o.airborne ? -4 : -3; o.y = Math.min(o.y, -1);
      o.setState('launch'); o.spin = 0; o.noCombo = true;
      if (g.vanishHold) g.vanishHold = null;
    }
    startTransform(g) {
      const nf = this.nextForm ? this.nextForm() : this.form + 1; this.tfTo = nf < 0 ? this.form + 1 : nf;
      const tf = this.def.forms[this.tfTo];
      this.ki = 0; this.setState('transform'); this.inv = tf && tf.gold ? 120 : 90; this.vx = 0; this.vy = 0;
      if (!(tf && tf.gold)) KF.sfx('transform');
      g.fx.announceSmall(this, tf.name + '!', tf.aura);
    }
    transformUpdate(g, o) {
      this.vx = 0; if (this.flying) this.vy = 0;
      if (this.t % 2 === 0) g.fx.chargeParticles(this, true);
      g.shake = Math.max(g.shake, this.t < 40 ? 2 : 1);
      if (this.t === 40) {
        this.form = this.tfTo != null ? this.tfTo : this.form + 1; this.tfTo = null; this.ki = 50; this.flash = 6;
        g.flashScreen = 10; g.shake = 12; KF.buzz(120); KF.sfx('boom');
        g.fx.ring(this.x, this.y - 36 * this.S, this.kiColor(), 120);
        const dx = o.x - this.x;
        if (Math.abs(dx) < 130 && Math.abs(o.y - this.y) < 100 && o.state !== 'ko') { o.vx = Math.sign(dx) * 9; if (o.canAct() || o.state === 'charge') { o.setState('hit'); o.hitstun = 18; } }
      }
      if (this.t >= 72) { this.setState(this.idleState()); this.inv = 0; }
    }
    launchUpdate(g, o) {
      this.flying = false;
      this.vy += this.wbT > 0 ? 0.12 : GRAV * 0.9;
      this.spin += 0.22 * -this.facing;
      // wall bounce: after flying far enough (or hitting the arena edge) bounce back into play
      if (this.wbT > 0) {
        this.wbT--;
        const A = KF.ARENA;
        if (Math.abs(this.x - this.wbFrom) > 150 || Math.abs(this.x) >= A - 1) {
          this.wbT = 0; this.vx = -this.vx * 0.38; this.vy = -6;
          g.fx.wallBounce(this.x + Math.sign(-this.vx) * -14, this.y - 36 * this.S);
          g.shake = Math.max(g.shake, 8); g.hitstop = Math.max(g.hitstop, 5); KF.sfx('heavy'); KF.buzz(30);
          g.fx.tag(this, 'WALL BOUNCE');
        }
      }
      if (this.y >= 0 && this.vy > 0 && this.t > 3) {
        this.y = 0;
        if (this.gbPending) {
          this.gbPending = false; this.vy = -9.5; this.vx *= 0.35;
          g.fx.crater(this.x); g.shake = Math.max(g.shake, 9); g.hitstop = Math.max(g.hitstop, 5); KF.sfx('heavy'); KF.buzz(30);
          g.fx.tag(this, 'GROUND BOUNCE');
          return;
        }
        if (this.vy > 7) { this.vy = -this.vy * 0.3; this.vx *= 0.6; g.fx.dust(this.x, 0, 10); g.shake = Math.max(g.shake, 4); KF.sfx('heavy'); return; }
        this.vy = 0; this.vx *= 0.3; this.spin = 0; this.noCombo = false;
        g.fx.dust(this.x, 0, 8);
        if (this.hp <= 0) this.setState('ko'); else this.setState('down');
      }
    }
    physics(g) {
      const st = this.state;
      const noGrav = this.flying || st === 'launch' || st === 'vanish' || st === 'transform' || st === 'sdash' || st === 'cine' || st === 'rush' || st === 'grabbed' || st === 'assist' || (st === 'super' && this.t < 10);
      if (!noGrav && (this.airborne || this.vy < 0)) {
        if (st === 'beam' || st === 'burst') this.vy += GRAV * 0.25;
        else if (this.floaty > 0) { this.vy += 0.12; this.vy *= 0.94; }
        else this.vy += GRAV;
      }
      this.x += this.vx; this.y += this.vy;
      if (this.y > 0) {
        this.y = 0;
        if (this.vy > 0) {
          if (this.vy > 2.5 && st !== 'down' && st !== 'ko') { this.sq = Math.min(0.16, this.vy * 0.022); if (this.vy > 5) KF.sfx('land'); }
          this.vy = 0;
          if (!this.flying && (st === 'air' || st === 'tech')) { this.setState('idle'); g.fx.dust(this.x, 0, 4); }
        }
      }
      if (this.y < -MAXH) { this.y = -MAXH; if (this.vy < 0) this.vy = 0; }
      const A = KF.ARENA;
      if (this.x < -A) { this.x = -A; this.vx = Math.max(0, this.vx); }
      if (this.x > A) { this.x = A; this.vx = Math.min(0, this.vx); }
      for (let i = this.ghosts.length - 1; i >= 0; i--) { this.ghosts[i].a -= 0.04; if (this.ghosts[i].a <= 0) this.ghosts.splice(i, 1); }
      this.animate(g);
    }
    animate(g) {
      const P = KF.POSES, st = this.state;
      let tgt = P.guard, rate = 0.3, snap = false;
      this.alpha = st === 'vanish' ? 0 : 1;
      switch (st) {
        case 'idle': tgt = P.guard; break;
        case 'intro': tgt = g.phaseT < (g.introLen || 100) - 40 ? P[['introA', 'introB', 'introC'][(this.def.idx || 0) % 3]] || P.guard : P.guard; rate = 0.18; break;
        case 'walk': tgt = walkPose(this); rate = 0.5; break;
        case 'air': tgt = this.vy < 0 ? P.jump : P.fall; rate = 0.25; break;
        case 'fly': { const rel = this.vx * this.facing; tgt = rel > 1.2 ? P.flyF : rel < -1.2 ? P.flyB : P.fly; rate = 0.15; break; }
        case 'block': tgt = P.block; rate = 0.6; break;
        case 'attack': {
          const m = MOVES[this.move];
          if (m.recoveryOnly) { tgt = P.airP; rate = 0.5; break; }
          if (this.t <= m.s) { tgt = P[m.wind] || P.guard; rate = 0.65; }
          else if (this.t <= m.s + m.a + m.r * 0.55) { tgt = P[m.pose]; snap = this.t <= m.s + 1; rate = 0.8; }
          else { tgt = m.air ? P.jump : P.guard; rate = 0.25; }
          break;
        }
        case 'dash': tgt = P.dash; rate = 0.5; break;
        case 'sdash': tgt = P.sdash; rate = 0.5; break;
        case 'blast': tgt = P.blast; rate = 0.6; break;
        case 'charge': tgt = P.charge; rate = 0.3; break;
        case 'beam': tgt = this.beam && this.beam.phase === 'start' ? P.beamStart : P.beamFire; rate = 0.4; break;
        case 'super': tgt = this.t < 10 ? P.charge : P.sdash; rate = 0.5; break;
        case 'cine': case 'rush': case 'assist': case 'special': tgt = P[this.cinePose || 'jab'] || P.guard; rate = this.state === 'special' ? (this.poseRate || 0.6) : 0.7; break;
        case 'grabbed': tgt = P.hit; rate = 0.5; break;
        case 'grab': tgt = this.t < 6 ? P.dash : P.straight; rate = 0.6; break;
        case 'reflect': tgt = P.blast; rate = 0.7; break;
        case 'tagout': tgt = P.flyB; rate = 0.3; break;
        case 'transform': tgt = P.transform; rate = 0.2; break;
        case 'burst': tgt = P.burst; rate = 0.5; break;
        case 'tech': tgt = P.tech; rate = 0.5; break;
        case 'hit': tgt = P.hit; snap = this.t < 2; break;
        case 'launch': tgt = P.launch; rate = 0.4; break;
        case 'down': case 'ko': tgt = P.down; rate = this.airborne ? 0.2 : 0.5; break;
        case 'win': tgt = P[['win', 'winCross', 'winPump'][(this.def.idx || 0) % 3]] || P.win; rate = 0.15; if ((this.def.idx || 0) % 3 === 2) { tgt = Object.assign({}, tgt, { fs: tgt.fs + Math.sin(g.time * 0.15) * 0.18, hy: tgt.hy + Math.abs(Math.sin(g.time * 0.15)) * -1.5 }); } break;
      }
      const c = this.cur, V = this.curV || (this.curV = {});
      // v3.1: eased spring blend (slow-in, small follow-through on fast moves) instead of a plain lerp
      const sk = Math.min(0.6, rate * 0.5 + 0.02), dmp = 0.42;
      for (const k of KF.POSE_KEYS) {
        if (snap) { c[k] = tgt[k]; V[k] = 0; continue; }
        const v = (V[k] || 0) * dmp + (tgt[k] - c[k]) * sk; V[k] = v; c[k] += v;
      }
      if (st === 'idle' || st === 'intro' || st === 'charge' || st === 'fly') { c.hy += Math.sin(g.time * 0.09 + this.side) * 0.35; c.torso += Math.sin(g.time * 0.09 + this.side) * 0.012; }
      if (st === 'charge' || st === 'transform') { c.hx += Math.sin(g.time * 1.9) * 0.35; c.head += Math.sin(g.time * 1.3) * 0.02; }
      // squash and stretch (decays); launches stretch along travel
      if (st === 'launch') this.sq = -Math.min(0.1, Math.hypot(this.vx, this.vy) * 0.012);
      else if (st === 'dash' || st === 'sdash') this.sq = -0.06;
      this.sq = (this.sq || 0) * 0.8; if (Math.abs(this.sq) < 0.003) this.sq = 0;
      if (st === 'launch' || st === 'tech') c.rot = this.spin; else if (st !== 'down' && st !== 'ko') c.rot *= 0.6;
    }
  }
  function walkPose(f) {
    const ph = f.walkPhase, s = Math.sin(ph);
    return Object.assign({}, KF.POSES.guard, { fh: 0.15 + s * 0.5, fk: 0.25 + Math.max(0, -Math.cos(ph)) * 0.6, bh: 0.05 - s * 0.5, bk: 0.25 + Math.max(0, Math.cos(ph)) * 0.6, hy: 2 + Math.abs(s) * 1.2, torso: 0.18 });
  }
  KF.overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  KF.Fighter = Fighter;
  KF.GRAV = GRAV;
})();
