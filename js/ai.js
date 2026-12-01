// CPU opponent: uses the same virtual pad as a human player.
'use strict';
(function () {
  const LEVELS = {
    easy: { routeP: 0, routeLen: 5, breaker: 0, react: 26, think: 18, block: 0.15, vanish: 0, beamCounter: 0.3, beamUse: 0.25, combo: 0.45, aggr: 0.45, mash: 4.2, chargeUse: 0.35, rushBreak: 0.01, tag: 0.05, assist: 0.03, spark: 0.2, grab: 0.05, reflect: 0 },
    normal: { routeP: 0.25, routeLen: 12, breaker: 0.001, react: 15, think: 10, block: 0.45, vanish: 0.12, beamCounter: 0.65, beamUse: 0.45, combo: 0.8, aggr: 0.6, mash: 6.4, chargeUse: 0.5, rushBreak: 0.04, tag: 0.2, assist: 0.12, spark: 0.5, grab: 0.25, reflect: 0.15 },
    hard: { routeP: 0.7, routeLen: 99, breaker: 0.003, react: 8, think: 6, block: 0.72, vanish: 0.4, beamCounter: 0.9, beamUse: 0.55, combo: 1, aggr: 0.75, mash: 8.4, chargeUse: 0.6, rushBreak: 0.09, tag: 0.45, assist: 0.25, spark: 0.8, grab: 0.5, reflect: 0.35 },
    legend: { routeP: 0.9, routeLen: 99, breaker: 0.006, react: 5, think: 4, block: 0.85, vanish: 0.55, beamCounter: 0.95, beamUse: 0.6, combo: 1, aggr: 0.85, mash: 10, chargeUse: 0.65, rushBreak: 0.14, tag: 0.6, assist: 0.35, spark: 1, grab: 0.65, reflect: 0.5 },
  };
  KF.AI_LEVELS = LEVELS;
  class AI extends KF.Input {
    constructor(level) { super(); this.isHuman = false; this.L = LEVELS[level] || LEVELS.normal; this.reset(); }
    reset() { this.threat = null; this.threatT = 0; this.decision = null; this.plan = null; this.planT = 0; this.thinkT = 0; this.mashAcc = 0; this.comboLeft = []; this.holdT = 0; this.flyGoal = 0; this.route = []; this.routeWait = 0; this.dHold = 0; this.blockPulse = 0; this.routeName = ''; }
    clear() { super.clear(); this.reset && this.reset(); }
    update(g) {
      const me = this.meOverride || g.f.find((f) => f.input === this), o = g.other(me), L = this.L;
      if (g.clash) {
        this.held.block = false; this.held.charge = false;
        // v3.7: same average rate per difficulty, but in surges (and a late push when losing on hard+) so clashes swing back and forth
        const C = g.clash, mine = C.a === me ? C.t : 1 - C.t, surge = 1 + 0.55 * Math.sin(C.timer * 0.06 + (me.side ? 2.1 : 0)), late = L.mash >= 8 && mine < 0.3 ? 1.25 : 1;
        this.mashAcc += (L.mash / 60) * (0.6 + Math.random() * 0.8) * surge * late;
        while (this.mashAcc >= 1) { this.press('P'); this.mashAcc--; }
        return;
      }
      if (this.dHold > 0 && --this.dHold === 0) this.y = 0;
      if (this.blockPulse > 0) { if (--this.blockPulse === 0) this.held.block = false; return; }
      if (me.state === 'grabbed') { this.held.block = false; if (Math.random() < L.rushBreak) this.press(Math.random() < 0.5 ? 'P' : 'K'); return; }
      if (me.state === 'rush' || me.state === 'assist' || g.wish || g.drama) { this.held.block = false; this.held.charge = false; return; }
      // ---------- combo breaker ----------
      if (me.inCombo() && me.combo && me.combo.hits >= 3 && me.ki >= 50 && !me.breakerUsed && Math.random() < L.breaker) { this.held.block = true; this.blockPulse = 2; return; }
      if (me.inCombo()) { this.held.block = false; this.held.charge = false; this.route = []; this.threat = null; return; }
      // ---------- combo route in progress ----------
      if (this.route.length && g.phase === 'fight') { if (this.runRoute(g, me, o)) return; }
      if (g.phase !== 'fight' || me.state === 'ko' || me.state === 'win') { this.x = 0; this.y = 0; this.held.block = false; this.held.charge = false; return; }
      const dx = o.x - me.x, adx = Math.abs(dx), dy = o.y - me.y, dir = Math.sign(dx) || 1;
      // ---------- threats ----------
      const th = this.detectThreat(g, me, o, adx);
      if (th !== (this.threat && this.threat.type)) { this.threat = th ? { type: th, since: g.time, decided: null } : null; }
      if (this.threat && g.time - this.threat.since >= L.react) {
        const T = this.threat;
        if (!T.decided) T.decided = this.decideDefence(T.type, me, o);
        const d = T.decided;
        if (d === 'block') { this.held.block = true; this.held.charge = false; this.x = 0; return; }
        if (d === 'vanish') { this.held.block = true; this.press('D'); T.decided = 'done'; return; }
        if (d === 'counter') { this.held.block = false; this.held.charge = false; this.press('S'); T.decided = 'done'; return; }
        if (d === 'reflect') { this.held.block = true; this.blockPulse = 3; this.press('K'); T.decided = 'done'; return; }
        if (d === 'dodge') { this.held.block = false; if (!me.flying) { this.press('U'); this.press('U'); } this.y = me.y < -60 ? 1 : -1; this.x = 0; return; }
      } else if (!this.threat) this.held.block = false;
      if (this.threat && this.threat.decided === 'block') return;
      // ---------- vertical game ----------
      if (o.inCombo() && o.y < -30 && me.canAct() && me.canSD(o) && Math.random() < L.combo) { this.press('D'); return; }
      if (o.airborne && dy < -45 && !me.flying && me.canAct() && Math.random() < 0.05 * L.aggr * 2) { this.press('U'); this.flyGoal = 6; }
      if (this.flyGoal > 0) { this.flyGoal--; if (this.flyGoal === 2) this.press('U'); }
      this.y = 0;
      if (me.flying) {
        if (Math.abs(dy) > 14) this.y = Math.sign(dy) * Math.min(1, Math.abs(dy) / 60);
        if (!o.airborne && me.y > -50) this.y = 1;
      }
      if (me.state === 'attack' || me.state === 'sdash' || me.state === 'vanish') return;
      if (this.holdT > 0) { this.holdT--; if (this.plan === 'charge') { this.held.charge = true; this.x = 0; if (adx < 140 || o.state === 'beam' || o.state === 'blast') { this.holdT = 0; } } if (this.holdT > 0 && this.plan !== 'retreat') return; }
      this.held.charge = false;
      if (this.plan === 'retreat' && this.holdT > 0) { this.x = -dir; return; }
      // ---------- think ----------
      if (--this.thinkT > 0) { this.moveToward(me, o, dx, adx); return; }
      this.thinkT = L.think + ((Math.random() * L.think) | 0);
      this.plan = null;
      if (!me.canAct()) return;
      if (me.ki >= 100 && me.form < me.topForm() && Math.random() < 0.7) { this.press('T'); return; }
      if (this.teamThink(g, me, o, adx)) return;
      const r = Math.random();
      if (o.state === 'block' && adx < 90 && Math.abs(dy) < 50 && me.grabCd <= 0 && r < L.grab) { this.held.block = true; this.blockPulse = 3; this.x = dir; this.press('P'); return; }
      if (adx > 200 && me.ki >= 100 && (me.ki2 || 0) < 100 && r < L.chargeUse * 0.25 && o.state !== 'beam') { this.plan = 'charge'; this.holdT = 40; this.held.charge = true; return; }
      if (adx > 230) {
        if (me.ki >= 50 && r < L.beamUse * 0.5) { this.press('S'); return; }
        if (me.ki < 60 && r < L.chargeUse && o.state !== 'beam') { this.plan = 'charge'; this.holdT = 30 + ((Math.random() * 40) | 0); this.held.charge = true; return; }
        if (r < 0.75 && me.ki >= 10) { this.press('B'); return; }
        if (r < 0.9) { this.press('D'); this.x = dir; return; }
      } else if (adx > 64) {
        if (r < 0.18 && me.ki >= 10) { this.press('B'); return; }
        if (r < 0.18 + L.aggr * 0.5) { this.x = dir; this.press('D'); return; }
        if (me.ki >= 50 && r > 0.95) { this.press('S'); return; }
      } else {
        if (r < L.aggr) {
          this.startRoute(me); return;
        }
        if (r < L.aggr + 0.12) { this.plan = 'retreat'; this.holdT = 18; this.x = -dir; return; }
        if (r < L.aggr + 0.2 && !me.flying) { this.press('U'); return; }
      }
      this.moveToward(me, o, dx, adx);
    }
    // tags, assists and sparking (team aware)
    teamThink(g, me, o, adx) {
      const L = this.L, V = KF.v3, s = me.side;
      if (!V || !g.sparkUsed) return false;
      const last = !g.teamMode || g.team[s].filter((m) => m.hp > 0).length === 1;
      if (me.form >= me.topForm() && !g.sparkUsed[s] && me.sparkT <= 0 && ((last && me.hp < me.maxHp * 0.45) || V.hpRatio(g, s) < 0.25) && Math.random() < L.spark * 0.2) { this.press('T'); return true; }
      if (!g.teamMode) return false;
      if (me.hp < me.maxHp * 0.32 && g.tagCd[s] <= 0) for (const n of [1, 2]) { const m = V.benchMate(g, s, n); if (m && m.hp > m.maxHp * 0.55 && Math.random() < L.tag * 0.3) { this.press('X' + n); return true; } }
      if (adx > 70 && adx < 320 && Math.random() < L.assist * 0.35) for (const n of [1, 2]) { const m = V.benchMate(g, s, n); if (m && g.assistCd[s][m.slot] <= 0) { this.press('A' + n); return true; } }
      return false;
    }
    pickRoute(me) {
      const L = this.L, R = (n, t) => ({ name: n, t });
      const auto = R('auto', ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P']);
      const gat = R('gatling', ['P', 'K', 'K', 'D', 'P', 'P', 'K', 'dK']);
      const lau = R('launcher', ['P', 'K', 'dK', 'D', 'P', 'P', 'K', 'K', 'P', 'P', 'P']);
      const kic = R('ki', ['P', 'P', 'K', 'B', 'D', 'P', 'P', 'P']);
      let r;
      if (Math.random() < L.routeP) r = R('signature', me.def.signature.ai.slice());
      else r = [auto, auto, gat, lau, kic][(Math.random() * (L.routeLen > 6 ? 5 : 2)) | 0];
      let t = r.t.slice(0, L.routeLen);
      if (((me.ki >= 100 && L.routeLen > 20) || (me.ki2 >= 100 && me.ki >= 100)) && t[t.length - 1] !== 'S') t.push('S');
      return { name: r.name, t };
    }
    startRoute(me) {
      const r = this.pickRoute(me);
      this.routeName = r.name; this.route = r.t; this.routeWait = 0;
      this.pressTok(me, this.route.shift());
    }
    pressTok(me, tk) {
      this.held.block = false;
      if (tk === 'dK') { this.y = 1; this.dHold = 3; this.press('K'); }
      else if (tk === 'V') { this.held.block = true; this.blockPulse = 2; this.press('D'); }
      else if (tk === 'S') { if (me.ki >= 50) this.press('S'); }
      else if (tk === 'B') { this.press('B'); }
      else { if (tk !== 'dK' && this.dHold <= 0) this.y = 0; this.press(tk); }
    }
    runRoute(g, me, o) {
      const L = this.L;
      if (me.state === 'ko' || me.inCombo() || me.state === 'burst') { this.route = []; return false; }
      // started but the opponent is not being comboed: give up (whiff/block)
      const comboing = o.inCombo() || o.state === 'cine' || g.vanishHold === o;
      if (!comboing && me.state !== 'attack' && me.state !== 'sdash' && me.state !== 'vanish' && me.state !== 'blast' && me.state !== 'dash') { if (++this.routeWait > 8) { this.route = []; return false; } }
      else this.routeWait = 0;
      if (!comboing && me.state === 'attack' && me.hitDone === false && me.t > KF.MOVES[me.move].s + KF.MOVES[me.move].a) { this.route = []; return true; }
      const next = this.route[0];
      let ready = me.cancelWindow() || ((me.state === 'idle' || me.state === 'air' || me.state === 'fly' || me.state === 'walk') && comboing) || (me.state === 'blast' && me.t >= 13);
      if (!ready) return true;
      if (next === 'V' && (!o.combo || me.ki < (me.C.vanishCost || 25))) { this.route.shift(); return true; }
      if (next === 'S' && me.ki < 50) { this.route.shift(); return true; }
      if (next === 'B' && me.ki < KF.BLAST[me.def.blast].cost) { this.route.shift(); return true; }
      this.route.shift();
      if (comboing && g.teamMode && KF.v3 && Math.random() < L.assist * 0.12) for (const n of [1, 2]) { const m = KF.v3.benchMate(g, me.side, n); if (m && g.assistCd[me.side][m.slot] <= 0) { this.press('A' + n); break; } }
      if (comboing && g.teamMode && KF.v3 && !this.route.length && o.combo && !o.combo.tagged && Math.random() < L.tag * 0.5) { const m = KF.v3.benchMate(g, me.side, 1 + (Math.random() < 0.5 ? 1 : 0)); if (m) { this.press('X' + (m === KF.v3.benchMate(g, me.side, 1) ? 1 : 2)); } }
      this.pressTok(me, next);
      this.x = 0;
      return true;
    }
    moveToward(me, o, dx, adx) {
      if (this.plan === 'retreat') return;
      this.x = adx > 52 ? Math.sign(dx) : 0;
    }
    detectThreat(g, me, o, adx) {
      if (o.state === 'attack') { const m = KF.MOVES[o.move]; if (m && o.t <= m.s + m.a && adx < 80 * o.S && Math.abs(o.y - me.y) < 70) return 'melee'; }
      if (o.beam) {
        if (o.beam.phase === 'start' && o.beam.t > 4) return 'beamStart';
        if (o.beam.phase === 'fire' && !o.beam.hit) return 'beam';
      }
      for (const q of g.projectiles) {
        if (q.owner === me) continue;
        const rx = me.x - q.x, ry = me.y - 38 - q.y;
        if (Math.sign(rx) === Math.sign(q.vx) && Math.abs(rx) < 170 && Math.abs(ry) < 60) return 'proj';
      }
      return null;
    }
    decideDefence(type, me, o) {
      const L = this.L, r = Math.random();
      if (type === 'beamStart') { if (me.ki >= 50 && r < L.beamCounter && me.canAct()) return 'counter'; return Math.random() < L.block ? 'block' : null; }
      if (type === 'beam') { if (me.ki >= me.def.vanishCost && r < L.vanish) return 'vanish'; if (r < L.vanish + L.block) return 'block'; if (r < L.vanish + L.block + 0.15) return 'dodge'; return null; }
      if (type === 'melee') { if (me.ki >= me.def.vanishCost + 10 && r < L.vanish * 0.5) return 'vanish'; return r < L.block ? 'block' : null; }
      if (type === 'proj') { if (r < (L.reflect || 0) && me.reflectCd <= 0) return 'reflect'; const r2 = Math.random(); return r2 < L.block ? 'block' : r2 < L.block + 0.15 ? 'dodge' : null; }
      return null;
    }
  }
  KF.AI = AI;
  // Training dummy: stand / block / jump / cpu
  class Dummy extends KF.Input {
    constructor() { super(); this.isHuman = false; this.ai = new AI('normal'); this.t = 0; }
    update(g) {
      const mode = g.dummyMode, me = g.f[1];
      this.t++;
      if (mode === 'cpu') { this.ai.meOverride = me; this.ai.update(g); Object.assign(this.held, this.ai.held); this.x = this.ai.x; this.y = this.ai.y; for (const k in this.ai.buf) if (this.ai.buf[k] > 0) this.buf[k] = Math.max(this.buf[k] || 0, this.ai.buf[k]); this.ai.buf = {}; return; }
      this.x = 0; this.y = 0;
      this.held.block = mode === 'block' && !me.inCombo();
      if (mode === 'jump' && this.t % 70 === 0 && me.canAct()) this.press('U');
      if (mode === 'zoner') { me.ki = 100; const o = g.f[0]; me.facing = o.x >= me.x ? 1 : -1; if (Math.abs(o.x - me.x) < 150 && me.canAct()) this.x = Math.sign(me.x - o.x) || 1; if (this.t % 55 === 0 && me.canAct()) this.press('B'); }
    }
    endFrame(fr) { super.endFrame(fr); this.ai.endFrame(fr); }
  }
  KF.Dummy = Dummy;
})();
