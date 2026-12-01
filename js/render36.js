// v3.5 "character model upgrade": every fighter redrawn with heroic anime fighting-game proportions,
// 3-tone cel shading + rim light + weighted outlines, detailed expressive faces, layered hair with
// highlights and secondary motion, clothing detail, squash/stretch and pose interpolation between steps.
// Still 100% drawn in code. Poses (KF.POSES), hit boxes and gameplay are unchanged; render2.js stays as the
// v3.4 renderer underneath (its golden aura wrapper is still used) and this file swaps KF.drawFighter.
'use strict';
(function () {
  if (!window.KF || !KF.drawFighter) return;
  const OUT = '#120a14', TAU = Math.PI * 2, D2R = Math.PI / 180;
  let LW = 1.34, PUSH = 0, OFX = -0.9, OFY = 0.85; // v3.8 Kaizen pass: per-fighter ink weight + shadow-side offset
  KF.CELPUSH = KF.CELPUSH || { kaizen: 1 };
  const cache = new Map();
  const tint = (c, k) => { const key = c + '|' + k; let v = cache.get(key); if (!v) { v = KF.shade(c, k); cache.set(key, v); } return v; };
  const dir = (a) => [Math.sin(a), Math.cos(a)];
  // v3.6 coloured shadows: cloth shadows lean cool violet, skin shadows lean warm rose (anime cel look)
  const mixCache = new Map();
  function mix(c, d, k) {
    const key = c + d + k; let v = mixCache.get(key); if (v) return v;
    try { const a = KF.hexToRgb(c), b = KF.hexToRgb(d); v = '#' + ((1 << 24) | (Math.round(a[0] + (b[0] - a[0]) * k) << 16) | (Math.round(a[1] + (b[1] - a[1]) * k) << 8) | Math.round(a[2] + (b[2] - a[2]) * k)).toString(16).slice(1); } catch (e) { v = c; }
    if (v.indexOf('NaN') >= 0) v = c;
    mixCache.set(key, v); return v;
  }
  const cool = (c) => mix(c, '#2a1d5a', 0.3), warm = (c) => mix(c, '#a8243e', 0.24);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  let T36 = 0; // current anim tick (per-spike hair sway)
  KF.RENDER_VERSION = '3.8'; // v3.8 '90s TV cel': flat base + one hard shadow, heavier ink, angular faces

  // per-fighter extra detail on top of KF.LOOK (render2): limb decorations and head proportion
  const L35 = (KF.LOOK35 = {
    kaizen: { head: 0.96, foreWrap: null, abs: 0, sidelock: 0, bootStyle: 'gi38', trim: 'accent', mala: 0 },
    sora: { head: 1.03, shinWrap: '#e9f6f7', sidelock: 1, bootStyle: 'light', lash: 1, wristRibbon: 1 },
    brakk: { head: 0.95, hornK: 1.3, knuckles: 1, rivets: 1, traps: 1, bootStyle: 'heavy', abs: 1, chain: 1 },
    nyra: { head: 1.03, sidelock: 1, beads: 1, bootStyle: 'slipper', robeTrim: 1, lash: 1, orb: 1 },
    kiro: { head: 1.0, zip: 1, cuffs: 1, bootStyle: 'sneaker', bolt: 1, coatTails: 1 },
    vela: { head: 1.02, sidelock: 1, thighBoot: 1, bootStyle: 'heel', panels: 1, lash: 1, moonCharm: 1, choker: 1 },
    zerath: { head: 0.93, hornK: 1.15, armPlates: 1, shinPlates: 1, traps: 1, bootStyle: 'heavy', gems: 1, cape: 1 },
    mira: { head: 1.02, sidelock: 1, armPlates: 1, shinPlates: 1, bootStyle: 'greave', lash: 1, trim: 'belt', tabard: 1 },
    juno: { head: 0.95, mechArm: 1, foreWrap: '#d9d2c2', traps: 1, bootStyle: 'heavy', lash: 1, steam: 1, pouch: 1 },
  });
  L35.colossus = L35.zerath;
  const LOOK0 = { bangs: [], gi: 1, belt: 'knot', beltTails: 0, bootCuff: 1, muscle: 1, glove: null, bodyLines: '' };

  // ---------------- geometry ----------------
  function seg(ctx, pts, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); }
  function curve(ctx, a, c, b, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]); ctx.stroke(); }
  function frame(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 0.001, u = [dx / len, dy / len];
    let n = [-u[1], u[0]], flip = false;
    if (-n[1] * 0.8 + n[0] * 0.6 < 0) { n = [-n[0], -n[1]]; flip = true; }
    return { u, n, len, flip };
  }
  function tubePath(ctx, a, b, wa, wb, bulge, bt, skew) {
    const F = frame(a, b), { u, n, len } = F;
    const m = [a[0] + u[0] * len * bt, a[1] + u[1] * len * bt];
    const wm = wa + (wb - wa) * bt + bulge;
    const cL = (wm - (wa + wb) * 0.25) * (1 + (skew || 0));
    const cR = (wm - (wa + wb) * 0.25) * (1 - (skew || 0));
    const an = Math.atan2(n[1], n[0]), acw = !F.flip;
    ctx.beginPath();
    ctx.moveTo(a[0] + n[0] * wa / 2, a[1] + n[1] * wa / 2);
    ctx.quadraticCurveTo(m[0] + n[0] * cL, m[1] + n[1] * cL, b[0] + n[0] * wb / 2, b[1] + n[1] * wb / 2);
    ctx.arc(b[0], b[1], wb / 2, an, an + Math.PI, acw);
    ctx.quadraticCurveTo(m[0] - n[0] * cR, m[1] - n[1] * cR, a[0] - n[0] * wa / 2, a[1] - n[1] * wa / 2);
    ctx.arc(a[0], a[1], wa / 2, an + Math.PI, an + TAU, acw);
    ctx.closePath();
    return { F, m, cL, cR };
  }
  function tubeSub(ctx, a, b, wa, wb, bulge, bt, skew) {
    const F = frame(a, b), { u, n, len } = F;
    const m = [a[0] + u[0] * len * bt, a[1] + u[1] * len * bt];
    const wm = wa + (wb - wa) * bt + bulge;
    const cL = (wm - (wa + wb) * 0.25) * (1 + (skew || 0)), cR = (wm - (wa + wb) * 0.25) * (1 - (skew || 0));
    const an = Math.atan2(n[1], n[0]), acw = !F.flip;
    ctx.moveTo(a[0] + n[0] * wa / 2, a[1] + n[1] * wa / 2);
    ctx.quadraticCurveTo(m[0] + n[0] * cL, m[1] + n[1] * cL, b[0] + n[0] * wb / 2, b[1] + n[1] * wb / 2);
    ctx.arc(b[0], b[1], wb / 2, an, an + Math.PI, acw);
    ctx.quadraticCurveTo(m[0] - n[0] * cR, m[1] - n[1] * cR, a[0] - n[0] * wa / 2, a[1] - n[1] * wa / 2);
    ctx.arc(a[0], a[1], wa / 2, an + Math.PI, an + TAU, acw);
    ctx.closePath();
  }
  // a band along a tube between signed half-width fractions f0..f1 (negative = shadow side), from k0 to k1 along it
  function band(ctx, s, G, f0, f1, k0, k1) {
    const a = s.a, b = s.b, n = G.F.n, m = G.m, c0 = f0 < 0 ? G.cR : G.cL, c1 = f1 < 0 ? G.cR : G.cL;
    const P = (k, f) => { const w = (s.wa + (s.wb - s.wa) * k) / 2; return [a[0] + (b[0] - a[0]) * k + n[0] * w * f, a[1] + (b[1] - a[1]) * k + n[1] * w * f]; };
    k0 = k0 || 0; k1 = k1 == null ? 1 : k1;
    const p0 = P(k0, f0), p1 = P(k1, f0), q1 = P(k1, f1), q0 = P(k0, f1);
    const mk = (k0 + k1) / 2, mm = [a[0] + (b[0] - a[0]) * mk, a[1] + (b[1] - a[1]) * mk], bow = (k1 - k0) > 0.6 ? 1 : 0.5;
    const cm0 = [m[0] * bow + mm[0] * (1 - bow) + n[0] * c0 * f0, m[1] * bow + mm[1] * (1 - bow) + n[1] * c0 * f0];
    const cm1 = [m[0] * bow + mm[0] * (1 - bow) + n[0] * c1 * f1, m[1] * bow + mm[1] * (1 - bow) + n[1] * c1 * f1];
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(cm0[0], cm0[1], p1[0], p1[1]); ctx.lineTo(q1[0], q1[1]); ctx.quadraticCurveTo(cm1[0], cm1[1], q0[0], q0[1]); ctx.closePath();
  }
  // chain of tubes as one silhouette: thick outline pass, base fill, shadow, core shadow, highlight, rim, details
  function limbChain(ctx, segs, low, rim) {
    ctx.strokeStyle = OUT; ctx.lineJoin = 'round';
    const outl = () => { ctx.beginPath(); for (const s of segs) tubeSub(ctx, s.a, s.b, s.wa, s.wb, s.bulge || 0, s.bt || 0.4, s.skew); };
    if (low !== true) { // v3.6 weighted line: a dark copy nudged to the shadow side makes the back/under edge heavier
      ctx.save(); ctx.translate(OFX, OFY); outl(); ctx.fillStyle = OUT; ctx.fill(); ctx.restore();
    }
    outl(); ctx.lineWidth = LW * (low === true ? 2.2 : 1.75); ctx.stroke();
    for (const s of segs) {
      const G = tubePath(ctx, s.a, s.b, s.wa, s.wb, s.bulge || 0, s.bt || 0.4, s.skew);
      ctx.fillStyle = s.col; // v3.8: flat cel base (no gradient)
      ctx.fill();
      const cD = PUSH ? tint(s.col, s.skin ? -0.34 : -0.44) : s.colD || tint(s.col, -0.3); ctx.fillStyle = s.skin ? warm(cD) : cool(cD); band(ctx, s, G, -1.02, PUSH ? 0.1 : -0.08); ctx.fill();
      if (low === 'back') { /* back limbs: base + shadow only (cheaper, reads as depth) */ }
      else if (!low) {
        if (PUSH && s.skin) { ctx.fillStyle = tint(s.col, 0.3); band(ctx, s, G, 0.44, 0.7, 0.22, 0.58); ctx.fill(); }
        else if (s.skin || s.metal || s.gloss > 0) { ctx.fillStyle = s.colL || tint(s.col, 0.3); band(ctx, s, G, 0.34, 0.6, 0.16, 0.74); ctx.fill(); } // v3.8: cloth stays 2-tone (no sheen); skin / armour keep one crisp light shape
        if (rim) { const ga = ctx.globalAlpha, strong = KF._rimK || 0; ctx.globalAlpha = ga * (0.7 + 0.25 * strong); ctx.fillStyle = rim; band(ctx, s, G, -0.99, -0.84 + 0.14 * strong, 0.1, 0.9); ctx.fill(); if (strong) { ctx.globalAlpha = ga * 0.55; ctx.fillStyle = '#ffffff'; band(ctx, s, G, -0.97, -0.9, 0.2, 0.75); ctx.fill(); } ctx.globalAlpha = ga; }
        if (s.cut) { // muscle separation lines
          ctx.strokeStyle = PUSH ? OUT : tint(s.col, -0.62); ctx.lineWidth = PUSH ? 1.05 : 0.78; ctx.lineJoin = 'miter'; const n = G.F.n;
          for (const [k, f, len] of s.cut) { const w = (s.wa + (s.wb - s.wa) * k) / 2, c = [s.a[0] + (s.b[0] - s.a[0]) * k + n[0] * w * f, s.a[1] + (s.b[1] - s.a[1]) * k + n[1] * w * f]; ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(c[0] + G.F.u[0] * len * 0.55 + n[0] * 1.1, c[1] + G.F.u[1] * len * 0.55 + n[1] * 1.1); ctx.lineTo(c[0] + G.F.u[0] * len, c[1] + G.F.u[1] * len); ctx.stroke(); } ctx.lineJoin = 'round';
        }
      }
      if (s.folds && !low && !PUSH) { // v3.6 fold wedges (filled cloth creases) under the fold lines
        const n = G.F.n, u = G.F.u; ctx.fillStyle = cool(tint(s.col, -0.36)); ctx.beginPath();
        for (const k of s.folds) { const c = [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k], w = (s.wa + (s.wb - s.wa) * k) * 0.5;
          ctx.moveTo(c[0] - n[0] * w, c[1] - n[1] * w); ctx.quadraticCurveTo(c[0] + u[0] * 1.2 - n[0] * w * 0.2, c[1] + u[1] * 1.2 - n[1] * w * 0.2, c[0] + n[0] * w * 0.45 + u[0] * 0.4, c[1] + n[1] * w * 0.45 + u[1] * 0.4); ctx.lineTo(c[0] - n[0] * w * 0.3 + u[0] * 2.4, c[1] - n[1] * w * 0.3 + u[1] * 2.4); ctx.closePath(); }
        ctx.fill();
      }
      if (s.folds) {
        ctx.strokeStyle = PUSH ? OUT : tint(s.col, -0.45); ctx.lineWidth = PUSH ? 0.95 : 0.65; const n = G.F.n, u = G.F.u;
        for (const k of s.folds) {
          const c = [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k], w = (s.wa + (s.wb - s.wa) * k) * 0.45;
          ctx.beginPath(); ctx.moveTo(c[0] - n[0] * w, c[1] - n[1] * w); ctx.quadraticCurveTo(c[0] + u[0] * 2, c[1] + u[1] * 2, c[0] + n[0] * w * 0.35, c[1] + n[1] * w * 0.35); ctx.stroke();
          if (low !== true && !PUSH) { ctx.beginPath(); ctx.moveTo(c[0] - n[0] * w * 0.9 + u[0] * 2.6, c[1] - n[1] * w * 0.9 + u[1] * 2.6); ctx.lineTo(c[0] - n[0] * w * 0.3 + u[0] * 3.4, c[1] - n[1] * w * 0.3 + u[1] * 3.4); ctx.stroke(); }
        }
      }
      if (s.wraps && low !== true) { // bandage / wrap stripes
        const n = G.F.n, u = G.F.u; ctx.lineCap = 'butt';
        for (let k = s.wraps[0]; k <= s.wraps[1] + 1e-6; k += 0.14) {
          const w = (s.wa + (s.wb - s.wa) * k) / 2, c = [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k];
          ctx.strokeStyle = tint(s.wrapCol, -0.35); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(c[0] - n[0] * w + u[0] * 0.9, c[1] - n[1] * w + u[1] * 0.9); ctx.lineTo(c[0] + n[0] * w - u[0] * 0.9, c[1] + n[1] * w - u[1] * 0.9); ctx.stroke();
        }
        ctx.lineCap = 'round';
      }
      if (s.band) {
        const k = s.band[0], c = [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k], w = (s.wa + (s.wb - s.wa) * k) * 0.5 + 0.35, n = G.F.n, u = G.F.u, bw = s.band[2] || 1.6;
        ctx.lineCap = 'butt'; ctx.strokeStyle = OUT; ctx.lineWidth = bw + 1.2;
        ctx.beginPath(); ctx.moveTo(c[0] - n[0] * w, c[1] - n[1] * w); ctx.lineTo(c[0] + n[0] * w, c[1] + n[1] * w); ctx.stroke();
        ctx.strokeStyle = s.band[1]; ctx.lineWidth = bw;
        ctx.beginPath(); ctx.moveTo(c[0] - n[0] * (w - 0.5), c[1] - n[1] * (w - 0.5)); ctx.lineTo(c[0] + n[0] * (w - 0.5), c[1] + n[1] * (w - 0.5)); ctx.stroke();
        if (low !== true) {
          ctx.strokeStyle = tint(s.band[1], -0.35); ctx.lineWidth = bw * 0.45; ctx.beginPath(); ctx.moveTo(c[0] - n[0] * (w - 0.5) + u[0] * bw * 0.25, c[1] - n[1] * (w - 0.5) + u[1] * bw * 0.25); ctx.lineTo(c[0] - n[0] * 0.2 + u[0] * bw * 0.25, c[1] - n[1] * 0.2 + u[1] * bw * 0.25); ctx.stroke();
          ctx.strokeStyle = tint(s.band[1], 0.4); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(c[0] + n[0] * (w - 1) - u[0] * bw * 0.3, c[1] + n[1] * (w - 1) - u[1] * bw * 0.3); ctx.lineTo(c[0] + n[0] * 0.6 - u[0] * bw * 0.3, c[1] + n[1] * 0.6 - u[1] * bw * 0.3); ctx.stroke();
        }
        ctx.lineCap = 'round';
      }
    }
  }
  // armour plate over part of a segment
  function plate(ctx, a, b, k0, k1, w, col, low, gem) {
    const F = frame(a, b), { u, n } = F, P = (k, f) => [a[0] + (b[0] - a[0]) * k + n[0] * w * f, a[1] + (b[1] - a[1]) * k + n[1] * w * f];
    const p = [P(k0, 0.62), P(k1, 0.55), P(k1, -0.6), P(k0, -0.7)], mid = P((k0 + k1) / 2, 0.9);
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); ctx.quadraticCurveTo(mid[0], mid[1], p[1][0], p[1][1]); ctx.lineTo(p[2][0], p[2][1]); ctx.lineTo(p[3][0], p[3][1]); ctx.closePath();
    ctx.lineWidth = LW * 1.6; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
    if (!low) {
      const q = P((k0 + k1) / 2, -0.2);
      ctx.fillStyle = tint(col, -0.32); ctx.beginPath(); ctx.moveTo(p[3][0], p[3][1]); ctx.lineTo(p[2][0], p[2][1]); ctx.lineTo(q[0] + u[0] * 2, q[1] + u[1] * 2); ctx.closePath(); ctx.fill();
      const h0 = P(k0 + 0.08, 0.35), h1 = P(k1 - 0.1, 0.32); seg(ctx, [h0[0], h0[1], h1[0], h1[1]], 0.7, tint(col, 0.55));
    }
    if (gem) { const c = P((k0 + k1) / 2, 0.05); ctx.fillStyle = gem; ctx.beginPath(); ctx.arc(c[0], c[1], Math.max(0.9, w * 0.22), 0, TAU); ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = OUT; ctx.stroke(); if (!low) { ctx.fillStyle = '#fff'; ctx.fillRect(c[0] - 0.5, c[1] - 0.6, 0.6, 0.6); } }
  }
  function shape(ctx, pts, fill, lw) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); if (lw !== 0) { ctx.lineWidth = lw || LW; ctx.strokeStyle = OUT; ctx.stroke(); }
  }
  // soft ambient-occlusion blob where parts meet (radial gradient, skipped on low detail)
  function ao(ctx, x, y, rx, ry, a, rot) {
    if (KF.CEL38 !== false) return; // v3.8 cel look: no soft occlusion blobs
    // three stacked flat ellipses approximate the soft falloff (much cheaper than a radial gradient on phones)
    const ga = ctx.globalAlpha; ctx.fillStyle = '#0c0414';
    ctx.globalAlpha = ga * a * 0.34; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.72, ry * 0.72, rot || 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.44, ry * 0.44, rot || 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga;
  }
  function blob(ctx, pts, fill, lw) { // smooth closed shape through midpoints
    const n = pts.length / 2; ctx.beginPath();
    ctx.moveTo((pts[0] + pts[2]) / 2, (pts[1] + pts[3]) / 2);
    for (let i = 1; i <= n; i++) { const j = (i % n) * 2, k = ((i + 1) % n) * 2; ctx.quadraticCurveTo(pts[j], pts[j + 1], (pts[j] + pts[k]) / 2, (pts[j + 1] + pts[k + 1]) / 2); }
    ctx.closePath(); if (lw !== 0) { ctx.lineWidth = lw || LW; ctx.strokeStyle = OUT; ctx.stroke(); } ctx.fillStyle = fill; ctx.fill();
  }
  // swinging cloth / hair strand with tapered smooth edges; wind bends it (secondary motion)
  function strand(ctx, x, y, t, len, col, w0, phase, droop, dirx, n, wind, low) {
    n = n || 7; const pts = [x, y]; const wx = wind ? wind[0] : 0, wy = wind ? wind[1] : 0;
    for (let i = 1; i <= n; i++) { const k = i / n; pts.push(x + (dirx || -1) * i * len / n + wx * k * k * len * 0.5, y + i * droop + Math.sin(t * 0.22 - i * 0.9 + phase) * 2.3 * k + wy * k * k * len * 0.5); }
    const L = [], R = [];
    for (let i = 0; i <= n; i++) {
      const x0 = pts[i * 2], y0 = pts[i * 2 + 1], j = Math.min(n, i + 1), jj = Math.max(0, i - 1);
      const dx = pts[j * 2] - pts[jj * 2], dy = pts[j * 2 + 1] - pts[jj * 2 + 1], d = Math.hypot(dx, dy) || 1;
      const w = w0 * (1 - 0.6 * (i / n)) / 2;
      L.push(x0 - dy / d * w, y0 + dx / d * w); R.push(x0 + dy / d * w, y0 - dx / d * w);
    }
    ctx.beginPath(); ctx.moveTo(L[0], L[1]);
    for (let i = 2; i < L.length - 2; i += 2) ctx.quadraticCurveTo(L[i], L[i + 1], (L[i] + L[i + 2]) / 2, (L[i + 1] + L[i + 3]) / 2);
    ctx.lineTo(L[L.length - 2], L[L.length - 1]);
    const ex = pts[pts.length - 2], ey = pts[pts.length - 1], px = pts[pts.length - 4], py = pts[pts.length - 3];
    ctx.lineTo(ex + (ex - px) * 0.5, ey + (ey - py) * 0.5); ctx.lineTo(R[R.length - 2], R[R.length - 1]);
    for (let i = R.length - 4; i >= 2; i -= 2) ctx.quadraticCurveTo(R[i], R[i + 1], (R[i] + R[i - 2]) / 2, (R[i + 1] + R[i - 1]) / 2);
    ctx.lineTo(R[0], R[1]); ctx.closePath();
    ctx.lineWidth = PUSH ? 1.6 : 1.2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
    if (!low && !PUSH) {
      ctx.strokeStyle = tint(col, -0.32); ctx.lineWidth = w0 * 0.22; ctx.beginPath(); ctx.moveTo((R[0] * 3 + pts[0]) / 4, (R[1] * 3 + pts[1]) / 4); for (let i = 2; i < R.length - 2; i += 2) ctx.lineTo((R[i] * 3 + pts[i]) / 4, (R[i + 1] * 3 + pts[i + 1]) / 4); ctx.stroke();
      ctx.strokeStyle = tint(col, 0.35); ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(pts[2], pts[3] - w0 * 0.15); for (let i = 4; i < pts.length - 4; i += 2) ctx.lineTo(pts[i], pts[i + 1] - w0 * 0.15); ctx.stroke();
    }
    return pts;
  }

  // ---------------- hair ----------------
  function goldTier(def, form) { const fm = def.forms && def.forms[form]; return (fm && fm.gold) || 0; }
  function spikesFor(def, form) {
    const g = goldTier(def, form), base = def.hair || [];
    const k = ((def.baseId || def.id) === 'kaizen' ? 1 + Math.min(form, 3) * 0.035 : 1 + (form > 0 ? 0.05 : 0)) * 1.2;
    if (!g) return { sp: base, grow: k * 1.07 };
    const up = g === 3 ? 0.22 : g === 2 ? 0.42 : 0.36, grow = (g === 3 ? 1.12 : g === 2 ? 1.3 : 1.22) * 1.07 * 1.2;
    const sp = base.map(([a, hw, tx, ty]) => {
      const L = Math.hypot(tx, ty) || 1; let vx = tx / L, vy = ty / L;
      vx = vx * (1 - up); vy = vy * (1 - up) - up; const l2 = Math.hypot(vx, vy) || 1;
      return [a, hw * 1.08, vx / l2 * L, vy / l2 * L];
    });
    return { sp, grow };
  }
  // wind: [x, y] in head-radius units, applied at the tip in proportion to how far the tip reaches
  function spikeGeo(s, r, grow, rot, scale, wind, i) {
    const a = (s[0] + (rot || 0)) * D2R, hw = s[1] * D2R, sc = scale || 1;
    const b1 = [Math.cos(a + hw) * r * 0.97, Math.sin(a + hw) * r * 0.97], b2 = [Math.cos(a - hw) * r * 0.97, Math.sin(a - hw) * r * 0.97];
    let tip = [s[2] * r * grow * sc, s[3] * r * grow * sc];
    if (wind) { const reach = Math.hypot(tip[0], tip[1]) / r, wob = 1 + 0.25 * Math.sin((i || 0) * 1.7), sw = Math.sin(T36 * 0.11 + (i || 0) * 1.9) * 0.07 * reach; tip = [tip[0] + wind[0] * r * reach * 0.5 * wob - tip[1] * sw, tip[1] + wind[1] * r * reach * 0.5 * wob + tip[0] * sw]; }
    const ox = tip[0] - (b1[0] + b2[0]) / 2, oy = tip[1] - (b1[1] + b2[1]) / 2, L = Math.hypot(ox, oy) || 1, nx = -oy / L, ny = ox / L;
    return { b1, b2, tip, nx, ny, L };
  }
  function spikePath(ctx, s, r, grow, rot, scale, wind, i) {
    const G = spikeGeo(s, r, grow, rot, scale, wind, i), { b1, b2, tip, nx, ny, L } = G;
    const c1 = [(b1[0] + tip[0]) / 2, (b1[1] + tip[1]) / 2], c2 = [(b2[0] + tip[0]) / 2, (b2[1] + tip[1]) / 2], bend = L * 0.13;
    ctx.moveTo(b1[0], b1[1]);
    ctx.quadraticCurveTo(c1[0] - nx * bend * 0.35, c1[1] - ny * bend * 0.35, tip[0], tip[1]);
    ctx.quadraticCurveTo(c2[0] - nx * bend, c2[1] - ny * bend, b2[0], b2[1]);
    return G;
  }
  const mid2 = (G) => [(G.b1[0] + G.b2[0]) / 2, (G.b1[1] + G.b2[1]) / 2];
  function drawHair(ctx, def, r, pal, form, t, low, wind) {
    const { sp, grow } = spikesFor(def, form), cap = def.hairCap !== false, g = goldTier(def, form);
    const H = pal.hair, HD = pal.hairD, HL = pal.hairL, HDD = tint(pal.hair, -0.5);
    const w2 = [wind[0] * 0.7, wind[1] * 0.7];
    // back layer between the main spikes (darker) for volume
    if (cap && sp.length > 2) {
      ctx.beginPath(); for (let i = 0; i < sp.length - 1; i++) { const a = sp[i], b = sp[i + 1]; spikePath(ctx, [(a[0] + b[0]) / 2 - 4, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 * 0.8, (a[3] + b[3]) / 2 * 0.8], r, grow * 0.85, 0, 1, w2, i + 3); }
      ctx.lineWidth = LW * 1.6; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = HD; ctx.fill();
      
    }
    ctx.beginPath();
    if (cap) { ctx.moveTo(Math.cos(-0.25) * r, Math.sin(-0.25) * r); ctx.arc(0, 0, r * 1.03, -0.25, sp.length ? sp[sp.length - 1][0] * D2R : -3.3, true); const hi = def.hairInner || [-0.15, -0.05]; ctx.lineTo(hi[0] * r, hi[1] * r); ctx.closePath(); }
    const geo = [];
    for (let i = 0; i < sp.length; i++) geo.push(spikePath(ctx, sp[i], r, grow, 0, 1, wind, i));
    if (cap && sp.length >= 3) for (let i = 0; i < sp.length - 1; i++) { // v3.6: smaller in-between spikes for volume
      const a = sp[i], b = sp[i + 1]; geo.push(spikePath(ctx, [(a[0] + b[0]) / 2 + 2, Math.min(a[1], b[1]) * 0.62, (a[2] + b[2]) / 2 * 0.78, (a[3] + b[3]) / 2 * 0.78], r, grow, 0, 1, wind, i + 7));
    }
    ctx.lineWidth = LW * 2.2; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = H;
    ctx.fill();
    ctx.save(); ctx.clip();
    const HS = PUSH ? (g ? mix(H, '#c25a06', 0.5) : cool(tint(H, -0.36))) : HD;
    ctx.fillStyle = HS; ctx.beginPath(); if (PUSH) ctx.ellipse(-r * 0.75, r * 0.3, r * 1.6, r * 1.0, 0.55, 0, TAU); else ctx.ellipse(-r * 0.6, r * 0.42, r * 1.25, r * 0.85, 0.5, 0, TAU); ctx.fill();
    const nMain = sp.length;
    if (!low && PUSH) { // v3.8 Kaizen: one hard shadow side per spike + one sharp light wedge on alternate spikes
      ctx.fillStyle = HS; ctx.beginPath();
      for (let i = 0; i < geo.length; i++) { const G = geo[i], bm = mid2(G), tp = G.tip; ctx.moveTo(G.b2[0], G.b2[1]); ctx.lineTo(bm[0] + (tp[0] - bm[0]) * 0.55 + G.nx * G.L * 0.02, bm[1] + (tp[1] - bm[1]) * 0.55 + G.ny * G.L * 0.02); ctx.lineTo(tp[0], tp[1]); ctx.closePath(); }
      ctx.fill();
      ctx.fillStyle = g ? '#fffbe6' : '#ffffff'; ctx.beginPath();
      for (let i = 0; i < nMain; i += 2) { const G = geo[i], bm = mid2(G), tp = G.tip, hw = Math.max(0.7, G.L * 0.09); const h0 = [bm[0] + (tp[0] - bm[0]) * 0.18 + G.nx * hw * 1.4, bm[1] + (tp[1] - bm[1]) * 0.18 + G.ny * hw * 1.4]; ctx.moveTo(h0[0], h0[1]); ctx.lineTo(bm[0] + (tp[0] - bm[0]) * 0.3 + G.nx * hw * 2.6, bm[1] + (tp[1] - bm[1]) * 0.3 + G.ny * hw * 2.6); ctx.lineTo(bm[0] + (tp[0] - bm[0]) * 0.66 + G.nx * hw * 0.9, bm[1] + (tp[1] - bm[1]) * 0.66 + G.ny * hw * 0.9); ctx.closePath(); }
      ctx.fill();
      if (KF._rim) { ctx.strokeStyle = KF._rim; ctx.globalAlpha *= 0.8; ctx.lineWidth = r * 0.12; ctx.beginPath(); ctx.arc(0, 0, r * 1.0, 2.75, 3.9); ctx.stroke(); ctx.globalAlpha /= 0.8; }
    } else if (!low) {
      ctx.fillStyle = HD; ctx.beginPath();
      for (let i = 0; i < geo.length; i++) {
        const G = geo[i], bm = mid2(G), tp = G.tip;
        ctx.moveTo(G.b2[0], G.b2[1]); ctx.quadraticCurveTo((bm[0] + tp[0]) / 2 - G.nx * G.L * 0.02, (bm[1] + tp[1]) / 2 - G.ny * G.L * 0.02, tp[0], tp[1]); ctx.quadraticCurveTo((G.b2[0] + tp[0]) / 2 - G.nx * G.L * 0.13, (G.b2[1] + tp[1]) / 2 - G.ny * G.L * 0.13, G.b2[0], G.b2[1]);
      }
      ctx.fill();
      ctx.fillStyle = tint(H, 0.42); ctx.beginPath();
      for (let i = 0; i < geo.length; i++) {
        const G = geo[i], bm = mid2(G), tp = G.tip;
        const h0 = [bm[0] + (tp[0] - bm[0]) * 0.22, bm[1] + (tp[1] - bm[1]) * 0.22], h1 = [bm[0] + (tp[0] - bm[0]) * 0.7, bm[1] + (tp[1] - bm[1]) * 0.7], hw = Math.max(0.5, G.L * 0.07);
        ctx.moveTo(h0[0] + G.nx * hw * 1.6, h0[1] + G.ny * hw * 1.6); ctx.quadraticCurveTo((h0[0] + h1[0]) / 2 + G.nx * hw * 2.4, (h0[1] + h1[1]) / 2 + G.ny * hw * 2.4, h1[0] + G.nx * hw * 0.6, h1[1] + G.ny * hw * 0.6); ctx.quadraticCurveTo((h0[0] + h1[0]) / 2 + G.nx * hw * 0.9, (h0[1] + h1[1]) / 2 + G.ny * hw * 0.9, h0[0] + G.nx * hw * 0.4, h0[1] + G.ny * hw * 0.4); ctx.closePath();
      }
      ctx.fill();
      if (KF._rim) { ctx.strokeStyle = KF._rim; ctx.globalAlpha *= 0.8; ctx.lineWidth = r * 0.12; ctx.beginPath(); ctx.arc(0, 0, r * 1.0, 2.75, 3.9); ctx.stroke(); ctx.globalAlpha /= 0.8; }
    }
    ctx.restore();
    ctx.lineWidth = 0.75; ctx.strokeStyle = OUT; ctx.stroke();
    if (!low && !PUSH) {
      ctx.strokeStyle = HD; ctx.lineWidth = 0.45; ctx.beginPath();
      for (const G of geo) { const bm = mid2(G), tp = G.tip; ctx.moveTo(bm[0] + (tp[0] - bm[0]) * 0.05, bm[1] + (tp[1] - bm[1]) * 0.05); ctx.quadraticCurveTo(bm[0] + (tp[0] - bm[0]) * 0.3 - G.nx * 0.8, bm[1] + (tp[1] - bm[1]) * 0.3 - G.ny * 0.8, bm[0] + (tp[0] - bm[0]) * 0.5, bm[1] + (tp[1] - bm[1]) * 0.5); }
      ctx.stroke();
    }
    if (g && !low && !PUSH) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,250,210,0.6)'; ctx.lineWidth = r * 0.08;
      for (let i = 0; i < geo.length; i += 2) { const G = geo[i], bm = mid2(G), tp = G.tip; ctx.beginPath(); ctx.moveTo(bm[0], bm[1]); ctx.lineTo(bm[0] + (tp[0] - bm[0]) * 0.82, bm[1] + (tp[1] - bm[1]) * 0.82); ctx.stroke(); }
      const fl = 0.5 + 0.5 * Math.sin(t * 0.3); ctx.fillStyle = `rgba(255,255,230,${0.25 + 0.2 * fl})`;
      for (let i = 1; i < geo.length; i += 3) { const tp = geo[i].tip; ctx.beginPath(); ctx.arc(tp[0], tp[1], r * 0.18, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  }
  function drawBangs(ctx, def, r, pal, form, look, wind, low) {
    let bangs = look.bangs || [];
    const g = goldTier(def, form);
    if (g === 1 || g === 2) bangs = bangs.slice(0, 1).map((b) => [b[0], b[1], b[2] * 0.95, b[3] - 0.55]);
    else if (PUSH) bangs = []; // v3.8 Kaizen: no forelock over the brow (clean brow + eye read)
    if (!bangs.length) return;
    const w = [wind[0] * 0.4, wind[1] * 0.4];
    ctx.beginPath(); const geo = []; for (let i = 0; i < bangs.length; i++) geo.push(spikePath(ctx, bangs[i], r, 1.08, 0, 1, w, i));
    ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = pal.hair; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = pal.hairD; ctx.beginPath(); ctx.ellipse(r * 0.55, r * 0.5, r * 0.62, r * 0.32, 0.3, 0, TAU); ctx.fill();
    if (!low && PUSH) { ctx.fillStyle = g ? mix(pal.hair, '#c25a06', 0.5) : cool(tint(pal.hair, -0.36)); ctx.beginPath(); for (const G of geo) { const bm = mid2(G), tp = G.tip; ctx.moveTo(G.b2[0], G.b2[1]); ctx.lineTo(bm[0] + (tp[0] - bm[0]) * 0.5, bm[1] + (tp[1] - bm[1]) * 0.5); ctx.lineTo(tp[0], tp[1]); ctx.closePath(); } ctx.fill(); }
    else if (!low) { ctx.fillStyle = pal.hairL; for (const G of geo) { const bm = mid2(G), tp = G.tip; ctx.beginPath(); ctx.ellipse(bm[0] + (tp[0] - bm[0]) * 0.35 + G.nx * 0.5, bm[1] + (tp[1] - bm[1]) * 0.35 + G.ny * 0.5, G.L * 0.16, G.L * 0.05, Math.atan2(tp[1] - bm[1], tp[0] - bm[0]), 0, TAU); ctx.fill(); } }
    ctx.restore(); ctx.lineWidth = 0.6; ctx.strokeStyle = OUT; ctx.stroke();
  }
  function drawSidelock(ctx, r, pal, wind, low) {
    const sw = wind[0] * 0.6;
    ctx.beginPath(); ctx.moveTo(-r * 0.18, -r * 0.4); ctx.quadraticCurveTo(r * 0.12 + sw * 0.4, r * 0.45, -r * 0.08 + sw, r * 1.4); ctx.quadraticCurveTo(-r * 0.22 + sw * 0.5, r * 0.65, -r * 0.55, -r * 0.25); ctx.closePath();
    ctx.lineWidth = LW * 1.7; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = pal.hair; ctx.fill();
    if (!low) { ctx.fillStyle = pal.hairD; ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.15); ctx.quadraticCurveTo(-r * 0.2 + sw * 0.5, r * 0.65, -r * 0.08 + sw, r * 1.4); ctx.quadraticCurveTo(-r * 0.28, r * 0.55, -r * 0.52, -r * 0.2); ctx.fill(); seg(ctx, [-r * 0.2, -r * 0.15, -r * 0.05 + sw * 0.3, r * 0.55], 0.6, pal.hairL); }
  }
  function drawMane(ctx, def, r, pal, neck, hc, hip, t, sway, low) {
    const pts = [hc[0] - r * 0.4, hc[1] - r * 0.9], n = 7;
    for (let i = 0; i <= n; i++) {
      const k = i / n, y = hc[1] - r * 0.6 + (hip[1] + 6 - hc[1] + r * 0.6) * k, wv = Math.sin(t * 0.1 + k * 3) * 1.5 + sway * k;
      pts.push(hc[0] - r * (1.4 + k * 1.1) + wv - (i % 2 ? 4.5 : 0), y);
    }
    pts.push(hip[0] - 4 + sway, hip[1] + 4, neck[0] - 3, neck[1] + 2, hc[0] - r * 0.2, hc[1] + r * 0.4);
    shape(ctx, pts, PUSH ? mix(pal.hair, '#c25a06', 0.42) : pal.hairD, LW * 1.6);
    if (!low) { ctx.save(); ctx.globalAlpha *= 0.8; seg(ctx, [hc[0] - r * 1.2, hc[1], neck[0] - 7 + sway * 0.4, neck[1] + 6, hip[0] - 9 + sway, hip[1] - 2], 1.3, pal.hairL); ctx.restore(); }
  }

  // ---------------- face ----------------
  function moodOf(f, p) {
    const st = f.state;
    if (st === 'ko' || (st === 'down' && f.hp != null && f.hp <= 0)) return 'ko';
    if (st === 'hit' || st === 'launch' || st === 'grabbed' || st === 'down') return 'hurt';
    if (st === 'charge' || st === 'transform' || st === 'burst' || st === 'super' || p.mouth > 0.5) return 'shout';
    if (st === 'win') return 'win';
    if (st === 'attack' || st === 'blast' || st === 'beam' || st === 'rush' || st === 'special' || st === 'cine' || st === 'grab' || st === 'sdash' || st === 'dash') return 'attack';
    if (st === 'block') return 'block';
    return 'idle';
  }
  function drawHead(ctx, f, def, r, pal, p, look, low, t, l35, mood) {
    const g = goldTier(def, f.form), skin = pal.skin, skinD = pal.skinD, fem = !!(def.build && def.build.female);
    const jaw = fem ? 0.94 : PUSH ? 1.12 : 1.06;
    const path = PUSH ? () => { // v3.8 Kaizen: squared 90s shonen jaw (straight planes, chin corner)
      ctx.beginPath(); ctx.moveTo(r * 0.9, -r * 0.42); ctx.arc(0, 0, r, -0.44, 2.3, true);
      ctx.lineTo(-r * 0.12, r * 1.02 * jaw); ctx.lineTo(r * 0.36, r * 1.24 * jaw); ctx.lineTo(r * 0.74, r * 1.2 * jaw); ctx.lineTo(r * 1.0, r * 0.74);
      ctx.lineTo(r * 1.15, r * 0.48); ctx.lineTo(r * 1.0, r * 0.34); ctx.lineTo(r * 1.05, r * 0.02); ctx.closePath();
    } : () => {
      ctx.beginPath();
      ctx.moveTo(r * 0.9, -r * 0.42);
      ctx.arc(0, 0, r, -0.44, 2.3, true);
      ctx.quadraticCurveTo(-r * 0.22, r * 1.05 * jaw, r * 0.14, r * 1.16 * jaw);
      ctx.quadraticCurveTo(r * 0.44, r * 1.34 * jaw, r * 0.7, r * 1.2 * jaw);
      ctx.quadraticCurveTo(r * 0.95, r * 0.98, r * 1.0, r * 0.66);
      ctx.lineTo(r * 1.14, r * 0.47); ctx.lineTo(r * 1.0, r * 0.34);
      ctx.quadraticCurveTo(r * 1.05, r * 0.05, r * 0.9, -r * 0.42);
      ctx.closePath();
    };
    if (!low) { ctx.save(); ctx.translate(PUSH ? OFX * 1.05 : -0.95, PUSH ? OFY * 0.95 : 0.8); path(); ctx.fillStyle = OUT; ctx.fill(); ctx.restore(); }
    path(); ctx.lineWidth = LW * (low ? 2.2 : 1.75); ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = skin; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = warm(skinD);
    ctx.beginPath(); ctx.moveTo(-r * 1.1, r * 0.15); ctx.quadraticCurveTo(-r * 0.15, r * 0.5, r * 0.32, r * 0.8); ctx.quadraticCurveTo(r * 0.55, r * 1.0, r * 0.42, r * 1.5); ctx.lineTo(-r * 1.2, r * 1.5); ctx.fill();
    if (!low) {
      // v3.8: hard jagged hair shadow across the forehead (opaque, 2-tone) + hatch blush
      ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 1.3); ctx.lineTo(r * 1.2, -r * 1.3); ctx.lineTo(r * 1.15, -r * 0.3);
      for (let i = 0; i <= 6; i++) { const x = r * (1.05 - i * 0.2); ctx.lineTo(x, PUSH ? (i % 2 ? -r * 0.52 : -r * 0.38) : i % 2 ? -r * 0.3 : -r * 0.1); }
      ctx.closePath(); ctx.fill();
      if (fem || mood === 'hurt' || mood === 'shout') { seg(ctx, [r * 0.44, r * 0.72, r * 0.52, r * 0.6], 0.5, '#d2475a'); seg(ctx, [r * 0.56, r * 0.72, r * 0.64, r * 0.6], 0.5, '#d2475a'); seg(ctx, [r * 0.68, r * 0.72, r * 0.76, r * 0.6], 0.5, '#d2475a'); }
      if (KF._rim) { ctx.strokeStyle = KF._rim; ctx.globalAlpha *= 0.8; ctx.lineWidth = r * 0.14; ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 1.9, 3.35); ctx.stroke(); ctx.globalAlpha /= 0.8; }
    }
    ctx.restore();
    path(); ctx.lineWidth = 0.65; ctx.strokeStyle = OUT; ctx.stroke();
    if (!fem && !low) curve(ctx, [r * 0.18, r * 0.95], [r * 0.4, r * 0.9], [r * 0.52, r * 0.62], PUSH ? 0.75 : 0.5, PUSH ? OUT : tint(skin, -0.45));
    ctx.beginPath(); ctx.ellipse(-r * 0.3, r * 0.36, r * 0.15, r * 0.23, 0.15, 0, TAU); ctx.fillStyle = skinD; ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.strokeStyle = tint(skin, -0.5); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.arc(-r * 0.28, r * 0.38, r * 0.07, -1.2, 1.6); ctx.stroke();

    // ---- v3.6 nose + cheek shading ----
    if (!low && !PUSH) {
      ctx.fillStyle = tint(skin, -0.28); ctx.beginPath(); ctx.moveTo(r * 1.02, r * 0.28); ctx.quadraticCurveTo(r * 1.13, r * 0.48, r * 1.0, r * 0.56); ctx.lineTo(r * 0.9, r * 0.53); ctx.quadraticCurveTo(r * 0.98, r * 0.42, r * 0.94, r * 0.3); ctx.closePath(); ctx.fill();
      if (!fem) curve(ctx, [r * 0.38, r * 0.5], [r * 0.48, r * 0.64], [r * 0.46, r * 0.78], 0.45, tint(skin, -0.36));
    }
    if (PUSH) seg(ctx, [r * 1.06, r * 0.36, r * 1.13, r * 0.5, r * 1.0, r * 0.53], 0.75, OUT); else curve(ctx, [r * 1.07, r * 0.44], [r * 1.1, r * 0.52], [r * 0.97, r * 0.55], 0.65, tint(skin, -0.55));
    // ---- v3.6 anime eye: big lidded shape, gradient iris, limbal ring, pupil, two catchlights ----
    const ex = r * 0.6, ey = r * 0.2, ew = r * (fem ? 0.44 : PUSH ? 0.44 : 0.41);
    const blink = mood === 'idle' && ((t + (def.idx || 0) * 37) % 200) < 6;
    const eyeCol = g ? '#2ee6c8' : pal.eye;
    const eh = r * (mood === 'shout' ? 0.4 : mood === 'attack' ? 0.3 : mood === 'win' ? 0.3 : 0.36) * (fem ? 1.06 : 0.84);
    if (mood === 'ko') {
      ctx.strokeStyle = OUT; ctx.lineWidth = 0.75; ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const a = i * 0.6, rr = r * 0.03 + i * r * 0.0125; const x = ex + Math.cos(a) * rr, y = ey + Math.sin(a) * rr * 0.9; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    } else if (mood === 'hurt') {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      seg(ctx, [ex - ew * 0.95, ey - r * 0.2, ex + ew * 0.55, ey + r * 0.0, ex - ew * 0.75, ey + r * 0.22], 1.35, OUT);
      seg(ctx, [ex + ew * 0.6, ey - r * 0.04, ex + ew * 1.05, ey - r * 0.12], 0.75, OUT);
      if (!low) seg(ctx, [ex - ew * 0.5, ey + r * 0.32, ex + ew * 0.4, ey + r * 0.3], 0.5, tint(skin, -0.4));
    } else if (blink) {
      ctx.beginPath(); ctx.moveTo(ex - ew * 1.12, ey + eh * 0.2); ctx.quadraticCurveTo(ex, ey + eh * 0.75, ex + ew * 1.02, ey + eh * 0.05); ctx.lineWidth = 1.3; ctx.strokeStyle = OUT; ctx.stroke();
      if (l35.lash) seg(ctx, [ex - ew * 1.05, ey + eh * 0.22, ex - ew * 1.38, ey - eh * 0.05], 0.8, OUT);
    } else {
      const top = mood === 'attack' ? 0.9 : mood === 'win' ? 1.05 : 1.45; // lowered upper lid when fierce
      const eyePath = () => { ctx.beginPath(); if (fem) { ctx.moveTo(ex - ew, ey - eh * 0.05); ctx.quadraticCurveTo(ex - ew * 0.1, ey - eh * top, ex + ew, ey - eh * 0.42); ctx.quadraticCurveTo(ex + ew * 0.78, ey + eh * 1.15, ex - ew * 0.15, ey + eh * 0.98); ctx.quadraticCurveTo(ex - ew * 0.7, ey + eh * 0.82, ex - ew, ey - eh * 0.05); } else { ctx.moveTo(ex - ew, ey + eh * 0.05); ctx.lineTo(ex - ew * 0.25, ey - eh * top * 0.82); ctx.lineTo(ex + ew, ey - eh * 0.45); ctx.lineTo(ex + ew * 0.72, ey + eh * 0.82); ctx.lineTo(ex - ew * 0.3, ey + eh * 0.92); } ctx.closePath(); };
      eyePath(); ctx.fillStyle = '#fbfbff'; ctx.fill();
      ctx.save(); ctx.clip();
      const small = mood === 'shout' ? 0.7 : 1;
      const ix = ex + ew * (mood === 'shout' ? 0.22 : 0.3), iy = ey + eh * 0.16, iw = r * (fem ? 0.2 : PUSH ? 0.14 : 0.165) * small, ih = r * (fem ? 0.3 : PUSH ? 0.21 : 0.25) * small;
      if (!low) { ctx.fillStyle = '#d6d2ea'; ctx.beginPath(); ctx.ellipse(ex, ey - eh * 0.75, ew * 1.2, eh * 0.55, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = eyeCol; ctx.beginPath(); ctx.ellipse(ix, iy, iw, ih, 0, 0, TAU); ctx.fill();
      ctx.lineWidth = r * 0.04; ctx.strokeStyle = tint(eyeCol, -0.65); ctx.stroke();
      if (!low) { ctx.fillStyle = tint(eyeCol, -0.5); ctx.beginPath(); ctx.ellipse(ix, iy, iw, ih, 0, Math.PI, TAU); ctx.lineTo(ix + iw, iy + ih * 0.1); ctx.lineTo(ix - iw, iy + ih * 0.1); ctx.fill(); }
      ctx.fillStyle = OUT; ctx.beginPath(); ctx.ellipse(ix + r * 0.015, iy + r * 0.01, r * (fem ? 0.075 : 0.06) * small, r * (fem ? 0.12 : 0.095) * small, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(ix - iw * 0.35, iy - ih * 0.36, r * (fem ? 0.07 : 0.05), r * (fem ? 0.085 : 0.065), -0.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(ix + iw * 0.45, iy + ih * 0.45, r * 0.035, 0, TAU); ctx.fill();
      if (g && !low) { ctx.fillStyle = 'rgba(220,255,250,0.6)'; ctx.beginPath(); ctx.arc(ix + iw * 0.1, iy + ih * 0.15, r * 0.05, 0, TAU); ctx.fill(); }
      ctx.restore();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // upper lid: thick tapered lash line with an outer flick; thin lower lid
      ctx.beginPath();
      if (fem) { ctx.moveTo(ex - ew * 1.2, ey + eh * 0.05); ctx.quadraticCurveTo(ex - ew * 0.12, ey - eh * (top + 0.12), ex + ew * 1.08, ey - eh * 0.46);
      ctx.lineTo(ex + ew * 1.0, ey - eh * 0.26); ctx.quadraticCurveTo(ex - ew * 0.1, ey - eh * (top - 0.18), ex - ew * 1.02, ey + eh * 0.05); }
      else { ctx.moveTo(ex - ew * 1.22, ey + eh * 0.12); ctx.lineTo(ex - ew * 0.25, ey - eh * (top * 0.82 + 0.16)); ctx.lineTo(ex + ew * 1.14, ey - eh * 0.52); ctx.lineTo(ex + ew * 1.0, ey - eh * 0.22); ctx.lineTo(ex - ew * 0.25, ey - eh * (top * 0.82 - 0.2)); ctx.lineTo(ex - ew * 1.02, ey + eh * 0.12); }
      ctx.closePath();
      ctx.fillStyle = OUT; ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = OUT; ctx.stroke();
      if (l35.lash) { seg(ctx, [ex - ew * 1.05, ey - eh * 0.08, ex - ew * 1.5, ey - eh * 0.62], 1.0, OUT); seg(ctx, [ex - ew * 0.75, ey - eh * 0.62, ex - ew * 1.05, ey - eh * 1.12], 0.8, OUT); seg(ctx, [ex + ew * 0.95, ey - eh * 0.4, ex + ew * 1.25, ey - eh * 0.2], 0.75, OUT); }
      curve(ctx, [ex - ew * 0.45, ey + eh * 0.95], [ex + ew * 0.25, ey + eh * 1.08], [ex + ew * 0.78, ey + eh * 0.78], 0.6, tint(skin, -0.5));
      if (!low) curve(ctx, [ex - ew * 0.75, ey - eh * (top + 0.32)], [ex, ey - eh * (top + 0.55)], [ex + ew * 0.85, ey - eh * 0.82], 0.45, tint(skin, -0.38));
      if (!low && fem) seg(ctx, [ex - ew * 0.45, ey + eh * 0.98, ex - ew * 0.6, ey + eh * 1.2], 0.5, OUT);
    }
    // brows: per mood angle (+ = front end lowered = fierce, - = raised = pain)
    const browCol = f.flash > 0 ? '#ffffff' : PUSH ? (g ? tint(pal.hair, -0.5) : '#2a2434') : g ? tint(pal.hair, -0.25) : (def.c && def.c.brow) || OUT;
    const bAng = ({ shout: 0.24, attack: 0.2, block: 0.15, idle: 0.1, win: 0.03, hurt: -0.16, ko: -0.06 }[mood] || 0.08) + (fem || mood === 'hurt' ? 0 : PUSH ? 0.11 : 0.06);
    const by = (mood === 'shout' ? -0.04 : 0) + 0.04;
    const bw0 = fem ? 0.82 : 1;
    ctx.beginPath();
    if (fem) { ctx.moveTo(ex - ew * 1.25, ey - r * (0.4 + by)); ctx.quadraticCurveTo(ex - ew * 0.1, ey - r * (0.54 + by), ex + ew * 1.15, ey - r * (0.36 + by - bAng));
    ctx.lineTo(ex + ew * 1.1, ey - r * (0.36 + by - bAng) + r * 0.11 * bw0); ctx.quadraticCurveTo(ex, ey - r * (0.54 + by) + r * 0.15 * bw0, ex - ew * 1.18, ey - r * (0.4 + by) + r * 0.11 * bw0); }
    else { ctx.moveTo(ex - ew * 1.3, ey - r * (0.42 + by)); ctx.lineTo(ex - ew * 0.2, ey - r * (0.56 + by)); ctx.lineTo(ex + ew * 1.2, ey - r * (0.36 + by - bAng)); const bt = PUSH ? 1.45 : 1; ctx.lineTo(ex + ew * 1.08, ey - r * (0.36 + by - bAng) + r * 0.16 * bt); ctx.lineTo(ex - ew * 0.15, ey - r * (0.56 + by) + r * 0.19 * bt); ctx.lineTo(ex - ew * 1.2, ey - r * (0.42 + by) + r * 0.12 * bt); }
    ctx.closePath();
    ctx.fillStyle = browCol; ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = OUT; ctx.stroke();
    if ((mood === 'shout' || mood === 'attack') && !low) { seg(ctx, [ex + ew * 1.25, ey - r * 0.38, ex + ew * 1.42, ey - r * 0.2], 0.55, tint(skin, -0.45)); seg(ctx, [ex + ew * 1.1, ey - r * 0.56, ex + ew * 1.32, ey - r * 0.48], 0.45, tint(skin, -0.45)); }
    // ---- v3.6 mouths: lips, teeth rows, tongue, inner shading ----
    const mx = r * 0.78, my = r * 0.84;
    if (mood === 'shout' || mood === 'ko') {
      const o = mood === 'ko' ? 0.5 : 1;
      ctx.beginPath(); ctx.moveTo(r * 0.5, my - r * 0.02); ctx.quadraticCurveTo(mx, my - r * 0.1, r * 1.0, my - r * 0.1); ctx.quadraticCurveTo(r * 1.02, my + r * 0.3 * o, r * 0.78, my + r * 0.36 * o); ctx.quadraticCurveTo(r * 0.58, my + r * 0.3 * o, r * 0.5, my - r * 0.02); ctx.closePath();
      ctx.fillStyle = '#3a0812'; ctx.fill();
      ctx.save(); ctx.clip();
      if (mood === 'shout') {
        ctx.fillStyle = '#fffaf2'; ctx.beginPath(); ctx.moveTo(r * 0.5, my - r * 0.12); ctx.lineTo(r * 1.04, my - r * 0.12); ctx.lineTo(r * 1.02, my + r * 0.0); ctx.quadraticCurveTo(mx, my + r * 0.04, r * 0.52, my + r * 0.04); ctx.fill();
        ctx.fillRect(r * 0.6, my + r * 0.27, r * 0.34, r * 0.1);
        ctx.fillStyle = '#e8506a'; ctx.beginPath(); ctx.ellipse(r * 0.76, my + r * 0.3, r * 0.15, r * 0.08, 0, 0, TAU); ctx.fill();
        if (!low) { ctx.fillStyle = 'rgba(255,170,180,0.6)'; ctx.beginPath(); ctx.ellipse(r * 0.73, my + r * 0.27, r * 0.06, r * 0.025, 0, 0, TAU); ctx.fill(); }
      }
      ctx.restore();
      ctx.lineWidth = 0.9; ctx.strokeStyle = OUT; ctx.stroke();
    } else if (mood === 'attack' || mood === 'block') {
      const w0 = r * 0.56, w1 = r * 0.98, y0 = my - r * 0.04, y1 = my + r * 0.12;
      ctx.beginPath(); ctx.moveTo(w0, y0 + r * 0.03); ctx.quadraticCurveTo(mx, y0 - r * 0.04, w1, y0 - r * 0.05); ctx.lineTo(w1 - r * 0.03, y1 - r * 0.02); ctx.quadraticCurveTo(mx, y1 + r * 0.02, w0 + r * 0.05, y1); ctx.closePath();
      ctx.fillStyle = '#fbf6f0'; ctx.fill(); ctx.lineWidth = 0.65; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.lineWidth = 0.38; ctx.strokeStyle = '#8c807c'; ctx.beginPath(); ctx.moveTo(w0 + r * 0.03, (y0 + y1) / 2 + r * 0.01); ctx.lineTo(w1 - r * 0.02, (y0 + y1) / 2 - r * 0.03); for (const k of [0.33, 0.66]) { ctx.moveTo(w0 + (w1 - w0) * k, y0 - r * 0.01); ctx.lineTo(w0 + (w1 - w0) * k + r * 0.01, y1); } ctx.stroke();
      if (!low) seg(ctx, [w0 - r * 0.02, y0 + r * 0.02, w0 - r * 0.07, y0 + r * 0.08], 0.5, OUT);
    } else if (mood === 'hurt') {
      ctx.beginPath(); ctx.moveTo(r * 0.56, my + r * 0.04); ctx.quadraticCurveTo(r * 0.66, my - r * 0.06, r * 0.76, my + r * 0.02); ctx.quadraticCurveTo(r * 0.86, my - r * 0.08, r * 0.98, my - r * 0.02); ctx.quadraticCurveTo(r * 0.92, my + r * 0.16, r * 0.76, my + r * 0.14); ctx.quadraticCurveTo(r * 0.62, my + r * 0.16, r * 0.56, my + r * 0.04); ctx.closePath();
      ctx.fillStyle = '#3a0812'; ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.save(); ctx.clip(); ctx.fillStyle = '#fffaf2'; ctx.fillRect(r * 0.56, my - r * 0.1, r * 0.44, r * 0.09); ctx.restore();
    } else if (mood === 'win') {
      ctx.beginPath(); ctx.moveTo(r * 0.56, my - r * 0.06); ctx.quadraticCurveTo(mx, my + r * 0.04, r * 1.0, my - r * 0.14); ctx.quadraticCurveTo(r * 0.86, my + r * 0.2, r * 0.66, my + r * 0.08); ctx.closePath();
      ctx.fillStyle = '#3a0812'; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = '#fffaf2'; ctx.fillRect(r * 0.5, my - r * 0.2, r * 0.6, r * 0.14); ctx.restore();
      ctx.lineWidth = 0.85; ctx.strokeStyle = OUT; ctx.stroke(); seg(ctx, [r * 0.53, my - r * 0.1, r * 0.58, my - r * 0.03], 0.6, OUT);
    } else {
      curve(ctx, [r * 0.62, my + r * 0.02], [r * 0.8, my - r * 0.02], [r * 0.96, my - r * 0.04], 0.9, OUT);
      seg(ctx, [r * 0.6, my, r * 0.63, my + r * 0.05], 0.6, OUT);
      if (!low) { ctx.fillStyle = tint(skin, -0.22); ctx.beginPath(); ctx.ellipse(r * 0.8, my + r * 0.14, r * 0.1, r * 0.035, 0, 0, TAU); ctx.fill(); }
    }
    if (mood === 'hurt' && !low) { ctx.fillStyle = 'rgba(190,230,255,0.9)'; ctx.beginPath(); ctx.moveTo(-r * 0.05, -r * 0.32); ctx.quadraticCurveTo(r * 0.06, -r * 0.08, -r * 0.05, -r * 0.02); ctx.quadraticCurveTo(-r * 0.16, -r * 0.08, -r * 0.05, -r * 0.32); ctx.fill(); }
    if (g && !low && mood !== 'hurt' && mood !== 'ko') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, '#2ee6c8', ex + ew * 0.3, ey, r * 0.55, 0.6); ctx.restore(); if (f.alpha != null && f.alpha < 1) ctx.globalAlpha = f.alpha; }
    if (look._has('scar')) { if (PUSH) { const sc = tint(skin, -0.45); seg(ctx, [r * 0.36, r * 0.5, r * 0.52, r * 0.64], 0.7, sc); seg(ctx, [r * 0.52, r * 0.5, r * 0.38, r * 0.64], 0.7, sc); } else { seg(ctx, [r * 0.38, r * 0.48, r * 0.66, r * 0.72], 0.7, '#b3202a'); seg(ctx, [r * 0.62, r * 0.46, r * 0.42, r * 0.7], 0.65, '#b3202a'); } }
    if (look._has('earring')) { ctx.fillStyle = pal.belt; ctx.beginPath(); ctx.arc(-r * 0.28, r * 0.64, r * 0.1, 0, TAU); ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = OUT; ctx.stroke(); }
    if (l35.moonCharm) { ctx.fillStyle = '#e8e4ff'; ctx.beginPath(); ctx.arc(-r * 0.28, r * 0.78, r * 0.13, 0.6, 5.0); ctx.arc(-r * 0.22, r * 0.74, r * 0.1, 4.6, 1.0, true); ctx.closePath(); ctx.fill(); ctx.lineWidth = 0.45; ctx.strokeStyle = OUT; ctx.stroke(); }
  }

  // ---------------- hands & feet ----------------
  // v3.6 hands: real finger shapes. Fist = curled finger rolls + wrapped thumb; open = spread fingers + thumb.
  function capsule(ctx, x0, y0, x1, y1, w) {
    const a = Math.atan2(y1 - y0, x1 - x0), h = w / 2, nx = -Math.sin(a) * h, ny = Math.cos(a) * h;
    ctx.moveTo(x0 + nx, y0 + ny); ctx.lineTo(x1 + nx, y1 + ny); ctx.arc(x1, y1, h, a + Math.PI / 2, a - Math.PI / 2, true); ctx.lineTo(x0 - nx, y0 - ny); ctx.arc(x0, y0, h, a - Math.PI / 2, a + Math.PI / 2, true); ctx.closePath();
  }
  const FIST = [[-2.5, 1.75, 3.3], [-0.8, 1.75, 3.45], [0.92, 1.7, 3.3], [2.52, 1.55, 3.0]];
  const OPEN = [[-2.25, -0.32, 4.6], [-0.75, -0.08, 5.0], [0.75, 0.1, 4.7], [2.15, 0.3, 3.9]];
  function hand(ctx, h, col, open, ang, low, k, plates, skin) {
    ctx.save(); ctx.translate(h[0], h[1]); ctx.rotate(ang); ctx.scale(k, k);
    const sh = skin ? warm : cool, D = sh(tint(col, -0.3)), DD = sh(tint(col, -0.5)), L = tint(col, 0.42);
    if (open > 0.5) {
      const body = () => { ctx.beginPath(); ctx.moveTo(-2.4, -2.9); ctx.lineTo(2.3, -3.0); ctx.lineTo(2.5, 2.8); ctx.lineTo(-2.4, 2.6); ctx.closePath(); for (const [y, sp, L0] of OPEN) capsule(ctx, 1.6, y, 1.6 + L0, y + sp * L0, 1.45); };
      body(); ctx.lineWidth = LW * 2.0; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
      ctx.fillStyle = D; ctx.beginPath(); ctx.moveTo(-2.4, 0.9); ctx.lineTo(2.45, 0.9); ctx.lineTo(2.5, 2.8); ctx.lineTo(-2.4, 2.6); ctx.closePath(); capsule(ctx, 1.6, OPEN[3][0], 1.6 + OPEN[3][2], OPEN[3][0] + OPEN[3][1] * OPEN[3][2], 1.45); ctx.fill();
      ctx.strokeStyle = DD; ctx.lineWidth = 0.5; ctx.beginPath();
      for (let i = 0; i < 3; i++) { const y = (OPEN[i][0] + OPEN[i + 1][0]) / 2 + 0.05; ctx.moveTo(1.9, y); ctx.lineTo(5.2, y + (OPEN[i][1] + OPEN[i + 1][1]) * 1.6); }
      if (!low) for (const [y, sp] of OPEN) { ctx.moveTo(3.9, y + sp * 2.3 - 0.6); ctx.lineTo(3.9, y + sp * 2.3 + 0.6); }
      ctx.stroke();
      ctx.beginPath(); capsule(ctx, -0.4, -2.4, 2.2, -4.7, 1.7); ctx.lineWidth = LW * 1.6; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
      if (!low) { seg(ctx, [-1.4, -1.9, 1.6, -2.1], 0.6, L); seg(ctx, [0.2, -3.0, 1.7, -4.3], 0.5, L); }
    } else {
      const body = () => { ctx.beginPath(); ctx.moveTo(-2.6, -3.0); ctx.lineTo(2.2, -3.35); ctx.lineTo(2.4, 3.3); ctx.lineTo(-2.6, 2.9); ctx.closePath(); for (const [y, w, L0] of FIST) capsule(ctx, 1.9, y, 1.9 + L0 - w, y, w); };
      body(); ctx.lineWidth = LW * 2.0; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
      ctx.fillStyle = D; ctx.beginPath(); ctx.moveTo(-2.6, 0.7); ctx.lineTo(2.3, 0.7); ctx.lineTo(2.4, 3.3); ctx.lineTo(-2.6, 2.9); ctx.closePath(); for (let i = 2; i < 4; i++) { const [y, w, L0] = FIST[i]; capsule(ctx, 1.9, y, 1.9 + L0 - w, y, w); } ctx.fill();
      if (!low) { ctx.fillStyle = DD; ctx.beginPath(); const [y, w, L0] = FIST[3]; capsule(ctx, 1.9, y + w * 0.2, 1.9 + L0 - w, y + w * 0.2, w * 0.6); ctx.fill(); }
      ctx.strokeStyle = DD; ctx.lineWidth = 0.55; ctx.beginPath();
      for (let i = 0; i < 3; i++) { const y = (FIST[i][0] + FIST[i + 1][0]) / 2; ctx.moveTo(2.0, y); ctx.lineTo(4.9 - i * 0.2, y); }
      if (!low) { ctx.moveTo(2.15, -3.2); ctx.lineTo(2.15, 3.1); }
      ctx.stroke();
      if (!low) { ctx.fillStyle = L; ctx.beginPath(); for (const [y, w, L0] of FIST) { ctx.moveTo(2.2 + L0 - w * 0.6, y - w * 0.28); ctx.ellipse(1.9 + L0 - w * 0.9, y - w * 0.18, 0.55, 0.33, 0, 0, TAU); } ctx.fill(); seg(ctx, [-1.6, -2.4, 1.6, -2.75], 0.7, L); }
      if (plates) { ctx.fillStyle = plates; ctx.lineWidth = 0.6; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.rect(2.4, -3.3, 2.0, 6.5); ctx.fill(); ctx.stroke(); if (!low) { ctx.fillStyle = tint(plates, 0.5); ctx.fillRect(2.7, -3.0, 0.55, 5.8); } }
      // thumb wrapped across the front of the curled fingers
      ctx.beginPath(); ctx.moveTo(-2.0, -2.2); ctx.quadraticCurveTo(0.6, -3.3, 2.6, -1.9); ctx.quadraticCurveTo(4.0, -1.0, 3.6, -0.15); ctx.quadraticCurveTo(3.0, 0.5, 2.0, -0.2); ctx.quadraticCurveTo(0.4, -1.0, -1.8, -0.5); ctx.closePath();
      ctx.lineWidth = LW * 1.2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
      if (!low) { ctx.fillStyle = D; ctx.beginPath(); ctx.moveTo(-1.8, -0.5); ctx.quadraticCurveTo(0.4, -1.0, 2.0, -0.2); ctx.quadraticCurveTo(3.0, 0.5, 3.6, -0.15); ctx.quadraticCurveTo(2.2, -0.6, 0.4, -1.5); ctx.closePath(); ctx.fill(); ctx.fillStyle = tint(col, 0.25); ctx.beginPath(); ctx.ellipse(3.0, -1.25, 0.5, 0.35, 0.4, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }
  function boot(ctx, a, ang, col, style, low, k, accent) {
    ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(-ang * 0.35); ctx.scale(k, k);
    const D = tint(col, -0.34), DD = tint(col, -0.52), L = tint(col, 0.42), heavy = style === 'heavy' || style === 'greave';
    ctx.beginPath();
    if (style === 'slipper') { ctx.moveTo(-3.2, -2.6); ctx.lineTo(2.4, -2.2); ctx.quadraticCurveTo(7.4, -1.2, 7.8, 1.6); ctx.lineTo(7.4, 2.6); ctx.lineTo(-3.4, 2.6); }
    else if (style === 'heel') { ctx.moveTo(-3.0, -3.4); ctx.lineTo(2.0, -2.8); ctx.quadraticCurveTo(7.2, -0.8, 7.6, 2.0); ctx.lineTo(7.2, 2.7); ctx.lineTo(-1.6, 2.4); ctx.lineTo(-2.4, 3.4); ctx.lineTo(-3.4, 3.4); }
    else { const h = heavy ? 4.0 : 3.4, toe = heavy ? 8.0 : 7.6; ctx.moveTo(-3.6, -h); ctx.lineTo(2.0, -h + 0.4); ctx.quadraticCurveTo(toe, -1.9, toe, 1.0); ctx.lineTo(toe - 0.2, 3.0); ctx.lineTo(-3.8, 3.0); }
    ctx.closePath();
    ctx.lineWidth = LW * 2.1; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = D; ctx.fillRect(-4, 0.6, 13, 3);
    ctx.fillStyle = style === 'sneaker' ? '#f4f4f0' : DD; ctx.fillRect(-4, 1.7, 13, 2);
    if (style === 'gi38') { ctx.fillStyle = D; ctx.fillRect(-4, -0.4, 13, 4); ctx.fillStyle = L; ctx.beginPath(); ctx.moveTo(-0.6, -3.6); ctx.lineTo(1.4, -3.4); ctx.lineTo(3.4, 0.4); ctx.lineTo(1.6, 0.6); ctx.closePath(); ctx.fill(); if (!low) { ctx.fillStyle = L; ctx.beginPath(); ctx.moveTo(4.2, -2.2); ctx.lineTo(6.6, -1.2); ctx.lineTo(5.0, -0.9); ctx.closePath(); ctx.fill(); } }
    else if (!low) {
      ctx.fillStyle = L; ctx.beginPath(); ctx.ellipse(4.6, -1.4, 2.0, 0.8, 0.3, 0, TAU); ctx.fill();
      if (style === 'gi' || style === 'light') { ctx.strokeStyle = D; ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(1.2, -2.4); ctx.lineTo(2.6, -0.4); ctx.moveTo(2.4, -2.2); ctx.lineTo(3.8, -0.6); ctx.stroke(); }
      if (style === 'sneaker' && accent) { ctx.strokeStyle = accent; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-2.4, -1.2); ctx.lineTo(0.6, 0.2); ctx.lineTo(0.2, -0.8); ctx.lineTo(3.6, 0.8); ctx.stroke(); }
      if (heavy) { ctx.strokeStyle = DD; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(3.4, -3.0); ctx.quadraticCurveTo(4.6, -0.8, 3.8, 1.0); ctx.stroke(); }
    }
    if (!low && style !== 'gi38') { // v3.6: toe cap seam, laces / strap, sole highlight
      ctx.strokeStyle = DD; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(4.4, -1.6); ctx.quadraticCurveTo(5.4, 0.2, 4.6, 1.6); ctx.stroke();
      if (style === 'sneaker' || style === 'gi' || style === 'light') { ctx.strokeStyle = style === 'sneaker' ? '#f4f4f0' : L; ctx.lineWidth = 0.55; ctx.beginPath(); for (const x of [0.2, 1.6, 3.0]) { ctx.moveTo(x, -2.6 + x * 0.25); ctx.lineTo(x + 1.2, -1.4 + x * 0.25); ctx.moveTo(x + 1.2, -2.6 + x * 0.25); ctx.lineTo(x, -1.4 + x * 0.25); } ctx.stroke(); }
      if (heavy) { ctx.fillStyle = DD; ctx.fillRect(-2.6, -2.6, 4.2, 1.3); ctx.fillStyle = '#c9ccd4'; ctx.fillRect(0.4, -2.5, 1.0, 1.1); }
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-3.6, 1.95, 11, 0.45);
    }
    ctx.restore();
    ctx.lineWidth = 0.6; ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(-3.8, 1.7); ctx.lineTo(7.6, 1.7); ctx.stroke();
    ctx.restore();
  }

  // ---------------- secondary motion / squash-stretch state ----------------
  function secondary(f, t) {
    let s = f._sec;
    const air = f.y < -0.5;
    if (!s || typeof f.x !== 'number') { s = f._sec = { t, x: f.x || 0, y: f.y || 0, hx: 0, hy: 0, vx: 0, vy: 0, air, land: 0, jump: 0 }; return s; }
    let dt = t - s.t;
    if (dt <= 0) return s;
    if (dt > 6) dt = 6;
    const mvx = (f.x - s.x) / dt * (f.facing || 1), mvy = (f.y - s.y) / dt;
    if (Math.abs(mvx) > 40 || Math.abs(mvy) > 40) { s.x = f.x; s.y = f.y; s.t = t; s.air = air; return s; } // teleport / vanish
    const tx = clamp(-mvx * 0.11, -0.75, 0.75), ty = clamp(-mvy * 0.08, -0.6, 0.6);
    for (let i = 0; i < dt; i++) { s.vx = (s.vx + (tx - s.hx) * 0.2) * 0.74; s.vy = (s.vy + (ty - s.hy) * 0.2) * 0.74; s.hx += s.vx; s.hy += s.vy; }
    if (s.air && !air && f.state !== 'down' && f.state !== 'ko') s.land = 1;
    if (!s.air && air && mvy < -2) s.jump = 1;
    s.land *= Math.pow(0.8, dt); s.jump *= Math.pow(0.84, dt);
    if (s.land < 0.02) s.land = 0;
    if (s.jump < 0.02) s.jump = 0;
    s.x = f.x; s.y = f.y; s.t = t; s.air = air;
    return s;
  }
  // render-time pose interpolation between fixed 60 Hz game steps (in-between frames on 90/120 Hz screens)
  const KEYS = KF.POSE_KEYS || [];
  const tmpPose = {};
  function poseFor(f) {
    const p = f.cur, a = KF.renderAlpha;
    if (!f._pc || f._pcId !== KF._stepId || a == null || a >= 0.999 || (f.state === 'hit' && f.t < 2)) return p;
    for (const k in p) tmpPose[k] = p[k];
    for (const k of KEYS) { const v0 = f._pc[k], v1 = p[k]; if (v0 != null && v1 != null) tmpPose[k] = v0 + (v1 - v0) * a; }
    return tmpPose;
  }
  if (KF.Game && KF.Game.prototype.step && !KF.Game.prototype.step._v35) {
    const oStep = KF.Game.prototype.step;
    KF._stepId = 0;
    const wrapped = function () {
      KF._stepId = (KF._stepId + 1) | 0;
      const list = this.f || [];
      for (const f of list) { if (!f || !f.cur) continue; const c = f._pc || (f._pc = {}); for (const k of KEYS) c[k] = f.cur[k]; f._pcId = KF._stepId; }
      KF.renderAlpha = 1; // the main loop sets the leftover step fraction just before drawing
      return oStep.apply(this, arguments);
    };
    wrapped._v35 = true;
    KF.Game.prototype.step = wrapped;
  }

  // ---------------- v3.6 animation layer (render only; gameplay poses and hurtboxes untouched) ----------------
  // per-fighter idle stance: bob size/speed, torso lean sway, guard-hand drift, style (hop / float / sway)
  const IDLE36 = {
    kaizen: { b: 1.2, s: 0.15, l: 0.05, a: 0.12 }, sora: { b: 1.0, s: 0.14, l: 0.03, a: 0.08, hop: 1 },
    brakk: { b: 0.7, s: 0.07, l: 0.06, a: 0.05 }, nyra: { b: 1.1, s: 0.06, l: 0.02, a: 0.06, float: 1 },
    kiro: { b: 1.4, s: 0.2, l: 0.04, a: 0.1, hop: 1 }, vela: { b: 0.7, s: 0.08, l: 0.06, a: 0.06, sway: 1 },
    zerath: { b: 0.5, s: 0.05, l: 0.03, a: 0.04 }, mira: { b: 0.8, s: 0.1, l: 0.03, a: 0.07 }, juno: { b: 0.9, s: 0.11, l: 0.05, a: 0.1 },
  };
  IDLE36.colossus = IDLE36.zerath;
  // follow-through springs: gain > 0 = snaps past the pose then settles; gain < 0 = drags behind (head)
  const SPR = [['torso', 0.55], ['head', -0.45], ['fs', 0.32], ['fh', 0.28], ['bs', 0.22]];
  const tmpA = {};
  function anim36(f, p, t, def) {
    for (const k in p) tmpA[k] = p[k];
    const q = tmpA, st = f.state;
    let A = f._a36;
    if (!A) A = f._a36 = { t, o: {}, v: {}, last: {} };
    let dt = t - A.t;
    if (dt < 0 || dt > 8) { A.o = {}; A.v = {}; A.last = {}; dt = 0; }
    for (const [k, gain] of SPR) {
      const tgt = p[k]; if (tgt == null) continue;
      if (A.last[k] == null) { A.last[k] = tgt; continue; }
      let o = A.o[k] || 0, v = A.v[k] || 0;
      if (dt > 0) {
        let d = tgt - A.last[k]; if (d > 1.2 || d < -1.2) d = 0; // pose cut: no spring kick
        v += d * gain;
        for (let i = 0; i < dt; i++) { v += -o * 0.3; v *= 0.7; o += v; }
        A.last[k] = tgt;
      }
      o = clamp(o, -0.26, 0.26); A.o[k] = o; A.v[k] = v;
      if (st !== 'ko' && st !== 'down') q[k] = tgt + o;
    }
    A.t = t;
    // hit reaction: head snaps back, torso recoils, then a small wobble
    if (st === 'hit' && f.t != null && f.t < 22) {
      const e = Math.exp(-f.t / 5);
      q.head = (q.head || 0) - 0.42 * e * Math.cos(f.t * 0.55);
      q.torso = (q.torso || 0) - 0.2 * Math.exp(-f.t / 7);
      q.fs = (q.fs || 0) - 0.25 * e; q.bs = (q.bs || 0) + 0.2 * e;
    }
    // idle stance variety
    if (st === 'idle') {
      const I = IDLE36[def.baseId || def.id] || IDLE36.kaizen, ph = t * I.s + (def.idx || 0) * 1.7;
      let bob = Math.sin(ph);
      if (I.hop) bob = Math.abs(Math.sin(ph)) * 2 - 1;
      q.hy = (q.hy || 0) + bob * I.b * (I.float ? -1 : 1) * 0.6;
      if (!I.float) { q.fk = (q.fk || 0) + (bob + 1) * 0.04 * I.b; q.bk = (q.bk || 0) + (bob + 1) * 0.04 * I.b; }
      q.torso = (q.torso || 0) + Math.sin(ph + 0.7) * I.l * (I.sway ? 1.6 : 1);
      q.head = (q.head || 0) - Math.sin(ph + 1.3) * I.l * 0.6;
      q.fs = (q.fs || 0) + Math.sin(ph + 0.3) * I.a; q.fe = (q.fe || 0) + Math.sin(ph + 0.8) * I.a * 0.6;
      q.bs = (q.bs || 0) + Math.sin(ph + 1.1) * I.a * 0.8;
    }
    return q;
  }

  // v3.6 torn cloth edge across a limb at fraction k: jagged flaps hanging toward b
  function tornEdge(ctx, a, b, k, w, col, depth, seed) {
    const F = frame(a, b), u = F.u, n = F.n, c = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], N = 5;
    ctx.beginPath(); ctx.moveTo(c[0] + n[0] * w - u[0] * 1.2, c[1] + n[1] * w - u[1] * 1.2);
    for (let i = 0; i <= N; i++) { const f = 1 - (i / N) * 2, d = (i % 2 ? depth * (0.6 + 0.4 * Math.abs(Math.sin(seed + i * 1.9))) : 0.2); ctx.lineTo(c[0] + n[0] * w * f + u[0] * d, c[1] + n[1] * w * f + u[1] * d); }
    ctx.lineTo(c[0] - n[0] * w - u[0] * 1.2, c[1] - n[1] * w - u[1] * 1.2); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.75; ctx.strokeStyle = OUT; ctx.stroke();
  }
  // ---------------- the fighter ----------------
  KF.drawFighter = function (ctx, f) {
    const def = f.def, S = def.scale * (f.sizeMul || 1), t = f.anim != null ? f.anim : f.t;
    const ghost = f.flash > 0 && f.alpha != null && f.alpha < 1;
    const low = !!KF.fxLow || ghost;
    const p = ghost ? f.cur : anim36(f, poseFor(f), f.anim != null ? f.anim : f.t, def);
    const pal = KF.palette(def, f.form, f.flash > 0, f.pal || 0);
    const b = def.build, ex = def.extras || [];
    const look = Object.assign({}, LOOK0, (KF.LOOK && KF.LOOK[def.id]) || {});
    const l35 = L35[def.id] || {};
    const has = (n) => ex.indexOf(n) >= 0; look._has = has;
    const fem = !!b.female, mus = look.muscle || 1, g = goldTier(def, f.form);
    PUSH = KF.CEL38 !== false && KF.CELPUSH && KF.CELPUSH[def.baseId || def.id] ? 1 : 0; LW = PUSH ? 1.62 : 1.34; OFX = PUSH ? -1.6 : -0.9; OFY = PUSH ? 1.45 : 0.85;
    const alpha0 = f.alpha != null && f.alpha < 1 ? f.alpha : 1;
    const sec = ghost ? null : secondary(f, t);
    const fm0 = def.forms && def.forms[f.form], st0 = f.state;
    const kiSt = st0 === 'charge' || st0 === 'transform' || st0 === 'beam' || st0 === 'burst' || st0 === 'super';
    const rim = f.flash > 0 ? null : g ? '#fff0a0' : f.form > 0 && fm0 && fm0.aura ? tint(fm0.aura, 0.35) : kiSt && typeof f.kiColor === 'function' ? tint(f.kiColor(), 0.3) : (KF.rim || null);
    T36 = t; KF._rimK = (g || f.form > 0 || kiSt) && f.flash <= 0 ? 1 : 0;
    KF._rim = low ? null : rim;
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.sq) ctx.scale(1 + f.sq * 0.7, 1 - f.sq);
    if (sec && (sec.land || sec.jump)) ctx.scale(1 + sec.land * 0.1 - sec.jump * 0.05, 1 - sec.land * 0.12 + sec.jump * 0.07);
    ctx.scale(f.facing * S, S);
    if (alpha0 < 1) ctx.globalAlpha = alpha0;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // ---- v3.5 skeleton: longer legs and torso, smaller head = heroic proportions; same pose angles ----
    const big = b.chest >= 18, TL = big ? 23 : fem ? 21.2 : 22, TK = TL / 22;
    const UA = 12 * (big ? 1.04 : 1), FA = 11.4 * (big ? 1.04 : 1), TH = 16.6, SH = 17;
    const lie = Math.abs(Math.sin(p.rot || 0));
    const hip = [p.hx, -35 + 5 * lie + p.hy];
    if (p.rot) { ctx.translate(hip[0], hip[1]); ctx.rotate(p.rot); ctx.translate(-hip[0], -hip[1]); }
    const td = [Math.sin(p.torso), -Math.cos(p.torso)];
    const NL = 20 * TK;
    const neck = [hip[0] + td[0] * NL, hip[1] + td[1] * NL];
    const shp = [neck[0] - td[0] * 2.6 * TK, neck[1] - td[1] * 2.6 * TK];
    const perp = [-td[1], td[0]];
    const sw0 = big ? 1.25 : fem ? 0.9 : PUSH ? 1.22 : 1.1; // v3.8 Kaizen: broader shoulders
    const fsP = [shp[0] + perp[0] * 2.0 * sw0, shp[1] + perp[1] * 2.0 * sw0];
    const bsP = [shp[0] - perp[0] * 3.0 * sw0, shp[1] - perp[1] * 3.0 * sw0];
    const armJ = (s, a1, a2) => { const d1 = dir(a1), e = [s[0] + d1[0] * UA, s[1] + d1[1] * UA]; const d2 = dir(a1 + a2); return [e, [e[0] + d2[0] * FA, e[1] + d2[1] * FA]]; };
    const legJ = (a1, a2) => { const d1 = dir(a1), k = [hip[0] + d1[0] * TH, hip[1] + d1[1] * TH]; const d2 = dir(a1 - a2); return [k, [k[0] + d2[0] * SH, k[1] + d2[1] * SH]]; };
    const [fE, fH] = armJ(fsP, p.fs, p.fe), [bE, bH] = armJ(bsP, p.bs, p.be);
    const [fK, fA] = legJ(p.fh, p.fk), [bK, bA] = legJ(p.bh, p.bk);
    const ha = p.torso * 0.5 + p.head;
    const r = 7.3 * (l35.head || 1);
    const NK = r + 2.2;
    const hc = [neck[0] + Math.sin(p.torso + p.head * 0.5) * NK, neck[1] - Math.cos(p.torso + p.head * 0.5) * NK];
    const headPt = (lx, ly) => { const c = Math.cos(ha), s = Math.sin(ha); return [hc[0] + lx * c - ly * s, hc[1] + lx * s + ly * c]; };
    f._hand = fH; f._head = hc; f._foot = fA;
    const wind = sec ? [sec.hx + Math.sin(t * 0.07 + (def.idx || 0)) * 0.05, sec.hy + Math.cos(t * 0.05) * 0.03] : [0, 0];
    const sway = sec ? sec.hx * 5 : 0;
    const mood = moodOf(f, p);
    const wnd = [(sec ? sec.hx : 0) * 2, (sec ? sec.hy : 0) * 2];

    // ---------- BACK layer ----------
    if (g === 3) drawMane(ctx, def, r * 1.25, pal, neck, hc, hip, t, sway, low);
    if (has('longhair') && g !== 3) {
      const sw = Math.sin(t * 0.08) * 2 + sway;
      const a = headPt(-0.95 * r, -0.4 * r), n2 = headPt(-0.1 * r, 0.95 * r);
      const tipY = hip[1] + ((def.baseId || def.id) === 'nyra' ? 6 : 0);
      const pts = [a[0], a[1], neck[0] - 11 + sw * 0.4, neck[1] + 3, hip[0] - 11 + sw, tipY - 5, hip[0] - 9 + sw * 1.1, tipY + 3, hip[0] - 6 + sw, tipY - 2, hip[0] - 3.5 + sw * 1.1, tipY + 1, hip[0] - 1 + sw, tipY - 3, n2[0], n2[1]];
      shape(ctx, pts, pal.hair, LW * 1.7);
      if (!low) {
        ctx.save(); ctx.globalAlpha *= 0.9; shape(ctx, [neck[0] - 4, neck[1] + 2, hip[0] - 4 + sw, tipY - 3, hip[0] - 1 + sw, tipY - 2, n2[0], n2[1]], pal.hairD, 0); ctx.restore();
        seg(ctx, [a[0] + 1, a[1] + 4, neck[0] - 8.5 + sw * 0.5, neck[1] + 6, hip[0] - 8.5 + sw, tipY - 6], 1.2, pal.hairL);
        seg(ctx, [a[0] + 3, a[1] + 6, neck[0] - 6 + sw * 0.5, neck[1] + 8, hip[0] - 6 + sw, tipY - 4], 0.5, tint(pal.hair, -0.5));
      }
    }
    if (has('ponytail') && g !== 3) {
      let pt = headPt(-0.82 * r, -0.66 * r); const pts = [pt[0], pt[1]];
      for (let i = 1; i <= 8; i++) { const ang = 2.2 + Math.sin(t * 0.12 + i * 0.6) * 0.13 + sway * 0.05 + i * 0.08 + wind[1] * 0.2 * i / 8; pt = [pt[0] + Math.sin(ang) * 3.4 + wind[0] * 0.5 * i / 8, pt[1] - Math.cos(ang) * 3.4]; pts.push(pt[0], pt[1]); }
      ctx.lineCap = 'round'; seg(ctx, pts, 6.6, OUT); seg(ctx, pts, 4.2, pal.hair);
      if (!low) { seg(ctx, pts.slice(4), 1.4, pal.hairD); seg(ctx, pts.slice(0, 10), 1.1, pal.hairL); }
      const e = pts.length - 2; shape(ctx, [pts[e] - 2, pts[e + 1] - 2, pts[e] + 3.4, pts[e + 1] + 4.6, pts[e] - 1.8, pts[e + 1] + 2.6, pts[e] - 3.4, pts[e + 1] + 5.2, pts[e] - 3.2, pts[e + 1] - 0.4], pal.hair, 1.1);
      ctx.fillStyle = pal.belt; for (const i of [2, 4]) { ctx.beginPath(); ctx.arc(pts[i * 2], pts[i * 2 + 1], 1.5, 0, TAU); ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = OUT; ctx.stroke(); }
    }
    if (has('scarf')) { strand(ctx, neck[0] - 2, neck[1] + 1, t, 22 + Math.min(12, Math.abs(sec ? sec.hx * 16 : 0)), pal.accent, 4.4, 0, 1.3, -1, 8, wnd, low); strand(ctx, neck[0] - 1, neck[1] + 2, t, 16, pal.accentD, 3.2, 1.7, 2.0, -1, 7, wnd, low); }
    if (has('scarfY')) strand(ctx, neck[0] - 2, neck[1] + 1, t, 20 + Math.min(10, Math.abs(sec ? sec.hx * 14 : 0)), pal.accent, 4.6, 0.5, 1.2, -1, 7, wnd, low);
    if (has('ribbon')) { const rb = headPt(-0.98 * r, -0.4 * r); strand(ctx, rb[0], rb[1], t, 19, pal.accent, 3.6, 0, 1.0, -1, 7, wnd, low); strand(ctx, rb[0], rb[1] + 1, t, 15, pal.accentD, 2.8, 2, 1.8, -1, 6, wnd, low); }
    // v3.6 battle-damage level for torn cloth: 1 under 50% health, 2 under 25% / KO
    const hpk = f.maxHp ? f.hp / f.maxHp : 1;
    const dmg = !f.maxHp || (KF.settings && KF.settings.damage === false) ? 0 : (st0 === 'ko' || (st0 === 'down' && f.hp <= 0) || hpk < 0.25) ? 2 : hpk <= 0.5 ? 1 : 0;
    // ---- v3.6 signature accessories (back layer) ----
    if (l35.cape) { // Zerath: long tattered war cape; hem tears deepen with battle damage
      const sw = Math.sin(t * 0.06) * 1.6 + sway * 1.3, deep = 3 + dmg * 2.2, n = 8;
      const pts = [neck[0] + 2.5, neck[1] + 1.5, bsP[0] - 4, bsP[1] - 1, neck[0] - 12 + sw * 0.5, neck[1] + 9, hip[0] - 20 + sw * 1.2 + wnd[0] * 3, hip[1] + 7];
      const bx = hip[0] - 23 + sw * 1.6 + wnd[0] * 6, by = hip[1] + 25;
      for (let i = 0; i <= n; i++) { const k = i / n; pts.push(bx + k * 20 + Math.sin(t * 0.13 + k * 6) * 1.1 * (1 - k), by - k * 9 + (i % 2 ? -deep * (0.7 + 0.3 * Math.sin(i * 2.3)) : 0) + Math.sin(t * 0.1 + k * 4) * 0.8); }
      pts.push(hip[0] - 1, hip[1] - 3);
      const cc = tint(pal.accent, -0.5);
      shape(ctx, pts, cc, LW * 1.7);
      if (!low) {
        ctx.save(); ctx.globalAlpha *= 0.85; shape(ctx, [neck[0] - 2, neck[1] + 2, bx + 9, by - 6, hip[0] - 1, hip[1] - 3], tint(pal.accent, -0.15), 0); ctx.restore();
        ctx.strokeStyle = tint(cc, -0.4); ctx.lineWidth = 0.6; ctx.beginPath();
        for (const k of [0.3, 0.55, 0.8]) { ctx.moveTo(neck[0] - 3 - k * 4, neck[1] + 4); ctx.quadraticCurveTo(bx + k * 10 - 3, (neck[1] + by) / 2, bx + k * 20 - 1, by - k * 9 - 2); }
        ctx.stroke();
        seg(ctx, [bsP[0] - 2, bsP[1] + 1, neck[0] - 10 + sw * 0.4, neck[1] + 13, bx + 1, by - 3], 0.9, KF._rim || tint(cc, 0.45));
        if (dmg === 2) { ctx.fillStyle = 'rgba(10,4,16,0.85)'; for (const [dx, dy] of [[-8, 8], [-12, 15]]) { ctx.beginPath(); ctx.ellipse(neck[0] + dx + sw * 0.7, neck[1] + dy, 1.4, 0.9, 0.6, 0, TAU); ctx.fill(); } }
      }
    }
    if (l35.coatTails) { const ln = 13 + Math.min(8, Math.abs(sec ? sec.hx * 10 : 0)); strand(ctx, hip[0] - 3, hip[1] - 4, t, ln, pal.topD, 5.2, 0.4, 1.9, -1, 6, wnd, low); strand(ctx, hip[0] - 1, hip[1] - 3, t, ln - 3, pal.top, 4.4, 1.6, 2.2, -1, 6, wnd, low); }
    if (l35.orb && !ghost) { // Nyra: floating spirit orb that orbits behind her shoulder
      const ox = neck[0] - 13 + Math.sin(t * 0.045) * 2.5, oy = neck[1] - 9 + Math.sin(t * 0.09) * 2.4, oc = pal.accent || '#7fffd0';
      if (!low) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, oc, ox, oy, 9, 0.55); ctx.restore(); if (alpha0 < 1) ctx.globalAlpha = alpha0; }
      ctx.beginPath(); ctx.arc(ox, oy, 2.7, 0, TAU); ctx.lineWidth = LW * 1.2; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = tint(oc, 0.3);
      ctx.fill();
      if (!low) { ctx.strokeStyle = tint(oc, 0.5); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.ellipse(ox, oy, 4.2, 1.3, Math.sin(t * 0.03) * 0.5, 0, TAU); ctx.stroke(); }
    }

    // ---------- limb set-up ----------
    const arm = b.arm * mus * 1.05, leg = b.leg * 1.02;
    const bare = def.c.sleeve === def.c.skin;
    const glove = look.glove, gloveCol = (c) => (glove ? (f.flash > 0 ? tint(glove, 0.72) : glove) : c);
    const hk = (1 + arm * 0.022 + (big ? 0.05 : 0)) * (PUSH ? 1.22 : 1.13); // v3.8 chunky 90s gloves
    const armSegs = (s, e, h, back) => {
      const k = back ? -0.16 : 0;
      const up = back ? tint(pal.sleeve, -0.18) : pal.sleeve, fore = back ? tint(pal.skin, -0.18) : pal.skin;
      const mech = l35.mechArm && !back, fc = mech ? (f.flash > 0 ? '#e8ecf2' : '#8f9aae') : fore;
      const wrapF = l35.foreWrap && !mech;
      return [
        { a: s, b: e, wa: arm * (PUSH ? 1.3 : 1.22), wb: arm * 0.76, bulge: arm * (bare ? (PUSH ? 0.42 : 0.34) : 0.14), bt: 0.36, skin: bare, col: up, colD: tint(up, -0.3 + k), colDD: tint(up, -0.5 + k), colL: tint(up, 0.38), folds: bare ? null : [0.62], cut: bare && !fem ? [[0.32, 0.25, 4.5]] : null, band: !bare ? [0.92, tint(pal.sleeve, -0.18), 1.3] : null },
        { a: e, b: h, wa: arm * (PUSH ? 1.04 : 0.92), wb: arm * (PUSH ? 0.62 : 0.56), bulge: arm * (mech ? 0.14 : PUSH ? 0.32 : 0.24), bt: 0.22, skin: !mech, metal: mech, col: fc, colD: tint(fc, -0.3 + k), colDD: tint(fc, -0.5 + k), colL: tint(fc, 0.4), cut: bare && !fem && !mech ? [[0.15, -0.1, 3.5]] : null, wraps: wrapF ? [0.3, 0.6] : null, wrapCol: wrapF ? l35.foreWrap : null, band: [PUSH ? 0.78 : 0.74, back ? pal.wristD : pal.wrist, glove ? 3.8 : PUSH ? 4.4 : 2.7] },
      ];
    };
    const giW = look.gi ? 1.34 : look.tight ? 0.98 : 1.14;
    const legSegs = (kn, a2, back) => {
      const pc = back ? pal.pantsD : pal.pants, bc = back ? pal.bootsD : pal.boots;
      const thigh = !!l35.thighBoot;
      const kneeW = leg * (look.gi ? 0.98 : 0.78), ank = [kn[0] + (a2[0] - kn[0]) * 0.52, kn[1] + (a2[1] - kn[1]) * 0.52];
      const shinCol = thigh ? bc : pc;
      return [
        { a: hip, b: kn, wa: leg * giW, wb: kneeW, bulge: look.gi ? leg * 0.2 : leg * 0.12, bt: 0.36, col: pc, colD: tint(pc, -0.32), colDD: tint(pc, -0.52), colL: tint(pc, 0.3), folds: look.gi ? [0.5, 0.8] : null },
        { a: kn, b: ank, wa: kneeW * 0.95, wb: leg * (look.gi ? 0.95 : 0.62), bulge: leg * (look.gi ? 0.14 : 0.2), bt: 0.38, col: shinCol, colD: tint(shinCol, -0.32), colDD: tint(shinCol, -0.52), colL: tint(shinCol, 0.3), folds: look.gi ? [0.55] : null, skew: -0.4, wraps: l35.shinWrap ? [0.3, 0.9] : null, wrapCol: l35.shinWrap, band: thigh ? [0.04, tint(bc, 0.35), 2.0] : null },
        { a: ank, b: a2, wa: leg * 0.8, wb: leg * 0.64, bulge: 0, bt: 0.5, col: bc, colD: tint(bc, -0.32), colDD: tint(bc, -0.52), colL: tint(bc, 0.38), band: look.bootCuff && !thigh ? [0.08, PUSH ? (back ? pal.topD : pal.top) : tint(bc, 0.35), PUSH ? 2.8 : 2.3] : look.wrap ? [0.3, '#e9e2d2', 1.5] : null },
      ];
    };
    const legDeco = (kn, a2, back) => {
      const ank = [kn[0] + (a2[0] - kn[0]) * 0.52, kn[1] + (a2[1] - kn[1]) * 0.52];
      if (false) { // (v3.5 test: bloused cuff read as knee lumps; disabled)
        const F = frame(kn, a2), w = leg * 0.5, c = [ank[0] + F.u[0] * 0.4, ank[1] + F.u[1] * 0.4], col = back ? pal.pantsD : pal.pants, an = Math.atan2(F.n[1], F.n[0]);
        ctx.beginPath(); ctx.ellipse(c[0], c[1], w, w * 0.42, an, 0, TAU); ctx.lineWidth = LW * 1.8; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
        if (!low) { ctx.fillStyle = tint(col, -0.3); ctx.beginPath(); ctx.ellipse(c[0] - F.n[0] * w * 0.35 + F.u[0] * 0.4, c[1] - F.n[1] * w * 0.35 + F.u[1] * 0.4, w * 0.6, w * 0.28, an, 0, TAU); ctx.fill(); ctx.strokeStyle = tint(col, -0.45); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(c[0] + F.n[0] * w * 0.6, c[1] + F.n[1] * w * 0.6); ctx.lineTo(c[0] + F.n[0] * w * 0.1 + F.u[0] * 1.2, c[1] + F.n[1] * w * 0.1 + F.u[1] * 1.2); ctx.stroke(); }
      }
      if (l35.shinPlates) plate(ctx, kn, a2, 0.08, 0.5, leg * 0.62, back ? tint(pal.accent, -0.2) : pal.accent, low, l35.gems ? pal.wrist : null);
      if (!low && !look.gi) { ctx.fillStyle = tint(back ? pal.pantsD : pal.pants, 0.3); ctx.beginPath(); ctx.ellipse(kn[0] + 0.8, kn[1], leg * 0.18, leg * 0.12, 0, 0, TAU); ctx.fill(); }
    };
    const armDeco = (s, e, h, back, foreOnly) => {
      if (l35.armPlates) plate(ctx, e, h, 0.12, 0.66, arm * 0.55, back ? tint(pal.accent, -0.2) : pal.accent, low, l35.gems ? pal.wrist : null);
      if (l35.mechArm && !back && !low) { // Juno's forged arm: plate seams, rivets and a glowing core
        const F = frame(e, h); ctx.strokeStyle = '#3b4250'; ctx.lineWidth = 0.6;
        for (const k of [0.3, 0.55]) { const c = [e[0] + (h[0] - e[0]) * k, e[1] + (h[1] - e[1]) * k], w = arm * 0.42; ctx.beginPath(); ctx.moveTo(c[0] - F.n[0] * w, c[1] - F.n[1] * w); ctx.lineTo(c[0] + F.n[0] * w, c[1] + F.n[1] * w); ctx.stroke(); }
        const c = [e[0] + (h[0] - e[0]) * 0.42 + F.n[0] * 0.4, e[1] + (h[1] - e[1]) * 0.42 + F.n[1] * 0.4];
        ctx.fillStyle = '#ffb04a'; ctx.beginPath(); ctx.arc(c[0], c[1], 1.15, 0, TAU); ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = OUT; ctx.stroke();
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, '#ff8a1a', c[0], c[1], 3.4, 0.5); ctx.restore(); if (alpha0 < 1) ctx.globalAlpha = alpha0;
        ctx.fillStyle = '#d9dee8'; for (const k of [0.18, 0.66]) { const q = [e[0] + (h[0] - e[0]) * k + F.n[0] * arm * 0.25, e[1] + (h[1] - e[1]) * k + F.n[1] * arm * 0.25]; ctx.beginPath(); ctx.arc(q[0], q[1], 0.45, 0, TAU); ctx.fill(); }
      }
      if (foreOnly) return;
      if (l35.cuffs && !bare) { const F = frame(s, e), c = [s[0] + (e[0] - s[0]) * 0.86, s[1] + (e[1] - s[1]) * 0.86], w = arm * 0.55; ctx.beginPath(); ctx.ellipse(c[0], c[1], w * 0.55, w, Math.atan2(F.u[1], F.u[0]), 0, TAU); ctx.lineWidth = LW * 1.5; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = back ? tint(pal.sleeve, -0.3) : tint(pal.sleeve, -0.1); ctx.fill(); }
      // v3.6 deltoid: no separate ball; a muscle split line + highlight on the upper arm itself (sleeve cap for clothed arms)
      if (!fem || l35.armPlates) {
        const F = frame(s, e), u = F.u, n = F.n, R = arm * 0.5, col = back ? tint(pal.sleeve, -0.18) : pal.sleeve;
        if (!bare) { const c = [s[0] + u[0] * arm * 0.3, s[1] + u[1] * arm * 0.3]; ctx.beginPath(); ctx.ellipse(c[0], c[1], R * 1.02, R * 0.8, Math.atan2(u[1], u[0]), 0, TAU); ctx.lineWidth = LW * 1.6; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); if (!low) { ctx.fillStyle = tint(col, 0.35); ctx.beginPath(); ctx.ellipse(c[0] + n[0] * R * 0.3, c[1] + n[1] * R * 0.3, R * 0.5, R * 0.22, Math.atan2(u[1], u[0]), 0, TAU); ctx.fill(); } }
        else if (!low && !back) {
          const p0 = [s[0] + u[0] * arm * 1.15 + n[0] * R * 0.75, s[1] + u[1] * arm * 1.15 + n[1] * R * 0.75], p1 = [s[0] + u[0] * arm * 0.55 - n[0] * R * 0.1, s[1] + u[1] * arm * 0.55 - n[1] * R * 0.1], p2 = [s[0] + u[0] * arm * 1.3 - n[0] * R * 0.7, s[1] + u[1] * arm * 1.3 - n[1] * R * 0.7];
          ctx.strokeStyle = PUSH ? OUT : tint(col, -0.45); ctx.lineWidth = PUSH ? 0.9 : 0.6; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); ctx.stroke();
          ctx.fillStyle = tint(col, 0.42); ctx.globalAlpha *= 0.85; ctx.beginPath(); ctx.ellipse(s[0] + u[0] * arm * 0.35 + n[0] * R * 0.4, s[1] + u[1] * arm * 0.35 + n[1] * R * 0.4, R * 0.45, R * 0.2, Math.atan2(u[1], u[0]), 0, TAU); ctx.fill(); ctx.globalAlpha /= 0.85;
        }
      }
    };
    const handAng = (e, h) => Math.atan2(h[1] - e[1], h[0] - e[0]);
    const bk = l35.bootStyle || (look.gi ? 'gi' : 'light'), bsc = (0.95 + leg * 0.014) * (PUSH ? 1.18 : 1.1); // v3.8 chunky boots

    // ---------- back arm & leg ----------
    limbChain(ctx, armSegs(bsP, bE, bH, true), low || 'back', null);
    armDeco(bsP, bE, bH, true);
    hand(ctx, bH, gloveCol(pal.skinD), p.open, handAng(bE, bH), low, hk, l35.knuckles ? '#9aa0aa' : null, !glove);
    if (l35.wristRibbon) { const wr = [bE[0] + (bH[0] - bE[0]) * 0.78, bE[1] + (bH[1] - bE[1]) * 0.78]; strand(ctx, wr[0], wr[1], t + 9, 13, pal.accent, 2.3, 0.8, 1.1, -1, 6, wnd, low); strand(ctx, wr[0], wr[1] + 0.5, t + 3, 10, pal.accentD, 1.8, 2.2, 1.6, -1, 5, wnd, low); }
    if (dmg && !bare) tornEdge(ctx, bsP, bE, 0.86, arm * 0.62, tint(pal.sleeve, -0.18), 2.2, 1);
    if (has('robe')) { const a = p.bh * 0.5; ctx.save(); ctx.translate(hip[0] - 2, hip[1]); ctx.rotate(-a); shape(ctx, [-5.5, 0, 5.5, 0, 6.6, 19, 1, 20.5, -6.6, 19], pal.topD, LW * 1.6); ctx.restore(); }
    limbChain(ctx, legSegs(bK, bA, true), low || 'back', null);
    legDeco(bK, bA, true);
    boot(ctx, bA, p.bh - p.bk, pal.bootsD, bk, low, bsc, pal.wrist);
    if (look.beltTails && !has('sashTail')) strand(ctx, hip[0] - 2, hip[1] - 1, t, PUSH ? 5.5 : 11, tint(has('sash') ? pal.accent : pal.belt, -0.15), PUSH ? 2.8 : 2.1, 2.4, 1.9, -1, 6, wnd, low);

    // ---------- torso ----------
    ctx.save();
    ctx.translate(hip[0], hip[1]); ctx.rotate(p.torso); ctx.scale(sw0 * (big ? 0.92 : 1), TK);
    if (mood === 'idle' && !low) ctx.scale(1 + Math.sin(t * 0.09 + (def.idx || 0)) * 0.012, 1); // breathing
    const cw = b.chest * (fem ? 1 : PUSH ? 1.15 : 1.06) * (0.92 + mus * 0.08), ww = b.waist * (fem ? 0.95 : PUSH ? 0.9 : 1);
    const hipW = fem ? ww / 2 + 2.4 : ww / 2 + 1.3;
    shape(ctx, [-hipW, -3, hipW, -3, hipW + 0.7, 4.8, -hipW - 0.7, 4.8], pal.pants, LW * 1.6);
    const torsoPath = () => {
      ctx.beginPath();
      ctx.moveTo(-ww / 2, 0);
      if (fem) {
        ctx.quadraticCurveTo(-ww / 2 - 1.4, -8, -cw / 2 - 0.2, -16.5);
        ctx.quadraticCurveTo(-cw / 2 - 0.6, -21, -cw / 2 + 2.6, -22);
        ctx.lineTo(cw / 2 - 2.2, -22);
        ctx.quadraticCurveTo(cw / 2 + 0.6, -21.2, cw / 2 + 1.6, -16);
        ctx.quadraticCurveTo(cw / 2 + 2.4, -12, cw / 2 - 1.4, -10.5);
        ctx.quadraticCurveTo(ww / 2 - 0.8, -6, ww / 2, 0);
      } else {
        ctx.quadraticCurveTo(-ww / 2 - 1.2, -8, -cw / 2 - 0.6, -15.5);
        ctx.quadraticCurveTo(-cw / 2 - 1.6, -20.6, -cw / 2 + 2.2, -22.4);
        ctx.quadraticCurveTo(0, -23.4, cw / 2 - 2.2, -22.4);
        ctx.quadraticCurveTo(cw / 2 + 1.4, -21.6, cw / 2 + 1.5, -17.2);
        ctx.quadraticCurveTo(cw / 2 + 1.8, -12, cw / 2 - 0.4, -10.4);
        ctx.quadraticCurveTo(ww / 2 + 1.0, -5, ww / 2, 0);
      }
      ctx.closePath();
    };
    if (!low) { ctx.save(); ctx.translate(PUSH ? OFX * 1.05 : -0.95, PUSH ? OFY * 0.95 : 0.8); torsoPath(); ctx.fillStyle = OUT; ctx.fill(); ctx.restore(); }
    torsoPath(); ctx.lineWidth = LW * (low ? 2.3 : 1.8); ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = pal.top;
    ctx.fill();
    ctx.save(); torsoPath(); ctx.clip();
    ctx.fillStyle = cool(pal.topD);
    ctx.beginPath(); ctx.moveTo(-cw, -24); ctx.quadraticCurveTo(-1.5, -12, -ww / 2 + 2.6, 2); ctx.lineTo(-cw, 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cw / 2 - 2, -9.4, cw * 0.44, 2.1, -0.1, 0, TAU); ctx.fill();
    if (PUSH) { // one big hard shadow (darker) instead of 3 tones
      ctx.fillStyle = cool(tint(pal.top, -0.46)); ctx.beginPath(); ctx.moveTo(-cw, -24); ctx.lineTo(-cw / 2 + 1.4, -24); ctx.lineTo(-3.2, -16); ctx.lineTo(-4.2, -9.5); ctx.lineTo(-ww / 2 + 1.8, 2); ctx.lineTo(-cw, 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-1, -11.2); ctx.lineTo(cw / 2 + 1, -13.6); ctx.lineTo(cw / 2 + 1, -10.6); ctx.lineTo(1.4, -9.4); ctx.closePath(); ctx.fill();
      if (!low) { ctx.fillStyle = tint(pal.top, 0.26); ctx.beginPath(); ctx.moveTo(cw / 2 - 0.6, -20.6); ctx.lineTo(cw / 2 - 4.6, -18.4); ctx.lineTo(cw / 2 - 1.2, -16.4); ctx.closePath(); ctx.fill(); }
      if (rim && !low) { ctx.strokeStyle = rim; ctx.globalAlpha *= 0.8; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-ww / 2 + 0.6, -0.5); ctx.quadraticCurveTo(-ww / 2 - 0.8, -9, -cw / 2 + 0.2, -16.5); ctx.quadraticCurveTo(-cw / 2 - 0.4, -20.5, -cw / 2 + 2.4, -22); ctx.stroke(); ctx.globalAlpha /= 0.8; }
    } else if (!low) {
      ctx.fillStyle = cool(tint(pal.top, -0.5));
      ctx.beginPath(); ctx.moveTo(-cw, -24); ctx.quadraticCurveTo(-cw / 2 + 0.6, -12, -ww / 2 + 0.8, 2); ctx.lineTo(-cw, 2); ctx.fill();
      ctx.globalAlpha *= 0.5; ctx.fillRect(-cw, -5.2, cw * 2, 2); ctx.globalAlpha /= 0.5;
      ctx.fillStyle = pal.topL; ctx.beginPath(); ctx.ellipse(cw / 2 - 3, -17.2, cw * 0.22, 2.5, -0.25, 0, TAU); ctx.fill();
      if (rim) { ctx.strokeStyle = rim; ctx.globalAlpha *= 0.8; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-ww / 2 + 0.6, -0.5); ctx.quadraticCurveTo(-ww / 2 - 0.8, -9, -cw / 2 + 0.2, -16.5); ctx.quadraticCurveTo(-cw / 2 - 0.4, -20.5, -cw / 2 + 2.4, -22); ctx.stroke(); ctx.globalAlpha /= 0.8; }
    }
    ctx.strokeStyle = PUSH ? OUT : tint(pal.top, -0.48); ctx.lineWidth = PUSH ? 0.95 : 0.75;
    ctx.beginPath(); ctx.moveTo(-0.5, -11.5); ctx.quadraticCurveTo(cw / 4, fem ? -9.6 : -10.2, cw / 2 + 0.6, fem ? -11.8 : -12.8); ctx.stroke();
    if (!fem) { ctx.beginPath(); ctx.moveTo(0.8, -21); ctx.lineTo(0.6, -12); ctx.stroke(); }
    if (!fem && !low && l35.abs) { ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(1.2, -9.2); ctx.lineTo(1.0, -4.4); for (const y of [-8.0, -6.0]) { ctx.moveTo(1.4, y); ctx.quadraticCurveTo(3.2, y - 0.5, ww / 2 - 0.2, y + 0.2); } ctx.stroke(); ctx.lineWidth = 0.75; }
    ctx.beginPath(); ctx.moveTo(-cw / 2 + 2, -15); ctx.quadraticCurveTo(-1, -7, 1.5, -3.5); ctx.moveTo(cw / 2 - 1, -9); ctx.quadraticCurveTo(2, -6, -0.5, -4); ctx.stroke();
    if (!low && !PUSH) { ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(-cw / 2 + 1, -19.5); ctx.quadraticCurveTo(-2, -17, -0.5, -13.5); ctx.moveTo(-ww / 2 + 1, -4.4); ctx.lineTo(-ww / 2 + 3.4, -5.6); ctx.moveTo(ww / 2 - 1, -4.4); ctx.lineTo(ww / 2 - 3.2, -5.4); ctx.stroke(); }
    if (!low && !PUSH) { // v3.6 cloth tension folds radiating from the chest toward the belt + hem shadow
      ctx.fillStyle = cool(tint(pal.top, -0.3)); ctx.beginPath();
      ctx.moveTo(-cw / 2 + 1.5, -12); ctx.quadraticCurveTo(-1.5, -7.5, 0.5, -4.2); ctx.quadraticCurveTo(-2.5, -7.2, -cw / 2 + 1.2, -10.4); ctx.closePath();
      ctx.moveTo(cw / 2 - 1, -7.5); ctx.quadraticCurveTo(3, -5.6, 1.6, -3.6); ctx.quadraticCurveTo(3.8, -4.8, cw / 2 - 0.6, -6.2); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint(pal.top, 0.28); ctx.globalAlpha *= 0.7; ctx.beginPath(); ctx.moveTo(cw / 2 - 1.8, -15.5); ctx.quadraticCurveTo(cw / 4, -13.6, 2.2, -12.6); ctx.quadraticCurveTo(cw / 4, -14.6, cw / 2 - 1.2, -16.6); ctx.closePath(); ctx.fill(); ctx.globalAlpha /= 0.7;
    }
    if (look.bodyLines === 'wrap' || look.bodyLines === 'robe') {
      ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3.5, -22); ctx.lineTo(3.8, -9.5); ctx.moveTo(4, -22); ctx.lineTo(0.8, -15.5); ctx.stroke();
      ctx.strokeStyle = look.bodyLines === 'robe' ? pal.accent : tint(pal.top, -0.25); ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(-3.1, -21.6); ctx.lineTo(3.4, -10.2); ctx.stroke();
      if (l35.robeTrim && !low) { ctx.fillStyle = pal.belt; for (let k = 0; k < 5; k++) ctx.fillRect(-2.8 + k * 1.3, -21 + k * 2.3, 0.8, 0.8); }
    } else if (look.bodyLines === 'gi38') { // v3.8 Kaizen: wrap-front gi over a dark undershirt, two bold lapel bands
      ctx.fillStyle = '#1e1a26'; ctx.beginPath(); ctx.moveTo(-cw / 2 + 2.6, -24); ctx.lineTo(cw / 2 - 1.6, -24); ctx.lineTo(1.8, -12.8); ctx.closePath(); ctx.fill();
      const lap = tint(pal.top, -0.12); ctx.lineCap = 'butt';
      seg(ctx, [cw / 2 - 1.4, -23.6, 2.2, -12.6], 3.4, OUT); seg(ctx, [cw / 2 - 1.4, -23.6, 2.2, -12.6], 1.7, cool(tint(pal.top, -0.3)));
      seg(ctx, [-cw / 2 + 2.2, -23.8, 3.6, -10.6, ww / 2 + 0.6, -6], 3.6, OUT); seg(ctx, [-cw / 2 + 2.2, -23.8, 3.6, -10.6, ww / 2 + 0.6, -6], 1.9, lap);
      ctx.lineCap = 'round';
    } else if (look.bodyLines === 'tank') {
      ctx.fillStyle = pal.skin; ctx.beginPath(); ctx.moveTo(-cw / 2 + 2.4, -23.5); ctx.quadraticCurveTo(0.5, -16.4, cw / 2 - 2.2, -23.5); ctx.fill();
      if (!low) { ctx.fillStyle = pal.skinD; ctx.beginPath(); ctx.moveTo(-cw / 2 + 2.4, -23.5); ctx.quadraticCurveTo(-1.5, -17.6, -0.8, -17.4); ctx.lineTo(-2, -23.5); ctx.fill(); ctx.strokeStyle = tint(pal.skin, -0.4); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(-1, -21.5); ctx.quadraticCurveTo(1, -19.6, 3, -21.6); ctx.stroke(); }
      ctx.strokeStyle = pal.belt; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-cw / 2 + 1.6, -22); ctx.quadraticCurveTo(0.5, -15.6, cw / 2 - 1.4, -22); ctx.stroke();
      if (l35.trim === 'accent') { ctx.strokeStyle = pal.accent; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-ww / 2 + 0.5, -3.6); ctx.lineTo(ww / 2 - 0.2, -3.8); ctx.stroke(); }
    } else if (look.bodyLines === 'vest') {
      ctx.fillStyle = tint(pal.top, 0.15); ctx.fillRect(-cw / 2, -22, 3, 22); ctx.fillStyle = tint(pal.top, -0.35); for (let y = -19; y < -2; y += 4) ctx.fillRect(-cw / 2 + 0.6, y, 1.6, 1.4);
      if (l35.rivets) { ctx.fillStyle = '#c9ccd4'; for (let y = -20; y < -4; y += 4) { ctx.beginPath(); ctx.arc(cw / 2 - 1.6, y, 0.6, 0, TAU); ctx.fill(); } }
    } else if (look.bodyLines === 'suit') {
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-cw / 2 + 2, -20); ctx.quadraticCurveTo(0, -14, cw / 2 - 1, -18); ctx.moveTo(-ww / 2 + 1, -2); ctx.lineTo(cw / 2 - 1, -12); ctx.stroke();
      if (l35.panels && !low) { ctx.strokeStyle = tint(pal.top, -0.5); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(-1.5, -20); ctx.quadraticCurveTo(-2.5, -10, -0.5, -3); ctx.stroke(); ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.moveTo(0, -22.3); ctx.lineTo(1.4, -20.4); ctx.lineTo(0, -18.6); ctx.lineTo(-1.4, -20.4); ctx.fill(); }
    } else if (look.bodyLines === 'armor') {
      ctx.fillStyle = tint(pal.top, 0.2); for (let y = -20; y < -2; y += 5.2) { ctx.beginPath(); ctx.moveTo(-cw / 2, y); ctx.lineTo(cw / 2 + 1, y - 0.8); ctx.lineTo(cw / 2 + 1, y + 1.4); ctx.lineTo(-cw / 2, y + 2.2); ctx.fill(); }
      if (!low) { ctx.strokeStyle = tint(pal.top, -0.45); ctx.lineWidth = 0.5; for (let y = -20; y < -2; y += 5.2) { ctx.beginPath(); ctx.moveTo(-cw / 2, y + 2.2); ctx.lineTo(cw / 2 + 1, y + 1.4); ctx.stroke(); } }
      ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(1.5, -14, 1.9, 0, TAU); ctx.fill();
      if (!low) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha *= 0.8; ctx.beginPath(); ctx.arc(1.0, -14.6, 0.55, 0, TAU); ctx.fill(); ctx.globalAlpha /= 0.8; }
    }
    if (!low && (look.bodyLines === 'tank' || look.bodyLines === 'vest' || bare)) { // v3.6 collarbones + sternum notch
      const sk = tint(pal.skin, -0.42);
      ctx.strokeStyle = sk; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(1.4, -21.4); ctx.quadraticCurveTo(cw / 4 + 0.5, -22.4, cw / 2 - 1.2, -22.9); ctx.moveTo(-0.4, -21.4); ctx.quadraticCurveTo(-cw / 5, -22.2, -cw / 2 + 2.6, -22.8); ctx.stroke();
      ctx.strokeStyle = tint(pal.skin, 0.3); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(2.2, -22.2); ctx.quadraticCurveTo(cw / 4 + 0.5, -23.1, cw / 2 - 1.8, -23.5); ctx.stroke();
      ctx.fillStyle = sk; ctx.beginPath(); ctx.ellipse(0.5, -21.0, 0.7, 0.5, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
    torsoPath(); ctx.lineWidth = 0.7; ctx.strokeStyle = OUT; ctx.stroke();
    if (l35.traps) {
      const tc = bare || look.bodyLines === 'vest' ? pal.skin : pal.top;
      ctx.beginPath(); ctx.moveTo(-cw / 2 + 2.5, -22.2); ctx.quadraticCurveTo(-2.2, -25.2, 0.0, -26.4); ctx.lineTo(3.0, -26.0); ctx.quadraticCurveTo(5, -24.2, cw / 2 - 2, -22.4); ctx.closePath();
      ctx.lineWidth = LW * 1.5; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = tc; ctx.fill();
      ctx.fillStyle = tint(tc, -0.3); ctx.beginPath(); ctx.moveTo(-cw / 2 + 2.5, -22.2); ctx.quadraticCurveTo(-2.2, -25.2, 0.0, -26.4); ctx.lineTo(0.6, -23); ctx.closePath(); ctx.fill();
    }
    if (has('harness')) { seg(ctx, [-cw / 2 + 1, -19.5, ww / 2 - 1, -2], 3.4, OUT); seg(ctx, [-cw / 2 + 1, -19.5, ww / 2 - 1, -2], 2.2, pal.wrist); seg(ctx, [cw / 2 - 2, -19.5, -ww / 2 + 1, -2], 3.4, OUT); seg(ctx, [cw / 2 - 2, -19.5, -ww / 2 + 1, -2], 2.2, pal.wrist); ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(0, -10.5, 2.1, 0, TAU); ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = OUT; ctx.stroke(); if (!low) { ctx.fillStyle = tint(pal.accent, 0.5); ctx.beginPath(); ctx.arc(-0.5, -11.1, 0.7, 0, TAU); ctx.fill(); } }
    if (has('collar')) { shape(ctx, [-3.6, -22.8, 0.6, -14, 5, -22.8, 3, -23.8, 0.6, -18, -1.6, -23.8], pal.belt, 1); }
    if (has('jacket')) {
      shape(ctx, [-4.4, -22.4, 1.4, -21.6, 3.4, -15.5, -1.2, -18.2], pal.topL, 1);
      shape(ctx, [6, -22.4, 1.8, -21.6, 3.4, -15.5], pal.topL, 1);
      seg(ctx, [1.6, -20, 1.6, -1], 0.9, tint(pal.top, -0.45));
      if (l35.zip) { ctx.fillStyle = '#d8dce4'; for (let y = -15; y < -1; y += 1.4) ctx.fillRect(1.9, y, 0.7, 0.6); ctx.fillRect(1.5, -8, 1.4, 1.9); }
      else { ctx.fillStyle = pal.belt; ctx.fillRect(1.0, -14, 1.3, 1.3); ctx.fillRect(1.0, -9, 1.3, 1.3); }
      if (l35.bolt && !low) { ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-cw / 2 + 1.5, -18); ctx.lineTo(-2, -14); ctx.lineTo(-2.6, -15.6); ctx.lineTo(-0.6, -10); ctx.stroke(); }
    }
    if (l35.beads && !low) { ctx.fillStyle = pal.wrist; ctx.strokeStyle = OUT; ctx.lineWidth = 0.35; for (let k = 0; k < 6; k++) { const a = 0.4 + k * 0.4; ctx.beginPath(); ctx.arc(Math.cos(a) * 3.6 + 0.6, -22 + Math.sin(a) * 3.4, 0.75, 0, TAU); ctx.fill(); ctx.stroke(); } }
    if (l35.mala) { // Kaizen: heavy wooden prayer beads with a red tassel
      const bc = '#8a5a34'; ctx.lineWidth = 0.45; ctx.strokeStyle = OUT;
      for (let k = 0; k < 8; k++) { const a = 0.15 + k * 0.4, bx = Math.cos(a) * 4.6 + 0.6, by = -21.8 + Math.sin(a) * 5.2; ctx.fillStyle = k === 3 ? '#c23a2a' : bc; ctx.beginPath(); ctx.arc(bx, by, 0.95, 0, TAU); ctx.fill(); ctx.stroke(); if (!low) { ctx.fillStyle = 'rgba(255,230,190,0.6)'; ctx.beginPath(); ctx.arc(bx - 0.3, by - 0.35, 0.3, 0, TAU); ctx.fill(); } }
      if (!low) { ctx.fillStyle = '#c23a2a'; ctx.beginPath(); const tx = Math.cos(1.35) * 4.6 + 0.6, ty = -21.8 + Math.sin(1.35) * 5.2; ctx.moveTo(tx - 0.6, ty + 0.8); ctx.lineTo(tx + 0.6, ty + 0.8); ctx.lineTo(tx + 1.0 + sway * 0.1, ty + 3.6); ctx.lineTo(tx - 0.9 + sway * 0.1, ty + 3.6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    }
    if (has('sash')) {
      shape(ctx, [-ww / 2 - 1, -7, ww / 2 + 1, -8.4, ww / 2 + 1.2, -3.2, -ww / 2 - 1.2, -2], pal.accent, 1);
      if (!low) { ctx.fillStyle = tint(pal.accent, -0.3); ctx.beginPath(); ctx.moveTo(-ww / 2 - 1.2, -4.2); ctx.lineTo(ww / 2 + 1.2, -5.4); ctx.lineTo(ww / 2 + 1.2, -3.2); ctx.lineTo(-ww / 2 - 1.2, -2); ctx.fill(); }
      seg(ctx, [-ww / 2 - 0.6, -6.6, ww / 2 + 0.8, -8], 0.7, pal.belt); seg(ctx, [-ww / 2 - 0.8, -2.5, ww / 2 + 1, -3.6], 0.7, pal.belt);
    }
    shape(ctx, [-ww / 2 - 1.5, -3.5, ww / 2 + 1.5, -3.5, ww / 2 + 1.5, 1.1, -ww / 2 - 1.5, 1.1], pal.belt, 1.1);
    if (!low) { ctx.fillStyle = tint(pal.belt, -0.32); ctx.fillRect(-ww / 2 - 1.5, -0.6, ww + 3, 1.7); seg(ctx, [-ww / 2, -2.6, ww / 2, -2.6], 0.6, tint(pal.belt, 0.45)); }
    if (look.belt === 'knot') { shape(ctx, [ww / 2 - 1.4, -4.0, ww / 2 + 2.5, -2.8, ww / 2 + 2.3, 0.7, ww / 2 - 1.6, 1.5], tint(pal.belt, -0.15), 1); if (!low) seg(ctx, [ww / 2 - 0.6, -2.8, ww / 2 + 1.6, -2.2], 0.5, tint(pal.belt, 0.4)); }
    else if (look.belt === 'buckle') { shape(ctx, [ww / 2 - 3.4, -4.1, ww / 2 + 0.9, -4.1, ww / 2 + 0.9, 1.7, ww / 2 - 3.4, 1.7], pal.accent, 1); ctx.fillStyle = tint(pal.accent, 0.5); ctx.fillRect(ww / 2 - 2.4, -3.1, 1.3, 1.3); if (!low) { ctx.strokeStyle = tint(pal.accent, -0.4); ctx.lineWidth = 0.5; ctx.strokeRect(ww / 2 - 2.6, -3.3, 2.8, 4.2); } }
    if (has('sashTail')) strand(ctx, -ww / 2, -1, t, 11, pal.belt, 2.7, 1, 1.6, -1, 7, wnd, low);
    if (l35.chain) { // Brakk: sagging steel chain off the belt
      const pts = []; for (let k = 0; k <= 7; k++) { const u = k / 7; pts.push([ww / 2 + 0.5 - u * (ww + 2), 0.2 + Math.sin(u * Math.PI) * 4.6 + Math.sin(t * 0.1 + u * 3) * 0.3 * (sec ? 1 + Math.abs(sec.hx) * 3 : 1)]); }
      for (let k = 0; k < pts.length; k++) { const [x, y] = pts[k], an = k % 2 ? 0.2 : 1.5; ctx.beginPath(); ctx.ellipse(x, y, 1.15, 0.7, an, 0, TAU); ctx.lineWidth = 1.5; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 0.7; ctx.strokeStyle = k % 2 ? '#d9dce4' : '#9ba0ac'; ctx.stroke(); }
    }
    if (l35.pouch) { shape(ctx, [-ww / 2 - 1.2, -2.6, -ww / 2 + 2.6, -2.6, -ww / 2 + 2.8, 3.2, -ww / 2 - 1.0, 3.2], '#7a5a3a', 0.9); shape(ctx, [-ww / 2 - 1.3, -2.8, -ww / 2 + 2.8, -2.8, -ww / 2 + 2.6, -0.6, -ww / 2 - 1.1, -0.6], '#5e4329', 0.8); if (!low) { ctx.fillStyle = '#d0c090'; ctx.fillRect(-ww / 2 + 0.4, -1.4, 0.9, 0.9); } }
    if (has('scarf') || has('scarfY')) {
      ctx.beginPath(); ctx.ellipse(0.5, -21.6, cw / 2 + 1.2, 4.2, 0.08, 0, TAU); ctx.lineWidth = LW * 2.2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = pal.accent; ctx.fill();
      ctx.fillStyle = pal.accentD; ctx.beginPath(); ctx.ellipse(-1.2, -20.3, cw / 2 - 1, 2.3, 0.1, 0, Math.PI); ctx.fill();
      if (!low) { seg(ctx, [-cw / 2 + 2.5, -23.8, cw / 2 - 1, -23.6], 0.9, tint(pal.accent, 0.4)); ctx.strokeStyle = tint(pal.accent, -0.45); ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(-2, -24.6); ctx.quadraticCurveTo(-1, -21.6, -2.6, -18.6); ctx.moveTo(2.6, -24.8); ctx.quadraticCurveTo(3.6, -21.8, 2.4, -18.4); ctx.stroke(); }
      if (has('scarf')) shape(ctx, [-2, -19.5, 6.5, -20, 4, -12], pal.accent, 1.1);
    }
    ctx.restore();

    if (!low) { ao(ctx, neck[0] + 0.5, neck[1] + 1.5, 6.5 * sw0, 3.2, 0.42); }
    // neck (thicker with a tendon line for the big builds)
    const nW = fem ? 3.9 : 5.0 * mus * (PUSH ? 1.18 : 1); // v3.8 Kaizen: thick neck
    limbChain(ctx, [{ a: [neck[0], neck[1] + 1], b: [hc[0] - 0.3, hc[1] + r * 0.45], wa: nW * 1.1, wb: nW * 0.88, bulge: 0, bt: 0.5, skin: 1, col: pal.skinD, colD: tint(pal.skin, -0.42), colDD: tint(pal.skin, -0.55), colL: pal.skin, cut: !fem ? [[0.15, 0.3, 3]] : null, band: l35.choker ? [0.42, '#2a2238', 1.3] : null }], low, null);
    if (l35.choker) { const c = [neck[0] + (hc[0] - neck[0]) * 0.3 + 1, neck[1] + (hc[1] - neck[1]) * 0.3 + 1.2]; ctx.fillStyle = '#e8e4ff'; ctx.beginPath(); ctx.arc(c[0], c[1], 0.95, 0, TAU); ctx.fill(); ctx.lineWidth = 0.45; ctx.strokeStyle = OUT; ctx.stroke(); }

    if (!low) ao(ctx, hc[0] - 0.4, hc[1] + r * 0.82, r * 0.75, r * 0.42, 0.5, ha);
    // ---------- front leg ----------
    if (!low) ao(ctx, hip[0] + 1.5, hip[1] + 0.5, 7, 4.2, 0.4);
    limbChain(ctx, legSegs(fK, fA, false), low, rim);
    legDeco(fK, fA, false);
    boot(ctx, fA, p.fh - p.fk, pal.boots, bk, low, bsc, pal.wrist);
    if (dmg === 2 && !l35.thighBoot) { const ank = [fK[0] + (fA[0] - fK[0]) * 0.52, fK[1] + (fA[1] - fK[1]) * 0.52]; tornEdge(ctx, fK, ank, 0.62, leg * 0.5, pal.pants, 2.4, 3); }
    if (l35.tabard) { // Mira: dawn tabard with a sun emblem hanging from the belt
      ctx.save(); ctx.translate(hip[0] + 1.6, hip[1] + 0.5); ctx.rotate(-(p.fh + p.bh) * 0.3 - sway * 0.03 - (sec ? sec.hx * 0.25 : 0));
      const hw = 3.4, L = 15;
      shape(ctx, [-hw, 0, hw, 0, hw * 0.92, L, 0, L + 3.2, -hw * 0.92, L], tint(pal.top, 0.1), LW * 1.5);
      if (!low) { ctx.fillStyle = tint(pal.top, -0.25); ctx.beginPath(); ctx.moveTo(-hw, 0); ctx.lineTo(-0.6, 0); ctx.lineTo(-0.4, L + 2.8); ctx.lineTo(-hw * 0.92, L); ctx.fill(); }
      ctx.strokeStyle = pal.belt; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-hw * 0.78, 1); ctx.lineTo(-hw * 0.72, L - 0.4); ctx.lineTo(0, L + 2.2); ctx.lineTo(hw * 0.72, L - 0.4); ctx.lineTo(hw * 0.78, 1); ctx.stroke();
      ctx.fillStyle = pal.belt; ctx.beginPath(); ctx.arc(0, 6.5, 1.6, 0, TAU); ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = OUT; ctx.stroke();
      if (!low) { ctx.strokeStyle = pal.belt; ctx.lineWidth = 0.55; ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = k * TAU / 8; ctx.moveTo(Math.cos(a) * 2.1, 6.5 + Math.sin(a) * 2.1); ctx.lineTo(Math.cos(a) * 3.0, 6.5 + Math.sin(a) * 3.0); } ctx.stroke(); }
      ctx.restore();
    }
    if (has('robe')) {
      const a = p.fh * 0.45; ctx.save(); ctx.translate(hip[0] + 1.5, hip[1] + 1); ctx.rotate(-a);
      shape(ctx, [-6, 0, 6, 0, 7, 19, 0, 20.8, -6.6, 19], pal.top, LW * 1.6);
      if (!low) { ctx.fillStyle = pal.topD; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-1, 0); ctx.lineTo(-2, 19.8); ctx.lineTo(-6.6, 19); ctx.fill(); }
      ctx.fillStyle = pal.accent; ctx.fillRect(-6.7, 16.8, 13.6, 2.3);
      seg(ctx, [-1, 2, -2, 16], 0.6, tint(pal.top, -0.45)); seg(ctx, [3, 3, 3.6, 16], 0.5, tint(pal.top, -0.45)); ctx.restore();
    }
    if (look.beltTails && !has('sashTail') && !PUSH) strand(ctx, hip[0] + 3, hip[1] - 1, t, PUSH ? 5 : 10, has('sash') ? pal.accent : pal.belt, PUSH ? 3 : 2.3, 0.6, 2.2, -1, 6, wnd, low);

    // ---------- front arm ----------
    if (!low) ao(ctx, fsP[0] + td[0] * -2, fsP[1] + td[1] * -2, 6, 4.5, 0.38, p.torso);
    limbChain(ctx, armSegs(fsP, fE, fH, false), low, rim);
    armDeco(fsP, fE, fH, false);
    hand(ctx, fH, l35.mechArm ? (f.flash > 0 ? '#e8ecf2' : '#8f9aae') : gloveCol(pal.skin), p.open, handAng(fE, fH), low, hk, l35.knuckles ? '#c9ccd4' : null, !glove && !l35.mechArm);
    if (dmg && !bare) tornEdge(ctx, fsP, fE, 0.86, arm * 0.62, pal.sleeve, 2.4, 5);
    if (l35.steam && !low && !ghost) { // Juno: vented steam off the forged arm, harder when attacking
      const hard = mood === 'attack' || mood === 'shout' ? 1 : 0.45, F = frame(fE, fH);
      for (let i = 0; i < 3; i++) { const ph = ((t * 0.035 + i / 3) % 1), c = [fE[0] + F.u[0] * 2 - ph * 3, fE[1] + F.u[1] * 2 - 2 - ph * 9];
        ctx.fillStyle = `rgba(235,238,245,${(1 - ph) * 0.42 * hard})`; ctx.beginPath(); ctx.arc(c[0], c[1], 1 + ph * 2.6, 0, TAU); ctx.fill(); }
    }
    if (has('pauldron')) {
      const pk = b.arm / 6.8, pu = frame(fsP, fE).u;
      ctx.save(); ctx.translate(fsP[0] + pu[0] * 2.6, fsP[1] + pu[1] * 2.6); ctx.rotate(p.fs * 0.4 - 0.2 + p.torso); ctx.scale(pk, pk);
      ctx.beginPath(); ctx.moveTo(-7, 2); ctx.quadraticCurveTo(-6.5, -6, 0, -6.6); ctx.quadraticCurveTo(6.5, -6, 7, 2); ctx.quadraticCurveTo(0, 0.6, -7, 2); ctx.closePath();
      ctx.lineWidth = LW * 2; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = pal.accent; ctx.fill();
      ctx.fillStyle = pal.accentD; ctx.beginPath(); ctx.moveTo(-7, 2); ctx.quadraticCurveTo(0, 0.6, 7, 2); ctx.lineTo(6, -1); ctx.quadraticCurveTo(0, -2, -6.4, -1); ctx.fill();
      if (!low) { ctx.fillStyle = pal.accentL; ctx.beginPath(); ctx.ellipse(-1.5, -4.2, 3.2, 1.1, -0.2, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(-2.4, -4.6, 1.1, 0.45, -0.2, 0, TAU); ctx.fill(); if (rim) { ctx.strokeStyle = rim; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-6.6, 1.2); ctx.quadraticCurveTo(-6.4, -4, -3, -5.8); ctx.stroke(); } }
      ctx.fillStyle = '#d8ccb0'; for (const x of [-3.6, 0, 3.6]) { ctx.beginPath(); ctx.arc(x, -1.6, 0.8, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    // ---------- head ----------
    ctx.save();
    ctx.translate(hc[0], hc[1]); ctx.rotate(ha);
    const fm = def.forms && def.forms[f.form];
    if (f.form > 0 && fm && !low && f.flash <= 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      KF.drawGlow(ctx, fm.aura || pal.hair, 0, -r * 0.8, r * ((g ? 2.9 : 2.3) + 0.15 * Math.sin(t * 0.25)), (g ? 0.5 : 0.32) + 0.05 * Math.min(3, f.form));
      ctx.restore(); if (alpha0 < 1) ctx.globalAlpha = alpha0;
    }
    drawHead(ctx, f, def, r, pal, p, look, low, t, l35, mood);
    drawHair(ctx, def, r, pal, f.form, t, low, wind);
    if (l35.sidelock) drawSidelock(ctx, r, pal, wind, low);
    drawBangs(ctx, def, r, pal, f.form, look, wind, low);
    if (has('horns')) {
      const hK = l35.hornK || 1; ctx.save(); ctx.translate(0, -r * 0.85); ctx.scale(hK, hK); ctx.translate(0, r * 0.85);
      shape(ctx, [r * 0.15, -r * 0.88, r * 0.6, -r * 0.78, r * 1.35, -r * 2.1, r * 0.66, -r * 1.3], '#efe6cf', 1.2);
      shape(ctx, [-r * 0.45, -r * 0.92, -r * 0.05, -r * 0.98, r * 0.2, -r * 2.2, -r * 0.22, -r * 1.35], '#d8ccb0', 1.2);
      if (!low) { seg(ctx, [r * 0.5, -r * 0.95, r * 1.05, -r * 1.8], 0.6, '#fffaf0'); ctx.strokeStyle = '#a89c80'; ctx.lineWidth = 0.45; ctx.beginPath(); for (const k of [0.3, 0.5]) { ctx.moveTo(r * (0.3 + k * 0.6), -r * (0.9 + k * 0.9)); ctx.lineTo(r * (0.55 + k * 0.6), -r * (0.82 + k * 0.9)); } ctx.stroke(); }
      ctx.restore();
    }
    if (has('circlet')) {
      ctx.beginPath(); ctx.arc(0, 0, r * 0.97, -0.32, -2.75, true); ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = pal.accent; ctx.stroke();
      if (!low) { ctx.beginPath(); ctx.arc(0, 0, r * 0.97, -0.9, -1.6, true); ctx.lineWidth = 0.5; ctx.strokeStyle = tint(pal.accent, 0.55); ctx.stroke(); }
      ctx.fillStyle = pal.belt; ctx.beginPath(); ctx.arc(r * 0.92, -r * 0.32, 1.5, 0, TAU); ctx.fill(); ctx.lineWidth = 0.7; ctx.strokeStyle = OUT; ctx.stroke();
    }
    if (has('ribbon')) { ctx.beginPath(); ctx.arc(0, 0, r * 1.01, -0.6, -2.7, true); ctx.lineWidth = 2.7; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 1.6; ctx.strokeStyle = pal.accent; ctx.stroke(); }
    if (has('goggles')) {
      ctx.beginPath(); ctx.arc(0, 0, r * 1.02, -0.3, -2.85, true); ctx.lineWidth = 2.8; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 1.8; ctx.strokeStyle = '#2a2f3a'; ctx.stroke();
      for (const [gx, gy] of [[r * 0.62, -r * 0.84], [r * 0.05, -r * 1.04]]) {
        ctx.beginPath(); ctx.arc(gx, gy, r * 0.35, 0, TAU); ctx.fillStyle = '#ffd23a'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = OUT; ctx.stroke();
        ctx.beginPath(); ctx.arc(gx, gy, r * 0.22, 0, TAU); ctx.fillStyle = '#7fe8ff'; ctx.fill();
        if (!low) { ctx.fillStyle = '#3aa8d0'; ctx.beginPath(); ctx.arc(gx + r * 0.05, gy + r * 0.06, r * 0.13, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#ffffff'; ctx.fillRect(gx - r * 0.13, gy - r * 0.13, 1.1, 1.1);
      }
    }
    ctx.restore();

    // forearm + fist again on top of the head (guard / block hands in front of the face)
    if (Math.hypot(fH[0] - hc[0], fH[1] - hc[1]) < r * 2.6 || Math.hypot(fE[0] - hc[0], fE[1] - hc[1]) < r * 1.9) { const fa = armSegs(fsP, fE, fH, false)[1]; limbChain(ctx, [fa], low, rim); // v3.6 LOD: only when the hand overlaps the head armDeco(fE, fE, fH, false, true);
      hand(ctx, fH, l35.mechArm ? (f.flash > 0 ? '#e8ecf2' : '#8f9aae') : gloveCol(pal.skin), p.open, handAng(fE, fH), low, hk, l35.knuckles ? '#c9ccd4' : null, !glove && !l35.mechArm); }
    if (KF.drawDamage && f.maxHp) KF.drawDamage(ctx, f, { hip, neck, fK, bK, fA, bA, fE, bE, fsP, bsP, hc, r, pal, low, t });
    ctx.restore();
    KF._rim = null; PUSH = 0; LW = 1.34; OFX = -0.9; OFY = 0.85;
  };
})();
