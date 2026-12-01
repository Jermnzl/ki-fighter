// Procedural fighter renderer: a jointed skeleton drawn with outlined strokes.
'use strict';
(function () {
  const OUT = '#140c16';
  const KEYS = ['hx', 'hy', 'rot', 'torso', 'head', 'fs', 'fe', 'bs', 'be', 'fh', 'fk', 'bh', 'bk', 'open', 'mouth'];
  KF.POSE_KEYS = KEYS;
  const base = { hx: 0, hy: 3, rot: 0, torso: 0.12, head: 0, fs: 0.9, fe: 1.7, bs: 0.45, be: 1.9, fh: 0.38, fk: 0.32, bh: -0.3, bk: 0.3, open: 0, mouth: 0 };
  const mk = (o) => Object.assign({}, base, o);
  const P = (KF.POSES = {
    guard: mk({}),
    jab: mk({ torso: 0.3, fs: 1.62, fe: 0.05, bs: 0.5, be: 2.0, fh: 0.48, fk: 0.38, bh: -0.42, bk: 0.25, hx: 3 }),
    jabW: mk({ torso: 0.05, fs: 0.7, fe: 2.0 }),
    straight: mk({ torso: 0.45, bs: 1.62, be: 0.05, fs: 0.55, fe: 1.9, fh: 0.55, fk: 0.45, bh: -0.5, bk: 0.1, hx: 5 }),
    straightW: mk({ torso: -0.05, bs: 0.1, be: 2.2 }),
    upper: mk({ torso: -0.15, fs: 2.8, fe: 0.35, bs: 0.3, be: 1.8, fh: 0.3, fk: 0.1, bh: -0.3, bk: 0.2, hy: -3 }),
    upperW: mk({ torso: 0.35, fs: 0.2, fe: 2.0, hy: 7, fk: 0.7, bk: 0.6 }),
    kickA: mk({ torso: -0.25, fh: 1.55, fk: 0.05, bh: -0.15, bk: 0.1, fs: 0.3, fe: 1.9, bs: -0.4, be: 1.2, hy: -1 }),
    kickAW: mk({ torso: 0.0, fh: 1.0, fk: 1.6, bh: -0.15, bk: 0.2 }),
    kickB: mk({ torso: -0.6, fh: 2.15, fk: 0.0, bh: -0.2, bk: 0.05, fs: -0.2, fe: 1.6, bs: 0.6, be: 1.5, hy: -3 }),
    kickBW: mk({ torso: -0.1, fh: 1.3, fk: 2.0, bh: -0.2, bk: 0.2, hy: 1 }),
    airP: mk({ torso: 0.35, fs: 1.7, fe: 0.05, bs: 0.4, be: 2.0, fh: 0.9, fk: 1.4, bh: 0.3, bk: 1.2 }),
    elbow: mk({ torso: 0.5, fs: 1.9, fe: 1.4, bs: 0.2, be: 2.0, fh: 0.6, fk: 0.5, bh: -0.55, bk: 0.15, hx: 5, hy: 2 }),
    elbowW: mk({ torso: -0.1, fs: 0.3, fe: 2.4, hy: 4 }),
    airP2: mk({ torso: 0.4, bs: 1.7, be: 0.05, fs: 0.5, fe: 2.0, fh: 1.0, fk: 1.5, bh: 0.2, bk: 1.1 }),
    airK2: mk({ torso: -0.35, fh: 1.6, fk: 0.0, bh: 0.5, bk: 1.6, fs: 0.4, fe: 1.8, bs: -0.4, be: 1.2 }),
    smashW: mk({ torso: -0.5, fs: 2.9, fe: 0.4, bs: 2.7, be: 0.5, fh: 0.9, fk: 1.6, bh: 0.4, bk: 1.4 }),
    smash: mk({ torso: 0.55, fs: 1.2, fe: 0.1, bs: 1.0, be: 0.2, fh: 0.5, fk: 0.9, bh: -0.2, bk: 1.2 }),
    hammerW: mk({ torso: -0.35, fs: 2.9, fe: 0.3, bs: 2.8, be: 0.4, hy: -2 }),
    hammer: mk({ torso: 0.7, fs: 1.0, fe: 0.1, bs: 0.9, be: 0.2, fh: 0.7, fk: 0.9, bh: -0.5, bk: 0.3, hy: 8, hx: 4 }),
    burst: mk({ torso: -0.25, head: -0.35, fs: -0.9, fe: 0.2, bs: -1.1, be: 0.2, fh: 0.5, fk: 0.3, bh: -0.5, bk: 0.3, mouth: 1, open: 1 }),
    tech: mk({ torso: 0.3, fh: 1.2, fk: 1.9, bh: 0.9, bk: 1.9, fs: 1.0, fe: 1.8, bs: 0.8, be: 1.9 }),
    sdash: mk({ torso: 0.95, fs: 1.3, fe: 0.4, bs: -0.6, be: 0.4, fh: -0.4, fk: 0.4, bh: -0.7, bk: 0.8 }),
    airK: mk({ torso: 0.3, fh: 1.25, fk: 0.0, bh: 0.4, bk: 1.4, fs: 0.2, fe: 1.6, bs: -0.5, be: 1.0 }),
    blast: mk({ torso: 0.25, fs: 1.6, fe: 0.0, open: 1, bs: 0.4, be: 1.6, fh: 0.5, fk: 0.35, bh: -0.45, bk: 0.2 }),
    charge: mk({ torso: -0.08, head: -0.18, fs: 0.55, fe: 0.5, bs: -0.55, be: 0.5, fh: 0.55, fk: 0.6, bh: -0.55, bk: 0.6, hy: 6, mouth: 1 }),
    beamStart: mk({ torso: -0.25, fs: -0.75, fe: 1.7, bs: -0.85, be: 1.5, fh: 0.55, fk: 0.5, bh: -0.55, bk: 0.35, hy: 5, open: 1 }),
    beamFire: mk({ torso: 0.3, fs: 1.55, fe: 0.0, bs: 1.45, be: 0.05, fh: 0.65, fk: 0.5, bh: -0.6, bk: 0.1, hy: 5, open: 1, mouth: 1 }),
    block: mk({ torso: 0.05, fs: 1.25, fe: 2.35, bs: 1.05, be: 2.45, fh: 0.3, fk: 0.45, bh: -0.35, bk: 0.4, hy: 5 }),
    hit: mk({ torso: -0.45, head: -0.3, fs: -0.3, fe: 0.5, bs: -0.6, be: 0.6, fh: 0.2, fk: 0.2, bh: -0.4, bk: 0.3, hx: -3, mouth: 1 }),
    launch: mk({ torso: -0.5, head: -0.4, fs: -1.2, fe: 0.4, bs: -1.6, be: 0.3, fh: 0.5, fk: 0.6, bh: -0.3, bk: 0.8, mouth: 1 }),
    down: mk({ rot: -1.5708, hy: 25, torso: -0.05, head: 0.1, fs: -0.2, fe: 0.4, bs: 0.6, be: 0.3, fh: 0.1, fk: 0.15, bh: -0.15, bk: 0.4 }),
    transform: mk({ torso: -0.2, head: -0.4, fs: 0.45, fe: 0.35, bs: -0.45, be: 0.35, fh: 0.6, fk: 0.65, bh: -0.6, bk: 0.65, hy: 7, mouth: 1 }),
    win: mk({ torso: -0.05, fs: 2.55, fe: 0.75, bs: 0.3, be: 1.9, fh: 0.2, fk: 0.05, bh: -0.2, bk: 0.05, hy: 0 }),
    jump: mk({ fh: 1.1, fk: 1.7, bh: 0.5, bk: 1.5, hy: 0 }),
    fall: mk({ fh: 0.6, fk: 0.9, bh: 0.1, bk: 1.0, hy: 0, fs: 1.2, fe: 1.2 }),
    fly: mk({ torso: 0.15, fh: 0.15, fk: 0.45, bh: -0.15, bk: 0.75, hy: 0 }),
    flyF: mk({ torso: 0.7, fh: -0.25, fk: 0.5, bh: -0.45, bk: 0.9, fs: 0.6, fe: 1.8, bs: -0.3, be: 1.4, hy: 0 }),
    flyB: mk({ torso: -0.25, fh: 0.5, fk: 0.6, bh: 0.1, bk: 0.8, hy: 0 }),
    dash: mk({ torso: 0.75, fs: -0.5, fe: 0.3, bs: -0.75, be: 0.3, fh: 0.6, fk: 1.0, bh: -0.6, bk: 0.6, hy: 6 }),
    // v3.1 intro and win poses
    introA: mk({ torso: 0.2, head: 0.1, fs: 1.45, fe: 0.25, bs: 0.6, be: 2.1, fh: 0.55, fk: 0.55, bh: -0.55, bk: 0.4, hy: 5, open: 1 }),
    introB: mk({ torso: -0.1, head: -0.15, fs: 0.35, fe: 2.2, bs: 0.25, be: 2.3, fh: 0.25, fk: 0.1, bh: -0.25, bk: 0.1, hy: 0 }),
    introC: mk({ torso: 0.05, head: -0.2, fs: -0.6, fe: 0.6, bs: -0.7, be: 0.6, fh: 0.45, fk: 0.4, bh: -0.45, bk: 0.4, hy: 4, mouth: 1 }),
    winCross: mk({ torso: -0.08, head: -0.12, fs: 0.95, fe: 2.6, bs: 0.85, be: 2.7, fh: 0.18, fk: 0.05, bh: -0.18, bk: 0.05, hy: 0 }),
    winPump: mk({ torso: -0.12, head: -0.25, fs: 2.9, fe: 0.15, bs: -0.5, be: 1.1, fh: 0.25, fk: 0.1, bh: -0.3, bk: 0.15, hy: -1, mouth: 1 }),
  });

  // ---- palette per fighter/form, cached ----
  const palCache = new Map();
  KF.palette = function (def, formIdx, flash, palIdx) {
    palIdx = palIdx || 0;
    const key = def.id + formIdx + (flash ? 'f' : '') + 'p' + palIdx;
    let p = palCache.get(key);
    if (p) return p;
    const forms = def.forms || [];
    const form = forms[formIdx] || forms[0] || {};
    const base = def.c || {};
    const c = Object.assign({}, base, palIdx && KF.paletteFor ? KF.paletteFor(def, palIdx) : {}, { hair: form.hair || base.hair, eye: form.eye || base.eye, skin: form.skin || base.skin });
    if (def.c.sleeve === def.c.skin) c.sleeve = c.skin;
    if (flash) for (const k in c) c[k] = KF.shade(c[k], 0.72);
    p = {};
    for (const k in c) { p[k] = c[k]; p[k + 'D'] = KF.shade(c[k], flash ? -0.1 : -0.28); p[k + 'L'] = KF.shade(c[k], 0.35); }
    palCache.set(key, p);
    return p;
  };

  const dir = (a) => [Math.sin(a), Math.cos(a)];
  function strokeSeg(ctx, pts, w, col) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.stroke();
  }
  // limb: joints a,b,c with per-segment widths and colours, outlined
  // v3.1 shading helpers: cached light tints, a soft highlight and a stage-coloured rim light on each limb segment
  const LC = new Map();
  const lite = (col) => { let v = LC.get(col); if (!v) { v = KF.shade(col, 0.42); LC.set(col, v); } return v; };
  function shadeSeg(ctx, a, b, w, col) {
    if (KF.fxLow) return;
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, px = -dy / n, py = dx / n;
    const o = w * 0.24, ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * 0.55; strokeSeg(ctx, [a[0] + px * o, a[1] + py * o, b[0] + px * o, b[1] + py * o], w * 0.3, lite(col));
    if (KF.rim) { ctx.globalAlpha = ga * 0.4; strokeSeg(ctx, [a[0] - px * o * 1.3, a[1] - py * o * 1.3, b[0] - px * o * 1.3, b[1] - py * o * 1.3], w * 0.2, KF.rim); }
    ctx.globalAlpha = ga;
  }
  function limb(ctx, a, b, c, w1, w2, c1, c2, c3, split) {
    strokeSeg(ctx, [a[0], a[1], b[0], b[1]], w1 + 2.4, OUT);
    strokeSeg(ctx, [b[0], b[1], c[0], c[1]], w2 + 2.4, OUT);
    strokeSeg(ctx, [a[0], a[1], b[0], b[1]], w1, c1);
    shadeSeg(ctx, a, b, w1, c1);
    if (c3 && split != null) {
      const m = [b[0] + (c[0] - b[0]) * split, b[1] + (c[1] - b[1]) * split];
      strokeSeg(ctx, [b[0], b[1], m[0], m[1]], w2, c2);
      strokeSeg(ctx, [m[0], m[1], c[0], c[1]], w2 - 0.6, c3);
      shadeSeg(ctx, b, m, w2, c2);
    } else { strokeSeg(ctx, [b[0], b[1], c[0], c[1]], w2, c2); shadeSeg(ctx, b, c, w2, c2); }
  }
  function poly(ctx, pts, fill, lw = 1.3) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.stroke(); }
  }
  function tail(ctx, x, y, t, len, col, w0, phase, droop, dirx = -1) {
    const pts = [x, y];
    for (let i = 1; i <= 6; i++) {
      const k = i / 6;
      pts.push(x + dirx * i * len / 6, y + i * droop + Math.sin(t * 0.22 - i * 0.9 + phase) * 2.2 * k);
    }
    ctx.lineJoin = 'round';
    strokeSeg(ctx, pts, w0 + 2.2, OUT);
    strokeSeg(ctx, pts, w0, col);
  }

  // Draw a fighter. f: {x,y,facing,def,form,cur,flash,alpha,t,scale}
  KF.drawFighter = function (ctx, f) {
    const def = f.def, S = def.scale * (f.sizeMul || 1), p = f.cur, t = f.anim != null ? f.anim : f.t;
    const pal = KF.palette(def, f.form, f.flash > 0, f.pal || 0);
    const b = def.build, ex = def.extras;
    const has = (n) => !!(ex && typeof ex.indexOf === 'function' && ex.indexOf(n) >= 0);
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.sq) ctx.scale(1 + f.sq * 0.7, 1 - f.sq);
    ctx.scale(f.facing * S, S);
    if (f.alpha != null && f.alpha < 1) ctx.globalAlpha = f.alpha;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const hip = [p.hx, -30 + p.hy];
    if (p.rot) { ctx.translate(hip[0], hip[1]); ctx.rotate(p.rot); ctx.translate(-hip[0], -hip[1]); }
    // skeleton
    const td = [Math.sin(p.torso), -Math.cos(p.torso)];
    const neck = [hip[0] + td[0] * 20, hip[1] + td[1] * 20];
    const sh = [neck[0] - td[0] * 2.5, neck[1] - td[1] * 2.5];
    const perp = [-td[1], td[0]]; // forward-ish axis of torso
    const fsP = [sh[0] + perp[0] * 1.5, sh[1] + perp[1] * 1.5];
    const bsP = [sh[0] - perp[0] * 2.5, sh[1] - perp[1] * 2.5];
    const armJ = (s, a1, a2) => { const d1 = dir(a1), e = [s[0] + d1[0] * 10.5, s[1] + d1[1] * 10.5]; const d2 = dir(a1 + a2); return [e, [e[0] + d2[0] * 10, e[1] + d2[1] * 10]]; };
    const legJ = (a1, a2) => { const d1 = dir(a1), k = [hip[0] + d1[0] * 14, hip[1] + d1[1] * 14]; const d2 = dir(a1 - a2); return [k, [k[0] + d2[0] * 14.5, k[1] + d2[1] * 14.5]]; };
    const [fE, fH] = armJ(fsP, p.fs, p.fe), [bE, bH] = armJ(bsP, p.bs, p.be);
    const [fK, fA] = legJ(p.fh, p.fk), [bK, bA] = legJ(p.bh, p.bk);
    const ha = p.torso * 0.5 + p.head;
    const hc = [neck[0] + Math.sin(p.torso + p.head * 0.5) * 9.4, neck[1] - Math.cos(p.torso + p.head * 0.5) * 9.4];
    const r = 9.2;
    const headPt = (lx, ly) => { const c = Math.cos(ha), s = Math.sin(ha); return [hc[0] + lx * c - ly * s, hc[1] + lx * s + ly * c]; };
    f._hand = fH; f._head = hc; // local coords for effects

    // ---- BACK extras ----
    if (has('longhair')) {
      const sw = Math.sin(t * 0.08) * 2 - (f.vx || 0) * 0.4 * f.facing;
      const a = headPt(-0.9 * r, -0.3 * r), n = headPt(-0.2 * r, 0.9 * r);
      poly(ctx, [a[0], a[1], neck[0] - 11 + sw * 0.4, neck[1] + 4, hip[0] - 9 + sw, hip[1] - 1, hip[0] - 3 + sw, hip[1] - 4, n[0], n[1]], pal.hair);
      strokeSeg(ctx, [a[0] - 1, a[1] + 3, hip[0] - 7 + sw, hip[1] - 3], 1, pal.hairL);
    }
    if (has('ponytail')) {
      let pt = headPt(-0.78 * r, -0.62 * r);
      const pts = [pt[0], pt[1]];
      for (let i = 1; i <= 6; i++) {
        const ang = 2.25 + Math.sin(t * 0.12 + i * 0.6) * 0.12 - (f.vx || 0) * 0.04 * f.facing + i * 0.08;
        pt = [pt[0] + Math.sin(ang) * 3.4, pt[1] - Math.cos(ang) * 3.4];
        pts.push(pt[0], pt[1]);
      }
      strokeSeg(ctx, pts, 5.2, OUT); strokeSeg(ctx, pts, 3.2, pal.hair);
      for (let i = 2; i < pts.length - 1; i += 2) { ctx.fillStyle = pal.hairD; ctx.fillRect(pts[i] - 1.2, pts[i + 1] - 0.3, 2.4, 0.6); }
      ctx.fillStyle = pal.belt;
      for (const i of [4, 8, 12]) { ctx.beginPath(); ctx.arc(pts[i], pts[i + 1], 1.1, 0, 6.3); ctx.fill(); }
    }
    if (has('scarf')) tail(ctx, neck[0] - 2, neck[1] + 1, t, 20 + Math.min(10, Math.abs(f.vx || 0) * 2), pal.accent, 3.4, 0, 1.4);
    if (has('scarf')) tail(ctx, neck[0] - 1, neck[1] + 2, t, 15, pal.accentD, 2.6, 1.7, 2.0);
    if (has('scarfY')) tail(ctx, neck[0] - 2, neck[1] + 1, t, 18 + Math.min(8, Math.abs(f.vx || 0) * 2), pal.accent, 3, 0.5, 1.2);
    if (has('ribbon')) {
      const rb = headPt(-0.95 * r, -0.35 * r);
      tail(ctx, rb[0], rb[1], t, 17, pal.accent, 2.2, 0, 1.0);
      tail(ctx, rb[0], rb[1] + 1, t, 13, pal.accentD, 1.8, 2, 1.8);
    }

    // ---- back arm & leg ----
    limb(ctx, bsP, bE, bH, b.arm, b.arm - 0.6, pal.sleeveD, pal.skinD, pal.wristD, 0.45);
    fist(ctx, bH, pal.skinD, p.open);
    if (has('robe')) { const a = p.bh * 0.5; ctx.save(); ctx.translate(hip[0] - 2, hip[1]); ctx.rotate(-a); poly(ctx, [-4, 0, 4, 0, 4.5, 15, -4.5, 15], pal.topD); ctx.restore(); }
    limb(ctx, hip, bK, bA, b.leg, b.leg - 1.2, pal.pantsD, pal.pantsD, pal.bootsD, 0.45);
    foot(ctx, bA, p.bh - p.bk, pal.bootsD);

    // ---- torso ----
    ctx.save();
    ctx.translate(hip[0], hip[1]); ctx.rotate(p.torso);
    const cw = b.chest, ww = b.waist;
    // pelvis
    poly(ctx, [-ww / 2 - 0.5, -3, ww / 2 + 0.5, -3, ww / 2 + 1, 3.5, -ww / 2 - 1, 3.5], pal.pants);
    poly(ctx, [-ww / 2, 0, ww / 2, 0, cw / 2 + 0.5, -15.5, cw / 2 - 1.5, -21, -cw / 2 + 1, -21, -cw / 2, -15], pal.top);
    // chest shading
    ctx.fillStyle = pal.topD; ctx.globalAlpha *= 0.55;
    ctx.beginPath(); ctx.moveTo(-ww / 2 + 0.6, -0.5); ctx.lineTo(-cw / 2 + 0.6, -15); ctx.lineTo(-cw / 2 + 4, -15); ctx.lineTo(-1, -1); ctx.fill();
    ctx.globalAlpha = f.alpha != null && f.alpha < 1 ? f.alpha : 1;
    if (!KF.fxLow) {
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * 0.45; ctx.fillStyle = pal.topL;
      ctx.beginPath(); ctx.moveTo(ww / 2 - 1.2, -1); ctx.lineTo(cw / 2 - 1, -15); ctx.lineTo(cw / 2 - 2.6, -19.5); ctx.lineTo(ww / 2 - 3.2, -2); ctx.fill();
      if (KF.rim) { ctx.globalAlpha = ga * 0.5; strokeSeg(ctx, [-ww / 2 + 0.4, -0.5, -cw / 2 + 0.8, -15, -cw / 2 + 1.8, -20.2], 1.1, KF.rim); }
      ctx.globalAlpha = ga;
    }
    if (has('harness')) { strokeSeg(ctx, [-cw / 2 + 1, -19, ww / 2 - 1, -2], 2.2, pal.wrist); strokeSeg(ctx, [cw / 2 - 2, -19, -ww / 2 + 1, -2], 2.2, pal.wrist); ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(0, -10.5, 1.6, 0, 6.3); ctx.fill(); }
    if (has('collar')) { strokeSeg(ctx, [-3, -20.5, 1.5, -12, 5.5, -20.5], 1.6, pal.belt); }
    if (has('jacket')) { strokeSeg(ctx, [1.2, -20, 1.2, -1], 0.9, pal.topD); poly(ctx, [-4, -21.5, 1, -21, 3, -16.5, -1, -18], pal.topL, 1); poly(ctx, [5.5, -21.5, 1.5, -21, 3, -16.5], pal.topL, 1); }
    if (has('sash')) {
      poly(ctx, [-ww / 2 - 0.5, -6, ww / 2 + 0.6, -7.5, ww / 2 + 0.8, -3.2, -ww / 2 - 0.8, -2], pal.accent, 1);
      // gold trim
      strokeSeg(ctx, [cw / 2 - 2, -20, ww / 2 - 0.5, -7.5], 0.9, pal.belt);
    }
    // belt
    poly(ctx, [-ww / 2 - 1, -3, ww / 2 + 1, -3, ww / 2 + 1, 0.5, -ww / 2 - 1, 0.5], pal.belt, 1);
    if (has('sash')) { ctx.fillStyle = pal.beltD; ctx.fillRect(1.2, -2.7, 3, 2.9); }
    if (has('sashTail')) tail(ctx, -ww / 2, -1, t, 9, pal.belt, 2, 1, 1.6);
    if (has('scarf') || has('scarfY')) {
      ctx.beginPath(); ctx.ellipse(0.5, -20.5, cw / 2 + 0.5, 3.6, 0.08, 0, 6.3);
      ctx.fillStyle = pal.accent; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUT; ctx.stroke();
      if (has('scarf')) poly(ctx, [-2, -19, 6, -19.5, 3.5, -12.5], pal.accent, 1.1);
      ctx.fillStyle = pal.accentD; ctx.fillRect(-cw / 2 + 1.5, -20.6, cw - 3, 0.9);
    }
    ctx.restore();

    // neck
    strokeSeg(ctx, [neck[0], neck[1] + 1, hc[0], hc[1] + 3], 6.4, OUT);
    strokeSeg(ctx, [neck[0], neck[1] + 1, hc[0], hc[1] + 3], 4.2, pal.skinD);

    // ---- front leg ----
    limb(ctx, hip, fK, fA, b.leg, b.leg - 1.2, pal.pants, pal.pants, pal.boots, 0.45);
    foot(ctx, fA, p.fh - p.fk, pal.boots);
    if (has('robe')) {
      const a = p.fh * 0.45; ctx.save(); ctx.translate(hip[0] + 1.5, hip[1] + 1); ctx.rotate(-a);
      poly(ctx, [-4.5, 0, 4.5, 0, 5, 15, -5, 15], pal.top); ctx.fillStyle = pal.accent; ctx.fillRect(-5, 13, 10, 2); ctx.restore();
    }

    // ---- head ----
    ctx.save();
    ctx.translate(hc[0], hc[1]); ctx.rotate(ha);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.15, 1.95, true);
    ctx.lineTo(r * 0.45, r * 1.12);
    ctx.lineTo(r * 0.98, r * 0.42);
    ctx.closePath();
    ctx.fillStyle = pal.skin; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUT; ctx.stroke();
    // cheek shade
    ctx.fillStyle = pal.skinD; ctx.globalAlpha *= 0.5;
    ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.95); ctx.lineTo(r * 0.45, r * 1.1); ctx.lineTo(-r * 0.5, r * 0.4); ctx.fill();
    ctx.globalAlpha = f.alpha != null && f.alpha < 1 ? f.alpha : 1;
    if (!KF.fxLow) {
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * 0.5; ctx.strokeStyle = pal.skinL; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0.6, 0.4, r * 0.72, -0.9, 0.5); ctx.stroke();
      if (KF.rim) { ctx.globalAlpha = ga * 0.55; ctx.strokeStyle = KF.rim; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 2.1, 3.3); ctx.stroke(); }
      ctx.globalAlpha = ga;
    }
    if (has('undercut')) { ctx.fillStyle = '#5d5865'; ctx.beginPath(); ctx.ellipse(-1.8, -1.5, 3.6, 2.6, 0.3, 0, 6.3); ctx.fill(); }
    // face
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(4.7, 0.9, 2.3, 1.7, 0.05, 0, 6.3); ctx.fill();
    ctx.fillStyle = pal.eye; ctx.beginPath(); ctx.arc(5.35, 1.0, 1.4, 0, 6.3); ctx.fill();
    ctx.fillStyle = OUT; ctx.beginPath(); ctx.arc(5.6, 1.0, 0.65, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(4.9, 0.2, 0.6, 0.6);
    strokeSeg(ctx, [2.3, -0.75, 7.0, -0.55], 1.0, OUT);
    strokeSeg(ctx, [2.0, -3.0, 7.2, -1.6], 1.4, f.flash > 0 ? '#fff' : def.c.brow);
    if (p.mouth > 0.5) { ctx.fillStyle = '#5a1018'; ctx.beginPath(); ctx.ellipse(6.2, 5.6, 1.3, 1.6, 0, 0, 6.3); ctx.fill(); }
    else strokeSeg(ctx, [5.4, 5.7, 7.1, 5.3], 0.8, OUT);
    strokeSeg(ctx, [8.6, 2.0, 9.0, 3.2], 0.7, pal.skinD);
    if (has('scar')) { strokeSeg(ctx, [3.4, 3.0, 6.2, 5.6], 0.6, '#b3202a'); strokeSeg(ctx, [5.8, 3.0, 3.9, 5.2], 0.55, '#b3202a'); }
    // ear
    ctx.beginPath(); ctx.ellipse(-1.6, 1.8, 1.7, 2.4, 0.1, 0, 6.3); ctx.fillStyle = pal.skin; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = OUT; ctx.stroke();
    if (has('earring')) { ctx.fillStyle = pal.belt; ctx.beginPath(); ctx.arc(-1.5, 4.4, 0.85, 0, 6.3); ctx.fill(); }
    // hair (transformed forms glow and shimmer)
    const fm = def.forms && def.forms[f.form];
    if (f.form > 0 && fm && !KF.fxLow && f.flash <= 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      KF.drawGlow(ctx, fm.aura || pal.hair, 0, -r * 0.6, r * (2.1 + 0.15 * Math.sin(t * 0.25)), 0.32 + 0.06 * f.form);
      ctx.restore();
    }
    drawHair(ctx, def, r, pal, f.form);
    if (f.form > 0 && fm && !KF.fxLow && f.flash <= 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.8;
      const k = (t * 0.07) % 1; ctx.beginPath(); ctx.arc(0, -r * 0.2, r * (0.95 + k * 0.5), -2.4 + k, -1.2 + k); ctx.stroke();
      if (f.form >= 2) KF.drawGlow(ctx, pal.eye, 5.35, 1, 3.4, 0.7);
      ctx.restore();
    }
    if (has('horns')) {
      poly(ctx, [r * 0.1, -r * 0.9, r * 0.55, -r * 0.8, r * 1.05, -r * 1.75, r * 0.6, -r * 1.25], '#efe6cf', 1.1);
      poly(ctx, [-r * 0.45, -r * 0.92, -r * 0.05, -r * 0.98, r * 0.15, -r * 1.85, -r * 0.2, -r * 1.3], '#d8ccb0', 1.1);
    }
    if (has('circlet')) {
      ctx.beginPath(); ctx.arc(0, 0, r * 0.93, -0.3, -2.75, true); ctx.lineWidth = 1.3; ctx.strokeStyle = pal.accent; ctx.stroke();
      ctx.fillStyle = pal.belt; ctx.beginPath(); ctx.arc(r * 0.88, -r * 0.33, 1.2, 0, 6.3); ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = OUT; ctx.stroke();
    }
    if (has('ribbon')) { ctx.beginPath(); ctx.arc(0, 0, r * 0.97, -0.55, -2.7, true); ctx.lineWidth = 1.2; ctx.strokeStyle = pal.accent; ctx.stroke(); }
    if (has('goggles')) {
      ctx.beginPath(); ctx.arc(0, 0, r * 0.98, -0.25, -2.85, true); ctx.lineWidth = 1.7; ctx.strokeStyle = '#2a2f3a'; ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.6, -r * 0.78, r * 0.36, 0, 6.3); ctx.fillStyle = '#ffd23a'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = '#fff8c0'; ctx.fillRect(r * 0.5, -r * 0.92, 1, 1);
    }
    ctx.restore();

    // ---- front arm ----
    limb(ctx, fsP, fE, fH, b.arm, b.arm - 0.6, pal.sleeve, pal.skin, pal.wrist, 0.45);
    fist(ctx, fH, pal.skin, p.open);
    if (has('pauldron')) {
      ctx.save(); ctx.translate(fsP[0], fsP[1]); ctx.rotate(p.fs * 0.4 - 0.2 + p.torso);
      ctx.beginPath(); ctx.arc(0, 1, 6, Math.PI, 0); ctx.closePath(); ctx.fillStyle = pal.accent; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.fillStyle = pal.accentL; ctx.fillRect(-3, -2.5, 1.2, 1.2); ctx.fillRect(1.5, -2.5, 1.2, 1.2);
      ctx.restore();
    }
    ctx.restore();
  };
  function fist(ctx, h, col, open) {
    ctx.beginPath(); ctx.arc(h[0], h[1], open > 0.5 ? 3.0 : 3.3, 0, 6.3);
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUT; ctx.stroke();
  }
  function foot(ctx, a, ang, col) {
    ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(-ang * 0.35);
    ctx.beginPath(); ctx.moveTo(-2.6, -1.8); ctx.lineTo(4.6, -0.8); ctx.quadraticCurveTo(6.4, 0.6, 5, 2.2); ctx.lineTo(-2.8, 2.2); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.restore();
  }
  function drawHair(ctx, def, r, pal, form) {
    const sp = def.hair, cap = def.hairCap !== false;
    const grow = (def.baseId || def.id) === 'kaizen' ? 1 + form * 0.05 : 1 + (form > 0 ? 0.06 : 0);
    const d2r = Math.PI / 180;
    const pts = [];
    if (cap) {
      const a0 = sp[0][0] * d2r;
      pts.push(Math.cos(a0 + sp[0][1] * d2r + 0.05) * r * 0.98, Math.sin(a0 + sp[0][1] * d2r + 0.05) * r * 0.98);
    }
    for (const s of sp) {
      const a = s[0] * d2r, hw = s[1] * d2r;
      pts.push(Math.cos(a + hw) * r * 1.0, Math.sin(a + hw) * r * 1.0);
      pts.push(s[2] * r * grow, s[3] * r * grow);
      pts.push(Math.cos(a - hw) * r * 1.0, Math.sin(a - hw) * r * 1.0);
      if (!cap) { poly(ctx, pts, pal.hair, 1.3); pts.length = 0; }
    }
    if (!cap) { ctx.lineWidth = 1.6; ctx.strokeStyle = pal.hair; ctx.beginPath(); ctx.arc(0, 0, r * 0.98, -1.9, -1.55); ctx.stroke(); return; }
    const last = sp[sp.length - 1][0] * d2r;
    pts.push(Math.cos(last - 0.3) * r * 0.9, Math.sin(last - 0.3) * r * 0.9);
    const hi = def.hairInner || [-0.15, -0.05];
    pts.push(hi[0] * r, hi[1] * r);
    poly(ctx, pts, pal.hair, 1.4);
    // highlights
    ctx.lineWidth = 1; ctx.strokeStyle = pal.hairL;
    ctx.beginPath();
    for (let i = 1; i < sp.length - 1; i += 2) {
      const s = sp[i], a = s[0] * d2r;
      const bx = Math.cos(a) * r * 0.75, by = Math.sin(a) * r * 0.75;
      ctx.moveTo(bx, by); ctx.lineTo(bx + (s[2] * r * grow - bx) * 0.6, by + (s[3] * r * grow - by) * 0.6);
    }
    ctx.stroke();
    ctx.strokeStyle = pal.hairD; ctx.beginPath();
    for (let i = 2; i < sp.length - 1; i += 2) {
      const s = sp[i], a = s[0] * d2r;
      const bx = Math.cos(a) * r * 0.8, by = Math.sin(a) * r * 0.8;
      ctx.moveTo(bx, by); ctx.lineTo(bx + (s[2] * r * grow - bx) * 0.45, by + (s[3] * r * grow - by) * 0.45);
    }
    ctx.stroke();
  }

  // Aura flame drawn behind a fighter (additive)
  // v3.1 layered aura: soft bloom, three flame shells (outer colour -> pale core), rising streaks and, on strong auras, arcs.
  const auraCol = new Map();
  const auraTint = (c, k) => { const key = c + k; let v = auraCol.get(key); if (!v) { v = KF.rgba(KF.shade(c, k), 1).replace(/,1\)$/, ','); auraCol.set(key, v); } return v; };
  KF.drawAura = function (ctx, f, color, strength) {
    const S = f.def.scale, t = f.anim != null ? f.anim : f.t, low = KF.fxLow;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(S, S);
    ctx.globalCompositeOperation = 'lighter';
    KF.drawGlow(ctx, color, 0, -34, 52 * strength + Math.sin(t * 0.3) * 3, 0.55 * strength);
    const shells = low ? [[1, 0, 0.18], [0.72, 0.5, 0.22]] : [[1.08, 0, 0.16], [0.82, 0.35, 0.2], [0.56, 0.75, 0.26]];
    shells.forEach(([sc, lk, al], layer) => {
      const n = low ? 22 : 30;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const up = Math.max(0, -Math.sin(a));
        const flick = Math.sin(t * 0.55 + i * 2.7 + layer * 1.7) * 0.5 + Math.sin(t * 0.31 + i * 1.3 + layer) * 0.5;
        const rr = (24 + up * (22 + flick * 9) + (i % 2 ? 0 : up * (8 + layer * 2))) * sc * strength;
        const x = Math.cos(a) * rr * 0.75, y = -32 + Math.sin(a) * rr * 1.05 + (1 - up) * 6;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = auraTint(color, lk) + al + ')';
      ctx.fill();
    });
    if (!low) {
      // rising streaks
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const ph = ((t * (0.035 + i * 0.004) + i * 0.37) % 1), x = Math.sin(i * 2.3 + t * 0.02) * 15 * strength, y0 = 4 - ph * 70 * strength;
        ctx.strokeStyle = auraTint(color, 0.6) + (0.55 * (1 - ph) * strength).toFixed(3) + ')'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 - 9 - 6 * strength); ctx.stroke();
      }
      // electric arcs on strong auras (charging / top forms)
      if (strength >= 0.95 && (t | 0) % 5 < 2) {
        ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 0.9; ctx.beginPath();
        for (let k = 0; k < 2; k++) { let x = (Math.sin(t * 1.7 + k * 3) * 18), y = -60 + Math.cos(t * 1.1 + k) * 18; ctx.moveTo(x, y); for (let j = 0; j < 4; j++) { x += Math.sin(t * 3.1 + j * 5 + k) * 7; y += 6 + Math.cos(t * 2.3 + j) * 3; ctx.lineTo(x, y); } }
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // Static portrait (for menus)
  KF.renderPortrait = function (def, form, w, h, opts) {
    opts = opts || {};
    const c = document.createElement('canvas');
    const dpr = opts.dpr || Math.min(3, window.devicePixelRatio || 1); // v3.9.2: up to 3x (S26-class phones) or the caller's exact pixel ratio
    const cw = Math.max(1, Math.round((w || 80) * dpr));
    const ch = Math.max(1, Math.round((h || 84) * dpr));
    c.width = cw; c.height = ch;
    const ctx = c.getContext('2d');
    if (!ctx) return c;
    try {
      ctx.scale(dpr, dpr);
      const zoom = opts.zoom || (h / 52);
      const f = { def, form, pal: opts.pal || 0, cur: Object.assign({}, P.guard, opts.pose || {}), x: 0, y: 0, facing: opts.facing || 1, flash: 0, t: opts.t || 10, vx: 0 };
      ctx.translate(w / 2 + (opts.dx || 0), h * (opts.footY || 1.55));
      ctx.scale(zoom / (def.scale || 1), zoom / (def.scale || 1));
      if (opts.aura && def.forms && def.forms[form]) KF.drawAura(ctx, f, def.forms[form].aura, 0.9);
      if (KF.withHD) KF.withHD(() => KF.drawFighter(ctx, f)); else KF.drawFighter(ctx, f); // v3.9.2: HD portrait frames
      c._lo = f._lo !== false; c._gen = KF.spriteGen || 0;
    } catch (err) {
      if (window.__kfErr) window.__kfErr('portrait ' + ((def && def.id) || '?') + ': ' + (err && (err.stack || err.message) || err));
    }
    return c;
  };
})();
