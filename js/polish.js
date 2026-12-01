// v3.1 polish layer: effects quality + auto low-effects fallback, richer VFX (shockwaves, debris, impact lines, charge sparks,
// heat haze on beams, super cinematic glow), sound loops, music per screen/stage, animated title, cinematic-aware notices.
'use strict';
(function () {
  const P = (KF.polish = {});
  const rand = KF.rand, S = KF.settings;
  if (!['auto', 'high', 'low'].includes(S.fx)) S.fx = 'auto';
  KF.fxLow = S.fx === 'low';
  const indexRoster = () => (KF.ROSTER || []).forEach((d, i) => { d.idx = i; });
  indexRoster();

  // ---------------- performance monitor: auto low-effects ----------------
  const perf = (P.perf = { samples: [], bad: 0, good: 0, avg: 16.7, switched: 0 });
  P.setQuality = function (q) { S.fx = q; KF.saveSettings(); KF.fxLow = q === 'low' || (q === 'auto' && perf.autoLow); };
  function perfTick(dt, inFight) {
    if (!inFight || dt > 200) return;
    perf.samples.push(dt);
    // window = 90 frames or ~1.5 s, whichever comes first, so very slow phones drop to low effects quickly
    const sum = perf.samples.reduce((a, b) => a + b, 0);
    if (perf.samples.length < 90 && sum < 1500) return;
    const avg = sum / perf.samples.length; perf.samples.length = 0; perf.avg = avg;
    if (S.fx !== 'auto') return;
    if (avg > 19.5) { perf.bad++; perf.good = 0; } else if (avg < 17.4) { perf.good++; perf.bad = 0; }
    if (!perf.autoLow && perf.bad >= 2) { perf.autoLow = true; KF.fxLow = true; perf.switched++; }
    else if (perf.autoLow && perf.good >= 8) { perf.autoLow = false; KF.fxLow = false; }
  }

  // ---------------- VFX ----------------
  const FX = KF.FX, FP = FX && FX.prototype;
  if (FP) {
    FP.add = function (o) {
      const cap = KF.fxLow ? ((KF.aqTier | 0) >= 3 ? 60 : (KF.aqTier | 0) >= 2 ? 90 : 160) : 420;
      while (this.p.length >= cap) this.p.shift();
      this.p.push(Object.assign({ vx: 0, vy: 0, life: 20, max: 20, size: 3, grav: 0, kind: 'dot', color: '#fff' }, o));
    };
    FP.addQ = function (o) {
      const q = this.q || (this.q = []), cap = KF.fxLow ? ((KF.aqTier | 0) >= 3 ? 20 : (KF.aqTier | 0) >= 2 ? 30 : 50) : 160;
      while (q.length >= cap) q.shift();
      q.push(o);
    };
    const shock = (fx, x, y, r0, r1, life, color, w, flat) => fx.addQ({ k: 'shock', x, y, r0, r1, life, max: life, color, w, flat });
    const debris = (fx, x, y, n, power, color) => {
      if (KF.fxLow) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) fx.addQ({ k: 'deb', x: x + rand(-8, 8), y: Math.min(-2, y), vx: rand(-1, 1) * power, vy: -rand(0.4, 1) * power * 1.2, rot: rand(0, 6), vr: rand(-0.4, 0.4), s: rand(2, 5.5), life: 60, max: 60, color: color || (Math.random() < 0.5 ? '#6a5446' : '#8a7462') });
    };
    const lines = (fx, x, y, n, len, life, color, inward) => {
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rand(-0.2, 0.2); fx.addQ({ k: 'ray', x, y, a, len: len * rand(0.7, 1.2), life, max: life, color, inward, r: inward ? len * 1.6 : 6 }); }
    };
    P.shock = shock; P.debris = debris;
    const oSpark = FP.sparkStr;
    FP.sparkStr = function (x, y, color, str) {
      oSpark.call(this, x, y, color, str);
      const big = str === 'H', mid = str === 'M';
      shock(this, x, y, 6, big ? 70 : mid ? 42 : 26, big ? 18 : mid ? 13 : 10, '#ffffff', big ? 4 : 2.5);
      if (!KF.fxLow) shock(this, x, y, 4, big ? 48 : mid ? 30 : 18, big ? 14 : 10, color, big ? 6 : 3.5);
      if (big || mid) lines(this, x, y, big ? 12 : 7, big ? 44 : 26, big ? 9 : 7, '#ffffff');
      if (big && y > -60) { shock(this, x, -1, 10, 110, 22, '#ffe6b0', 3, true); debris(this, x, -2, 8, 5); this.dust(x, 0, 6); }
    };
    const oRing = FP.ring;
    FP.ring = function (x, y, color, size) {
      oRing.call(this, x, y, color, size);
      shock(this, x, y, size * 0.2, size * 1.25, 26, color, 3);
      if (size >= 200) { debris(this, x, y, 26, 9, '#5a4a40'); debris(this, x, y, 10, 12, '#ffb36a'); shock(this, x, -1, 20, 380, 34, '#ffd9a0', 5, true); }
    };
    const oCrater = FP.crater;
    FP.crater = function (x) { oCrater.call(this, x); debris(this, x, -2, 12, 7); shock(this, x, -1, 10, 140, 24, '#ffd9a0', 4, true); };
    const oVan = FP.vanishPuff;
    FP.vanishPuff = function (f) {
      oVan.call(this, f);
      const y = f.y - 36 * f.S;
      shock(this, f.x, y, 4, 44, 12, f.kiColor ? f.kiColor() : '#fff', 2);
      for (let i = 0; i < 6; i++) this.addQ({ k: 'ray', x: f.x + rand(-20, 20), y: y + rand(-30, 30), a: Math.random() < 0.5 ? 0 : Math.PI, len: rand(18, 34), life: 9, max: 9, color: '#ffffff', r: 4 });
    };
    const oDust = FP.dust;
    FP.dust = function (x, y, n) { oDust.call(this, x, y, n); if (n >= 6 && !KF.fxLow) debris(this, x, y - 1, Math.min(4, n >> 2), 3); };
    const oUpd = FP.update;
    FP.update = function () {
      oUpd.call(this);
      const q = this.q; if (!q) return;
      for (let i = q.length - 1; i >= 0; i--) {
        const o = q[i];
        if (o.k === 'deb') { o.x += o.vx; o.y += o.vy; o.vy += 0.35; o.rot += o.vr; if (o.y > 0) { o.y = 0; o.vy *= -0.35; o.vx *= 0.6; o.vr *= 0.5; } }
        if (--o.life <= 0) q.splice(i, 1);
      }
    };
    const oDraw = FP.draw;
    FP.draw = function (ctx) {
      const q = this.q || [];
      // debris is solid (normal blend) and drawn under the glows
      for (const o of q) if (o.k === 'deb') { const k = Math.min(1, o.life / 20); ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot); ctx.globalAlpha = k; ctx.fillStyle = o.color; ctx.fillRect(-o.s / 2, -o.s / 2, o.s, o.s * 0.7); ctx.strokeStyle = '#140c16'; ctx.lineWidth = 0.8; ctx.strokeRect(-o.s / 2, -o.s / 2, o.s, o.s * 0.7); ctx.restore(); }
      oDraw.call(this, ctx);
      ctx.globalCompositeOperation = 'lighter';
      for (const o of q) {
        const k = o.life / o.max, e = 1 - k * k; // ease-out growth
        if (o.k === 'shock') {
          const r = o.r0 + (o.r1 - o.r0) * e;
          ctx.strokeStyle = KF.rgba(o.color, 0.85 * k); ctx.lineWidth = o.w * k + 0.4;
          ctx.beginPath(); if (o.flat) ctx.ellipse(o.x, o.y, r, r * 0.16, 0, 0, 6.3); else ctx.arc(o.x, o.y, r, 0, 6.3); ctx.stroke();
        } else if (o.k === 'ray') {
          const ca = Math.cos(o.a), sa = Math.sin(o.a);
          const r0 = o.inward ? o.r * k : o.r + o.len * 0.9 * e, r1 = r0 + o.len * (o.inward ? 0.5 : k);
          ctx.strokeStyle = KF.rgba(o.color, Math.min(1, k * 1.4)); ctx.lineWidth = o.inward ? 1.2 : 2 * k + 0.5;
          ctx.beginPath(); ctx.moveTo(o.x + ca * r0, o.y + sa * r0); ctx.lineTo(o.x + ca * r1, o.y + sa * r1); ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    };
  }

  // ---------------- fighters: sound loops, dash afterimages, charge sparks ----------------
  const F = KF.Fighter && KF.Fighter.prototype;
  if (F) {
    const oUpd = F.update;
    F.update = function (g, o) {
      const r = oUpd.apply(this, arguments);
      try {
        const st = this.state, key = 'f' + this.side;
        if (g && !g.isPreview) {
          KF.sfxLoop && KF.sfxLoop(key + 'c', st === 'charge' && g.phase === 'fight', 'charge');
          KF.sfxLoop && KF.sfxLoop(key + 'b', !!(this.beam && (this.beam.phase === 'fire' || this.beam.phase === 'clash')), 'beam');
        }
        if (st === 'dash' && this.t % 3 === 0 && this.ghosts.length < 8) this.ghosts.push({ x: this.x, y: this.y, a: 0.32, cur: Object.assign({}, this.cur), facing: this.facing });
        if ((st === 'charge' || st === 'transform') && g.fx && g.time % (KF.fxLow ? 6 : 3) === 0) {
          const y = this.y - 36 * this.S;
          g.fx.addQ({ k: 'ray', x: this.x, y, a: rand(0, 6.28), len: rand(10, 18), life: 10, max: 10, color: this.kiColor(), inward: true, r: rand(40, 60) * this.S });
          if (g.time % 9 === 0) P.shock(g.fx, this.x, this.y - 2, 6, 46 * this.S, 16, this.kiColor(), 2, true);
        }
      } catch (e) {}
      return r;
    };
  }

  // ---------------- game draw hooks ----------------
  P.drawWorldTop = function (g, ctx) {
    // beam-head impact sparks
    if (KF.fxLow) return;
    for (const f of g.f) { const B = f.beam; if (B && B.phase === 'fire' && g.time % 3 === 0) { const hx = B.ox + Math.cos(B.ang) * B.len, hy = B.oy + Math.sin(B.ang) * B.len; g.fx.add({ x: hx, y: hy, vx: rand(-4, 4) - Math.cos(B.ang) * 3, vy: rand(-4, 2), kind: 'line', life: 10, max: 10, size: rand(6, 12), color: B.color }); } }
  };
  const toScr = (g, x, y, vw, vh) => { const c = g.cam, z = c.zoomFx || c.zoom; return [(x - c.x) * z + vw / 2, (y - c.y) * z + vh / 2, z]; };
  P.drawScreen = function (g, ctx, vw, vh) {
    const low = KF.fxLow;
    // super / meteor cinematic glow-up: bloom + rotating light rays around the attacker
    const C = g.cine;
    if (C && C.att && !low) {
      const [sx, sy, z] = toScr(g, C.att.x, C.att.y - 38 * C.att.S, vw, vh), kc = C.att.kiColor(), k = Math.min(1, C.t / 14) * (KF.v3 && KF.v3.cineFade ? KF.v3.cineFade(C) : 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      KF.drawGlow(ctx, kc, sx, sy, 120 * z, 0.45 * k);
      ctx.fillStyle = KF.rgba(kc, 0.07 * k);
      for (let i = 0; i < 10; i++) { const a = i * 0.628 + g.time * 0.02, L = vw; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a - 0.07) * L, sy + Math.sin(a - 0.07) * L); ctx.lineTo(sx + Math.cos(a + 0.07) * L, sy + Math.sin(a + 0.07) * L); ctx.fill(); }
      ctx.restore();
      // letterbox bars ease in
      const bar = vh * 0.07 * k; ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, vw, bar); ctx.fillRect(0, vh - bar, vw, bar);
    }
    // heat-haze distortion around firing beams (screen-space slice offsets)
    if (!low && ctx.canvas) {
      const dpr = ctx.canvas.width / vw;
      for (const f of g.f) {
        const B = f.beam; if (!B || B.phase !== 'fire') continue;
        for (const [wx, wy] of [[B.ox + Math.cos(B.ang) * B.len, B.oy + Math.sin(B.ang) * B.len]]) {
          const [sx, sy, z] = toScr(g, wx, wy, vw, vh), R = 46 * z, x0 = Math.max(0, sx - R), w = Math.min(vw, sx + R) - x0;
          if (w <= 4) continue;
          for (let y = Math.max(70, sy - R); y < Math.min(vh - 4, sy + R); y += 4) {
            const off = Math.sin(y * 0.35 + g.time * 0.6) * 2.2 * (1 - Math.abs(y - sy) / R);
            try { ctx.drawImage(ctx.canvas, x0 * dpr, y * dpr, w * dpr, 4 * dpr, x0 + off, y, w, 4); } catch (e) { break; }
          }
        }
      }
    }
  };

  // ---------------- per-frame UI glue: perf, music, title animation, notices during cinematics ----------------
  let last = performance.now(), lastGame = null, lastScreen = '', titleT = 0;
  function songFor(g) {
    if (g.opts && g.opts.song && KF.SONGS[g.opts.song]) return g.opts.song; // v3.7: story chapters can pick a track
    const opp = (g.team && g.team[1]) || [g.f[1]];
    if (opp.some((f) => f && f.def && f.def.boss)) return 'boss';
    return (g.stage && g.stage.id) || 'wastes';
  }
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = now - last; last = now;
    const ui = KF.debug && KF.debug.ui; if (!ui) return;
    const g = ui.game, inFight = ui.screen === 'game' && g && !ui.paused && !ui.frozen;
    perfTick(dt, inFight);
    // music by screen
    if (KF.music) {
      if (ui.screen !== lastScreen || g !== lastGame) {
        if (ui.screen === 'game' && g) { indexRoster(); KF.music.play(songFor(g)); }
        else if (ui.screen === 'dialog' || ui.screen === 'story' || ui.screen === 'comic') KF.music.play(KF.storySong || 'story');
        else if (ui.screen === 'result') { if (g && g.result && g.result.winner && g.result.winner.side === 0) KF.music.play('victory'); }
        else if (ui.screen !== 'game') KF.music.play('menu');
        lastScreen = ui.screen; lastGame = g;
      }
      const duck = ui.paused ? 0.35 : g && (g.cine || g.drama) ? 0.55 : 1;
      if (KF.audio && KF.audio.duck !== duck) KF.music.duck(duck);
    }
    if (ui.screen !== 'game' && KF.sfxStopAll && KF.audio && KF.audio.loops.size) KF.sfxStopAll();
    if (ui.screen === 'game' && ui.paused && KF.sfxStopAll && KF.audio && KF.audio.loops.size) KF.sfxStopAll();
    // title art breathes (30 fps)
    if (ui.screen === 'title' && KF.drawTitleArt) { titleT += dt / 16.7; if ((titleT | 0) % 2 === 0) try { KF.drawTitleArt(titleT); } catch (e) {} }
    // notices step aside during cinematics
    const busy = ui.screen === 'game' && g && !!(g.cine || g.drama || g.rush || g.wish || g.phase === 'intro');
    if (document.body.classList.contains('cine') !== busy) document.body.classList.toggle('cine', busy);
  }
  requestAnimationFrame(tick);
})();
