// v4.1: mandatory first-run tutorial. A fresh save (or an older save that never finished it) is sent through a guided
// lesson fight against a passive rival, then a short graded mini-fight, before the main menu opens.
// Each step waits for the player to really do the move (real touch buttons or keyboard), with a prompt, a bouncing
// arrow at the button and a pulse on it. Completion lives in the save (data.tut41, added on load so old saves migrate)
// and in a mirror key 'kifighter-tut41' so a save reset or import does not force it again. Settings > Replay tutorial.
(function () {
  const KF = window.KF, ui = KF.ui, P = KF.progress, $ = (s) => document.querySelector(s);
  const MIRROR = 'kifighter-tut41', STUCK = 40 * 60, FAILS_FOR_SKIP = 3;
  const T41 = (KF.tut41 = { active: false });

  function rec() {
    const d = P.data; if (!d) return { done: 0 };
    if (!d.tut41 || typeof d.tut41 !== 'object') d.tut41 = { done: 0, step: 0, fails: 0, runs: 0, grade: '', best: '' };
    let m = null; try { m = localStorage.getItem(MIRROR); } catch (e) {}
    if (m === '1' && !d.tut41.done) { d.tut41.done = 1; d.tut41.grade = d.tut41.grade || '—'; }
    return d.tut41;
  }
  function isDone() { return !!rec().done; }
  function markDone() { const r = rec(); r.done = 1; r.step = 0; try { localStorage.setItem(MIRROR, '1'); } catch (e) {} P.save(true); }
  T41.isDone = isDone; T41.rec = rec;

  // ---------- keyboard / button helpers ----------
  const keyName = (k) => { const m = KF.KEYMAPS && KF.KEYMAPS[0] && KF.KEYMAPS[0][k]; const c = m && m[0]; if (!c) return ''; return c.replace(/^Key/, '').replace(/^Digit/, '').replace(/Left$|Right$/, '').replace('Arrow', ''); };
  const BTN = { P: { label: 'P', color: '#ff7a3a' }, K: { label: 'K', color: '#ffb02a' }, B: { label: 'KI', color: '#3ad1ff' }, S: { label: 'SP', color: '#ff3a6a' },
    block: { label: 'BLK', color: '#8f9bb3' }, charge: { label: 'CHG', color: '#ffe23a' }, D: { label: 'DASH', color: '#b98bff' }, T: { label: 'PWR', color: '#ffd23a' } }; // same as input.js

  // ---------- the lesson steps ----------
  // each: title, text (touch), keys (keyboard hint), target: button id | 'stick', setup(g, S), ok(g, S) -> true when done
  const me = (g) => g.f[0], rv = (g) => g.f[1];
  const pressed = (S, k, within) => S.pr[k] != null && S.t - S.pr[k] <= (within || 40);
  const STEPS = [
    { title: 'MOVE', text: 'Slide the stick left or right to walk.', keys: () => keyName('left') + ' / ' + keyName('right'), target: 'stick',
      setup: (g, S) => { S.x0 = me(g).x; }, ok: (g, S) => Math.abs(me(g).x - S.x0) > 80 },
    { title: 'JUMP', text: 'Push the stick up to jump.', keys: () => keyName('up'), target: 'stick',
      ok: (g) => me(g).y < -35 },
    { title: 'DASH', text: 'Tap DASH to rush forward.', keys: () => keyName('D'), target: 'D',
      ok: (g, S) => pressed(S, 'D') && /dash/.test(me(g).state || '') },
    { title: 'PUNCH', text: 'Get close and tap P to punch your rival.', keys: () => keyName('P'), target: 'P', near: 1,
      ok: (g, S) => S.hitAt > S.t0 && pressed(S, 'P', 30) && S.hitAt >= S.pr.P },
    { title: 'KICK', text: 'Now tap K for a kick.', keys: () => keyName('K'), target: 'K', near: 1,
      ok: (g, S) => S.hitAt > S.t0 && pressed(S, 'K', 30) && S.hitAt >= S.pr.K },
    { title: 'COMBO', text: 'Chain hits fast: P, P, K. Land a 3-hit combo.', keys: () => keyName('P') + ' ' + keyName('P') + ' ' + keyName('K'), target: 'P', near: 1,
      ok: (g) => { const c = rv(g).combo; return !!(c && c.hits >= 3); } },
    { title: 'BLOCK', text: 'Your rival swings a heavy punch. Hold BLK to block it.', keys: () => keyName('block') + ' (hold)', target: 'block', dummy: 'heavy',
      ok: (g, S) => { const f = me(g); if (f.state === 'block' && f.blockstun > 0 && !S.blk) S.blk = 1; return S.blk && f.blockstun <= 0; } },
    { title: 'CHARGE KI', text: 'Hold CHG to charge your ki bar to full.', keys: () => keyName('charge') + ' (hold)', target: 'charge',
      setup: (g) => { me(g).ki = 5; }, ok: (g) => me(g).ki >= 100 },
    { title: 'KI BLAST', text: 'Tap KI to fire a ki blast.', keys: () => keyName('B'), target: 'B',
      setup: (g) => { me(g).ki = Math.max(me(g).ki, 60); }, ok: (g, S) => pressed(S, 'B') && (me(g).state === 'blast' || g.projectiles.some((q) => q.owner === me(g))) },
    { title: 'BEAM', text: 'With half a bar of ki, tap SP to fire a beam.', keys: () => keyName('S'), target: 'S',
      setup: (g) => { const f = me(g); f.ki = 60; f.ki2 = 0; }, ok: (g, S) => { if (pressed(S, 'S') && (S.ev.spLevel || me(g).beam || me(g).state === 'beam' || me(g).state === 'special')) S.fired = 1; return S.fired && me(g).canAct(); } },
    { title: 'GOLDEN ASCENSION', text: 'Full ki! Tap PWR to transform.', keys: () => keyName('T'), target: 'T',
      setup: (g) => { const f = me(g); f.formCap = Math.max(f.formCap || 0, 1); if (f.form >= 1) f.form = 0; f.ki = 100; f.ki2 = 0; }, ok: (g) => me(g).form >= 1 && me(g).state !== 'transform' && me(g).canAct() },
    { title: 'SUPER', text: 'Both bars full. Tap SP for your ultimate super!', keys: () => keyName('S'), target: 'S',
      setup: (g) => { const f = me(g); f.ki = 100; f.ki2 = 100; }, ok: (g, S) => { if (S.ev.spLevel >= 2 || S.ev.superStart || g.cine) S.fired = 1; return S.fired && !g.cine && me(g).canAct(); } },
  ];
  T41.STEPS = STEPS;

  // ---------- overlay ----------
  const box = document.createElement('div'); box.id = 'tut41'; box.className = 'hidden';
  box.innerHTML = '<div class="t41h"><b id="t41n"></b><span id="t41t"></span></div><p><span id="t41c"></span><span id="t41d"></span></p><div class="t41k">Keyboard: <kbd id="t41k"></kbd></div><div class="t41p" id="t41p"></div><button id="t41skip" class="hidden">Stuck? Skip tutorial</button>';
  const arrow = document.createElement('div'); arrow.id = 't41arrow'; arrow.className = 'hidden'; arrow.innerHTML = '<span>TAP</span><i>▼</i>';
  const end = document.createElement('div'); end.id = 't41end'; end.className = 'hidden';
  document.body.appendChild(box); document.body.appendChild(arrow); document.body.appendChild(end);
  for (const el of [box, end]) el.addEventListener('pointerdown', (e) => e.stopPropagation());
  $('#t41skip').addEventListener('click', (e) => { e.stopPropagation(); skip(); });

  let hot = null;
  function setHot(el) { if (hot === el) return; if (hot) hot.classList.remove('t41hot'); hot = el; if (el) el.classList.add('t41hot'); }
  function targetEl(id) {
    const pl = ui.pad && ui.pad.players && ui.pad.players[0]; if (!pl) return null;
    if (id === 'stick') return pl.stickEl ? { el: pl.stickEl, x: pl.stick.cx, y: pl.stick.cy, r: pl.stick.r } : null;
    const b = (pl.btns || []).find((q) => q.id === id); return b ? { el: b.el, x: b.x, y: b.y, r: b.r } : null;
  }
  function placeArrow(st) {
    const t = targetEl(st.target);
    const touchOn = !$('#touch') || !$('#touch').classList.contains('off');
    if (!t || !touchOn) { arrow.classList.add('hidden'); setHot(null); return; }
    setHot(t.el);
    arrow.querySelector('span').textContent = st.target === 'stick' ? (st.title === 'JUMP' ? 'UP' : 'SLIDE') : /hold/.test(st.keys()) ? 'HOLD' : 'TAP';
    // crowded arc: if another button sits right above the target, drop the label and rest a small arrow on the ring
    const pl = ui.pad.players[0], crowd = st.target !== 'stick' && (pl.btns || []).some((q) => q.id !== st.target && Math.abs(q.x - t.x) < t.r + q.r * 0.6 && q.y < t.y && t.y - q.y < t.r + q.r + 40);
    arrow.classList.toggle('tight', crowd);
    arrow.style.left = t.x + 'px'; arrow.style.top = (crowd ? t.y - t.r + 10 : t.y - t.r - 6) + 'px';
    arrow.classList.remove('hidden');
  }
  function hideAll() { box.classList.add('hidden'); arrow.classList.add('hidden'); setHot(null); document.body.classList.remove('tut41'); }

  // ---------- run state ----------
  let S = null; // { i, t, t0, pr, ev, hitAt, stuck, ... }
  function showStep(g) {
    const st = STEPS[S.i];
    $('#t41n').textContent = 'STEP ' + (S.i + 1) + '/' + (STEPS.length + 1); $('#t41t').textContent = st.title;
    $('#t41d').textContent = st.text; $('#t41k').textContent = st.keys();
    const bd = st.target !== 'stick' && BTN[st.target], chip = $('#t41c');
    chip.className = 'tbtn-chip' + (bd ? '' : ' stick'); chip.style.setProperty('--c', bd ? bd.color : '#ffffff'); chip.textContent = bd ? bd.label : '◎';
    $('#t41p').innerHTML = STEPS.map((x, j) => `<u class="${j < S.i ? 'ok' : j === S.i ? 'cur' : ''}"></u>`).join('') + '<u class="fin"></u>';
    box.classList.remove('good', 'hint'); box.classList.remove('hidden');
    placeArrow(st);
  }
  function beginStep(g) {
    const st = STEPS[S.i]; S.t0 = S.t; S.ev = {}; S.done = 0; S.blk = 0; S.fired = 0; S.stuck = 0;
    g.dummyMode = st.dummy || 'stand'; g.infiniteKi = false;
    const f = me(g), o = rv(g);
    if (st.near) { o.x = f.x + f.facing * 70; } else if (st.dummy === 'heavy') { o.x = f.x + f.facing * 60; }
    if (st.setup) st.setup(g, S);
    rec().step = S.i; P.save();
    showStep(g);
  }
  function lessonTick(g) {
    if (!S || S.g !== g || g.phase !== 'fight') return;
    S.t++;
    const o = rv(g); if (o.hp < S.lastHp) S.hitAt = S.t; S.lastHp = o.hp;
    if (S.t % 15 === 0 && !S.done) placeArrow(STEPS[S.i]);
    if (S.done) { if (--S.wait <= 0) { S.i++; if (S.i >= STEPS.length) return toFight(); KF.sfx('tutnext'); beginStep(g); } return; }
    const st = STEPS[S.i];
    if (st.dummy === 'heavy') { const f = me(g); if (Math.abs(o.x - f.x) > 120) o.x = f.x + f.facing * 60; }
    let ok = false; try { ok = st.ok(g, S); } catch (e) {}
    if (ok) { S.done = 1; S.wait = 55; KF.sfx('tutok'); g.setBanner('GREAT!', 45, '#7dff9a'); box.classList.add('good'); arrow.classList.add('hidden'); setHot(null); return; }
    if (++S.stuck === STUCK) { fail('Take your time. ' + st.text); }
  }
  function fail(msg) {
    const r = rec(); r.fails = (r.fails || 0) + 1; S.fails++; P.save();
    if (S.stuck != null) S.stuck = 0;
    box.classList.add('hint'); if (msg) $('#t41d').textContent = msg;
    if (S.replay || S.fails >= FAILS_FOR_SKIP) $('#t41skip').classList.remove('hidden');
  }

  function startLesson(replay, from) {
    end.classList.add('hidden');
    S = { i: from || 0, t: 0, t0: 0, pr: {}, ev: {}, hitAt: -1, lastHp: 1e9, fails: 0, replay: !!replay, wait: 0 };
    T41.active = true; T41.state = S;
    ui.startGame({ mode: 'tut41', training: true, tut41: true, teams: [['kaizen'], ['brakk']], pals: [[0], [0]], stage: 'temple', noDrama: true, noStageBreak: true, exitTo: 'title' });
    const g = ui.game; S.g = g;
    document.body.classList.add('tut41');
    $('#t41skip').classList.toggle('hidden', !(replay || (rec().fails || 0) >= FAILS_FOR_SKIP));
    g.setBanner('TUTORIAL', 60, '#7dff9a');
    g.dummyMode = 'stand'; g.infiniteKi = false;
    const I = g.opts.inputs[0], op = I.press;
    I.press = function (k) { S.pr[k] = S.t; return op.apply(this, arguments); };
    const pe = g.onEvent;
    g.onEvent = (t, d, gg) => { if (pe) pe(t, d, gg); if (S && d && d.side === 0) { if (t === 'spLevel') S.ev.spLevel = d.lv; if (t === 'superStart') S.ev.superStart = 1; } };
    const os = g.step.bind(g);
    g.step = function () { const r = os.apply(g, arguments); try { lessonTick(g); } catch (e) { window.__kfErr && window.__kfErr(e && (e.stack || e.message)); } return r; };
    beginStep(g);
    const r = rec(); if (!S.counted && !from && !T41._counted) { r.runs = (r.runs || 0) + 1; T41._counted = 1; }
  }

  // ---------- graded mini-fight ----------
  function toFight() {
    const g = S && S.g; if (g) g.setBanner('LESSONS DONE!', 60, '#ffd23a');
    hideAll(); box.classList.remove('hidden');
    $('#t41n').textContent = 'STEP ' + (STEPS.length + 1) + '/' + (STEPS.length + 1); $('#t41t').textContent = 'FINAL TEST';
    $('#t41c').className = 'tbtn-chip fight'; $('#t41c').textContent = '⚔'; $('#t41c').style.setProperty('--c', '#ffd23a'); $('#t41d').textContent = 'Beat your rival in a real fight! Use everything you learned.'; $('#t41k').textContent = 'all keys';
    $('#t41p').innerHTML = STEPS.map(() => '<u class="ok"></u>').join('') + '<u class="cur fin"></u>';
    rec().step = STEPS.length; P.save();
    setTimeout(startFight, 1200);
  }
  function startFight() {
    if (!T41.active) return;
    end.classList.add('hidden');
    ui.startGame({ mode: 'cpu', tut41: true, teams: [['kaizen'], ['brakk']], pals: [[0], [0]], stage: 'temple', difficulty: 'easy', rounds: 1, time: 60, noDrama: true, noStageBreak: true, exitTo: 'title',
      onEnd: (r, g) => fightEnd(r, g) });
    const g = ui.game; S.g = g; S.fight = { t: 0, maxC: 0 };
    document.body.classList.add('tut41'); box.classList.remove('hidden'); arrow.classList.add('hidden');
    const o = g.f[1]; o.hp = Math.round(o.maxHp * 0.6); g.f[0].formCap = Math.max(g.f[0].formCap || 0, 1);
    const os = g.step.bind(g);
    g.step = function () { const r = os.apply(g, arguments); if (g.phase === 'fight') { S.fight.t++; const c = g.f[1].combo; if (c && c.hits > S.fight.maxC) S.fight.maxC = c.hits; } return r; };
    $('#t41skip').classList.toggle('hidden', !(S.replay || S.fails >= FAILS_FOR_SKIP || (rec().fails || 0) >= FAILS_FOR_SKIP));
  }
  function grade(secs, hpPct, maxC) {
    const sc = 100 - Math.max(0, secs - 10) * 1.2 + hpPct * 0.35 + Math.min(maxC, 10) * 2;
    return sc >= 115 ? 'S' : sc >= 95 ? 'A' : sc >= 75 ? 'B' : 'C';
  }
  T41.grade = grade;
  function fightEnd(r, g) {
    const won = !!(r.winner && r.winner.side === 0);
    if (!won) {
      fail(); S.lost = (S.lost || 0) + 1;
      endCard('NOT QUITE!', '<p>Your rival won this one. Try again: block his swings, then hit back with combos and ki.</p>',
        [{ label: 'Try again', go: 1, fn: startFight }].concat(S.fails >= FAILS_FOR_SKIP || S.replay ? [{ label: 'Skip tutorial', fn: skip }] : []));
      return;
    }
    const secs = Math.round(S.fight.t / 60), f = g.f[0], hpPct = Math.round(100 * f.hp / f.maxHp), gr = grade(secs, hpPct, S.fight.maxC);
    const R = rec(), first = !R.done && !S.replay;
    let gem = 0, xp = 0;
    if (first) { gem = 200 + ({ S: 100, A: 60, B: 30, C: 0 }[gr]); xp = 150; P.addCrystals(gem); P.addXp(xp); }
    const order = 'CBAS'; if (!R.best || order.indexOf(gr) > order.indexOf(R.best)) R.best = gr;
    R.grade = gr; R.secs = secs; R.hp = hpPct;
    markDone(); T41.active = false;
    try { P.checkAll && P.checkAll(); } catch (e) {}
    endCard('TUTORIAL COMPLETE', `<div class="t41grade g${gr}">${gr}</div><p>Won in <b>${secs}s</b> · health left <b>${hpPct}%</b> · best combo <b>${S.fight.maxC}</b></p>` +
      (first ? `<p class="t41gain">+${gem} 💎 · +${xp} XP</p>` : '<p class="fine">Replay done. Rewards are for the first clear only.</p>') + '<p class="fine">You can replay the tutorial any time from Settings.</p>',
      [{ label: 'Main menu', go: 1, fn: () => { ui.endGame(); ui.show('title'); } }]);
  }
  function endCard(title, html, buttons) {
    hideAll();
    end.innerHTML = `<div class="t41panel"><h2>${title}</h2>${html}<div class="t41btns"></div></div>`;
    const bx = end.querySelector('.t41btns');
    for (const b of buttons) { const el = document.createElement('button'); el.className = 'pill' + (b.go ? ' go' : ''); el.textContent = b.label; el.addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('select'); end.classList.add('hidden'); b.fn(); }); bx.appendChild(el); }
    end.classList.remove('hidden');
  }
  function skip() {
    const R = rec(), first = !R.done; if (first) { R.grade = 'skipped'; }
    markDone(); T41.active = false; hideAll(); end.classList.add('hidden');
    ui.endGame(); ui.show('title');
    if (first) P.toast('TUTORIAL SKIPPED', 'Replay it any time from Settings', 'info', '🎓');
  }
  T41.skip = skip;

  // ---------- gate ----------
  function gate() {
    if (isDone() || T41.active && ui.game) return false;
    const r = rec(); const from = r.step > 0 && r.step < STEPS.length ? r.step : 0;
    if (r.step >= STEPS.length) { T41.active = true; S = { i: STEPS.length, t: 0, pr: {}, ev: {}, fails: 0, replay: false }; startFight(); }
    else startLesson(false, from);
    return true;
  }
  const oShow = KF.onShow;
  KF.onShow = function (id) {
    if (oShow) oShow(id);
    if (id !== 'game') { hideAll(); }
    if (id === 'title' && !isDone()) setTimeout(() => { if (ui.screen === 'title' && !isDone()) gate(); }, 0);
    if (id === 'title' && isDone() && T41.active) { T41.active = false; } // replay quit from the pause menu
  };
  T41.start = (replay) => { if (replay) { T41.active = true; startLesson(true, 0); } else gate(); };
  T41.reset = () => { const r = rec(); r.done = 0; r.step = 0; try { localStorage.removeItem(MIRROR); } catch (e) {} P.save(true); };

  // Settings > Replay tutorial
  const rb = $('#tutReplay'); if (rb) rb.addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('select'); T41.start(true); ui.tryFullscreen && ui.tryFullscreen(); });

  // boot: ui.js already showed the title before this file loaded
  rec(); if (P.save) P.save();
  if (ui.screen === 'title' && !isDone()) setTimeout(() => { if (ui.screen === 'title' && !isDone()) gate(); }, 0);
})();
