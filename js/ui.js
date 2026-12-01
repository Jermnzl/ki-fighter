// Screens, flow and the main loop.
'use strict';
(function () {
  const $ = (s) => document.querySelector(s);
  const cv = $('#cv'), ctx = cv.getContext('2d', { alpha: false });
  const touchRoot = $('#touch');
  const ui = (KF.ui = { screen: 'title', mode: 'cpu', pick: [null, null], picking: 0, stage: 'wastes', game: null, paused: false, cursor: 0, stageIdx: 0 });
  const pad = new KF.TouchPad(touchRoot);
  touchRoot.classList.add('off');
  let dpr = 1, vw = 0, vh = 0, dprCap = 2;

  function viewportSize() {
    const vv = window.visualViewport;
    const w = window.innerWidth || document.documentElement.clientWidth || (vv && vv.width) || 0;
    const h = window.innerHeight || document.documentElement.clientHeight || (vv && vv.height) || 0;
    return { w: Math.round(w), h: Math.round(h) };
  }
  KF.renderCap = (c) => { if (c != null && c !== dprCap) { dprCap = c; resize(); } return { cap: dprCap, dpr }; }; // v3.9.3: auto quality steps
  function resize() {
    const v = viewportSize();
    if (!v.w || !v.h) { setTimeout(resize, 80); return; }
    vw = v.w; vh = v.h;
    dpr = Math.min(dprCap, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(vw * dpr)); cv.height = Math.max(1, Math.round(vh * dpr));
    const cs = getComputedStyle(document.documentElement);
    KF.safeLeft = parseFloat(cs.getPropertyValue('--sl')) || 0; KF.safeRight = parseFloat(cs.getPropertyValue('--sr')) || 0;
    if (pad.players.length) pad.layout();
    if (ui.screen === 'select') sizeSel();
  }
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 200));
  if (window.visualViewport) visualViewport.addEventListener('resize', resize);

  // ---- deed.page badge clearance (badge sits in the bottom-right corner) ----
  function watchBadge() {
    const SEL = 'ship-page-badge,[data-deed-badge],[data-deed-report],a[href*="deed.page/?ref=badge"],a[href*="deed.page/abuse"]';
    const apply = () => {
      let inset = 0; const h = innerHeight;
      document.querySelectorAll(SEL).forEach((el) => { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0 && r.top >= h - 180) inset = Math.max(inset, h - r.top); });
      const v = inset ? Math.ceil(inset + 8) : 0;
      if (v !== KF.badgeInset) { KF.badgeInset = v; document.documentElement.style.setProperty('--badge', Math.max(60, v) + 'px'); if (pad.players.length) pad.layout(); }
    };
    apply(); new MutationObserver(apply).observe(document.documentElement, { childList: true, subtree: true });
    addEventListener('resize', apply); setTimeout(apply, 500); setTimeout(apply, 2000);
  }

  // ---- screen switching ----
  function show(id) {
    for (const s of document.querySelectorAll('.screen')) if (!s.classList.contains('modal')) s.classList.toggle('hidden', s.id !== id);
    ui.screen = id;
    const inGame = id === 'game';
    touchRoot.classList.toggle('off', !inGame);
    document.body.classList.toggle('ingame', inGame);
    $('#pauseBtn').classList.toggle('hidden', !inGame);
    $('#trainBar').classList.toggle('hidden', !(inGame && ui.mode === 'training'));
    if (!(inGame && ui.mode === 'training')) $('#trainList').classList.add('hidden');
    if (KF.onShow) try { KF.onShow(id); } catch (err) { window.__kfErr && window.__kfErr(err && (err.stack || err.message)); }
    if (id === 'title') { try { drawTitleArt(); } catch (err) { if (window.__kfErr) window.__kfErr(err && (err.stack || err.message) || err); } }
  }
  function modal(id, on) { $('#' + id).classList.toggle('hidden', !on); }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    KF.snd.unlock();
    const go = b.dataset.go, act = b.dataset.act;
    if (go) {
      KF.sfx(go === 'back' || go === 'title' ? 'back' : 'select');
      if (go === 'cpu' || go === '2p' || go === 'training') { ui.mode = go; ui.lastCfg = null; startSelect(); tryFullscreen(); }
      else if (go === 'howto') { fillKeys(); $('#howCombos').innerHTML = comboListHTML(null); show('howto'); }
      else if (go === 'settings') { syncSettings(); show('settings'); }
      else if (go === 'title') show('title');
      else if (KF.screens && KF.screens.go(go)) tryFullscreen();
      else if (go === 'back') back();
    }
    if (act) { KF.sfx('select'); doAct(act); }
  });
  function back() {
    if (ui.screen === 'select') selBack();
    else if (ui.screen === 'stage') { const S = ui.sel; S.cur = S.sides.length - 1; S.teams[S.cur].pop(); S.pals[S.cur].pop(); show('select'); renderSel(); }
  }
  function doAct(a) {
    if (a === 'resume') setPause(false);
    if (a === 'restart' || a === 'rematch') { modal('pause', false); modal('result', false); startGame(); }
    if (a === 'chars') { endGame(); if (ui.lastCfg && ui.lastCfg.exitTo) { ui.lastCfg.exitTo(); } else startSelect(); }
    if (a === 'menu') { endGame(); if (ui.lastCfg && ui.lastCfg.onQuit) try { ui.lastCfg.onQuit(); } catch (e) {} show('title'); }
  }
  function isStandalone() {
    try {
      return !!(navigator.standalone || (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: minimal-ui)').matches)));
    } catch (err) { return false; }
  }
  function tryFullscreen() {
    if (isStandalone()) return;
    const el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen || !matchMedia('(pointer: coarse)').matches) return;
    const go = () => {
      const lock = () => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (err) {} };
      const p = el.requestFullscreen({ navigationUI: 'hide' });
      if (p && p.then) p.then(lock).catch(() => {});
    };
    try { go(); } catch (err) {}
  }

  // ---- title art ----
  function drawTitleArt(tm) {
    const c = $('#titleArt'); if (!c) return;
    const vs = viewportSize(), w = vs.w || 320, h = vs.h || 180, d = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    const W = Math.max(1, Math.round(w * d)), H = Math.max(1, Math.round(h * d));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d'); if (!g) return;
    g.setTransform(d, 0, 0, d, 0, 0);
    const t = tm || 14;
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#2a0a1e'); grd.addColorStop(1, '#0c0612'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // slowly turning speed lines
    g.strokeStyle = 'rgba(255,60,80,0.12)'; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28 + t * 0.0016; g.moveTo(w * 0.27, h * 0.6); g.lineTo(w * 0.27 + Math.cos(a) * w, h * 0.6 + Math.sin(a) * w); }
    g.stroke();
    const k = KF.ROSTER[0], zoom = h / 120;
    // rival silhouettes: spread behind the hero, never under the menu
    const box = document.querySelector('#title .title-box');
    const menuL = box && box.getBoundingClientRect().width ? box.getBoundingClientRect().left : w * 0.55;
    const others = KF.ROSTER.slice(1), n = others.length;
    const x0 = w * 0.03, x1 = Math.max(x0 + 40, menuL - 34);
    others.forEach((d2, i) => {
      const ff = { def: d2, form: 0, cur: Object.assign({}, KF.POSES.guard), x: 0, y: 0, facing: i < n / 2 ? 1 : -1, flash: 0, t: 10, vx: 0 };
      const x = n > 1 ? x0 + (x1 - x0) * i / (n - 1) : x1, far = Math.abs(i - (n - 1) / 2) / Math.max(1, (n - 1) / 2);
      g.save(); g.globalAlpha = 0.22 + 0.12 * (1 - far); g.translate(x, h * (0.9 - 0.06 * (1 - far))); g.scale(zoom * 0.36, zoom * 0.36); KF.drawFighter(g, ff); g.restore();
    });
    const f = { def: k, form: 0, cur: Object.assign({}, KF.POSES.charge), x: 0, y: 0, facing: 1, flash: 0, t, anim: t, vx: 0 };
    f.cur.hy += Math.sin(t * 0.09) * 0.6;
    g.save(); g.translate(w * 0.27, h * 0.95); g.scale(zoom, zoom);
    KF.drawAura(g, f, '#ff2b3c', 1.15);
    KF.drawFighter(g, f);
    g.restore();
    // drifting embers
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) { const ph = (t * (0.6 + (i % 5) * 0.15) + i * 97) % (h + 40), x = (i * 173 + Math.sin(t * 0.02 + i) * 30) % w, y = h + 20 - ph; g.fillStyle = `rgba(255,${120 + (i % 3) * 40},80,${0.25 + 0.35 * Math.sin(t * 0.08 + i) ** 2})`; g.fillRect(x, y, 2, 2); }
    g.globalCompositeOperation = 'source-over';
  }
  KF.drawTitleArt = drawTitleArt;

  // ---- character select (teams of 1 or 3, palettes, locked fighters) ----
  const selCanvas = $('#selCanvas'), sctx = selCanvas.getContext('2d');
  const PG = () => KF.progress;
  function defaultSel(mode) {
    const n = ui.teamSize || 1;
    const sides = mode === '2p' ? [{ label: 'PLAYER 1', size: n }, { label: 'PLAYER 2', size: n }]
      : mode === 'training' ? [{ label: 'YOUR FIGHTER', size: n }, { label: 'TRAINING DUMMY', size: 1 }]
      : [{ label: 'YOUR TEAM', size: n }, { label: 'OPPONENT', size: n, cpu: true }];
    return { sides, teamChip: true, diff: mode === 'cpu', stage: true, back: 'title',
      onDone(teams, pals) { ui.pendingCfg = { mode, teams, pals }; showStages(); } };
  }
  function startSelect(opts) {
    ui.sel = Object.assign({ cur: 0, teams: [[], []], pals: [[], []] }, opts || defaultSel(ui.mode));
    ui.palIdx = 0; ui.cursor = Math.max(0, KF.ROSTER.findIndex((d) => PG().fighterUnlocked(d.id)));
    show('select');
    try { buildRoster(); } catch (err) { if (window.__kfErr) window.__kfErr(err && (err.stack || err.message) || err); }
    try { sizeSel(); renderSel(); } catch (err) { if (window.__kfErr) window.__kfErr(err && (err.stack || err.message) || err); }
  }
  ui.startSelect = startSelect;
  function buildRoster() {
    const r = $('#roster'); r.innerHTML = '';
    (KF.ROSTER || []).forEach((d, i) => {
      const b = document.createElement('button'); b.className = 'card'; b.dataset.i = i;
      const locked = !PG().fighterUnlocked(d.id);
      if (locked) b.classList.add('locked');
      try {
        const pc = KF.renderPortrait(d, 0, 80, 84, { zoom: 2.3, footY: (32 + 56.4 * (d.scale || 1) * 2.3) / 84, dx: -8 * (d.scale || 1) });
        b.appendChild(pc);
      } catch (err) {
        if (window.__kfErr) window.__kfErr('roster ' + (d && d.id) + ': ' + (err && (err.stack || err.message) || err));
      }
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = locked ? '🔒 ' + d.name : d.name; b.appendChild(nm);
      b.addEventListener('click', () => { if (ui.cursor === i) confirmPick(); else { ui.cursor = i; ui.palIdx = 0; renderSel(); KF.sfx('select'); } });
      r.appendChild(b);
    });
    const dc = $('#diff'); dc.innerHTML = '';
    if (ui.sel.diff) ['easy', 'normal', 'hard', 'legend'].forEach((lv) => {
      const b = document.createElement('button'); b.textContent = lv; b.className = KF.settings.difficulty === lv ? 'on' : '';
      b.addEventListener('click', (e) => { e.stopPropagation(); KF.settings.difficulty = lv; KF.saveSettings(); buildRoster(); renderSel(); });
      dc.appendChild(b);
    });
    const tc = $('#teamChip'); tc.innerHTML = '';
    if (ui.sel.teamChip) [1, 3].forEach((n) => {
      const b = document.createElement('button'); b.textContent = n === 1 ? '1 v 1' : '3 v 3'; b.className = (ui.teamSize || 1) === n ? 'on' : '';
      b.addEventListener('click', (e) => { e.stopPropagation(); ui.teamSize = n; KF.sfx('select'); const o = ui.sel; startSelect(o.rebuild ? o.rebuild() : defaultSel(ui.mode)); });
      tc.appendChild(b);
    });
  }
  function sizeSel() {
    if (!selCanvas) return;
    const r = selCanvas.getBoundingClientRect();
    let w = r.width, h = r.height;
    if (!w || !h) {
      const p = selCanvas.parentElement && selCanvas.parentElement.getBoundingClientRect();
      const vs = viewportSize();
      w = (p && p.width) || Math.max(120, vs.w * 0.34);
      h = (p && p.height) || Math.max(160, vs.h - 90);
      setTimeout(sizeSel, 60);
    }
    const d = Math.min(3, devicePixelRatio || 1); // v3.9.2: was capped at 2 (blurry on 3x phones)
    const nw = Math.max(1, Math.round(w * d)), nh = Math.max(1, Math.round(h * d));
    if (selCanvas.width !== nw) selCanvas.width = nw;
    if (selCanvas.height !== nh) selCanvas.height = nh;
  }
  function palList(id) { return KF.PALETTES.map((n, i) => i).filter((i) => PG().palUnlocked(id, i)); }
  function renderSel() {
    const d = KF.ROSTER[ui.cursor], S = ui.sel, side = S.sides[S.cur], n = S.teams[S.cur].length;
    const locked = !PG().fighterUnlocked(d.id);
    $('#selTitle').textContent = side.label + (side.size > 1 ? `  ${n + 1}/${side.size}` : '');
    $('#selName').textContent = d.name; $('#selSub').textContent = d.title;
    $('#selDesc').textContent = locked ? '🔒 LOCKED: ' + (PG().HOW['fighter:' + d.id] || 'Keep playing to unlock') : d.desc + (d.assist ? `  Assist: ${d.assist.name}.` : '');
    const st = $('#selStats'); st.innerHTML = '';
    for (const k of ['power', 'speed', 'ki', 'defense']) st.insertAdjacentHTML('beforeend', `<span>${k.toUpperCase()}</span><span class="stat-bar">${[1, 2, 3, 4, 5].map((q) => `<i class="${q <= d.stats[k] ? 'on' : ''}"></i>`).join('')}</span>`);
    $('#selForms').innerHTML = d.forms.map((f, i) => PG().formUnlocked(d.id, i) ? `<span style="color:${f.aura};border-color:${f.aura}">${f.name}</span>` : `<span class="lk">🔒 ${f.name}</span>`).join('');
    document.querySelectorAll('.card').forEach((c, i) => {
      c.classList.toggle('on', i === ui.cursor);
      const id = KF.ROSTER[i].id, mine = S.teams[S.cur].indexOf(id) >= 0, other = S.cur > 0 && S.teams[0].indexOf(id) >= 0;
      c.classList.toggle('taken', mine || other); c.dataset.tag = mine ? 'PICKED' : 'P1';
    });
    $('#selOk').textContent = locked ? 'LOCKED' : (n + 1 < side.size || S.cur + 1 < S.sides.length) ? 'SELECT' : 'CONFIRM';
    $('#selOk').classList.toggle('dim', locked);
    const pl = palList(d.id); if (pl.indexOf(ui.palIdx) < 0) ui.palIdx = 0;
    $('#palBtn').textContent = '🎨 ' + KF.PALETTES[ui.palIdx] + (pl.length > 1 ? ` (${pl.indexOf(ui.palIdx) + 1}/${pl.length})` : '');
    $('#palBtn').classList.toggle('hidden', locked || pl.length < 2);
    // v3.7 outfit picker: classic / alternate outfit (unlockable); remembers the last outfit picked per fighter
    { const has = !!(KF.COSTUMES && KF.COSTUMES[d.id]), cu = has && PG().costumeUnlocked && PG().costumeUnlocked(d.id);
      if (ui.costFor !== d.id) { ui.costFor = d.id; ui.costIdx = PG().costumePref ? PG().costumePref(d.id) : 0; }
      if (!cu) ui.costIdx = 0;
      const cb = $('#costBtn'); if (cb) { cb.textContent = cu ? '👕 ' + (ui.costIdx ? KF.COSTUMES[d.id].name : 'Classic') : '🔒 Outfit'; cb.classList.toggle('hidden', locked || !has); cb.classList.toggle('dim', !cu); } }
    // slots
    const sl = $('#selSlots'); sl.innerHTML = '';
    S.sides.forEach((sd, si) => {
      const g = document.createElement('div'); g.className = 'slotgrp' + (si === S.cur ? ' cur' : '');
      g.insertAdjacentHTML('beforeend', `<em>${sd.label.split(' ')[0] === 'YOUR' ? 'YOU' : sd.label.split(' ')[0]}</em>`);
      for (let k = 0; k < sd.size; k++) {
        const id = S.teams[si][k], c = document.createElement('canvas'); c.width = c.height = 64; c.className = 'slot';
        if (id) { try { c.getContext('2d').drawImage(KF.v3.icon(KF.fighterById(id), S.pals[si][k] || 0, 0), 0, 0, 64, 64); } catch (e) {} } else c.classList.add('empty');
        g.appendChild(c);
      }
      sl.appendChild(g);
    });
    ui.previewForm = 0; ui.previewT = 0;
  }
  function confirmPick() {
    const S = ui.sel, d = KF.ROSTER[ui.cursor];
    if (!PG().fighterUnlocked(d.id)) { KF.sfx('back'); PG().toast('LOCKED', PG().HOW['fighter:' + d.id] || 'Keep playing to unlock'); return; }
    if (S.teams[S.cur].indexOf(d.id) >= 0) { KF.sfx('back'); PG().toast('Already on this team', 'Pick someone else'); return; }
    KF.sfx('announce');
    S.teams[S.cur].push(d.id); S.pals[S.cur].push(ui.palIdx || 0);
    if (PG().setCostumePref && KF.COSTUMES && KF.COSTUMES[d.id] && PG().costumeUnlocked(d.id)) PG().setCostumePref(d.id, ui.costIdx || 0);
    if (S.teams[S.cur].length >= S.sides[S.cur].size) {
      S.cur++;
      if (S.cur >= S.sides.length) { S.cur = S.sides.length - 1; S.onDone(S.teams.slice(0, S.sides.length), S.pals.slice(0, S.sides.length)); return; }
    }
    ui.palIdx = 0;
    const free = KF.ROSTER.findIndex((r, i) => i > ui.cursor && PG().fighterUnlocked(r.id) && S.teams[S.cur].indexOf(r.id) < 0);
    ui.cursor = free >= 0 ? free : Math.max(0, KF.ROSTER.findIndex((r) => PG().fighterUnlocked(r.id) && S.teams[S.cur].indexOf(r.id) < 0));
    renderSel();
  }
  function selBack() {
    const S = ui.sel;
    if (S.teams[S.cur].length) { S.teams[S.cur].pop(); S.pals[S.cur].pop(); renderSel(); return; }
    if (S.cur > 0) { S.cur--; S.teams[S.cur].pop(); S.pals[S.cur].pop(); renderSel(); return; }
    if (S.onBack) S.onBack(); else show(S.back || 'title');
  }
  $('#selOk').addEventListener('click', confirmPick);
  $('#palBtn').addEventListener('click', () => { const d = KF.ROSTER[ui.cursor], pl = palList(d.id); ui.palIdx = pl[(pl.indexOf(ui.palIdx) + 1) % pl.length]; KF.sfx('select'); const pt = ui.previewT, pf = ui.previewForm; renderSel(); ui.previewT = pt; ui.previewForm = pf; });
  if ($('#costBtn')) $('#costBtn').addEventListener('click', () => {
    const d = KF.ROSTER[ui.cursor];
    if (!PG().costumeUnlocked(d.id)) { KF.sfx('back'); PG().toast('OUTFIT LOCKED', PG().HOW['costume:' + d.id] || 'Keep playing to unlock'); return; }
    ui.costIdx = ui.costIdx ? 0 : 1; ui.costFor = d.id; KF.sfx('select'); const pt = ui.previewT, pf = ui.previewForm; renderSel(); ui.previewT = pt; ui.previewForm = pf;
  });
  $('#randBtn').addEventListener('click', () => {
    const S = ui.sel, ok = KF.ROSTER.map((r, i) => i).filter((i) => PG().fighterUnlocked(KF.ROSTER[i].id) && S.teams[S.cur].indexOf(KF.ROSTER[i].id) < 0);
    if (!ok.length) return; ui.cursor = ok[(Math.random() * ok.length) | 0]; const pl = palList(KF.ROSTER[ui.cursor].id); ui.palIdx = pl[(Math.random() * pl.length) | 0]; confirmPick();
  });
  function drawSelPreview(t) {
    if (!selCanvas.width) return;
    const w = selCanvas.width, h = selCanvas.height, d = KF.ROSTER[ui.cursor];
    sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, w, h);
    ui.previewT++;
    if (ui.previewT % 150 === 0) ui.previewForm = ui.previewForm + 1;
    const z = Math.min(h / 108, w / 70);
    const okForms = d.forms.map((q, i) => i).filter((i) => KF.progress.formUnlocked(d.id, i));
    const fi = okForms[ui.previewForm % okForms.length] || 0;
    const locked = !KF.progress.fighterUnlocked(d.id);
    const f = { def: d, form: fi, pal: ui.palIdx || 0, costume: ui.costIdx || 0, cur: Object.assign({}, KF.POSES.guard), x: 0, y: 0, facing: ui.sel && ui.sel.cur === 1 ? -1 : 1, flash: locked ? 1 : 0, t, vx: 0 };
    f.cur.hy += Math.sin(t * 0.08) * 0.6;
    sctx.translate(w / 2, h * 0.9); sctx.scale(z / d.scale, z / d.scale);
    try {
      sctx.fillStyle = 'rgba(0,0,0,0.35)'; sctx.beginPath(); sctx.ellipse(0, 1, 22, 4, 0, 0, 6.3); sctx.fill();
    } catch (err) { /* shadow is optional */ }
    try {
      const aura = d.forms && d.forms[f.form] && d.forms[f.form].aura;
      if (aura && !locked) KF.drawAura(sctx, f, aura, f.form ? 0.9 : 0.55);
      if (locked) sctx.globalAlpha = 0.35;
      if (KF.withHD) { KF.hdPreload && KF.hdPreload(d.id); KF.withHD(() => KF.drawFighter(sctx, f)); } else KF.drawFighter(sctx, f); // v3.9.2: HD frames
      sctx.globalAlpha = 1;
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      const form = d.forms && d.forms[f.form];
      if (form) {
        sctx.font = '900 ' + Math.round(h * 0.05) + 'px system-ui'; sctx.fillStyle = form.aura; sctx.textAlign = 'center';
        sctx.fillText(form.name, w / 2, h * 0.97);
      }
    } catch (err) {
      if (!drawSelPreview._said && window.__kfErr) { drawSelPreview._said = true; window.__kfErr('select preview: ' + (err && (err.stack || err.message) || err)); }
    }
  }

  // ---- stage select ----
  function showStages() {
    show('stage');
    const s = $('#stages'); s.innerHTML = '';
    KF.STAGES.forEach((st, i) => {
      const lk = !KF.progress.stageUnlocked(st.id);
      if (lk && ui.stageIdx === i) ui.stageIdx = 0;
      const b = document.createElement('button'); b.className = 'stagecard' + (i === ui.stageIdx ? ' on' : '') + (lk ? ' locked' : '');
      const c = document.createElement('canvas'); c.width = 320; c.height = 180;
      b.appendChild(c); b.insertAdjacentHTML('beforeend', `<div><b>${lk ? '🔒 ' : ''}${st.name}</b><span>${lk ? KF.progress.HOW['stage:' + st.id] : st.desc}</span></div>`);
      b.addEventListener('click', () => { if (lk) { KF.sfx('back'); KF.progress.toast('LOCKED', KF.progress.HOW['stage:' + st.id]); return; } ui.stageIdx = i; document.querySelectorAll('.stagecard').forEach((x, j) => x.classList.toggle('on', j === i)); KF.sfx('select'); });
      s.appendChild(b);
      setTimeout(() => { const stg = KF.buildStage(st.id, 0.5); const g = c.getContext('2d'); KF.drawStage(g, stg, { x: 0, y: -90, zoom: 0.62, groundY: -90 }, 320, 180, 0); }, 30 * i);
    });
  }
  $('#fightBtn').addEventListener('click', () => { KF.sfx('announce'); const c = ui.pendingCfg; if (c) { c.stage = KF.STAGES[ui.stageIdx].id; startGame(Object.assign({}, c)); } else startGame(); });

  // ---- game ----
  // cfg: { mode, teams: [[ids],[ids]], pals, stage, difficulty, mods, rounds, time, objective, ... } (v3 modes pass one)
  function startGame(cfg) {
    endGame(true);
    if (!cfg) cfg = ui.lastCfg || { mode: ui.mode, teams: [[ui.pick[0]], [ui.pick[1]]], stage: KF.STAGES[ui.stageIdx].id };
    if (cfg.teams && (cfg.teams[0].length > 1 || cfg.teams[1].length > 1) && !cfg.time) cfg = Object.assign({}, cfg, { time: Math.max(150, KF.settings.time || 99) });
    ui.lastCfg = cfg; ui.mode = cfg.mode || ui.mode;
    const two = ui.mode === '2p';
    const tr = ui.mode === 'training' || cfg.training;
    const diff = cfg.difficulty || KF.settings.difficulty;
    const i1 = new KF.Input(), i2 = two ? new KF.Input() : tr ? new KF.Dummy() : new KF.AI(diff);
    if (cfg.cpuP1) { ui.inputs = [new KF.AI(cfg.cpuP1), i2]; }
    i1.logOn = tr;
    let inputs = cfg.cpuP1 ? [ui.inputs[0], i2] : [i1, i2];
    if (cfg.replay && KF.replay) inputs = KF.replay.inputs(cfg); // v3.3: replays drive both sides from the recording
    ui.inputs = inputs;
    const ctl = cfg.replay ? [new KF.Input(), new KF.Input()] : inputs; ui.ctl = ctl;
    KF.keyboard.attach([ctl[0], two ? ctl[1] : null], !two);
    const team = cfg.teams && (cfg.teams[0].length > 1 || cfg.teams[1].length > 1);
    pad.setup(two ? ctl : [ctl[0]], two, team);
    ui.game = new KF.Game(Object.assign({}, cfg, { inputs, mode: ui.mode, difficulty: diff, stage: cfg.stage || KF.STAGES[ui.stageIdx].id, training: tr }));
    if (!cfg.replay) try { KF.progress.attach(ui.game, cfg); } catch (err) { window.__kfErr && window.__kfErr(err && (err.stack || err.message)); }
    ui.game.onWish = (side) => { if (cfg.replay || !ui.game.opts.inputs[side].isHuman) return; pad.releaseAll(); modal('wishBox', true); ui.wishSide = side; };
    if (KF.onGameStart) try { KF.onGameStart(ui.game, cfg); } catch (err) { window.__kfErr && window.__kfErr(err && (err.stack || err.message)); }
    const gNow = ui.game;
    ui.game.onMatchEnd = (r) => setTimeout(() => { if (ui.game !== gNow) return; cfg.onEnd ? cfg.onEnd(r, gNow) : showResult(r); }, 900);
    if (tr) { ui.game.dummyMode = ui.trDummy || 'stand'; ui.game.infiniteKi = !!ui.trKi; syncTrain(); $('#trainList').innerHTML = comboListHTML(KF.fighterById(cfg.teams[0][0])); }
    ui.paused = false;
    show('game');
    acc = 0; last = performance.now();
  }
  ui.startGame = startGame;
  function endGame(keep) { ui.game = null; pad.releaseAll(); modal('pause', false); modal('result', false); modal('wishBox', false); }
  document.querySelectorAll('[data-wish]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const g = ui.game; modal('wishBox', false); if (g && g.wish) { KF.sfx('transform'); KF.v3.grantWish(g, ui.wishSide || 0, b.dataset.wish); } last = performance.now(); }));
  function setPause(on) {
    if (!ui.game) return;
    ui.paused = on; modal('pause', on); syncSettings();
    if (on) pad.releaseAll();
    last = performance.now();
  }
  $('#pauseBtn').addEventListener('click', (e) => { e.stopPropagation(); setPause(true); });
  $('#pauseBtn').addEventListener('pointerdown', (e) => e.stopPropagation());
  addEventListener('keydown', (e) => { if ((e.code === 'Escape' || e.code === 'KeyP') && ui.screen === 'game') setPause(!ui.paused); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && ui.game && ui.game.phase !== 'over') setPause(true); });
  // extra: { title, sub, quote, gain (html), buttons: [{ label, big, fn }] }
  function showResult(r, extra) {
    if (!ui.game) return;
    extra = extra || {};
    const g = ui.game, w = r.winner;
    let gain = extra.gain;
    if (gain === undefined) {
      const won = !!(w && w.side === 0);
      const res = ui.mode === '2p' ? null : KF.progress.matchEnd(g, won);
      gain = res && res.xp ? `+${res.xp} XP · +${res.crystals} 💎` : '';
    }
    const title = extra.title || (!w ? 'DRAW' : ui.mode !== '2p' ? (w.side === 0 ? 'YOU WIN!' : 'YOU LOSE') : (w.side === 0 ? 'PLAYER 1 WINS' : 'PLAYER 2 WINS'));
    $('#resTitle').textContent = title;
    $('#resSub').textContent = extra.sub || (w ? `${w.def.name}, ${w.def.title}` : 'Nobody wins this time');
    const loser = w && g.f[1 - w.side];
    $('#resQuote').textContent = extra.quote !== undefined ? extra.quote : (w ? '“' + KF.winQuote(w.def, loser && loser.def, g.time) + '”' : '');
    $('#resGain').innerHTML = gain || '';
    const bx = $('#resBtns');
    if (extra.buttons) {
      bx.innerHTML = '';
      extra.buttons.forEach((b) => { const el = document.createElement('button'); el.textContent = b.label; if (b.big) el.className = 'big'; el.addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('select'); modal('result', false); b.fn(); }); bx.appendChild(el); });
    } else bx.innerHTML = '<button data-act="rematch" class="big">Rematch</button><button data-act="chars">Character select</button><button data-act="menu">Main menu</button>';
    const c = $('#resCanvas'), d = Math.min(2, devicePixelRatio || 1); c.width = 170 * d; c.height = 200 * d;
    const gx = c.getContext('2d'); gx.scale(d, d);
    if (w) { const f = { def: w.def, form: w.form, pal: w.pal || 0, cur: Object.assign({}, KF.POSES.win), x: 0, y: 0, facing: 1, flash: 0, t: 10, vx: 0 }; gx.translate(85, 190); gx.scale(2.1 / w.def.scale, 2.1 / w.def.scale); KF.drawAura(gx, f, w.kiColor(), 0.9); KF.drawFighter(gx, f); }
    if (KF.onResult) try { KF.onResult(r, g, extra); } catch (err) { window.__kfErr && window.__kfErr(err && (err.stack || err.message)); }
    modal('result', true);
  }
  ui.showResult = showResult; ui.show = show; ui.pad = pad; ui.syncSettings = () => syncSettings(); ui.modal = modal; ui.endGame = endGame; ui.tryFullscreen = tryFullscreen; ui.setPause = (on) => setPause(on);
  ui.drawSel = () => renderSel();

  // ---- training ----
  const DUMMIES = ['stand', 'block', 'jump', 'cpu'];
  function syncTrain() { $('#trDummy').textContent = (ui.trDummy || 'stand').toUpperCase(); $('#trKi').textContent = ui.trKi ? 'ON' : 'OFF'; }
  document.querySelectorAll('#trainBar button').forEach((b) => {
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => {
      e.stopPropagation(); const g = ui.game; if (!g) return; KF.sfx('select');
      const a = b.dataset.tr;
      if (a === 'dummy') { ui.trDummy = DUMMIES[(DUMMIES.indexOf(ui.trDummy || 'stand') + 1) % DUMMIES.length]; g.dummyMode = ui.trDummy; g.f[1].input.clear(); }
      if (a === 'ki') { ui.trKi = !ui.trKi; g.infiniteKi = ui.trKi; }
      if (a === 'list') $('#trainList').classList.toggle('hidden');
      if (a === 'reset') g.resetPositions();
      syncTrain();
    });
  });
  $('#trainList').addEventListener('pointerdown', (e) => e.stopPropagation());
  $('#trainList').addEventListener('click', () => $('#trainList').classList.add('hidden'));
  function stepsHTML(steps) {
    return '<div class="steps">' + steps.map((s) => { const k = s.replace(/^[↓→←↑]+\+?/, '').replace(/ .*/, ''); const cls = k === 'DASH' || k === 'BLK+DASH' ? 'D' : k.startsWith('BLK') ? 'BLK' : k; return `<i class="${cls}">${s}</i>`; }).join('') + '</div>';
  }
  function comboListHTML(def) {
    let h = KF.v34 ? KF.v34.levelListHTML(def) : '';
    const sigs = def ? [def] : KF.ROSTER;
    for (const d of sigs) h += `<div class="route sig"><b>${d.name}: ${d.signature.name}</b>${stepsHTML(d.signature.steps)}<div class="note">${d.signature.note}${d.superName ? ' Super: ' + d.superName + '.' : ''}</div></div>`;
    for (const r of KF.ROUTES) h += `<div class="route"><b>${r.name}</b>${stepsHTML(r.steps)}<div class="note">${r.note}</div></div>`;
    return h;
  }
  KF.comboListHTML = comboListHTML;

  // ---- settings ----
  function syncSettings() {
    document.querySelectorAll('[data-set]').forEach((el) => { el.checked = !!KF.settings[el.dataset.set]; });
    document.querySelectorAll('[data-vol]').forEach((el) => { el.value = Math.round((KF.settings[el.dataset.vol] != null ? KF.settings[el.dataset.vol] : 0.8) * 100); });
    document.querySelectorAll('[data-chips]').forEach((el) => {
      const key = el.dataset.chips; el.innerHTML = '';
      for (const o of el.dataset.opts.split(',')) {
        const b = document.createElement('button'); const labs = el.dataset.labels ? el.dataset.labels.split(',') : null; b.textContent = labs ? labs[el.dataset.opts.split(',').indexOf(o)] : key === 'rounds' ? o : key === 'time' ? o + 's' : o; b.className = String(KF.settings[key]) === o ? 'on' : '';
        b.addEventListener('click', (e) => { e.stopPropagation(); KF.settings[key] = key === 'difficulty' || key === 'fx' ? o : +o; KF.saveSettings(); if (key === 'fx' && KF.polish) KF.polish.setQuality(o); if (KF.onSetting) KF.onSetting(key); syncSettings(); KF.sfx('select'); });
        el.appendChild(b);
      }
    });
    $('#fps').classList.toggle('hidden', !KF.settings.fps || ui.screen !== 'game');
  }
  document.addEventListener('change', (e) => { const k = e.target.dataset && e.target.dataset.set; if (k) { KF.settings[k] = e.target.checked; KF.saveSettings(); syncSettings(); if (KF.audio) KF.audio.applyVolume(); if (k === 'music' && KF.music) { if (e.target.checked) KF.music.play(KF.audio.wantSong || 'menu', true); else KF.music.stop(); } } });
  document.addEventListener('input', (e) => { const k = e.target.dataset && e.target.dataset.vol; if (k) { KF.settings[k] = +e.target.value / 100; KF.saveSettings(); if (KF.audio) KF.audio.applyVolume(); } });
  document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.vol) KF.sfx('hit', 'M'); });
  function fillKeys() {
    const names = { up: 'Up / jump / fly', down: 'Down / land', left: 'Left', right: 'Right', P: 'Punch', K: 'Kick', B: 'Ki blast', S: 'Special beam', charge: 'Charge ki (hold)', block: 'Block (hold)', D: 'Dash (+Block = vanish)', T: 'Power up' };
    const nice = (c) => c.replace(/^Key/, '').replace(/^Digit/, '').replace('Numpad', 'Num ').replace('ShiftLeft', 'L-Shift').replace('ShiftRight', 'R-Shift').replace('Arrow', '');
    let h = '<tr><th></th><th>Player 1</th><th>Player 2</th></tr>';
    for (const k in names) h += `<tr><td>${names[k]}</td><td><kbd>${nice(KF.KEYMAPS[0][k][0])}</kbd></td><td><kbd>${nice(KF.KEYMAPS[1][k][0])}</kbd></td></tr>`;
    $('#keyTable').innerHTML = h + '<tr><td>Pause</td><td colspan=2><kbd>Esc</kbd> or <kbd>P</kbd></td></tr>';
  }

  // ---- main loop ----
  let last = performance.now(), acc = 0, frames = 0, fpsT = 0, slowFrames = 0;
  const STEP = 1000 / 60;
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = now - last; last = now;
    const realDt = dt <= 1000 ? dt : STEP; // v4.0: the fps meter counts real frame time (slow 250-1000 ms frames used to read as 60 fps, so auto quality never stepped down); >1 s gaps = tab hidden
    if (dt > 250) dt = STEP;
    frames++; fpsT += realDt;
    if (fpsT >= 1000) {
      const fps = Math.round(frames * 1000 / fpsT);
      if (KF.settings.fps) $('#fps').textContent = fps + ' fps @' + dpr.toFixed(1) + 'x';
      // adaptive resolution: drop render scale if the phone struggles
      if (ui.screen === 'game' && !ui.paused) { if (fps < 50) slowFrames++; else slowFrames = 0; if (slowFrames >= 3 && dprCap > (KF.dprFloor || 1.25)) { dprCap = Math.max(KF.dprFloor || 1.25, dprCap - 0.35); resize(); slowFrames = 0; } if (KF.onFps) KF.onFps(fps); }
      frames = 0; fpsT = 0;
    }
    if (ui.screen === 'select') { try { drawSelPreview(now / 16.7); } catch (err) { if (!loop._selErr && window.__kfErr) { loop._selErr = true; window.__kfErr(err && (err.stack || err.message) || err); } } }
    const g = ui.game;
    if (ui.screen !== 'game' || !g) return;
    if (!ui.paused && !ui.frozen) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 4) { g.step(); acc -= STEP; n++; }
      if (n === 4) acc = 0;
      KF.renderAlpha = Math.min(1, acc / STEP); // v3.5: pose interpolation between steps
      pad.sync(g);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.draw(ctx, vw, vh);
  }

  // debug/test hooks (used by the headless screenshot tests)
  KF.debug = {
    cfg(c) { startGame(c); return ui.game; },
    quick(p1, p2, stage, mode) { ui.lastCfg = null; ui.mode = mode || 'cpu'; ui.pick = [p1, p2]; ui.stageIdx = Math.max(0, KF.STAGES.findIndex((s) => s.id === stage)); startGame(); return ui.game; },
    get game() { return ui.game; }, startSelect, showStages, pad, ui,
    freeze(on) { ui.frozen = on; },
    step(n) { for (let i = 0; i < n; i++) ui.game.step(); pad.sync(ui.game); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ui.game.draw(ctx, vw, vh); },
  };

  try { resize(); } catch (err) { if (window.__kfErr) window.__kfErr(err && (err.stack || err.message) || err); }
  try { watchBadge(); } catch (err) {}
  try { syncSettings(); } catch (err) { if (window.__kfErr) window.__kfErr(err && (err.stack || err.message) || err); }
  try { show('title'); } catch (err) { if (window.__kfErr) window.__kfErr(err && (err.stack || err.message) || err); }
  requestAnimationFrame(loop);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch((err) => { if (window.__kfErr) window.__kfErr('service worker: ' + (err && err.message || err)); });
  }
})();
