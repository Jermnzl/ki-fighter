// v3.8 "90s TV cel" FX: flickering flame auras (animated on twos) with electric sparks for gold forms, impact frames
// (inverted / black-and-white flash frames on big hits), focus + speed lines, attack smears, flat-cel explosions,
// cel energy beams (white core, coloured rim, shimmering edge, spiky head), charge / transform camera push-ins and a
// retro TV filter (film grain or VHS). Render + camera only: gameplay, hitboxes and the RNG are untouched.
'use strict';
(function () {
  if (!KF.Game) return;
  const TAU = Math.PI * 2, GP = KF.Game.prototype;
  const A = (KF.anime38 = {});
  KF.CEL38 = true;
  if (KF.settings.tv == null) KF.settings.tv = 1;        // 0 off, 1 film grain, 2 VHS
  if (KF.settings.impact == null) KF.settings.impact = true; // impact frames (photosensitivity toggle)
  const hash = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const shadeC = new Map(); const tint = (c, k) => { const key = c + k; let v = shadeC.get(key); if (!v) { try { v = KF.shade(c, k); } catch (e) { v = c; } shadeC.set(key, v); } return v; };
  const st = (g) => g.a38 || (g.a38 = { imp: 0, impN: 0, impLast: -999, ix: 0, iy: 0, booms: [], tr: [[], []], pz: 0 });
  const goldOf = (f) => { const fm = f.def && f.def.forms && f.def.forms[f.form]; return (fm && fm.gold) || 0; };

  // ---------------- flame aura ----------------
  function flame(ctx, cx, cy, rx, ry, n, tongue, step, seed, lean) {
    // egg-shaped body hug with flame tongues that rise vertically (taller at the crown), flared at the feet
    const P = (a, k) => { const sn = Math.sin(a), fl = sn > 0.3 ? 1 + (sn - 0.3) * 0.35 : 1; return [cx + Math.cos(a) * rx * k * fl, Math.min(5, cy + sn * ry * k * (sn > 0 ? 0.92 : 1))]; };
    ctx.beginPath();
    const da = TAU / n;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI / 2 + i * da + da * 0.5, am = a0 + da * 0.5, a1 = a0 + da;
      const u = Math.max(0, -Math.sin(am)), hk = 0.55 + 0.65 * hash(i + seed, step);
      const v0 = P(a0, 0.92), v1 = P(a1, 0.92), m = P(am, 0.98);
      let dx = Math.cos(am) * (1 - u * 0.85) + lean * u, dy = Math.sin(am) * (1 - u * 0.85) - (0.45 + u);
      const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      const L = ry * tongue * (0.1 + 0.42 * Math.pow(u, 1.2)) * hk, tp = [m[0] + dx * L, Math.min(5, m[1] + dy * L)];
      const px = -dy * L * 0.16, py = dx * L * 0.16;
      if (i === 0) ctx.moveTo(v0[0], v0[1]);
      ctx.quadraticCurveTo(v0[0] + (tp[0] - v0[0]) * 0.62 - px, v0[1] + (tp[1] - v0[1]) * 0.62 - py, tp[0], tp[1]);
      ctx.quadraticCurveTo(tp[0] + (v1[0] - tp[0]) * 0.38 + px, tp[1] + (v1[1] - tp[1]) * 0.38 + py, v1[0], v1[1]);
    }
    ctx.closePath();
  }
  function spark(ctx, cx, cy, rx, ry, step, k) { // zig-zag bolt that crawls along the aura edge (never across the face)
    const a0 = hash(k + 3, step) * TAU, sw = (hash(k + 5, step) < 0.5 ? -1 : 1) * (0.55 + hash(k + 8, step) * 0.4);
    ctx.beginPath();
    for (let j = 0; j <= 6; j++) { const a = a0 + sw * j / 6, r = 0.9 + (j % 2 ? 0.16 : -0.04) + hash(k * 11 + j, step) * 0.1; const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  }
  const oAura = KF.drawAura;
  KF.drawAura = function (ctx, f, color, strength) {
    if (KF.CEL38 === false || !f || !f.def) return oAura.call(this, ctx, f, color, strength);
    const def = f.def, S = def.scale * (f.sizeMul || 1), t = (f.anim != null ? f.anim : f.t) || 0, step = Math.floor(t / 2), low = KF.fxLow;
    const g = goldOf(f), s = Math.max(0.3, g ? Math.max(strength, 0.8) : strength), col = color || '#7fd0ff';
    const seed = (def.idx || 0) * 31 + (f.side || 0) * 7;
    ctx.save(); ctx.translate(f.x, f.y); ctx.scale(S, S);
    const rx = 22 + 7 * s, ry = 44 + 6 * s, cy = -40, lean = Math.sin(t * 0.05) * 0.25 - (f.vx || 0) * 0.04;
    const a0 = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = a0 * Math.min(0.62, 0.36 * s + 0.12); ctx.fillStyle = col;
    flame(ctx, 0, cy, rx, ry, 13, 0.75 + 0.35 * s, step, seed, lean); ctx.fill();
    ctx.globalAlpha = a0 * Math.min(0.9, 0.55 + 0.2 * s); ctx.strokeStyle = tint(col, 0.55); ctx.lineWidth = 1.2; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.globalAlpha = a0 * Math.min(0.55, 0.32 * s + 0.1); ctx.fillStyle = tint(col, 0.5);
    flame(ctx, 0, cy + 4, rx * 0.7, ry * 0.82, 11, 0.6 + 0.25 * s, step + 3, seed + 5, lean); ctx.fill();
    if (!low) {
      ctx.globalAlpha = a0 * Math.min(0.5, 0.28 * s); ctx.fillStyle = '#ffffff';
      flame(ctx, 0, cy + 10, rx * 0.42, ry * 0.6, 9, 0.45, step + 9, seed + 11, lean); ctx.fill();
      // rising ki streaks
      ctx.globalAlpha = a0 * 0.75; ctx.strokeStyle = tint(col, 0.7); ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.beginPath();
      for (let k = 0; k < 6; k++) { const x = (hash(k + seed, Math.floor((t + k * 9) / 14)) - 0.5) * rx * 1.5, y = cy + ry * 0.9 - ((t * 2.6 + k * 23) % (ry * 2)), l = 8 + 6 * hash(k, 3); ctx.moveTo(x, y); ctx.lineTo(x, y - l * s); }
      ctx.stroke();
    }
    if (g) { // electric sparks (classic crackle around the gold forms)
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'miter';
      const n = low ? 1 : 1 + g, sp = Math.floor(t / 3);
      for (let k = 0; k < n; k++) {
        if (hash(k + 17, sp) < (g >= 2 ? 0.35 : 0.5)) continue;
        spark(ctx, 0, cy, rx * 1.05, ry * 0.95, sp, k); ctx.globalAlpha = a0 * 0.95; ctx.strokeStyle = '#8fe4ff'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.9; ctx.stroke();
      }
    }
    ctx.restore();
  };

  // ---------------- triggers ----------------
  A.impact = function (g, n, x, y) {
    if (KF.settings.impact === false || KF.CEL38 === false) return;
    const S = st(g); if (g.time - S.impLast < 40) return; // never more than one burst every ~0.7 s
    S.impLast = g.time; S.imp = S.impN = n || 4; S.ix = x; S.iy = y;
  };
  A.boom = function (g, x, y, s, col) {
    if (KF.CEL38 === false) return;
    const S = st(g); if (S.booms.length >= 4) S.booms.shift();
    const p = [], n = KF.fxLow ? 5 : 8, sd = (g.time * 7 + (x | 0)) | 0;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + hash(i, sd) * 0.6; p.push([Math.cos(a) * s * (0.35 + hash(i + 4, sd) * 0.35), Math.sin(a) * s * 0.3 - s * 0.25 * hash(i + 9, sd), s * (0.42 + hash(i + 2, sd) * 0.3)]); }
    p.push([0, -s * 0.2, s * 0.62]);
    S.booms.push({ x, y, s, t: 0, p, col: col || '#ff8a1a' });
  };
  const oApply = GP.applyHit;
  GP.applyHit = function (att, def, h) {
    const r = oApply.apply(this, arguments);
    try {
      if (h && def && (h.type === 'beam' || (h.super && (h.str === 'H' || h.str === 'X')) || def.state === 'ko' || (h.kd && h.str === 'H' && h.heavy))) {
        const x = h.px != null ? h.px : def.x, y = h.py != null ? h.py : def.y - 38 * def.S;
        A.impact(this, h.type === 'beam' || def.state === 'ko' ? 4 : 3, x, y);
        if (h.type === 'beam' || def.state === 'ko') A.boom(this, x, y, h.type === 'beam' ? 46 : 38, att && att.kiColor ? att.kiColor() : null);
      }
    } catch (e) { /* cosmetic */ }
    return r;
  };
  const oEnd = GP.endClash;
  GP.endClash = function (winner) { const P = this.clash && this.clash.p; const r = oEnd.apply(this, arguments); if (P) { A.impact(this, 4, P.x, P.y); A.boom(this, P.x, P.y, 52, '#ffffff'); } return r; };
  const oStep = GP.step;
  GP.step = function () {
    const r = oStep.apply(this, arguments);
    if (KF.CEL38 === false) return r;
    const S = st(this);
    if (S.imp > 0) S.imp--;
    for (let i = S.booms.length - 1; i >= 0; i--) if (++S.booms[i].t > 50) S.booms.splice(i, 1);
    // charge / transform camera: slow push-in + rumble while powering up, a hard punch at the transform peak
    let pz = 0;
    for (const f of this.f || []) {
      if (f.state === 'charge') { pz = Math.max(pz, Math.min(0.06, f.t * 0.0015)); if (f.t > 6) this.shake = Math.max(this.shake, 1.2); }
      else if (f.state === 'transform') {
        if (f.t < 40) { pz = Math.max(pz, 0.03 + f.t * 0.0028); this.shake = Math.max(this.shake, 1 + f.t * 0.05); }
        if (f.t === 40) { this.camPunch = Math.max(this.camPunch || 0, 0.17); if (!(KF.v40 && KF.v40.softTF)) A.impact(this, 4, f.x, f.y - 40 * f.S); } // v4.0.2: no invert / B&W impact frames on a transformation (pillar + rings carry it)
      }
    }
    S.pz += (pz - S.pz) * 0.12; if (S.pz > 0.002) this.camPunch = Math.max(this.camPunch || 0, S.pz);
    if (S.c37imp !== undefined) S.c37imp = undefined;
    if (this.c37 && this.c37.imp > 0) { A.impact(this, 4, this.c37.fin ? this.c37.fin.x : (this.f[0].x + this.f[1].x) / 2, this.c37.fin ? this.c37.fin.y : -60); this.c37.imp = 0; }
    return r;
  };

  // ---------------- world passes ----------------
  function smear(ctx, pts, w, col) {
    const n = pts.length; if (n < 3) return;
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], L = Math.hypot(dx, dy) || 1, k = (i / (n - 1)) * w; const x = p[0] - dy / L * k, y = p[1] + dx / L * k; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    for (let i = n - 1; i >= 0; i--) { const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], L = Math.hypot(dx, dy) || 1, k = (i / (n - 1)) * w * 0.35; ctx.lineTo(p[0] + dy / L * k, p[1] - dx / L * k); }
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  const oBack = KF.v3 && KF.v3.drawWorldBack;
  if (oBack) KF.v3.drawWorldBack = function (g, ctx) {
    oBack.call(this, g, ctx);
    if (KF.CEL38 === false) return;
    const S = st(g), DK = (KF.CAM && KF.CAM.drawK) || 1; S.sm = [];
    g.f.forEach((f, i) => {
      const T = S.tr[i] || (S.tr[i] = []);
      if (!f._hand || f.alpha === 0) { T.length = 0; return; }
      const sc = f.def.scale * DK, w = (h) => [f.x + f.facing * sc * h[0], f.y + sc * h[1]];
      const atk = f.state === 'attack' || f.state === 'sdash' || f.state === 'rush';
      if (!atk) { T.length = 0; return; }
      if (T.lt !== g.time) { T.lt = g.time; T.push({ h: w(f._hand), f: f._foot ? w(f._foot) : null }); if (T.length > 5) T.shift(); } // one sample per game step (120 Hz screens draw twice)
      if (T.length < 3) return;
      const len = (k) => { let L = 0; for (let j = 1; j < T.length; j++) { const a = T[j - 1][k], b = T[j][k]; if (a && b) L += Math.hypot(b[0] - a[0], b[1] - a[1]); } return L; };
      const lh = len('h'), lf = T[0].f ? len('f') : 0, key = lf > lh ? 'f' : 'h', L = Math.max(lh, lf);
      if (L < 16 * sc / 2.2) return;
      const pv = [f.x, f.y - (key === 'f' ? 35 : 55) * sc], raw0 = T.map((e) => e[key]).filter((q, j, A) => !j || Math.hypot(q[0] - A[j - 1][0], q[1] - A[j - 1][1]) > 0.5), raw = raw0.slice(-3), arc = [raw[0]];
      if (raw.length < 2) return;
      for (let j = 1; j < raw.length; j++) { // polar in-betweens about the hip / shoulder so the smear bends like a swung limb
        const a = raw[j - 1], b = raw[j], ra = Math.hypot(a[0] - pv[0], a[1] - pv[1]), rb = Math.hypot(b[0] - pv[0], b[1] - pv[1]);
        let t0 = Math.atan2(a[1] - pv[1], a[0] - pv[0]), t1 = Math.atan2(b[1] - pv[1], b[0] - pv[0]); if (t1 - t0 > Math.PI) t1 -= TAU; if (t0 - t1 > Math.PI) t1 += TAU;
        for (let q = 1; q <= 4; q++) { const k = q / 4, r = ra + (rb - ra) * k, an = t0 + (t1 - t0) * k; arc.push([pv[0] + Math.cos(an) * r, pv[1] + Math.sin(an) * r]); }
      }
      const pts = arc, q0 = pts[pts.length - 2], q1 = pts[pts.length - 1]; pts[pts.length - 1] = [q0[0] + (q1[0] - q0[0]) * 0.72, q0[1] + (q1[1] - q0[1]) * 0.72]; // tail stops short of the fist / foot
      S.sm.push({ pts, w: (key === 'f' ? 11 : 9) * sc, col: tint(f.kiColor(), 0.4) });
    });
  };
  function drawBoom(ctx, b) {
    const t = b.t, s = b.s, grow = 1 - Math.pow(1 - Math.min(1, t / 13), 3), fade = t > 32 ? Math.max(0, 1 - (t - 32) / 18) : 1;
    const smoke = Math.min(1, Math.max(0, (t - 10) / 16)), rise = Math.max(0, t - 12) * 0.45;
    ctx.save(); ctx.globalAlpha *= fade;
    const lay = (col, k, ink) => {
      if (k <= 0.04) return; ctx.beginPath();
      for (const [dx, dy, r] of b.p) { const rr = r * grow * k + (ink ? 2 : 0); ctx.moveTo(b.x + dx * grow + rr, b.y + dy * grow - rise * (1 - k * 0.3)); ctx.arc(b.x + dx * grow, b.y + dy * grow - rise * (1 - k * 0.3), rr, 0, TAU); }
      ctx.fillStyle = col; ctx.fill();
    };
    lay('#2a140c', 1, true);
    lay(KF.STAGE37 ? KF.STAGE37.mix('#ff7a1a', '#6e625e', smoke) : '#ff7a1a', 1);
    lay(KF.STAGE37 ? KF.STAGE37.mix('#ffc83a', '#9a8c84', smoke) : '#ffc83a', 0.74 * (1 - Math.min(1, t / 26)) + 0.2 * smoke);
    lay('#fffbe0', 0.5 * (1 - Math.min(1, t / 13)));
    if (t < 12) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * (1 - t / 12); ctx.beginPath(); ctx.ellipse(b.x, b.y, s * 1.9 * t / 12, s * 0.75 * t / 12, 0, 0, TAU); ctx.stroke(); }
    if (t < 3) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.x, b.y, s * (0.6 + t * 0.25), 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  const oWorld = KF.v3 && KF.v3.drawWorld;
  if (oWorld) KF.v3.drawWorld = function (g, ctx) { oWorld.call(this, g, ctx); if (KF.CEL38 === false) return; const S = st(g);
    if (S.sm) for (const m of S.sm) { A.smears = (A.smears || 0) + 1; ctx.save(); ctx.globalAlpha *= 0.5; smear(ctx, m.pts, m.w * 1.35, m.col); ctx.globalAlpha /= 0.5; ctx.globalAlpha *= 0.8; smear(ctx, m.pts, m.w, '#ffffff'); ctx.restore(); }
    for (const b of S.booms) drawBoom(ctx, b); };

  // cel dust clouds: hard-edged 3-tone puffs (shadow underside, body, sunlit crown) instead of soft radial blobs
  if (KF.scenery && KF.scenery.drawFront) {
    const oFront = KF.scenery.drawFront;
    KF.scenery.drawFront = function (g, ctx) {
      if (KF.CEL38 === false) return oFront.call(this, g, ctx);
      const S = g.scn; if (!S || !S.dust.length) return;
      const ga = ctx.globalAlpha;
      for (const d of S.dust) {
        const k = d.life / d.max, a = Math.min(0.9, d.a * 1.5) * Math.min(1, k * 1.8), r = d.r * (0.75 + 0.25 * (1 - k));
        const c = d.c.split(',').map(Number), sh = `rgb(${c[0] * 0.72 | 0},${c[1] * 0.68 | 0},${c[2] * 0.72 | 0})`, li = `rgb(${Math.min(255, c[0] + 40)},${Math.min(255, c[1] + 40)},${Math.min(255, c[2] + 36)})`;
        ctx.globalAlpha = ga * a;
        ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(d.x, d.y + r * 0.12, r * 0.86, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.beginPath(); ctx.arc(d.x - r * 0.05, d.y - r * 0.06, r * 0.78, 0, TAU); ctx.fill();
        ctx.fillStyle = li; ctx.beginPath(); ctx.arc(d.x + r * 0.12, d.y - r * 0.3, r * 0.42, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = ga;
    };
  }

  // ---------------- cel beams ----------------
  function edge(ctx, L, hw, amp, tt, step) {
    const st2 = KF.fxLow ? 18 : 9, ph = Math.floor(tt / 2);
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let d = 0; d <= L; d += st2) { const tp = Math.min(1, (d + 5) / 26), h = hw * tp * (1 + amp * Math.sin(d * 0.17 - tt * 0.8) + amp * 0.8 * (hash(d, ph) - 0.5)); ctx.lineTo(d, -h); }
    ctx.lineTo(L, -hw); ctx.lineTo(L, hw);
    for (let d = Math.floor(L / st2) * st2; d >= 0; d -= st2) { const tp = Math.min(1, (d + 5) / 26), h = hw * tp * (1 + amp * Math.sin(d * 0.17 - tt * 0.8 + 1.9) + amp * 0.8 * (hash(d + 7, ph) - 0.5)); ctx.lineTo(d, h); }
    ctx.closePath();
  }
  const oBeams = GP.drawBeams;
  GP.drawBeams = function (ctx) {
    if (KF.CEL38 === false) return oBeams.call(this, ctx);
    const time = this.time, low = KF.fxLow;
    for (const f of this.f) {
      const B = f.beam; if (!B || B.phase === 'start') continue;
      const DK = KF.CAM.drawK || 1, OX = f.x + (B.ox - f.x) * DK, OY = f.y + (B.oy - f.y) * DK;
      const k = B.phase === 'end' ? Math.max(0, 1 - B.t / 10) : 1; if (k <= 0) continue;
      const H = { x: B.ox + Math.cos(B.ang) * B.len, y: B.oy + Math.sin(B.ang) * B.len };
      const w = (14 + Math.sin(time * 0.9 + f.side) * 1.5) * k * (1 + f.form * 0.08) * (B.w || 1);
      const angV = Math.atan2(H.y - OY, H.x - OX), lenV = Math.hypot(H.x - OX, H.y - OY);
      ctx.save(); ctx.translate(OX, OY); ctx.rotate(angV); ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';
      if (!low) { ctx.strokeStyle = KF.rgba(B.color, 0.16 + 0.05 * Math.sin(time * 0.7)); ctx.lineWidth = w * 3.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(lenV, 0); ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over';
      edge(ctx, lenV, w * 1.02, 0.17, time + f.side * 5); ctx.fillStyle = KF.rgba(B.color, 0.93); ctx.fill();
      edge(ctx, lenV, w * 0.66, 0.12, time + 7 + f.side * 5); ctx.fillStyle = tint(B.color, 0.55); ctx.fill();
      edge(ctx, lenV, w * 0.36, 0.08, time + 13); ctx.fillStyle = '#ffffff'; ctx.fill();
      if (!low) { // energy rings travelling down the beam + hard white streaks
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.6; ctx.beginPath();
        for (let d = (time * 15) % 30; d < lenV - 10; d += 30) { ctx.moveTo(d + 3, -w * 0.95); ctx.quadraticCurveTo(d + 10, 0, d + 3, w * 0.95); }
        ctx.stroke();
        ctx.strokeStyle = tint(B.color, 0.75); ctx.lineWidth = 1.4; ctx.beginPath();
        for (let i = 0; i < Math.floor(lenV / 40); i++) { const d = (i * 40 + time * 11) % Math.max(1, lenV), off = (hash(i, Math.floor(time / 2)) - 0.5) * w * 1.6; ctx.moveTo(d, off); ctx.lineTo(d + 16, off); }
        ctx.stroke();
      }
      // muzzle flare at the hands
      ctx.fillStyle = tint(B.color, 0.5); ctx.beginPath(); ctx.arc(0, 0, w * 0.95, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, w * 0.6, 0, TAU); ctx.fill();
      if (B.phase !== 'clash') { // spiky head
        const n = 14, ph = Math.floor(time / 2); ctx.beginPath();
        for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * TAU, r = i % 2 ? w * (1.3 + 0.55 * hash(i, ph)) : w * 1.12; const x = lenV + Math.cos(a) * r, y = Math.sin(a) * r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.closePath(); ctx.fillStyle = KF.rgba(B.color, 0.85); ctx.fill();
        ctx.fillStyle = tint(B.color, 0.55); ctx.beginPath(); ctx.arc(lenV, 0, w * 1.0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(lenV, 0, w * 0.7, 0, TAU); ctx.fill();
      }
      ctx.restore();
      if (!low) { ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, B.color, H.x, H.y, w * 2.6, 0.6 * k); ctx.globalCompositeOperation = 'source-over'; }
    }
    if (this.clash && this.clash.p) { // the original clash orb / lightning on top (beams were already drawn above)
      const keep = this.f.map((f) => f.beam); const ph = this.f.map((f) => f.beam && f.beam.phase);
      this.f.forEach((f) => { if (f.beam) f.beam.phase = 'start'; });
      try { oBeams.call(this, ctx); } finally { this.f.forEach((f, i) => { if (keep[i]) keep[i].phase = ph[i]; }); }
    }
  };

  // cel ki blasts: tapered comet tail + coloured ball + white core (crescents / blades keep their own shapes)
  const oProj = GP.drawProjectiles;
  GP.drawProjectiles = function (ctx) {
    if (KF.CEL38 === false) return oProj.call(this, ctx);
    const all = this.projectiles, rest = [], t2 = Math.floor(this.time / 2);
    for (const q of all) {
      if (q.kind === 'crescent' || q.kind === 'blade') { rest.push(q); continue; }
      const ang = Math.atan2(q.vy, q.vx), r = q.r;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(ang);
      ctx.globalCompositeOperation = 'lighter'; if (!KF.fxLow) KF.drawGlow(ctx, q.color, 0, 0, r * 2.4, 0.7); ctx.globalCompositeOperation = 'source-over';
      const L = r * (4 + hash(q.x | 0, t2) * 0.8);
      ctx.fillStyle = KF.rgba(q.color, 0.85); ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.quadraticCurveTo(-L * 0.5, -r * 0.6, -L, 0); ctx.quadraticCurveTo(-L * 0.5, r * 0.6, 0, r * 0.95); ctx.closePath(); ctx.fill();
      ctx.fillStyle = tint(q.color, 0.6); ctx.beginPath(); ctx.moveTo(0, -r * 0.5); ctx.quadraticCurveTo(-L * 0.4, -r * 0.3, -L * 0.7, 0); ctx.quadraticCurveTo(-L * 0.4, r * 0.3, 0, r * 0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, TAU); ctx.fill();
      ctx.fillStyle = tint(q.color, 0.55); ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, TAU); ctx.fill();
      ctx.fillStyle = q.core || '#ffffff'; ctx.beginPath(); ctx.arc(r * 0.1, 0, r * 0.55, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (rest.length) { this.projectiles = rest; try { oProj.call(this, ctx); } finally { this.projectiles = all; } }
  };

  // ---------------- screen pass: focus / speed lines, impact frames, retro TV filter ----------------
  function focus(ctx, cx, cy, vw, vh, n, r0, col, alpha, seed) {
    const R = Math.hypot(vw, vh); ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = ((i + hash(i, seed) * 0.8) / n) * TAU, w = 0.005 + hash(i + 9, seed) * 0.014, rin = r0 * (0.75 + hash(i + 3, seed) * 0.9); ctx.moveTo(cx + Math.cos(a) * rin, cy + Math.sin(a) * rin); ctx.lineTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R); ctx.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R); ctx.closePath(); }
    ctx.fill(); ctx.restore();
  }
  let vhsC = null, grainP = null;
  A.tvFilter = function (ctx, vw, vh, t, mode) {
    if (!mode || KF.fxLow) return;
    ctx.save();
    if (mode === 2) { // VHS: warm washed palette + scanlines + vignette, pre-baked into one cached overlay; plus a rolling tracking band
      const dpr = Math.min(2, ctx.getTransform ? ctx.getTransform().a || 1 : 1), W = Math.ceil(vw * dpr), Hh = Math.ceil(vh * dpr);
      if (!vhsC || vhsC.width !== W || vhsC.height !== Hh) {
        vhsC = document.createElement('canvas'); vhsC.width = W; vhsC.height = Hh; const x = vhsC.getContext('2d');
        x.fillStyle = 'rgba(255,150,96,0.09)'; x.fillRect(0, 0, W, Hh); x.fillStyle = 'rgba(70,40,110,0.07)'; x.fillRect(0, 0, W, Hh);
        x.fillStyle = 'rgba(0,0,0,0.2)'; for (let y = 2 * dpr; y < Hh; y += 3 * dpr) x.fillRect(0, y, W, Math.max(1, dpr * 0.8));
        const vg = x.createRadialGradient(W / 2, Hh / 2, Hh * 0.45, W / 2, Hh / 2, W * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,0,20,0.4)'); x.fillStyle = vg; x.fillRect(0, 0, W, Hh);
      }
      ctx.drawImage(vhsC, 0, 0, vw, vh);
      const by = ((t * 1.3) % (vh + 60)) - 30; ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(0, by, vw, 14);
    }
    // film grain: sparse light / dark specks (pre-built Path2D sets, swapped and shifted on twos) - a few hundred tiny
    // rects instead of a full-screen blend, so it costs well under a millisecond
    if (!grainP) { grainP = []; let sd = 4321; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let v = 0; v < 3; v++) { const L = new Path2D(), Dk = new Path2D(); for (let i = 0; i < 900; i++) { const x = R() * 1100, y = R() * 600, w = 0.6 + R() * 1.1; (i % 2 ? L : Dk).rect(x, y, w, w); } grainP.push([L, Dk]); } }
    const k = Math.floor(t / 2), G2 = grainP[k % 3], ox = -((k * 137) % 180), oy = -((k * 71) % 180);
    const sx = (vw + 180) / 1100, sy = (vh + 180) / 600; ctx.translate(ox, oy); ctx.scale(Math.max(1, sx), Math.max(1, sy));
    ctx.globalAlpha = mode === 2 ? 0.34 : 0.22; ctx.fillStyle = '#ffffff'; ctx.fill(G2[0]); ctx.fillStyle = '#000000'; ctx.fill(G2[1]);
    ctx.restore();
  };
  A.drawScreen = function (g, ctx, vw, vh) {
    if (KF.CEL38 === false) return;
    const S = st(g), cam = g.cam; if (!cam) return;
    const z = cam.zoomFx || cam.zoom || 1, scr = (x, y) => [vw / 2 + (x - cam.x) * z, vh / 2 + (y - cam.y) * z];
    const low = KF.fxLow, sd = Math.floor(g.time / 2);
    if (!low && S.imp <= 0) for (const f of g.f) {
      if (f.alpha === 0) continue;
      const [sx, sy] = scr(f.x, f.y - 40 * f.S);
      if (f.state === 'charge' && f.t > 10) focus(ctx, sx, sy, vw, vh, 44, 150 * z, '#0a0612', Math.min(0.2, (f.t - 10) * 0.01), sd + f.side * 97);
      else if (f.state === 'transform' && f.t < (KF.v40 && KF.v40.softTF ? 44 : 46)) focus(ctx, sx, sy, vw, vh, 70, 110 * z, f.t < 40 ? '#0a0612' : '#ffffff', f.t < 40 ? 0.42 : (KF.v40 && KF.v40.softTF ? 0.3 : 0.6), sd + f.side * 97); // v4.0.2: shorter, softer white burst
      if ((f.state === 'dash' || f.state === 'sdash' || f.state === 'vanish' || f.state === 'rush') && Math.abs(f.vx || 0) > 4) { // speed lines
        ctx.save(); ctx.globalAlpha = 0.4; ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 14; i++) { const y = sy + (hash(i, sd) - 0.5) * 170, x = hash(i + 20, sd) * vw, l = 60 + hash(i + 40, sd) * 180; ctx.fillRect(x - l / 2, y, l, 1 + hash(i + 60, sd) * 2); }
        ctx.restore();
      }
    }
    if (S.imp > 0) { // impact frame: 2 inverted frames, then 2 hard black-and-white frames, focus lines on the hit
      const ph = S.impN - S.imp - 1, [ix, iy] = scr(S.ix, S.iy);
      ctx.save();
      if (ph < 2) { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, vw, vh); }
      else { ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, vw, vh); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#c8c8c8'; ctx.fillRect(0, 0, vw, vh); }
      ctx.restore();
      focus(ctx, ix, iy, vw, vh, 60, 46 * Math.min(z, 1.5), ph < 2 ? '#ffffff' : '#000000', 0.85, S.impLast + ph);
      ctx.save(); ctx.fillStyle = ph < 2 ? '#000000' : '#ffffff'; ctx.beginPath(); const R0 = (26 + ph * 12) * Math.min(z, 1.3);
      for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU, r = i % 2 ? R0 : R0 * 0.45; i ? ctx.lineTo(ix + Math.cos(a) * r, iy + Math.sin(a) * r) : ctx.moveTo(ix + r, iy); }
      ctx.fill(); ctx.restore();
    }
  };
  if (KF.supers37) {
    const oScr = KF.supers37.drawScreen;
    KF.supers37.drawScreen = function (g, ctx, vw, vh) { oScr.call(this, g, ctx, vw, vh); try { A.drawScreen(g, ctx, vw, vh); } catch (e) { window.__kfErr && window.__kfErr('anime38 ' + e.message); } };
  }
  // TV filter goes over the finished frame but under the HUD: wrap drawHUD
  const oHUD = GP.drawHUD;
  GP.drawHUD = function (ctx, vw, vh) { if (KF.CEL38 !== false) A.tvFilter(ctx, vw, vh, this.time, KF.settings.tv | 0); return oHUD.apply(this, arguments); };
})();
