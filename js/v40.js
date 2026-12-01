// v4.0 "2.5D depth": lit + shaded fighters (directional cel shading, key/ki/beam rim light), soft contact + cast shadows,
// floor reflections and ki/beam light pools on the floor, a perspective-projected ground layer (rows scale about the
// vanishing point so the floor recedes), depth fog between the parallax layers, a dynamic camera (swoop/zoom on supers,
// beams, K.O. and big hits; slight tilt + dolly while the camera moves) and volumetric, cylinder-shaded beams / ki blasts.
// Everything is drawing only: gameplay, hitboxes, timing and Math.random use are untouched (camera values are restored
// after each draw). Auto quality (v3.9.3 KF.aqTier) and Visual effects: Low step it down; Settings > 3D depth: Off = v3.9.3.
// v4.0.2: lighting governor (each fight starts at the safe light level, steps up only when frames are fast), half-res blurred
// layer bakes (one per frame max, pre-warmed in idle timeouts), deeper floor framing (ground 0.25 / zoom cap vh/185), beam-clash
// cinematic crop (letterbox + focus vignette + background dolly + mid-point push), soft transformation flash, additive bokeh
// that fades off the fighters. Debug A-B: ?v40off=frame,clash,bokeh (plus the v4.0.1 switches).
(function () {
  'use strict';
  const KF = window.KF; if (!KF || !KF.Game || !KF.Fighter) return;
  const S = KF.settings || {}; if (S.depth40 == null) S.depth40 = 1;
  const GP = KF.Game.prototype, TAU = Math.PI * 2;
  const OFF = new Set(((location.search.match(/[?&]v40off=([^&]*)/) || [])[1] || '').split(',').filter(Boolean)); // debug / perf A-B only
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const D = (KF.v40 = { on: true, auraEvery: 1 /* v4.2: aura-lit fighters rebuild the light overlay 1 frame less often (the flickering cel aura hides it; pays for the aura fills) */, cam: { swoop: true, tilt: false } /* tilt-while-tracking off by default: rotating the whole stage costs ~7.7 ms/frame on software canvas; supers keep their roll */, g: null, ctx: null, lvl: 0, tilt: 0, stats: { lit: 0, floor: 0, beams: 0, blasts: 0, frames: 0 } });
  // 4 = everything, 3 = auto tier 1 (no reflections / one rim), 2 = tier 2 or FX Low (no per-fighter lighting buffers),
  // 1 = tier 3 (flat floor, blob shadows; beam shading + camera stay), 0 = off
  D.level = function () {
    if (!D.on || OFF.has('all') || (KF.settings && +KF.settings.depth40 === 0)) return 0;
    const t = KF.aqTier || 0;
    if (t >= 3) return 1; if (t >= 2 || KF.fxLow) return 2; if (t >= 1) return 3; return 4;
  };
  const hexRGB = (c) => { c = String(c || '#ffffff'); if (c[0] === '#') { if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; const n = parseInt(c.slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; } const m = c.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2]] : [255, 255, 255]; };
  const RGB = new Map(); const rgb = (c) => { let v = RGB.get(c); if (!v) { v = hexRGB(c); RGB.set(c, v); } return v; };
  const rgba = (c, a) => { const v = rgb(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a.toFixed(3) + ')'; };
  const LIGHT = { // key light direction (screen x of the sun) + how shiny the floor is (reflection strength)
    wastes: { refl: 0.08 }, temple: { refl: 0.14 }, glacier: { refl: 0.24 }, harbor: { refl: 0.2 }, citadel: { refl: 0.16 } };
  const stageOf = (g) => (g && g.stage) || {};
  const lightOf = (st) => st.light || { rim: '#fff0d0', sun: [0.6, 0.3], haze: 'rgba(255,200,160,' };

  // ---------------- perspective floor (called from KF.drawStage in place of the flat ground blit) ----------------
  function blitFlat(ctx, im, dx, dy, dw, dh, vw, vh) { const x0 = Math.max(0, dx), y0 = Math.max(0, dy), x1 = Math.min(vw, dx + dw), y1 = Math.min(vh, dy + dh); if (x1 <= x0 || y1 <= y0) return; const kx = im.width / dw, ky = im.height / dh; ctx.drawImage(im, (x0 - dx) * kx, (y0 - dy) * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0); }
  D.VY = 250; // world units from the fighters' line up to the vanishing horizon
  D.ground = function (ctx, st, cam, vw, vh, LW) {
    const lvl = D.inFight ? D.lvl : 0; if (lvl < 1 || OFF.has('floor')) return false;
    const img = D.layer(st, 'ground') || st.ground; if (!img || !img.width) return false;
    if (lvl < 2) { const z = cam.zoom; blitFlat(ctx, img, (-LW / 2 - cam.x) * z + vw / 2, (img.top - cam.y) * z + vh / 2, LW * z, img.h * z, vw, vh); return true; }
    const z = cam.zoom, top = (img.top - cam.y) * z + vh / 2, H = img.h * z, gy = (0 - cam.y) * z + vh / 2;
    const y0 = Math.max(0, Math.floor(top)), y1 = Math.min(vh, top + H); if (y1 <= y0) return true;
    const nearB = Math.max(1, y1 - Math.max(y0, gy)); // v4.0.2: the deeper floor band keeps the same strip count (~20 near strips max)
    const near = Math.max(lvl >= 4 ? 3 : lvl >= 3 ? 4 : 7, Math.ceil(nearB / (lvl >= 4 ? 20 : 14))), far = lvl >= 4 ? 6 : 10, IW = img.width, IH = img.height, VY = D.VY;
    let n = 0;
    for (let y = y0; y < y1;) {
      const hs = y >= gy ? near : far, h = Math.min(hs, y1 - y);
      const wy = (y + h / 2 - vh / 2) / z + cam.y; // world y of the strip centre (0 = the fighters' feet)
      const s = wy >= 0 ? 1 + wy / VY * 1.55 : Math.max(0.86, 1 + wy / VY * 0.6); // near rows widen, far rows narrow
      const dx = vw / 2 + (-LW / 2 - cam.x) * z * s, dw = LW * z * s;
      const x0 = Math.max(0, dx), x1 = Math.min(vw, dx + dw);
      if (x1 > x0) {
        const sx = (x0 - dx) / dw * IW, sw = (x1 - x0) / dw * IW, sy = (y - top) / H * IH, sh = Math.min(IH - sy, (h + 0.75) / H * IH);
        if (sh > 0) { ctx.drawImage(img, sx, sy, sw, sh, x0, y, x1 - x0, h + 0.75); n++; }
      }
      y += h;
    }
    D.stats.floor = n;
    // v4.0.1: faint perspective guides (lines toward the vanishing point + depth bands) so the floor visibly recedes and parallaxes
    if (lvl >= 2 && !OFF.has('grid')) {
      const L = lightOf(st), Vy = gy - VY * z / 1.55, yA = Math.max(y0, gy - 34 * z), yB = y1;
      if (yB > yA + 4) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, yA, vw, yB - yA); ctx.clip();
        ctx.strokeStyle = 'rgba(10,0,24,0.13)'; ctx.lineWidth = Math.max(1, z * 0.9); ctx.beginPath();
        const step = 90, x0w = Math.floor((cam.x - vw / z) / step) * step;
        for (let X = x0w; X <= cam.x + vw / z; X += step) { const sxg = vw / 2 + (X - cam.x) * z; const kk = (yB - Vy) / (gy - Vy); ctx.moveTo(vw / 2 + (sxg - vw / 2) * ((yA - Vy) / (gy - Vy)), yA); ctx.lineTo(vw / 2 + (sxg - vw / 2) * kk, yB); }
        ctx.stroke();
        ctx.strokeStyle = L.haze + '0.10)'; ctx.beginPath();
        for (const d of [10, 26, 48, 78, 120]) { const yy = gy + d * z; if (yy > yA && yy < yB) { ctx.moveTo(0, yy); ctx.lineTo(vw, yy); } }
        ctx.stroke(); ctx.restore();
      }
    }
    return true;
  };
  // ---------------- depth layers, built once per stage (zero per-frame cost) ----------------
  // far / mid: depth-of-field blur (level >= 3) + atmospheric fog baked onto the layer's own pixels (fog sits at a fixed
  // place in each layer's space: horizon at layer y = -40). ground: far-floor haze + near-floor darkening baked in.
  const bakeFog = (x, c, im, a, y0, y1, col) => { const ky = c.height / im.h, Y = (v) => (v - im.top) * ky, gr = x.createLinearGradient(0, Y(y0), 0, Y(y1)); return gr; };
  // v4.0.2: blurred far / mid copies are baked at HALF resolution (they are blurred anyway: 4x fewer pixels to blur, blit
  // and keep in memory), at most ONE bake per frame (the plain layer is used until its copy is ready), and every variant
  // is pre-warmed in idle timeouts right after a fight is created, so switching to full quality mid-fight (auto FX
  // low -> high) no longer stalls a frame for ~100+ ms (harbor first-visit spike, first full-quality seconds).
  function bake(st, which, blur) {
    const im = st[which]; if (!im || !im.width) return null;
    const key = '_l40' + which + (blur ? 'b' : '');
    if (st[key] !== undefined) return st[key];
    st[key] = null;
    try {
      const k = blur ? 0.5 : 1, c = document.createElement('canvas'); c.width = Math.max(2, Math.round(im.width * k)); c.height = Math.max(2, Math.round(im.height * k)); const x = c.getContext('2d');
      if (blur && 'filter' in x) { const px = (which === 'far' ? 3.4 : 1.5) * (c.width / (st.LW40 || 2100)) * 1.6; x.filter = 'blur(' + px.toFixed(2) + 'px)'; }
      x.drawImage(im, 0, 0, c.width, c.height); x.filter = 'none';
      const L = lightOf(st), ky = c.height / im.h, Y = (v) => clamp((v - im.top) * ky, 0, c.height);
      x.globalCompositeOperation = 'source-atop';
      if (which === 'ground') {
        const g1 = x.createLinearGradient(0, Y(im.top), 0, Y(0)); g1.addColorStop(0, L.haze + '0.24)'); g1.addColorStop(1, L.haze + '0)');
        x.fillStyle = g1; x.fillRect(0, Y(im.top), c.width, Y(0) - Y(im.top));
        const g2 = x.createLinearGradient(0, Y(18), 0, Y(im.top + im.h)); g2.addColorStop(0, 'rgba(4,0,12,0)'); g2.addColorStop(1, 'rgba(4,0,12,0.34)');
        x.fillStyle = g2; x.fillRect(0, Y(18), c.width, c.height - Y(18));
      } else {
        const a = which === 'far' ? 0.44 : 0.22, gr = x.createLinearGradient(0, Y(-250), 0, Y(-10));
        gr.addColorStop(0, L.haze + (a * 0.35).toFixed(3) + ')'); gr.addColorStop(0.8, L.haze + a.toFixed(3) + ')'); gr.addColorStop(1, L.haze + (a * 0.6).toFixed(3) + ')');
        x.fillStyle = gr; x.fillRect(0, 0, c.width, Y(-10)); // everything above the horizon gets at least the top haze
        x.fillStyle = L.haze + (a * 0.6).toFixed(3) + ')'; x.fillRect(0, Y(-10), c.width, c.height - Y(-10));
      }
      x.globalCompositeOperation = 'source-over';
      c.top = im.top; c.h = im.h; c.src = im; st[key] = c; D.stats.bakes = (D.stats.bakes || 0) + 1; return c;
    } catch (e) { return null; }
  }
  D.bakeBudget = 1;
  D.layer = function (st, which) {
    if (!D.inFight || D.lvl < 1 || OFF.has('layer')) return null;
    const im = st[which]; if (!im || !im.width) return null;
    const blur = D.lvl >= 3 && which !== 'ground', key = '_l40' + which + (blur ? 'b' : '');
    let have = st[key];
    if (have === undefined) { if (D.bakeBudget <= 0) return null; D.bakeBudget--; have = bake(st, which, blur); } // one bake per frame at most
    return have && have.src === im ? have : null;
  };
  // pre-warm every variant (current level's first) in separate idle tasks, so none of it lands inside a frame
  D.warm = function (st) {
    if (!st || st._w402) return; st._w402 = true; if (!st.LW40) st.LW40 = 2 * (KF.ARENA || 600) + 900;
    const hi = D.level() >= 3, q = hi ? [['ground', 0], ['far', 1], ['mid', 1], ['far', 0], ['mid', 0]] : [['ground', 0], ['far', 0], ['mid', 0], ['far', 1], ['mid', 1]];
    const next = () => { const j = q.shift(); if (!j) return; try { bake(st, j[0], !!j[1]); } catch (e) {} setTimeout(next, 40); };
    setTimeout(next, 30);
  };
  D.fog = function () {};
  D.par = (p) => (!D.inFight || D.lvl < 1 ? p : p < 0.4 ? p * 0.6 : p < 0.9 ? p * 0.82 : p > 1.1 ? 1 + (p - 1) * 1.8 : p); // v4.0.1: wider parallax separation (far 0.25->0.15, mid 0.6->0.49, fore 1.25->1.45) // v4.0 fog is baked into the layer copies above (kept as a hook)

  // ---------------- lights for this frame ----------------
  function lightsFor(g, f) {
    const st = stageOf(g), L = lightOf(st), sx = (L.sun && L.sun[0]) || 0.6;
    let kx = clamp((sx - 0.5) * 3, -1, 1), ky = -0.75; // key light (stage sun), mostly from above
    const out = { dx: kx, dy: ky, col: L.rim || KF.rim || '#fff0d0', add: false, a: 0.68, ki: null, kiA: 0 };
    let best = 0;
    const consider = (x, y, col, s) => { const ddx = x - f.x, ddy = y - (f.y - 40 * f.S), d = Math.hypot(ddx, ddy), w = s * clamp(1 - d / 380, 0, 1); if (w > best && w > 0.18) { best = w; out.dx = ddx / (d || 1); out.dy = ddy / (d || 1); out.col = col; out.add = true; out.a = 0.45 + 0.55 * w; } };
    for (const o of g.f) {
      const B = o.beam; if (!B || B.phase === 'start') continue;
      const H = { x: B.ox + Math.cos(B.ang) * B.len, y: B.oy + Math.sin(B.ang) * B.len };
      consider(H.x, H.y, B.color, 1);
      if (o === f) consider(B.ox + Math.cos(B.ang) * 40, B.oy + Math.sin(B.ang) * 40, B.color, 0.9);
    }
    if (g.clash && g.clash.p) consider(g.clash.p.x, g.clash.p.y, '#ffffff', 1.1);
    for (const q of g.projectiles || []) consider(q.x, q.y, q.color || '#fff', 0.75);
    const ch = f.state === 'charge' || f.state === 'transform';
    if (ch || f.form > 0) { out.ki = f.kiColor ? f.kiColor() : '#ffd060'; out.kiA = ch ? (f.state === 'transform' ? 0.95 : 0.8) : 0.38 + 0.06 * Math.sin((g.time || 0) * 0.2); if (f._a42k && (g.time || 0) - (f._a42t || -9) < 3) out.kiA = Math.min(1, out.kiA * f._a42k); } // v4.2: rim pulses with the aura flames
    const n = Math.hypot(out.dx, out.dy) || 1; out.dx /= n; out.dy /= n;
    return out;
  }

  // ---------------- per-fighter lighting (drawFighter wrapper, in-fight main canvas only) ----------------
  // v4.0.1: the fighter is drawn as usual; a 0.4x copy (H) feeds ONE merged overlay (T = directional shade + rim crescents)
  // that is blitted once per fighter, plus the silhouette (Sh) / faded reflection (Rf) used by next frame's floor pass.
  // Slow poses (idle / walk / charge / block / guard) rebuild the overlay every 2nd frame (every 3rd at auto tier 1) and
  // re-anchor the cached one to the feet in between; fast states rebuild every frame so a rim never floats off the body.
  const BUF = new WeakMap();
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, w); c.height = Math.max(2, h); return c; };
  const NAMES = ['H', 'T', 'R', 'Sh', 'Rf'];
  const SLOW = { idle: 1, walk: 1, charge: 1, block: 1, guard: 1, crouch: 1, win: 1, intro: 1, taunt: 1, transform: 1 };
  function bufs(f, w, h) {
    let b = BUF.get(f);
    if (!b) { b = { n: 0, ok: false }; for (const n of NAMES) { b[n] = mk(w, h); b[n.toLowerCase() + 'x'] = b[n].getContext('2d'); } BUF.set(f, b); }
    if (b.H.width < w || b.H.height < h) { const W = Math.max(w, b.H.width), Hh = Math.max(h, b.H.height); for (const n of NAMES) { b[n].width = W; b[n].height = Hh; } b.ok = false; }
    return b;
  }
  const reset = (x, w, h) => { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, w + 2, h + 2); };
  const BRIGHT = new Map(); const bright = (c) => { let v = BRIGHT.get(c); if (!v) { const q = rgb(c); v = 'rgb(' + q.map((u) => Math.round(u + (255 - u) * 0.38)).join(',') + ')'; BRIGHT.set(c, v); } return v; };
  const Q = 0.4;
  const oDF = KF.drawFighter;
  KF.drawFighter = function (ctx, f) {
    const g = D.g;
    if (!g || D.busy || D._noLight || OFF.has('light') || ctx !== D.ctx || D.llvl < 3 || !(f instanceof KF.Fighter) || (f.alpha != null && f.alpha < 1) || !ctx.getTransform) return oDF.apply(this, arguments);
    const Lt = lightsFor(g, f);
    if (D.llvl < 4 && !Lt.add && !Lt.ki) return oDF.apply(this, arguments); // auto tier 1: only light fighters while a ki / beam light is on them
    const m = ctx.getTransform(), S = (f.S || 1) * (f.sizeMul || 1), sc0 = Math.hypot(m.a, m.b);
    const feetX = m.a * f.x + m.c * f.y + m.e, feetY = m.b * f.x + m.d * f.y + m.f;
    let b = BUF.get(f);
    const every = (D.llvl >= 4 ? 2 : 3) + (D.auraEvery && f._a42core != null && f._a42core === ((f.anim != null ? f.anim : f.t) || 0) ? D.auraEvery : 0), slow = (D.allReuse || !!SLOW[f.state]) && !Lt.add;
    const reuse = b && b.ok && slow && b.facing === f.facing && Math.abs(b.sc0 - sc0) < sc0 * 0.03 && (D.stats.frames + (f.side | 0)) % every !== 0 && b.frame >= D.stats.frames - every;
    if (reuse) { // cached overlay, re-anchored to the feet
      const r = oDF.apply(this, arguments);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(b.T, 0, 0, b.w, b.h, feetX + b.ox, feetY + b.oy, b.W, b.Hh); ctx.restore();
      D.stats.reused = (D.stats.reused || 0) + 1; return r;
    }
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    // overlay box only (the real fighter is drawn directly, never clipped)
    for (const X of [f.x - 58 * S, f.x + 58 * S]) for (const Y of [f.y - 102 * S, f.y + 8 * S]) { const px = m.a * X + m.c * Y + m.e, py = m.b * X + m.d * Y + m.f; if (px < bx0) bx0 = px; if (px > bx1) bx1 = px; if (py < by0) by0 = py; if (py > by1) by1 = py; }
    const CW = ctx.canvas ? ctx.canvas.width : 4096, CH = ctx.canvas ? ctx.canvas.height : 4096;
    bx0 = Math.floor(Math.max(-64, bx0)); by0 = Math.floor(Math.max(-64, by0)); bx1 = Math.ceil(Math.min(CW + 64, bx1)); by1 = Math.ceil(Math.min(CH + 64, by1));
    const W = bx1 - bx0, Hh = by1 - by0;
    if (W < 8 || Hh < 8 || W * Hh > 3e6) return oDF.apply(this, arguments);
    const w = Math.ceil(W * Q), h = Math.ceil(Hh * Q); b = bufs(f, w, h);
    // 1) small copy first (so any per-draw bookkeeping in drawFighter ends with the real, full-res draw)
    const hx = b.hx; reset(hx, w, h); hx.setTransform(m.a * Q, m.b * Q, m.c * Q, m.d * Q, (m.e - bx0) * Q, (m.f - by0) * Q);
    D.busy = true; try { oDF.call(this, hx, f); } catch (e) { D.busy = false; return oDF.apply(this, arguments); } D.busy = false;
    hx.setTransform(1, 0, 0, 1, 0, 0);
    // 2) the real fighter
    const r = oDF.apply(this, arguments);
    // 3) ONE merged overlay: shade (source-in on the silhouette) + rim crescents (source-over, brightened colour)
    const sc = sc0 * Q, fxh = (feetX - bx0) * Q, fyh = (feetY - by0) * Q, T = b.tx, R = b.rx;
    const cx = fxh + Lt.dx * 30 * S * sc, cy = fyh - 62 * S * sc + Lt.dy * 26 * S * sc, R0 = 28 * S * sc, R1 = 88 * S * sc;
    reset(T, w, h); T.drawImage(b.H, 0, 0); T.globalCompositeOperation = 'source-in';
    const sg = T.createRadialGradient(cx, cy, R0, cx, cy, R1);
    sg.addColorStop(0, 'rgba(16,6,40,0)'); sg.addColorStop(0.42, 'rgba(16,6,40,0.3)'); sg.addColorStop(1, 'rgba(16,6,40,0.52)');
    T.fillStyle = sg; T.fillRect(0, 0, w, h); T.globalCompositeOperation = 'source-over';
    const px = clamp(2.3 * sc, 1, 5);
    const rims = [[Lt.dx, Lt.dy, Lt.col, Lt.a, Lt.add]];
    if (Lt.ki && Lt.kiA > 0) { if (D.llvl >= 4 || Lt.kiA > 0.6) rims.push([-Lt.dx * 0.8, -0.6, Lt.ki, Lt.kiA, true]); if (D.llvl < 4 && rims.length > 1 && !Lt.add) rims.shift(); }
    for (const [dx, dy, col, a, add] of rims) {
      reset(R, w, h); R.drawImage(b.H, 0, 0); R.globalCompositeOperation = 'source-in'; R.fillStyle = bright(col); R.fillRect(0, 0, w, h);
      R.globalCompositeOperation = 'destination-out'; const k = px * (add ? 1.3 : 1); R.drawImage(b.H, -dx * k, -dy * k); // keep the light-facing crescent
      T.globalAlpha = clamp(add ? a : a * 1.1, 0, 1); T.drawImage(b.R, 0, 0); T.globalAlpha = 1;
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(b.T, 0, 0, w, h, bx0, by0, W, Hh); ctx.restore();
    // 4) silhouette (cast shadow) + faded reflection for the next frame's floor pass (every other rebuild is plenty)
    b.n++;
    if (b.n % 2 === 1 || !b.ok) {
      const sx = b.shx; reset(sx, w, h); sx.drawImage(b.H, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#05000c'; sx.fillRect(0, 0, w, h); sx.globalCompositeOperation = 'source-over';
      if (D.llvl >= 4) { const q = b.rfx; reset(q, w, h); q.drawImage(b.H, 0, 0); const mg = q.createLinearGradient(0, fyh, 0, fyh - 70 * S * sc); mg.addColorStop(0, 'rgba(0,0,0,0.05)'); mg.addColorStop(1, 'rgba(0,0,0,1)'); q.globalCompositeOperation = 'destination-out'; q.fillStyle = mg; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'source-over'; b.rf = true; } else b.rf = false;
      b.sw = w; b.sh = h; b.sW = W; b.sH = Hh; b.sox = bx0 - feetX; b.soy = by0 - feetY;
    }
    b.w = w; b.h = h; b.W = W; b.Hh = Hh; b.ox = bx0 - feetX; b.oy = by0 - feetY; b.dx = Lt.dx; b.frame = D.stats.frames; b.ok = true; b.facing = f.facing; b.sc0 = sc0;
    D.stats.lit++;
    return r;
  };

  // ---------------- floor pass: reflections, cast shadows, contact shadows, ki / beam light pools ----------------
  // cached 64 px soft sprites (one radial gradient per colour, ever) - drawImage is far cheaper than a gradient per call
  const SPR = new Map();
  const spr = (col, kind) => { const k = col + '|' + (kind || 0); let c = SPR.get(k); if (c) return c; c = mk(64, 64); const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (kind === 'rim') { gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.62, rgba(col, 0)); gr.addColorStop(1, rgba(col, 1)); } else { gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(0.5, rgba(col, 0.45)); gr.addColorStop(1, rgba(col, 0)); }
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); if (SPR.size > 80) SPR.clear(); SPR.set(k, c); return c; };
  const blob = (ctx, x, y, rx, ry, col, a, kind) => { if (a <= 0.004) return; const ga = ctx.globalAlpha; ctx.globalAlpha = ga * Math.min(1, a); ctx.drawImage(spr(col, kind), x - rx, y - ry, rx * 2, ry * 2); ctx.globalAlpha = ga; };
  D.blob = blob;
  D.shadows = function (g, ctx) {
    const lvl = D.lvl; if (lvl < 1 || OFF.has('shadow')) return false;
    const st = stageOf(g), refl = (LIGHT[st.id] || LIGHT.wastes).refl * (st.destroyed ? 0.6 : 1);
    const m = ctx.getTransform ? ctx.getTransform() : null;
    const fs = g.f.slice(); if (g.leavers) for (const L of g.leavers) if (L && L.f) fs.push(L.f);
    // light pools first (additive, under everything that stands on the floor)
    if (lvl >= 2) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const f of g.f) {
        if (f.alpha === 0) continue; const ch = f.state === 'charge' || f.state === 'transform';
        if (ch || f.form > 0) { const kc = f.kiColor(), hgt = clamp(1 + f.y / 160, 0.15, 1); const ak = f._a42k && (g.time || 0) - (f._a42t || -9) < 3 ? f._a42k : 1; blob(ctx, f.x, 2, 78 * f.S * (ch ? 1.15 : 0.9) * (0.9 + 0.1 * ak), 13, kc, Math.min(0.6, (ch ? 0.34 : 0.15) * hgt * ak)); } // v4.2: floor pool flickers with the aura
        const B = f.beam;
        if (B && B.phase !== 'start') {
          const k = B.phase === 'end' ? Math.max(0, 1 - B.t / 10) : 1, step = 70, n = Math.min(14, Math.ceil(B.len / step));
          for (let i = 1; i <= n; i++) { const d = Math.min(B.len, i * step), x = B.ox + Math.cos(B.ang) * d, y = B.oy + Math.sin(B.ang) * d, hgt = clamp(1 + y / 170, 0, 1); if (hgt > 0.05) blob(ctx, x, 3, 58, 11, B.color, 0.26 * hgt * k); }
        }
      }
      for (const q of g.projectiles || []) { const hgt = clamp(1 + q.y / 150, 0, 1); if (hgt > 0.05) blob(ctx, q.x, 3, 30 + q.r * 2, 7, q.color || '#fff', 0.3 * hgt); }
      if (g.clash && g.clash.p) { const P = g.clash.p, hgt = clamp(1 + P.y / 170, 0, 1); if (hgt > 0.05) blob(ctx, P.x, 3, 110, 18, '#ffffff', 0.3 * hgt); }
      ctx.restore();
    }
    for (const f of fs) {
      if (f.alpha === 0) continue;
      const hgt = clamp(1 + f.y / 200, 0.25, 1), b = BUF.get(f), fresh = b && b.ok && b.sw && b.frame >= D.stats.frames - 3 && lvl >= 3 && m;
      if (fresh) {
        const fx = m.a * f.x + m.e, fy = m.b * f.x + m.f; // floor point (world y = 0) under the fighter, device px
        const lift = (m.d * f.y); // fighter's height above the floor in device px (negative = up)
        ctx.save(); ctx.globalCompositeOperation = 'source-over';
        // reflection: mirrored about the floor line, squashed, faded (shiny floors only)
        if (lvl >= 4 && refl > 0.05 && !D.noRefl) {
          ctx.setTransform(1, 0, 0, -0.62, fx, fy - lift * 0.62 + 2);
          if (b.rf) { ctx.globalAlpha = refl * hgt; ctx.drawImage(b.Rf, 0, 0, b.sw, b.sh, b.sox, b.soy, b.sW, b.sH); }
        }
        // cast shadow: the silhouette laid back onto the floor, leaning away from the light
        ctx.setTransform(1, 0, D.noSkew ? 0 : b.dx * 0.7, -0.26, fx + (D.noSkew ? -b.dx * 0.18 * b.sH * 0.26 : 0), fy); // laid forward onto the near floor (key light is behind + above)
        ctx.globalAlpha = 0.46 * hgt * hgt; ctx.drawImage(b.Sh, 0, 0, b.sw, b.sh, b.sox, b.soy, b.sW, b.sH);
        ctx.restore();
      }
      // soft contact shadow (tight dark core + wide falloff)
      blob(ctx, f.x, 1.5, 34 * f.S * hgt, 7 * hgt, '#05000c', 0.62 * hgt);
      blob(ctx, f.x, 1, 15 * f.S * hgt, 3.4 * hgt, '#000000', 0.6 * hgt * hgt);
    }
    return true;
  };

  // ---------------- volumetric beams + ki blasts (drawn over the v3.9 cel beams) ----------------
  const oBeams = GP.drawBeams;
  GP.drawBeams = function (ctx) {
    const r = oBeams.apply(this, arguments);
    if (D.g !== this || D.lvl < 1 || D._noFX || OFF.has('fx')) return r;
    ctx.save();
    try {
      const time = this.time || 0;
      for (const f of this.f) {
        const B = f.beam; if (!B || B.phase === 'start') continue;
        const DK = (KF.CAM && KF.CAM.drawK) || 1, OX = f.x + (B.ox - f.x) * DK, OY = f.y + (B.oy - f.y) * DK;
        const k = B.phase === 'end' ? Math.max(0, 1 - B.t / 10) : 1; if (k <= 0) continue;
        const H = { x: B.ox + Math.cos(B.ang) * B.len, y: B.oy + Math.sin(B.ang) * B.len };
        const w = (14 + Math.sin(time * 0.9 + f.side) * 1.5) * k * (1 + f.form * 0.08) * (B.w || 1);
        const ang = Math.atan2(H.y - OY, H.x - OX), L = Math.hypot(H.x - OX, H.y - OY), c = B.color || '#7fd0ff';
        ctx.save(); ctx.translate(OX, OY); ctx.rotate(ang);
        // volumetric bloom around the beam (soft, additive)
        ctx.globalCompositeOperation = 'lighter';
        const vg = ctx.createLinearGradient(0, -w * 3.2, 0, w * 3.2);
        vg.addColorStop(0, rgba(c, 0)); vg.addColorStop(0.35, rgba(c, 0.10 * k)); vg.addColorStop(0.5, rgba(c, 0.16 * k)); vg.addColorStop(0.65, rgba(c, 0.10 * k)); vg.addColorStop(1, rgba(c, 0));
        if (D.lvl >= 3) { ctx.fillStyle = vg; ctx.fillRect(10, -w * 3.2, Math.max(0, L - 10), w * 6.4); }
        // cylinder shading: shadowed underside band + specular stripe on the lit top (within the beam body)
        const d0 = 26, d1 = Math.max(d0, L - w * 0.9);
        if (d1 > d0) {
          ctx.globalCompositeOperation = 'source-over';
          const cg = ctx.createLinearGradient(0, -w * 0.82, 0, w * 0.82);
          cg.addColorStop(0, 'rgba(10,0,30,0.0)'); cg.addColorStop(0.62, 'rgba(10,0,30,0.0)'); cg.addColorStop(0.8, 'rgba(10,0,30,0.2)'); cg.addColorStop(1, 'rgba(10,0,30,0.34)');
          ctx.fillStyle = cg; ctx.fillRect(d0, -w * 0.82, d1 - d0, w * 1.64);
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255,255,255,' + (0.42 * k).toFixed(3) + ')'; ctx.fillRect(d0 + 4, -w * 0.56, d1 - d0 - 8, Math.max(1, w * 0.12));
          // rotating rings: front half bright, back half dim = reads as a tube
          if (D.lvl >= 2) {
            ctx.lineWidth = Math.max(1, w * 0.1);
            for (let d = d0 + ((time * 6) % 38); d < d1; d += 38) {
              ctx.strokeStyle = rgba('#ffffff', 0.34 * k); ctx.beginPath(); ctx.ellipse(d, 0, w * 0.2, w * 0.86, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();
              ctx.strokeStyle = rgba(c, 0.18 * k); ctx.beginPath(); ctx.ellipse(d, 0, w * 0.2, w * 0.86, 0, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
            }
          }
        }
        // spherical head + muzzle: off-centre highlight toward the light (top), dark underside
        const sph = (x, R, a) => {
          ctx.globalCompositeOperation = 'source-over';
          const dg = ctx.createRadialGradient(x - R * 0.3, -R * 0.35, R * 0.2, x, 0, R); dg.addColorStop(0, 'rgba(10,0,30,0)'); dg.addColorStop(0.7, 'rgba(10,0,30,0)'); dg.addColorStop(1, 'rgba(10,0,30,' + (0.3 * a).toFixed(3) + ')');
          ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(x, 0, R, 0, TAU); ctx.fill();
          ctx.globalCompositeOperation = 'lighter';
          const hg = ctx.createRadialGradient(x - R * 0.32, -R * 0.38, 0, x - R * 0.32, -R * 0.38, R * 0.7); hg.addColorStop(0, 'rgba(255,255,255,' + (0.7 * a).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x - R * 0.32, -R * 0.38, R * 0.7, 0, TAU); ctx.fill();
          const og = ctx.createRadialGradient(x, 0, R * 0.8, x, 0, R * 2.6); og.addColorStop(0, rgba(c, 0.22 * a)); og.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = og; ctx.beginPath(); ctx.arc(x, 0, R * 2.6, 0, TAU); ctx.fill();
        };
        if (B.phase !== 'clash') sph(L, w * 1.15, k);
        sph(0, w * 0.95, k * 0.8);
        ctx.restore(); D.stats.beams++;
      }
    } catch (e) { window.__kfErr && window.__kfErr('v40 beams ' + e.message); }
    ctx.restore();
    return r;
  };
  const oProj = GP.drawProjectiles;
  GP.drawProjectiles = function (ctx) {
    const r = oProj.apply(this, arguments);
    if (D.g !== this || D.lvl < 1 || D._noFX || OFF.has('fx') || !this.projectiles || !this.projectiles.length) return r;
    ctx.save();
    try {
      for (const q of this.projectiles) {
        if (q.kind === 'crescent' || q.kind === 'blade') continue;
        const R = q.r * 1.05, c = q.color || '#fff';
        ctx.globalCompositeOperation = 'source-over'; blob(ctx, q.x + R * 0.06, q.y + R * 0.08, R, R, '#0a001e', 0.4, 'rim'); // dark limb = sphere
        ctx.globalCompositeOperation = 'lighter'; blob(ctx, q.x - R * 0.35, q.y - R * 0.4, R * 0.6, R * 0.6, '#ffffff', 0.8); blob(ctx, q.x, q.y, R * 3.4, R * 3.4, c, 0.3);
        D.stats.blasts++;
      }
    } catch (e) { window.__kfErr && window.__kfErr('v40 blasts ' + e.message); }
    ctx.restore();
    return r;
  };

  // ---------------- v4.0.2 lighting governor (issue 1: stutter in the first full-quality seconds) ----------------
  // Each fight STARTS at the safe light level (3 = light fighters only while a ki / beam light is on them) for its first
  // ~1.5 s (warm-up: layer bakes + buffers), then steps up to full per-fighter lighting only if frames are fast, and steps
  // back down for the rest of the fight if full lighting makes frames slow. Settings > Visual effects: High = always full.
  // Deterministic / scripted draws (KF.debug.freeze) skip the governor, so shots, benches and parity stay reproducible.
  D.govOn = true;
  function gov(g, s) {
    const S = KF.settings || {};
    if (!D.govOn || S.fx === 'high' || (KF.ui && KF.ui.frozen)) return 4;
    const G = s.gov || (s.gov = { n: 0, ema: 16.7, cap: 3, bad: 0, good: 0, last: 0, drops: 0 });
    const now = performance.now(), dt = G.last ? now - G.last : 16.7; G.last = now; G.n++;
    if (dt > 0 && dt < 250) G.ema += (dt - G.ema) * 0.08;
    if (G.n < 90) return 3; // warm-up: safe level
    if (G.cap < 4) { if (G.ema < 18.5) G.good++; else G.good = 0; if (G.good > (G.drops ? 300 : 30)) { G.cap = 4; G.good = 0; G.bad = 0; } }
    else { if (G.ema > 23) G.bad++; else G.bad = Math.max(0, G.bad - 1); if (G.bad > 45) { G.cap = 3; G.bad = 0; G.good = 0; G.drops++; } }
    D.stats.govCap = G.cap; return G.cap;
  }

  // ---------------- v4.0.2 deeper floor framing (issue 2) ----------------
  // The fighters' ground line moves up from 0.86 to ~0.75 of the screen height (KF.CAM.ground 0.36 -> 0.25) so 75-103 px of
  // perspective floor shows under the feet instead of 50-59, and the close-range zoom cap eases (vh/150 -> vh/185) so close
  // fighters still fit under the HUD. keepFightersClear / the control clear-rectangle are untouched (same rules, same
  // touch layout). Never shows past the bottom of the ground layer (world y 160). Camera only: gameplay never reads it.
  D.frame = { ground: 0.25, maxDiv: 185 };
  const oUC = GP.updateCamera;
  GP.updateCamera = function () {
    const C = KF.CAM; if (!C || !this.vh || this.opts && this.opts.mode === '2p' || !D.level() || OFF.has('frame')) return oUC.apply(this, arguments);
    const g0 = C.ground, m0 = C.maxDiv, z = (this.cam && this.cam.zoom) || 1.5;
    C.ground = Math.max(D.frame.ground, 0.5 - 150 * z / this.vh); C.maxDiv = D.frame.maxDiv;
    try { return oUC.apply(this, arguments); } finally { C.ground = g0; C.maxDiv = m0; }
  };
  // background dolly (issue 3): far / mid layers zoom about the screen centre while the fighters keep their size
  D.dz = 0;
  D.dolly = (p) => (!D.inFight || !D.dz || p >= 1 ? 1 : 1 + D.dz * (1 - p) * 1.25);

  // ---------------- v4.0.2 foreground bokeh (issue 5) ----------------
  // near ambient dots were 0.18-alpha discs of the ambient colour drawn over everything -> grey smudges on sprites.
  // Now: soft additive sprite (never darkens), faded out over / near the fighters' screen boxes. Same particles, same RNG.
  D.rects = [];
  D.bokeh = function (ctx, x, y, r, col) {
    if (!D.inFight || D.lvl < 2 || OFF.has('bokeh')) return false;
    let k = 1; for (const q of D.rects) { const dx = Math.max(q.l - x, 0, x - q.r), dy = Math.max(q.t - y, 0, y - q.b), d = Math.hypot(dx, dy); k = Math.min(k, clamp((d - r) / 36, 0, 1)); if (!k) break; }
    if (k > 0.02) { const go = ctx.globalCompositeOperation, ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; blob(ctx, x, y, r * 2.6, r * 2.6, col, 0.2 * k); ctx.globalCompositeOperation = go; ctx.globalAlpha = ga; }
    D.stats.bokeh = (D.stats.bokeh || 0) + 1; return true;
  };

  // ---------------- v4.0.2 softer, shorter transformation flash (issue 4) ----------------
  D.softTF = true;
  const tfPeak = (g) => { for (const f of g.f || []) if (f.state === 'transform' && f.t >= 40 && f.t < 64) return true; return false; };
  let VIG = null; const vign = () => { if (VIG) return VIG; VIG = mk(128, 128); const x = VIG.getContext('2d'), gr = x.createRadialGradient(64, 64, 64 * 0.22, 64, 64, 64 * 0.62); gr.addColorStop(0, 'rgba(6,0,16,0)'); gr.addColorStop(1, 'rgba(6,0,16,1)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return VIG; };
  const oHUD = GP.drawHUD;
  GP.drawHUD = function (ctx, vw, vh) {
    if (D.softTF && this._v39fs > 0 && tfPeak(this)) { const fs = this._v39fs; this._v39fs = fs > 4 ? (fs - 4) * 0.6 : 0; D.stats.softTF = (D.stats.softTF || 0) + 1; } // 10 -> 6 frames, ~1/3 strength
    const cl = D.clashK || 0;
    if (cl > 0.01 && D.g === this) { // beam-clash cinematic crop: letterbox bars + a vignette that focuses on the clash point (under the HUD)
      try {
        const P = this.clash && this.clash.p, cam = this.cam, z = cam.zoomFx || cam.zoom || 1;
        const px = P ? vw / 2 + (P.x - cam.x) * z : vw / 2, py = P ? vh / 2 + (P.y - cam.y) * z : vh * 0.6;
        ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        if (D.lvl >= 3) { ctx.globalAlpha = 0.42 * cl; ctx.drawImage(vign(), px - vw, py - vh, vw * 2, vh * 2); ctx.globalAlpha = 1; } // cached 128 px vignette (a per-frame full-screen gradient cost ~3 ms)
        const bh = Math.round(vh * 0.075 * cl); ctx.fillStyle = 'rgba(0,0,0,0.86)'; ctx.fillRect(0, 0, vw, bh); ctx.fillRect(0, vh - bh, vw, bh);
        ctx.restore(); D.stats.clashCrop = (D.stats.clashCrop || 0) + 1;
      } catch (e) { window.__kfErr && window.__kfErr('v40 clash ' + e.message); }
    }
    return oHUD.apply(this, arguments);
  };

  // ---------------- dynamic camera (visual only; values restored after the draw) ----------------
  const CS = new WeakMap();
  if (KF.supers37 && KF.supers37.roll) { const oRoll = KF.supers37.roll; KF.supers37.roll = function (g) { const r = oRoll.apply(this, arguments); return D.g === g && D.lvl >= 1 ? r + D.tilt : r; }; }
  const oDraw = GP.draw;
  GP.draw = function (ctx, vw, vh) {
    const lvl = D.level();
    if (!lvl || !this.cam) return oDraw.apply(this, arguments);
    const cam = this.cam;
    if (!this._camInit) { this.vw = vw; this.vh = vh; this._camInit = true; this.updateCamera(true); } // same first-frame init the original draw does
    let s = CS.get(this); if (!s) { s = { e: 0, tilt: 0, px: cam.x, fx: 0, cl: 0 }; CS.set(this, s); D.warm(this.stage); }
    if (this.stage && !this.stage._w402) D.warm(this.stage); // a rebuilt (broken) stage warms too
    // swoop target: supers / beams / K.O. / big hits
    let tgt = 0, foc = null;
    if (this.cine) { tgt = 0.2; foc = this.cine.att; }
    else if (this.phase === 'ko' || this.phase === 'end') { tgt = this.phase === 'ko' ? 0.2 : 0.05; }
    else if (this.clash && this.clash.p) { tgt = 0.15; foc = { x: (this.clash.p.x + (this.f[0].x + this.f[1].x) / 2) / 2 }; } // v4.0.2: push toward the clash / fighters mid-point
    else { for (const f of this.f) if (f.beam && f.beam.phase !== 'end') { tgt = f.beam.phase === 'start' ? 0.09 : 0.13; foc = f; } }
    if (!tgt && (this.hitstop > 4 || this.kick > 0.03)) tgt = 0.08;
    const vel = cam.x - s.px; s.px = cam.x;
    tgt += Math.min(0.025, Math.abs(vel) * 0.008); // dolly in a touch while the camera tracks
    s.e += (tgt - s.e) * (tgt > s.e ? 0.14 : 0.05);
    const fx = foc ? clamp((foc.x - cam.x) * 0.4, -90, 90) * Math.min(1, s.e / 0.13) : 0; s.fx += (fx - s.fx) * 0.12;
    s.tilt += ((D.cam.tilt ? clamp(-vel * 0.0022, -0.009, 0.009) : 0) - s.tilt) * 0.08; if (!D.cam.swoop || OFF.has('cam')) { s.e = 0; s.fx = 0; }
    s.cl += ((this.clash && this.clash.p && !OFF.has('clash') ? 1 : 0) - s.cl) * 0.09; if (s.cl < 0.004) s.cl = 0; // v4.0.2 clash cinematic crop
    const zf0 = cam.zoomFx, cx0 = cam.x, cy0 = cam.y, cp0 = this.camPunch, had = Object.prototype.hasOwnProperty.call(this, 'camPunch');
    D.g = this; D.ctx = ctx; D.lvl = lvl; D.llvl = Math.min(lvl, gov(this, s)); D.bakeBudget = 1; D.inFight = true; D.tilt = Math.abs(s.tilt) > 0.0004 ? s.tilt : 0; D.stats.frames++;
    try {
      if (s.e > 0.002 || Math.abs(s.fx) > 0.5) {
        cam.x = cx0 + s.fx; cam.y = cy0 - 22 * s.e;
        this.vw = vw; this.vh = vh; this.camPunch = (cp0 || 0) + s.e;
        cam.zoomFx = this.punchZoom(cam, cam.zoom); // same clamp that keeps everyone clear of the touch controls / HUD
      }
      D.clashK = lvl >= 2 ? s.cl : 0; D.dz = lvl >= 2 ? 0.16 * s.cl : 0;
      const z = cam.zoomFx || cam.zoom || 1; D.rects.length = 0;
      if (this.fighterBounds) for (const q of this.fighterBounds()) D.rects.push({ l: vw / 2 + (q.l - cam.x) * z, r: vw / 2 + (q.r - cam.x) * z, t: vh / 2 + (q.t - 12 - cam.y) * z, b: vh / 2 + (q.b - cam.y) * z });
      return oDraw.apply(this, arguments);
    } finally {
      cam.zoomFx = zf0; cam.x = cx0; cam.y = cy0; if (had) this.camPunch = cp0; else delete this.camPunch;
      D.g = null; D.ctx = null; D.inFight = false; D.tilt = 0; D.dz = 0; D.clashK = 0;
    }
  };
})();
