// v3.7 bigger supers: cinematic letterbox, dutch-angle camera roll, super cut-in portraits, impact frames,
// beam-clash struggle staging (split backdrop, growing orb, ground fissures, PUSH prompts, mash-rate gauges)
// and scenery-wrecking finishers. Render + camera only; the HUD and DOM controls stay in screen space.
'use strict';
(function () {
  const clamp = KF.clamp, lerp = KF.lerp;
  const S7 = KF.supers37 = {};
  const st = (g) => g.c37 || (g.c37 = { lb: 0, roll: 0, rollT: 0, cut: null, fin: null, imp: 0, clashMark: 0, rate: [0, 0], last: [0, 0] });

  // ---------- events (wrap g.emit once per game) ----------
  function hook(g) {
    if (g._e37 || !g.emit) return; g._e37 = true;
    const o = g.emit;
    g.emit = function (type, d) { o.call(this, type, d); try { S7.onEvent(g, type, d || {}); } catch (e) { window.__kfErr && window.__kfErr('supers37 ' + type + ': ' + e.message); } };
  }
  S7.onEvent = function (g, type, d) {
    const S = st(g);
    if (type === 'spLevel' && d.lv >= 2) cutIn(g, g.f[d.side], null, d.lv); // the move name already has its own banner
    else if (type === 'superStart' || type === 'meteorStart') { if (!S.cut || S.cut.t > 30) cutIn(g, g.f[d.side], null, 3); }
    else if (type === 'limitBreak' && d.side != null) cutIn(g, g.f[d.side], 'LIMIT BREAK', 2);
    else if (type === 'ko' && (d.super || d.meteor || (g.lastHit && g.lastHit.h && g.lastHit.h.type === 'beam'))) finisher(g, g.f[d.side], d.meteor ? 3 : 2.4);
    else if (type === 'drama') { const l = g.f.find((f) => f.def.id === d.loser); if (l) finisher(g, l, 2.8); }
  };
  function cutIn(g, f, name, lv) {
    if (!f) return; const S = st(g);
    S.cut = { f, t: 0, dur: lv >= 3 ? 64 : 50, lv, name: name || (lv >= 3 ? 'ULTIMATE!' : 'SUPER LV' + lv + '!'), side: f.side, color: f.kiColor() };
  }
  function finisher(g, loser, power) {
    const S = st(g); if (!loser) return;
    S.fin = { x: loser.x, y: loser.y - 36 * loser.S, t: 0, power };
    if (KF.scenery) KF.scenery.blast(g, loser.x, power);
    g.flashScreen = Math.max(g.flashScreen || 0, 16); g.camPunch = Math.max(g.camPunch || 0, 0.14); S.imp = 4;
    if (KF.sfx) KF.sfx('finisher', { power });
  }

  // ---------- per-step ----------
  S7.update = function (g) {
    hook(g); const S = st(g), Q = g.cine;
    const want = !!(Q || g.clash || g.drama || (S.fin && S.fin.t < 90) || (S.cut && S.cut.t < S.cut.dur) || (g.superBy && g.superFlash > 0));
    S.lb = lerp(S.lb, want ? 1 : 0, want ? 0.18 : 0.1); if (S.lb < 0.002) S.lb = 0;
    // dutch angle shot list
    let rt = 0;
    if (Q && !Q.meteor) {
      if (Q.t >= 16 && Q.t < 78) { const n = ((Q.t - 16) / 10) | 0; rt = (n % 2 ? 1 : -1) * 0.04; if ((Q.t - 16) % 10 === 0) g.camPunch = Math.max(g.camPunch || 0, 0.05); }
      else if (Q.t >= 78 && Q.t < 106) rt = 0.05 * (Q.att.facing || 1);
      else if (Q.t >= 106 && Q.t < 140) rt = -0.03 * (Q.att.facing || 1);
      if (Q.t === 112) S.imp = 3;
    } else if (Q && Q.meteor) rt = Math.sin(Q.t * 0.05) * 0.03;
    else if (g.clash) rt = Math.sin(g.clash.timer * 0.05) * 0.018;
    else if (S.fin && S.fin.t < 40) rt = 0.035;
    S.rollT = rt; S.roll = lerp(S.roll, rt, 0.12); if (Math.abs(S.roll) < 0.0005 && !rt) S.roll = 0;
    if (S.cut) { S.cut.t++; if (S.cut.t > S.cut.dur) S.cut = null; }
    if (S.fin) {
      S.fin.t++;
      // the finisher shatters the landscape: swap in the wrecked stage under the white flash (same as a STAGE BREAK)
      if (S.fin.t === 6 && !g.stageBroken && !g.training && !(g.opts && g.opts.noStageBreak) && g.stage) {
        try { g.stage = KF.buildStage(g.stage.id, Math.min(2, window.devicePixelRatio || 1), true); g.stageBroken = true; g.flashScreen = Math.max(g.flashScreen || 0, 12); } catch (e) { /* visual only */ }
      }
      if (S.fin.t > 120) S.fin = null;
    }
    if (S.imp > 0) S.imp--;
    // clash: mash-rate gauges + ground fissures under a low clash point
    const C = g.clash;
    if (C) {
      if (C.timer % 15 === 0) { S.rate = [C.pa - S.last[0], C.pb - S.last[1]].map((v) => v * 4); S.last = [C.pa, C.pb]; }
      if (C.p && C.p.y > -90 && C.timer % 28 === 0 && KF.scenery) { const sc = KF.scenery.ensure(g); sc.marks.push({ k: 'fissure', x: C.p.x + (KF.v33.hr(g, 7) - 0.5) * 40, w: 50 + KF.v33.hr(g, 11) * 30, seed: (KF.v33.hr(g, 13) * 1e6) | 0 }); if (sc.marks.length > 16) sc.marks.shift(); }
    } else { S.last = [0, 0]; S.rate = [0, 0]; }
  };

  // cinematic camera framing for the level-3 close-up (called from updateCamera); returns focus + zoom factor
  S7.cineShot = function (g, Q) {
    const a = Q.att, d = Q.def;
    if (Q.meteor) return null;
    if (Q.t >= 62) return { fx: lerp(d.x, a.x, 0.4), fy: lerp(d.y, a.y, 0.5) - 46, zk: 1.12 }; // low two-shot push-in before the finish
    return { fx: d.x, fy: d.y - 40, zk: (((Q.t - 16) / 10) | 0) % 2 ? 1.1 : 1 };
  };
  // world roll applied around screen centre (stage + world), with a small over-scale so corners never show
  S7.roll = function (g) { const S = g.c37; return S ? S.roll : 0; };

  // ---------- drawing ----------
  // behind the fighters (screen space, after the stage): clash split backdrop
  S7.drawBehind = function (g, ctx, vw, vh) {
    const C = g.clash; if (!C || !C.p || !C.a.beam || !C.b.beam) return;
    const z = g.cam.zoomFx || g.cam.zoom, px = (C.p.x - g.cam.x) * z + vw / 2, py = (C.p.y - g.cam.y) * z + vh / 2, t = g.time;
    ctx.save(); ctx.fillStyle = 'rgba(6,2,14,0.32)'; ctx.fillRect(-40, -40, vw + 80, vh + 80);
    ctx.globalCompositeOperation = 'lighter';
    for (const [f, sgn] of [[C.a, Math.sign(C.a.x - C.p.x) || -1], [C.b, Math.sign(C.b.x - C.p.x) || 1]]) {
      ctx.strokeStyle = KF.rgba(f.beam.color, 0.22); ctx.lineWidth = 3; ctx.beginPath();
      for (let i = 0; i < 22; i++) { const a = (sgn > 0 ? -Math.PI / 2 : Math.PI / 2) + (i / 21) * Math.PI * sgn * -1 + Math.sin(t * 0.1 + i) * 0.02; const r0 = 40 + ((i * 37 + t * 9) % 60), r1 = r0 + 160 + (i % 4) * 50; ctx.moveTo(px + Math.cos(a) * r0, py + Math.sin(a) * r0); ctx.lineTo(px + Math.cos(a) * r1, py + Math.sin(a) * r1); }
      ctx.stroke();
    }
    ctx.restore();
  };
  // world space (inside the camera transform, after effects): clash orb surge + lightning
  S7.drawWorld = function (g, ctx) {
    const C = g.clash; if (!C || !C.p) return;
    const S = st(g), P = C.p, t = g.time, push = Math.min(1, (S.rate[0] + S.rate[1]) / 24), r = 18 + push * 16 + Math.sin(t * 0.9) * 4;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    KF.drawGlow(ctx, '#ffffff', P.x, P.y, r * 3.2, 0.5 + push * 0.3);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 3 + Math.round(push * 4); i++) { let x = P.x, y = P.y; const a = ((t * 0.37 + i * 2.1) % 6.28); ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 6; j++) { x += Math.cos(a) * (8 + push * 6) + Math.sin(t + i * 3 + j) * 5; y += Math.sin(a) * (8 + push * 6) + Math.cos(t * 1.3 + j) * 5; ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.globalAlpha = 0.5; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y, r * (1.6 + (t % 12) / 6), 0, 6.3); ctx.stroke();
    ctx.restore();
  };
  // screen space, after the world (before the HUD): impact frame, finisher shatter, letterbox, cut-in, clash prompts
  S7.drawScreen = function (g, ctx, vw, vh) {
    const S = g.c37; if (!S) return;
    const z = g.cam.zoomFx || g.cam.zoom, scr = (x, y) => [(x - g.cam.x) * z + vw / 2, (y - g.cam.y) * z + vh / 2];
    if (S.imp > 0) { ctx.save(); ctx.globalAlpha = 0.18 * S.imp; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, vw, vh); ctx.restore(); }
    if (S.fin && S.fin.t < 70) {
      const F = S.fin, k = 1 - F.t / 70, [cx, cy] = scr(F.x, F.y);
      ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.4);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.2;
      let sd = 4242; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + R() * 0.3; let x = cx, y = cy; ctx.beginPath(); ctx.moveTo(x, y); const L = (120 + R() * 260) * Math.min(1, F.t / 6); for (let s = 0; s < 6; s++) { const d = L / 6; x += Math.cos(a + (R() - 0.5) * 0.6) * d; y += Math.sin(a + (R() - 0.5) * 0.6) * d; ctx.lineTo(x, y); } ctx.stroke(); }
      if (F.t < 8) { ctx.globalAlpha = (8 - F.t) / 8 * 0.7; ctx.fillStyle = '#fff6e0'; ctx.fillRect(0, 0, vw, vh); }
      ctx.restore();
    }
    // letterbox bars (HUD and controls are drawn on top of these)
    if (S.lb > 0) { const h = Math.round(vh * 0.085 * S.lb); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, vw, h); ctx.fillRect(0, vh - h, vw, h); }
    if (S.cut) drawCut(g, ctx, vw, vh, S.cut);
    const C = g.clash;
    if (C) {
      const tl = C.a.side === 0 ? C.t : 1 - C.t, y = 112, rate = C.a.side === 0 ? S.rate : [S.rate[1], S.rate[0]];
      ctx.save(); ctx.textAlign = 'center'; ctx.font = '900 italic 13px system-ui, sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#000';
      const lab = (txt, x, col) => { ctx.strokeText(txt, x, y); ctx.fillStyle = col; ctx.fillText(txt, x, y); };
      const w = Math.min(320, vw * 0.4);
      lab(Math.round(rate[0]) + '/s', vw / 2 - w / 2 + 18, '#ffffff'); lab(Math.round(rate[1]) + '/s', vw / 2 + w / 2 - 18, '#ffffff');
      if (tl > 0.72 && g.time % 20 < 14) { ctx.font = '900 italic 20px system-ui, sans-serif'; lab('PUSH!', vw / 2 - w / 2 - 34, '#ffe14a'); }
      if (tl < 0.28 && g.time % 20 < 14) { ctx.font = '900 italic 20px system-ui, sans-serif'; lab('HOLD ON!', vw / 2 + w / 2 + 44, '#ff8a8a'); }
      ctx.restore();
    }
  };
  // ---------- cut-in panel with a close-up portrait ----------
  const portraitCache = new Map();
  function portrait(f) {
    const key = f.def.id + '|' + (f.form || 0) + '|' + (f.pal || 0) + '|' + (f.costume || 0);
    let c = portraitCache.get(key); if (c && !(c._lo && c._gen !== KF.spriteGen)) return c;
    // v3.9.2: devicePixelRatio-sized (up to 3) and drawn from the HD portrait frames; redrawn once they have loaded
    const R = Math.min((KF.aqTier | 0) >= 2 ? 1 : KF.fxLow ? 2 : 3, Math.max(1, devicePixelRatio || 1)); c = document.createElement('canvas'); c.width = Math.round(360 * R); c.height = Math.round(260 * R); const x = c.getContext('2d');
    if (KF.hdPreload && !(KF.hdCheap && KF.hdCheap())) KF.hdPreload(f.def.baseId || f.def.id);
    try {
      const pose = (KF.POSES && (KF.POSES.charge || KF.POSES.guard)) || {};
      const ff = { def: f.def, form: f.form || 0, pal: f.pal || 0, costume: f.costume || 0, cur: Object.assign({}, pose), x: 0, y: 0, facing: 1, flash: 0, t: 40, anim: 40, vx: 0, state: 'charge', hp: f.hp, maxHp: f.maxHp };
      const tmp = document.createElement('canvas').getContext('2d'); KF.drawFighter(tmp, ff);
      const h = ff._head || [0, -70], k = 6.1;
      x.scale(R, R); x.translate(180 - h[0] * k, 140 - h[1] * k); x.scale(k / f.def.scale, k / f.def.scale); delete ff._sec;
      if (KF.withHD) KF.withHD(() => KF.drawFighter(x, ff)); else KF.drawFighter(x, ff);
      c._lo = ff._lo !== false; c._gen = KF.spriteGen || 0;
    } catch (e) { /* portrait is decoration */ }
    if (portraitCache.size > 40) portraitCache.clear();
    portraitCache.set(key, c); return c;
  }
  S7.portrait = portrait;
  // v3.7 beam hand: the front-hand point of the beamFire pose in the fighter's local (pre-scale) units, cached per fighter.
  // Rendered once off-screen with a throwaway object, so it is deterministic and independent of what is on screen.
  const handCache = {};
  KF.beamHand = function (f) {
    const d = f && f.def; if (!d) return null; const key = d.id + '|' + (f.costume || 0); if (handCache[key]) return handCache[key];
    try {
      const pose = KF.POSES.beamFire || KF.POSES.blast, ff = { def: d, form: 0, pal: 0, costume: f.costume || 0, cur: Object.assign({}, pose), x: 0, y: 0, facing: 1, flash: 1, alpha: 0.5, t: 0, anim: 0, vx: 0, state: 'beam', hp: 1, maxHp: 1 };
      const c = document.createElement('canvas'); c.width = c.height = 2; KF.drawFighter(c.getContext('2d'), ff);
      const h = ff._hand; if (!h || !isFinite(h[0]) || !isFinite(h[1])) return null;
      handCache[key] = [h[0] + 3, h[1]]; return handCache[key]; // a little ahead of the palm
    } catch (e) { return null; }
  };
  function drawCut(g, ctx, vw, vh, C) {
    const t = C.t, open = Math.min(1, t / 6), close = Math.min(1, (C.dur - t) / 6), k = Math.min(open, close);
    if (k <= 0) return;
    const left = C.side === 0, cy = vh * 0.37, hh = 62 * k, sk = 40, col = C.color;
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-20, cy - hh + sk * 0.3); ctx.lineTo(vw + 20, cy - hh - sk * 0.3); ctx.lineTo(vw + 20, cy + hh - sk * 0.3); ctx.lineTo(-20, cy + hh + sk * 0.3); ctx.closePath();
    const gr = ctx.createLinearGradient(0, cy - hh, 0, cy + hh); gr.addColorStop(0, 'rgba(10,6,20,0.92)'); gr.addColorStop(0.5, KF.rgba(col, 0.55)); gr.addColorStop(1, 'rgba(10,6,20,0.92)');
    ctx.fillStyle = gr; ctx.fill(); ctx.save(); ctx.clip();
    // streaking speed lines
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = KF.rgba(col, 0.5); ctx.lineWidth = 2;
    ctx.beginPath(); for (let i = 0; i < 18; i++) { const y = cy - hh + ((i * 37) % (hh * 2 + 1)), x0 = ((i * 151 + t * (left ? 38 : -38)) % (vw + 300) + vw + 300) % (vw + 300) - 150; ctx.moveTo(x0, y); ctx.lineTo(x0 + (left ? -1 : 1) * (80 + (i % 4) * 40), y); } ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    // portrait slides in from its own side
    const P = portrait(C.f), pw = 300 * Math.max(0.6, hh / 62 * 0.95), ph = pw * 260 / 360, slide = (1 - open) * 120;
    ctx.save(); const px = left ? 60 - slide : vw - 60 + slide; ctx.translate(px, cy); if (!left) ctx.scale(-1, 1); ctx.drawImage(P, -pw * 0.3, -ph * 0.58, pw, ph); ctx.restore();
    ctx.restore();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-20, cy - hh + sk * 0.3); ctx.lineTo(vw + 20, cy - hh - sk * 0.3); ctx.moveTo(-20, cy + hh + sk * 0.3); ctx.lineTo(vw + 20, cy + hh - sk * 0.3); ctx.stroke();
    // move name, big and slanted, on the opposite side to the portrait
    const tx = left ? vw * 0.62 + (1 - open) * 80 : vw * 0.38 - (1 - open) * 80;
    ctx.translate(tx, cy + 8); ctx.rotate(-0.05); ctx.textAlign = 'center';
    const fs = Math.min(34, vw * 0.042) * (C.lv >= 3 ? 1.12 : 1);
    ctx.font = `900 italic ${fs}px system-ui, sans-serif`; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.strokeText(C.name.toUpperCase(), 0, 0);
    const tg = ctx.createLinearGradient(0, -fs, 0, 4); tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, KF.rgba(col, 1)); ctx.fillStyle = tg; ctx.fillText(C.name.toUpperCase(), 0, 0);
    ctx.font = '800 12px system-ui, sans-serif'; ctx.lineWidth = 3; ctx.strokeText(C.f.def.name.toUpperCase() + (C.lv >= 3 ? ' · ULTIMATE' : ' · SUPER'), 0, -fs - 4); ctx.fillStyle = '#ffe9a8'; ctx.fillText(C.f.def.name.toUpperCase() + (C.lv >= 3 ? ' · ULTIMATE' : ' · SUPER'), 0, -fs - 4);
    ctx.restore();
  }

  // ---------- hooks ----------
  const GP = KF.Game.prototype;
  const oStep = GP.step; GP.step = function () { const r = oStep.apply(this, arguments); try { S7.update(this); } catch (e) { window.__kfErr && window.__kfErr('supers37: ' + e.message); } return r; };
  const oNR = GP.newRound; GP.newRound = function () { if (this.c37) { this.c37.fin = null; this.c37.cut = null; this.c37.roll = 0; } return oNR.apply(this, arguments); };
})();
