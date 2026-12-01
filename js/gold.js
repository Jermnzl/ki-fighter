// v3.2 golden Ascension: the long transformation cinematic used whenever a fighter powers up into a gold form.
// Build-up (battle cry, lightning, rocks lifting, darkening sky) -> burst (flash, shockwaves, crater, rocks blasted away)
// -> settle (flaming gold aura). Everything is drawn and synthesized in code. Non-gold transforms keep the v3.1 timing.
'use strict';
(function () {
  const F = KF.Fighter && KF.Fighter.prototype; if (!F) return;
  const rand = KF.rand || ((a, b) => a + Math.random() * (b - a));
  const G = (KF.gold = { BURST: 64, END: 104 });
  const isGold = (f, i) => { const fm = f.def.forms[i]; return !!(fm && fm.gold); };

  const oTU = F.transformUpdate;
  F.transformUpdate = function (g, o) {
    const to = this.tfTo != null ? this.tfTo : this.form + 1;
    if (!isGold(this, to)) return oTU.call(this, g, o);
    const t = this.t, B = G.BURST, fm = this.def.forms[to], tier = fm.gold, S = this.S;
    this.vx = 0; if (this.flying) this.vy = 0;
    const st = (g._gold = g._gold || { rocks: [], bolts: [] });
    if (t === 1) {
      const seen = (g._goldSeen = g._goldSeen || [0, 0]);
      st.short = !this.input.isHuman && seen[this.side] > 0; seen[this.side]++;
      if (st.short) { this.t = B - 12; this.inv = 40; st.who = this; st.tier = tier; st.color = fm.aura; KF.sfx('charge'); return; } // v3.3: CPU repeat = short power-up
      st.who = this; st.t0 = g.time; st.tier = tier; st.color = fm.aura;
      KF.sfx('scream', { dur: 1.1 + tier * 0.05 });
      if (!g.camFocus && !g.cine) { g.camFocus = { def: this, t: 0, gold: true }; }
      if (KF.music) KF.music.duck(0.4);
    }
    if (g.camFocus && g.camFocus.gold && g.camFocus.def === this) g.camFocus.t = t < B + 6 ? 0 : 999;
    if (t < B) {
      // build-up: charge particles, tremble, lightning, rocks rising off the ground
      if (t % 2 === 0) g.fx.chargeParticles(this, true);
      g.shake = Math.max(g.shake, 1 + t / 22);
      if (t % 3 === 0 && st.rocks.length < (KF.fxLow ? 10 : 26)) st.rocks.push({ x: this.x + rand(-70, 70) * S, y: -1, vy: -rand(0.25, 0.7), vx: 0, s: rand(2.5, 6.5), rot: rand(0, 6), vr: rand(-0.04, 0.04), float: rand(-90, -30), life: 200, burst: false, c: Math.random() < 0.5 ? '#7a6252' : '#957c68' });
      if (t % 7 === 3 || (t > 40 && t % 4 === 1)) {
        const x0 = this.x + rand(-40, 40) * S;
        st.bolts.push({ x: x0, y0: this.y - rand(70, 110) * S, y1: this.y - 2, life: 6, seed: Math.random() * 99, c: tier >= 2 ? '#bfeaff' : '#fff3b0' });
        if (t % 14 === 3) KF.sfx('zap');
      }
      if (t === 34) KF.sfx('charge');
    }
    if (t === B) {
      this.form = to; this.tfTo = null; this.ki = 50; this.flash = 6;
      g.flashScreen = 12; g.shake = 18; g.hitstop = Math.max(g.hitstop || 0, 4); KF.buzz(180); KF.sfx('goldburst');
      const cy = this.y - 36 * S;
      g.fx.ring(this.x, cy, '#ffffff', 170); g.fx.ring(this.x, cy, fm.aura, 130);
      if (KF.polish && KF.polish.shock) { KF.polish.shock(g.fx, this.x, cy, 10, 220, 26, '#fff6c8', 6); KF.polish.shock(g.fx, this.x, cy, 6, 150, 20, fm.aura, 9); KF.polish.shock(g.fx, this.x, -1, 10, 260, 30, '#ffe39a', 5, true); }
      if (this.y > -12) g.fx.crater(this.x);
      for (const r of st.rocks) { r.burst = true; const dx = r.x - this.x || rand(-1, 1); r.vx = Math.sign(dx) * rand(4, 9); r.vy = rand(-7, -2); r.life = 60; }
      const dx = o.x - this.x;
      if (Math.abs(dx) < 140 && Math.abs(o.y - this.y) < 110 && o.state !== 'ko') { o.vx = Math.sign(dx) * 10; if (o.canAct() || o.state === 'charge') { o.setState('hit'); o.hitstun = 20; } }
      if (g.camFocus && g.camFocus.gold) g.camFocus = null;
      g.camSnap = 6;
    }
    if (t > B && t % 4 === 0) g.fx.chargeParticles(this, true);
    if (t >= G.END) {
      this.setState(this.idleState()); this.inv = 0;
      if (KF.music) KF.music.duck(1);
      if (g.camFocus && g.camFocus.gold) g.camFocus = null;
    }
  };

  // keep the rocks and bolts alive, and never leave the camera stuck if the transform is interrupted
  const oUpd = F.update;
  F.update = function (g, o) {
    const r = oUpd.apply(this, arguments);
    const st = g && g._gold;
    if (st && st.who === this) {
      if (this.state === 'transform' && g.phase === 'fight' && isFinite(g.timer) && g.timer > 60) g.timer++; // the round clock pauses during the cinematic
      for (let i = st.rocks.length - 1; i >= 0; i--) {
        const k = st.rocks[i];
        if (k.burst) { k.x += k.vx; k.y += k.vy; k.vy += 0.32; k.rot += k.vr * 6; if (k.y > 0) { k.y = 0; k.vy *= -0.3; k.vx *= 0.6; } }
        else { k.y = Math.max(k.float, k.y + k.vy); k.x += Math.sin((g.time + i * 13) * 0.05) * 0.15; k.rot += k.vr; }
        if (--k.life <= 0 || (!k.burst && this.state !== 'transform')) { if (!k.burst) { k.burst = true; k.vy = 0.5; k.life = 30; } else st.rocks.splice(i, 1); }
      }
      for (let i = st.bolts.length - 1; i >= 0; i--) if (--st.bolts[i].life <= 0) st.bolts.splice(i, 1);
      if (this.state !== 'transform') {
        if (g.camFocus && g.camFocus.gold && g.camFocus.def === this) g.camFocus = null;
        if (!st.rocks.length && !st.bolts.length) g._gold = null;
      }
    }
    return r;
  };

  // drawing: world-space rocks and lightning (after the fx layer), plus a screen-space darkening + god-light
  if (KF.polish) {
    const oTop = KF.polish.drawWorldTop;
    KF.polish.drawWorldTop = function (g, ctx) {
      oTop && oTop.call(this, g, ctx);
      const st = g._gold; if (!st) return;
      for (const k of st.rocks) {
        ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.rot);
        ctx.fillStyle = k.c; ctx.strokeStyle = '#140c16'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(-k.s, -k.s * 0.4); ctx.lineTo(-k.s * 0.3, -k.s * 0.8); ctx.lineTo(k.s * 0.8, -k.s * 0.5); ctx.lineTo(k.s, k.s * 0.3); ctx.lineTo(0, k.s * 0.7); ctx.lineTo(-k.s * 0.8, k.s * 0.4); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,230,150,0.35)'; ctx.fillRect(-k.s * 0.5, -k.s * 0.6, k.s * 0.6, k.s * 0.25);
        ctx.restore();
      }
      if (st.bolts.length) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const b of st.bolts) {
          const n = 7, pts = [];
          for (let i = 0; i <= n; i++) { const k = i / n; pts.push(b.x + (i && i < n ? Math.sin(b.seed + i * 2.3) * 9 : 0), b.y0 + (b.y1 - b.y0) * k); }
          for (const [w, c] of [[4, KF.rgba(b.c, 0.35 * b.life / 6)], [1.4, 'rgba(255,255,255,' + (0.95 * b.life / 6).toFixed(2) + ')']]) {
            ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke();
          }
        }
        ctx.restore();
      }
    };
    const oScr = KF.polish.drawScreen;
    KF.polish.drawScreen = function (g, ctx, vw, vh) {
      oScr && oScr.call(this, g, ctx, vw, vh);
      const st = g._gold, f = st && st.who; if (!f || f.state !== 'transform') return;
      const t = f.t, B = G.BURST, c = g.cam, z = c.zoomFx || c.zoom;
      const sx = (f.x - c.x) * z + vw / 2, sy = (f.y - 40 * f.S - c.y) * z + vh / 2;
      const pre = Math.min(1, t / 30) * (t < B ? 1 : Math.max(0, 1 - (t - B) / 26)) * (st.short ? 0.35 : 1);
      if (pre <= 0) return;
      ctx.save();
      ctx.fillStyle = `rgba(8,4,18,${(0.55 * pre).toFixed(3)})`; ctx.fillRect(0, 0, vw, vh);
      if (!KF.fxLow) {
        ctx.globalCompositeOperation = 'lighter';
        const R = Math.max(vw, vh) * (0.35 + (t < B ? t / B * 0.2 : 0.55));
        const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
        gr.addColorStop(0, KF.rgba(st.color || '#ffd23a', 0.4 * pre)); gr.addColorStop(0.3, KF.rgba(st.color || '#ffd23a', 0.12 * pre)); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, vw, vh);
        // radiating light shafts
        ctx.translate(sx, sy); ctx.rotate(g.time * 0.01);
        ctx.fillStyle = KF.rgba('#fff2b0', 0.09 * pre);
        for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R, -R * 0.06); ctx.lineTo(R, R * 0.06); ctx.closePath(); ctx.fill(); }
      }
      ctx.restore();
    };
  }
})();
