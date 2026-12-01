// v3.9.3: (1) compact arc touch cluster hugging the bottom-right corner (+ buttons fade when a fighter is behind them;
// the camera's clear zone follows the smaller cluster), (2) auto quality tiers for low-end phones (render scale, particle caps,
// HD use), (3) per-match HD cut-in warm-up (one recoloured HD hair frame per form, built async before / early in the fight).
// Gameplay, hitboxes and timing are untouched: everything here is drawing, layout or caching.
(function () {
  'use strict';
  const KF = window.KF, S = KF.settings || {};
  if (S.touchLayout == null) S.touchLayout = 0; // 0 = arc (new default), 1 = classic grid (v3.9.2)

  // ---------------- (1) arc touch layout ----------------
  const TP = KF.TouchPad && KF.TouchPad.prototype;
  if (TP) {
    const oLayout = TP.layout, oSync = TP.sync;
    const RING1 = ['K', 'block', 'B'], RING2 = ['D', 'S', 'charge', 'T'];
    TP.layout = function () {
      oLayout.call(this);
      const arc = !this.twoP && (KF.settings.touchLayout | 0) !== 1;
      this.root.classList.toggle('arc393', arc);
      if (!arc) return;
      const vw = this.vw, vh = this.vh, sr = KF.safeRight || 0, badge = Math.max(KF.badgeInset || 0, 58);
      const tz = KF.settings.touchSize || 1, pl = this.players[0]; if (!pl) return;
      const B = KF.clamp(vh * 0.118 * tz, 44, 60), Bm = KF.clamp(B * 1.2, 52, 70), gap = 5;
      const ox = vw - sr - 10 - Bm / 2, oy = vh - badge - Bm / 2 + 4;
      const R1 = Math.max(Bm / 2 + B / 2 + gap, (B + gap) / (2 * Math.sin(Math.PI / 8)));
      const R2 = Math.max(R1 + B + gap - 1, (B + gap) / (2 * Math.sin(Math.PI / 12)));
      const put = (b, x, y, d) => { b.x = x; b.y = y; b.r = d / 2; Object.assign(b.el.style, { left: x - d / 2 + 'px', top: y - d / 2 + 'px', width: d + 'px', height: d + 'px' }); b.el.style.fontSize = Math.round(d * 0.3) + 'px'; };
      const at = (R, deg) => [ox + R * Math.cos(deg * Math.PI / 180), oy + R * Math.sin(deg * Math.PI / 180)];
      let minX = Infinity;
      for (const b of pl.btns) {
        let x, y, d = B;
        if (b.id === 'P') { x = ox; y = oy; d = Bm; }
        else if (RING1.includes(b.id)) [x, y] = at(R1, 180 + 45 * RING1.indexOf(b.id));
        else if (RING2.includes(b.id)) [x, y] = at(R2, 180 + 30 * RING2.indexOf(b.id));
        else if (b.d.team) { d = Math.max(44, Math.round(B * 0.92)); [x, y] = at(R2 + B / 2 + d / 2 + gap, b.d.team === 1 ? 205 : 245); }
        else continue;
        put(b, x, y, d); minX = Math.min(minX, x - d / 2);
      }
      pl.B = B; this.arcGeom = { ox, oy, R1, R2, B, Bm };
      KF.padClearR = minX - 8; // the camera keeps fighters left of the cluster (was the left edge of the 4x2 grid)
    };
    // fade buttons further while a fighter (or the stick) has a fighter behind it; checked every 3rd frame
    TP.sync = function (g) {
      oSync.call(this, g);
      if (!this.root.classList.contains('arc393') || !g || !g.cam || !g.fighterBounds) return;
      if ((this._fc = (this._fc || 0) + 1) % 3) return;
      const cam = g.cam, z = cam.zoomFx || cam.zoom || 1, vw = g.vw || this.vw, vh = g.vh || this.vh;
      let rects = [];
      try { rects = g.fighterBounds().map((q) => ({ l: vw / 2 + (q.l - cam.x) * z, r: vw / 2 + (q.r - cam.x) * z, t: vh / 2 + (q.t - cam.y) * z, b: vh / 2 + (q.b - cam.y) * z })); } catch (e) { return; }
      const hit = (x, y, r) => rects.some((q) => x + r > q.l && x - r < q.r && y + r > q.t && y - r < q.b);
      for (const pl of this.players) {
        for (const b of pl.btns) { const h = hit(b.x, b.y, b.r); if (b._bh !== h) { b._bh = h; b.el.classList.toggle('behind', h); } }
        const s = pl.stick; if (s) { const h = hit(s.cx, s.cy, s.r); if (pl._sbh !== h) { pl._sbh = h; pl.stickEl.classList.toggle('behind', h); } }
      }
    };
  }
  const oSet = KF.onSetting;
  KF.onSetting = (k) => { if (oSet) oSet(k); if (k === 'touchLayout') { try { const pad = KF.debug && KF.debug.pad; if (pad && pad.players.length) pad.layout(); } catch (e) {} } };

  // ---------------- (2) auto quality tiers ----------------
  // tier 0 = as before (v3.1 auto low effects + v3.x render-scale steps down to 1.25x still apply)
  // tier 1: low effects forced, render scale <= 1.5x       tier 2: render scale 1.0x, particle caps ~halved, no HD warm-up, 1x cut-ins
  // tier 3: render scale 0.8x, minimal particles.  Steps down after 2 s under 40 fps (two steps after 1 s under 20 fps; first 2 s of a fight ignored); steps back up after 8 s at >= 57 fps.
  const AQ = KF.aq393 = { tier: 0, low: 0, good: 0, steps: [], prev: [], grace: 0, g: null };
  const CAPS = [null, 1.5, 1.0, 0.8];
  function setTier(t, fps) {
    AQ.tier = t; KF.aqTier = t; AQ.steps.push({ t, fps, at: Math.round(performance.now()) });
    KF.dprFloor = t >= 3 ? 0.8 : t >= 2 ? 1.0 : 1.25;
    if (t >= 1) KF.fxLow = true;
    if (KF.renderCap) {
      const cur = KF.renderCap().cap;
      if (t > AQ.prev.length) { AQ.prev.push(cur); KF.renderCap(Math.min(cur, CAPS[t])); } // stepping down: remember the scale we came from
      else { const back = AQ.prev.pop(); if (back != null) KF.renderCap(Math.max(cur, back)); } // stepping up: restore it
    }
  }
  const oFps = KF.onFps;
  KF.onFps = (fps) => {
    if (oFps) oFps(fps);
    const ui = KF.ui; if (!ui || ui.frozen || KF.settings.fx !== 'auto') return;
    if (ui.game !== AQ.g) { AQ.g = ui.game; AQ.grace = 2; AQ.low = AQ.good = 0; } // ignore the first 2 s of each fight (loading / warm-up hitches)
    if (AQ.grace > 0) { AQ.grace--; return; }
    if (fps < 40) { AQ.low++; AQ.good = 0; } else if (fps >= 57) { AQ.good++; AQ.low = 0; } else { AQ.low = 0; AQ.good = 0; }
    if (fps < 20 && AQ.tier < 3) { setTier(AQ.tier + 1, fps); if (AQ.tier < 3) setTier(AQ.tier + 1, fps); AQ.low = 0; } // very slow: two steps at once
    else if (AQ.low >= 2 && AQ.tier < 3) { setTier(AQ.tier + 1, fps); AQ.low = 0; }
    else if (AQ.good >= 8 && AQ.tier > 0) { setTier(AQ.tier - 1, fps); AQ.good = 0; }
    if (AQ.tier >= 1) KF.fxLow = true; // the v3.1 auto mode may switch low effects off again; tiers keep it on
  };
  KF.aqReset = () => { while (AQ.tier > 0) setTier(AQ.tier - 1, -1); AQ.low = AQ.good = 0; KF.dprFloor = 1.25; };

  // ---------------- (3) per-match HD cut-in warm-up ----------------
  let lastG = null, job = null;
  function warmMatch(g) {
    if (job) job.dead = true;
    if ((KF.aqTier || 0) >= 2 || !KF.hdPreload || !KF.withHD || !KF.drawFighter) return;
    const defs = []; const seen = {};
    const add = (d) => { if (!d) return; const id = d.baseId || d.id; if (seen[id]) return; seen[id] = 1; defs.push(d); };
    for (const f of g.f || []) if (!(f.pal || f.costume)) add(f.def);
    for (const t of ((g.opts && g.opts.teams) || [])) for (const id of (t || [])) if (typeof id === 'string' && KF.fighterById) add(KF.fighterById(id));
    const q = []; for (const d of defs) for (let fi = 0; fi < (d.forms || [0]).length; fi++) q.push([d, fi]); // HD sheets are requested one fighter at a time, below
    const me = job = { dead: false, q, done: 0, t0: performance.now(), ms: 0 };
    const tiny = document.createElement('canvas'); tiny.width = tiny.height = 4; const x = tiny.getContext('2d');
    const pose = (KF.POSES && (KF.POSES.charge || KF.POSES.guard)) || {};
    function step() {
      if (me.dead || KF.ui.game !== g || (KF.aqTier || 0) >= 2) return;
      if (!q.length) { me.ms = Math.round(performance.now() - me.t0); KF.hdWarmInfo = { done: me.done, ms: me.ms }; return; }
      if (g.cine || g.clash || frameMs > 34) return void setTimeout(step, 250); // never during a cinematic or clash, or while frames are slow (low-end phones)
      const [d, fi] = q[0], id = d.baseId || d.id;
      if (!KF.hdReady(id)) { KF.hdPreload(id); if (performance.now() - me.t0 > 20000) { q.shift(); } return void setTimeout(step, 150); }
      q.shift();
      const ff = { def: d, form: fi, pal: 0, costume: 0, cur: Object.assign({}, pose), x: 0, y: 0, facing: 1, flash: 0, t: 40, anim: 40, vx: 0, state: 'charge', hp: 1, maxHp: 1 };
      KF.hdWarmNow = true; try { KF.withHD(() => KF.drawFighter(x, ff)); me.done++; } catch (e) { /* warm-up is best effort */ } finally { KF.hdWarmNow = false; }
      setTimeout(step, 90);
    }
    setTimeout(step, 60);
    KF.hdWarmInfo = { done: 0, queued: q.length };
  }
  let frameMs = 16, lastT = 0;
  (function watch(now) { requestAnimationFrame(watch); if (now && lastT) frameMs = frameMs * 0.8 + Math.min(500, now - lastT) * 0.2; lastT = now || 0; const g = KF.ui && KF.ui.game; if (g && g !== lastG) { lastG = g; try { warmMatch(g); } catch (e) {} } if (!g) lastG = null; })();
  KF.v393 = { warmMatch, setTier };
})();
