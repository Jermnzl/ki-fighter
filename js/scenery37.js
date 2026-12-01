// v3.7 reactive scenery: persistent craters / wall cracks / scorch marks, breakable props, rock chunks and dust clouds.
// State lives on the game (g.scn) and is cleared every round. Uses its own PRNG so the gameplay RNG sequence is unchanged.
'use strict';
(function () {
  const ARENA = KF.ARENA;
  let seed = 9001; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); const rr = (a, b) => a + R() * (b - a);
  const PAL = {
    wastes: { pit: '#3a120c', rim: '#e58a5a', crack: '#2a0a06', glow: null, deb: ['#8e3426', '#c96a40', '#5a2014'], dust: '216,150,110', prop: 'rock', wall: ['#7a2a1e', '#a84030', '#4a160e'] },
    temple: { pit: '#8a7e66', rim: '#fff6e0', crack: '#6a604c', glow: null, deb: ['#efe6d0', '#c8bca0', '#8a7e66'], dust: '245,240,230', prop: 'column', wall: ['#d8ccb0', '#fffaf0', '#a8987c'] },
    glacier: { pit: '#3a6a90', rim: '#f2fcff', crack: '#bff0ff', glow: '#7fe0ff', deb: ['#dff4ff', '#9fd0f0', '#ffffff'], dust: '235,250,255', prop: 'ice', wall: ['#7ab4dc', '#e8f8ff', '#3a6a96'] },
    harbor: { pit: '#0e0c16', rim: '#ff7ad0', crack: '#050408', glow: '#ff4fa0', deb: ['#3a3a4a', '#5a5a70', '#ffcc33'], dust: '160,150,180', prop: 'crate', wall: ['#2f7fd0', '#58a0e8', '#1a4a80'] },
    citadel: { pit: '#0c0314', rim: '#c89bff', crack: '#b070ff', glow: '#b070ff', deb: ['#2a1838', '#40284f', '#c89bff'], dust: '130,90,170', prop: 'crystal', wall: ['#24102f', '#4a2a60', '#0c0414'] },
    forge: { pit: '#140806', rim: '#ff9a50', crack: '#ff6a1a', glow: '#ff7a2a', deb: ['#3a2a24', '#5a4038', '#ff9a50'], dust: '130,100,90', prop: 'crate', wall: ['#3a2420', '#5a382c', '#1a0e0a'] },
    plains: { pit: '#5a3a20', rim: '#c8ec90', crack: '#3a2410', glow: null, deb: ['#8a6a40', '#c8a070', '#4a8a3a'], dust: '220,200,160', prop: 'rock', wall: ['#c88a4a', '#eab070', '#8a5030'] },
    ring: { pit: '#5a566a', rim: '#f2f0ff', crack: '#3a3648', glow: null, deb: ['#d8d2c4', '#a8a296', '#6a6678'], dust: '225,225,240', prop: 'column', wall: ['#4a4a6a', '#7a7aa0', '#2a2a44'] },
  };
  const pal = (g) => PAL[g.stage && g.stage.id] || PAL.wastes;
  const MAXM = 16, MAXC = 70, MAXD = 26;

  function init(g) {
    const id = g.stage ? g.stage.id : 'wastes';
    seed = 9001 + id.length * 17;
    g.scn = { id, marks: [], chunks: [], dust: [], props: [], walls: [{ x: -ARENA - 34, hp: 0, crack: [] }, { x: ARENA + 34, hp: 0, crack: [] }] };
    for (const x of [-360, -205, 215, 375]) g.scn.props.push({ x: x + rr(-20, 20), s: rr(0.85, 1.15), hp: 2, flip: R() < 0.5 ? -1 : 1, v: (R() * 3) | 0 });
    if (g.stage) g.stage.scn = g.scn;
  }
  function ensure(g) { if (!g.scn || g.scn.id !== (g.stage && g.stage.id)) init(g); if (g.stage && g.stage.scn !== g.scn) g.stage.scn = g.scn; return g.scn; }
  function mark(S, m) { S.marks.push(m); if (S.marks.length > MAXM) S.marks.shift(); }
  function chunks(g, x, y, n, power, cols) {
    const S = ensure(g); if (KF.fxLow) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) { S.chunks.push({ x: x + rr(-10, 10), y: Math.min(-2, y + rr(-6, 4)), vx: rr(-1, 1) * power * 1.4, vy: -rr(0.5, 1.2) * power * 1.5, r: rr(0, 6), vr: rr(-0.3, 0.3), s: rr(2.5, 6.5) * (power > 6 ? 1.3 : 1), c: cols[(R() * cols.length) | 0], rest: 0, life: 260 }); }
    while (S.chunks.length > MAXC) S.chunks.shift();
  }
  function dust(g, x, y, n, size, col) {
    const S = ensure(g); if (KF.fxLow) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) S.dust.push({ x: x + rr(-20, 20), y: y + rr(-6, 2), vx: rr(-1.6, 1.6), vy: rr(-0.9, -0.1), r: size * rr(0.6, 1.1), gr: rr(0.35, 0.8), a: rr(0.35, 0.55), life: 70, max: 70, c: col });
    while (S.dust.length > MAXD) S.dust.shift();
  }
  function hurtProps(g, x, radius, dmg) {
    const S = ensure(g), P = pal(g);
    for (const p of S.props) if (p.hp > 0 && Math.abs(p.x - x) < radius) {
      p.hp = Math.max(0, p.hp - dmg);
      chunks(g, p.x, -20 * p.s, p.hp ? 5 : 12, p.hp ? 4 : 6.5, P.deb); dust(g, p.x, -4, p.hp ? 2 : 4, 20, P.dust);
      if (!p.hp) { mark(S, { k: 'rubble', x: p.x, w: 26 * p.s, seed: (R() * 1e6) | 0 }); g.scnBroke = (g.scnBroke || 0) + 1; }
    }
  }
  const SC = KF.scenery = {
    init, ensure, PAL,
    // fighter slammed into the ground: crater, chunks, dust ring, nearby props crack
    slam(g, x, power) {
      const S = ensure(g), P = pal(g); power = power || 1;
      mark(S, { k: 'crater', x, w: (34 + 18 * power) * rr(0.9, 1.1), seed: (R() * 1e6) | 0, glow: P.glow ? 1 : 0, t: 0 });
      chunks(g, x, -2, Math.round(9 * power), 4 + 2.5 * power, P.deb); dust(g, x, -4, Math.round(5 * power), 22, P.dust);
      hurtProps(g, x, 70 + 40 * power, power > 1.3 ? 2 : 1);
    },
    // wall bounce: crack the edge wall if close, else a hanging dust burst + ground scuff
    wall(g, x, y, power) {
      const S = ensure(g), P = pal(g); power = power || 1;
      const side = x < 0 ? 0 : 1, W = S.walls[side];
      if (Math.abs(x) > ARENA - 90) {
        W.hp = Math.min(3, W.hp + 1); W.crack.push({ y: Math.max(-170, Math.min(-20, y)), seed: (R() * 1e6) | 0 }); if (W.crack.length > 4) W.crack.shift();
        chunks(g, W.x - (side ? 30 : -30), Math.min(-20, y), 10, 5, P.wall.concat(P.deb)); dust(g, W.x - (side ? 24 : -24), Math.min(-10, y), 4, 26, P.dust);
      } else { dust(g, x, Math.min(-10, y), 3, 20, P.dust); mark(S, { k: 'scuff', x, w: 26, seed: (R() * 1e6) | 0 }); }
      hurtProps(g, x, 60, 1);
    },
    // a heavy hit near the ground kicks up dust and grit
    hit(g, x, y, power) {
      const P = pal(g); power = power || 1;
      if (y > -70) { dust(g, x, -3, Math.round(2 + power), 16 + 6 * power, P.dust); chunks(g, x, -2, Math.round(3 * power), 3.2 * power, P.deb); }
      if (power >= 1.5) hurtProps(g, x, 55, 1);
    },
    // beam or ki blast hitting the floor: a scorch mark
    scorch(g, x, color) { const S = ensure(g); mark(S, { k: 'scorch', x, w: rr(26, 40), seed: (R() * 1e6) | 0, c: color || '#ffb36a', t: 0 }); },
    // finisher: shattered landscape around x
    blast(g, x, power) {
      const S = ensure(g), P = pal(g); power = power || 2.4;
      mark(S, { k: 'crater', x, w: 70 + 30 * power, seed: (R() * 1e6) | 0, glow: 1, big: 1, t: 0 });
      for (let k = 0; k < 4; k++) mark(S, { k: 'fissure', x: x + rr(-180, 180), w: rr(40, 90), seed: (R() * 1e6) | 0 });
      chunks(g, x, -4, 30, 9, P.deb); dust(g, x, -6, 10, 34, P.dust);
      hurtProps(g, x, 420, 2); for (const W of S.walls) if (Math.abs(W.x - x) < 360) { W.hp = Math.min(3, W.hp + 2); W.crack.push({ y: rr(-150, -40), seed: (R() * 1e6) | 0 }); }
    },
    update(g) {
      const S = ensure(g);
      for (let i = S.chunks.length - 1; i >= 0; i--) {
        const c = S.chunks[i];
        if (!c.rest) { c.x += c.vx; c.y += c.vy; c.vy += 0.38; c.r += c.vr; if (c.y >= -c.s * 0.4) { c.y = -c.s * 0.4; if (Math.abs(c.vy) < 1.6) { c.rest = 1; c.vx = 0; } else { c.vy *= -0.32; c.vx *= 0.6; c.vr *= 0.5; } } }
        if (c.rest && --c.life <= 0) S.chunks.splice(i, 1);
      }
      for (let i = S.dust.length - 1; i >= 0; i--) { const d = S.dust[i]; d.x += d.vx; d.y += d.vy; d.vx *= 0.96; d.vy *= 0.95; d.r += d.gr; d.gr *= 0.985; if (--d.life <= 0) S.dust.splice(i, 1); }
      for (const m of S.marks) if (m.t != null) m.t++;
    },
    reset(g) { const id = g.stage && g.stage.id; g.scn = null; if (id) init(g); },
  };

  // ---------- drawing ----------
  const spriteCache = new Map();
  function sprite(key, w, h, draw) {
    let c = spriteCache.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = Math.ceil(w * 3); c.height = Math.ceil(h * 3); const x = c.getContext('2d'); x.scale(3, 3); draw(x); c.ww = w; c.hh = h;
    if (spriteCache.size > 120) spriteCache.clear();
    spriteCache.set(key, c); return c;
  }
  function seeded(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
  function markSprite(m, P, id) {
    const w = m.w, h = Math.max(10, w * 0.32);
    return sprite(id + m.k + m.seed + '|' + Math.round(w), w * 2 + 8, h * 2 + 8, (x) => {
      const r = seeded(m.seed + 1), cx = w + 4, cy = h + 4;
      if (m.k === 'crater' || m.k === 'rubble' || m.k === 'scuff') {
        if (m.k !== 'rubble') {
          const pit = x.createRadialGradient(cx, cy, 1, cx, cy, w); pit.addColorStop(0, P.pit); pit.addColorStop(0.75, KF.rgba ? KF.rgba(P.pit, 0.85) : P.pit); pit.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = pit; x.beginPath(); x.ellipse(cx, cy, w * (m.k === 'scuff' ? 0.8 : 1), h * (m.k === 'scuff' ? 0.4 : 0.55), 0, 0, 7); x.fill();
          if (m.k === 'crater') {
            x.strokeStyle = P.rim; x.globalAlpha = 0.8; x.lineWidth = 1.6; x.beginPath(); x.ellipse(cx, cy - 1, w * 0.9, h * 0.48, 0, Math.PI * 1.05, Math.PI * 1.95); x.stroke(); x.globalAlpha = 1;
            x.strokeStyle = P.crack; x.lineWidth = 1.2;
            for (let k = 0; k < 9; k++) { const a = r() * 6.28; let px = cx + Math.cos(a) * w * 0.5, py = cy + Math.sin(a) * h * 0.3; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 3; j++) { px += Math.cos(a + (r() - 0.5)) * w * 0.22; py += Math.sin(a + (r() - 0.5)) * h * 0.18; x.lineTo(px, py); } x.stroke(); }
          }
        }
        // rubble pieces around the rim
        const n = m.k === 'rubble' ? 12 : m.k === 'crater' ? 8 : 3;
        for (let k = 0; k < n; k++) { const px = cx + (r() - 0.5) * w * 1.7, py = cy + (r() - 0.5) * h * 0.8, s = 1.5 + r() * (m.k === 'rubble' ? 5 : 3); x.fillStyle = P.deb[(r() * P.deb.length) | 0]; x.beginPath(); x.moveTo(px - s, py); x.lineTo(px - s * 0.3, py - s * 0.9); x.lineTo(px + s, py - s * 0.4); x.lineTo(px + s * 0.8, py + s * 0.3); x.closePath(); x.fill(); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(px - s, py, s * 2, 1); }
      } else if (m.k === 'fissure') {
        x.strokeStyle = P.crack; x.lineWidth = 2.2; let px = 4, py = cy;
        x.beginPath(); x.moveTo(px, py); while (px < w * 2) { px += 6 + r() * 10; py = cy + (r() - 0.5) * h * 0.8; x.lineTo(px, py); } x.stroke();
        x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 0.8; x.stroke();
      } else if (m.k === 'scorch') {
        const sg = x.createRadialGradient(cx, cy, 1, cx, cy, w); sg.addColorStop(0, 'rgba(10,6,6,0.85)'); sg.addColorStop(0.6, 'rgba(30,16,10,0.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = sg; x.beginPath(); x.ellipse(cx, cy, w, h * 0.5, 0, 0, 7); x.fill();
      }
    });
  }
  function propSprite(kind, P, hp, v, id) {
    const W = 40, Hh = 70;
    return sprite('p' + id + kind + hp + v, W, Hh, (x) => {
      const cx = W / 2, by = Hh - 2, [c0, c1, c2] = P.wall, r = seeded(31 + v * 7 + hp);
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(cx, by, 16, 3, 0, 0, 7); x.fill();
      const h = hp === 2 ? 1 : 0.55;
      if (kind === 'rock' || kind === 'ice' || kind === 'crystal') {
        const top = by - (kind === 'rock' ? 26 + v * 4 : 40 + v * 6) * h;
        x.fillStyle = kind === 'ice' ? 'rgba(150,215,250,0.92)' : kind === 'crystal' ? '#3a1a56' : c0;
        x.beginPath(); x.moveTo(cx - 15, by); x.lineTo(cx - 11, by - (by - top) * 0.6); x.lineTo(cx - 3, top); x.lineTo(cx + 6, top + 4); x.lineTo(cx + 13, by - (by - top) * 0.45); x.lineTo(cx + 15, by); x.closePath(); x.fill();
        x.fillStyle = kind === 'ice' ? 'rgba(240,252,255,0.85)' : kind === 'crystal' ? 'rgba(210,150,255,0.8)' : c1;
        x.beginPath(); x.moveTo(cx - 3, top); x.lineTo(cx + 6, top + 4); x.lineTo(cx + 13, by - (by - top) * 0.45); x.lineTo(cx + 4, by - (by - top) * 0.3); x.closePath(); x.fill();
        x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(cx - 15, by); x.lineTo(cx - 11, by - (by - top) * 0.6); x.lineTo(cx - 3, top); x.lineTo(cx + 6, top + 4); x.lineTo(cx + 13, by - (by - top) * 0.45); x.lineTo(cx + 15, by); x.stroke();
      } else if (kind === 'column') {
        const top = by - 56 * h; const gr = x.createLinearGradient(cx - 9, 0, cx + 9, 0); gr.addColorStop(0, c2); gr.addColorStop(0.5, c0); gr.addColorStop(0.85, c1); gr.addColorStop(1, c0);
        x.fillStyle = gr; x.fillRect(cx - 8, top, 16, by - top - 6); x.fillStyle = c0; x.fillRect(cx - 12, by - 7, 24, 7); x.fillStyle = c1; x.fillRect(cx - 12, by - 7, 24, 1.5);
        if (hp === 2) { x.fillStyle = c0; x.fillRect(cx - 12, top - 6, 24, 6); x.fillStyle = c1; x.fillRect(cx - 12, top - 6, 24, 1.5); } else { x.fillStyle = c0; x.beginPath(); x.moveTo(cx - 8, top); x.lineTo(cx - 3, top - 6); x.lineTo(cx + 2, top - 1); x.lineTo(cx + 8, top - 7); x.lineTo(cx + 8, top); x.fill(); }
      } else { // crate / stack
        const top = by - 30 * h; x.fillStyle = c0; x.fillRect(cx - 15, top, 30, by - top);
        x.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = cx - 13; k < cx + 14; k += 4) x.fillRect(k, top + 2, 1.4, by - top - 4);
        x.fillStyle = c1; x.fillRect(cx - 15, top, 30, 2); x.fillStyle = c2; x.fillRect(cx + 9, top, 6, by - top);
      }
      if (hp === 1) { x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 1; x.beginPath(); let px = cx - 4, py = by - 30; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (r() - 0.5) * 10; py += 6; x.lineTo(px, py); } x.stroke(); }
    });
  }
  function wallSprite(W, P, id, side) {
    return sprite('w' + id + side + W.hp + W.crack.map((c) => c.seed).join(','), 60, 230, (x) => {
      const by = 228, [c0, c1, c2] = P.wall, r = seeded(77 + side);
      // a tall slab of the stage's material, inner face toward the arena lit
      const gr = x.createLinearGradient(0, 0, 60, 0); gr.addColorStop(side ? 0 : 1, c1); gr.addColorStop(0.5, c0); gr.addColorStop(side ? 1 : 0, c2);
      x.fillStyle = gr; x.beginPath(); x.moveTo(6, by); x.lineTo(10, 30); x.lineTo(22, 14); x.lineTo(40, 20); x.lineTo(52, 8); x.lineTo(56, by); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 1; for (let k = 1; k < 8; k++) { x.beginPath(); x.moveTo(8, k * 28); x.lineTo(54, k * 28 + (r() - 0.5) * 6); x.stroke(); }
      x.strokeStyle = 'rgba(0,0,0,0.4)'; x.lineWidth = 1.2; x.stroke();
      for (const c of W.crack) { const rc = seeded(c.seed), y0 = by + c.y, ex = side ? 8 : 52; x.fillStyle = 'rgba(0,0,0,0.45)'; x.beginPath(); x.ellipse(ex, y0, 10, 16, 0, 0, 7); x.fill(); x.strokeStyle = P.crack; x.lineWidth = 1.4; for (let k = 0; k < 7; k++) { const a = rc() * 6.28; let px = ex, py = y0; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 4; j++) { px += Math.cos(a) * 6 + (rc() - 0.5) * 4; py += Math.sin(a) * 7 + (rc() - 0.5) * 4; x.lineTo(px, py); } x.stroke(); } }
      if (W.hp >= 3) { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(side ? 0 : 60, 10); x.lineTo(30, 40); x.lineTo(side ? 26 : 34, 90); x.lineTo(side ? 0 : 60, 120); x.fill(); x.globalCompositeOperation = 'source-over'; }
    });
  }
  SC.drawBack = function (ctx, st, cam, vw, vh, t) {
    const S = st.scn; if (!S) return;
    const z = cam.zoom, P = PAL[st.id] || PAL.wastes, X = (wx) => (wx - cam.x) * z + vw / 2, Y = (wy) => (wy - cam.y) * z + vh / 2;
    // walls at the arena edges (only when on screen)
    S.walls.forEach((W, side) => { const sx = X(W.x); if (sx < -70 * z || sx > vw + 70 * z) return; const sp = wallSprite(W, P, st.id, side); ctx.drawImage(sp, sx - 30 * z, Y(-228), 60 * z, 230 * z); });
    for (const m of S.marks) {
      const sp = markSprite(m, P, st.id), sx = X(m.x); if (sx < -sp.ww * z || sx > vw + sp.ww * z) continue;
      const fade = m.t != null && m.k === 'scorch' ? 1 : 1; ctx.globalAlpha = fade;
      ctx.drawImage(sp, sx - sp.ww / 2 * z, Y(4) - sp.hh / 2 * z, sp.ww * z, sp.hh * z);
      if (m.glow && P.glow && m.t != null) { const k = Math.max(0, 1 - m.t / 240); if (k > 0) KF.drawGlow(ctx, P.glow, sx, Y(4), m.w * z * 0.8, 0.5 * k + 0.12); }
      else if (m.glow && m.big && m.t != null && m.t < 200) KF.drawGlow(ctx, '#ffb060', sx, Y(4), m.w * z * 0.7, 0.4 * (1 - m.t / 200));
    }
    ctx.globalAlpha = 1;
    for (const p of S.props) { const sx = X(p.x); if (sx < -40 * z || sx > vw + 40 * z) continue; if (p.hp <= 0) continue; const sp = propSprite(P.prop, P, p.hp, p.v, st.id); const w = sp.ww * p.s * z, h = sp.hh * p.s * z; ctx.save(); ctx.translate(sx, Y(2)); if (p.flip < 0) ctx.scale(-1, 1); ctx.drawImage(sp, -w / 2, -h, w, h); ctx.restore(); }
    for (const c of S.chunks) { const sx = X(c.x), sy = Y(c.y), s = c.s * z; if (sx < -20 || sx > vw + 20) continue; ctx.save(); ctx.translate(sx, sy); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(-s * 0.3, -s * 0.8); ctx.lineTo(s, -s * 0.3); ctx.lineTo(s * 0.7, s * 0.5); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-s * 0.2, 0, s, s * 0.35); ctx.restore(); }
  };
  // dust clouds go in front of the fighters' feet (world space, called inside the camera transform)
  SC.drawFront = function (g, ctx) {
    const S = g.scn; if (!S || !S.dust.length) return;
    for (const d of S.dust) { const k = d.life / d.max, a = d.a * Math.min(1, k * 1.6); const gr = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r); gr.addColorStop(0, `rgba(${d.c},${a})`); gr.addColorStop(0.6, `rgba(${d.c},${a * 0.55})`); gr.addColorStop(1, `rgba(${d.c},0)`); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.3); ctx.fill(); }
  };

  // ---------- hooks ----------
  const FP = KF.FX && KF.FX.prototype;
  if (FP) { const oW = FP.wallBounce; FP.wallBounce = function (x, y) { oW.call(this, x, y); if (this.g && this.g.stage) try { SC.wall(this.g, x, y, 1); } catch (e) { /* visual only */ } }; }
  if (FP) { const oC = FP.crater; FP.crater = function (x) { oC.call(this, x); if (this.g && this.g.stage) try { SC.slam(this.g, x, 1); } catch (e) { /* visual only */ } }; }
  const GP = KF.Game.prototype;
  const oStep = GP.step; GP.step = function () { const r = oStep.apply(this, arguments); if (this.stage) SC.update(this); return r; };
  const oNR = GP.newRound; GP.newRound = function () { SC.reset(this); return oNR.apply(this, arguments); };
  const oHit = GP.applyHit; GP.applyHit = function (att, def, h) {
    const r = oHit.call(this, att, def, h);
    try { if (r === 'hit') { const str = h.str || (h.heavy || h.type === 'beam' ? 'H' : 'L'); if (str === 'H' || h.super || h.type === 'beam') SC.hit(this, def.x, def.y, h.super ? 1.8 : h.type === 'beam' ? 1.5 : 1.1); } } catch (e) { /* visual only */ }
    return r;
  };
})();
