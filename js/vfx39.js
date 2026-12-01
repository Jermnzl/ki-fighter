// v3.9 CEL VFX: 90s TV anime move effects that match the Blender toon roster. Hard-edged 2-3 tone fills, dark ink
// outlines, white-hot cores, impact spikes, shockwaves, rock chunks and ground cracks instead of soft radial glows.
// Per-fighter hit sparks, ki blasts and beam shapes; a readable guard shield; attacker-coloured explosions; vanish
// afterimages + zip streaks; dash dust; charge rings with lifting rocks; transform light pillars; LV3 ultimate overlays
// for every fighter (Tavi's glyph wheel and Halden's blizzard were missing); cel beam clash; tinted screen flash.
// RENDER ONLY: the original spawners still run (with their particles muted) so Math.random is consumed exactly as in
// v3.8 and gameplay, hitboxes, timing and the RNG are unchanged. Own particles live in a fixed, pooled ring buffer.
'use strict';
(function () {
  if (!KF.Game || !KF.FX) return;
  const TAU = Math.PI * 2, GP = KF.Game.prototype, FP = KF.FX.prototype, V39 = (KF.vfx39 = { on: true, stats: { spawned: 0, peak: 0 } });
  const hash = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  let rs = 987654321; const R = () => ((rs = (Math.imul(rs, 48271) + 11) & 0x7fffffff) / 0x7fffffff); // private VFX RNG (never Math.random)
  const rr = (a, b) => a + (b - a) * R();
  // ---------------- colours ----------------
  const CC = new Map();
  const hex = (c) => { if (typeof c !== 'string') return '#ffffff'; if (c[0] === '#' && c.length === 4) return '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; return c[0] === '#' && c.length === 7 ? c : '#ffffff'; };
  const sh = (c, k) => { const key = c + '|' + k; let v = CC.get(key); if (!v) { try { v = KF.shade(hex(c), k); } catch (e) { v = c; } if (CC.size > 600) CC.clear(); CC.set(key, v); } return v; };
  const ink = (c) => sh(c, -0.78), light = (c) => sh(c, 0.5), mid = (c) => sh(c, 0.22), dark = (c) => sh(c, -0.35);
  const mix = (a, b, t) => { const key = a + b + (t * 20 | 0); let v = CC.get(key); if (!v) { try { const A = KF.hexToRgb(hex(a)), B = KF.hexToRgb(hex(b)); v = '#' + [0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * (t * 20 | 0) / 20).toString(16).padStart(2, '0')).join(''); } catch (e) { v = a; } CC.set(key, v); } return v; };
  const INK = '#1a0f1e';
  // ---------------- per-fighter styles ----------------
  const STY = {
    kaizen: { hit: 'star', blast: 'crescent', beam: 'cannon' }, sora: { hit: 'gale', blast: 'blade', beam: 'spiral' },
    brakk: { hit: 'magma', blast: 'boulder', beam: 'magma' }, nyra: { hit: 'jade', blast: 'leaf', beam: 'ray' },
    kiro: { hit: 'volt', blast: 'volt', beam: 'rail' }, vela: { hit: 'shade', blast: 'shade', beam: 'pierce' },
    zerath: { hit: 'void', blast: 'void', beam: 'void' }, mira: { hit: 'sun', blast: 'sunspear', beam: 'sun' },
    juno: { hit: 'forge', blast: 'slag', beam: 'forge' }, tavi: { hit: 'glyph', blast: 'glyph', beam: 'sigil' },
    halden: { hit: 'frost', blast: 'ice', beam: 'frost' },
  };
  const BYKIND = { crescent: 'kaizen', blade: 'sora', boulder: 'brakk', spread: 'nyra', double: 'kiro', shade: 'vela', void: 'zerath', glyph: 'tavi' };
  const ALIAS = { colossus: 'zerath' };
  const sty = (f) => { if (!f || !f.def) return STY.kaizen; const id = f.def.baseId || f.def.id; return STY[id] || STY[ALIAS[id]] || STY[BYKIND[f.def.blast]] || STY.kaizen; };
  V39.STY = STY; V39.sty = sty;

  // ---------------- pooled particles ----------------
  const CAP = 200, CAPLOW = 90, POOL = []; let head = 0, live = 0, poolG = null;
  for (let i = 0; i < CAP; i++) POOL.push({ on: false, k: '', x: 0, y: 0, vx: 0, vy: 0, g: 0, dr: 1, rot: 0, vr: 0, life: 0, max: 1, s: 1, c: '#fff', c2: '', sd: 0, a: 0, b: 0, d: 1, st: '', ref: null, gr: false });
  function spawn(g, k, x, y, o) {
    if (!V39.on || KF.CEL38 === false) return null;
    if (poolG !== g) { for (const q of POOL) { q.on = false; q.ref = null; } live = 0; poolG = g; }
    const cap = KF.fxLow ? ((KF.aqTier | 0) >= 3 ? 36 : (KF.aqTier | 0) >= 2 ? 50 : CAPLOW) : CAP; // v3.9.3 auto quality tiers
    let q = null;
    if (live >= cap) { // full: recycle the oldest live slot
      for (let n = 0; n < CAP; n++) { const p = POOL[(head + n) % CAP]; if (p.on) { q = p; head = (head + n + 1) % CAP; break; } }
      live--;
    } else {
      for (let n = 0; n < CAP; n++) { const i = (head + n) % CAP; if (!POOL[i].on) { q = POOL[i]; head = (i + 1) % CAP; break; } }
    }
    if (!q) return null;
    q.on = true; q.k = k; q.x = x; q.y = y; q.vx = 0; q.vy = 0; q.g = 0; q.dr = 1; q.rot = 0; q.vr = 0; q.life = q.max = 12; q.s = 10; q.c = '#ffffff'; q.c2 = ''; q.sd = (R() * 1e6) | 0; q.a = 0; q.b = 0; q.d = 1; q.st = ''; q.ref = null; q.gr = false;
    if (o) for (const key in o) q[key] = o[key];
    if (o && o.life) q.max = o.life;
    live++; V39.stats.spawned++; if (live > V39.stats.peak) V39.stats.peak = live;
    return q;
  }
  V39.live = () => live;
  // v3.9.1: the beam breaks up when its firer is interrupted (called by fix391.js just before the beam is removed)
  V39.beamCut = function (g, f, B) {
    const c = B.color || f.kiColor(), L = Math.max(0, Math.min(B.len || 0, 700)), ca = Math.cos(B.ang || 0), sa = Math.sin(B.ang || 0);
    spawn(g, 'cring', B.ox, B.oy, { life: 10, s: 30, c, st: 'thin' });
    const n = Math.min(9, 2 + Math.floor(L / 70));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = B.ox + ca * L * t, y = B.oy + sa * L * t, an = (B.ang || 0) + (R() < 0.5 ? 1.57 : -1.57) + (R() - 0.5) * 0.9, sp = 1.5 + R() * 3;
      spawn(g, 'shard', x, y, { vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, dr: 0.88, life: 8 + ((R() * 5) | 0), s: 6 + R() * 5, c: i % 2 ? '#ffffff' : c });
    }
    if (L > 20) spawn(g, 'pop', B.ox + ca * L, B.oy + sa * L, { life: 8, s: 18, c, rot: R() * TAU });
  };
  function updatePool() {
    for (const q of POOL) {
      if (!q.on) continue;
      q.x += q.vx; q.y += q.vy; q.vy += q.g; q.vx *= q.dr; q.vy *= q.dr; q.rot += q.vr;
      if (q.gr && q.y > -1) { q.y = -1; if (q.vy > 1.2) { q.vy *= -0.35; q.vx *= 0.6; q.vr *= 0.5; } else { q.vy = 0; q.vx *= 0.8; q.vr *= 0.7; } }
      if (--q.life <= 0) { q.on = false; q.ref = null; live--; }
    }
  }

  // ---------------- shape helpers ----------------
  function starPath(ctx, x, y, r, n, inner, rot, sd, jag) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i / (n * 2)) * TAU, o = i % 2 ? inner : 1 - jag * hash(sd, i);
      const px = x + Math.cos(a) * r * o, py = y + Math.sin(a) * r * o; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  function polyPath(ctx, x, y, r, n, rot, sd, jag) { // lumpy rock / hex outline
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU, o = 1 - jag * hash(sd + 3, i); const px = x + Math.cos(a) * r * o, py = y + Math.sin(a) * r * o; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.closePath();
  }
  function disc(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.fill(); }
  function cel3(ctx, pathFn, c, k) { // ink -> base -> light -> white-hot, each a scaled copy of the same path
    pathFn(1.14); ctx.fillStyle = ink(c); ctx.fill();
    pathFn(1); ctx.fillStyle = c; ctx.fill();
    pathFn(0.68); ctx.fillStyle = light(c); ctx.fill();
    if (k !== false) { pathFn(0.38); ctx.fillStyle = '#ffffff'; ctx.fill(); }
  }
  function shardPath(ctx, x, y, ang, len, w) { const c = Math.cos(ang), s = Math.sin(ang); ctx.moveTo(x + c * len, y + s * len); ctx.lineTo(x - s * w, y + c * w); ctx.lineTo(x - c * len * 0.25, y - s * len * 0.25); ctx.lineTo(x + s * w, y - c * w); ctx.closePath(); }
  function bolt(ctx, x0, y0, x1, y1, n, amp, sd) { ctx.moveTo(x0, y0); for (let i = 1; i < n; i++) { const t = i / n, nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1, o = (hash(sd, i) - 0.5) * 2 * amp; ctx.lineTo(x0 + (x1 - x0) * t + nx / L * o, y0 + (y1 - y0) * t + ny / L * o); } ctx.lineTo(x1, y1); }
  function rock(ctx, x, y, r, rot, sd, c) {
    const base = c || '#8a7258';
    polyPath(ctx, x, y, r + 1.2, 6, rot, sd, 0.3); ctx.fillStyle = INK; ctx.fill();
    polyPath(ctx, x, y, r, 6, rot, sd, 0.3); ctx.fillStyle = base; ctx.fill();
    ctx.fillStyle = sh(base, 0.32); ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r * 0.2); ctx.lineTo(x + r * 0.1, y - r * 0.7); ctx.lineTo(x + r * 0.45, y - r * 0.25); ctx.closePath(); ctx.fill();
  }
  function hexPath(ctx, x, y, r, rot) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = rot + i * TAU / 6; i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
  function rune(ctx, x, y, r, rot, col, lw) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.moveTo(-r * 0.6, -r * 0.35); ctx.lineTo(r * 0.6, r * 0.2); ctx.moveTo(-r * 0.5, r * 0.55); ctx.lineTo(r * 0.5, r * 0.55); ctx.stroke(); ctx.restore(); }
  function ellBand(ctx, x, y, rx, ry, w, col, inkc) { // flat shockwave band (ink, colour, white edge)
    ctx.lineWidth = w + 2.4; ctx.strokeStyle = inkc || INK; ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, TAU); ctx.stroke();
    ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
    ctx.lineWidth = Math.max(0.8, w * 0.35); ctx.strokeStyle = '#ffffff'; ctx.stroke();
  }
  V39.draw = { starPath, polyPath, cel3, rock, hexPath, rune, ellBand, bolt };

  // ---------------- posterized glow (replaces the soft radial sprite for small / medium glows) ----------------
  const oGlow = KF.drawGlow, celC = new Map();
  function celGlow(color) {
    let c = celC.get(color); if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), col = hex(color);
    x.fillStyle = KF.rgba(col, 0.16); x.beginPath(); x.arc(32, 32, 31, 0, TAU); x.fill();
    x.fillStyle = KF.rgba(col, 0.42); x.beginPath(); x.arc(32, 32, 21, 0, TAU); x.fill();
    x.fillStyle = KF.rgba(sh(col, 0.45), 0.85); x.beginPath(); x.arc(32, 32, 12.5, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.95)'; x.beginPath(); x.arc(32, 32, 6.5, 0, TAU); x.fill();
    if (celC.size > 120) celC.clear(); celC.set(color, c); return c;
  }
  KF.drawGlow = function (ctx, color, x, y, r, alpha = 1) {
    if (!V39.on || KF.CEL38 === false || r > 60 || V39.softGlow) return oGlow.apply(this, arguments);
    ctx.globalAlpha = alpha; ctx.drawImage(celGlow(color), x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); ctx.globalAlpha = 1;
  };

  // ---------------- spawner overrides (original runs muted -> identical Math.random use) ----------------
  const NOP = () => {};
  const wrap = (name, after) => {
    const o = FP[name]; if (!o) return;
    FP[name] = function () {
      if (!V39.on || KF.CEL38 === false) return o.apply(this, arguments);
      const add = this.add; this.add = NOP; let r;
      try { r = o.apply(this, arguments); } finally { this.add = add; }
      try { after.apply(this, arguments); } catch (e) { window.__kfErr && window.__kfErr('vfx39 ' + name + ' ' + e.message); }
      return r;
    };
  };
  let CUR = null; // attacker / defender of the hit being applied (set around applyHit)
  const near = (g, x) => { let b = null, d = 1e9; for (const f of g.f || []) { const dd = Math.abs(f.x - x); if (dd < d) { d = dd; b = f; } } return b; };

  // hit sparks: per-fighter shape; light / medium / heavy differ in shape, layers and debris, not just size
  function hitSpark(g, x, y, color, str, att) {
    const big = str === 'H' || str === 'X', md = str === 'M', st = att ? sty(att).hit : 'star', c = hex(color);
    const S = (big ? 30 : md ? 20 : 13) * (str === 'X' ? 1.3 : 1) * (g.cine ? 0.65 : 1), L = big ? 13 : md ? 10 : 8; // cinematics zoom in: smaller sparks keep the fighters visible
    spawn(g, 'hit', x, y, { life: L, s: S, c, st, a: big ? 2 : md ? 1 : 0, rot: R() * TAU });
    const n = big ? 8 : md ? 5 : 3;
    for (let i = 0; i < n; i++) { const a = R() * TAU, sp = rr(3, big ? 9 : 6); spawn(g, 'shard', x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dr: 0.86, life: rr(8, 13) | 0, s: rr(5, big ? 11 : 8), c, st }); }
    if (big) { spawn(g, 'cring', x, y, { life: 12, s: S * 2.3, c, st: 'thin' }); spawn(g, 'spikes', x, y, { life: 7, s: S * 1.6, c: INK }); }
    if (st === 'magma' || st === 'forge') for (let i = 0; i < (big ? 4 : 2); i++) spawn(g, 'rock', x, y, { vx: rr(-4, 4), vy: rr(-6, -2), g: 0.4, gr: true, life: 34, s: rr(2, big ? 4.5 : 3), c: st === 'magma' ? '#7a4a34' : '#6a6470', c2: c, vr: rr(-0.3, 0.3) });
    if (st === 'shade' || st === 'void') for (let i = 0; i < (big ? 5 : 3); i++) { const a = R() * TAU; spawn(g, 'blob', x, y, { vx: Math.cos(a) * rr(2, 5), vy: Math.sin(a) * rr(2, 5), dr: 0.85, life: 14, s: rr(2, 4.5), c }); }
  }
  wrap('sparkStr', function (x, y, color, str) { hitSpark(this.g, x, y, color, str, CUR && CUR.att); });
  wrap('spark', function (x, y, color, heavy) { hitSpark(this.g, x, y, color, heavy ? 'H' : 'L', CUR && CUR.att); });
  wrap('blockSpark', function (x, y) {
    const g = this.g, d = (CUR && CUR.def) || near(g, x), a = (CUR && CUR.att) || (g.f && g.f.find((f) => f !== d));
    const S = (d && d.S) || 1, dir = a && d ? (Math.sign(a.x - d.x) || d.facing || 1) : 1, c = d && d.kiColor ? hex(d.kiColor()) : '#9fe6ff';
    const cy = d ? d.y - 40 * S : y;
    spawn(g, 'shield', d ? d.x + dir * 14 * S : x, cy, { life: 14, s: 34 * S, c, d: dir, a: y - cy });
    for (let i = 0; i < 4; i++) { const an = rr(-1.1, 1.1); spawn(g, 'shard', x, y, { vx: dir * Math.cos(an) * rr(3, 6), vy: Math.sin(an) * rr(2, 5), dr: 0.85, life: 9, s: rr(5, 8), c: '#e8fbff', st: 'block' }); }
  });
  wrap('muzzle', function (x, y, color) { spawn(this.g, 'muzzle', x, y, { life: 8, s: 15, c: hex(color), rot: R() * TAU }); });
  wrap('ring', function (x, y, color, size) { spawn(this.g, 'cring', x, y, { life: 20, s: size, c: hex(color), b: 0.5 }); });
  wrap('dust', function (x, y, n) { const m = Math.min(n, KF.fxLow ? 5 : 10); for (let i = 0; i < m; i++) spawn(this.g, 'puff', x + rr(-12, 12), y - 3, { vx: rr(-2.6, 2.6), vy: rr(-1.6, -0.3), dr: 0.92, life: 26, s: rr(5, 9), c: '#d8c8b0' }); });
  wrap('chargeParticles', function (f, big) {
    const g = this.g, c = hex(f.kiColor());
    spawn(g, 'rise', f.x + rr(-20, 20) * f.S, f.y - rr(0, 30), { vy: rr(-4.5, -2.5), life: 16, s: rr(8, 14), c });
    if (!f.flying && f.y > -4 && R() < (big ? 0.5 : 0.34)) spawn(g, 'rock', f.x + rr(-38, 38) * f.S, -1, { vy: rr(-1.6, -0.8), vx: rr(-0.2, 0.2), life: 44, s: rr(1.8, 3.6), vr: rr(-0.12, 0.12), dr: 0.985 });
  });
  wrap('beamCharge', function (f) {
    const h = f.handPos(), c = hex(f.kiColor()), a = R() * TAU, r = rr(22, 38);
    spawn(this.g, 'shard', h.x - f.facing * 6 + Math.cos(a) * r, h.y + 6 + Math.sin(a) * r, { vx: -Math.cos(a) * r / 9, vy: -Math.sin(a) * r / 9, life: 9, s: 7, c, st: 'in' });
  });
  wrap('vanishPuff', function (f) {
    const g = this.g, c = hex(f.kiColor()), cy = f.y - 36 * f.S;
    spawn(g, 'pop', f.x, cy, { life: 10, s: 26 * f.S, c, rot: R() * TAU });
    spawn(g, 'after', f.x, f.y, { life: 16, ref: { def: f.def, form: f.form, pal: f.pal, costume: f.costume, cur: Object.assign({}, f.cur), facing: f.facing }, c });
    const L = f._v39vp; // second puff within a few frames = the blink: zip streak between the two points
    if (L && g.time - L.t < 12 && Math.hypot(f.x - L.x, f.y - L.y) > 20) spawn(g, 'zip', L.x, L.y - 36 * f.S, { life: 10, a: f.x, b: cy, c, s: 9 * f.S });
    f._v39vp = { t: g.time, x: f.x, y: f.y };
    for (let i = 0; i < 6; i++) spawn(g, 'speed', f.x + rr(-16, 16), cy + rr(-30, 30) * f.S, { life: 8, s: rr(26, 52), c: i % 2 ? '#ffffff' : c, d: f.facing });
  });
  wrap('wallBounce', function (x, y) {
    const g = this.g; spawn(g, 'cring', x, y, { life: 16, s: 46, c: '#ffe8a0', b: 0.5 }); spawn(g, 'wcrack', x, y, { life: 40, s: 46 });
    for (let i = 0; i < 5; i++) spawn(g, 'rock', x, y + rr(-30, 30), { vx: -Math.sign(x) * rr(1, 4), vy: rr(-4, 0), g: 0.35, gr: true, life: 34, s: rr(2, 4), vr: rr(-0.3, 0.3) });
  });
  wrap('crater', function (x) {
    const g = this.g; spawn(g, 'crack', x, -1, { life: 70, s: 84 });
    spawn(g, 'cring', x, -2, { life: 18, s: 70, c: '#ffd9a0', st: 'ground' });
    for (let i = 0; i < (KF.fxLow ? 5 : 9); i++) spawn(g, 'rock', x + rr(-22, 22), -2, { vx: rr(-4.5, 4.5), vy: rr(-9, -4), g: 0.38, gr: true, life: 44, s: rr(3, 6.5), vr: rr(-0.35, 0.35) });
    for (let i = 0; i < (KF.fxLow ? 4 : 8); i++) spawn(g, 'puff', x + rr(-22, 22), -4, { vx: rr(-3, 3), vy: rr(-1.8, -0.2), dr: 0.92, life: 28, s: rr(6, 11), c: '#d8c8b0' });
  });
  const oApply = GP.applyHit;
  GP.applyHit = function (att, def) { const prev = CUR; CUR = { att, def }; try { return oApply.apply(this, arguments); } finally { CUR = prev; } };

  // ---------------- explosions in the attacker's colour ----------------
  const BOOMS = [];
  if (KF.anime38) {
    const oBoom = KF.anime38.boom;
    KF.anime38.boom = function (g, x, y, s, col) {
      if (!V39.on || KF.CEL38 === false) return oBoom.apply(this, arguments);
      if (BOOMS.length >= 4) BOOMS.shift();
      const p = [], n = KF.fxLow ? 5 : 8, sd = (g.time * 7 + (x | 0)) | 0;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + hash(i, sd) * 0.6; p.push([Math.cos(a) * s * (0.35 + hash(i + 4, sd) * 0.35), Math.sin(a) * s * 0.3 - s * 0.25 * hash(i + 9, sd), s * (0.42 + hash(i + 2, sd) * 0.3)]); }
      p.push([0, -s * 0.2, s * 0.62]);
      const c = hex(col || '#ff8a1a');
      BOOMS.push({ g, x, y, s, t: 0, p, c, sd });
      spawn(g, 'cring', x, y, { life: 16, s: s * 2.2, c, b: 0.45 });
      if (y > -70) for (let i = 0; i < (KF.fxLow ? 3 : 6); i++) spawn(g, 'rock', x + rr(-10, 10), Math.min(-2, y), { vx: rr(-5, 5), vy: rr(-7, -2), g: 0.38, gr: true, life: 38, s: rr(2, 4.5), vr: rr(-0.3, 0.3) });
    };
  }
  function drawBoom(ctx, b) {
    const t = b.t, s = b.s, grow = 1 - Math.pow(1 - Math.min(1, t / 13), 3), fade = t > 32 ? Math.max(0, 1 - (t - 32) / 18) : 1;
    const smoke = Math.min(1, Math.max(0, (t - 10) / 16)), rise = Math.max(0, t - 12) * 0.45, white = b.c === '#ffffff';
    const base = white ? '#ffe7a8' : b.c, lit = white ? '#fff7d8' : light(b.c), grey = mix(dark(base), '#6e625e', 0.6);
    ctx.save(); ctx.globalAlpha *= fade;
    const lay = (col, k, inkw) => {
      if (k <= 0.04) return; ctx.beginPath();
      for (const [dx, dy, r] of b.p) { const r2 = r * grow * k + inkw; const cx = b.x + dx * grow, cy = b.y + dy * grow - rise * (1 - k * 0.3); ctx.moveTo(cx + r2, cy); ctx.arc(cx, cy, Math.max(0.1, r2), 0, TAU); }
      ctx.fillStyle = col; ctx.fill();
    };
    lay(white ? '#3a2a1a' : ink(base), 1, 2.4);
    lay(mix(base, grey, smoke), 1, 0);
    lay(mix(mid(base), sh(grey, 0.2), smoke), 0.78 * (1 - Math.min(1, t / 26)) + 0.22 * smoke, 0);
    lay(lit, 0.56 * (1 - Math.min(1, t / 15)), 0);
    lay('#ffffff', 0.34 * (1 - Math.min(1, t / 10)), 0);
    if (t < 3) disc(ctx, b.x, b.y, s * (0.7 + t * 0.25), '#ffffff');
    ctx.restore();
  }

  // ---------------- step hook: pool update, transform peak, dash dust, flash tint ----------------
  const oStep = GP.step;
  GP.step = function () {
    const fl0 = this.flashScreen || 0, lh0 = this.lastHit;
    const r = oStep.apply(this, arguments);
    if (!V39.on || KF.CEL38 === false) return r;
    try {
      updatePool();
      for (let i = BOOMS.length - 1; i >= 0; i--) { const b = BOOMS[i]; if (b.g !== this) { BOOMS.splice(i, 1); continue; } if (++b.t > 50) BOOMS.splice(i, 1); }
      for (const f of this.f || []) {
        if (f.alpha === 0) continue;
        const c = hex(f.kiColor ? f.kiColor() : '#ffffff');
        if (f.state === 'transform') {
          if (f.t < 40 && f.t % 4 === 0 && f.y > -4) spawn(this, 'rock', f.x + rr(-46, 46) * f.S, -1, { vy: rr(-2.2, -1), life: 40, s: rr(2, 4.2), vr: rr(-0.15, 0.15), dr: 0.985 });
          if (f.t < 40 && f.t % 3 === 0) spawn(this, 'rise', f.x + rr(-26, 26) * f.S, f.y - rr(0, 40), { vy: rr(-6, -3), life: 14, s: rr(12, 20), c });
          if (f.t === 40) {
            spawn(this, 'pillar', f.x, f.y, { life: 24, s: 46 * f.S, c, ref: f });
            spawn(this, 'cring', f.x, Math.min(-2, f.y), { life: 22, s: 150, c, st: 'ground' });
            spawn(this, 'cring', f.x, f.y - 40 * f.S, { life: 16, s: 110, c: '#ffffff', b: 0.6 });
            if (f.y > -4) { spawn(this, 'crack', f.x, -1, { life: 60, s: 70 }); for (let i = 0; i < (KF.fxLow ? 5 : 10); i++) spawn(this, 'rock', f.x + rr(-30, 30), -2, { vx: rr(-6, 6), vy: rr(-10, -4), g: 0.38, gr: true, life: 46, s: rr(2.5, 5.5), vr: rr(-0.35, 0.35) }); }
            this._v39tint = c;
          }
        }
        if ((f.state === 'dash' || f.state === 'sdash') && Math.abs(f.vx || 0) > 3 && f.y > -3 && !f.flying) {
          if ((this.time + f.side) % 3 === 0) spawn(this, 'puff', f.x - Math.sign(f.vx) * 12 * f.S, -3, { vx: -Math.sign(f.vx) * rr(0.8, 2), vy: rr(-1.2, -0.3), dr: 0.9, life: 20, s: rr(4.5, 7.5), c: '#d8c8b0' });
          if (f.t === 1) for (let i = 0; i < 3; i++) spawn(this, 'puff', f.x - Math.sign(f.vx) * 8, -3, { vx: -Math.sign(f.vx) * rr(1.5, 3.5), vy: rr(-2, -0.5), dr: 0.9, life: 24, s: rr(6, 9), c: '#d8c8b0' });
        }
      }
      if ((this.flashScreen || 0) > fl0) { // who caused the flash -> tint
        let c = null;
        for (const f of this.f || []) if (f.state === 'transform' || f.state === 'super' || (f.state === 'cine' && this.cine && this.cine.att === f)) c = f.kiColor();
        if (!c && this.lastHit !== lh0 && this.lastHit && this.lastHit.att) c = this.lastHit.att.kiColor();
        if (!c && this.clash) c = '#ffffff';
        this._v39tint = hex(c || this._v39tint || '#fff4dc');
      }
    } catch (e) { window.__kfErr && window.__kfErr('vfx39 step ' + e.message); }
    return r;
  };

  // ---------------- particle drawing ----------------
  function drawHit(ctx, q, k) {
    const t = q.max - q.life, pop = t < 2 ? 0.75 + t * 0.2 : 1.15 - (1 - k) * 0.35, S = q.s * pop, sd = q.sd + (t >> 1), x = q.x, y = q.y, c = q.c, st = q.st, lv = q.a;
    if (k < 0.25 && lv < 2) return;
    const thin = k < 0.45; // last frames: only the hard outline remains (anime spark break-up)
    const star = (n, inner, jag) => (m) => starPath(ctx, x, y, S * m, n, inner, q.rot, sd, jag);
    const outline = (fn, w) => { fn(1); ctx.strokeStyle = ink(c); ctx.lineWidth = w || 2; ctx.stroke(); };
    if (st === 'gale') {
      ctx.lineCap = 'round';
      for (let i = 0; i < 2 + lv; i++) { const a0 = q.rot + i * TAU / (2 + lv) + t * 0.25; for (const [w, col] of [[6, ink(c)], [4, c], [1.6, '#ffffff']]) { ctx.lineWidth = w * (0.6 + lv * 0.25); ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(x, y, S * 0.8, a0, a0 + 1.6); ctx.stroke(); } }
      if (!thin) cel3(ctx, star(6, 0.35, 0.3), c);
    } else if (st === 'magma') {
      const f = (m) => starPath(ctx, x, y, S * m, 7, 0.62, q.rot, sd, 0.25);
      if (!thin) cel3(ctx, f, c); else outline(f);
    } else if (st === 'jade') {
      for (let i = 0; i < 4 + lv; i++) { const a = q.rot + i * TAU / (4 + lv); ctx.beginPath(); shardPath(ctx, x, y, a, S * 1.15, S * 0.2); ctx.fillStyle = ink(c); ctx.fill(); ctx.beginPath(); shardPath(ctx, x, y, a, S, S * 0.13); ctx.fillStyle = light(c); ctx.fill(); }
      if (!thin) cel3(ctx, star(4, 0.3, 0), c);
    } else if (st === 'volt') {
      ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
      for (let i = 0; i < 3 + lv; i++) { const a = q.rot + i * TAU / (3 + lv) + hash(sd, i); ctx.beginPath(); bolt(ctx, x, y, x + Math.cos(a) * S * 1.5, y + Math.sin(a) * S * 1.5, 4, S * 0.18, sd + i); ctx.lineWidth = 4.2; ctx.strokeStyle = ink(c); ctx.stroke(); ctx.lineWidth = 2.4; ctx.strokeStyle = c; ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = '#ffffff'; ctx.stroke(); }
      if (!thin) cel3(ctx, star(8, 0.4, 0.35), c);
    } else if (st === 'shade') {
      const f = star(9, 0.42, 0.45);
      if (!thin) { f(1.14); ctx.fillStyle = '#ffffff'; ctx.fill(); f(1); ctx.fillStyle = '#1c0a2a'; ctx.fill(); f(0.66); ctx.fillStyle = c; ctx.fill(); disc(ctx, x, y, S * 0.22, '#ffffff'); }
      else { f(1); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke(); }
    } else if (st === 'void') {
      const n = 10 + lv * 2; ctx.beginPath();
      for (let i = 0; i < n * 2; i++) { const a = q.rot + (i / (n * 2)) * TAU, o = i % 2 ? 1 : 0.62 - 0.2 * hash(sd, i); i ? ctx.lineTo(x + Math.cos(a) * S * o, y + Math.sin(a) * S * o) : ctx.moveTo(x + Math.cos(a) * S * o, y + Math.sin(a) * S * o); }
      ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = ink(c); ctx.stroke();
      disc(ctx, x, y, S * 0.5, '#0a0010'); ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, S * 0.5, 0, TAU); ctx.stroke();
    } else if (st === 'sun') {
      const f = star(16, 0.5, 0.45);
      if (!thin) { cel3(ctx, f, c); disc(ctx, x, y, S * 0.34, '#ffffff'); } else outline(f, 1.6);
    } else if (st === 'forge') {
      const gear = (m) => { ctx.beginPath(); const n = 10; for (let i = 0; i < n * 4; i++) { const a = q.rot + (i / (n * 4)) * TAU, o = (i >> 1) % 2 ? 1 : 0.72; const px = x + Math.cos(a) * S * m * o, py = y + Math.sin(a) * S * m * o; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); };
      if (!thin) cel3(ctx, gear, c); else outline(gear);
    } else if (st === 'glyph') {
      const hx = (m) => hexPath(ctx, x, y, S * m, q.rot);
      hx(1.14); ctx.fillStyle = ink(c); ctx.fill(); hx(1); ctx.fillStyle = c; ctx.fill(); hx(0.72); ctx.fillStyle = '#2a1036'; ctx.fill();
      rune(ctx, x, y, S * 0.45, q.rot * 0.5, '#ffffff', 2);
      for (let i = 0; i < 6; i++) { const a = q.rot + i * TAU / 6 + TAU / 12; ctx.beginPath(); shardPath(ctx, x + Math.cos(a) * S, y + Math.sin(a) * S, a, S * 0.5, S * 0.1); ctx.fillStyle = light(c); ctx.fill(); }
    } else if (st === 'frost') {
      for (let i = 0; i < 6; i++) { const a = q.rot + i * TAU / 6; ctx.beginPath(); shardPath(ctx, x, y, a, S * 1.25, S * 0.2); ctx.fillStyle = '#20324a'; ctx.fill(); ctx.beginPath(); shardPath(ctx, x, y, a, S * 1.1, S * 0.13); ctx.fillStyle = '#d8f4ff'; ctx.fill(); }
      if (!thin) { hexPath(ctx, x, y, S * 0.42, q.rot); ctx.fillStyle = c; ctx.fill(); hexPath(ctx, x, y, S * 0.24, q.rot); ctx.fillStyle = '#ffffff'; ctx.fill(); }
    } else { // 'star' (Kaizen + generic): sharp 8-12 point burst + a crescent slash on medium / heavy
      const f = star(8 + lv * 2, 0.34, 0.4);
      if (!thin) cel3(ctx, f, c); else outline(f);
      if (lv >= 1) { const a0 = q.rot + 2.2; ctx.beginPath(); ctx.arc(x, y, S * 1.15, a0, a0 + 1.9); ctx.arc(x + Math.cos(a0 + 0.95) * S * 0.28, y + Math.sin(a0 + 0.95) * S * 0.28, S * 1.0, a0 + 1.9, a0, true); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = ink(c); ctx.lineWidth = 1.4; ctx.stroke(); }
    }
  }
  function drawP(ctx, q, g) {
    const k = q.life / q.max, t = q.max - q.life, c = q.c;
    switch (q.k) {
      case 'hit': drawHit(ctx, q, k); break;
      case 'shard': {
        const a = Math.atan2(q.vy, q.vx), L = q.s * (q.st === 'in' ? 1 : 0.6 + k * 0.6), blk = q.st === 'block';
        ctx.beginPath(); shardPath(ctx, q.x, q.y, a, L, Math.max(0.8, 2.2 * k)); ctx.fillStyle = blk ? '#2a4a66' : ink(c); ctx.fill();
        ctx.beginPath(); shardPath(ctx, q.x, q.y, a, L * 0.8, Math.max(0.5, 1.3 * k)); ctx.fillStyle = blk || k > 0.5 ? '#ffffff' : light(c); ctx.fill();
        break;
      }
      case 'spikes': { // black impact spikes around a heavy hit (manga emphasis lines)
        ctx.fillStyle = INK; ctx.beginPath();
        for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + hash(q.sd, i) * 0.3, r0 = q.s * (0.75 + 0.15 * hash(i, q.sd)) * (1 + (1 - k) * 0.4), r1 = r0 + q.s * 0.45 * k; ctx.moveTo(q.x + Math.cos(a - 0.05) * r0, q.y + Math.sin(a - 0.05) * r0); ctx.lineTo(q.x + Math.cos(a) * r1, q.y + Math.sin(a) * r1); ctx.lineTo(q.x + Math.cos(a + 0.05) * r0, q.y + Math.sin(a + 0.05) * r0); ctx.closePath(); }
        ctx.fill(); break;
      }
      case 'cring': { // cel shockwave; 'ground' = flattened on the floor plane
        const thin = q.st === 'thin'; if (thin && t < 2) break;
        const e = 1 - Math.pow(k, 1.6), r = q.s * ((thin ? 0.55 : 0.25) + (thin ? 0.5 : 0.85) * e), w = Math.max(1, (thin ? 3.2 : 7) * k), wh = c === '#ffffff';
        ctx.save(); ctx.globalAlpha *= Math.min(1, k * 1.6);
        ellBand(ctx, q.x, q.y, r, r * (q.st === 'ground' ? 0.22 : 0.92), w, wh ? '#fff3c8' : c, wh ? '#3a2a1a' : ink(c));
        ctx.restore(); break;
      }
      case 'muzzle': {
        const S = q.s * (k > 0.7 ? 1.25 : 0.6 + k * 0.5);
        cel3(ctx, (m) => starPath(ctx, q.x, q.y, S * m, 6, 0.45, q.rot + (t >> 1), q.sd, 0.3), c); break;
      }
      case 'rise': { // rising ki streak: tapered cel lick
        const L = q.s * (0.6 + k * 0.5);
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(q.x - 1.8, q.y); ctx.quadraticCurveTo(q.x - 1.2, q.y - L * 0.6, q.x, q.y - L); ctx.quadraticCurveTo(q.x + 1.2, q.y - L * 0.6, q.x + 1.8, q.y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(q.x - 0.6, q.y - L * 0.7, 1.2, L * 0.5); break;
      }
      case 'rock': {
        if (q.c2 && k > 0.6) disc(ctx, q.x, q.y, q.s * 1.5, q.c2);
        ctx.save(); ctx.globalAlpha *= Math.min(1, k * 3); rock(ctx, q.x, q.y, q.s, q.rot, q.sd, q.c !== '#ffffff' ? q.c : null); ctx.restore(); break;
      }
      case 'puff': {
        const r = q.s * (0.7 + (1 - k) * 0.8), cc = KF.hexToRgb(hex(c));
        ctx.save(); ctx.globalAlpha *= Math.min(0.92, k * 1.6);
        disc(ctx, q.x, q.y + r * 0.12, r * 0.9, `rgb(${cc[0] * 0.7 | 0},${cc[1] * 0.66 | 0},${cc[2] * 0.7 | 0})`);
        disc(ctx, q.x - r * 0.05, q.y - r * 0.06, r * 0.8, c);
        disc(ctx, q.x + r * 0.14, q.y - r * 0.3, r * 0.42, sh(c, 0.35));
        ctx.restore(); break;
      }
      case 'blob': disc(ctx, q.x, q.y, q.s * (0.5 + k * 0.6) + 1, '#ffffff'); disc(ctx, q.x, q.y, q.s * (0.5 + k * 0.6), '#14061e'); break;
      case 'shield': { // curved guard plate facing the attacker, hex ticks, crack star at the hit point
        const S = q.s * (t < 2 ? 0.85 + t * 0.1 : 1.05), d = q.d;
        ctx.save(); ctx.globalAlpha *= Math.min(1, k * 2.2); ctx.translate(q.x, q.y); ctx.scale(d, 1);
        const shape = (m) => { ctx.beginPath(); ctx.ellipse(-S * 0.55, 0, S * 0.75 * m, S * 1.12 * m, 0, -1.15, 1.15); ctx.ellipse(-S * 0.62, 0, S * 0.62 * m, S * 1.0 * m, 0, 1.15, -1.15, true); ctx.closePath(); };
        shape(1.07); ctx.fillStyle = ink(c); ctx.fill();
        shape(1); ctx.fillStyle = KF.rgba(c, 0.8); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(-S * 0.55, 0, S * 0.71, S * 1.06, 0, -1.0, 1.0); ctx.stroke();
        ctx.strokeStyle = KF.rgba(light(c), 0.95); ctx.lineWidth = 1.2; ctx.beginPath();
        for (let j = -2; j <= 2; j++) { const yy = j * S * 0.36, xx = -S * 0.55 + Math.sqrt(Math.max(0, 1 - (yy / (S * 1.06)) ** 2)) * S * 0.66; ctx.moveTo(xx - 3, yy - 4); ctx.lineTo(xx + 2, yy); ctx.lineTo(xx - 3, yy + 4); }
        ctx.stroke();
        const hy = Math.max(-S * 0.8, Math.min(S * 0.8, q.a)), hx = -S * 0.55 + Math.sqrt(Math.max(0, 1 - (hy / (S * 1.06)) ** 2)) * S * 0.72;
        if (t < 8) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.7; bolt(ctx, hx, hy, hx - Math.cos(a) * S * 0.2, hy + Math.sin(a) * S * 0.55, 3, 3, q.sd + i); } ctx.stroke(); disc(ctx, hx, hy, 5 * (1 - t / 8) + 1.5, '#ffffff'); }
        ctx.restore(); break;
      }
      case 'pop': { // vanish pop: hard 4-point flash + broken ring
        const S = q.s * (1.1 - k * 0.5);
        if (k > 0.5) cel3(ctx, (m) => starPath(ctx, q.x, q.y, S * m, 4, 0.22, q.rot, q.sd, 0), c);
        ctx.lineWidth = 3 * k + 0.6; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = q.rot + i * TAU / 6; ctx.moveTo(q.x + Math.cos(a) * S * 1.2, q.y + Math.sin(a) * S * 1.2); ctx.arc(q.x, q.y, S * 1.2, a, a + 0.6); } ctx.stroke();
        break;
      }
      case 'after': { // afterimage: tinted silhouette sliding back as it fades
        const F = q.ref; if (!F) break; const DK = (KF.CAM && KF.CAM.drawK) || 1, off = -F.facing * (1 - k) * 18, x = q.x + off;
        ctx.save(); ctx.globalAlpha *= 0.55 * k; ctx.translate(x, q.y); ctx.scale(DK, DK); ctx.translate(-x, -q.y);
        try { KF.drawFighter(ctx, { def: F.def, form: F.form, pal: F.pal, costume: F.costume, cur: F.cur, x, y: q.y, facing: F.facing, flash: 1, anim: g.time, alpha: 0.55 * k }); } catch (e) { /* cosmetic */ }
        ctx.restore(); break;
      }
      case 'zip': { // zip streak from the vanish start to the arrival point, retracting toward the arrival
        const x0 = q.x, y0 = q.y, a = Math.atan2(q.b - y0, q.a - x0), L = Math.hypot(q.a - x0, q.b - y0), w = q.s * k, tl = 1 - k;
        ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
        const seg = (ww, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(L * tl, 0); ctx.lineTo(L * (0.2 + tl * 0.8), -ww); ctx.lineTo(L, -ww * 0.7); ctx.lineTo(L + ww, 0); ctx.lineTo(L, ww * 0.7); ctx.lineTo(L * (0.2 + tl * 0.8), ww); ctx.closePath(); ctx.fill(); };
        seg(w + 1.5, ink(c)); seg(w, c); seg(w * 0.42, '#ffffff');
        ctx.restore(); break;
      }
      case 'speed': { const L = q.s * k; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(q.x - q.d * L, q.y); ctx.lineTo(q.x, q.y - 1.3); ctx.lineTo(q.x + q.d * L * 0.2, q.y); ctx.lineTo(q.x, q.y + 1.3); ctx.closePath(); ctx.fill(); break; }
      case 'crack': { // ground crack: jagged ink lines flattened on the floor plane, lit edge
        const S = q.s;
        ctx.save(); ctx.globalAlpha *= Math.min(1, k * 3); ctx.translate(q.x, q.y); ctx.scale(1, 0.24);
        ctx.fillStyle = 'rgba(30,18,14,0.55)'; polyPath(ctx, 0, 0, S * 0.42, 9, 0, q.sd, 0.35); ctx.fill();
        ctx.lineCap = 'round'; ctx.lineJoin = 'miter';
        for (const [w, col] of [[3.4, '#140a08'], [1.2, 'rgba(255,230,190,0.7)']]) {
          ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath();
          for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + hash(q.sd, i) * 0.6, L = S * (0.6 + 0.5 * hash(i, q.sd)); bolt(ctx, Math.cos(a) * S * 0.2, Math.sin(a) * S * 0.2, Math.cos(a) * L, Math.sin(a) * L, 4, S * 0.08, q.sd + i * 7); }
          ctx.stroke(); if (w > 2) ctx.translate(0.6, -1.5);
        }
        ctx.restore(); break;
      }
      case 'wcrack': { ctx.save(); ctx.globalAlpha *= Math.min(1, k * 3); ctx.strokeStyle = '#140a08'; ctx.lineWidth = 2.6; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; bolt(ctx, q.x, q.y, q.x + Math.cos(a) * q.s * 0.3, q.y + Math.sin(a) * q.s, 4, 5, q.sd + i); } ctx.stroke(); ctx.restore(); break; }
      case 'pillar': { // transform light pillar: hard-edged column, white-hot core, widening then snapping thin (drawn behind the fighters)
        let c = q.c; const F = q.ref; // the colour of the form being reached (gold for the Golden Ascension), then the live aura
        if (F && F.def && F.def.forms) { const nf = F.def.forms[Math.min(F.def.forms.length - 1, (F.form || 0) + (F.state === 'transform' ? 1 : 0))] || {}; c = hex(nf.gold ? '#ffd23a' : (F.state === 'transform' ? (nf.aura || F.def.ki.glow) : F.kiColor())); }
        const e = t / q.max, w = q.s * (e < 0.25 ? 0.4 + e * 2.6 : 1.05 - (e - 0.25) * 1.2), top = -460;
        if (w <= 0) break;
        ctx.save(); ctx.globalAlpha *= Math.min(1, k * 2.5);
        ctx.fillStyle = ink(c); ctx.fillRect(q.x - w - 2, top, w * 2 + 4, q.y - top);
        ctx.fillStyle = c; ctx.fillRect(q.x - w, top, w * 2, q.y - top);
        ctx.fillStyle = light(c); ctx.fillRect(q.x - w * 0.62, top, w * 1.24, q.y - top);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(q.x - w * 0.3, top, w * 0.6, q.y - top);
        for (let i = 0; i < 5; i++) { const yy = q.y - ((t * 22 + i * 90) % 460); ctx.fillRect(q.x - w * 1.25, yy, w * 2.5, 2); }
        ctx.restore(); break;
      }
      default: break;
    }
  }
  // cel versions of the original particle kinds (still spawned by other modules via fx.add)
  function drawOld(ctx, q) {
    const k = q.life / q.max, c = hex(q.color);
    if (q.kind === 'glow') { const r = q.size * (1.2 - k * 0.2) * 0.6; if (k < 0.2) return; ctx.save(); ctx.globalAlpha *= Math.min(1, k * 1.5); disc(ctx, q.x, q.y, r * 1.12, ink(c)); disc(ctx, q.x, q.y, r, c); disc(ctx, q.x, q.y, r * 0.66, light(c)); disc(ctx, q.x, q.y, r * 0.36, '#ffffff'); ctx.restore(); }
    else if (q.kind === 'flash') { const s = q.size * (1.3 - k * 0.6); if (k > 0.3) cel3(ctx, (m) => starPath(ctx, q.x, q.y, s * m, 8, 0.3, q.x, 1, 0.3), c); }
    else if (q.kind === 'line') { const a = Math.atan2(q.vy, q.vx); ctx.save(); ctx.globalAlpha *= Math.min(1, k * 1.5); ctx.beginPath(); shardPath(ctx, q.x, q.y, a + Math.PI, q.size * 0.9, 1.6 * k + 0.5); ctx.fillStyle = c; ctx.fill(); ctx.restore(); }
    else if (q.kind === 'ring') { const r = q.size * (1.1 - k), wh = c === '#ffffff'; ctx.save(); ctx.globalAlpha *= Math.min(1, k * 1.6); ellBand(ctx, q.x, q.y, r, r, 5 * k + 0.6, wh ? '#fff3c8' : c, wh ? '#3a2a1a' : ink(c)); ctx.restore(); }
    else if (q.kind === 'dust') { const r = q.size * (1.6 - k); ctx.save(); ctx.globalAlpha *= k * 0.85; disc(ctx, q.x, q.y + r * 0.12, r * 0.9, '#a8957c'); disc(ctx, q.x, q.y - r * 0.05, r * 0.78, '#dccbb2'); disc(ctx, q.x + r * 0.14, q.y - r * 0.3, r * 0.4, '#f2e6d2'); ctx.restore(); }
    else { ctx.save(); ctx.globalAlpha *= Math.min(1, k * 1.5); ctx.fillStyle = ink(c); ctx.fillRect(q.x - q.size / 2 - 0.7, q.y - q.size / 2 - 0.7, q.size + 1.4, q.size + 1.4); ctx.fillStyle = c; ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size); ctx.restore(); }
  }
  const BACKK = { puff: 1, crack: 1, after: 1, pillar: 1 };
  const oFXDraw = FP.draw;
  FP.draw = function (ctx) {
    if (!V39.on || KF.CEL38 === false) return oFXDraw.apply(this, arguments);
    ctx.save();
    try {
      ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round';
      for (const q of this.p) if (q.kind === 'dust') drawOld(ctx, q);
      for (const q of POOL) if (q.on && q.k === 'crack') drawP(ctx, q, this.g);
      for (const q of POOL) if (q.on && (q.k === 'puff' || q.k === 'after')) drawP(ctx, q, this.g);
      for (const q of this.p) if (q.kind !== 'dust') drawOld(ctx, q);
      for (const q of POOL) if (q.on && !BACKK[q.k]) drawP(ctx, q, this.g);
    } catch (e) { window.__kfErr && window.__kfErr('vfx39 draw ' + e.message); }
    ctx.restore();
  };

  // ---------------- ki blasts: one cel look per kind, drawn ~1.45x the (unchanged) hitbox radius ----------------
  const VS = 1.55;
  function blastLook(q) {
    const s = q.owner ? sty(q.owner) : null;
    if (q.kind === 'boulder') return s && s.blast === 'slag' ? 'slag' : 'boulder';
    if (q.kind === 'double') return s && s.blast === 'ice' ? 'ice' : 'volt';
    if (q.kind === 'blade') return s && s.blast === 'sunspear' ? 'sunspear' : 'blade';
    if (q.kind === 'spread') return 'leaf';
    return q.kind;
  }
  function tailPath(ctx, r, L, w) { ctx.beginPath(); ctx.moveTo(0, -r * w); ctx.quadraticCurveTo(-L * 0.5, -r * w * 0.6, -L, 0); ctx.quadraticCurveTo(-L * 0.5, r * w * 0.6, 0, r * w); ctx.closePath(); }
  function drawBlast(ctx, q, T) {
    const look = blastLook(q), r = q.r * VS, c = hex(q.color), ang = Math.atan2(q.vy, q.vx), t2 = T >> 1, sd = (q.x * 3) | 0;
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(ang);
    const tail = (L, layers) => { tailPath(ctx, r, L * 1.06, 1.1); ctx.fillStyle = ink(c); ctx.fill(); tailPath(ctx, r, L, 0.95); ctx.fillStyle = c; ctx.fill(); if (layers) { tailPath(ctx, r * 0.55, L * 0.7, 0.95); ctx.fillStyle = light(c); ctx.fill(); } };
    switch (look) {
      case 'boulder': case 'slag': { // a real rock with glowing cracks and an ember trail
        tail(r * 3.2, false);
        for (let i = 0; i < 3; i++) { const x = -r * (1.4 + i * 0.9) - hash(i, t2) * 4, y = (hash(i + 5, t2) - 0.5) * r; disc(ctx, x, y, r * (0.28 - i * 0.06) + 0.8, i ? c : light(c)); }
        ctx.rotate(-ang + (q.t || 0) * (q.vx > 0 ? 0.12 : -0.12));
        const base = look === 'slag' ? '#5c5660' : '#6e4632';
        polyPath(ctx, 0, 0, r * 1.12, 7, 0, sd & 7, 0.22); ctx.fillStyle = INK; ctx.fill();
        polyPath(ctx, 0, 0, r, 7, 0, sd & 7, 0.22); ctx.fillStyle = base; ctx.fill();
        ctx.fillStyle = sh(base, 0.3); ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.1); ctx.lineTo(-r * 0.1, -r * 0.75); ctx.lineTo(r * 0.5, -r * 0.4); ctx.lineTo(-r * 0.1, -r * 0.2); ctx.closePath(); ctx.fill();
        ctx.lineJoin = 'miter'; ctx.beginPath(); bolt(ctx, -r * 0.6, r * 0.3, r * 0.5, -r * 0.1, 3, r * 0.15, 3); bolt(ctx, -r * 0.1, r * 0.1, r * 0.1, r * 0.75, 3, r * 0.1, 9);
        ctx.strokeStyle = look === 'slag' ? '#ffb040' : '#ffa030'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.strokeStyle = '#fff2b0'; ctx.lineWidth = 0.7; ctx.stroke();
        if (look === 'slag') { ctx.fillStyle = '#c8c0cc'; for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6; ctx.fillRect(Math.cos(a) * r * 0.62 - 1, Math.sin(a) * r * 0.62 - 1, 2, 2); } }
        break;
      }
      case 'void': { // black core, pink rim, swirling ring
        tail(r * 3, false);
        disc(ctx, 0, 0, r * 1.3, ink(c)); disc(ctx, 0, 0, r * 1.18, c);
        ctx.strokeStyle = light(c); ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a0 = T * 0.3 + i * 2.094; ctx.moveTo(Math.cos(a0) * r, Math.sin(a0) * r); ctx.arc(0, 0, r, a0, a0 + 1.2); } ctx.stroke();
        disc(ctx, 0, 0, r * 0.78, '#07000c'); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, TAU); ctx.stroke();
        disc(ctx, r * 0.2, -r * 0.2, r * 0.14, '#ffffff');
        break;
      }
      case 'shade': { // dusk wisp: dark flame with a violet rim
        const L = r * 3.4; ctx.beginPath(); ctx.moveTo(r * 1.1, 0); ctx.quadraticCurveTo(r * 0.4, -r * 1.4, -L, -r * 0.9 * (0.8 + 0.4 * hash(1, t2))); ctx.quadraticCurveTo(-r * 0.3, -r * 0.2, -L * 0.8, r * 0.6 * (0.8 + 0.4 * hash(2, t2))); ctx.quadraticCurveTo(r * 0.3, r * 1.2, r * 1.1, 0); ctx.closePath();
        ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = ink(c); ctx.lineWidth = 2; ctx.stroke();
        disc(ctx, 0, 0, r * 0.9, '#1a0828'); disc(ctx, r * 0.15, 0, r * 0.5, light(c)); disc(ctx, r * 0.25, 0, r * 0.26, '#ffffff');
        break;
      }
      case 'glyph': { // turning hex seal with a rune
        ctx.rotate(-ang); const rot = (q.t || 0) * 0.18 + q.x * 0.01;
        hexPath(ctx, 0, 0, r * 1.35, rot); ctx.fillStyle = ink(c); ctx.fill();
        hexPath(ctx, 0, 0, r * 1.2, rot); ctx.fillStyle = c; ctx.fill();
        hexPath(ctx, 0, 0, r * 0.92, rot); ctx.fillStyle = '#2a1036'; ctx.fill();
        hexPath(ctx, 0, 0, r * 1.62, -rot * 0.7); ctx.strokeStyle = light(c); ctx.lineWidth = 1.4; ctx.stroke();
        rune(ctx, 0, 0, r * 0.62, rot * 0.5, '#ffffff', 1.8);
        break;
      }
      case 'volt': { // crackling ball with zigzag arcs
        tail(r * 3.2, true);
        cel3(ctx, (m) => starPath(ctx, 0, 0, r * 1.25 * m, 7, 0.72, t2 * 0.7, t2, 0.25), c);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.lineJoin = 'miter'; ctx.beginPath();
        for (let i = 0; i < 3; i++) { const a = hash(i, t2) * TAU; bolt(ctx, 0, 0, Math.cos(a) * r * 2.1, Math.sin(a) * r * 2.1, 4, r * 0.35, t2 * 3 + i); } ctx.stroke();
        break;
      }
      case 'ice': { // ice shard spike
        const L = r * 2.4; tail(r * 2.6, false);
        const sp = (m, col) => { ctx.beginPath(); ctx.moveTo(L * 0.7 * m, 0); ctx.lineTo(0, -r * 0.75 * m); ctx.lineTo(-r * 1.2 * m, 0); ctx.lineTo(0, r * 0.75 * m); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); };
        sp(1.14, '#1d3048'); sp(1, '#bfe8ff'); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(L * 0.66, 0); ctx.lineTo(0, -r * 0.7); ctx.lineTo(-r * 0.2, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-r * 1.1, 0); ctx.lineTo(L * 0.66, 0); ctx.stroke();
        break;
      }
      case 'leaf': { // jade leaf with a vein
        tail(r * 2.8, false);
        const lf = (m, col) => { ctx.beginPath(); ctx.moveTo(r * 1.5 * m, 0); ctx.quadraticCurveTo(0, -r * 1.0 * m, -r * 1.2 * m, 0); ctx.quadraticCurveTo(0, r * 1.0 * m, r * 1.5 * m, 0); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); };
        lf(1.15, ink(c)); lf(1, c); ctx.save(); ctx.beginPath(); ctx.rect(-r * 2, -r * 2, r * 4, r * 2); ctx.clip(); lf(0.98, light(c)); ctx.restore();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-r * 1.1, 0); ctx.lineTo(r * 1.3, 0); ctx.stroke();
        break;
      }
      case 'sunspear': { // Mira: sun spear
        tail(r * 3.4, true);
        const sp = (m, col) => { ctx.beginPath(); ctx.moveTo(r * 2.0 * m, 0); ctx.lineTo(r * 0.2, -r * 0.7 * m); ctx.lineTo(-r * 0.8 * m, 0); ctx.lineTo(r * 0.2, r * 0.7 * m); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); };
        sp(1.15, ink(c)); sp(1, c); sp(0.6, '#ffffff');
        break;
      }
      case 'crescent': case 'blade': { // crescent slash (Kaizen), wind blade with air lines (Sora)
        const R2 = r * (look === 'blade' ? 1.25 : 1.4), cr = (m) => { ctx.beginPath(); ctx.arc(-R2 * 0.45, 0, R2 * 1.3 * m, -1.25, 1.25); ctx.arc(-R2 * 1.25, 0, R2 * 1.32 * m, 1.02, -1.02, true); ctx.closePath(); };
        if (look === 'blade') { ctx.strokeStyle = KF.rgba(c, 0.8); ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i < 3; i++) { const y = (i - 1) * R2 * 0.6; ctx.moveTo(-R2 * 1.4, y); ctx.lineTo(-R2 * (3 + hash(i, t2) * 1.5), y); } ctx.stroke(); }
        else tail(r * 2.6, false);
        cr(1.1); ctx.fillStyle = ink(c); ctx.fill(); cr(1); ctx.fillStyle = c; ctx.fill();
        ctx.translate(R2 * 0.12, 0); cr(0.86); ctx.fillStyle = light(c); ctx.fill(); ctx.translate(R2 * 0.1, 0); cr(0.7); ctx.fillStyle = '#ffffff'; ctx.fill();
        break;
      }
      default: { // generic cel ki ball
        tail(r * 3.6, true);
        disc(ctx, 0, 0, r * 1.16, ink(c)); disc(ctx, 0, 0, r * 1.02, c); disc(ctx, 0, 0, r * 0.74, light(c)); disc(ctx, r * 0.1, 0, r * 0.45, q.core || '#ffffff');
      }
    }
    ctx.restore();
  }
  const oProj = GP.drawProjectiles;
  GP.drawProjectiles = function (ctx) {
    if (!V39.on || KF.CEL38 === false) return oProj.apply(this, arguments);
    ctx.save();
    try { ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round'; for (const q of this.projectiles) drawBlast(ctx, q, this.time); }
    catch (e) { window.__kfErr && window.__kfErr('vfx39 proj ' + e.message); }
    ctx.restore();
  };

  // ---------------- beams: per-fighter cel shapes with an ink edge (gameplay beam untouched) ----------------
  function edge(ctx, L, hw, amp, tt, mode, taper) {
    const st2 = KF.fxLow ? 18 : 9, ph = Math.floor(tt / 2);
    const hAt = (d, s) => {
      const tp = Math.min(1, (d + 5) / 26) * (taper ? 0.45 + 0.55 * Math.min(1, d / Math.max(1, L)) : 1);
      if (mode === 'jag') return hw * tp * (1 + ((d / st2 | 0) % 2 ? amp : -amp * 0.5));
      if (mode === 'rail') return hw * tp;
      return hw * tp * (1 + amp * Math.sin(d * 0.17 - tt * 0.8 + s) + amp * 0.8 * (hash(d + (s ? 7 : 0), ph) - 0.5));
    };
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let d = 0; d <= L; d += st2) ctx.lineTo(d, -hAt(d, 0));
    ctx.lineTo(L, -hAt(L, 0)); ctx.lineTo(L, hAt(L, 1.9));
    for (let d = Math.floor(L / st2) * st2; d >= 0; d -= st2) ctx.lineTo(d, hAt(d, 1.9));
    ctx.closePath();
  }
  function beamHead(ctx, L, w, c, st, ph, coreCol) {
    const n = st === 'sun' ? 18 : st === 'frost' ? 6 : st === 'void' ? 12 : 14, sp = st === 'sun' ? 2.0 : st === 'frost' ? 1.9 : st === 'magma' ? 1.5 : 1.3;
    const hp = (m) => { ctx.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * TAU, r = i % 2 ? w * sp * (0.85 + 0.35 * hash(i, ph)) : w * 1.1; const x = L + Math.cos(a) * r * m, y = Math.sin(a) * r * m; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); };
    hp(1.1); ctx.fillStyle = ink(c); ctx.fill(); hp(1); ctx.fillStyle = c; ctx.fill();
    disc(ctx, L, 0, w * 1.0, st === 'void' ? '#ffffff' : light(c)); disc(ctx, L, 0, w * 0.68, coreCol);
  }
  const oBeams = GP.drawBeams;
  GP.drawBeams = function (ctx) {
    if (!V39.on || KF.CEL38 === false) return oBeams.call(this, ctx);
    const time = this.time, low = KF.fxLow;
    ctx.save();
    try {
      ctx.globalCompositeOperation = 'source-over';
      for (const f of this.f) {
        const B = f.beam; if (!B || B.phase === 'start') continue;
        const DK = (KF.CAM && KF.CAM.drawK) || 1, OX = f.x + (B.ox - f.x) * DK, OY = f.y + (B.oy - f.y) * DK;
        const k = B.phase === 'end' ? Math.max(0, 1 - B.t / 10) : 1; if (k <= 0) continue;
        const H = { x: B.ox + Math.cos(B.ang) * B.len, y: B.oy + Math.sin(B.ang) * B.len };
        const w = (14 + Math.sin(time * 0.9 + f.side) * 1.5) * k * (1 + f.form * 0.08) * (B.w || 1);
        const angV = Math.atan2(H.y - OY, H.x - OX), L = Math.hypot(H.x - OX, H.y - OY), c = hex(B.color), st = sty(f).beam, ph = time >> 1, tt = time + f.side * 5;
        const mode = st === 'frost' ? 'jag' : st === 'rail' ? 'rail' : 'wave', amp = st === 'magma' ? 0.3 : st === 'frost' ? 0.22 : st === 'ray' ? 0.08 : 0.17, taper = st === 'pierce';
        const W = w * (st === 'ray' ? 0.8 : st === 'magma' || st === 'forge' ? 1.12 : st === 'pierce' ? 0.9 : 1), coreCol = st === 'void' ? '#0a0010' : '#ffffff';
        ctx.save(); ctx.translate(OX, OY); ctx.rotate(angV); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        edge(ctx, L, W * 1.2, amp, tt, mode, taper); ctx.fillStyle = ink(c); ctx.fill();
        edge(ctx, L, W * 1.04, amp, tt, mode, taper); ctx.fillStyle = c; ctx.fill();
        edge(ctx, L, W * 0.68, amp * 0.7, tt + 7, mode, taper); ctx.fillStyle = st === 'void' ? '#ffffff' : light(c); ctx.fill();
        edge(ctx, L, W * (st === 'void' ? 0.5 : 0.36), amp * 0.45, tt + 13, mode, taper); ctx.fillStyle = coreCol; ctx.fill();
        if (!low) {
          if (st === 'spiral') {
            for (let s = 0; s < 2; s++) { ctx.beginPath(); for (let d = 0; d <= L; d += 6) { const y = Math.sin(d * 0.07 - time * 0.5 + s * Math.PI) * W * 1.25; d ? ctx.lineTo(d, y) : ctx.moveTo(d, y); } ctx.lineWidth = 4.5; ctx.strokeStyle = ink(c); ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = light(c); ctx.stroke(); }
          } else if (st === 'rail') {
            ctx.lineJoin = 'miter'; ctx.beginPath(); for (let s = -1; s <= 1; s += 2) for (let d = 0; d < L - 20; d += 60) bolt(ctx, d, s * W * 1.05, Math.min(L, d + 60), s * W * 1.05, 6, W * 0.45, ph * 7 + d + s * 3);
            ctx.lineWidth = 3.4; ctx.strokeStyle = ink(c); ctx.stroke(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#ffffff'; ctx.stroke(); ctx.lineJoin = 'round';
          } else if (st === 'magma' || st === 'forge') {
            ctx.fillStyle = sh(c, -0.55);
            for (let d = (time * 7) % 34; d < L - 10; d += 34) { const y = (hash(d | 0, 3) - 0.5) * W * 1.2; ctx.beginPath(); ctx.ellipse(d, y, 6, 3, 0, 0, TAU); ctx.fill(); }
            if (st === 'forge') { ctx.fillStyle = INK; for (let d = (time * 12) % 40; d < L - 10; d += 40) ctx.fillRect(d, -W * 1.05, 3, W * 2.1); }
          } else if (st === 'ray') {
            for (let d = (time * 10) % 36; d < L - 10; d += 36) { ctx.beginPath(); ctx.moveTo(d + 8, 0); ctx.lineTo(d, -W * 0.9); ctx.lineTo(d - 8, 0); ctx.lineTo(d, W * 0.9); ctx.closePath(); ctx.fillStyle = ink(c); ctx.fill(); ctx.beginPath(); ctx.moveTo(d + 5, 0); ctx.lineTo(d, -W * 0.6); ctx.lineTo(d - 5, 0); ctx.lineTo(d, W * 0.6); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); }
          } else if (st === 'sigil') {
            for (let d = (time * 9) % 52; d < L - 16; d += 52) { ctx.lineWidth = 3.4; ctx.strokeStyle = ink(c); ctx.beginPath(); ctx.ellipse(d, 0, 5, W * 1.45, 0, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.8; ctx.strokeStyle = light(c); ctx.stroke(); rune(ctx, d, -W * 1.45, 3.2, 0, '#ffffff', 1.2); }
          } else if (st === 'frost') {
            for (let d = 18; d < L - 12; d += 26) { const s = (d / 26 | 0) % 2 ? 1 : -1, h = W * (0.7 + 0.5 * hash(d, 5)); ctx.beginPath(); ctx.moveTo(d - 5, s * W * 0.9); ctx.lineTo(d + 3, s * (W * 0.9 + h)); ctx.lineTo(d + 6, s * W * 0.9); ctx.closePath(); ctx.fillStyle = '#1d3048'; ctx.fill(); ctx.beginPath(); ctx.moveTo(d - 3, s * W * 0.95); ctx.lineTo(d + 3, s * (W * 0.9 + h * 0.8)); ctx.lineTo(d + 4, s * W * 0.95); ctx.closePath(); ctx.fillStyle = '#e4f7ff'; ctx.fill(); }
          } else if (st === 'void') {
            ctx.strokeStyle = '#0a0010'; ctx.lineWidth = 2; ctx.beginPath(); for (let d = (time * 13) % 30; d < L - 10; d += 30) { ctx.moveTo(d + 8, -W * 0.95); ctx.quadraticCurveTo(d - 2, 0, d + 8, W * 0.95); } ctx.stroke();
          } else { // cannon / pierce / sun: hard white energy rings + inked speed streaks
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); for (let d = (time * 15) % 30; d < L - 10; d += 30) { ctx.moveTo(d + 3, -W * 0.95); ctx.quadraticCurveTo(d + 11, 0, d + 3, W * 0.95); } ctx.stroke();
            ctx.strokeStyle = ink(c); ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i < Math.floor(L / 40); i++) { const d = (i * 40 + time * 11) % Math.max(1, L), off = (hash(i, ph) - 0.5) * W * 1.5; ctx.moveTo(d, off); ctx.lineTo(d + 16, off); } ctx.stroke();
          }
        }
        cel3(ctx, (m) => starPath(ctx, 0, 0, W * 1.25 * m, 8, 0.6, ph * 0.4, ph, 0.2), c, false); disc(ctx, 0, 0, W * 0.55, coreCol);
        if (B.phase !== 'clash') {
          if (st === 'pierce') { const sp = (m, col) => { ctx.beginPath(); ctx.moveTo(L + W * 3.2 * m, 0); ctx.lineTo(L - W * 0.4, -W * 1.4 * m); ctx.lineTo(L - W * 0.9 * m, 0); ctx.lineTo(L - W * 0.4, W * 1.4 * m); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }; sp(1.12, ink(c)); sp(1, c); sp(0.6, light(c)); disc(ctx, L, 0, W * 0.5, '#ffffff'); }
          else beamHead(ctx, L, W, c, st, ph, coreCol);
        }
        ctx.restore();
      }
      if (this.clash && this.clash.p) drawClash(this, ctx);
    } catch (e) { window.__kfErr && window.__kfErr('vfx39 beams ' + e.message); }
    ctx.restore();
  };
  function drawClash(g, ctx) { // split two-colour starburst, white-hot core, inked bolts, pulsing shock ring (no Math.random)
    const C = g.clash, P = C.p, t = g.time, ph = t >> 1;
    for (let i = 0; i < 44; i++) Math.random(); // the v3.8 clash lightning drew 4 x 11 random numbers per frame: keep the RNG stream identical
    const ca = hex(C.a.beam ? C.a.beam.color : '#ffffff'), cb = hex(C.b.beam ? C.b.beam.color : '#ffffff');
    const S7 = g.c37, push = S7 && S7.rate ? Math.min(1, (S7.rate[0] + S7.rate[1]) / 24) : 0; // mash surge (was the v3.7 soft white orb)
    const la = Math.atan2(C.B0.y - C.A0.y, C.B0.x - C.A0.x), Rr = (30 + push * 16) + Math.sin(t * 0.6) * 5;
    ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(la);
    const st = (m) => starPath(ctx, 0, 0, Rr * m, 12, 0.5, ph * 0.3, ph, 0.35);
    st(1.18); ctx.fillStyle = INK; ctx.fill();
    for (const [side, col] of [[-1, ca], [1, cb]]) { ctx.save(); ctx.beginPath(); ctx.rect(side < 0 ? -200 : 0, -200, 200, 400); ctx.clip(); st(1.05); ctx.fillStyle = col; ctx.fill(); st(0.75); ctx.fillStyle = light(col); ctx.fill(); ctx.restore(); }
    disc(ctx, 0, 0, Rr * 0.42, '#ffffff');
    ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const a = hash(i, ph) * TAU, L = Rr * (1.4 + hash(i + 9, ph)); ctx.beginPath(); bolt(ctx, Math.cos(a) * Rr * 0.4, Math.sin(a) * Rr * 0.4, Math.cos(a) * L, Math.sin(a) * L, 5, 6, ph * 5 + i); ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 1.6; ctx.strokeStyle = i % 2 ? light(ca) : light(cb); ctx.stroke(); }
    const pr = (t % 12) / 12; ctx.globalAlpha *= 1 - pr; ellBand(ctx, 0, 0, Rr * (1 + pr * 1.6), Rr * (1 + pr * 1.6) * 0.9, 3, '#fff3c8', '#3a2a1a');
    ctx.restore();
  }


  if (KF.supers37 && KF.supers37.drawWorld) { // the v3.7 clash surge (soft white orb + thin lightning) is folded into the cel clash above
    const oS7 = KF.supers37.drawWorld;
    KF.supers37.drawWorld = function (g, ctx) { if (V39.on && KF.CEL38 !== false && g.clash && g.clash.p) return; return oS7.apply(this, arguments); };
  }
  // ---------------- world passes: charge ground ring, beam charge orb, LV2 entities, LV3 ultimates, explosions ----------------
  const V = KF.v3, X = KF.v34;
  if (V && V.drawWorldBack) {
    const oBack = V.drawWorldBack;
    V.drawWorldBack = function (g, ctx) {
      const r = oBack.apply(this, arguments);
      if (!V39.on || KF.CEL38 === false) return r;
      ctx.save();
      try {
        for (const f of g.f) {
          if (f.alpha === 0 || f.y < -6) continue;
          const tr = f.state === 'transform' && f.t < 46, ch = f.state === 'charge';
          if (!tr && !ch) continue;
          const c = hex(f.kiColor()), p = ((g.time * (tr ? 2 : 1)) % 24) / 24, R0 = (tr ? 58 : 44) * f.S;
          ctx.globalAlpha = 0.9; ellBand(ctx, f.x, -1, R0 * (0.7 + 0.15 * Math.sin(g.time * 0.3)), R0 * 0.17, 3, c, ink(c));
          ctx.globalAlpha = 0.9 * (1 - p); ellBand(ctx, f.x, -1, R0 * (0.6 + p * 0.9), R0 * (0.6 + p * 0.9) * 0.2, 2.2, light(c), ink(c));
        }
        ctx.globalAlpha = 1; if (poolG === g) for (const q of POOL) if (q.on && q.k === 'pillar') drawP(ctx, q, g);
      } catch (e) { window.__kfErr && window.__kfErr('vfx39 back ' + e.message); }
      ctx.restore();
      return r;
    };
  }
  function celPillar(ctx, x, w, col, k) { if (w <= 0) return; ctx.save(); ctx.globalAlpha *= Math.min(1, k * 1.8); ctx.fillStyle = ink(col); ctx.fillRect(x - w - 2, -420, w * 2 + 4, 420); ctx.fillStyle = col; ctx.fillRect(x - w, -420, w * 2, 420); ctx.fillStyle = light(col); ctx.fillRect(x - w * 0.6, -420, w * 1.2, 420); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - w * 0.28, -420, w * 0.56, 420); ctx.restore(); }
  let oMoves = null;
  const realMoves = (a) => (oMoves ? oMoves(a) : X && X.moves ? X.moves(a) : {}) || {};
  function ult(g, ctx) { // LV3 ultimate overlays, one cel style per fighter (all types, incl. Tavi 'glyph' and Halden 'frost')
    const Q = g.cine; if (!Q || !Q.meteor || !Q.att || !Q.att._ult || KF.fxLow === 'off' || !X) return;
    const a = Q.att, d = Q.def, t = Q.t, c = hex(a.kiColor()), fm = a.def.forms[a.form], gold = !!(fm && fm.gold);
    const type = (realMoves(a)[3] || {}).fx || 'flame', k = Math.min(1, t / 20) * Math.max(0, Math.min(1, (240 - t) / 30));
    if (k <= 0) return;
    V39.lastUlt = type;
    const cx = d.x, cy = d.y - 38 * d.S, T = g.time, ph = T >> 1;
    ctx.save(); ctx.globalAlpha *= k; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (type === 'flame' || type === 'forge') {
      const fc = type === 'forge' ? '#ff9a40' : '#ff4a2a';
      for (let i = 0; i < 7; i++) {
        const x = cx + (i - 3) * 46, h = (150 + 60 * Math.sin(T * 0.3 + i * 1.7)) * Math.min(1, t / 16), sw = 10 * Math.sin(T * 0.4 + i);
        const tongue = (m) => { ctx.beginPath(); ctx.moveTo(x - 17 * m, 0); ctx.quadraticCurveTo(x - 14 * m + sw, -h * 0.55, x + sw * 0.4, -h * m); ctx.quadraticCurveTo(x + 14 * m + sw, -h * 0.55, x + 17 * m, 0); ctx.closePath(); };
        tongue(1.12); ctx.fillStyle = ink(fc); ctx.fill(); tongue(1); ctx.fillStyle = mix(fc, c, 0.35); ctx.fill(); tongue(0.65); ctx.fillStyle = '#ffc040'; ctx.fill(); tongue(0.32); ctx.fillStyle = '#fff6d0'; ctx.fill();
      }
      if (type === 'forge') { ctx.beginPath(); for (let i = 0; i < 48; i++) { const an = T * 0.04 + (i / 48) * TAU, o = (i >> 1) % 2 ? 98 : 86; ctx.lineTo(cx + Math.cos(an) * o, cy + Math.sin(an) * o); } ctx.closePath(); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = '#ffd080'; ctx.stroke(); }
    } else if (type === 'wind') {
      for (let j = 0; j < 5; j++) { ctx.beginPath(); for (let s = 0; s < 40; s++) { const an = s * 0.35 + T * 0.25 + j * 1.26, r2 = 20 + s * 3.4; const x = cx + Math.cos(an) * r2, y = cy + Math.sin(an) * r2 * 0.55; s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.lineWidth = 7; ctx.strokeStyle = ink(c); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = c; ctx.stroke(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#ffffff'; ctx.stroke(); }
    } else if (type === 'magma') {
      ctx.lineJoin = 'miter'; ctx.beginPath(); for (let i = -4; i <= 4; i++) bolt(ctx, cx + i * 40, 0, cx + i * 40 + 30, 0, 3, 5, i + 40); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#ff8a20'; ctx.stroke(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#fff2a0'; ctx.stroke();
      for (let i = 0; i < 9; i++) { const x = cx + ((i * 97 + T * 3) % 360) - 180, y = -380 + ((T * 9 + i * 71) % 400); disc(ctx, x, y, 12, '#ff6a20'); disc(ctx, x, y, 7, '#ffd060'); rock(ctx, x, y, 7, T * 0.2 + i, i, '#5a3426'); }
    } else if (type === 'jade') {
      const pts = []; for (let i = 0; i < 7; i++) { const an = i * 0.8976 + T * 0.02; pts.push([cx + Math.cos(an) * 110, cy + Math.sin(an) * 70]); }
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.lineWidth = 5; ctx.strokeStyle = ink('#3aa860'); ctx.stroke(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#9dffb0'; ctx.stroke();
      for (const p of pts) cel3(ctx, (m) => starPath(ctx, p[0], p[1], (13 + 3 * Math.sin(T * 0.5 + p[0])) * m, 4, 0.3, 0, 1, 0), '#5ee88a');
    } else if (type === 'volt') {
      ctx.lineJoin = 'miter';
      for (let j = 0; j < 3; j++) { if ((T + j * 3) % 8 > 3) continue; const x0 = cx + (j - 1) * 70 + ((T * 37 + j * 11) % 30) - 15, x1 = x0 + ((T * 13 + j) % 36) - 18; ctx.beginPath(); bolt(ctx, x0, -420, x1, 0, 10, 16, ph * 3 + j); ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = c; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke(); cel3(ctx, (m) => starPath(ctx, x1, -2, 26 * m, 8, 0.4, 0, ph + j, 0.4), c); }
    } else if (type === 'eclipse') {
      cel3(ctx, (m) => starPath(ctx, cx, cy - 20, 128 * m, 22, 0.78, T * 0.01, ph, 0.18), c, false);
      ctx.lineWidth = 6; ctx.strokeStyle = ink(c); ctx.beginPath(); ctx.arc(cx, cy - 20, 94, 0, TAU); ctx.stroke(); disc(ctx, cx, cy - 20, 92, 'rgba(5,0,12,0.62)'); // see-through black sun so the foe stays readable
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy - 20, 92, -2.4, -0.8); ctx.stroke();
    } else if (type === 'void') {
      for (let j = 0; j < 5; j++) { const r2 = ((T * 3 + j * 40) % 200); ctx.save(); ctx.globalAlpha *= 1 - r2 / 200; ellBand(ctx, cx, cy, 200 - r2, (200 - r2) * 0.4, 4, c, '#05000c'); ctx.restore(); }
      disc(ctx, cx, cy, 34, ink(c)); disc(ctx, cx, cy, 30, '#05000c'); ctx.lineWidth = 2; ctx.strokeStyle = light(c); ctx.beginPath(); ctx.arc(cx, cy, 30, 0, TAU); ctx.stroke();
    } else if (type === 'sun') {
      for (let j = 0; j < 16; j++) { const an = j * 0.3927 + T * 0.03; ctx.fillStyle = j % 2 ? KF.rgba('#fff2a0', 0.55) : KF.rgba(c, 0.5); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(an - 0.06) * 260, cy + Math.sin(an - 0.06) * 260); ctx.lineTo(cx + Math.cos(an + 0.06) * 260, cy + Math.sin(an + 0.06) * 260); ctx.fill(); }
      cel3(ctx, (m) => starPath(ctx, cx, cy, 40 * m, 12, 0.7, T * 0.05, ph, 0.1), '#ffc83a');
    } else if (type === 'glyph') { // Tavi: a wheel of six turning seals behind the barrage, joined by a rune ring
      const rot = T * 0.035, Rw = 104;
      ctx.lineWidth = 7; ctx.strokeStyle = ink(c); ctx.beginPath(); ctx.arc(cx, cy, Rw, 0, TAU); ctx.stroke(); ctx.lineWidth = 3.4; ctx.strokeStyle = c; ctx.stroke(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = ink(c); ctx.beginPath(); ctx.arc(cx, cy, Rw * 0.62, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.4; ctx.strokeStyle = light(c); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = light(c); ctx.beginPath(); for (let i = 0; i < 24; i++) { const an = -rot * 1.5 + i * TAU / 24, r1 = Rw * (i % 2 ? 0.78 : 0.86); ctx.moveTo(cx + Math.cos(an) * Rw * 0.66, cy + Math.sin(an) * Rw * 0.66); ctx.lineTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1); } ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const an = rot + i * TAU / 6, x = cx + Math.cos(an) * Rw, y = cy + Math.sin(an) * Rw, pul = 1 + 0.12 * Math.sin(T * 0.4 + i);
        hexPath(ctx, x, y, 21 * pul, an); ctx.fillStyle = ink(c); ctx.fill(); hexPath(ctx, x, y, 18 * pul, an); ctx.fillStyle = c; ctx.fill(); hexPath(ctx, x, y, 13 * pul, an); ctx.fillStyle = '#2a1036'; ctx.fill();
        rune(ctx, x, y, 8, an + i, '#ffffff', 2);
      }
    } else if (type === 'frost') { // Halden: a blizzard of ice shards spiralling in, frost spikes bursting from the ground
      for (let i = 0; i < 18; i++) {
        const u = ((T * 0.012 + i / 18) % 1), an = i * 2.4 + T * 0.09, r2 = 190 * (1 - u) + 20, x = cx + Math.cos(an) * r2, y = cy + Math.sin(an) * r2 * 0.55, sa = an + Math.PI * 0.5;
        ctx.beginPath(); shardPath(ctx, x, y, sa, 24, 7); ctx.fillStyle = '#1d3048'; ctx.fill(); ctx.beginPath(); shardPath(ctx, x, y, sa, 20, 4.4); ctx.fillStyle = i % 3 ? '#d8f4ff' : c; ctx.fill();
      }
      for (let i = -3; i <= 3; i++) { const x = cx + i * 34, h = (44 + 30 * hash(i + 9, 2)) * Math.min(1, Math.max(0, (t - Math.abs(i) * 4) / 12)); if (h <= 1) continue; const sp = (m, col) => { ctx.beginPath(); ctx.moveTo(x - 11 * m, 0); ctx.lineTo(x + (i % 2 ? 4 : -4), -h * m); ctx.lineTo(x + 11 * m, 0); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }; sp(1.12, '#1d3048'); sp(1, '#9fdcff'); sp(0.55, '#ffffff'); }
      const fl = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i < 6; i++) { const an = T * 0.03 + i * TAU / 6; ctx.moveTo(cx, cy - 70); ctx.lineTo(cx + Math.cos(an) * 30, cy - 70 + Math.sin(an) * 30); } ctx.stroke(); };
      fl(6, '#1d3048'); fl(3, '#e4f7ff');
    }
    if (gold) for (let i = 0; i < 10; i++) { const an = i * 0.628 + T * 0.1, x = a.x + Math.cos(an) * 40, y = a.y - 40 + Math.sin(an) * 40; cel3(ctx, (m) => starPath(ctx, x, y, (6 + 2 * hash(i, ph)) * m, 4, 0.25, 0, i, 0), '#ffe066', false); }
    ctx.restore();
  }
  if (X && X.moves) { // while the v3.4 world pass runs, hide the LV3 fx type so its soft overlay draws nothing (the cel one replaces it)
    oMoves = X.moves;
    X.moves = function (f) { const m = oMoves.apply(this, arguments); if (!V39.hideUlt || !m || !m[3]) return m; const c = Array.isArray(m) ? m.slice() : Object.assign({}, m); c[3] = Object.assign({}, m[3], { fx: '__cel39' }); return c; };
  }
  if (V && V.drawWorld) {
    const oWorld = V.drawWorld;
    V.drawWorld = function (g, ctx) {
      if (!V39.on || KF.CEL38 === false) return oWorld.apply(this, arguments);
      const Z = g._v34; let keep = null, r;
      if (Z) { keep = [Z.pillars, Z.novas, Z.bombs]; Z.pillars = []; Z.novas = []; Z.bombs = Z.bombs.filter((b) => !b.boom); }
      V39.hideUlt = true;
      try { r = oWorld.apply(this, arguments); }
      finally { V39.hideUlt = false; if (Z && keep) { Z.pillars = keep[0]; Z.novas = keep[1]; Z.bombs = keep[2]; } }
      ctx.save();
      try {
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.lineJoin = 'round';
        if (Z) {
          for (const Pl of Z.pillars) { const k = 1 - Pl.t / 22, w = 22 + Pl.t * 1.2; celPillar(ctx, Pl.x, w * (Pl.t < 4 ? Pl.t / 4 : 1) * (0.6 + 0.4 * k), hex(Pl.color), k); }
          for (const N of Z.novas) { const k = N.t / 20, r2 = N.R * (0.3 + 0.7 * k), c = hex(N.color); ctx.save(); ctx.globalAlpha *= Math.min(1, (1 - k) * 2); if (k < 0.5) { disc(ctx, N.x, N.y, r2 * 1.02, ink(c)); disc(ctx, N.x, N.y, r2 * 0.95, c); disc(ctx, N.x, N.y, r2 * 0.7 * (1 - k), light(c)); disc(ctx, N.x, N.y, Math.max(0.1, r2 * 0.4 * (1 - k * 1.6)), '#ffffff'); } ellBand(ctx, N.x, N.y, r2, r2, 6 * (1 - k) + 1, c, ink(c)); ctx.restore(); }
          for (const B of Z.bombs) if (B.boom) { const k = B.boom / 17, r2 = 40 + B.boom * 14, c = hex(B.color); ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k); cel3(ctx, (m) => starPath(ctx, B.x, B.y, r2 * m, 14, 0.7, B.boom * 0.05, 7, 0.2), c); ctx.restore(); }
        }
        for (const f of g.f) if (f.beam && f.beam.phase === 'start' && f.alpha !== 0) { // cel beam charge orb at the hands
          const DK = (KF.CAM && KF.CAM.drawK) || 1, h0 = f.handPos(), hx = f.x + (h0.x - f.x) * DK - f.facing * 4, hy = f.y + (h0.y - f.y) * DK + 4, kk = Math.min(1, f.beam.t / 32), c = hex(f.beam.color), ph = g.time >> 1;
          const r2 = (6 + 11 * kk) * (1 + 0.06 * Math.sin(g.time * 0.8));
          cel3(ctx, (m) => starPath(ctx, hx, hy, r2 * 1.35 * m, 9, 0.62, ph * 0.5, ph, 0.25), c);
          ctx.strokeStyle = light(c); ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i < 3; i++) { const an = g.time * 0.25 + i * 2.1; ctx.moveTo(hx + Math.cos(an) * r2 * 1.9, hy + Math.sin(an) * r2 * 1.9); ctx.arc(hx, hy, r2 * 1.9, an, an + 0.9); } ctx.stroke();
        }
        for (const b of BOOMS) if (b.g === g) drawBoom(ctx, b);
        ult(g, ctx);
      } catch (e) { window.__kfErr && window.__kfErr('vfx39 world ' + e.message); }
      ctx.restore();
      return r;
    };
  }

  // ---------------- tinted cel screen flash (same strength cap as v3.1, under the HUD) ----------------
  const oDraw = GP.draw;
  GP.draw = function (ctx, vw, vh) {
    if (!V39.on || KF.CEL38 === false) return oDraw.apply(this, arguments);
    const fs = this.flashScreen; this._v39fs = fs; this.flashScreen = 0;
    try { return oDraw.apply(this, arguments); } finally { this.flashScreen = fs; }
  };
  const oHUD = GP.drawHUD;
  GP.drawHUD = function (ctx, vw, vh) {
    const fs = this._v39fs || 0;
    if (fs > 0 && V39.on && KF.CEL38 !== false) {
      const a = Math.min(0.6, Math.pow(fs / 14, 1.3) * 0.75), c = mix(hex(this._v39tint || '#fff4dc'), '#ffffff', 0.45);
      ctx.save(); ctx.fillStyle = KF.rgba(c, a * 0.7); ctx.fillRect(0, 0, vw, vh);
      if (fs > 6) { // hard-edged burst rays from screen centre on the strong flashes (two tones, no gradient)
        ctx.fillStyle = KF.rgba('#ffffff', a * 0.55); ctx.beginPath(); const cx = vw / 2, cy = vh * 0.45, Rm = Math.hypot(vw, vh), sd = this.time >> 1;
        for (let i = 0; i < 18; i++) { const an = (i / 18) * TAU + hash(i, sd) * 0.2, w = 0.04 + hash(i + 3, sd) * 0.05; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(an - w) * Rm, cy + Math.sin(an - w) * Rm); ctx.lineTo(cx + Math.cos(an + w) * Rm, cy + Math.sin(an + w) * Rm); ctx.closePath(); }
        ctx.fill();
      }
      ctx.restore();
    }
    this._v39fs = 0;
    return oHUD.apply(this, arguments);
  };
})();
