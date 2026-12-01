// Procedurally painted stages, pre-rendered into parallax layers once per match.
'use strict';
(function () {
  const ARENA = (KF.ARENA = 560);     // fighters stay within -ARENA..ARENA
  const LW = 2 * ARENA + 900;         // layer width in world units
  const TOP = -620, BOT = 160;        // world y range covered by layers
  const LH = BOT - TOP;

  function seeded(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
  // Each layer only covers the height it paints, keeping textures well under mobile GPU limits.
  function layer(res, top, bot, draw) {
    const c = document.createElement('canvas');
    c.width = Math.min(4096, Math.round(LW * res)); c.height = Math.round((bot - top) * res);
    const g = c.getContext('2d');
    g.scale(c.width / LW, res); g.translate(LW / 2, -top); // world origin (0,0) = arena centre on the ground
    draw(g);
    c.top = top; c.h = bot - top;
    return c;
  }
  function ridge(g, rnd, y0, amp, step, col, rough = 0.5) {
    g.beginPath(); g.moveTo(-LW / 2, 420);
    let y = y0;
    for (let x = -LW / 2; x <= LW / 2 + step; x += step) {
      y = y0 - Math.abs(Math.sin(x * 0.004 + rnd() * rough)) * amp - rnd() * amp * 0.3;
      g.lineTo(x, y);
    }
    g.lineTo(LW / 2, 420); g.closePath(); g.fillStyle = col; g.fill();
  }

  const STAGE_DEFS = {
    wastes: {
      sky: [[0, '#2a0f3a'], [0.45, '#8a1f3a'], [0.75, '#ff6a2a'], [1, '#ffc46a']],
      ambient: { color: '#ffb36a', kind: 'ember' },
      far(g, rnd) {
        KF.drawGlow(g, '#fff0a0', 120, -160, 120, 0.9);
        g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(120, -160, 34, 0, 7); g.fill();
        ridge(g, rnd, -40, 120, 30, '#5a1a3e');
        // mesas
        for (let i = 0; i < 7; i++) {
          const x = -LW / 2 + rnd() * LW, w = 60 + rnd() * 120, h = 60 + rnd() * 90;
          g.fillStyle = '#6a2340'; g.fillRect(x, -h - 10, w, h + 20);
          g.fillStyle = '#7d2c47'; g.fillRect(x, -h - 10, w, 6);
        }
      },
      mid(g, rnd) {
        ridge(g, rnd, -10, 60, 24, '#7a2a2a', 1.2);
        for (let i = 0; i < 9; i++) { // rock spires
          const x = -LW / 2 + rnd() * LW, w = 16 + rnd() * 22, h = 70 + rnd() * 120;
          g.fillStyle = '#8e3426';
          g.beginPath(); g.moveTo(x - w, 0); g.lineTo(x - w * 0.5, -h); g.lineTo(x + w * 0.4, -h - 8); g.lineTo(x + w, 0); g.fill();
          g.fillStyle = '#6e2318'; g.beginPath(); g.moveTo(x + w * 0.1, 0); g.lineTo(x + w * 0.4, -h - 8); g.lineTo(x + w, 0); g.fill();
        }
      },
      ground(g, rnd) {
        const grd = g.createLinearGradient(0, 0, 0, BOT); grd.addColorStop(0, '#b4512e'); grd.addColorStop(1, '#5a2014');
        g.fillStyle = grd; g.fillRect(-LW / 2, 0, LW, BOT);
        g.fillStyle = '#d9703e'; g.fillRect(-LW / 2, 0, LW, 3);
        g.strokeStyle = '#6e2a18'; g.lineWidth = 1.5;
        for (let i = 0; i < 90; i++) { const x = -LW / 2 + rnd() * LW, y = 6 + rnd() * 120; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 + rnd() * 20, y + rnd() * 6 - 3); g.lineTo(x + 20 + rnd() * 25, y + rnd() * 8 - 4); g.stroke(); }
        for (let i = 0; i < 40; i++) { const x = -LW / 2 + rnd() * LW, y = 4 + rnd() * 100, r = 2 + rnd() * 5; g.fillStyle = '#7a3420'; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, 7); g.fill(); g.fillStyle = '#c96a40'; g.fillRect(x - r, y - r * 0.8, r, 1.5); }
      },
    },
    temple: {
      sky: [[0, '#1d5fbf'], [0.5, '#5fa8ee'], [1, '#d6f0ff']],
      ambient: { color: '#ffffff', kind: 'petal' },
      far(g, rnd) {
        for (let i = 0; i < 26; i++) { const x = -LW / 2 + rnd() * LW, y = -60 - rnd() * 300, w = 60 + rnd() * 140; g.fillStyle = 'rgba(255,255,255,0.55)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + k * w / 5, y - (k % 2) * 8, w / 4, 14 + rnd() * 8, 0, 0, 7); g.fill(); } }
        for (let i = 0; i < 6; i++) { // floating islands
          const x = -LW / 2 + rnd() * LW, y = -120 - rnd() * 200, w = 40 + rnd() * 70;
          g.fillStyle = '#7c8fa8'; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.2, y + w * 0.9); g.closePath(); g.fill();
          g.fillStyle = '#6fbf6a'; g.fillRect(x - w, y - 5, w * 2, 6);
        }
      },
      mid(g, rnd) {
        g.fillStyle = 'rgba(255,255,255,0.85)';
        for (let x = -LW / 2; x < LW / 2; x += 40) { g.beginPath(); g.ellipse(x, 10 + Math.sin(x) * 6, 50, 26, 0, 0, 7); g.fill(); }
        for (let i = -6; i <= 6; i++) { // ruined pillars
          const x = i * 150 + (rnd() - 0.5) * 40, h = 90 + rnd() * 110;
          g.fillStyle = '#e7dcc4'; g.fillRect(x - 11, -h, 22, h + 10);
          g.fillStyle = '#c9bb9c'; g.fillRect(x + 4, -h, 7, h + 10);
          g.fillStyle = '#f3ead6'; g.fillRect(x - 15, -h - 8, 30, 9);
          if (rnd() > 0.5) { g.fillStyle = '#e7dcc4'; g.fillRect(x - 15, -h - 30, 30, 9); }
        }
      },
      ground(g, rnd) {
        g.fillStyle = '#d8ccb2'; g.fillRect(-LW / 2, 0, LW, BOT);
        g.fillStyle = '#5fae5a'; g.fillRect(-LW / 2, -2, LW, 5);
        g.strokeStyle = '#b3a586'; g.lineWidth = 1.5;
        for (let row = 0; row < 8; row++) { const y = 8 + row * 18; g.beginPath(); g.moveTo(-LW / 2, y); g.lineTo(LW / 2, y); g.stroke(); for (let x = -LW / 2 + (row % 2) * 30; x < LW / 2; x += 60) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 18); g.stroke(); } }
        for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(80,140,70,0.6)'; g.fillRect(-LW / 2 + rnd() * LW, 4 + rnd() * 120, 8, 3); }
      },
    },
    glacier: {
      sky: [[0, '#040818'], [0.55, '#0d2246'], [1, '#2a5a7a']],
      ambient: { color: '#ffffff', kind: 'snow' },
      far(g, rnd) {
        for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.7})`; const s = rnd() < 0.1 ? 2 : 1; g.fillRect(-LW / 2 + rnd() * LW, TOP + rnd() * 560, s, s); }
        for (let b = 0; b < 3; b++) { // aurora bands
          g.beginPath();
          const y0 = -330 + b * 50;
          g.moveTo(-LW / 2, y0);
          for (let x = -LW / 2; x <= LW / 2; x += 40) g.lineTo(x, y0 + Math.sin(x * 0.006 + b) * 40);
          for (let x = LW / 2; x >= -LW / 2; x -= 40) g.lineTo(x, y0 + 60 + Math.sin(x * 0.006 + b) * 40 + Math.sin(x * 0.02) * 10);
          g.closePath(); g.fillStyle = b === 1 ? 'rgba(80,255,190,0.18)' : 'rgba(80,200,255,0.14)'; g.fill();
        }
        ridge(g, rnd, -30, 160, 40, '#2e4f78', 0.2);
        ridge(g, rnd, -10, 90, 26, '#3c6694', 0.8);
      },
      mid(g, rnd) {
        for (let i = 0; i < 14; i++) { // ice crystals
          const x = -LW / 2 + rnd() * LW, h = 50 + rnd() * 130, w = 10 + rnd() * 16;
          g.fillStyle = 'rgba(160,220,255,0.85)'; g.beginPath(); g.moveTo(x - w, 0); g.lineTo(x, -h); g.lineTo(x + w, 0); g.fill();
          g.fillStyle = 'rgba(230,250,255,0.9)'; g.beginPath(); g.moveTo(x - w * 0.2, 0); g.lineTo(x, -h); g.lineTo(x + w * 0.3, 0); g.fill();
        }
        g.fillStyle = '#9cc8e8'; g.fillRect(-LW / 2, -4, LW, 10);
      },
      ground(g, rnd) {
        const grd = g.createLinearGradient(0, 0, 0, BOT); grd.addColorStop(0, '#e9f6ff'); grd.addColorStop(0.3, '#a8d4f0'); grd.addColorStop(1, '#3a6f9a');
        g.fillStyle = grd; g.fillRect(-LW / 2, 0, LW, BOT);
        g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.2;
        for (let i = 0; i < 60; i++) { const x = -LW / 2 + rnd() * LW, y = 8 + rnd() * 120; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + rnd() * 40, y + rnd() * 4); g.stroke(); }
        g.fillStyle = '#ffffff'; g.fillRect(-LW / 2, 0, LW, 2);
      },
    },
    harbor: {
      sky: [[0, '#05030f'], [0.5, '#1a0b3a'], [0.8, '#4a1660'], [1, '#ff4fa0']],
      ambient: { color: '#9fdcff', kind: 'rain' },
      far(g, rnd) {
        for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.5})`; g.fillRect(-LW / 2 + rnd() * LW, TOP + rnd() * 360, 1, 1); }
        KF.drawGlow(g, '#ff7ad0', -260, -220, 110, 0.55);
        g.fillStyle = '#ffd6f0'; g.beginPath(); g.arc(-260, -220, 26, 0, 7); g.fill();
        // distant skyline with lit windows
        for (let x = -LW / 2; x < LW / 2; x += 26 + rnd() * 30) {
          const w = 22 + rnd() * 40, h = 70 + rnd() * 220;
          g.fillStyle = rnd() < 0.5 ? '#160c2e' : '#1d1038'; g.fillRect(x, -h - 20, w, h + 40);
          for (let wy = -h - 10; wy < 0; wy += 10) for (let wx = x + 4; wx < x + w - 4; wx += 7) if (rnd() < 0.28) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,120,210,0.8)' : 'rgba(120,220,255,0.8)'; g.fillRect(wx, wy, 3, 4); }
          if (rnd() < 0.15) { g.fillStyle = '#ff3a6a'; g.fillRect(x + w / 2 - 1, -h - 36, 2, 16); }
        }
      },
      mid(g, rnd) {
        // water band with reflections
        const grd = g.createLinearGradient(0, -40, 0, 20); grd.addColorStop(0, '#120a2a'); grd.addColorStop(1, '#2a1250');
        g.fillStyle = grd; g.fillRect(-LW / 2, -40, LW, 60);
        for (let i = 0; i < 70; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,110,200,0.5)' : 'rgba(110,220,255,0.5)'; g.fillRect(-LW / 2 + rnd() * LW, -36 + rnd() * 50, 8 + rnd() * 26, 1.5); }
        // cranes and containers
        for (let i = -4; i <= 4; i++) {
          const x = i * 260 + (rnd() - 0.5) * 60, h = 150 + rnd() * 70;
          g.strokeStyle = '#3a2260'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, -30); g.lineTo(x, -h); g.lineTo(x + 110, -h); g.stroke();
          g.lineWidth = 2; g.beginPath(); g.moveTo(x, -h + 30); g.lineTo(x + 50, -h); g.moveTo(x + 90, -h); g.lineTo(x + 90, -h + 60); g.stroke();
          g.fillStyle = '#ff3a6a'; g.fillRect(x + 104, -h - 4, 5, 5);
        }
        const cols = ['#c8326a', '#2f7fd0', '#e0a030', '#36a070', '#7a40c0'];
        for (let i = 0; i < 18; i++) { const x = -LW / 2 + rnd() * LW, w = 60 + rnd() * 30, st = 1 + ((rnd() * 3) | 0); for (let k = 0; k < st; k++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.fillRect(x, -30 - (k + 1) * 26, w, 25); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let r = x + 4; r < x + w; r += 7) g.fillRect(r, -30 - (k + 1) * 26 + 3, 2, 19); } }
      },
      ground(g, rnd) {
        g.fillStyle = '#2a2236'; g.fillRect(-LW / 2, 0, LW, BOT);
        g.fillStyle = '#ffd23a'; for (let x = -LW / 2; x < LW / 2; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 20, 0); g.lineTo(x + 14, 5); g.lineTo(x - 6, 5); g.fill(); }
        g.strokeStyle = '#1a1424'; g.lineWidth = 2;
        for (let x = -LW / 2; x < LW / 2; x += 90) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x - 30, BOT); g.stroke(); }
        for (let i = 0; i < 40; i++) { const x = -LW / 2 + rnd() * LW, y = 12 + rnd() * 120; g.fillStyle = rnd() < 0.5 ? 'rgba(255,110,200,0.22)' : 'rgba(110,220,255,0.22)'; g.fillRect(x, y, 20 + rnd() * 40, 2); }
      },
    },
    citadel: {
      sky: [[0, '#000000'], [0.4, '#12021e'], [0.8, '#3a0a4a'], [1, '#7a2a8a']],
      ambient: { color: '#c89bff', kind: 'ember' },
      far(g, rnd) {
        // the hollow star: a black disc with a violet corona
        KF.drawGlow(g, '#b46aff', 0, -260, 190, 0.9);
        g.fillStyle = '#000000'; g.beginPath(); g.arc(0, -260, 62, 0, 7); g.fill();
        g.strokeStyle = 'rgba(230,200,255,0.9)'; g.lineWidth = 2; g.beginPath(); g.arc(0, -260, 64, 0, 7); g.stroke();
        for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(220,190,255,${0.2 + rnd() * 0.6})`; g.fillRect(-LW / 2 + rnd() * LW, TOP + rnd() * 520, 1, 1); }
        for (let i = 0; i < 9; i++) { // floating shards
          const x = -LW / 2 + rnd() * LW, y = -100 - rnd() * 260, s = 14 + rnd() * 30;
          g.fillStyle = '#2a1040'; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.5, y); g.lineTo(x, y + s * 1.4); g.lineTo(x - s * 0.5, y); g.closePath(); g.fill();
          g.strokeStyle = 'rgba(190,120,255,0.6)'; g.lineWidth = 1; g.stroke();
        }
      },
      mid(g, rnd) {
        for (let i = -5; i <= 5; i++) { // obsidian spires
          const x = i * 190 + (rnd() - 0.5) * 50, h = 140 + rnd() * 160, w = 26 + rnd() * 20;
          g.fillStyle = '#1a0a28'; g.beginPath(); g.moveTo(x - w, 10); g.lineTo(x - w * 0.6, -h * 0.7); g.lineTo(x, -h); g.lineTo(x + w * 0.6, -h * 0.7); g.lineTo(x + w, 10); g.closePath(); g.fill();
          g.fillStyle = '#c87aff'; for (let k = 0; k < 4; k++) g.fillRect(x - 2, -h * 0.25 - k * h * 0.16, 4, 6);
          KF.drawGlow(g, '#b46aff', x, -h, 22, 0.5);
        }
      },
      ground(g, rnd) {
        const grd = g.createLinearGradient(0, 0, 0, BOT); grd.addColorStop(0, '#2a1438'); grd.addColorStop(1, '#0a0410');
        g.fillStyle = grd; g.fillRect(-LW / 2, 0, LW, BOT);
        g.fillStyle = '#c87aff'; g.fillRect(-LW / 2, 0, LW, 2);
        g.strokeStyle = 'rgba(200,122,255,0.45)'; g.lineWidth = 1.5;
        for (let row = 0; row < 7; row++) { const y = 10 + row * 20; for (let x = -LW / 2 + (row % 2) * 50; x < LW / 2; x += 100) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 50, y + 10); g.lineTo(x + 100, y); g.stroke(); } }
      },
    },
  };

  // destroyed variant: the same scene after a corner finisher wrecked it (dark smoke sky, cracks, craters, rubble, fires)
  function wreckFar(g, rnd) {
    g.fillStyle = 'rgba(20,6,10,0.45)'; g.fillRect(-LW / 2, TOP, LW, 1000);
    for (let i = 0; i < 26; i++) { const x = -LW / 2 + rnd() * LW, y = -60 - rnd() * 300, r = 40 + rnd() * 90; g.fillStyle = `rgba(30,18,24,${0.35 + rnd() * 0.3})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  }
  function wreckMid(g, rnd) {
    g.fillStyle = 'rgba(16,4,8,0.35)'; g.fillRect(-LW / 2, -340, LW, 620);
    for (let i = 0; i < 12; i++) { // fires and smoke columns
      const x = -LW / 2 + rnd() * LW;
      KF.drawGlow(g, '#ff7a2a', x, -6, 50 + rnd() * 30, 0.8);
      g.fillStyle = 'rgba(40,26,30,0.55)'; g.beginPath(); g.moveTo(x - 14, -10); g.quadraticCurveTo(x + 30, -120, x - 10 + rnd() * 40, -260); g.lineTo(x + 30, -260); g.quadraticCurveTo(x + 50, -120, x + 14, -10); g.fill();
    }
    for (let i = 0; i < 26; i++) { const x = -LW / 2 + rnd() * LW, w = 18 + rnd() * 40, h = 8 + rnd() * 26; g.fillStyle = rnd() < 0.5 ? '#3a2a2a' : '#4a3630'; g.beginPath(); g.moveTo(x, 8); g.lineTo(x + w * 0.3, -h); g.lineTo(x + w * 0.8, -h * 0.6); g.lineTo(x + w, 8); g.fill(); }
  }
  function wreckGround(g, rnd) {
    g.fillStyle = 'rgba(10,4,6,0.35)'; g.fillRect(-LW / 2, 0, LW, BOT);
    for (let i = 0; i < 7; i++) { // craters
      const x = -LW / 2 + rnd() * LW, w = 50 + rnd() * 80;
      g.fillStyle = 'rgba(20,10,10,0.7)'; g.beginPath(); g.ellipse(x, 14 + rnd() * 30, w, w * 0.18, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,140,60,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, 14, w * 0.9, w * 0.14, 0, Math.PI, 2 * Math.PI); g.stroke();
    }
    g.strokeStyle = 'rgba(255,120,40,0.75)'; g.lineWidth = 2;
    for (let i = 0; i < 34; i++) { let x = -LW / 2 + rnd() * LW, y = 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rnd() * 30 - 15; y += 6 + rnd() * 18; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 60; i++) { const x = -LW / 2 + rnd() * LW, y = -2 + rnd() * 40, r = 2 + rnd() * 6; g.fillStyle = rnd() < 0.5 ? '#2e2424' : '#5a4038'; g.fillRect(x, y - r, r * 1.6, r); }
  }
  KF.buildStage = function (id, res, destroyed) {
    const d = STAGE_DEFS[id] || STAGE_DEFS.wastes;
    const rnd = seeded(id.length * 977 + 13), wr = seeded(id.length * 31 + 7);
    res = res || 1.5;
    const def = destroyed ? Object.assign({}, d, {
      sky: d.sky.map(([o, c]) => [o, mix(c, o > 0.6 ? '#ff5a1a' : '#1a0606', o > 0.6 ? 0.45 : 0.6)]),
      ambient: { color: '#ffb36a', kind: 'ember' },
    }) : d;
    return {
      id, def, destroyed: !!destroyed,
      far: layer(res * 0.6, TOP, 160, /* v3.7: sharper, trimmed to what can show */ (g) => { d.far(g, rnd); if (destroyed) wreckFar(g, wr); }),
      mid: layer(res * 0.95, -340, 140, /* v3.7 */ (g) => { d.mid(g, rnd); if (destroyed) wreckMid(g, wr); }),
      ground: layer(res, -8, BOT, (g) => { d.ground(g, rnd); if (destroyed) wreckGround(g, wr); }),
      ambient: [],
    };
  };
  function mix(a, b, k) {
    const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const A = p(a), B = p(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
  }
  KF.STAGE_DEFS = STAGE_DEFS;
  // v3.1 lighting per stage: rim light colour for fighters, sun/key light position (screen fraction), haze colour, cloud tint
  const LIGHT = {
    wastes: { rim: '#ffb070', sun: [0.62, 0.42], sunC: '#ffcf7a', haze: 'rgba(255,120,60,', cloud: 'rgba(120,30,50,', rays: 1 },
    temple: { rim: '#fff4d0', sun: [0.78, 0.12], sunC: '#fff6d8', haze: 'rgba(220,240,255,', cloud: 'rgba(255,255,255,', rays: 1 },
    glacier: { rim: '#a8e8ff', sun: [0.3, 0.1], sunC: '#7fe0ff', haze: 'rgba(120,200,255,', cloud: 'rgba(90,140,200,', aurora: 1 },
    harbor: { rim: '#ff7ad0', sun: [0.5, 0.75], sunC: '#ff4fa0', haze: 'rgba(255,80,170,', cloud: 'rgba(60,20,90,', neon: 1 },
    citadel: { rim: '#c89bff', sun: [0.5, 0.2], sunC: '#b070ff', haze: 'rgba(150,60,220,', cloud: 'rgba(40,0,60,', rays: 1 },
  };
  KF.STAGE_LIGHT = LIGHT;
  function lightFor(st) { return st.light || (st.light = Object.assign({}, LIGHT[st.id] || LIGHT.wastes, st.destroyed ? { rim: '#ff9a50', haze: 'rgba(255,90,30,', cloud: 'rgba(60,20,20,' } : {})); }

  // Draw the stage. cam = {x,y,zoom}; view in world units: vw x vh. ctx already has screen scale.
  // v3.7: blit only the visible part of a layer canvas (cheaper than letting the scaler clip a 2020-wide layer)
  function blitV(ctx, im, dx, dy, dw, dh, vw, vh) {
    const x0 = Math.max(0, dx), y0 = Math.max(0, dy), x1 = Math.min(vw, dx + dw), y1 = Math.min(vh, dy + dh);
    if (x1 <= x0 || y1 <= y0) return;
    const kx = im.width / dw, ky = im.height / dh;
    const sx = (x0 - dx) * kx, sy = (y0 - dy) * ky, sw = Math.min(im.width - sx, (x1 - x0) * kx), sh = Math.min(im.height - sy, (y1 - y0) * ky);
    if (sw <= 0 || sh <= 0) return;
    ctx.drawImage(im, sx, sy, sw, sh, x0, y0, sw / kx, sh / ky);
  }
  KF.drawStage = function (ctx, st, cam, vw, vh, t) {
    const sky = st.def.sky;
    if (!st.skyGrad || st.skyH !== vh) {
      const gr = ctx.createLinearGradient(0, 0, 0, vh);
      for (const [o, c] of sky) gr.addColorStop(o, c);
      st.skyGrad = gr; st.skyH = vh;
    }
    ctx.fillStyle = st.skyGrad; ctx.fillRect(0, 0, vw, vh);
    if (st.sky37 && !KF.fxLow) { // v3.7 painted sky layer (clouds / stars / moons), deepest parallax; skipped in low-FX mode (perf)
      const im = st.sky37, z0 = cam.zoom, gy0 = cam.groundY == null ? cam.y : cam.groundY;
      blitV(ctx, im, (-LW / 2 - cam.x * 0.08) * z0 + vw / 2, (im.top - cam.y * 0.1 - gy0 * 0.9) * z0 + vh / 2, LW * z0, im.h * z0, vw, vh);
    }
    // layer helper: parallax factor p
    const drawL = (img, p, py) => {
      const z = cam.zoom * (KF.v40 && KF.v40.dolly ? KF.v40.dolly(p) : 1); // v4.0.2: background dolly during beam clashes (1 otherwise)
      // screen = (world - cam*p) * z + centre
      const sx = (-LW / 2 - cam.x * p) * z + vw / 2;
      const sy = (img.top - cam.y * py - cam.groundY * (1 - py)) * z + vh / 2;
      blitV(ctx, img, sx, sy, LW * z, img.h * z, vw, vh);
    };
    const L = lightFor(st), low = KF.fxLow, z = cam.zoom;
    KF.rim = L.rim;
    // key light glow in the sky (behind everything)
    if (!low) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; KF.drawGlow(ctx, L.sunC, vw * L.sun[0] - cam.x * 0.05 * z, vh * L.sun[1], vh * 0.55, 0.35); ctx.restore(); }
    if (L.aurora && !low) { // glacier aurora ribbons
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 2; k++) { ctx.beginPath(); for (let x = 0; x <= vw; x += 24) { const y = vh * (0.18 + k * 0.08) + Math.sin(x * 0.008 + t * 0.012 + k) * 18 - cam.x * 0.02; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = k ? 'rgba(160,110,255,0.12)' : 'rgba(80,255,190,0.14)'; ctx.lineWidth = 26; ctx.stroke(); }
      ctx.restore();
    }
    st.LW40 = LW; drawL((KF.v40 && KF.v40.layer(st, 'far')) || st.far, KF.v40 ? KF.v40.par(0.25) : 0.25, 0.25); // v4.0: depth-of-field copy when on
    if (KF.v40) KF.v40.fog(ctx, st, cam, vw, vh, 0); // v4.0 depth fog on the far layer
    // drifting cloud / smoke band between far and mid (its own parallax 0.4 + slow wind)
    if (!low) {
      const cy = (-170 - cam.y * 0.4 - cam.groundY * 0.6) * z + vh / 2;
      for (let i = 0; i < 7; i++) {
        const wx = ((i * 260 + t * (0.15 + (i % 3) * 0.05)) % 1820) - 910, sx = (wx - cam.x * 0.4) * z + vw / 2;
        ctx.fillStyle = L.cloud + (0.1 + (i % 3) * 0.04) + ')';
        ctx.beginPath(); ctx.ellipse(sx, cy + (i % 3) * 16 * z, (90 + (i % 4) * 30) * z, (14 + (i % 2) * 8) * z, 0, 0, 6.3); ctx.fill();
      }
      // atmospheric haze band at the horizon
      const hy = (-60 - cam.y * 0.6 - cam.groundY * 0.4) * z + vh / 2;
      const hg = ctx.createLinearGradient(0, hy - 90 * z, 0, hy + 40 * z); hg.addColorStop(0, L.haze + '0)'); hg.addColorStop(0.7, L.haze + '0.16)'); hg.addColorStop(1, L.haze + '0)');
      ctx.fillStyle = hg; ctx.fillRect(0, hy - 90 * z, vw, 130 * z);
    }
    drawL((KF.v40 && KF.v40.layer(st, 'mid')) || st.mid, KF.v40 ? KF.v40.par(0.6) : 0.6, 0.6);
    if (KF.v40) KF.v40.fog(ctx, st, cam, vw, vh, 1); // v4.0 lighter fog on the mid layer
    if (!(KF.v40 && KF.v40.ground(ctx, st, cam, vw, vh, LW))) drawL(st.ground, 1, 1); // v4.0 perspective floor (flat blit when off / low tier)
    if (st.fore && !KF.fxLow) { const im = st.fore; blitV(ctx, im, (-LW / 2 - cam.x * (KF.v40 ? KF.v40.par(1.25) : 1.25)) * z + vw / 2, (im.top + 4 - cam.y) * z + vh / 2, LW * z, im.h * z, vw, vh); } // v3.7 near foreground strip
    if (st.scn && KF.scenery) KF.scenery.drawBack(ctx, st, cam, vw, vh, t); // v3.7 craters / marks / props / chunks (behind the fighters)
    if (!low) {
      // god rays from the key light
      if (L.rays) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const sx = vw * L.sun[0], sy = vh * L.sun[1];
        for (let i = 0; i < 5; i++) {
          const a = 1.25 + i * 0.22 + Math.sin(t * 0.004 + i) * 0.05, len = vh * 1.4;
          ctx.fillStyle = L.haze + (0.035 + 0.015 * Math.sin(t * 0.01 + i * 2)) + ')';
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a - 0.05) * len, sy + Math.sin(a - 0.05) * len); ctx.lineTo(sx + Math.cos(a + 0.05) * len, sy + Math.sin(a + 0.05) * len); ctx.fill();
        }
        ctx.restore();
      }
      // ground bounce light and a soft vignette
      const gy = (0 - cam.y) * z + vh / 2;
      const gg = ctx.createLinearGradient(0, gy - 50 * z, 0, gy + 10 * z); gg.addColorStop(0, L.haze + '0)'); gg.addColorStop(1, L.haze + '0.1)');
      ctx.fillStyle = gg; ctx.fillRect(0, gy - 50 * z, vw, 60 * z);
      if (!st.vig || st.vigW !== vw || st.vigH !== vh) { const vg = ctx.createRadialGradient(vw / 2, vh * 0.55, vh * 0.35, vw / 2, vh * 0.55, vw * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.32)'); st.vig = vg; st.vigW = vw; st.vigH = vh; }
      ctx.fillStyle = st.vig; ctx.fillRect(0, 0, vw, vh);
    }
  };
  // Simple screen-space ambient particles (embers / petals / snow)
  KF.drawAmbient = function (ctx, st, vw, vh, t) {
    const a = st.def.ambient, arr = st.ambient, low = KF.fxLow, cap = low ? 22 : a.kind === 'rain' ? 70 : 46;
    while (arr.length < cap) arr.push({ x: Math.random() * vw, y: Math.random() * vh, s: 0.5 + Math.random(), p: Math.random() * 6, d: Math.random() < 0.18 ? 2 : 1 });
    if (arr.length > cap) arr.length = cap;
    ctx.fillStyle = a.color;
    for (const q of arr) {
      const sp = q.d; // depth: 2 = near (bigger, faster, blurred bokeh)
      if (a.kind === 'ember') { q.y -= 0.35 * q.s * sp; q.x += Math.sin(t * 0.02 + q.p) * 0.3; }
      else if (a.kind === 'rain') { q.y += 7 * q.s * sp; q.x -= 1.6 * q.s * sp; }
      else if (a.kind === 'snow') { q.y += 0.45 * q.s * sp; q.x += Math.sin(t * 0.02 + q.p) * 0.4 - 0.15; }
      else { q.y += 0.3 * q.s * sp; q.x -= 0.5 * q.s * sp; q.p += 0.05; }
      if (q.y < -5) q.y = vh + 5; if (q.y > vh + 5) q.y = -5; if (q.x < -5) q.x = vw + 5; if (q.x > vw + 5) q.x = -5;
      if (a.kind === 'rain') { ctx.globalAlpha = 0.3 + 0.15 * sp; ctx.fillRect(q.x, q.y, sp, 9 * q.s * sp); continue; }
      const s = (a.kind === 'petal' ? 2.2 : 1.4) * q.s * sp;
      if (sp === 2 && !low && KF.v40 && KF.v40.bokeh && KF.v40.bokeh(ctx, q.x, q.y, s * 2.2, a.color)) continue; // v4.0.2: soft additive, fades off the fighters
      if (sp === 2 && !low) { ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.arc(q.x, q.y, s * 2.2, 0, 6.3); ctx.fill(); continue; }
      ctx.globalAlpha = a.kind === 'ember' ? 0.5 + 0.5 * Math.sin(t * 0.1 + q.p) : 0.75;
      if (a.kind === 'petal') { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.p); ctx.fillRect(-s / 2, -s * 0.3, s, s * 0.6); ctx.restore(); }
      else ctx.fillRect(q.x, q.y, s, s);
    }
    ctx.globalAlpha = 1;
  };
})();
