// v4.2 cel ki aura. Replaces the v3.8 egg-shaped flame (still there as the fallback: KF.aura42.on = false).
// The aura is built from the fighter's own skeleton (same joint maths as sprite38.js) so it hugs the outline in every
// pose: round-capped bone capsules grown outward + flame tongues that rise from the shoulders, head, arms and back
// and flicker "on threes". Three flat cel tones (bright edge line, saturated body, light inner band) are each ONE cached
// Path2D (a union by winding, so bones never stack alpha) filled straight onto the main canvas: no offscreen raster. On top: rising particle
// trail, ground rings + dust + floating pebbles while charging, a burst-up when charging / transforming starts, and
// electric crackle (in front of the fighter) for Golden Ascension and higher forms. It also feeds a flicker value
// (f._a42k) to the v4.0 lighting so the rim light and floor pool pulse with the flames.
// Quality: KF.fxLow = 2 tones, lower res, few particles; auto tier 0 = everything. Render only: no Math.random, no
// gameplay state is touched (hash noise from the frame counter only), so replays / parity stay identical.
'use strict';
(function () {
  if (!KF.drawAura) return;
  const TAU = Math.PI * 2;
  const hash = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const TC = new Map(); const tint = (c, k) => { const key = c + k; let v = TC.get(key); if (!v) { try { v = KF.shade(c, k); } catch (e) { v = c; } TC.set(key, v); } return v; };
  const RG = new Map(); const rgba = (c, a) => { let v = RG.get(c); if (!v) { const [r, g, b] = KF.hexToRgb(c); v = `rgba(${r},${g},${b},`; RG.set(c, v); } return v + a.toFixed(3) + ')'; };
  const goldOf = (f) => { const fm = f.def && f.def.forms && f.def.forms[f.form]; return (fm && fm.gold) || 0; };
  const oAura = KF.drawAura;
  const RICH = { nt: 3, inner: 1, nA: 19 }; // title / select / results portraits get the full 3-tone cel aura
  const A = (KF.aura42 = { on: true, n: 0, off: new Set(), cfg: { nt: 2, inner: 0, nA: 19 } }); // off: debug part switches (redraw, blit, parts, ground, burst, crackle)
  const dir = (a) => [Math.sin(a), Math.cos(a)];

  // ---------- skeleton (fighter-local units, x = forward, y = down; feet at 0) ----------
  function skel(f) {
    const P = KF.POSES || {}, p = f.cur || P.guard || {}, rot = p.rot || 0, lie = Math.abs(Math.sin(rot)), hy = p.hy || 0;
    const b = (f.def && f.def.build) || {}, big = (b.chest || 15) > 17.5, fem = !!b.female, kid = f.def && f.def.id === 'kiro';
    const sw = big ? 1.12 : fem ? 0.84 : kid ? 0.9 : 1;
    const hip = [p.hx || 0, -38 + 5 * lie + hy], tor = p.torso || 0;
    const td = [Math.sin(tor), -Math.cos(tor)], neck = [td[0] * 21, td[1] * 21], shp = [neck[0] - td[0] * 2.6, neck[1] - td[1] * 2.6], perp = [-td[1], td[0]];
    const fs = [shp[0] + perp[0] * 2.4 * sw, shp[1] + perp[1] * 2.4 * sw], bs = [shp[0] - perp[0] * 3.6 * sw, shp[1] - perp[1] * 3.6 * sw];
    const arm = (q, a1, a2) => { const d1 = dir(a1 || 0), e = [q[0] + d1[0] * 11.4, q[1] + d1[1] * 11.4], d2 = dir((a1 || 0) + (a2 || 0)); return [e, [e[0] + d2[0] * 11.6, e[1] + d2[1] * 11.6]]; };
    const leg = (a1, a2) => { const d1 = dir(a1 || 0), k = [d1[0] * 16.3, d1[1] * 18], d2 = dir((a1 || 0) - (a2 || 0)); return [k, [k[0] + d2[0] * 15.3, k[1] + d2[1] * 17]]; };
    const [fE, fH] = arm(fs, p.fs, p.fe), [bE, bH] = arm(bs, p.bs, p.be), [fK, fA] = leg(p.fh, p.fk), [bK, bA] = leg(p.bh, p.bk);
    const nk = tor + (p.head || 0) * 0.5, hc = [neck[0] + Math.sin(nk) * 8.5, neck[1] - Math.cos(nk) * 8.5];
    const c = Math.cos(rot), sn = Math.sin(rot), L = (q) => [hip[0] + q[0] * c - q[1] * sn, hip[1] + q[0] * sn + q[1] * c];
    return { H: L([0, 0]), N: L(neck), FS: L(fs), BS: L(bs), FE: L(fE), FH: L(fH), BE: L(bE), BH: L(bH), FK: L(fK), FA: L(fA), BK: L(bK), BA: L(bA), HC: L(hc),
      wT: (b.chest || 15) * 0.62, wA: (b.arm || 5.5) * 0.95, wL: (b.leg || 8.5) * 0.9, hr: big ? 9.5 : 9 };
  }
  // the grown body silhouette as ONE path: round-capped bone capsules + head, all wound clockwise so the nonzero fill
  // is a clean union (no alpha stacking where bones overlap) and it can be filled straight onto the main canvas
  function cap(P, a, b, r) {
    const th = Math.atan2(b[1] - a[1], b[0] - a[0]), h = Math.PI / 2;
    P.moveTo(b[0] + Math.cos(th - h) * r, b[1] + Math.sin(th - h) * r); P.arc(b[0], b[1], r, th - h, th + h, false); P.arc(a[0], a[1], r, th + h, th + 3 * h, false); P.closePath();
  }
  function body(P, K, g) {
    const seg = (w, ...pts) => { for (let i = 1; i < pts.length; i++) cap(P, pts[i - 1], pts[i], w / 2 + g); };
    seg(K.wT, K.H, K.N); seg(K.wT * 0.8, [K.H[0], K.H[1] + 3], K.H);
    seg(K.wL, K.H, K.FK, K.FA); seg(K.wL, K.H, K.BK, K.BA);
    seg(K.wA, K.FS, K.FE, K.FH); seg(K.wA, K.BS, K.BE, K.BH);
    const r = K.hr + 1.5 + g; P.moveTo(K.HC[0] + r, K.HC[1] - 1.5); P.arc(K.HC[0], K.HC[1] - 1.5, r, 0, TAU, false); P.closePath();
  }
  // flame tongues: anchors on the silhouette, rising straight up (world up), leaning with movement
  // [joint, weight (height), x offset, y offset]: a tall crown, licks off the shoulders / back / arms, short ones low down
  const ANCH = [['HC', 1.0, 0, -9], ['HC', 0.85, -7, -7], ['HC', 0.8, 7, -7], ['HC', 0.7, -12, -2], ['HC', 0.66, 12, -2],
    ['BS', 0.72, -9, -1], ['FS', 0.66, 9, -1], ['N', 0.64, -14, 8], ['N', 0.6, 13, 8], ['H', 0.55, -14, -10], ['H', 0.5, 14, -10],
    ['BE', 0.45, -5, 0], ['FE', 0.42, 5, 0], ['H', 0.42, -15, 4], ['H', 0.38, 15, 4], ['BH', 0.34, 0, -2], ['FH', 0.32, 0, -2], ['BK', 0.26, -7, 0], ['FK', 0.26, 7, 0]];
  function tongues(x, K, g, hk, step, seed, lean, n) { // x = the tone's Path2D; tongues are wound clockwise too
    for (let i = 0; i < n; i++) {
      const [nm, wgt, ox, oy] = ANCH[i], q = K[nm]; if (!q) continue;
      const bx = q[0] + ox, by = q[1] + oy;
      const fl = 0.5 + 0.75 * hash(i * 7 + seed, step) + 0.15 * Math.sin(step * 0.9 + i * 1.7);
      const h = (6 + 24 * wgt) * hk * fl + g * 1.2, w = (2 + 1.8 * wgt) + g * 0.45;
      const sway = (hash(i + seed * 3, step >> 1) - 0.5) * 5 + lean * h * 0.5, tx = bx + sway, ty = by - g - h, curl = (hash(i + 99, step >> 1) - 0.5) * w * 1.6;
      // bulging cel flame: out and up from the base, then a thin curled tip
      x.moveTo(bx - w, by);
      x.bezierCurveTo(bx - w * 1.2, by - h * 0.4, tx - w * 0.25 + curl, ty + h * 0.22, tx, ty); // sharp cel tip
      x.bezierCurveTo(tx + w * 0.15 + curl, ty + h * 0.3, bx + w * 1.15, by - h * 0.32, bx + w, by);
      x.closePath();
    }
  }
  // ---------- per-fighter state: cached tone paths, burst timer ----------
  const BUF = new WeakMap();
  function st(f) { let s = BUF.get(f); if (!s) { s = { paths: null, key: '', last: '', burst: -999, form: f.form || 0, lastT: -1 }; BUF.set(f, s); } return s; }

  KF.drawAura = function (ctx, f, color, strength) {
    if (!A.on || !f || !f.def || !ctx.getTransform) return oAura.call(this, ctx, f, color, strength);
    A.n++;
    const def = f.def, S = def.scale * (f.sizeMul || 1), t = (f.anim != null ? f.anim : f.t) || 0, low = !!KF.fxLow, step = Math.floor(t / (f.state === 'transform' ? 2 : 3)); // flames on threes (on twos while transforming)
    const gold = goldOf(f), form = f.form || 0, col = color || '#7fd0ff';
    const s = Math.max(0.3, gold ? Math.max(strength, 0.75) : strength), seed = (def.idx || 0) * 31 + (f.side || 0) * 7;
    const S0 = st(f);
    // burst-up when charging / transforming starts or the form goes up
    const stt = f.state || '';
    if ((stt === 'transform' && S0.last !== 'transform') || (stt === 'charge' && S0.last !== 'charge' && t - S0.lastT > 3) || form > S0.form) S0.burst = t;
    if (S0.lastT !== t) { S0.last = stt; S0.lastT = t; S0.form = form; }
    const bk = Math.max(0, 1 - (t - S0.burst) / 26), burst = bk > 0 ? bk * bk : 0;
    const charging = stt === 'charge' || stt === 'transform';
    const K = skel(f);
    const facing = f.facing || 1, lean = (Math.sin(t * 0.05) * 0.12 - (f.vx || 0) * 0.05) * facing;
    const hk = (0.7 + 0.5 * s) * (1 + burst * 1.2), grow = 3.5 + 4 * s + burst * 3;
    // lighting feed (v4.0 rim + floor pool)
    f._a42k = (0.85 + 0.3 * hash(seed + 9, step)) * (1 + burst * 0.9); f._a42t = t;
    // the flames animate on threes: rebuild the tone paths only when the flame step, state, pose or size bucket changes
    const p = f.cur || {}, key = step + '|' + stt + '|' + form + '|' + (s * 8 | 0) + '|' + (burst * 6 | 0) + '|' + (low ? 1 : 0) + (f instanceof KF.Fighter ? 'f' : 'm') + '|' + (((p.torso || 0) * 20) | 0) + ((p.fs || 0) * 10 | 0) + ((p.fh || 0) * 10 | 0) + ((p.rot || 0) * 10 | 0) + ((p.hy || 0) | 0);
    if (S0.key !== key && !A.off.has('redraw')) {
      S0.key = key;
      const C = (KF.Fighter && !(f instanceof KF.Fighter)) ? RICH : A.cfg, nT = low ? 9 : Math.min(ANCH.length, C.nA);
      // cel tones: [grow, colour, tongue height, alpha]: bright crisp edge line, saturated body, lighter inner band
      const tones = low ? [[grow + 1.2, tint(col, 0.72), 1.02, 0.55], [grow, tint(col, 0.1), 1, 0.6]]
        : [[grow + 1.4, tint(col, 0.78), 1.03, 0.6], [grow, tint(col, 0.08), 1, 0.62], [grow * 0.45, tint(col, 0.55), 0.5, 0.7]];
      if (!low && C.nt === 2) tones.splice(2, 1); // 2-tone: bright cel edge + saturated body (the inner band is the costliest per pixel)
      S0.paths = tones.map(([gg, c, hm, al], i) => { const P = new Path2D(); body(P, K, gg); if (C.inner || i < 2 || low) tongues(P, K, gg, hk * hm, step + i * 3, seed + i * 5, lean, nT); return [P, c, al]; });
      A.redraws = (A.redraws || 0) + 1;
    }
    // draw: behind the fighter, flipped with facing, in world units (vector = crisp at any zoom, no offscreen raster)
    const a0 = ctx.globalAlpha, kA = Math.min(1.25, 0.72 + 0.32 * s + burst * 0.2);
    ctx.save(); ctx.translate(f.x, f.y); ctx.scale(facing * S, S);
    if (S0.paths && !A.off.has('blit')) for (const [P, c, al] of S0.paths) { ctx.globalAlpha = a0 * Math.min(0.92, al * kA); ctx.fillStyle = c; ctx.fill(P); }
    ctx.globalAlpha = a0;
    ctx.globalCompositeOperation = 'lighter';
    // rising particle trail (cel diamonds)
    const nP = A.off.has('parts') ? 0 : low ? 4 : Math.round(6 + 8 * Math.min(1.3, s) + burst * 8);
    // batched: one path per colour (white sparks / tinted sparks)
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath(); let any = 0;
      for (let k = pass; k < nP; k += 2) {
        const life = 34 + 20 * hash(k, seed), ph = ((t + k * 13.7 + hash(k, 5) * life) % life) / life;
        const x0 = (hash(k * 3 + seed, Math.floor((t + k * 13.7) / life)) - 0.5) * (40 + 20 * s), y0 = 6 - ph * (70 + 60 * s) * (1 + burst * 0.6);
        const sz = (1.3 + 1.4 * hash(k, 11)) * (1 - ph * 0.75); if (sz < 0.4) continue; any = 1;
        ctx.moveTo(x0, y0 - sz * 1.8); ctx.lineTo(x0 + sz, y0); ctx.lineTo(x0, y0 + sz * 1.8); ctx.lineTo(x0 - sz, y0); ctx.closePath();
      }
      if (any) { ctx.fillStyle = pass ? rgba(tint(col, 0.55), Math.min(1, (0.5 + 0.3 * s) * a0)) : rgba('#ffffff', Math.min(1, (0.45 + 0.3 * s) * a0)); ctx.fill(); }
    }
    // ground: rings, dust and pebbles while charging (only on the floor)
    const onFloor = (f.y || 0) > -6 && f.cur && !f._bench;
    if ((charging || burst > 0.05) && onFloor && !A.off.has('ground')) {
      ctx.lineWidth = low ? 1.6 : 2.2;
      const nR = low ? 1 : 3;
      for (let k = 0; k < nR; k++) {
        const ph = ((t * 1.1 + k * 17) % 50) / 50, rx = 16 + ph * 64 * (0.8 + 0.3 * s), al = (1 - ph) * 0.55 * a0;
        ctx.strokeStyle = rgba(tint(col, 0.35), al); ctx.beginPath(); ctx.ellipse(0, 1, rx, rx * 0.16, 0, 0, TAU); ctx.stroke();
      }
      if (burst > 0.05) { const rx = 20 + (1 - bk) * 120; ctx.lineWidth = 3.5 * bk + 0.5; ctx.strokeStyle = rgba('#ffffff', 0.7 * bk * a0); ctx.beginPath(); ctx.ellipse(0, 1, rx, rx * 0.17, 0, 0, TAU); ctx.stroke(); }
      if (!low) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.beginPath(); // dust puffs rolling outward on both sides (one path: size shrinks instead of fading)
        for (let k = 0; k < 10; k++) {
          const life = 30, ph = ((t + k * 7.3) % life) / life, sd = k % 2 ? 1 : -1, dx = sd * (14 + ph * 58 + hash(k, 2) * 10), dy = -ph * (6 + 8 * hash(k, 4)), rr = (2.5 + 5 * ph) * (0.8 + 0.4 * hash(k, 6)) * (1 - ph * ph);
          if (rr < 0.5) continue; ctx.moveTo(dx + rr, dy); ctx.arc(dx, dy, rr, 0, TAU);
        }
        ctx.fillStyle = `rgba(222,204,178,${(0.24 * a0).toFixed(3)})`; ctx.fill();
        ctx.fillStyle = tint(col, -0.55);
        ctx.beginPath(); ctx.globalAlpha = 0.8 * a0;
        for (let k = 0; k < 4; k++) { // small rocks floating up in the ki pressure (tinted by the aura), shrinking in and out
          const life = 70, ph = ((t * 0.8 + k * 17) % life) / life, px0 = (hash(k, 21) - 0.5) * 74, py0 = -ph * 46, sz = (0.9 + hash(k, 22) * 1.1) * Math.sin(ph * Math.PI);
          if (sz < 0.3) continue; ctx.moveTo(px0 - sz, py0); ctx.lineTo(px0 - sz * 0.3, py0 - sz); ctx.lineTo(px0 + sz, py0 - sz * 0.4); ctx.lineTo(px0 + sz * 0.5, py0 + sz * 0.8); ctx.closePath();
        }
        ctx.fill();
        ctx.globalAlpha = a0;
      }
    }
    // burst-up: a cel light column rising off the fighter
    if (burst > 0.05 && !low && !A.off.has('burst')) {
      ctx.globalCompositeOperation = 'lighter';
      const w = 18 + 16 * bk, h = 150 + 90 * (1 - bk);
      ctx.fillStyle = rgba(tint(col, 0.45), 0.2 * bk * a0); ctx.beginPath(); ctx.moveTo(-w, 4); ctx.lineTo(-w * 0.35, -h); ctx.lineTo(w * 0.35, -h); ctx.lineTo(w, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.22 * bk * a0); ctx.beginPath(); ctx.moveTo(-w * 0.4, 4); ctx.lineTo(-w * 0.12, -h * 0.9); ctx.lineTo(w * 0.12, -h * 0.9); ctx.lineTo(w * 0.4, 4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // crackle is drawn in front of the fighter (see drawFighter below)
    f._a42 = { t, s, col, gold, form, K, burst, seed }; f._a42core = t; // sprite38 skips its head glow this frame
  };

  // ---------- electric crackle in FRONT of the fighter (gold / higher forms / transforming) ----------
  function crackle(ctx, f, R) {
    const lvl = R.gold ? R.gold : R.form >= 2 ? 1 : f.state === 'transform' ? 1 : 0; if (!lvl) return;
    const low = !!KF.fxLow, sp = Math.floor(R.t / 3), n = low ? 1 : 1 + lvl + (R.burst > 0.2 ? 2 : 0), K = R.K;
    const ring = [K.HC, K.FS, K.FE, K.FH, K.FK, K.FA, K.BA, K.BK, K.BH, K.BE, K.BS]; // around the outline
    const S = f.def.scale * (f.sizeMul || 1), cx0 = (K.H[0] + K.N[0]) / 2, cy0 = (K.H[1] + K.N[1]) / 2;
    ctx.save(); ctx.translate(f.x, f.y); ctx.scale((f.facing || 1) * S, S); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'miter';
    const c1 = R.gold ? '#9fe8ff' : tint(R.col, 0.45);
    for (let k = 0; k < n; k++) {
      if (hash(k + 17 + R.seed, sp) < (lvl >= 2 ? 0.3 : 0.5)) continue;
      const i0 = (hash(k, sp) * ring.length) | 0, a = ring[i0], b = ring[(i0 + 1 + (hash(k + 40, sp) < 0.5 ? 0 : 1)) % ring.length];
      // bolt hops between neighbouring outline points, pushed outside the body, zig-zagging (redrawn on threes)
      const out = (q, d) => { const dx = q[0] - cx0, dy = q[1] - cy0, l = Math.hypot(dx, dy) || 1; return [q[0] + dx / l * d, q[1] + dy / l * d]; };
      const A0 = out(a, 7 + 5 * hash(k + 3, sp)), B0 = out(b, 7 + 5 * hash(k + 5, sp));
      ctx.beginPath(); ctx.moveTo(A0[0], A0[1]);
      for (let j = 1; j <= 5; j++) { const u = j / 5, q = out([A0[0] + (B0[0] - A0[0]) * u, A0[1] + (B0[1] - A0[1]) * u], 4 * Math.sin(u * Math.PI)); ctx.lineTo(q[0] + (hash(k * 9 + j, sp) - 0.5) * (j < 5 ? 12 : 0), q[1] + (hash(k * 7 + j, sp + 1) - 0.5) * (j < 5 ? 12 : 0)); }
      ctx.globalAlpha = 0.9; ctx.strokeStyle = c1; ctx.lineWidth = 2.2; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.8; ctx.stroke();
    }
    ctx.restore();
  }
  const oDF = KF.drawFighter;
  KF.drawFighter = function (ctx, f) {
    const r = oDF.apply(this, arguments);
    const R = f && f._a42;
    if (A.on && !A.off.has('crackle') && R && R.t === ((f.anim != null ? f.anim : f.t) || 0)) { try { crackle(ctx, f, R); } catch (e) {} }
    return r;
  };
  A.skel = skel;
})();
