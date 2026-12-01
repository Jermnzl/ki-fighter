// v3.7 stages: every stage repainted to match the v3.6 fighters (layered parallax sky, shaded terrain with lit faces,
// atmospheric depth, foreground strip) plus reactive scenery (persistent craters / cracks / scorch, breakable props,
// rock chunks and dust clouds). Visual only: nothing here touches hitboxes, physics or the gameplay RNG.
'use strict';
(function () {
  const SD = KF.STAGE_DEFS, ARENA = KF.ARENA, LW = 2 * ARENA + 900, H = LW / 2, TOP = -620, BOT = 160;
  const glow = (g, c, x, y, r, a) => KF.drawGlow(g, c, x, y, r, a);
  function seeded(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
  function layer(res, top, bot, draw) {
    const c = document.createElement('canvas');
    c.width = Math.min(4096, Math.round(LW * res)); c.height = Math.max(1, Math.round((bot - top) * res));
    const g = c.getContext('2d');
    g.scale(c.width / LW, res); g.translate(H, -top);
    draw(g);
    c.top = top; c.h = bot - top;
    return c;
  }
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const rgba = (h, a) => { const c = hex(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  const vg = (g, y0, y1, stops) => { const gr = g.createLinearGradient(0, y0, 0, y1); for (const [o, c] of stops) gr.addColorStop(o, c); return gr; };
  const hg = (g, x0, x1, stops) => { const gr = g.createLinearGradient(x0, 0, x1, 0); for (const [o, c] of stops) gr.addColorStop(o, c); return gr; };

  // ---------- painting helpers ----------
  // fractal ridge line across the layer
  function ridgePts(rnd, base, amp, step, jag, f) {
    const p1 = rnd() * 9, p2 = rnd() * 9, p3 = rnd() * 9, pts = [];
    f = f || 1;
    for (let x = -H - step; x <= H + step; x += step) {
      const a = Math.abs(Math.sin(x * 0.0021 * f + p1)) * 0.55 + Math.abs(Math.sin(x * 0.0057 * f + p2)) * 0.3 + Math.abs(Math.sin(x * 0.013 * f + p3)) * 0.15;
      pts.push([x, base - amp * a - (rnd() - 0.5) * amp * jag]);
    }
    return pts;
  }
  // a shaded mountain band: gradient body, sun-facing facets lit, shadowed facets darker, rim highlight, optional snow
  function mountains(g, rnd, o) {
    const pts = ridgePts(rnd, o.base, o.amp, o.step || 30, o.jag == null ? 0.25 : o.jag, o.f);
    g.beginPath(); g.moveTo(-H - 60, o.floor || 420); for (const [x, y] of pts) g.lineTo(x, y); g.lineTo(H + 60, o.floor || 420); g.closePath();
    g.fillStyle = vg(g, o.base - o.amp, o.base + 60, [[0, o.top], [1, o.bot]]); g.fill();
    const sun = o.sun || 1, d = o.amp * (o.depth || 0.5);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], lit = sun > 0 ? y1 > y0 : y1 < y0;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
      if (lit) { g.lineTo(x1 - sun * 4, y1 + d * 0.8); g.lineTo(x0 - sun * 8, y0 + d); g.fillStyle = o.lit; }
      else { g.lineTo(x1 + sun * 6, y1 + d * 0.9); g.lineTo(x0 + sun * 3, y0 + d * 0.7); g.fillStyle = o.shade || 'rgba(0,0,0,0.12)'; }
      g.closePath(); g.fill();
    }
    if (o.snow) {
      g.fillStyle = o.snow;
      for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i]; if (y < o.base - o.amp * 0.62 && pts[i - 1][1] > y && pts[i + 1][1] > y) { const w = o.step * 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.6, y + w * 0.55); g.lineTo(x + w * 0.2, y + w * 0.4); g.lineTo(x - w * 0.1, y + w * 0.6); g.lineTo(x - w * 0.6, y + w * 0.5); g.closePath(); g.fill(); } }
    }
    if (o.rim) { g.strokeStyle = o.rim; g.lineWidth = o.rimW || 1.2; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
    if (o.haze) { g.fillStyle = vg(g, o.base - o.amp * 0.3, o.base + 30, [[0, 'rgba(0,0,0,0)'], [1, o.haze]]); g.fillRect(-H - 60, o.base - o.amp * 0.3, LW + 120, o.amp * 0.3 + 400); }
    return pts;
  }
  // soft cumulus: shadow base, body, sun-lit crown
  function cloud(g, rnd, cx, cy, w, h, body, lit, shade, sun) {
    const n = 7 + ((w / 40) | 0), puffs = [];
    for (let k = 0; k < n; k++) { const t = k / (n - 1); puffs.push([cx + (t - 0.5) * w + (rnd() - 0.5) * w * 0.1, cy - Math.sin(t * Math.PI) * h * (0.35 + rnd() * 0.35), h * (0.3 + Math.sin(t * Math.PI) * 0.35 + rnd() * 0.12)]); }
    g.fillStyle = shade; for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y + r * 0.28, r, 0, 7); g.fill(); }
    g.fillStyle = body; for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r * 0.92, 0, 7); g.fill(); }
    g.fillStyle = lit; for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x + sun * r * 0.22, y - r * 0.24, r * 0.62, 0, 7); g.fill(); }
    g.fillStyle = shade; g.fillRect(cx - w * 0.52, cy + h * 0.02, w * 1.04, h * 0.12);
  }
  function stars(g, rnd, n, y0, y1, col) {
    for (let i = 0; i < n; i++) {
      const x = -H + rnd() * LW, y = y0 + rnd() * (y1 - y0), b = rnd();
      g.fillStyle = col ? rgba(col, 0.25 + b * 0.75) : `rgba(255,255,255,${0.2 + b * 0.8})`;
      const s = b > 0.94 ? 2 : b > 0.7 ? 1.3 : 0.8; g.fillRect(x, y, s, s);
      if (b > 0.985) { g.fillRect(x - 3, y + 0.6, 7, 0.6); g.fillRect(x + 0.6, y - 3, 0.6, 7); glow(g, '#ffffff', x, y, 6, 0.5); }
    }
  }
  // irregular boulder with lit / dark facets and an outline
  function boulder(g, rnd, x, y, w, h, base, lit, dark, sun) {
    const n = 9, pts = [];
    for (let k = 0; k <= n; k++) { const a = Math.PI + (k / n) * Math.PI; pts.push([x + Math.cos(a) * w * (0.85 + rnd() * 0.2), y + Math.sin(a) * h * (0.8 + rnd() * 0.25)]); }
    g.beginPath(); g.moveTo(x - w, y); for (const [px, py] of pts) g.lineTo(px, py); g.lineTo(x + w, y); g.closePath(); g.fillStyle = base; g.fill();
    g.beginPath(); g.moveTo(x, y - h * 0.9); for (const [px, py] of pts) if ((px - x) * sun > 0) g.lineTo(px, py); g.lineTo(x + sun * w * 0.2, y - h * 0.3); g.closePath(); g.fillStyle = lit; g.fill();
    g.fillStyle = dark; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - sun * w * 0.4, y - h * 0.25); g.lineTo(x + w * 0.2, y - h * 0.08); g.lineTo(x + w, y); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - w, y); for (const [px, py] of pts) g.lineTo(px, py); g.lineTo(x + w, y); g.stroke();
  }
  // vertical cylinder shading (columns, stacks, towers)
  function cyl(g, x, y0, y1, w, dark, mid, light, sun) {
    g.fillStyle = hg(g, x - w, x + w, sun > 0 ? [[0, dark], [0.45, mid], [0.8, light], [1, mid]] : [[0, mid], [0.2, light], [0.55, mid], [1, dark]]);
    g.fillRect(x - w, y0, w * 2, y1 - y0);
  }
  function grassTufts(g, rnd, n, y0, y1, cols) {
    for (let i = 0; i < n; i++) {
      const x = -H + rnd() * LW, y = y0 + rnd() * (y1 - y0), k = 3 + ((rnd() * 4) | 0);
      g.strokeStyle = cols[(rnd() * cols.length) | 0]; g.lineWidth = 1.2;
      for (let j = 0; j < k; j++) { const a = -Math.PI / 2 + (rnd() - 0.5) * 1.2, l = 4 + rnd() * 8; g.beginPath(); g.moveTo(x + j * 1.5, y); g.quadraticCurveTo(x + j * 1.5 + Math.cos(a) * l * 0.4, y - l * 0.6, x + j * 1.5 + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    }
  }
  // ground with perspective tiles (rows get taller toward the viewer)
  function tiles(g, rnd, col, rows, jitter) {
    g.strokeStyle = col; let y = 6;
    for (let r = 0; r < rows; r++) {
      const h = 7 + r * 3.2; g.lineWidth = 0.8 + r * 0.18;
      g.beginPath(); g.moveTo(-H, y); g.lineTo(H, y); g.stroke();
      const w = 34 + r * 9, off = (r % 2) * w * 0.5;
      g.beginPath(); for (let x = -H + off; x < H; x += w) { const sk = (x / H) * (h * 0.9); g.moveTo(x, y); g.lineTo(x + sk + (jitter ? (rnd() - 0.5) * jitter : 0), y + h); } g.stroke();
      y += h; if (y > BOT) break;
    }
  }
  function cracks(g, rnd, n, y0, y1, col, w) {
    g.strokeStyle = col; g.lineWidth = w || 1;
    for (let i = 0; i < n; i++) { let x = -H + rnd() * LW, y = y0 + rnd() * (y1 - y0); g.beginPath(); g.moveTo(x, y); const k = 3 + ((rnd() * 4) | 0); for (let j = 0; j < k; j++) { x += 6 + rnd() * 14; y += (rnd() - 0.5) * 6; g.lineTo(x, y); if (rnd() < 0.3) { g.moveTo(x, y); g.lineTo(x + 4 + rnd() * 6, y + 3 + rnd() * 4); g.moveTo(x, y); } } g.stroke(); }
  }
  function windowsGrid(g, rnd, x, y, w, h, cw, ch, prob, cols) {
    for (let wy = y + 4; wy < y + h - 4; wy += ch) for (let wx = x + 3; wx < x + w - 3; wx += cw) if (rnd() < prob) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.fillRect(wx, wy, cw * 0.55, ch * 0.5); }
  }

  // ---------- the seven stages ----------
  const P37 = {};
  // 1. Crimson Wastes: sunset canyon
  P37.wastes = {
    sky: [[0, '#1c0a30'], [0.3, '#4a1240'], [0.55, '#9a2440'], [0.75, '#ef5a2a'], [0.9, '#ff9a48'], [1, '#ffd27a']],
    sky37(g, rnd) {
      // banded sunset cloud streaks lit from below
      for (let i = 0; i < 16; i++) {
        const x = -H + rnd() * LW, y = -520 + rnd() * 330, w = 160 + rnd() * 320, h = 6 + rnd() * 12;
        g.fillStyle = vg(g, y - h, y + h, [[0, 'rgba(90,20,60,0.0)'], [0.5, 'rgba(110,26,64,0.55)'], [1, 'rgba(255,140,80,0.6)']]);
        g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,190,120,0.35)'; g.beginPath(); g.ellipse(x + 10, y + h * 0.6, w * 0.8, h * 0.3, 0, 0, 7); g.fill();
      }
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,230,255,${0.2 + rnd() * 0.4})`; g.fillRect(-H + rnd() * LW, -600 + rnd() * 140, 1, 1); }
    },
    far(g, rnd) {
      // the setting sun: halo rings + disc with a hot core, sliced by thin cloud bands
      glow(g, '#ffd27a', 140, -120, 230, 0.55); glow(g, '#fff0b0', 140, -120, 90, 0.9);
      g.fillStyle = vg(g, -160, -84, [[0, '#fff6c8'], [1, '#ffb050']]); g.beginPath(); g.arc(140, -120, 38, 0, 7); g.fill();
      g.fillStyle = 'rgba(160,50,60,0.55)'; for (let k = 0; k < 3; k++) g.fillRect(70, -124 + k * 11, 140, 2 + k);
      mountains(g, rnd, { base: -36, amp: 150, step: 34, top: '#5a1a46', bot: '#8a2a48', lit: 'rgba(255,150,110,0.22)', shade: 'rgba(40,6,40,0.18)', sun: 1, haze: 'rgba(255,120,80,0.35)' });
      // mesas with strata, lit tops and sun-side faces
      for (let i = 0; i < 9; i++) {
        const x = -H + rnd() * LW, w = 70 + rnd() * 130, h = 60 + rnd() * 100, y = -10;
        g.fillStyle = '#7a2a44'; g.beginPath(); g.moveTo(x - w * 0.62, y); g.lineTo(x - w * 0.5, y - h); g.lineTo(x + w * 0.5, y - h); g.lineTo(x + w * 0.62, y); g.fill();
        g.fillStyle = 'rgba(255,150,100,0.35)'; g.beginPath(); g.moveTo(x + w * 0.2, y - h); g.lineTo(x + w * 0.5, y - h); g.lineTo(x + w * 0.62, y); g.lineTo(x + w * 0.3, y); g.fill();
        g.fillStyle = 'rgba(60,10,40,0.35)'; for (let s = 1; s < 5; s++) g.fillRect(x - w * 0.55, y - h + s * h / 5, w * 1.1, 2);
        g.fillStyle = '#ffb08a'; g.fillRect(x - w * 0.5, y - h, w, 2.5);
      }
    },
    mid(g, rnd) {
      mountains(g, rnd, { base: -6, amp: 70, step: 22, top: '#8a3020', bot: '#6a1e1a', lit: 'rgba(255,140,80,0.3)', shade: 'rgba(40,0,20,0.25)', sun: 1, jag: 0.5, rim: 'rgba(255,190,130,0.6)' });
      // canyon spires with strata, a natural arch, dead trees
      for (let i = 0; i < 11; i++) {
        const x = -H + rnd() * LW, w = 18 + rnd() * 26, h = 90 + rnd() * 150;
        g.fillStyle = vg(g, -h, 0, [[0, '#a84030'], [1, '#6a2018']]);
        g.beginPath(); g.moveTo(x - w, 4); g.lineTo(x - w * 0.62, -h * 0.55); g.lineTo(x - w * 0.5, -h); g.lineTo(x + w * 0.35, -h - 8); g.lineTo(x + w * 0.6, -h * 0.5); g.lineTo(x + w, 4); g.fill();
        g.fillStyle = 'rgba(255,160,90,0.4)'; g.beginPath(); g.moveTo(x + w * 0.05, -h - 4); g.lineTo(x + w * 0.35, -h - 8); g.lineTo(x + w * 0.6, -h * 0.5); g.lineTo(x + w, 4); g.lineTo(x + w * 0.35, 4); g.fill();
        g.strokeStyle = 'rgba(60,10,10,0.4)'; g.lineWidth = 1.2; for (let s = 1; s < 7; s++) { const yy = -h + s * h / 7; g.beginPath(); g.moveTo(x - w * 0.7, yy); g.lineTo(x + w * 0.7, yy + (rnd() - 0.5) * 4); g.stroke(); }
        g.fillStyle = '#ffc49a'; g.fillRect(x - w * 0.45, -h - 3, w * 0.8, 2);
      }
      { const x = -H + 0.3 * LW + rnd() * 200; g.fillStyle = '#7a2a1e'; g.beginPath(); g.moveTo(x - 90, 4); g.lineTo(x - 80, -120); g.quadraticCurveTo(x, -170, x + 80, -120); g.lineTo(x + 90, 4); g.lineTo(x + 52, 4); g.lineTo(x + 46, -80); g.quadraticCurveTo(x, -118, x - 46, -80); g.lineTo(x - 52, 4); g.fill(); g.fillStyle = 'rgba(255,150,90,0.35)'; g.beginPath(); g.moveTo(x + 10, -147); g.quadraticCurveTo(x + 60, -140, x + 80, -120); g.lineTo(x + 90, 4); g.lineTo(x + 70, 4); g.lineTo(x + 64, -110); g.fill(); }
      g.strokeStyle = '#3a1010'; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const x = -H + rnd() * LW; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 2, -34); g.stroke(); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 2, -22); g.lineTo(x + 14, -34); g.lineTo(x + 18, -42); g.moveTo(x + 1, -30); g.lineTo(x - 10, -40); g.moveTo(x + 2, -34); g.lineTo(x + 5, -48); g.stroke(); }
      g.fillStyle = vg(g, -40, 10, [[0, 'rgba(255,120,70,0)'], [1, 'rgba(255,120,70,0.35)']]); g.fillRect(-H, -40, LW, 50);
    },
    ground(g, rnd) {
      g.fillStyle = vg(g, 0, BOT, [[0, '#c8603a'], [0.25, '#a84a2c'], [1, '#4a1810']]); g.fillRect(-H, 0, LW, BOT);
      // cracked-earth plates
      g.strokeStyle = 'rgba(80,24,14,0.55)'; g.lineWidth = 1.2;
      for (let i = 0; i < 160; i++) { const x = -H + rnd() * LW, y = 8 + rnd() * 140, s = 8 + y * 0.18; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y + rnd() * 2); g.lineTo(x + s * 1.2, y + s * 0.35); g.moveTo(x + s, y + rnd() * 2); g.lineTo(x + s * 1.4, y - s * 0.12); g.stroke(); }
      // wind ripples and sun glare
      g.strokeStyle = 'rgba(255,190,140,0.35)'; for (let i = 0; i < 70; i++) { const x = -H + rnd() * LW, y = 4 + rnd() * 50; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 2, x + 30, y); g.stroke(); }
      g.fillStyle = hg(g, -200, 500, [[0, 'rgba(255,220,150,0)'], [0.5, 'rgba(255,220,150,0.18)'], [1, 'rgba(255,220,150,0)']]); g.fillRect(-200, 0, 700, 40);
      for (let i = 0; i < 60; i++) { const x = -H + rnd() * LW, y = 5 + rnd() * 130, r = 1.5 + rnd() * 4 + y * 0.03; boulder(g, rnd, x, y, r * 1.5, r, '#7a3420', '#d07a50', '#4a1a10', 1); }
      g.fillStyle = '#ffb07a'; g.fillRect(-H, 0, LW, 1.5); g.fillStyle = 'rgba(80,20,10,0.3)'; g.fillRect(-H, 1.5, LW, 3);
    },
    fore(g, rnd) {
      for (let i = 0; i < 9; i++) { const x = -H + rnd() * LW, w = 30 + rnd() * 50; boulder(g, rnd, x, 70, w, 40 + rnd() * 20, '#2a0c0a', '#4a1812', '#140404', 1); }
      grassTufts(g, rnd, 40, 34, 60, ['#3a1408', '#5a2a10']);
    },
  };
  // 2. Sky Temple: ruins above the clouds
  P37.temple = {
    sky: [[0, '#1650b0'], [0.35, '#3a86e0'], [0.7, '#86c4f4'], [1, '#e4f6ff']],
    sky37(g, rnd) {
      for (let i = 0; i < 9; i++) cloud(g, rnd, -H + rnd() * LW, -470 + rnd() * 160, 160 + rnd() * 220, 50 + rnd() * 40, 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0.95)', 'rgba(170,200,235,0.6)', 1);
    },
    far(g, rnd) {
      // floating islands with waterfalls and tiny shrines, then a sea of cloud far below
      for (let i = 0; i < 7; i++) {
        const x = -H + rnd() * LW, y = -150 - rnd() * 180, w = 36 + rnd() * 60;
        g.fillStyle = vg(g, y, y + w, [[0, '#8a7a6a'], [1, '#4a4a5a']]); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.4, y + w * 0.5); g.lineTo(x + w * 0.1, y + w * 1.1); g.lineTo(x - w * 0.3, y + w * 0.55); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,240,210,0.35)'; g.beginPath(); g.moveTo(x + w * 0.2, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.4, y + w * 0.5); g.closePath(); g.fill();
        g.fillStyle = '#6cc070'; g.fillRect(x - w, y - 4, w * 2, 5); g.fillStyle = '#9ee08a'; g.fillRect(x - w, y - 4, w * 2, 1.5);
        if (rnd() < 0.6) { g.fillStyle = vg(g, y, y + 120, [[0, 'rgba(230,248,255,0.8)'], [1, 'rgba(230,248,255,0)']]); g.fillRect(x + w * 0.5, y, 4, 120); }
        if (rnd() < 0.7) { g.fillStyle = '#f0e6d0'; g.fillRect(x - 10, y - 18, 20, 14); g.fillStyle = '#c84a3a'; g.beginPath(); g.moveTo(x - 14, y - 18); g.lineTo(x, y - 28); g.lineTo(x + 14, y - 18); g.fill(); }
      }
      for (let b = 0; b < 3; b++) for (let i = 0; i < 14; i++) cloud(g, rnd, -H + rnd() * LW, -20 + b * 26, 120 + rnd() * 140, 30 + rnd() * 20, b ? 'rgba(255,255,255,0.9)' : 'rgba(235,245,255,0.85)', '#ffffff', 'rgba(150,185,225,0.7)', 1);
    },
    mid(g, rnd) {
      // cloud floor the ruins stand on
      for (let i = 0; i < 26; i++) cloud(g, rnd, -H + i * (LW / 25), 22, 110, 36, 'rgba(255,255,255,0.95)', '#ffffff', 'rgba(160,190,230,0.8)', 1);
      // colonnade: shaded columns, capitals, broken entablature, banners, vines
      for (let i = -6; i <= 6; i++) {
        const x = i * 150 + (rnd() - 0.5) * 30, h = 110 + rnd() * 100, broken = rnd() < 0.35;
        const top = broken ? -h * (0.5 + rnd() * 0.3) : -h;
        g.fillStyle = 'rgba(80,90,120,0.25)'; g.fillRect(x - 6, -2, 40, 6);
        cyl(g, x, top, 4, 12, '#a8987c', '#e6dac0', '#fffaf0', 1);
        g.strokeStyle = 'rgba(120,105,80,0.35)'; g.lineWidth = 1; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * 4.5, top + 6); g.lineTo(x + k * 4.5, -2); g.stroke(); }
        g.fillStyle = '#d8ccb0'; g.fillRect(x - 17, -10, 34, 12); g.fillStyle = '#fff6e0'; g.fillRect(x - 17, -10, 34, 2.5);
        if (broken) { g.fillStyle = '#e6dac0'; g.beginPath(); g.moveTo(x - 12, top); g.lineTo(x - 6, top - 7); g.lineTo(x + 1, top - 2); g.lineTo(x + 6, top - 9); g.lineTo(x + 12, top); g.fill(); }
        else { g.fillStyle = '#f4ead4'; g.fillRect(x - 18, top - 10, 36, 10); g.fillStyle = '#c8b898'; g.fillRect(x - 18, top - 3, 36, 3); g.fillStyle = '#fffaf0'; g.fillRect(x - 15, top - 16, 30, 6); }
        if (rnd() < 0.5) { g.strokeStyle = '#4e9a50'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 10, top + 4); for (let k = 0; k < 6; k++) g.quadraticCurveTo(x + (k % 2 ? 14 : -14), top + 18 + k * 16, x + (k % 2 ? 4 : -6), top + 26 + k * 16); g.stroke(); g.fillStyle = '#6cc070'; for (let k = 0; k < 8; k++) g.fillRect(x - 10 + rnd() * 20, top + 10 + k * 12, 4, 3); }
        if (!broken && i % 3 === 0) { g.fillStyle = '#b8322a'; g.beginPath(); g.moveTo(x + 12, top + 2); g.lineTo(x + 40, top + 2); g.lineTo(x + 40, top + 62); g.lineTo(x + 26, top + 52); g.lineTo(x + 12, top + 62); g.fill(); g.fillStyle = '#ffd25a'; g.beginPath(); g.arc(x + 26, top + 22, 6, 0, 7); g.fill(); }
      }
      g.fillStyle = vg(g, -60, 10, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.4)']]); g.fillRect(-H, -60, LW, 70);
    },
    ground(g, rnd) {
      g.fillStyle = vg(g, 0, BOT, [[0, '#efe4cc'], [0.4, '#d4c6a6'], [1, '#8a7e6a']]); g.fillRect(-H, 0, LW, BOT);
      tiles(g, rnd, 'rgba(140,124,96,0.6)', 12, 3);
      for (let i = 0; i < 90; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(120,100,70,0.18)'; g.fillRect(-H + rnd() * LW, 6 + rnd() * 140, 8 + rnd() * 20, 1.5); }
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(90,150,80,0.5)'; g.beginPath(); g.ellipse(-H + rnd() * LW, 8 + rnd() * 120, 6 + rnd() * 8, 2, 0, 0, 7); g.fill(); }
      cracks(g, rnd, 30, 8, 120, 'rgba(110,95,70,0.5)', 1);
      grassTufts(g, rnd, 60, 0, 6, ['#5aa856', '#7ccf6a']);
      g.fillStyle = '#fffaf0'; g.fillRect(-H, 0, LW, 1.6);
    },
    fore(g, rnd) {
      for (let i = 0; i < 6; i++) { const x = -H + rnd() * LW; g.fillStyle = '#8a7e66'; g.save(); g.translate(x, 64); g.rotate((rnd() - 0.5) * 0.5); g.fillRect(-40, -18, 80, 30); g.fillStyle = '#b4a888'; g.fillRect(-40, -18, 80, 6); g.restore(); }
      for (let i = 0; i < 8; i++) { const x = -H + rnd() * LW; g.fillStyle = '#2e6a34'; g.beginPath(); g.ellipse(x, 66, 40, 26, 0, 0, 7); g.fill(); g.fillStyle = '#3e8a44'; g.beginPath(); g.ellipse(x - 8, 58, 26, 14, 0, 0, 7); g.fill(); for (let k = 0; k < 5; k++) { g.fillStyle = rnd() < 0.5 ? '#ffd0e0' : '#ffffff'; g.beginPath(); g.arc(x - 30 + rnd() * 60, 50 + rnd() * 16, 2.5, 0, 7); g.fill(); } }
    },
  };
  // 3. Glacier Rift: frozen night under the aurora
  P37.glacier = {
    sky: [[0, '#02040f'], [0.4, '#081a3a'], [0.75, '#123a62'], [1, '#2e6a8a']],
    sky37(g, rnd) {
      stars(g, rnd, 420, -620, -60);
      g.fillStyle = 'rgba(180,200,255,0.06)'; g.beginPath(); g.ellipse(-120, -400, 700, 60, -0.18, 0, 7); g.fill(); // milky band
      glow(g, '#cfe8ff', -330, -440, 120, 0.5);
      g.fillStyle = vg(g, -470, -410, [[0, '#ffffff'], [1, '#c8dcf0']]); g.beginPath(); g.arc(-330, -440, 30, 0, 7); g.fill();
      g.fillStyle = 'rgba(120,150,190,0.4)'; [[-340, -448, 6], [-318, -432, 4], [-332, -426, 3]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
    },
    far(g, rnd) {
      mountains(g, rnd, { base: -40, amp: 190, step: 30, top: '#1e3a64', bot: '#2a5480', lit: 'rgba(200,235,255,0.28)', shade: 'rgba(0,10,40,0.25)', sun: -1, jag: 0.35, snow: 'rgba(235,248,255,0.85)', haze: 'rgba(120,180,230,0.3)' });
      mountains(g, rnd, { base: -14, amp: 100, step: 24, top: '#2e5a8a', bot: '#4a7aa8', lit: 'rgba(220,245,255,0.35)', shade: 'rgba(0,20,60,0.25)', sun: -1, jag: 0.4, snow: 'rgba(245,252,255,0.9)', rim: 'rgba(230,248,255,0.5)' });
    },
    mid(g, rnd) {
      // ice cliffs + translucent crystal spires + snowy pines
      mountains(g, rnd, { base: 2, amp: 60, step: 18, top: '#4a7eaa', bot: '#2e5a86', lit: 'rgba(220,245,255,0.4)', shade: 'rgba(20,60,110,0.3)', sun: -1, jag: 0.7, rim: 'rgba(255,255,255,0.8)' });
      for (let i = 0; i < 8; i++) { const x = -H + rnd() * LW; for (let k = 0; k < 3; k++) { const px = x + k * 14 + rnd() * 8, ph = 40 + rnd() * 30; g.fillStyle = '#123050'; g.beginPath(); g.moveTo(px, -ph); g.lineTo(px + 11, 4); g.lineTo(px - 11, 4); g.fill(); g.fillStyle = 'rgba(240,250,255,0.85)'; for (let t = 0; t < 3; t++) { const yy = -ph + 8 + t * ph * 0.3; g.beginPath(); g.moveTo(px, yy - 4); g.lineTo(px - 5 - t * 2, yy + 3); g.lineTo(px + 4 + t * 2, yy + 3); g.fill(); } } }
      for (let i = 0; i < 16; i++) {
        const x = -H + rnd() * LW, h = 50 + rnd() * 150, w = 10 + rnd() * 18, lean = (rnd() - 0.5) * 20;
        g.fillStyle = 'rgba(90,170,230,0.55)'; g.beginPath(); g.moveTo(x - w, 6); g.lineTo(x + lean - w * 0.2, -h * 0.85); g.lineTo(x + lean, -h); g.lineTo(x + lean + w * 0.3, -h * 0.82); g.lineTo(x + w, 6); g.fill();
        g.fillStyle = 'rgba(225,248,255,0.6)'; g.beginPath(); g.moveTo(x - w * 0.2, 6); g.lineTo(x + lean - w * 0.2, -h * 0.85); g.lineTo(x + lean, -h); g.lineTo(x + w * 0.1, 6); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + lean, -h); g.lineTo(x + lean + w * 0.3, -h * 0.82); g.lineTo(x + w, 6); g.stroke();
        glow(g, '#9fe6ff', x + lean, -h * 0.6, 20, 0.25);
      }
      g.fillStyle = 'rgba(10,30,70,0.18)'; g.fillRect(-H, -340, LW, 350);
      g.fillStyle = vg(g, -30, 8, [[0, 'rgba(200,235,255,0)'], [1, 'rgba(220,245,255,0.5)']]); g.fillRect(-H, -30, LW, 40);
    },
    ground(g, rnd) {
      g.fillStyle = vg(g, 0, BOT, [[0, '#f2fbff'], [0.12, '#c6e6fa'], [0.45, '#7ab4dc'], [1, '#1e4a74']]); g.fillRect(-H, 0, LW, BOT);
      // reflections of the cliffs and moon glints on clear ice
      for (let i = 0; i < 40; i++) { const x = -H + rnd() * LW; g.fillStyle = vg(g, 4, 60, [[0, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(x, 4, 2 + rnd() * 6, 40 + rnd() * 40); }
      cracks(g, rnd, 70, 6, 150, 'rgba(255,255,255,0.75)', 1.1);
      cracks(g, rnd, 40, 10, 150, 'rgba(40,110,170,0.5)', 1);
      for (let i = 0; i < 26; i++) { const x = -H + rnd() * LW, y = 3 + rnd() * 30; g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(x, y, 20 + rnd() * 40, 3 + rnd() * 3, 0, Math.PI, 0); g.fill(); }
      g.fillStyle = '#ffffff'; g.fillRect(-H, 0, LW, 2);
    },
    fore(g, rnd) {
      for (let i = 0; i < 10; i++) { const x = -H + rnd() * LW, w = 60 + rnd() * 40; g.fillStyle = vg(g, 40, 90, [[0, '#ffffff'], [0.5, '#cfe6f6'], [1, '#7aa8cc']]); g.beginPath(); g.moveTo(x - w, 92); g.quadraticCurveTo(x - w * 0.5, 44, x, 46); g.quadraticCurveTo(x + w * 0.6, 48, x + w, 92); g.fill(); g.fillStyle = 'rgba(120,170,210,0.45)'; g.beginPath(); g.moveTo(x + w * 0.1, 47); g.quadraticCurveTo(x + w * 0.6, 50, x + w, 92); g.lineTo(x + w * 0.3, 92); g.fill(); }
      for (let i = 0; i < 6; i++) { const x = -H + rnd() * LW, h = 30 + rnd() * 30; g.fillStyle = 'rgba(140,210,250,0.85)'; g.beginPath(); g.moveTo(x - 10, 64); g.lineTo(x + 4, 64 - h); g.lineTo(x + 12, 64); g.fill(); g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.moveTo(x - 2, 64); g.lineTo(x + 4, 64 - h); g.lineTo(x + 3, 64); g.fill(); }
    },
  };
  // 4. Neon Harbor: rainy docks under a skyline
  P37.harbor = {
    sky: [[0, '#04020c'], [0.35, '#140830'], [0.65, '#3a1258'], [0.88, '#a02a7a'], [1, '#ff5aa8']],
    sky37(g, rnd) {
      stars(g, rnd, 80, -620, -380);
      for (let i = 0; i < 12; i++) { const x = -H + rnd() * LW, y = -500 + rnd() * 260, w = 200 + rnd() * 260; g.fillStyle = vg(g, y - 30, y + 30, [[0, 'rgba(40,14,70,0)'], [0.6, 'rgba(60,20,90,0.5)'], [1, 'rgba(255,80,170,0.3)']]); g.beginPath(); g.ellipse(x, y, w, 26 + rnd() * 18, 0, 0, 7); g.fill(); }
      glow(g, '#ff9ad8', -280, -380, 120, 0.4); g.fillStyle = '#ffe0f4'; g.beginPath(); g.arc(-280, -380, 24, 0, 7); g.fill();
    },
    far(g, rnd) {
      // far skyline: tower silhouettes with lit window grids, spires, aviation lights, rooftop glow
      for (let x = -H; x < H; x += 18 + rnd() * 26) {
        const w = 24 + rnd() * 44, h = 90 + rnd() * 250;
        g.fillStyle = vg(g, -h - 20, 0, [[0, '#1a0e36'], [1, '#2a1448']]); g.fillRect(x, -h - 20, w, h + 60);
        g.fillStyle = 'rgba(255,90,180,0.18)'; g.fillRect(x + w - 4, -h - 20, 4, h + 60);
        windowsGrid(g, rnd, x, -h - 20, w, h, 6, 9, 0.3, ['rgba(255,140,220,0.8)', 'rgba(120,220,255,0.8)', 'rgba(255,220,140,0.75)']);
        if (rnd() < 0.3) { g.fillStyle = '#2a1448'; g.fillRect(x + w / 2 - 1.5, -h - 60, 3, 40); g.fillStyle = '#ff3a6a'; g.fillRect(x + w / 2 - 2, -h - 62, 4, 4); glow(g, '#ff3a6a', x + w / 2, -h - 60, 10, 0.8); }
      }
      g.fillStyle = vg(g, -80, 20, [[0, 'rgba(255,80,170,0)'], [1, 'rgba(255,80,170,0.35)']]); g.fillRect(-H, -80, LW, 100);
    },
    mid(g, rnd) {
      // water with neon reflections
      g.fillStyle = vg(g, -46, 10, [[0, '#120a2a'], [1, '#2a1250']]); g.fillRect(-H, -46, LW, 56);
      for (let i = 0; i < 120; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,110,200,0.45)' : 'rgba(110,220,255,0.45)'; g.fillRect(-H + rnd() * LW, -42 + rnd() * 44, 6 + rnd() * 26, 1.2); }
      // gantry cranes with trusses
      for (let i = -4; i <= 4; i++) {
        const x = i * 250 + (rnd() - 0.5) * 50, h = 160 + rnd() * 70, s = rnd() < 0.5 ? 1 : -1;
        g.strokeStyle = '#3a2266'; g.lineWidth = 7; g.beginPath(); g.moveTo(x - 20, -40); g.lineTo(x - 20, -h); g.moveTo(x + 20, -40); g.lineTo(x + 20, -h); g.stroke();
        g.lineWidth = 1.5; g.beginPath(); for (let y = -50; y > -h; y -= 22) { g.moveTo(x - 20, y); g.lineTo(x + 20, y - 22); g.moveTo(x + 20, y); g.lineTo(x - 20, y - 22); } g.stroke();
        g.lineWidth = 6; g.beginPath(); g.moveTo(x - 40 * s, -h); g.lineTo(x + 150 * s, -h); g.stroke();
        g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, -h - 40); g.lineTo(x + 150 * s, -h); g.moveTo(x, -h - 40); g.lineTo(x - 40 * s, -h); g.moveTo(x + 110 * s, -h); g.lineTo(x + 110 * s, -h + 70); g.stroke();
        g.fillStyle = '#ffcc33'; g.fillRect(x + 104 * s - 6, -h + 70, 12, 8);
        g.fillStyle = '#ff3a6a'; g.fillRect(x + 148 * s - 3, -h - 4, 6, 6); glow(g, '#ff3a6a', x + 148 * s, -h, 14, 0.8);
      }
      // container stacks: corrugation, shading, logos
      const cols = ['#c8326a', '#2f7fd0', '#e0a030', '#36a070', '#7a40c0', '#d0502a'];
      for (let i = 0; i < 16; i++) {
        const x = -H + rnd() * LW, w = 66 + rnd() * 30, n = 1 + ((rnd() * 3) | 0);
        for (let k = 0; k < n; k++) {
          const c = cols[(rnd() * cols.length) | 0], y = -26 - (k + 1) * 26;
          g.fillStyle = c; g.fillRect(x, y, w, 25);
          g.fillStyle = 'rgba(0,0,0,0.25)'; for (let cx = x + 3; cx < x + w - 2; cx += 4) g.fillRect(cx, y + 2, 1.5, 21);
          g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x, y, w, 2); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y + 22, w, 3); g.fillRect(x + w - 6, y, 6, 25);
          if (rnd() < 0.4) { g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x + 8, y + 9, 14, 3); g.fillRect(x + 8, y + 14, 9, 2); }
        }
      }
      // warehouse with neon sign shapes
      for (let i = 0; i < 3; i++) {
        const x = -H + 200 + i * 700 + rnd() * 100;
        g.fillStyle = '#1e1438'; g.fillRect(x - 90, -120, 180, 90); g.fillStyle = 'rgba(0,0,0,0.3)'; for (let k = x - 88; k < x + 90; k += 5) g.fillRect(k, -118, 1.5, 86); g.fillStyle = 'rgba(255,90,190,0.35)'; g.fillRect(x - 90, -121, 180, 2); g.fillStyle = '#120c24'; g.fillRect(x - 30, -70, 60, 40); g.fillStyle = 'rgba(255,200,120,0.25)'; g.fillRect(x - 28, -68, 56, 3); g.fillStyle = '#2a1c4a'; g.beginPath(); g.moveTo(x - 96, -120); g.lineTo(x, -150); g.lineTo(x + 96, -120); g.fill();
        g.fillStyle = 'rgba(255,200,120,0.55)'; for (let k = 0; k < 6; k++) g.fillRect(x - 78 + k * 28, -100, 16, 8);
        const nc = i % 2 ? '#38e8ff' : '#ff4fc0'; g.strokeStyle = nc; g.lineWidth = 3; g.strokeRect(x - 50, -144, 100, 18); glow(g, nc, x, -135, 60, 0.45);
        g.fillStyle = nc; for (let k = 0; k < 5; k++) g.fillRect(x - 40 + k * 18, -140, 10, 10);
      }
    },
    ground(g, rnd) {
      g.fillStyle = vg(g, 0, BOT, [[0, '#3a3048'], [0.3, '#241c32'], [1, '#0e0a16']]); g.fillRect(-H, 0, LW, BOT);
      // wet reflections (neon streaks) + puddles
      for (let i = 0; i < 70; i++) { const x = -H + rnd() * LW, c = rnd() < 0.5 ? '255,90,190' : rnd() < 0.5 ? '90,220,255' : '255,210,120'; g.fillStyle = vg(g, 4, 90, [[0, `rgba(${c},0.4)`], [1, `rgba(${c},0)`]]); g.fillRect(x, 4, 2 + rnd() * 5, 50 + rnd() * 50); }
      for (let i = 0; i < 14; i++) { const x = -H + rnd() * LW, y = 20 + rnd() * 110, w = 30 + rnd() * 50; g.fillStyle = 'rgba(120,80,180,0.35)'; g.beginPath(); g.ellipse(x, y, w, w * 0.12, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,150,230,0.4)'; g.lineWidth = 1; g.stroke(); }
      g.fillStyle = '#ffd23a'; for (let x = -H; x < H; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 20, 0); g.lineTo(x + 14, 5); g.lineTo(x - 6, 5); g.fill(); }
      g.strokeStyle = 'rgba(10,6,16,0.8)'; g.lineWidth = 2; for (let x = -H; x < H; x += 90) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x - 34, BOT); g.stroke(); }
      for (let i = 0; i < 6; i++) { const x = -H + rnd() * LW; g.fillStyle = '#1a1424'; g.beginPath(); g.ellipse(x, 40, 16, 4, 0, 0, 7); g.fill(); g.strokeStyle = '#4a405a'; g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(-H, 0, LW, 1);
    },
    fore(g, rnd) {
      for (let x = -H + 40; x < H; x += 220 + rnd() * 80) { g.fillStyle = '#0a0612'; g.fillRect(x - 12, 40, 24, 40); g.beginPath(); g.ellipse(x, 40, 16, 7, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,90,190,0.5)'; g.fillRect(x - 12, 40, 3, 30); g.strokeStyle = '#120a1c'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 44); g.quadraticCurveTo(x + 60, 80, x + 120, 50); g.stroke(); }
    },
  };
  // 5. Void Citadel
  P37.citadel = {
    sky: [[0, '#000000'], [0.35, '#0c0218'], [0.7, '#2a0840'], [0.9, '#5a1a70'], [1, '#8a3a9a']],
    sky37(g, rnd) {
      stars(g, rnd, 260, -620, -40, '#e8d8ff');
      for (let i = 0; i < 8; i++) { const x = -H + rnd() * LW, y = -500 + rnd() * 300; glow(g, i % 2 ? '#7a2aff' : '#ff3ab0', x, y, 140 + rnd() * 120, 0.18); }
    },
    far(g, rnd) {
      // the hollow star: accretion ring, corona, lensing arcs
      glow(g, '#b46aff', 0, -270, 230, 0.8);
      g.save(); g.translate(0, -270); g.scale(1, 0.28); g.strokeStyle = 'rgba(255,190,255,0.6)'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 130, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,240,255,0.8)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 120, 0, 7); g.stroke(); g.restore();
      g.fillStyle = '#000000'; g.beginPath(); g.arc(0, -270, 66, 0, 7); g.fill();
      g.strokeStyle = 'rgba(240,210,255,0.95)'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, -270, 68, 0, 7); g.stroke();
      g.save(); g.translate(0, -270); g.scale(1, 0.28); g.strokeStyle = 'rgba(255,220,255,0.75)'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 128, 0.05, Math.PI - 0.05); g.stroke(); g.restore();
      // fortress silhouettes with glowing slits
      for (let i = 0; i < 14; i++) {
        const x = -H + rnd() * LW, w = 20 + rnd() * 40, h = 100 + rnd() * 220;
        g.fillStyle = '#12061e'; g.beginPath(); g.moveTo(x - w, 40); g.lineTo(x - w, -h * 0.6); g.lineTo(x - w * 0.4, -h * 0.75); g.lineTo(x, -h); g.lineTo(x + w * 0.4, -h * 0.75); g.lineTo(x + w, -h * 0.6); g.lineTo(x + w, 40); g.fill();
        g.fillStyle = 'rgba(200,120,255,0.7)'; for (let k = 0; k < 5; k++) if (rnd() < 0.7) g.fillRect(x - 2 + (rnd() - 0.5) * w, -h * 0.55 + k * h * 0.1, 3, 6);
      }
      g.fillStyle = vg(g, -80, 40, [[0, 'rgba(120,40,180,0)'], [1, 'rgba(120,40,180,0.4)']]); g.fillRect(-H, -80, LW, 120);
    },
    mid(g, rnd) {
      // obsidian spires with rune bands and floating crystals on chains
      for (let i = -5; i <= 5; i++) {
        const x = i * 190 + (rnd() - 0.5) * 50, h = 150 + rnd() * 160, w = 26 + rnd() * 20;
        g.fillStyle = vg(g, -h, 0, [[0, '#2a1240'], [1, '#12061e']]);
        g.beginPath(); g.moveTo(x - w, 10); g.lineTo(x - w * 0.6, -h * 0.7); g.lineTo(x, -h); g.lineTo(x + w * 0.6, -h * 0.7); g.lineTo(x + w, 10); g.fill();
        g.fillStyle = 'rgba(200,140,255,0.22)'; g.beginPath(); g.moveTo(x, -h); g.lineTo(x + w * 0.6, -h * 0.7); g.lineTo(x + w, 10); g.lineTo(x + w * 0.3, 10); g.fill();
        // a glowing rune seam up the spine with diamond glyphs
        g.strokeStyle = 'rgba(220,160,255,0.75)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - w * 0.08, 6); g.lineTo(x - w * 0.04, -h * 0.85); g.stroke();
        for (let k = 0; k < 5; k++) { const yy = -h * 0.12 - k * h * 0.15, s = 3.2 - k * 0.3; g.fillStyle = 'rgba(235,190,255,0.9)'; g.beginPath(); g.moveTo(x - w * 0.06, yy - s * 1.6); g.lineTo(x - w * 0.06 + s, yy); g.lineTo(x - w * 0.06, yy + s * 1.6); g.lineTo(x - w * 0.06 - s, yy); g.closePath(); g.fill(); glow(g, '#c88aff', x - w * 0.06, yy, 10, 0.35); }
        g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; for (let k = 1; k < 6; k++) { const yy = -h * 0.7 + k * h * 0.13; g.beginPath(); g.moveTo(x - w * (0.6 + k * 0.07), yy); g.lineTo(x + w * (0.6 + k * 0.07), yy + 3); g.stroke(); }
        glow(g, '#b46aff', x, -h, 26, 0.6);
        if (rnd() < 0.5) { const cx = x + 60, cy = -h * 0.6; g.strokeStyle = 'rgba(80,60,100,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + w * 0.5, -h * 0.75); g.quadraticCurveTo(cx - 20, cy - 30, cx, cy - 16); g.stroke(); g.fillStyle = '#9a5ad8'; g.beginPath(); g.moveTo(cx, cy - 16); g.lineTo(cx + 9, cy); g.lineTo(cx, cy + 20); g.lineTo(cx - 9, cy); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,220,255,0.6)'; g.beginPath(); g.moveTo(cx, cy - 16); g.lineTo(cx + 9, cy); g.lineTo(cx, cy); g.fill(); glow(g, '#c88aff', cx, cy, 24, 0.5); }
      }
    },
    ground(g, rnd) {
      g.fillStyle = vg(g, 0, BOT, [[0, '#3a1a50'], [0.2, '#24102f'], [1, '#08030e']]); g.fillRect(-H, 0, LW, BOT);
      tiles(g, rnd, 'rgba(10,0,20,0.8)', 12, 0);
      // glowing rune channels and polished glints
      g.strokeStyle = 'rgba(200,122,255,0.6)'; g.lineWidth = 1.5;
      for (let i = 0; i < 18; i++) { const x = -H + rnd() * LW, y = 10 + rnd() * 110; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20, y); g.lineTo(x + 28, y + 6); g.lineTo(x + 50, y + 6); g.stroke(); }
      for (let i = 0; i < 30; i++) { const x = -H + rnd() * LW; g.fillStyle = vg(g, 4, 60, [[0, 'rgba(200,140,255,0.25)'], [1, 'rgba(200,140,255,0)']]); g.fillRect(x, 4, 3, 50); }
      cracks(g, rnd, 30, 6, 140, 'rgba(180,100,255,0.45)', 1);
      g.fillStyle = '#d090ff'; g.fillRect(-H, 0, LW, 1.6);
    },
    fore(g, rnd) {
      for (let i = 0; i < 9; i++) { const x = -H + rnd() * LW, h = 30 + rnd() * 40; g.fillStyle = '#12061e'; g.beginPath(); g.moveTo(x - 16, 70); g.lineTo(x - 4, 70 - h); g.lineTo(x + 6, 70 - h * 0.7); g.lineTo(x + 16, 70); g.fill(); g.fillStyle = 'rgba(200,130,255,0.5)'; g.beginPath(); g.moveTo(x - 4, 70 - h); g.lineTo(x + 6, 70 - h * 0.7); g.lineTo(x + 2, 70); g.fill(); }
    },
  };
  // 6. Ashen Forge
  P37.forge = {
    sky: [[0, '#0e0504'], [0.35, '#2a0e08'], [0.65, '#5a1a0a'], [0.88, '#b2400e'], [1, '#ff8a2a']],
    sky37(g, rnd) {
      for (let i = 0; i < 16; i++) { const x = -H + rnd() * LW, y = -560 + rnd() * 360; g.fillStyle = vg(g, y - 40, y + 40, [[0, 'rgba(30,14,10,0)'], [0.5, 'rgba(50,22,14,0.55)'], [1, 'rgba(255,110,40,0.25)']]); g.beginPath(); g.ellipse(x, y, 200 + rnd() * 200, 30 + rnd() * 20, 0, 0, 7); g.fill(); }
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,${120 + ((rnd() * 100) | 0)},60,${0.3 + rnd() * 0.5})`; g.fillRect(-H + rnd() * LW, -600 + rnd() * 500, 1.4, 1.4); }
    },
    far(g, rnd) {
      // erupting volcano glow, smokestack forest, refinery silhouettes
      glow(g, '#ff5a1a', 260, -60, 260, 0.6);
      g.fillStyle = '#1a0a08'; g.beginPath(); g.moveTo(80, 40); g.lineTo(220, -150); g.lineTo(300, -150); g.lineTo(460, 40); g.fill();
      g.fillStyle = 'rgba(255,110,40,0.7)'; g.beginPath(); g.moveTo(230, -150); g.lineTo(290, -150); g.lineTo(276, -110); g.lineTo(250, -80); g.lineTo(244, -120); g.fill();
      for (let i = 0; i < 10; i++) {
        const x = -H + rnd() * LW, h = 150 + rnd() * 180, w = 22 + rnd() * 26;
        cyl(g, x, -h, 40, w / 2, '#140806', '#2a1410', '#3a1e16', 1);
        g.fillStyle = '#3a1c14'; g.fillRect(x - w / 2 - 4, -h - 8, w + 8, 10); g.fillStyle = 'rgba(255,120,40,0.5)'; g.fillRect(x - w / 2 - 4, -h - 8, w + 8, 2);
        glow(g, '#ff6a1a', x, -h - 6, 26, 0.6);
        g.fillStyle = 'rgba(40,24,20,0.55)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + k * 10 + rnd() * 10, -h - 20 - k * 22, 12 + k * 5, 0, 7); g.fill(); }
      }
      mountains(g, rnd, { base: -10, amp: 70, step: 40, top: '#200c08', bot: '#2e140c', lit: 'rgba(255,110,40,0.18)', shade: 'rgba(0,0,0,0.2)', sun: 1, jag: 0.6, haze: 'rgba(255,90,30,0.35)' });
    },
    mid(g, rnd) {
      // pipes, gantries, furnaces with glowing mouths and pouring crucibles
      g.strokeStyle = '#2a1814'; g.lineWidth = 10; g.beginPath(); g.moveTo(-H, -200); g.lineTo(H, -200); g.stroke(); g.strokeStyle = 'rgba(255,140,60,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-H, -204); g.lineTo(H, -204); g.stroke();
      for (let i = 0; i < 6; i++) {
        const x = -H + 200 + i * 360 + rnd() * 80;
        g.fillStyle = vg(g, -160, 10, [[0, '#4a2c24'], [1, '#2a1612']]); g.fillRect(x - 64, -160, 128, 170);
        g.fillStyle = '#5a382c'; g.fillRect(x - 64, -160, 128, 4); g.fillStyle = 'rgba(255,120,50,0.25)'; g.fillRect(x + 40, -160, 24, 170);
        g.fillStyle = '#1e0e0a'; for (let k = 0; k < 4; k++) for (let r = 0; r < 6; r++) g.fillRect(x - 56 + k * 34, -150 + r * 26, 2, 2);
        g.fillStyle = '#2a1814'; g.fillRect(x - 74, -176, 148, 18);
        g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(x, -40, 34, Math.PI, 0); g.lineTo(x + 34, -8); g.lineTo(x - 34, -8); g.fill();
        g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(x, -32, 20, Math.PI, 0); g.lineTo(x + 20, -8); g.lineTo(x - 20, -8); g.fill(); glow(g, '#ff7a1a', x, -40, 80, 0.7);
        g.strokeStyle = '#140806'; g.lineWidth = 3; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x + k * 14, -74); g.lineTo(x + k * 14, -10); g.stroke(); }
        if (i % 2 === 0) { const cx = x + 120; g.strokeStyle = '#1a0e0a'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, -200); g.lineTo(cx, -130); g.stroke(); g.fillStyle = '#3a2420'; g.beginPath(); g.moveTo(cx - 20, -130); g.lineTo(cx + 20, -130); g.lineTo(cx + 14, -100); g.lineTo(cx - 14, -100); g.fill(); g.fillStyle = vg(g, -110, 0, [[0, '#ffe08a'], [1, '#ff6a1a']]); g.fillRect(cx + 12, -112, 5, 112); glow(g, '#ff8a2a', cx + 14, -10, 40, 0.8); }
      }
      g.fillStyle = vg(g, -50, 10, [[0, 'rgba(255,100,30,0)'], [1, 'rgba(255,100,30,0.3)']]); g.fillRect(-H, -50, LW, 60);
    },
    ground(g, rnd) {
      g.fillStyle = vg(g, 0, BOT, [[0, '#5a3a2e'], [0.3, '#3a2218'], [1, '#120806']]); g.fillRect(-H, 0, LW, BOT);
      tiles(g, rnd, 'rgba(20,10,6,0.7)', 12, 0);
      for (let i = 0; i < 160; i++) { const x = -H + rnd() * LW, y = 6 + rnd() * 140; g.fillStyle = 'rgba(20,10,6,0.6)'; g.beginPath(); g.arc(x, y, 1.2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,150,90,0.3)'; g.fillRect(x - 1, y - 1.6, 1, 1); }
      for (let i = 0; i < 8; i++) { const x = -H + rnd() * LW, w = 90 + rnd() * 130, y = 30 + rnd() * 110; g.fillStyle = '#2a0e06'; g.beginPath(); g.ellipse(x, y, w + 6, 9, 0, 0, 7); g.fill(); g.fillStyle = '#ff6a1a'; g.beginPath(); g.ellipse(x, y, w, 6 + rnd() * 3, 0, 0, 7); g.fill(); g.fillStyle = '#ffd27a'; g.beginPath(); g.ellipse(x, y, w * 0.6, 2.2, 0, 0, 7); g.fill(); glow(g, '#ff6a1a', x, y, w * 0.7, 0.35); }
      g.fillStyle = '#c88a5a'; g.fillRect(-H, 0, LW, 1.6);
    },
    fore(g, rnd) {
      for (let i = 0; i < 6; i++) { const x = -H + rnd() * LW; g.fillStyle = '#0e0604'; g.beginPath(); g.arc(x, 76, 34, 0, 7); g.fill(); for (let k = 0; k < 10; k++) { const a = k * 0.628; g.fillRect(x + Math.cos(a) * 34 - 5, 76 + Math.sin(a) * 34 - 5, 10, 10); } g.fillStyle = 'rgba(255,110,40,0.35)'; g.beginPath(); g.arc(x, 76, 34, Math.PI * 1.1, Math.PI * 1.6); g.lineTo(x, 76); g.fill(); }
      for (let i = 0; i < 5; i++) { const x = -H + rnd() * LW; g.fillStyle = '#140a08'; g.fillRect(x - 30, 46, 60, 12); g.fillRect(x - 12, 58, 24, 20); g.fillRect(x - 24, 76, 48, 8); g.fillStyle = 'rgba(255,130,60,0.4)'; g.fillRect(x - 30, 46, 60, 2); }
    },
  };
  // 7. Starfall Ring
  P37.ring = {
    sky: [[0, '#03051a'], [0.4, '#0c1240'], [0.75, '#1c225e'], [1, '#4a3a7a']],
    sky37(g, rnd) {
      stars(g, rnd, 380, -620, -80, '#fff6e0');
      g.fillStyle = 'rgba(200,190,255,0.07)'; g.beginPath(); g.ellipse(80, -430, 800, 70, 0.22, 0, 7); g.fill(); g.fillStyle = 'rgba(255,230,220,0.05)'; g.beginPath(); g.ellipse(80, -430, 600, 30, 0.22, 0, 7); g.fill();
      for (let i = 0; i < 4; i++) { const x = -H + rnd() * LW, y = -560 + rnd() * 200; g.strokeStyle = vg(g, y, y + 40, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.8)']]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60, y + 40); g.stroke(); }
    },
    far(g, rnd) {
      glow(g, '#dfe6ff', -260, -250, 90, 0.6); g.fillStyle = vg(g, -280, -220, [[0, '#ffffff'], [1, '#d8def8']]); g.beginPath(); g.arc(-260, -250, 28, 0, 7); g.fill();
      mountains(g, rnd, { base: -40, amp: 120, step: 36, top: '#1a1c46', bot: '#262a5a', lit: 'rgba(200,210,255,0.16)', shade: 'rgba(0,0,30,0.2)', sun: -1, jag: 0.3, haze: 'rgba(90,90,170,0.35)' });
    },
    mid(g, rnd) {
      // stadium bowl: tiers with crowd, railings, floodlight towers, banners
      g.fillStyle = vg(g, -170, 0, [[0, '#1e2250'], [1, '#2a2e66']]); g.beginPath(); g.moveTo(-H, 4); g.lineTo(-H, -150); g.quadraticCurveTo(0, -180, H, -150); g.lineTo(H, 4); g.fill();
      for (let row = 0; row < 10; row++) { const y = -146 + row * 14; g.fillStyle = row % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.14)'; g.fillRect(-H, y, LW, 13); g.fillStyle = 'rgba(160,170,240,0.3)'; g.fillRect(-H, y + 13, LW, 1); }
      const cc = ['#c86a4a', '#5fb0d0', '#d8b03a', '#a080d0', '#d04a6a', '#7ac06a', '#d8d8e8', '#e08a3a'], skin = ['#f0c8a0', '#c89070', '#8a5a3a', '#f8dcc0'];
      for (let row = 0; row < 10; row++) for (let x = -H + rnd() * 4; x < H; x += 4.2 + rnd() * 3.5) {
        if (rnd() < 0.12) continue;
        const y = -146 + row * 14 + 12, bob = rnd() * 1.5, arms = rnd() < 0.1;
        g.fillStyle = cc[(rnd() * cc.length) | 0]; g.globalAlpha = 0.6 - row * 0.012; g.fillRect(x - 1.6, y - 6 - bob, 3.2, 6);
        if (arms) { g.fillRect(x - 2.6, y - 11 - bob, 1, 5); g.fillRect(x + 1.6, y - 11 - bob, 1, 5); }
        g.fillStyle = skin[(rnd() * skin.length) | 0]; g.beginPath(); g.arc(x, y - 7.6 - bob, 1.5, 0, 7); g.fill();
        if (rnd() < 0.03) { g.globalAlpha = 1; g.fillStyle = '#fffbe0'; g.fillRect(x - 0.5, y - 10 - bob, 1, 1); }
        g.globalAlpha = 1;
      }
      g.fillStyle = vg(g, -150, 0, [[0, 'rgba(8,10,40,0.45)'], [1, 'rgba(8,10,40,0.15)']]); g.fillRect(-H, -150, LW, 150);
      for (let x = -H + 80; x < H; x += 340) {
        g.fillStyle = '#121434'; g.fillRect(x - 3, -320, 6, 170); g.strokeStyle = '#121434'; g.lineWidth = 1.2; g.beginPath(); for (let y = -160; y > -320; y -= 16) { g.moveTo(x - 3, y); g.lineTo(x + 3, y - 16); } g.stroke();
        g.fillStyle = '#1e2050'; g.fillRect(x - 26, -340, 52, 22);
        for (let k = 0; k < 6; k++) { const lx = x - 20 + (k % 3) * 20, ly = -334 + ((k / 3) | 0) * 10; g.fillStyle = '#fffbe8'; g.fillRect(lx - 5, ly - 3, 10, 6); }
        glow(g, '#fff6d8', x, -330, 110, 0.4);
      }
      for (let x = -H + 160; x < H; x += 200) { g.strokeStyle = '#141633'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, -150); g.lineTo(x, -236); g.stroke(); const c = (x / 200 | 0) % 2 ? '#c0182b' : '#e8b43a'; g.fillStyle = c; g.beginPath(); g.moveTo(x, -234); g.quadraticCurveTo(x + 20, -230, x + 38, -222); g.quadraticCurveTo(x + 20, -214, x, -208); g.fill(); g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.moveTo(x, -234); g.quadraticCurveTo(x + 20, -230, x + 38, -222); g.lineTo(x, -226); g.fill(); }
      // ring-side wall with lanterns
      g.fillStyle = vg(g, -26, 4, [[0, '#4a4a6a'], [1, '#2a2a44']]); g.fillRect(-H, -26, LW, 30); g.fillStyle = '#7a7aa0'; g.fillRect(-H, -26, LW, 2.5);
      for (let x = -H + 60; x < H; x += 120) { g.fillStyle = '#ffcf6a'; g.beginPath(); g.arc(x, -14, 4, 0, 7); g.fill(); glow(g, '#ffcf6a', x, -14, 22, 0.6); }
    },
    ground(g, rnd) {
      g.fillStyle = vg(g, 0, BOT, [[0, '#ded6c4'], [0.35, '#b4ac9c'], [1, '#4a4658']]); g.fillRect(-H, 0, LW, BOT);
      tiles(g, rnd, 'rgba(70,60,80,0.55)', 12, 2);
      for (let i = 0; i < 80; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.3)' : 'rgba(60,50,70,0.15)'; g.fillRect(-H + rnd() * LW, 6 + rnd() * 140, 6 + rnd() * 18, 1.4); }
      g.strokeStyle = 'rgba(192,24,43,0.85)'; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 64, 300, 44, 0, 0, 7); g.stroke(); g.strokeStyle = 'rgba(232,180,58,0.8)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, 64, 290, 40, 0, 0, 7); g.stroke();
      g.fillStyle = 'rgba(192,24,43,0.55)'; g.beginPath(); g.moveTo(0, 46); g.lineTo(12, 64); g.lineTo(0, 82); g.lineTo(-12, 64); g.fill();
      g.fillStyle = '#7a748a'; g.fillRect(-H, 0, LW, 3); g.fillStyle = '#fff8ea'; g.fillRect(-H, 0, LW, 1.2);
      for (const sx of [-1, 1]) { const x = sx * (ARENA + 10); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - 6, 0, 12, BOT); }
    },
    fore(g, rnd) {
      for (let x = -H + 60; x < H; x += 260 + rnd() * 60) { g.fillStyle = '#16142a'; g.fillRect(x - 8, 30, 16, 50); g.fillRect(x - 18, 22, 36, 10); g.beginPath(); g.moveTo(x - 20, 22); g.lineTo(x, 8); g.lineTo(x + 20, 22); g.fill(); g.fillStyle = 'rgba(255,207,106,0.7)'; g.fillRect(x - 5, 26, 10, 4); glow(g, '#ffcf6a', x, 28, 26, 0.5); }
    },
  };

  // install: replace the painters but keep each stage's id, ambient and lighting entries
  for (const id in P37) {
    const d = SD[id] || (SD[id] = { ambient: { color: '#fff', kind: 'ember' } });
    Object.assign(d, { sky: P37[id].sky, far: P37[id].far, mid: P37[id].mid, ground: P37[id].ground, sky37: P37[id].sky37, fore: P37[id].fore });
  }
  const oBuild = KF.buildStage;
  KF.buildStage = function (id, res, destroyed) {
    const st = oBuild(id, res, destroyed), d = SD[id] || SD.wastes;
    res = res || 1.5;
    const rs = seeded(id.length * 4111 + 97), rf = seeded(id.length * 733 + 5);
    if (d.sky37) st.sky37 = layer(res * 0.5, TOP, 60, (g) => { g.save(); g.translate(0, 90); d.sky37(g, rs); g.restore(); if (destroyed) { g.fillStyle = 'rgba(30,8,10,0.45)'; g.fillRect(-H, TOP, LW, 700); } });
    if (d.fore) st.fore = layer(res * 0.6, 0, BOT, (g) => { d.fore(g, rf); if (destroyed) { g.fillStyle = 'rgba(20,6,6,0.3)'; g.fillRect(-H, 0, LW, BOT); } });
    return st;
  };

  // drawStage (stages.js) draws st.sky37 right after the sky gradient, st.fore after the ground layer, then KF.scenery.drawBack.
  KF.STAGE37 = { LW, H, layer, seeded, mix, rgba, vg };
})();
