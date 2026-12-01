// v3.2 fighter renderer: anime-style redraw of every fighter, still 100% drawn in code.
// Same skeleton and poses as v3.1 (render.js) so gameplay, hit boxes and effect anchors are unchanged.
// Adds tapered muscle limbs with cel shading, shaped torsos, gi folds, belts with tails, gloves and boots,
// readable anime faces, layered curved hair with shine, and the golden "Ascension" hair/eyes/aura tiers.
'use strict';
(function () {
  const OUT = '#120a14', LW = 1.45;
  const TAU = Math.PI * 2;
  const sh = (c, k) => KF.shade(c, k);
  const cache = new Map();
  const tint = (c, k) => { const key = c + '|' + k; let v = cache.get(key); if (!v) { v = sh(c, k); cache.set(key, v); } return v; };

  // ---------------- per-fighter look (silhouette details) ----------------
  // bangs: front locks over the forehead [rootAngleDeg, halfWidthDeg, tipX, tipY] (head-radius units, facing right)
  // gi: baggy trousers; tight: fitted suit; glove: hand colour; bootCuff: lighter boot top band; belt: 'knot' | 'buckle' | null
  const LOOK = (KF.LOOK = {
    kaizen: { bangs: [[-34, 10, 1.0, -0.36]], gi: 1, belt: 'knot', beltTails: 1, bootCuff: 1, wrap: 0, muscle: 1.12, glove: null, bodyLines: 'gi38' },
    sora: { bangs: [[-22, 13, 1.06, -0.08], [-42, 12, 0.74, 0.0], [-62, 10, 0.36, -0.06]], gi: 1, belt: 'knot', beltTails: 0, bootCuff: 1, wrap: 0, muscle: 0.8, glove: null, bodyLines: 'wrap' },
    brakk: { bangs: [], gi: 1, belt: 'buckle', beltTails: 0, bootCuff: 0, wrap: 1, muscle: 1.35, glove: '#6b6f78', bodyLines: 'vest' },
    nyra: { bangs: [[-22, 13, 1.04, -0.06], [-42, 13, 0.72, 0.02], [-64, 10, 0.34, -0.04]], gi: 0, belt: 'knot', beltTails: 1, bootCuff: 0, wrap: 0, muscle: 0.8, glove: null, bodyLines: 'robe' },
    kiro: { bangs: [[-28, 12, 1.1, -0.14], [-48, 11, 0.74, -0.04]], gi: 1, belt: 'knot', beltTails: 1, bootCuff: 1, wrap: 0, muscle: 0.9, glove: '#2a2f3a', bodyLines: 'jacket' },
    vela: { bangs: [[-20, 13, 1.04, -0.04], [-40, 13, 0.72, 0.04], [-62, 10, 0.34, -0.02]], gi: 0, tight: 1, belt: 'buckle', beltTails: 0, bootCuff: 1, wrap: 0, muscle: 0.8, glove: '#2a2238', bodyLines: 'suit' },
    zerath: { bangs: [[-32, 10, 1.06, -0.12]], gi: 0, tight: 1, belt: 'buckle', beltTails: 0, bootCuff: 0, wrap: 0, muscle: 1.3, glove: '#120a1c', bodyLines: 'armor' },
  });
  const LOOK0 = { bangs: [], gi: 1, belt: 'knot', beltTails: 0, bootCuff: 1, muscle: 1, glove: null, bodyLines: '' };

  // ---------------- geometry helpers ----------------
  const dir = (a) => [Math.sin(a), Math.cos(a)];
  function seg(ctx, pts, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); }
  // light comes from the upper front of the character, so pick the limb normal facing it
  function frame(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 0.001, u = [dx / len, dy / len];
    let n = [-u[1], u[0]], flip = false;
    if (-n[1] * 0.8 + n[0] * 0.6 < 0) { n = [-n[0], -n[1]]; flip = true; }
    return { u, n, len, flip };
  }
  // tapered limb path with a muscle bulge; returns geometry for shading
  function tubePath(ctx, a, b, wa, wb, bulge, bt, skew) {
    const F = frame(a, b), { u, n, len } = F;
    const m = [a[0] + u[0] * len * bt, a[1] + u[1] * len * bt];
    const wm = wa + (wb - wa) * bt + bulge;
    const cL = (wm - (wa + wb) * 0.25) * (1 + (skew || 0));
    const cR = (wm - (wa + wb) * 0.25) * (1 - (skew || 0));
    const an = Math.atan2(n[1], n[0]);
    const acw = !F.flip; // see notes: sweep direction around the caps
    ctx.beginPath();
    ctx.moveTo(a[0] + n[0] * wa / 2, a[1] + n[1] * wa / 2);
    ctx.quadraticCurveTo(m[0] + n[0] * cL, m[1] + n[1] * cL, b[0] + n[0] * wb / 2, b[1] + n[1] * wb / 2);
    ctx.arc(b[0], b[1], wb / 2, an, an + Math.PI, acw);
    ctx.quadraticCurveTo(m[0] - n[0] * cR, m[1] - n[1] * cR, a[0] - n[0] * wa / 2, a[1] - n[1] * wa / 2);
    ctx.arc(a[0], a[1], wa / 2, an + Math.PI, an + TAU, acw);
    ctx.closePath();
    return { F, m, cL, cR };
  }
  // draws a chain of tubes as one silhouette: outline pass first, then fills, cel shade and highlight
  function limbChain(ctx, segs, low) {
    ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT;
    for (const s of segs) { tubePath(ctx, s.a, s.b, s.wa, s.wb, s.bulge || 0, s.bt || 0.4, s.skew); ctx.stroke(); }
    for (const s of segs) {
      const G = tubePath(ctx, s.a, s.b, s.wa, s.wb, s.bulge || 0, s.bt || 0.4, s.skew);
      ctx.fillStyle = s.col; ctx.fill();
      const { n } = G.F, a = s.a, b = s.b, m = G.m;
      // shadow crescent on the side away from the light
      ctx.fillStyle = s.colD || tint(s.col, -0.3);
      ctx.beginPath();
      ctx.moveTo(a[0] - n[0] * s.wa / 2, a[1] - n[1] * s.wa / 2);
      ctx.quadraticCurveTo(m[0] - n[0] * G.cR, m[1] - n[1] * G.cR, b[0] - n[0] * s.wb / 2, b[1] - n[1] * s.wb / 2);
      ctx.lineTo(b[0] - n[0] * s.wb * 0.05, b[1] - n[1] * s.wb * 0.05);
      ctx.quadraticCurveTo(m[0] - n[0] * G.cR * 0.12, m[1] - n[1] * G.cR * 0.12, a[0] - n[0] * s.wa * 0.05, a[1] - n[1] * s.wa * 0.05);
      ctx.closePath(); ctx.fill();
      if (!low) {
        const ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * 0.7; ctx.lineCap = 'round';
        ctx.strokeStyle = s.colL || tint(s.col, 0.42); ctx.lineWidth = Math.max(0.6, Math.min(s.wa, s.wb) * 0.17);
        ctx.beginPath(); ctx.moveTo(a[0] + n[0] * s.wa * 0.27 + (b[0] - a[0]) * 0.12, a[1] + n[1] * s.wa * 0.27 + (b[1] - a[1]) * 0.12);
        ctx.quadraticCurveTo(m[0] + n[0] * G.cL * 0.55, m[1] + n[1] * G.cL * 0.55, a[0] + (b[0] - a[0]) * 0.78 + n[0] * s.wb * 0.27, a[1] + (b[1] - a[1]) * 0.78 + n[1] * s.wb * 0.27);
        ctx.stroke();
        if (KF.rim) {
          ctx.globalAlpha = ga * 0.55; ctx.strokeStyle = KF.rim; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(a[0] - n[0] * (s.wa / 2 - 0.5), a[1] - n[1] * (s.wa / 2 - 0.5));
          ctx.quadraticCurveTo(m[0] - n[0] * (G.cR - 0.6), m[1] - n[1] * (G.cR - 0.6), b[0] - n[0] * (s.wb / 2 - 0.5), b[1] - n[1] * (s.wb / 2 - 0.5)); ctx.stroke();
        }
        ctx.globalAlpha = ga;
      }
      if (s.folds) { // cloth creases across the limb
        ctx.strokeStyle = tint(s.col, -0.42); ctx.lineWidth = 0.7;
        for (const k of s.folds) {
          const c = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], w = (s.wa + (s.wb - s.wa) * k) * 0.42;
          ctx.beginPath(); ctx.moveTo(c[0] - n[0] * w, c[1] - n[1] * w); ctx.quadraticCurveTo(c[0] + G.F.u[0] * 1.6, c[1] + G.F.u[1] * 1.6, c[0] + n[0] * w * 0.4, c[1] + n[1] * w * 0.4); ctx.stroke();
        }
      }
      if (s.band) { // wrist band / boot cuff / wrap stripe at fraction band[0] with colour band[1]
        const k = s.band[0], c = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], w = (s.wa + (s.wb - s.wa) * k) * 0.5 + 0.3;
        ctx.lineCap = 'butt'; ctx.strokeStyle = OUT; ctx.lineWidth = (s.band[2] || 1.6) + 1.2;
        ctx.beginPath(); ctx.moveTo(c[0] - n[0] * w, c[1] - n[1] * w); ctx.lineTo(c[0] + n[0] * w, c[1] + n[1] * w); ctx.stroke();
        ctx.strokeStyle = s.band[1]; ctx.lineWidth = s.band[2] || 1.6;
        ctx.beginPath(); ctx.moveTo(c[0] - n[0] * (w - 0.5), c[1] - n[1] * (w - 0.5)); ctx.lineTo(c[0] + n[0] * (w - 0.5), c[1] + n[1] * (w - 0.5)); ctx.stroke();
        ctx.lineCap = 'round';
      }
    }
  }
  function shape(ctx, pts, fill, lw) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); if (lw !== 0) { ctx.lineWidth = lw || LW; ctx.strokeStyle = OUT; ctx.stroke(); }
  }
  // a swinging cloth / hair strand (scarf, belt tail, ribbon, ponytail)
  function strand(ctx, x, y, t, len, col, w0, phase, droop, dirx, n) {
    n = n || 7; const pts = [x, y];
    for (let i = 1; i <= n; i++) { const k = i / n; pts.push(x + (dirx || -1) * i * len / n, y + i * droop + Math.sin(t * 0.22 - i * 0.9 + phase) * 2.3 * k); }
    // tapered ribbon: build both edges
    const L = [], R = [];
    for (let i = 0; i <= n; i++) {
      const x0 = pts[i * 2], y0 = pts[i * 2 + 1], j = Math.min(n, i + 1), jj = Math.max(0, i - 1);
      const dx = pts[j * 2] - pts[jj * 2], dy = pts[j * 2 + 1] - pts[jj * 2 + 1], d = Math.hypot(dx, dy) || 1;
      const w = w0 * (1 - 0.55 * (i / n)) / 2;
      L.push(x0 - dy / d * w, y0 + dx / d * w); R.push(x0 + dy / d * w, y0 - dx / d * w);
    }
    const poly = L.slice(); for (let i = R.length - 2; i >= 0; i -= 2) poly.push(R[i], R[i + 1]);
    shape(ctx, poly, col, 1.2);
    ctx.strokeStyle = tint(col, -0.35); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(pts[2], pts[3]); for (let i = 4; i < pts.length - 2; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke();
    return pts;
  }

  // ---------------- hair ----------------
  const D2R = Math.PI / 180;
  function goldTier(def, form) { const fm = def.forms && def.forms[form]; return (fm && fm.gold) || 0; }
  // spike list for the current form: gold tiers sweep the spikes upward and lengthen them
  function spikesFor(def, form) {
    const g = goldTier(def, form), base = def.hair || [];
    const k = (def.baseId || def.id) === 'kaizen' ? 1 + Math.min(form, 3) * 0.035 : 1 + (form > 0 ? 0.05 : 0);
    if (!g) return { sp: base, grow: k * 1.07 };
    const up = g === 3 ? 0.22 : g === 2 ? 0.42 : 0.36, grow = (g === 3 ? 1.12 : g === 2 ? 1.3 : 1.22) * 1.07;
    const sp = base.map(([a, hw, tx, ty]) => {
      const L = Math.hypot(tx, ty) || 1; let vx = tx / L, vy = ty / L;
      vx = vx * (1 - up); vy = vy * (1 - up) - up; const l2 = Math.hypot(vx, vy) || 1;
      return [a, hw * 1.08, vx / l2 * L, vy / l2 * L];
    });
    return { sp, grow };
  }
  function spikePath(ctx, s, r, grow, rot, scale) {
    const a = (s[0] + (rot || 0)) * D2R, hw = s[1] * D2R, sc = scale || 1;
    const b1 = [Math.cos(a + hw) * r * 0.97, Math.sin(a + hw) * r * 0.97], b2 = [Math.cos(a - hw) * r * 0.97, Math.sin(a - hw) * r * 0.97];
    const tip = [s[2] * r * grow * sc, s[3] * r * grow * sc];
    // curved, flame-like sides: control points pushed outward from the base->tip line
    const c1 = [(b1[0] + tip[0]) / 2, (b1[1] + tip[1]) / 2], c2 = [(b2[0] + tip[0]) / 2, (b2[1] + tip[1]) / 2];
    const ox = tip[0] - (b1[0] + b2[0]) / 2, oy = tip[1] - (b1[1] + b2[1]) / 2, L = Math.hypot(ox, oy) || 1, nx = -oy / L, ny = ox / L;
    const bend = L * 0.11;
    ctx.moveTo(b1[0], b1[1]);
    ctx.quadraticCurveTo(c1[0] - nx * bend * 0.4, c1[1] - ny * bend * 0.4, tip[0], tip[1]);
    ctx.quadraticCurveTo(c2[0] - nx * bend, c2[1] - ny * bend, b2[0], b2[1]);
    return tip;
  }
  function drawHairV2(ctx, def, r, pal, form, t, low, look) {
    const { sp, grow } = spikesFor(def, form), cap = def.hairCap !== false, g = goldTier(def, form);
    const H = pal.hair, HD = pal.hairD, HL = pal.hairL;
    // back (shadow) layer for depth
    if (cap && sp.length > 2) {
      ctx.beginPath(); for (let i = 1; i < sp.length; i += 2) spikePath(ctx, sp[i], r, grow * 0.93, -9, 1); ctx.fillStyle = HD; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    }
    // main mass: one path = cap + every spike so the outline is clean
    ctx.beginPath();
    if (cap) { ctx.moveTo(Math.cos(-0.25) * r, Math.sin(-0.25) * r); ctx.arc(0, 0, r * 1.02, -0.25, sp.length ? sp[sp.length - 1][0] * D2R : -3.3, true); const hi = def.hairInner || [-0.15, -0.05]; ctx.lineTo(hi[0] * r, hi[1] * r); ctx.closePath(); }
    const tips = [];
    for (const s of sp) tips.push(spikePath(ctx, s, r, grow));
    ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = H; ctx.fill();
    // inner shading: a darker band along the lower edge of the hair mass
    ctx.save(); ctx.clip();
    ctx.fillStyle = HD; ctx.globalAlpha *= 0.85;
    ctx.beginPath(); ctx.ellipse(-r * 0.55, r * 0.35, r * 1.05, r * 0.7, 0.5, 0, TAU); ctx.fill();
    ctx.globalAlpha /= 0.85;
    if (!low) {
      // anime shine: a broken bright band across the top
      ctx.strokeStyle = HL; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const a0 = -2.55 + i * 0.36; ctx.beginPath(); ctx.arc(0, -r * 0.05, r * 0.72, a0, a0 + 0.2); ctx.stroke(); }
      // spike highlights
      ctx.lineWidth = r * 0.09;
      for (let i = 0; i < sp.length; i++) {
        const s = sp[i], a = s[0] * D2R, bx = Math.cos(a) * r * 0.9, by = Math.sin(a) * r * 0.9, tp = tips[i];
        ctx.beginPath(); ctx.moveTo(bx + (tp[0] - bx) * 0.18, by + (tp[1] - by) * 0.18); ctx.lineTo(bx + (tp[0] - bx) * 0.62, by + (tp[1] - by) * 0.62); ctx.stroke();
      }
    }
    ctx.restore();
    // crisp outline on top
    ctx.lineWidth = 0.8; ctx.strokeStyle = OUT; ctx.stroke();
    if (g && !low) {
      // golden tiers: hot white core lines in the spikes
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,250,210,0.55)'; ctx.lineWidth = r * 0.07;
      for (let i = 0; i < sp.length; i += 2) { const a = sp[i][0] * D2R, bx = Math.cos(a) * r, by = Math.sin(a) * r, tp = tips[i]; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + (tp[0] - bx) * 0.8, by + (tp[1] - by) * 0.8); ctx.stroke(); }
      ctx.restore();
    }
  }
  function drawBangs(ctx, def, r, pal, form, look) {
    let bangs = look.bangs || [];
    const g = goldTier(def, form);
    if (g === 1 || g === 2) bangs = bangs.slice(0, 1).map((b) => [b[0], b[1], b[2] * 0.95, b[3] - 0.55]); // swept up, one lock left
    if (!bangs.length) return;
    ctx.beginPath(); for (const b of bangs) spikePath(ctx, b, r, 1.0); ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = pal.hair; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = pal.hairD; ctx.beginPath(); ctx.ellipse(r * 0.5, r * 0.45, r * 0.6, r * 0.3, 0.3, 0, TAU); ctx.fill(); ctx.restore();
  }
  // golden tier 3: a long spiky mane down the back
  function drawMane(ctx, def, r, pal, neck, hc, hip, t, sway) {
    const pts = [hc[0] - r * 0.4, hc[1] - r * 0.9];
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const k = i / n, y = hc[1] - r * 0.6 + (hip[1] + 6 - hc[1] + r * 0.6) * k, wv = Math.sin(t * 0.1 + k * 3) * 1.5 + sway * k;
      pts.push(hc[0] - r * (1.3 + k * 0.9) + wv - (i % 2 ? 4 : 0), y);
    }
    pts.push(hip[0] - 4 + sway, hip[1] + 4, neck[0] - 3, neck[1] + 2, hc[0] - r * 0.2, hc[1] + r * 0.4);
    shape(ctx, pts, pal.hairD, LW);
    ctx.save(); ctx.globalAlpha *= 0.7; seg(ctx, [hc[0] - r * 1.1, hc[1], neck[0] - 6 + sway * 0.4, neck[1] + 6, hip[0] - 8 + sway, hip[1] - 2], 1.2, pal.hairL); ctx.restore();
  }

  // ---------------- face ----------------
  function drawHead(ctx, f, def, r, pal, p, look, low, t) {
    const g = goldTier(def, f.form), skin = pal.skin, skinD = pal.skinD;
    // head + jaw silhouette (3/4 profile facing right)
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(r * 0.9, -r * 0.42);
      ctx.arc(0, 0, r, -0.44, 2.3, true);
      ctx.quadraticCurveTo(-r * 0.25, r * 1.02, r * 0.12, r * 1.12);
      ctx.quadraticCurveTo(r * 0.42, r * 1.3, r * 0.66, r * 1.18);
      ctx.quadraticCurveTo(r * 0.92, r * 0.98, r * 0.98, r * 0.66);
      ctx.lineTo(r * 1.12, r * 0.47); ctx.lineTo(r * 0.99, r * 0.34);
      ctx.quadraticCurveTo(r * 1.04, r * 0.05, r * 0.9, -r * 0.42);
      ctx.closePath();
    };
    path(); ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = skin; ctx.fill();
    ctx.save(); ctx.clip();
    // jaw / cheek shadow and back-of-head shade
    ctx.fillStyle = skinD;
    ctx.beginPath(); ctx.moveTo(-r * 1.1, r * 0.2); ctx.quadraticCurveTo(-r * 0.2, r * 0.55, r * 0.35, r * 0.78); ctx.quadraticCurveTo(r * 0.55, r * 0.98, r * 0.4, r * 1.4); ctx.lineTo(-r * 1.2, r * 1.4); ctx.fill();
    if (!low) {
      ctx.fillStyle = pal.skinL; ctx.globalAlpha *= 0.55; ctx.beginPath(); ctx.ellipse(r * 0.55, r * 0.18, r * 0.36, r * 0.5, -0.3, 0, TAU); ctx.fill(); ctx.globalAlpha /= 0.55;
      if (def.build && def.build.female) { ctx.fillStyle = 'rgba(255,110,120,0.22)'; ctx.beginPath(); ctx.ellipse(r * 0.56, r * 0.64, r * 0.2, r * 0.11, 0, 0, TAU); ctx.fill(); }
      if (KF.rim) { ctx.strokeStyle = KF.rim; ctx.globalAlpha *= 0.6; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 2.0, 3.4); ctx.stroke(); ctx.globalAlpha /= 0.6; }
    }
    ctx.restore();
    path(); ctx.lineWidth = 0.7; ctx.strokeStyle = OUT; ctx.stroke();
    // ear
    ctx.beginPath(); ctx.ellipse(-r * 0.3, r * 0.34, r * 0.13, r * 0.21, 0.15, 0, TAU); ctx.fillStyle = skinD; ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.strokeStyle = tint(skin, -0.5); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.arc(-r * 0.28, r * 0.36, r * 0.06, -1.2, 1.6); ctx.stroke();
    // ---- eye ----
    const hurt = f.state === 'hit' || f.state === 'launch' || f.state === 'ko' || f.state === 'down';
    const shout = p.mouth > 0.5;
    const ex = r * 0.6, ey = r * 0.24, ew = r * 0.3, eh = hurt ? r * 0.07 : r * 0.24;
    const eyeCol = g ? '#2ee6c8' : pal.eye;
    if (hurt) {
      seg(ctx, [ex - ew, ey - r * 0.06, ex + ew * 0.2, ey + r * 0.04, ex + ew * 0.9, ey - r * 0.1], 1.2, OUT);
    } else {
      // sclera (almond)
      ctx.beginPath(); ctx.moveTo(ex - ew, ey - eh * 0.1); ctx.quadraticCurveTo(ex, ey - eh * 1.5, ex + ew, ey - eh * 0.35); ctx.quadraticCurveTo(ex + ew * 0.6, ey + eh * 1.25, ex - ew * 0.2, ey + eh * 0.95); ctx.closePath();
      ctx.fillStyle = '#fbfbff'; ctx.fill();
      ctx.save(); ctx.clip();
      // iris: tall, looking forward, dark top
      const ix = ex + ew * 0.32, iy = ey + eh * 0.1;
      ctx.fillStyle = tint(eyeCol, -0.35); ctx.beginPath(); ctx.ellipse(ix, iy, r * 0.17, r * 0.25, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = eyeCol; ctx.beginPath(); ctx.ellipse(ix, iy + r * 0.04, r * 0.135, r * 0.19, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = tint(eyeCol, 0.45); ctx.beginPath(); ctx.ellipse(ix, iy + r * 0.1, r * 0.08, r * 0.06, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(ix + r * 0.02, iy, r * 0.055, r * 0.09, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ix - r * 0.05, iy - r * 0.08, r * 0.05, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(ix + r * 0.06, iy + r * 0.08, r * 0.025, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(20,10,20,0.25)'; ctx.fillRect(ex - ew, ey - eh * 1.6, ew * 2, eh * 0.75);
      ctx.restore();
      // thick upper lid with a lash flick at the back
      ctx.lineCap = 'round';
      seg(ctx, [ex - ew * 1.15, ey - eh * 0.05, ex - ew * 0.2, ey - eh * 1.05, ex + ew * 1.02, ey - eh * 0.42], def.build && def.build.female ? 1.5 : 1.25, OUT);
      if (def.build && def.build.female) seg(ctx, [ex - ew * 1.0, ey - eh * 0.15, ex - ew * 1.35, ey - eh * 0.6], 0.9, OUT);
      seg(ctx, [ex - ew * 0.15, ey + eh * 1.0, ex + ew * 0.55, ey + eh * 0.95], 0.55, tint(skin, -0.45));
    }
    // brow: angled down toward the nose = determined
    const browCol = f.flash > 0 ? '#ffffff' : g ? tint(pal.hair, -0.25) : (def.c && def.c.brow) || OUT;
    const bAng = shout || f.state === 'charge' || f.state === 'transform' ? 0.16 : 0.08;
    ctx.beginPath(); ctx.moveTo(ex - ew * 1.2, ey - r * 0.36); ctx.quadraticCurveTo(ex, ey - r * 0.46, ex + ew * 1.15, ey - r * (0.3 - bAng));
    ctx.lineTo(ex + ew * 1.1, ey - r * (0.2 - bAng)); ctx.quadraticCurveTo(ex, ey - r * 0.33, ex - ew * 1.15, ey - r * 0.27); ctx.closePath();
    ctx.fillStyle = browCol; ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = OUT; ctx.stroke();
    // nose hint
    seg(ctx, [r * 1.03, r * 0.42, r * 0.92, r * 0.5], 0.7, tint(skin, -0.45));
    // mouth
    if (shout) {
      ctx.beginPath(); ctx.moveTo(r * 0.55, r * 0.78); ctx.lineTo(r * 0.93, r * 0.74); ctx.quadraticCurveTo(r * 0.92, r * 1.08, r * 0.7, r * 1.06); ctx.closePath();
      ctx.fillStyle = '#5a0f1c'; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(r * 0.6, r * 0.76, r * 0.3, r * 0.07);
      ctx.fillStyle = '#ff6a7a'; ctx.beginPath(); ctx.ellipse(r * 0.74, r * 1.0, r * 0.1, r * 0.04, 0, 0, TAU); ctx.fill();
    } else seg(ctx, [r * 0.66, r * 0.84, r * 0.9, r * 0.8], 0.8, OUT);
    // golden eye glow
    if (g && !low && !hurt) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, '#2ee6c8', ex + ew * 0.3, ey, r * 0.5, 0.55); ctx.restore(); if (f.alpha != null && f.alpha < 1) ctx.globalAlpha = f.alpha; }
    if (look._has('scar')) { seg(ctx, [r * 0.42, r * 0.42, r * 0.72, r * 0.68], 0.65, '#b3202a'); seg(ctx, [r * 0.68, r * 0.42, r * 0.46, r * 0.66], 0.6, '#b3202a'); }
    if (look._has('earring')) { ctx.fillStyle = pal.belt; ctx.beginPath(); ctx.arc(-r * 0.28, r * 0.6, r * 0.09, 0, TAU); ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = OUT; ctx.stroke(); }
  }

  // ---------------- hands & feet ----------------
  function hand(ctx, h, col, open, ang, low) {
    ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(ang);
    if (open > 0.5) {
      // open palm with fingers
      ctx.beginPath(); ctx.moveTo(-2.2, -2.6); ctx.lineTo(2.6, -2.9); ctx.quadraticCurveTo(5.8, -2.4, 5.6, 0); ctx.quadraticCurveTo(5.8, 2.6, 2.6, 2.9); ctx.lineTo(-2.2, 2.5); ctx.closePath();
      ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = tint(col, -0.4); ctx.lineWidth = 0.6;
      for (const y of [-1.3, 0, 1.3]) { ctx.beginPath(); ctx.moveTo(2.4, y); ctx.lineTo(5.2, y * 1.05); ctx.stroke(); }
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0.6, -3.2, 1.8, 1.0, -0.5, 0, TAU); ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = OUT; ctx.stroke();
    } else {
      // fist: rounded block with knuckles and thumb
      ctx.beginPath(); ctx.moveTo(-2.6, -3); ctx.lineTo(2.2, -3.4); ctx.quadraticCurveTo(4.4, -3.2, 4.2, -0.6); ctx.lineTo(4.1, 1.6); ctx.quadraticCurveTo(3.8, 3.4, 1.6, 3.3); ctx.lineTo(-2.6, 2.8); ctx.closePath();
      ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
      ctx.fillStyle = tint(col, -0.3); ctx.beginPath(); ctx.moveTo(-2.6, 0.6); ctx.lineTo(4.1, 0.8); ctx.quadraticCurveTo(3.8, 3.4, 1.6, 3.3); ctx.lineTo(-2.6, 2.8); ctx.fill();
      ctx.strokeStyle = tint(col, -0.45); ctx.lineWidth = 0.55;
      for (const y of [-1.6, -0.1, 1.4]) { ctx.beginPath(); ctx.moveTo(2.6, y); ctx.lineTo(4.1, y + 0.1); ctx.stroke(); }
      if (!low) { ctx.strokeStyle = tint(col, 0.45); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-1.5, -2.4); ctx.lineTo(2.4, -2.7); ctx.stroke(); }
      ctx.lineWidth = 0.9; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(-1.6, -1.2); ctx.quadraticCurveTo(1.4, -1.8, 2.4, -0.4); ctx.stroke(); // thumb
    }
    ctx.restore();
  }
  function boot(ctx, a, ang, col, cuff, low) {
    ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(-ang * 0.35);
    ctx.beginPath(); ctx.moveTo(-3.4, -3.2); ctx.lineTo(2.2, -2.6); ctx.quadraticCurveTo(6.9, -1.4, 6.9, 1.2); ctx.lineTo(6.6, 2.7); ctx.lineTo(-3.6, 2.7); ctx.closePath();
    ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = tint(col, -0.38); ctx.fillRect(-3.6, 1.3, 10.2, 1.4); // sole
    if (!low) { ctx.strokeStyle = tint(col, 0.4); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-1.6, -2.2); ctx.quadraticCurveTo(3.5, -2.0, 5.6, -0.6); ctx.stroke(); }
    if (cuff) { ctx.strokeStyle = OUT; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(1.6, -2.6); ctx.lineTo(3.4, 1.0); ctx.stroke(); }
    ctx.restore();
  }

  // ---------------- the fighter ----------------
  KF.drawFighter = function (ctx, f) {
    const def = f.def, S = def.scale * (f.sizeMul || 1), p = f.cur, t = f.anim != null ? f.anim : f.t, low = !!KF.fxLow;
    const pal = KF.palette(def, f.form, f.flash > 0, f.pal || 0);
    const b = def.build, ex = def.extras || [];
    const look = Object.assign({}, LOOK0, LOOK[def.id] || {});
    const has = (n) => ex.indexOf(n) >= 0; look._has = has;
    const fem = !!b.female, mus = look.muscle || 1, g = goldTier(def, f.form);
    const alpha0 = f.alpha != null && f.alpha < 1 ? f.alpha : 1;
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.sq) ctx.scale(1 + f.sq * 0.7, 1 - f.sq);
    ctx.scale(f.facing * S, S);
    if (alpha0 < 1) ctx.globalAlpha = alpha0;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const hip = [p.hx, -30 + p.hy];
    if (p.rot) { ctx.translate(hip[0], hip[1]); ctx.rotate(p.rot); ctx.translate(-hip[0], -hip[1]); }
    // skeleton (identical to v3.1 so hands/head anchors match the hit boxes and effects)
    const td = [Math.sin(p.torso), -Math.cos(p.torso)];
    const neck = [hip[0] + td[0] * 20, hip[1] + td[1] * 20];
    const shp = [neck[0] - td[0] * 2.5, neck[1] - td[1] * 2.5];
    const perp = [-td[1], td[0]];
    const fsP = [shp[0] + perp[0] * 1.8, shp[1] + perp[1] * 1.8];
    const bsP = [shp[0] - perp[0] * 2.8, shp[1] - perp[1] * 2.8];
    const armJ = (s, a1, a2) => { const d1 = dir(a1), e = [s[0] + d1[0] * 10.5, s[1] + d1[1] * 10.5]; const d2 = dir(a1 + a2); return [e, [e[0] + d2[0] * 10, e[1] + d2[1] * 10]]; };
    const legJ = (a1, a2) => { const d1 = dir(a1), k = [hip[0] + d1[0] * 14, hip[1] + d1[1] * 14]; const d2 = dir(a1 - a2); return [k, [k[0] + d2[0] * 14.5, k[1] + d2[1] * 14.5]]; };
    const [fE, fH] = armJ(fsP, p.fs, p.fe), [bE, bH] = armJ(bsP, p.bs, p.be);
    const [fK, fA] = legJ(p.fh, p.fk), [bK, bA] = legJ(p.bh, p.bk);
    const ha = p.torso * 0.5 + p.head;
    const hc = [neck[0] + Math.sin(p.torso + p.head * 0.5) * 9.0, neck[1] - Math.cos(p.torso + p.head * 0.5) * 9.0];
    const r = 8.5;
    const headPt = (lx, ly) => { const c = Math.cos(ha), s = Math.sin(ha); return [hc[0] + lx * c - ly * s, hc[1] + lx * s + ly * c]; };
    f._hand = fH; f._head = hc;
    const sway = -(f.vx || 0) * 0.4 * f.facing;

    // ---------- BACK layer ----------
    if (g === 3) drawMane(ctx, def, r, pal, neck, hc, hip, t, sway);
    if (has('longhair') && g !== 3) {
      const sw = Math.sin(t * 0.08) * 2 + sway;
      const a = headPt(-0.95 * r, -0.4 * r), n2 = headPt(-0.1 * r, 0.95 * r);
      const tipY = hip[1] + ((def.baseId || def.id) === 'nyra' ? 4 : -2);
      const pts = [a[0], a[1], neck[0] - 12 + sw * 0.4, neck[1] + 3, hip[0] - 11 + sw, tipY - 4, hip[0] - 8 + sw, tipY + 2, hip[0] - 5 + sw, tipY - 3, hip[0] - 2 + sw, tipY - 1, n2[0], n2[1]];
      shape(ctx, pts, pal.hair);
      ctx.save(); ctx.globalAlpha *= 0.9; shape(ctx, [neck[0] - 4, neck[1] + 2, hip[0] - 4 + sw, tipY - 3, hip[0] - 1 + sw, tipY - 2, n2[0], n2[1]], pal.hairD, 0); ctx.restore();
      if (!low) seg(ctx, [a[0] + 1, a[1] + 4, neck[0] - 9 + sw * 0.5, neck[1] + 6, hip[0] - 9 + sw, tipY - 6], 1.1, pal.hairL);
    }
    if (has('ponytail') && g !== 3) {
      let pt = headPt(-0.82 * r, -0.66 * r); const pts = [pt[0], pt[1]];
      for (let i = 1; i <= 7; i++) { const ang = 2.2 + Math.sin(t * 0.12 + i * 0.6) * 0.13 + sway * 0.05 + i * 0.09; pt = [pt[0] + Math.sin(ang) * 3.4, pt[1] - Math.cos(ang) * 3.4]; pts.push(pt[0], pt[1]); }
      // spiky ponytail: thick tapered lock with jagged tip
      ctx.lineCap = 'round'; seg(ctx, pts, 6.2, OUT); seg(ctx, pts, 3.8, pal.hair);
      if (!low) seg(ctx, pts.slice(0, 10), 1.1, pal.hairL);
      const e = pts.length - 2; shape(ctx, [pts[e] - 2, pts[e + 1] - 2, pts[e] + 3.4, pts[e + 1] + 4.6, pts[e] - 1.8, pts[e + 1] + 2.6, pts[e] - 3.4, pts[e + 1] + 5.2, pts[e] - 3.2, pts[e + 1] - 0.4], pal.hair, 1.1);
      ctx.fillStyle = pal.belt; for (const i of [2, 4]) { ctx.beginPath(); ctx.arc(pts[i * 2], pts[i * 2 + 1], 1.4, 0, TAU); ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = OUT; ctx.stroke(); }
    }
    if (has('scarf')) { strand(ctx, neck[0] - 2, neck[1] + 1, t, 22 + Math.min(10, Math.abs(f.vx || 0) * 2), pal.accent, 5, 0, 1.3); strand(ctx, neck[0] - 1, neck[1] + 2, t, 16, pal.accentD, 3.6, 1.7, 2.0); }
    if (has('scarfY')) strand(ctx, neck[0] - 2, neck[1] + 1, t, 19 + Math.min(8, Math.abs(f.vx || 0) * 2), pal.accent, 4.4, 0.5, 1.2);
    if (has('ribbon')) { const rb = headPt(-0.98 * r, -0.4 * r); strand(ctx, rb[0], rb[1], t, 18, pal.accent, 3.6, 0, 1.0); strand(ctx, rb[0], rb[1] + 1, t, 14, pal.accentD, 2.8, 2, 1.8); }

    // ---------- limb set-up ----------
    const arm = b.arm * mus, leg = b.leg;
    const bare = def.c.sleeve === def.c.skin;
    const glove = look.glove, gloveCol = (c) => (glove ? (f.flash > 0 ? tint(glove, 0.72) : glove) : c);
    const armSegs = (s, e, h, back) => {
      const k = back ? -0.18 : 0;
      const up = back ? tint(pal.sleeve, -0.2) : pal.sleeve, fore = back ? tint(pal.skin, -0.2) : pal.skin;
      return [
        { a: s, b: e, wa: arm * 1.08, wb: arm * 0.76, bulge: arm * (bare ? 0.22 : 0.12), bt: 0.3, col: up, colD: tint(up, -0.32 + k), colL: tint(up, 0.4), folds: bare ? null : [0.6], band: !bare ? [0.92, tint(pal.sleeve, -0.15), 1.2] : null },
        { a: e, b: h, wa: arm * 0.8, wb: arm * 0.58, bulge: arm * 0.14, bt: 0.28, col: fore, colD: tint(fore, -0.32 + k), colL: tint(fore, 0.4), band: [0.7, back ? pal.wristD : pal.wrist, glove ? 3.4 : 2.4] },
      ];
    };
    const giW = look.gi ? 1.32 : look.tight ? 0.95 : 1.12;
    const legSegs = (k, a2, back) => {
      const pc = back ? pal.pantsD : pal.pants, bc = back ? pal.bootsD : pal.boots;
      const kneeW = leg * (look.gi ? 0.98 : 0.78), ank = [k[0] + (a2[0] - k[0]) * 0.55, k[1] + (a2[1] - k[1]) * 0.55];
      return [
        { a: hip, b: k, wa: leg * giW, wb: kneeW, bulge: look.gi ? leg * 0.18 : leg * 0.1, bt: 0.38, col: pc, colD: tint(pc, -0.34), colL: tint(pc, 0.32), folds: look.gi ? [0.55, 0.82] : null },
        { a: k, b: ank, wa: kneeW * 0.96, wb: leg * (look.gi ? 0.92 : 0.64), bulge: leg * 0.12, bt: 0.45, col: pc, colD: tint(pc, -0.34), colL: tint(pc, 0.32), folds: look.gi ? [0.6] : null, skew: -0.4 },
        { a: ank, b: a2, wa: leg * 0.78, wb: leg * 0.62, bulge: 0, bt: 0.5, col: bc, colD: tint(bc, -0.34), colL: tint(bc, 0.35), band: look.bootCuff ? [0.06, tint(bc, 0.35), 2.2] : look.wrap ? [0.3, '#e9e2d2', 1.4] : null },
      ];
    };
    const handAng = (e, h) => Math.atan2(h[1] - e[1], h[0] - e[0]);

    // ---------- back arm & leg ----------
    limbChain(ctx, armSegs(bsP, bE, bH, true), low);
    hand(ctx, bH, gloveCol(pal.skinD), p.open, handAng(bE, bH), low);
    if (has('robe')) { const a = p.bh * 0.5; ctx.save(); ctx.translate(hip[0] - 2, hip[1]); ctx.rotate(-a); shape(ctx, [-5, 0, 5, 0, 6, 17, 1, 18.5, -6, 17], pal.topD); ctx.restore(); }
    limbChain(ctx, legSegs(bK, bA, true), low);
    boot(ctx, bA, p.bh - p.bk, pal.bootsD, look.bootCuff, low);
    if (look.beltTails && !has('sashTail')) strand(ctx, hip[0] - 2, hip[1] - 1, t, 10, tint(has('sash') ? pal.accent : pal.belt, -0.15), 2.4, 2.4, 1.9, -1, 5);

    // ---------- torso ----------
    ctx.save();
    ctx.translate(hip[0], hip[1]); ctx.rotate(p.torso);
    const cw = b.chest * (fem ? 1 : 1.06) * (0.92 + mus * 0.08), ww = b.waist * (fem ? 0.95 : 1);
    // pelvis / hips
    const hipW = fem ? ww / 2 + 2.2 : ww / 2 + 1.2;
    shape(ctx, [-hipW, -3, hipW, -3, hipW + 0.6, 4.5, -hipW - 0.6, 4.5], pal.pants);
    // chest: V-taper (male) or bust/waist curve (female)
    const torsoPath = () => {
      ctx.beginPath();
      ctx.moveTo(-ww / 2, 0);
      ctx.quadraticCurveTo(-ww / 2 - 1.2, -9, -cw / 2 - 0.4, -16.5);
      ctx.quadraticCurveTo(-cw / 2 - 0.6, -21, -cw / 2 + 2.6, -22);
      ctx.lineTo(cw / 2 - 2.2, -22);
      ctx.quadraticCurveTo(cw / 2 + 0.6, -21.2, cw / 2 + (fem ? 1.6 : 1.3), -16);
      ctx.quadraticCurveTo(cw / 2 + (fem ? 2.2 : 1.2), -12, cw / 2 - (fem ? 1.4 : 0.6), -10.5);
      ctx.quadraticCurveTo(ww / 2 + (fem ? -0.4 : 0.6), -5, ww / 2, 0);
      ctx.closePath();
    };
    torsoPath(); ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = pal.top; ctx.fill();
    ctx.save(); torsoPath(); ctx.clip();
    // cel shade: back half + under-chest shadow
    ctx.fillStyle = pal.topD;
    ctx.beginPath(); ctx.moveTo(-cw, -24); ctx.quadraticCurveTo(-1, -12, -ww / 2 + 2.5, 2); ctx.lineTo(-cw, 2); ctx.fill();
    ctx.globalAlpha *= 0.75; ctx.beginPath(); ctx.ellipse(cw / 2 - 2, -9.2, cw * 0.42, 2.0, -0.1, 0, TAU); ctx.fill(); ctx.globalAlpha /= 0.75;
    if (!low) {
      ctx.fillStyle = pal.topL; ctx.globalAlpha *= 0.6; ctx.beginPath(); ctx.ellipse(cw / 2 - 3, -17, cw * 0.22, 2.6, -0.25, 0, TAU); ctx.fill(); ctx.globalAlpha /= 0.6;
      if (KF.rim) { ctx.strokeStyle = KF.rim; ctx.globalAlpha *= 0.55; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-ww / 2 + 0.6, -0.5); ctx.quadraticCurveTo(-ww / 2 - 0.6, -9, -cw / 2 + 0.4, -16.5); ctx.stroke(); ctx.globalAlpha /= 0.55; }
    }
    // pec / bust line and cloth folds
    ctx.strokeStyle = tint(pal.top, -0.45); ctx.lineWidth = 0.75;
    ctx.beginPath(); ctx.moveTo(-0.5, -11.5); ctx.quadraticCurveTo(cw / 4, fem ? -9.6 : -10.4, cw / 2 + 0.6, fem ? -11.8 : -12.6); ctx.stroke();
    if (!fem && bare === false) { ctx.beginPath(); ctx.moveTo(0.8, -21); ctx.lineTo(0.6, -12); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-cw / 2 + 2, -15); ctx.quadraticCurveTo(-1, -7, 1.5, -3.5); ctx.moveTo(cw / 2 - 1, -9); ctx.quadraticCurveTo(2, -6, -0.5, -4); ctx.stroke();
    if (look.bodyLines === 'wrap' || look.bodyLines === 'robe') {
      // crossed gi / robe collar
      ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3.5, -22); ctx.lineTo(3.8, -9.5); ctx.moveTo(4, -22); ctx.lineTo(0.8, -15.5); ctx.stroke();
      ctx.strokeStyle = look.bodyLines === 'robe' ? pal.accent : tint(pal.top, -0.25); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-3.1, -21.6); ctx.lineTo(3.4, -10.2); ctx.stroke();
    } else if (look.bodyLines === 'tank') {
      ctx.strokeStyle = pal.belt; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-cw / 2 + 1.6, -21.6); ctx.quadraticCurveTo(0.5, -16.5, cw / 2 - 1.4, -21.6); ctx.stroke();
    } else if (look.bodyLines === 'vest') {
      ctx.fillStyle = tint(pal.top, 0.15); ctx.fillRect(-cw / 2, -22, 3, 22); ctx.fillStyle = tint(pal.top, -0.35); for (let y = -19; y < -2; y += 4) ctx.fillRect(-cw / 2 + 0.6, y, 1.6, 1.4);
    } else if (look.bodyLines === 'suit') {
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-cw / 2 + 2, -20); ctx.quadraticCurveTo(0, -14, cw / 2 - 1, -18); ctx.moveTo(-ww / 2 + 1, -2); ctx.lineTo(cw / 2 - 1, -12); ctx.stroke();
    } else if (look.bodyLines === 'armor') {
      ctx.fillStyle = tint(pal.top, 0.2); for (let y = -20; y < -2; y += 5.2) { ctx.beginPath(); ctx.moveTo(-cw / 2, y); ctx.lineTo(cw / 2 + 1, y - 0.8); ctx.lineTo(cw / 2 + 1, y + 1.4); ctx.lineTo(-cw / 2, y + 2.2); ctx.fill(); }
      ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(1.5, -14, 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
    torsoPath(); ctx.lineWidth = 0.7; ctx.strokeStyle = OUT; ctx.stroke();
    // costume extras on the torso
    if (has('harness')) { seg(ctx, [-cw / 2 + 1, -19.5, ww / 2 - 1, -2], 3.4, OUT); seg(ctx, [-cw / 2 + 1, -19.5, ww / 2 - 1, -2], 2.2, pal.wrist); seg(ctx, [cw / 2 - 2, -19.5, -ww / 2 + 1, -2], 3.4, OUT); seg(ctx, [cw / 2 - 2, -19.5, -ww / 2 + 1, -2], 2.2, pal.wrist); ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(0, -10.5, 2.0, 0, TAU); ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = OUT; ctx.stroke(); }
    if (has('collar')) { shape(ctx, [-3.6, -22.8, 0.6, -14, 5, -22.8, 3, -23.6, 0.6, -18, -1.6, -23.6], pal.belt, 1); }
    if (has('jacket')) {
      shape(ctx, [-4.4, -22.4, 1.4, -21.6, 3.4, -15.5, -1.2, -18.2], pal.topL, 1);
      shape(ctx, [6, -22.4, 1.8, -21.6, 3.4, -15.5], pal.topL, 1);
      seg(ctx, [1.6, -20, 1.6, -1], 0.9, tint(pal.top, -0.45));
      ctx.fillStyle = pal.belt; ctx.fillRect(1.0, -14, 1.3, 1.3); ctx.fillRect(1.0, -9, 1.3, 1.3);
    }
    // belt / sash with knot
    if (has('sash')) {
      shape(ctx, [-ww / 2 - 1, -7, ww / 2 + 1, -8.4, ww / 2 + 1.2, -3.2, -ww / 2 - 1.2, -2], pal.accent, 1);
      seg(ctx, [-ww / 2 - 0.6, -6.6, ww / 2 + 0.8, -8], 0.7, pal.belt); seg(ctx, [-ww / 2 - 0.8, -2.5, ww / 2 + 1, -3.6], 0.7, pal.belt);
    }
    shape(ctx, [-ww / 2 - 1.4, -3.4, ww / 2 + 1.4, -3.4, ww / 2 + 1.4, 1.0, -ww / 2 - 1.4, 1.0], pal.belt, 1.1);
    if (!low) seg(ctx, [-ww / 2, -2.6, ww / 2, -2.6], 0.6, tint(pal.belt, 0.4));
    if (look.belt === 'knot') { shape(ctx, [ww / 2 - 1.4, -3.9, ww / 2 + 2.4, -2.8, ww / 2 + 2.2, 0.6, ww / 2 - 1.6, 1.4], tint(pal.belt, -0.15), 1); }
    else if (look.belt === 'buckle') { shape(ctx, [ww / 2 - 3.2, -4, ww / 2 + 0.8, -4, ww / 2 + 0.8, 1.6, ww / 2 - 3.2, 1.6], pal.accent, 1); ctx.fillStyle = tint(pal.accent, 0.5); ctx.fillRect(ww / 2 - 2.2, -3, 1.2, 1.2); }
    if (has('sashTail')) strand(ctx, -ww / 2, -1, t, 10, pal.belt, 2.6, 1, 1.6);
    if (has('scarf') || has('scarfY')) {
      ctx.beginPath(); ctx.ellipse(0.5, -21.4, cw / 2 + 1, 4, 0.08, 0, TAU); ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = pal.accent; ctx.fill();
      ctx.fillStyle = pal.accentD; ctx.beginPath(); ctx.ellipse(-1.2, -20.2, cw / 2 - 1, 2.2, 0.1, 0, Math.PI); ctx.fill();
      if (!low) seg(ctx, [-cw / 2 + 2.5, -23.6, cw / 2 - 1, -23.4], 0.9, tint(pal.accent, 0.4));
      if (has('scarf')) shape(ctx, [-2, -19.5, 6.5, -20, 4, -12], pal.accent, 1.1);
    }
    ctx.restore();

    // neck
    limbChain(ctx, [{ a: [neck[0], neck[1] + 1], b: [hc[0] - 0.4, hc[1] + 3.5], wa: fem ? 4.2 : 5.4 * mus, wb: fem ? 3.8 : 4.6 * mus, bulge: 0, bt: 0.5, col: pal.skinD, colD: tint(pal.skin, -0.42), colL: pal.skin }], true);

    // ---------- front leg ----------
    limbChain(ctx, legSegs(fK, fA, false), low);
    boot(ctx, fA, p.fh - p.fk, pal.boots, look.bootCuff, low);
    if (has('robe')) {
      const a = p.fh * 0.45; ctx.save(); ctx.translate(hip[0] + 1.5, hip[1] + 1); ctx.rotate(-a);
      shape(ctx, [-5.5, 0, 5.5, 0, 6.5, 17, 0, 18.6, -6, 17], pal.top); ctx.fillStyle = pal.accent; ctx.fillRect(-6.2, 15, 12.6, 2.2);
      seg(ctx, [-1, 2, -2, 15], 0.6, tint(pal.top, -0.45)); ctx.restore();
    }
    if (look.beltTails && !has('sashTail')) strand(ctx, hip[0] + 3, hip[1] - 1, t, 9, has('sash') ? pal.accent : pal.belt, 2.6, 0.6, 2.2, -1, 5);

    // ---------- head ----------
    ctx.save();
    ctx.translate(hc[0], hc[1]); ctx.rotate(ha);
    // transformed forms: soft glow behind the hair
    const fm = def.forms && def.forms[f.form];
    if (f.form > 0 && fm && !low && f.flash <= 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      KF.drawGlow(ctx, fm.aura || pal.hair, 0, -r * 0.8, r * ((g ? 2.7 : 2.1) + 0.15 * Math.sin(t * 0.25)), (g ? 0.5 : 0.32) + 0.05 * Math.min(3, f.form));
      ctx.restore(); if (alpha0 < 1) ctx.globalAlpha = alpha0;
    }
    if (has('undercut')) { /* drawn as part of the darker hair underlayer */ }
    drawHead(ctx, f, def, r, pal, p, look, low, t);
    drawHairV2(ctx, def, r, pal, f.form, t, low, look);
    drawBangs(ctx, def, r, pal, f.form, look);
    if (has('horns')) {
      shape(ctx, [r * 0.15, -r * 0.88, r * 0.6, -r * 0.78, r * 1.25, -r * 1.95, r * 0.66, -r * 1.3], '#efe6cf', 1.2);
      shape(ctx, [-r * 0.45, -r * 0.92, -r * 0.05, -r * 0.98, r * 0.2, -r * 2.05, -r * 0.22, -r * 1.35], '#d8ccb0', 1.2);
      if (!low) { seg(ctx, [r * 0.5, -r * 0.95, r * 1.0, -r * 1.7], 0.6, '#fffaf0'); }
    }
    if (has('circlet')) {
      ctx.beginPath(); ctx.arc(0, 0, r * 0.95, -0.32, -2.75, true); ctx.lineWidth = 2.4; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 1.4; ctx.strokeStyle = pal.accent; ctx.stroke();
      ctx.fillStyle = pal.belt; ctx.beginPath(); ctx.arc(r * 0.9, -r * 0.32, 1.4, 0, TAU); ctx.fill(); ctx.lineWidth = 0.7; ctx.strokeStyle = OUT; ctx.stroke();
    }
    if (has('ribbon')) { ctx.beginPath(); ctx.arc(0, 0, r * 0.99, -0.6, -2.7, true); ctx.lineWidth = 2.6; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = pal.accent; ctx.stroke(); }
    if (has('goggles')) {
      ctx.beginPath(); ctx.arc(0, 0, r * 1.0, -0.3, -2.85, true); ctx.lineWidth = 2.8; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 1.8; ctx.strokeStyle = '#2a2f3a'; ctx.stroke();
      for (const [gx, gy] of [[r * 0.62, -r * 0.82], [r * 0.05, -r * 1.02]]) {
        ctx.beginPath(); ctx.arc(gx, gy, r * 0.33, 0, TAU); ctx.fillStyle = '#ffd23a'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = OUT; ctx.stroke();
        ctx.beginPath(); ctx.arc(gx, gy, r * 0.2, 0, TAU); ctx.fillStyle = '#7fe8ff'; ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(gx - r * 0.12, gy - r * 0.12, 1.1, 1.1);
      }
    }
    ctx.restore();

    // ---------- front arm ----------
    limbChain(ctx, armSegs(fsP, fE, fH, false), low);
    hand(ctx, fH, gloveCol(pal.skin), p.open, handAng(fE, fH), low);
    if (has('pauldron')) {
      ctx.save(); ctx.translate(fsP[0], fsP[1]); ctx.rotate(p.fs * 0.4 - 0.2 + p.torso);
      ctx.beginPath(); ctx.moveTo(-7, 2); ctx.quadraticCurveTo(-6.5, -6, 0, -6.4); ctx.quadraticCurveTo(6.5, -6, 7, 2); ctx.quadraticCurveTo(0, 0.6, -7, 2); ctx.closePath();
      ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = pal.accent; ctx.fill();
      ctx.fillStyle = pal.accentD; ctx.beginPath(); ctx.moveTo(-7, 2); ctx.quadraticCurveTo(0, 0.6, 7, 2); ctx.lineTo(6, -1); ctx.quadraticCurveTo(0, -2, -6.4, -1); ctx.fill();
      if (!low) { ctx.fillStyle = pal.accentL; ctx.beginPath(); ctx.ellipse(-1.5, -4, 3, 1, -0.2, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#d8ccb0'; for (const x of [-3.6, 0, 3.6]) { ctx.beginPath(); ctx.arc(x, -1.6, 0.8, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    if (KF.drawDamage && f.maxHp) KF.drawDamage(ctx, f, { hip, neck, fK, bK, fA, bA, fE, bE, fsP, bsP, hc, r, pal, low, t });
    ctx.restore();
  };

  // ---------------- golden flame aura ----------------
  const oAura = KF.drawAura;
  KF.drawAura = function (ctx, f, color, strength) {
    const def = f.def, fm = def && def.forms && def.forms[f.form], g = fm && fm.gold;
    oAura.call(this, ctx, f, color, strength);
    if (!g || KF.fxLow) return;
    const S = def.scale, t = f.anim != null ? f.anim : f.t;
    ctx.save(); ctx.translate(f.x, f.y); ctx.scale(S, S); ctx.globalCompositeOperation = 'lighter';
    strength = Math.max(strength, 0.85); // golden forms always burn visibly
    // tall flame tongues licking upward
    const tongues = 9;
    for (let i = 0; i < tongues; i++) {
      const ph = (t * 0.06 + i * 0.37) % 1, x0 = (i / (tongues - 1) - 0.5) * 34 * strength, h = (48 + 26 * Math.sin(t * 0.21 + i * 1.7)) * strength * (1 - ph * 0.35);
      const w = 6 + 3 * Math.sin(i * 2.1), y0 = 2 - ph * 10;
      ctx.beginPath(); ctx.moveTo(x0 - w, y0); ctx.quadraticCurveTo(x0 - w * 0.6, y0 - h * 0.6, x0 + Math.sin(t * 0.15 + i) * 6, y0 - h); ctx.quadraticCurveTo(x0 + w * 0.6, y0 - h * 0.55, x0 + w, y0); ctx.closePath();
      ctx.fillStyle = `rgba(255,${190 + (i % 3) * 20},60,${(0.2 * (1 - ph) + 0.08) * Math.min(1.2, strength)})`; ctx.fill();
    }
    // bright inner core
    KF.drawGlow(ctx, '#fff3b0', 0, -34, 30 * strength, 0.35 * strength);
    ctx.globalAlpha = 1;
    // tier 2+: crackling electric sparks around the body
    if (g >= 2) {
      const n = g === 3 ? 4 : 3;
      ctx.lineCap = 'round';
      for (let k = 0; k < n; k++) {
        if (((t + k * 7) | 0) % 9 > 4) continue;
        const a0 = (k * 2.4 + Math.floor(t / 4) * 1.3) % TAU;
        let x = Math.cos(a0) * 22, y = -36 + Math.sin(a0) * 30;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let j = 0; j < 5; j++) { x += Math.sin(a0 * 3 + j * 2.7 + Math.floor(t / 3)) * 7; y += Math.cos(a0 * 2 + j * 1.9 + Math.floor(t / 3)) * 7; ctx.lineTo(x, y); }
        ctx.strokeStyle = 'rgba(160,230,255,0.9)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 0.6; ctx.stroke();
      }
    }
    ctx.restore();
  };
})();
