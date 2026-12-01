// v3.8 "90s TV cel" backgrounds: a new painted stage (Sunlit Highlands: grassy plains, ochre cliffs, cumulus sky)
// and a build-time "background painting" pass over every stage layer (watercolour blotches, paper tooth and dry-brush
// streaks clipped to the painted pixels). Runs once per stage build; nothing per frame. Visual only.
'use strict';
(function () {
  if (!KF.STAGE37 || !KF.buildStage) return;
  const { LW, H, vg, mix, rgba } = KF.STAGE37, BOT = 160;
  const SD = KF.STAGE_DEFS;
  const glow = (g, c, x, y, r, a) => KF.drawGlow(g, c, x, y, r, a);

  // ---------- painted helpers ----------
  function ridge(rnd, base, amp, step, jag, f) {
    const p1 = rnd() * 9, p2 = rnd() * 9, p3 = rnd() * 9, pts = [];
    for (let x = -H - step; x <= H + step; x += step) {
      const a = Math.abs(Math.sin(x * 0.0021 * f + p1)) * 0.55 + Math.abs(Math.sin(x * 0.0057 * f + p2)) * 0.3 + Math.abs(Math.sin(x * 0.013 * f + p3)) * 0.15;
      pts.push([x, base - amp * a - (rnd() - 0.5) * amp * jag]);
    }
    return pts;
  }
  function range(g, rnd, o) { // flat painted mountain band with hard lit / shade facets (cel background style)
    const pts = ridge(rnd, o.base, o.amp, o.step, o.jag, o.f || 1);
    g.beginPath(); g.moveTo(-H - 60, 400); for (const [x, y] of pts) g.lineTo(x, y); g.lineTo(H + 60, 400); g.closePath();
    g.fillStyle = vg(g, o.base - o.amp, o.base + 40, [[0, o.top], [1, o.bot]]); g.fill();
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], lit = y1 > y0, d = o.amp * 0.55;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
      if (lit) { g.lineTo(x1 - 6, y1 + d * 0.9); g.lineTo(x0 - 10, y0 + d); g.fillStyle = o.lit; } else { g.lineTo(x1 + 8, y1 + d); g.lineTo(x0 + 4, y0 + d * 0.8); g.fillStyle = o.shade; }
      g.closePath(); g.fill();
      if (o.snow && y0 < o.base - o.amp * 0.7 && !lit) { g.fillStyle = o.snow; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + 10, y0 + 12); g.lineTo(x0 + 3, y0 + 9); g.lineTo(x0 - 6, y0 + 14); g.closePath(); g.fill(); }
    }
    if (o.haze) { g.fillStyle = vg(g, o.base - o.amp * 0.4, o.base + 20, [[0, 'rgba(0,0,0,0)'], [1, o.haze]]); g.fillRect(-H - 60, o.base - o.amp * 0.4, LW + 120, o.amp * 0.4 + 400); }
  }
  function cumulus(g, rnd, cx, cy, w, h) { // three flat tones: blue-grey shade, white body, pure-white sunlit crown
    const n = 6 + ((w / 50) | 0), P = [];
    for (let k = 0; k < n; k++) { const t = k / (n - 1); P.push([cx + (t - 0.5) * w + (rnd() - 0.5) * w * 0.12, cy - Math.sin(t * Math.PI) * h * (0.3 + rnd() * 0.45), h * (0.28 + Math.sin(t * Math.PI) * 0.36 + rnd() * 0.1)]); }
    g.fillStyle = '#a9bede'; for (const [x, y, r] of P) { g.beginPath(); g.arc(x, y + r * 0.3, r, 0, 7); g.fill(); }
    g.fillStyle = '#eef3fb'; for (const [x, y, r] of P) { g.beginPath(); g.arc(x - r * 0.06, y, r * 0.9, 0, 7); g.fill(); }
    g.fillStyle = '#ffffff'; for (const [x, y, r] of P) { g.beginPath(); g.arc(x + r * 0.2, y - r * 0.26, r * 0.56, 0, 7); g.fill(); }
    g.fillStyle = '#a9bede'; g.beginPath(); g.ellipse(cx, cy + h * 0.1, w * 0.54, h * 0.1, 0, 0, 7); g.fill();
  }
  function mesa(g, rnd, x, w, h, rock, rockL, rockD, grass, grassD) { // ochre cliff with a grassy cap and hard shadow side
    const y = 6, tw = w * (0.62 + rnd() * 0.2), top = y - h, lean = (rnd() - 0.5) * w * 0.1, pts = [];
    pts.push([x - w / 2, y]);
    for (let k = 1; k < 5; k++) pts.push([x - w / 2 + (w - tw) / 2 * (k / 5) + (rnd() - 0.5) * 6 + lean * k / 5, y - h * (k / 5)]);
    pts.push([x - tw / 2 + lean, top]); pts.push([x + tw / 2 + lean, top]);
    for (let k = 4; k >= 1; k--) pts.push([x + w / 2 - (w - tw) / 2 * (k / 5) + (rnd() - 0.5) * 6 + lean * k / 5, y - h * (k / 5)]);
    pts.push([x + w / 2, y]);
    g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = rock; g.fill();
    // sun side (right) lit plane, shadow side (left) hard dark plane, strata
    g.fillStyle = rockL; g.beginPath(); g.moveTo(x + tw * 0.1 + lean, top); for (let i = 6; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.lineTo(x + w * 0.12, y); g.closePath(); g.fill();
    g.fillStyle = rockD; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(pts[i][0], pts[i][1]); g.lineTo(x - tw * 0.28 + lean, top + h * 0.2); g.lineTo(x - w * 0.22, y); g.closePath(); g.fill();
    g.strokeStyle = rgba('#5a3018', 0.35); g.lineWidth = 1.4; for (let s = 1; s < 6; s++) { const yy = top + s * h / 6; g.beginPath(); g.moveTo(x - w * 0.45, yy); g.lineTo(x + w * 0.45, yy + (rnd() - 0.5) * 5); g.stroke(); }
    // grass cap with drips over the edge
    g.fillStyle = grassD; g.beginPath(); g.moveTo(x - tw / 2 + lean - 4, top + 2);
    for (let k = 0; k <= 8; k++) { const xx = x - tw / 2 + lean - 4 + (tw + 8) * k / 8; g.lineTo(xx, top + 4 + (k % 2 ? 8 + rnd() * 9 : 2)); }
    g.lineTo(x + tw / 2 + lean + 4, top - 3); g.lineTo(x - tw / 2 + lean - 4, top - 3); g.closePath(); g.fill();
    g.fillStyle = grass; g.beginPath(); g.ellipse(x + lean, top - 2, tw / 2 + 5, 6, 0, Math.PI, 0); g.lineTo(x + tw / 2 + lean + 5, top + 2); g.lineTo(x - tw / 2 + lean - 5, top + 2); g.closePath(); g.fill();
    g.fillStyle = mix(grass, '#fff6c0', 0.35); g.beginPath(); g.ellipse(x + lean + tw * 0.15, top - 5, tw * 0.25, 2.5, 0, 0, 7); g.fill();
  }
  function tree(g, x, y, s, c, cD, cL) { // round 90s-background tree: dark trunk, 3-tone canopy blobs
    g.fillStyle = '#4a3020'; g.fillRect(x - 1.5 * s, y - 10 * s, 3 * s, 10 * s);
    g.fillStyle = cD; g.beginPath(); g.arc(x - 5 * s, y - 13 * s, 7 * s, 0, 7); g.arc(x + 5 * s, y - 13 * s, 7 * s, 0, 7); g.arc(x, y - 19 * s, 8 * s, 0, 7); g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(x - 3 * s, y - 15 * s, 6 * s, 0, 7); g.arc(x + 4 * s, y - 16 * s, 6 * s, 0, 7); g.arc(x + 1 * s, y - 20.5 * s, 6.5 * s, 0, 7); g.fill();
    g.fillStyle = cL; g.beginPath(); g.arc(x + 3 * s, y - 21 * s, 3.5 * s, 0, 7); g.arc(x + 6 * s, y - 17 * s, 2.6 * s, 0, 7); g.fill();
  }

  // ---------- Stage 8: Sunlit Highlands ----------
  SD.plains = {
    sky: [[0, '#2560c8'], [0.4, '#4f94e4'], [0.7, '#94c8f2'], [0.9, '#dcf0f4'], [1, '#fff2d2']],
    ambient: { color: '#e8ffb0', kind: 'petal' },
    sky37(g, rnd) {
      for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(-H + rnd() * LW, -560 + rnd() * 120, 120 + rnd() * 160, 3 + rnd() * 3, 0, 0, 7); g.fill(); }
      for (let i = 0; i < 11; i++) cumulus(g, rnd, -H + (i + rnd() * 0.6) * LW / 11, -300 + rnd() * 170, 150 + rnd() * 170, 60 + rnd() * 70);
    },
    far(g, rnd) {
      glow(g, '#fff8e0', -260, -340, 260, 0.5);
      range(g, rnd, { base: -40, amp: 190, step: 40, jag: 0.3, top: '#7f8fd0', bot: '#a8b8e4', lit: 'rgba(255,255,255,0.22)', shade: 'rgba(60,60,140,0.22)', snow: '#f6f8ff', haze: 'rgba(220,236,250,0.65)' });
      range(g, rnd, { base: -10, amp: 110, step: 30, jag: 0.4, f: 1.6, top: '#6f9cc0', bot: '#9cc4cc', lit: 'rgba(255,255,230,0.25)', shade: 'rgba(40,70,120,0.25)', haze: 'rgba(214,236,232,0.6)' });
    },
    mid(g, rnd) {
      // rolling green hills, then ochre mesas with grassy caps, round trees and bushes
      g.beginPath(); g.moveTo(-H - 40, 140); for (let x = -H - 40; x <= H + 40; x += 30) g.lineTo(x, -18 - Math.abs(Math.sin(x * 0.004 + 1.3)) * 40 - Math.sin(x * 0.011) * 8); g.lineTo(H + 40, 140); g.closePath();
      g.fillStyle = vg(g, -60, 10, [[0, '#6aa848'], [1, '#4a8a3a']]); g.fill();
      for (let i = 0; i < 9; i++) { const x = -H + (i + 0.2 + rnd() * 0.6) * LW / 9; mesa(g, rnd, x, 90 + rnd() * 90, 70 + rnd() * 120, '#c88a4a', '#eab070', '#8a5030', '#5aa040', '#3a7a30'); }
      for (let i = 0; i < 26; i++) { const x = -H + rnd() * LW, s = 0.8 + rnd() * 0.7; tree(g, x, 6, s, '#4a9a3a', '#2f6a2c', '#8ad060'); }
      g.fillStyle = vg(g, -40, 10, [[0, 'rgba(220,240,230,0)'], [1, 'rgba(220,240,230,0.35)']]); g.fillRect(-H, -40, LW, 50);
    },
    ground(g, rnd) {
      g.fillStyle = vg(g, 0, BOT, [[0, '#8cc858'], [0.3, '#62a840'], [1, '#2e6a26']]); g.fillRect(-H, 0, LW, BOT);
      // painted grass strokes in two tones + bare dirt patches + pebbles + tiny flowers
      for (let i = 0; i < 26; i++) { const x = -H + rnd() * LW, y = 10 + rnd() * 120, w = 40 + rnd() * 90; g.fillStyle = 'rgba(150,110,60,0.45)'; g.beginPath(); g.ellipse(x, y, w, 3 + y * 0.05, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(200,160,100,0.4)'; g.beginPath(); g.ellipse(x + 6, y - 1, w * 0.6, 1.5 + y * 0.02, 0, 0, 7); g.fill(); }
      g.lineCap = 'round';
      for (let i = 0; i < 900; i++) { const x = -H + rnd() * LW, y = 2 + rnd() * 150, l = 2 + y * 0.06; g.strokeStyle = rnd() < 0.5 ? 'rgba(170,220,110,0.7)' : 'rgba(40,100,40,0.6)'; g.lineWidth = 0.8 + y * 0.01; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.3) * l, y - l); g.stroke(); }
      for (let i = 0; i < 50; i++) { const x = -H + rnd() * LW, y = 6 + rnd() * 140, r = 1.2 + rnd() * 2.5 + y * 0.03; g.fillStyle = '#8a8270'; g.beginPath(); g.ellipse(x, y, r * 1.5, r, 0, Math.PI, 0); g.fill(); g.fillStyle = '#c8c0a8'; g.beginPath(); g.ellipse(x + r * 0.3, y - r * 0.4, r * 0.8, r * 0.4, 0, 0, 7); g.fill(); }
      for (let i = 0; i < 90; i++) { g.fillStyle = ['#fff4a0', '#ffffff', '#ffb0c8'][i % 3]; g.fillRect(-H + rnd() * LW, 8 + rnd() * 120, 1.6, 1.6); }
      g.fillStyle = '#c8ec90'; g.fillRect(-H, 0, LW, 1.5); g.fillStyle = 'rgba(30,70,20,0.25)'; g.fillRect(-H, 1.5, LW, 3);
    },
    fore(g, rnd) {
      for (let i = 0; i < 8; i++) { const x = -H + rnd() * LW, w = 30 + rnd() * 40, y = 72; g.fillStyle = '#1e3a18'; g.beginPath(); g.ellipse(x, y, w, 26 + rnd() * 14, 0, Math.PI, 0); g.fill(); g.fillStyle = '#2e5a24'; g.beginPath(); g.ellipse(x + w * 0.2, y - 6, w * 0.6, 16, 0, Math.PI, 0); g.fill(); }
      g.lineCap = 'round'; for (let i = 0; i < 160; i++) { const x = -H + rnd() * LW, l = 8 + rnd() * 16; g.strokeStyle = rnd() < 0.5 ? '#1a3014' : '#2a4a1e'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + 2, 64 - l * 0.6, x + (rnd() - 0.5) * 8, 64 - l); g.stroke(); }
    },
  };
  if (KF.STAGE_LIGHT) KF.STAGE_LIGHT.plains = { rim: '#fff4d0', sun: [0.25, 0.12], sunC: '#fff6dc', haze: 'rgba(230,245,255,', cloud: 'rgba(255,255,255,', rays: 1 };
  if (!KF.STAGES.find((s) => s.id === 'plains')) KF.STAGES.push({ id: 'plains', name: 'Sunlit Highlands', desc: 'Wind-swept grass plains under ochre cliffs and a big blue sky' });
  if (KF.SONGS && !KF.SONGS.plains) KF.SONGS.plains = { root: 52, scale: 'major', bpm: 150, prog: [0, 5, 3, 4], progB: [5, 3, 0, 4], drums: 'rock', lead: 0.8, seed: 77 };

  // ---------- painted-cel pass over every layer ----------
  let tooth = null;
  function toothTile() { // 96px paper / brush tooth tile, built once
    if (tooth) return tooth;
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), im = x.createImageData(96, 96);
    let s = 1234567; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < im.data.length; i += 4) { const v = R() < 0.5 ? 0 : 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 3 + R() * 9; }
    x.putImageData(im, 0, 0); tooth = c; return c;
  }
  function paint(c, seed, k, noTooth) {
    if (!c || !c.getContext) return;
    const g = c.getContext('2d'), w = c.width, h = c.height; let s = seed; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
    // watercolour blotches (soft light / dark pools), wet-edge rings, dry-brush streaks, paper tooth
    const n = Math.round(w * h / 26000 * k) + 6;
    for (let i = 0; i < n; i++) {
      const x = R() * w, y = R() * h, r = (30 + R() * 110) * (h / 400 + 0.4), dark = R() < 0.5;
      const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r); gr.addColorStop(0, dark ? 'rgba(40,20,60,0.07)' : 'rgba(255,250,235,0.08)'); gr.addColorStop(0.85, dark ? 'rgba(40,20,60,0.035)' : 'rgba(255,250,235,0.03)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      if (i % 3 === 0) { g.strokeStyle = dark ? 'rgba(40,20,60,0.06)' : 'rgba(255,255,255,0.06)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r * 0.8, R() * 6, R() * 6 + 2.5); g.stroke(); }
    }
    g.lineCap = 'round';
    for (let i = 0; i < n * 3; i++) { const x = R() * w, y = R() * h, l = 20 + R() * 80; g.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(20,10,30,0.05)'; g.lineWidth = 1 + R() * 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (R() - 0.5) * 4); g.stroke(); }
    if (!noTooth) { g.fillStyle = g.createPattern(toothTile(), 'repeat'); g.fillRect(0, 0, w, h); }
    g.restore();
  }
  KF.paint38 = paint;
  const oBuild = KF.buildStage;
  KF.buildStage = function (id, res, destroyed) {
    const st = oBuild(id, res, destroyed);
    if (KF.CEL38 === false) return st;
    const sd = id.length * 7919 + 17;
    try { paint(st.sky37, sd + 1, 0.5, true); paint(st.far, sd + 2, 1); paint(st.mid, sd + 3, 1); paint(st.ground, sd + 4, 0.8); paint(st.fore, sd + 5, 0.5); } catch (e) { /* painting is cosmetic */ }
    return st;
  };
})();
