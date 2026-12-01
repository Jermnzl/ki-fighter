// v3.7 story: comic-panel cutscenes (panel layouts, speech bubbles, caption boxes, close-ups with the v3.6 faces,
// tap to advance, skippable) and Story Arc 7 "The Frozen Codex" with two boss battles (boosted stats + phases).
'use strict';
(function () {
  const P = KF.progress, N = 'narrator', SH = 3;
  const byId = (id) => KF.fighterById(id);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ---------------- comic screen ----------------
  const sec = document.createElement('section'); sec.id = 'comic'; sec.className = 'screen hidden';
  sec.innerHTML = '<canvas id="comicCv"></canvas><button id="comicSkip" class="pill dlgskip">Skip ›</button><div id="comicHint" class="comichint">tap ▸</div>';
  document.body.appendChild(sec);
  const st = document.createElement('style');
  st.textContent = '#comic{background:#0d0b16;touch-action:manipulation}#comicCv{position:absolute;inset:0;width:100%;height:100%;display:block}' +
    '#comic .comichint{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:10px;color:#ffe9a8;font:800 13px system-ui,sans-serif;opacity:.85;pointer-events:none;text-shadow:0 1px 2px #000}' +
    '#comicSkip{position:absolute;top:max(8px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));z-index:3}';
  document.head.appendChild(st);
  const cv = sec.querySelector('#comicCv'), cx = cv.getContext('2d');
  let C = null; // current comic
  const EXPR = { idle: ['guard', 'idle'], smile: ['guard', 'win'], shout: ['charge', 'charge'], angry: ['jab', 'attack'], hurt: ['hit', 'hit'], worried: ['block', 'block'], ko: ['guard', 'ko'] };
  function guessExpr(text, post, i, n) {
    if (/!{1}/.test(text) && /[A-Z]{4,}/.test(text)) return 'shout';
    if (/!/.test(text)) return 'angry';
    if (/\.\.\./.test(text)) return post ? 'hurt' : 'worried';
    if (post && i === n - 1) return 'smile';
    return /\?/.test(text) ? 'idle' : post ? 'smile' : 'idle';
  }
  // close-up portrait (head + shoulders) with an expression, cached
  const pcache = new Map();
  function portrait(id, expr, pal, costume, form) {
    const key = [id, expr, pal, costume, form].join('|'); let c = pcache.get(key); if (c && !(c._lo && c._gen !== KF.spriteGen)) return c;
    // v3.9.2: rendered at devicePixelRatio (up to 3) from the HD portrait frames; an early low-res copy is redrawn once they load
    const d = byId(id), R = Math.min(3, Math.max(1, devicePixelRatio || 1)); c = document.createElement('canvas'); c.width = Math.round(300 * R); c.height = Math.round(300 * R);
    try {
      const [ps, state] = EXPR[expr] || EXPR.idle, pose = KF.POSES[ps] || KF.POSES.guard;
      const ff = { def: d, form: form || 0, pal: pal || 0, costume: costume || 0, cur: Object.assign({}, pose), x: 0, y: 0, facing: 1, flash: 0, t: 40, anim: 40, vx: 0, state, hp: state === 'ko' ? 0 : d.hp, maxHp: d.hp };
      const tmp = document.createElement('canvas').getContext('2d'); KF.drawFighter(tmp, ff);
      const h = ff._head || [0, -70], k = 6.4, x = c.getContext('2d'); if (KF.hdPreload) KF.hdPreload(d.id);
      x.scale(R, R); x.translate(150 - h[0] * k, 132 - h[1] * k); x.scale(k / d.scale, k / d.scale); delete ff._sec;
      if (KF.withHD) KF.withHD(() => KF.drawFighter(x, ff)); else KF.drawFighter(x, ff);
      c._lo = ff._lo !== false; c._gen = KF.spriteGen || 0;
    } catch (e) { /* decorative */ }
    if (pcache.size > 80) pcache.clear(); pcache.set(key, c); return c;
  }
  // full-body figure for wide / establishing panels
  function figure(id, pal, costume, pose) {
    const key = ['F', id, pal, costume, pose].join('|'); let c = pcache.get(key); if (c) return c;
    const d = byId(id); c = document.createElement('canvas'); c.width = 160; c.height = 220;
    try { const x = c.getContext('2d'); x.translate(80, 205); const k = 1.9; x.scale(k, k); KF.drawFighter(x, { def: d, form: 0, pal: pal || 0, costume: costume || 0, cur: Object.assign({}, KF.POSES[pose] || KF.POSES.guard), x: 0, y: 0, facing: 1, flash: 0, t: 30, anim: 30, vx: 0, state: 'idle', hp: d.hp, maxHp: d.hp }); } catch (e) {}
    pcache.set(key, c); return c;
  }
  // page layouts: arrays of panel polygons in 0..1 page units (slanted gutters for a comic feel)
  const LAYOUTS = {
    1: [[[0, 0], [1, 0], [1, 1], [0, 1]]],
    2: [[[0, 0], [0.53, 0], [0.47, 1], [0, 1]], [[0.55, 0], [1, 0], [1, 1], [0.49, 1]]],
    3: [[[0, 0], [1, 0], [1, 0.52], [0, 0.58]], [[0, 0.6], [0.5, 0.54], [0.47, 1], [0, 1]], [[0.52, 0.54], [1, 0.54], [1, 1], [0.49, 1]]],
    '3v': [[[0, 0], [0.35, 0], [0.31, 1], [0, 1]], [[0.33, 0], [0.68, 0], [0.64, 1], [0.29, 1]], [[0.7, 0], [1, 0], [1, 1], [0.66, 1]]],
    '3b': [[[0, 0], [0.5, 0], [0.47, 0.5], [0, 0.46]], [[0.52, 0], [1, 0], [1, 0.5], [0.49, 0.5]], [[0, 0.48], [1, 0.52], [1, 1], [0, 1]]],
  };
  function paginate(lines) {
    const pages = []; let i = 0, k = 0;
    while (i < lines.length) {
      const remain = lines.length - i, long = lines.slice(i, i + 3).some((l) => (l[1] || '').length > 95);
      const n = i === 0 && lines[0][0] === N ? 1 : remain === 4 ? 2 : long ? 2 : Math.min(3, remain);
      const lay = n === 1 ? '1' : n === 2 ? '2' : ['3', '3v', '3b'][k++ % 3];
      pages.push({ lay, lines: lines.slice(i, i + n) }); i += n;
    }
    return pages;
  }
  function run(lines, opts, done) {
    lines = (lines || []).filter((l) => l && l[1]);
    if (!lines.length) { done(); return; }
    const ids = []; for (const [w] of lines) if (w !== N && ids.indexOf(w) < 0) ids.push(w);
    C = { pages: paginate(lines), pi: 0, shown: 1, t: 0, pt: 0, opts: opts || {}, done, ids, post: !!(opts && opts.post), bg: null, total: lines.length };
    KF.storySong = (opts && opts.song) || 'story2';
    KF.ui.show('comic'); resize(); buildBg(); loop();
  }
  function buildBg() {
    const o = C.opts; C.bg = document.createElement('canvas'); C.bg.width = 960; C.bg.height = 540;
    try { const s = KF.buildStage(o.stage || 'wastes', 0.5, !!o.broken); const g = C.bg.getContext('2d'); KF.drawStage(g, s, { x: 0, y: -120, zoom: 1.25, groundY: -120 }, 960, 540, 0); } catch (e) {}
  }
  function resize() { const r = sec.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d)); C && (C.dpr = d, C.W = r.width, C.H = r.height); }
  addEventListener('resize', () => { if (C) resize(); });
  function advance() {
    if (!C) return; const pg = C.pages[C.pi];
    KF.sfx('select');
    if (C.shown < pg.lines.length) { C.shown++; C.pt = 0; return; }
    if (C.pi + 1 < C.pages.length) { C.pi++; C.shown = 1; C.pt = 0; C.flip = 10; return; }
    finish();
  }
  function finish() { const d = C && C.done; C = null; KF.storySong = null; if (d) d(); }
  sec.addEventListener('click', (e) => { if (!C) return; if (e.target.id === 'comicSkip') { KF.sfx('back'); finish(); return; } advance(); });
  addEventListener('keydown', (e) => { if (C && KF.ui.screen === 'comic' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyJ')) { e.preventDefault(); advance(); } if (C && KF.ui.screen === 'comic' && e.code === 'Escape') { finish(); } });
  function loop() { if (!C || KF.ui.screen !== 'comic') return; C.t++; C.pt++; if (C.flip) C.flip--; draw(); requestAnimationFrame(loop); }
  function wrap(ctx, text, maxW) { const words = text.split(' '), out = []; let ln = ''; for (const w of words) { const t = ln ? ln + ' ' + w : w; if (ctx.measureText(t).width > maxW && ln) { out.push(ln); ln = w; } else ln = t; } if (ln) out.push(ln); return out; }
  function poly(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); }
  function draw() {
    const W = C.W, H = C.H, ctx = cx; ctx.setTransform(C.dpr, 0, 0, C.dpr, 0, 0);
    // page: dark paper with halftone dots
    ctx.fillStyle = '#14111f'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.035)'; for (let y = 6; y < H; y += 12) for (let x = (y / 12) % 2 ? 6 : 0; x < W; x += 12) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 6.3); ctx.fill(); }
    const pg = C.pages[C.pi], lay = LAYOUTS[pg.lay], m = 14, top = 40, PW = W - m * 2, PH = H - top - 26;
    // chapter strip
    ctx.font = '900 italic 14px system-ui, sans-serif'; ctx.fillStyle = '#ffd23a'; ctx.textBaseline = 'middle'; ctx.fillText((C.opts.title || '').toUpperCase(), m + 2, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '700 11px system-ui, sans-serif'; ctx.fillText('PAGE ' + (C.pi + 1) + '/' + C.pages.length, m + 2 + Math.min(W * 0.55, ctx.measureText((C.opts.title || '').toUpperCase()).width * 1.25 + 14), 20);
    const flipK = C.flip ? 1 - C.flip / 10 : 1;
    ctx.save(); if (C.flip) { ctx.globalAlpha = flipK; ctx.translate((1 - flipK) * 40, 0); }
    for (let i = 0; i < pg.lines.length; i++) {
      const pts = lay[i].map(([u, v]) => [m + u * PW, top + v * PH]);
      if (i >= C.shown) { poly(ctx, pts); ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.stroke(); continue; }
      const pop = i === C.shown - 1 ? Math.min(1, C.pt / 8) : 1;
      drawPanel(ctx, pts, pg.lines[i], i, pop, C.pi * 3 + i, 0);
    }
    for (let i = 0; i < Math.min(C.shown, pg.lines.length); i++) { const pts = lay[i].map(([u, v]) => [m + u * PW, top + v * PH]); drawPanel(ctx, pts, pg.lines[i], i, i === C.shown - 1 ? Math.min(1, C.pt / 8) : 1, C.pi * 3 + i, 1); }
    ctx.restore();
  }
  function drawPanel(ctx, pts, line, i, pop, seed, pass) { // pass 0 = art + frame, 1 = balloons / captions (drawn after every panel so slanted gutters never cover text)
    const [who, text, ex] = line, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0, cxp = (x0 + x1) / 2, cyp = (y0 + y1) / 2;
    ctx.save();
    if (pop < 1) { const s = 0.92 + 0.08 * pop; ctx.translate(cxp, cyp); ctx.scale(s, s); ctx.translate(-cxp, -cyp); ctx.globalAlpha *= pop; }
    const narr = who === N, d = !narr && byId(who);
    const side = d ? (C.ids.indexOf(who) % 2 === 0 ? 1 : -1) : 1;
    const e = d ? (ex || guessExpr(text, C.post, i, C.total)) : null;
    if (pass !== 1) {
    poly(ctx, pts); ctx.save(); ctx.clip();
    // background: the chapter's stage, framed differently per panel
    if (C.bg) { const zoom = narr ? 1 : 1.5, bw = Math.max(w, h * 16 / 9) * zoom, bh = bw * 9 / 16, ox = ((seed * 37) % 100) / 100; ctx.drawImage(C.bg, x0 - (bw - w) * ox, y0 - (bh - h) * (narr ? 0.45 : 0.3), bw, bh); }
    if (d) {
      // tint + speed lines / burst behind the face
      const aura = (d.forms[0] && d.forms[0].aura) || '#ffffff';
      ctx.fillStyle = 'rgba(10,6,20,0.38)'; ctx.fillRect(x0, y0, w, h);
      if (e === 'shout' || e === 'angry') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = KF.rgba(aura, 0.45); ctx.lineWidth = 2; ctx.beginPath();
        const fx = cxp - side * w * 0.18, fy = y0 + h * 0.55;
        for (let k = 0; k < 40; k++) { const a = k * 0.157 + seed, r0 = Math.min(w, h) * 0.32, r1 = Math.max(w, h); ctx.moveTo(fx + Math.cos(a) * r0, fy + Math.sin(a) * r0); ctx.lineTo(fx + Math.cos(a) * r1, fy + Math.sin(a) * r1); }
        ctx.stroke(); ctx.restore();
      } else { const gr = ctx.createRadialGradient(cxp - side * w * 0.18, y0 + h * 0.6, 4, cxp - side * w * 0.18, y0 + h * 0.6, Math.max(w, h) * 0.6); gr.addColorStop(0, KF.rgba(aura, 0.35)); gr.addColorStop(1, KF.rgba(aura, 0)); ctx.fillStyle = gr; ctx.fillRect(x0, y0, w, h); }
      const pal = (C.opts.pals && C.opts.pals[who]) || 0, cos = (C.opts.costumes && C.opts.costumes[who]) || 0;
      const pc = portrait(who, e, pal, cos, 0), s = Math.min(h * 0.96, w * 0.84);
      const px = cxp - side * w * 0.2 - s / 2, py = y1 - s * 0.94;
      ctx.save(); if (side < 0) { ctx.translate(px + s / 2, 0); ctx.scale(-1, 1); ctx.translate(-(px + s / 2), 0); } ctx.drawImage(pc, px, py, s, s); ctx.restore();
    } else {
      // establishing shot: the chapter's fighters standing in the scene
      const ids = (C.opts.cast || C.ids).slice(0, 4);
      ids.forEach((id, k) => {
        const f = figure(id, (C.opts.pals && C.opts.pals[id]) || 0, (C.opts.costumes && C.opts.costumes[id]) || 0, k % 2 ? 'introB' : 'introA');
        const fh = h * 0.62, fw = fh * 160 / 220, fx = x0 + w * (0.22 + 0.56 * (ids.length > 1 ? k / (ids.length - 1) : 0.5)) - fw / 2, fy = y1 - fh - h * 0.04;
        ctx.save(); if (k >= ids.length / 2) { ctx.translate(fx + fw / 2, 0); ctx.scale(-1, 1); ctx.translate(-(fx + fw / 2), 0); } ctx.drawImage(f, fx, fy, fw, fh); ctx.restore();
      });
      ctx.fillStyle = 'rgba(8,6,16,0.18)'; ctx.fillRect(x0, y0, w, h);
    }
    ctx.restore();
    poly(ctx, pts); ctx.lineWidth = 5; ctx.strokeStyle = '#f4efe2'; ctx.stroke(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#000'; ctx.stroke();
    }
    // text: caption box for the narrator, speech / shout bubble for fighters
    if (pass !== 0) {
    const fs = clamp(Math.min(w, h * 1.6) * 0.055, 11, 17);
    ctx.font = `800 ${fs}px system-ui, sans-serif`; ctx.textBaseline = 'top';
    if (narr) {
      const maxW = Math.min(w * 0.86, 520), L = wrap(ctx, text, maxW - 18), bh = L.length * fs * 1.22 + 14, bw = Math.min(maxW, Math.max(...L.map((s) => ctx.measureText(s).width)) + 20);
      const bx = x0 + 10 + (pts[0][0] - x0), by = y0 + 10;
      ctx.fillStyle = '#ffe9a0'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = '#1a1208'; L.forEach((s, k) => ctx.fillText(s, bx + 10, by + 7 + k * fs * 1.22));
    } else {
      const shout = e === 'shout', maxW = Math.min(w * (shout ? 0.56 : 0.62), 360), L = wrap(ctx, text, maxW - 26);
      const tw = Math.max(...L.map((s) => ctx.measureText(s).width)), bw = tw + 30, bh = L.length * fs * 1.22 + 22;
      const side2 = side, pad = shout ? 12 + bw * 0.08 : 12, bx = side2 > 0 ? x1 - bw - pad : x0 + pad, by = y0 + (shout ? 16 : 12);
      const tailX = cxp - side2 * w * 0.12, tailY = y0 + h * 0.42;
      ctx.save(); ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2.2;
      if (shout) { // spiky shout balloon
        ctx.beginPath(); const n = 18, ccx = bx + bw / 2, ccy = by + bh / 2; for (let k = 0; k <= n * 2; k++) { const a = k / (n * 2) * 6.283, r = k % 2 ? 1 : 1.1; const x = ccx + Math.cos(a) * bw * 0.52 * r, y = ccy + Math.sin(a) * bh * 0.6 * r; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        ctx.beginPath(); const r = Math.min(18, bh / 2); ctx.moveTo(bx + r, by); ctx.arcTo(bx + bw, by, bx + bw, by + bh, r); ctx.arcTo(bx + bw, by + bh, bx, by + bh, r); ctx.arcTo(bx, by + bh, bx, by, r); ctx.arcTo(bx, by, bx + bw, by, r); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // tail toward the speaker
      const ax = clamp(tailX, bx + 16, bx + bw - 16), ay = by + bh - 2;
      ctx.beginPath(); ctx.moveTo(ax - 9, ay); ctx.lineTo(tailX + (tailX < ax ? -4 : 4), Math.max(ay + 18, tailY)); ctx.lineTo(ax + 9, ay); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(ax - 7.5, ay - 3, 15, 5);
      ctx.restore();
      ctx.fillStyle = '#111'; if (shout) ctx.font = `900 italic ${fs * 1.05}px system-ui, sans-serif`;
      L.forEach((s, k) => ctx.fillText(s, bx + 15, by + 11 + k * fs * 1.22));
      // name tag
      ctx.font = '900 10px system-ui, sans-serif'; const nm = d.name, nw = ctx.measureText(nm).width + 12, nx = side2 > 0 ? x0 + 10 : x1 - nw - 10, ny = y1 - 22;
      ctx.fillStyle = d.forms[0].aura; ctx.fillRect(nx, ny, nw, 15); ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.strokeRect(nx, ny, nw, 15); ctx.fillStyle = '#000'; ctx.fillText(nm, nx + 6, ny + 2.5);
    }
    }
    ctx.restore();
  }
  KF.comic = { run, finish: () => C && finish(), get active() { return !!C; }, portrait, paginate, LAYOUTS, state: () => C && { page: C.pi, shown: C.shown, pages: C.pages.length } };

  // ---------------- boss phases ----------------
  // opts.boss37 = { name, phases: [{ at: 0.66, name, sub, power, defense, form, heal, seals, kiFill }] }
  const GP = KF.Game.prototype;
  const oStep = GP.step;
  GP.step = function () {
    const r = oStep.apply(this, arguments);
    const B = this.opts && this.opts.boss37; if (!B || this.training) return r;
    try { bossStep(this, B); } catch (e) { if (window.__kfErr) window.__kfErr('boss37: ' + (e && e.message)); }
    return r;
  };
  function bossStep(g, B) {
    const S = g._b37 || (g._b37 = { phase: 1, hit: {}, t: 0, intro: 0 }), boss = g.team && g.team[1] && g.team[1][0];
    if (!boss) return;
    if (g.phase === 'fight' && !S.intro) { S.intro = 1; g.setBanner('BOSS BATTLE', 80, '#ff4a6a', B.name || boss.def.name); }
    if (g.phase !== 'fight' || boss.hp <= 0) return;
    S.t++;
    const ratio = boss.hp / (boss.maxHp || 1);
    const busy = !!g.cine || /^(special|super|beam|cine|lv)$/.test(boss.state) || (g.c37 && g.c37.cut); // wait for the boss's own move/cut-in to finish
    B.phases.forEach((ph, k) => {
      if (S.hit[k] || ratio > ph.at || busy) return;
      S.hit[k] = true; S.phase = k + 2;
      g.setBanner(ph.name, 100, ph.color || '#ff5ac8', ph.sub || ('PHASE ' + (k + 2)));
      if (g.c37) g.c37.cut = null; // the phase banner owns the screen: drop any super cut-in under it
      g.flashScreen = Math.max(g.flashScreen, 12); g.shake = Math.max(g.shake, 14); g.camPunch = Math.max(g.camPunch || 0, 0.12); KF.sfx('goldburst'); KF.buzz && KF.buzz(150);
      // (no limitBreak emit: its cut-in would sit under the phase banner)
      if (ph.power) boss.dmgMul = (boss.dmgMul || 1) * ph.power;
      if (ph.defense) boss.defMul = (boss.defMul || 1) * ph.defense;
      if (ph.form != null) { const fi = Math.min(ph.form, boss.def.forms.length - 1); boss.form = fi; g.fx.ring(boss.x, boss.y - 40 * boss.S, boss.kiColor(), 120); }
      if (ph.heal) boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * ph.heal);
      S.kiAt = S.t + 90; S.kiBack = ph.kiFill ? 100 : boss.ki; // ki held at 0 under the phase banner (no super on top of it), then refilled
      boss.inv = Math.max(boss.inv, 30);
      if (KF.scenery) try { KF.scenery.blast(g, boss.x, 1.6); } catch (e) {}
      S.seals = ph.seals || S.seals;
    });
    if (S.kiAt) { if (S.t >= S.kiAt) { S.kiAt = 0; boss.ki = Math.max(boss.ki, S.kiBack || 0); } else boss.ki = 0; }
    // phase hazard: ink seals written under the player every few seconds
    if (S.seals && KF.ROSTER37 && KF.ROSTER37.addSeal && S.t % S.seals === 0) {
      const pl = g.f[0]; if (pl && pl.hp > 0) KF.ROSTER37.addSeal(g, boss, [pl.x + pl.vx * 10], 40, 55, false);
    }
  }
  const oNR = GP.newRound; GP.newRound = function () { if (this._b37) this._b37.intro = 0; return oNR.apply(this, arguments); };
  // phase pill under the boss health bar
  const V = KF.v3, oOv = V.drawOverlay;
  V.drawOverlay = function (g, ctx, vw, vh) {
    oOv.apply(this, arguments);
    const B = g.opts && g.opts.boss37, S = g._b37; if (!B || !S || g.phase === 'intro') return;
    const n = B.phases.length + 1, txt = 'BOSS · PHASE ' + S.phase + '/' + n;
    ctx.save(); ctx.font = '900 10px system-ui, sans-serif'; const w = ctx.measureText(txt).width + 14, x = vw - w - Math.max(12, vw * 0.02), y = 50;
    ctx.fillStyle = S.phase > 1 ? '#ff4a6a' : 'rgba(30,10,30,0.8)'; ctx.fillRect(x, y, w, 15); ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, 15);
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x + 7, y + 8); ctx.restore();
  };

  // ---------------- Story Arc 7: The Frozen Codex ----------------
  if (KF.STORY && !KF.STORY.ARCS.find((a) => a.n === 7)) {
    KF.STORY.ARCS.push({ n: 7, name: 'The Frozen Codex', lead: 'tavi', opensAfter: 1, comic: true, blurb: 'Comic arc: a rune-scribe and a mountain guide chase a book of seals that writes its own villains. Two boss battles. (Opens after Arc 1.)' });
    const BOSS1 = { name: 'INKBOUND TITAN', phases: [{ at: 0.5, name: 'INK FRENZY', sub: 'PHASE 2 · the Codex takes over', power: 1.15, defense: 1.08, form: 1, kiFill: true, seals: 300 }] };
    const BOSS2 = { name: 'THE CODEX AVATAR', phases: [
      { at: 0.66, name: 'INK TIDE', sub: 'PHASE 2 · seals rain down', power: 1.08, defense: 1.08, seals: 200, kiFill: true },
      { at: 0.33, name: 'FINAL CHAPTER', sub: 'PHASE 3 · the Codex writes its ending', power: 1.15, form: 2, heal: 0.08, kiFill: true, seals: 150, color: '#ff3a3a' }] };
    KF.STORY.CH.push(
      { id: '7-1', arc: 7, title: 'Ink on the Snow', stage: 'glacier', comic: true,
        pre: [[N, 'High on the Glacier Pass, a shrine of floating stones has been guarding a book for three hundred years.'],
              ['halden', 'Hey! You! Those stones belong to the mountain shrine. Put them back!'],
              ['tavi', 'They belong to me. I am the shrine. Well. Its warden.', 'smile'],
              ['halden', 'A thief with an excuse. I have heard that one before!', 'angry'],
              ['tavi', 'Stones, wake up. We have a very loud guest.', 'shout']],
        fight: { p: ['tavi'], e: ['halden'], diff: 'easy', song: 'glacier' },
        post: [['halden', '...Okay. Thieves do not usually apologise while they beat you.', 'hurt'],
               ['tavi', 'Sorry. Really. But something stole a page from the Frozen Codex last night.'],
               ['halden', 'A page? The book that keeps the old seals shut?', 'worried'],
               [N, 'Tavi Rune joins your roster. Far below, a page of black ink drifts toward the temple.']] },
      { id: '7-2', arc: 7, title: 'The Missing Page', stage: 'temple', comic: true,
        pre: [['kiro', 'Look at this page! It hums! It glows! I am putting it in my generator!', 'shout'],
              ['halden', 'Kiro. Drop the glowing page. Slowly.'],
              ['kiro', 'Finders keepers! And it says my name on it now. Weird, right?', 'smile'],
              ['halden', 'That is not weird. That is very, very bad!', 'angry']],
        fight: { p: ['halden'], e: ['kiro'], diff: 'normal', pals: [[0], [0]] },
        post: [['kiro', 'Ow... the ink... it was talking to me...', 'hurt'],
               ['tavi', 'The Codex writes a villain for anyone who holds a page. It wanted Kiro.', 'worried'],
               ['halden', 'Then we burn the pages.'], ['tavi', 'Ink does not burn. It moves to someone stronger.'],
               [N, 'Halden Frost joins your roster. On the wastes, something enormous roars in a voice made of paper.']] },
      { id: '7-3', arc: 7, title: 'Inkbound Titan', stage: 'wastes', comic: true, boss: true,
        pre: [[N, 'BOSS BATTLE. The Scorched Wastes. Brakk stands in a storm of black pages, his eyes blank as ink.'],
              ['brakk', 'BRAKK... IS... WRITTEN. BRAKK... ENDS... YOU.', 'shout'],
              ['halden', 'He is twice as big as yesterday.', 'worried'],
              ['tavi', 'Hit him until the ink lets go. When he goes into a frenzy, watch the ground!', 'shout']],
        fight: { p: ['tavi', 'halden'], e: ['brakk'], diff: 'hard', mods: [null, { hpMul: 1.9, power: 1.1, defense: 1.05 }], pals: [[0, 0], [SH]], song: 'boss2', boss37: BOSS1 },
        post: [['brakk', 'Brakk... feels like paper... why is everything so quiet?', 'hurt'],
               ['tavi', 'The page burned out of him. Two more left. One wants a king.', 'worried'],
               ['halden', 'There is only one person in this land who thinks he is a king.']] },
      { id: '7-4', arc: 7, title: 'Thaw', stage: 'citadel', comic: true,
        pre: [['vela', 'You are walking into the Void Citadel with a book of seals. Bold.', 'smile'],
              ['halden', 'Out of the way, Vela. We are in a hurry.'],
              ['vela', 'The last page found Zerath. Prove you can survive him: get past me first.', 'angry']],
        fight: { p: ['halden'], e: ['vela'], diff: 'normal' },
        post: [['vela', 'Fine. You are fast, frost-boy.', 'hurt'],
               ['vela', 'He is not Zerath any more. The Codex wrote itself a body.', 'worried'],
               ['tavi', 'Then I will write the last line.', 'shout']] },
      { id: '7-5', arc: 7, title: 'The Codex Avatar', stage: 'citadel', comic: true, boss: true,
        pre: [[N, 'FINAL BOSS. The Codex Avatar hangs above the Citadel, every page of the book turning at once.'],
              ['zerath', 'I AM EVERY ENDING THAT WAS EVER WRITTEN.', 'shout'],
              ['halden', 'Three phases, Tavi. Like a mountain: the top is the worst part.'],
              ['tavi', 'Then we climb. Stones! Every seal you have!', 'shout']],
        fight: { p: ['tavi', 'halden'], e: ['zerath'], diff: 'hard', mods: [null, { hpMul: 2.3, power: 1.12, defense: 1.08, allForms: true }], pals: [[0, 0], [SH]], song: 'boss2', boss37: BOSS2 },
        post: [['zerath', 'The pages... are quiet... I can hear myself again...', 'hurt'],
               ['tavi', 'Sealed. Every page back in the book.', 'smile'],
               ['halden', 'So. Same time next century?', 'smile'],
               [N, 'ARC 7 COMPLETE. New outfits unlocked for Tavi and Halden.']], ends: 7 },
    );
  }
  // costume unlock for arc-7 clears: the chapter's player team
  const oCheck = P.checkAll;
  P.checkAll = function () {
    oCheck.apply(this, arguments);
    try {
      const d = P.data, dn = d.story.done;
      for (const ch of KF.STORY.CH) if (ch.arc === 7 && dn[ch.id] && ch.fight && ch.fight.p) for (const id of ch.fight.p) if (!P.has('costume', id)) P.grant('costume', id);
      if (dn['7-5'] && !(d.story37 && d.story37.bossHard)) { d.story37 = Object.assign({}, d.story37, { bossHard: 1 }); if (!P.has('form', 'halden:2')) P.grant('form', 'halden:2'); }
    } catch (e) { if (window.__kfErr) window.__kfErr('story37 unlocks: ' + (e && e.message)); }
  };
})();
