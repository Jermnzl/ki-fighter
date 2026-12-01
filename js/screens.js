// v3 screens: profile, story + dialogue, arcade / survival / boss rush ladders, missions, collection, save backup.
'use strict';
(function () {
  const $ = (s) => document.querySelector(s);
  const ui = KF.ui, P = KF.progress, D = () => P.data;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const byId = (id) => KF.fighterById(id);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const S = (KF.screens = {});

  // ---------------- profile strip ----------------
  function renderProfile() {
    const d = D(), el = $('#profile'); if (!el) return;
    const need = P.need(d.level), pct = d.level >= 60 ? 100 : Math.round(d.xp / need * 100);
    el.innerHTML = `<canvas width="64" height="64"></canvas><div><b>LV ${d.level}</b> <i>${esc(P.TITLES[d.title] || '')}</i><span class="xpbar"><span style="width:${pct}%"></span></span></div><em>💎 ${d.crystals}</em>`;
    P.drawSticker(el.querySelector('canvas').getContext('2d'), d.sticker, 64);
  }
  KF.onShow = function (id) { if (id === 'title') renderProfile(); };
  S.go = function (go) {
    if (go === 'story') { renderStory(); ui.show('story'); return true; }
    if (go === 'arcade') { arcadeMenu(); return true; }
    if (go === 'survival') { survivalStart(); return true; }
    if (go === 'bossrush') { bossMenu(); return true; }
    if (go === 'missions') { renderMissions(); ui.show('missions'); return true; }
    if (go === 'collection') { shopKeep = null; renderCollection(); ui.show('collection'); return true; }
    return false;
  };

  // ---------------- choose modal ----------------
  function choose(o) {
    $('#chTitle').textContent = o.title || ''; $('#chQ').textContent = o.q || '';
    const box = $('#chOpts'); box.innerHTML = '';
    for (const op of o.opts) {
      const b = document.createElement('button'); b.className = 'chopt' + (op.locked ? ' locked' : '');
      if (op.color) b.style.setProperty('--c', op.color);
      b.innerHTML = `<b>${op.locked ? '🔒 ' : ''}${esc(op.label)}</b><span>${esc(op.desc || '')}</span>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); if (op.locked) { KF.sfx('back'); P.toast('LOCKED', op.lockMsg || ''); return; } KF.sfx('select'); ui.modal('choose', false); op.fn(); });
      box.appendChild(b);
    }
    const c = $('#chCancel'); c.classList.toggle('hidden', o.cancel === false);
    c.onclick = (e) => { e.stopPropagation(); KF.sfx('back'); ui.modal('choose', false); o.onCancel && o.onCancel(); };
    ui.modal('choose', true);
  }
  S.choose = choose;

  // ---------------- dialogue ----------------
  let dlg = null;
  function portrait(c, id, side, pal) {
    const def = byId(id); const g = c.getContext('2d');
    const w = c.width, h = c.height; g.clearRect(0, 0, w, h);
    if (!def) return;
    // v3.9.2: drawn at the canvas's own pixel size (canvas = shown size x devicePixelRatio) with the HD portrait frames
    const pc = KF.renderPortrait(def, 0, 160, 200, { zoom: 3.1 / def.scale, footY: 1.32, dx: -2, pal: pal || 0, dpr: w / 160 });
    g.save(); if (side === 'right') { g.translate(w, 0); g.scale(-1, 1); }
    g.imageSmoothingQuality = 'high'; g.drawImage(pc, 0, 0, w, h); g.restore();
    c._pid = id; c._pside = side; c._ppal = pal; c._lo = pc._lo;
  }
  function runDialog(lines, opts, done) {
    if (!lines || !lines.length) { done(); return; }
    ui.show('dialog');
    const bg = $('#dlgBg'), dpr = Math.min(3, devicePixelRatio || 1), vw = innerWidth, vh = innerHeight;
    bg.width = Math.round(vw * dpr); bg.height = Math.round(vh * dpr);
    try { const st = KF.buildStage(opts.stage || 'wastes', 0.6, !!opts.broken); const g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); KF.drawStage(g, st, { x: 0, y: -110, zoom: vh / 330, groundY: -110 }, vw, vh, 0); g.fillStyle = 'rgba(8,4,12,0.45)'; g.fillRect(0, 0, vw, vh); } catch (e) { window.__kfErr && window.__kfErr('dialog bg: ' + e.message); }
    const ids = []; for (const [w] of lines) if (w !== 'narrator' && ids.indexOf(w) < 0) ids.push(w);
    const L = $('#dlgL'), R = $('#dlgR');
    // v3.9.2: backing store = displayed size x devicePixelRatio (was a fixed 320x400 stretched to 88% of the screen height)
    const pr = Math.min(3, devicePixelRatio || 1), ph = Math.max(200, Math.round(vh * 0.88 * pr)), pw = Math.round(ph * 320 / 400);
    for (const c of [L, R]) { c.width = pw; c.height = ph; c._lo = false; }
    hookGen(); for (const id of ids) { const d0 = byId(id); if (d0 && KF.hdPreload) KF.hdPreload(d0.id); }
    dlg = { lines, i: -1, ids, done, L, R, opts, shown: { left: null, right: null } };
    $('#dlgChap').textContent = opts.title || '';
    // v3.9.3: opening narration shows the scene's first two speakers (dimmed, on the sides they will speak from) instead of empty space
    for (let k = 0; k < 2 && k < ids.length; k++) { const sd = k === 0 ? 'left' : 'right'; if (byId(ids[k])) { dlg.shown[sd] = ids[k]; try { portrait(sd === 'left' ? L : R, ids[k], sd, (opts.pals && opts.pals[ids[k]]) || 0); } catch (e) { /* decoration */ } } }
    nextLine();
  }
  function nextLine() {
    const Q = dlg; if (!Q) return;
    Q.i++;
    if (Q.i >= Q.lines.length) { const d = Q.done; dlg = null; clearInterval(Q.tm); d(); return; }
    const [who, text] = Q.lines[Q.i];
    const def = who !== 'narrator' && byId(who);
    let side = null;
    if (def) {
      side = Q.shown.left === who ? 'left' : Q.shown.right === who ? 'right' : (Q.ids.indexOf(who) % 2 === 0 ? 'left' : 'right');
      if (Q.shown[side] !== who) { Q.shown[side] = who; portrait(side === 'left' ? Q.L : Q.R, who, side, (Q.opts.pals && Q.opts.pals[who]) || 0); }
    }
    Q.L.classList.toggle('dim', side !== 'left'); Q.R.classList.toggle('dim', side !== 'right');
    Q.L.classList.toggle('hidden', !Q.shown.left); Q.R.classList.toggle('hidden', !Q.shown.right);
    const nm = $('#dlgName'); nm.textContent = def ? def.name : ''; nm.style.color = def ? def.forms[0].aura : '#ffd23a';
    $('#dlgBox').classList.toggle('narr', !def); $('#dlgBox').classList.toggle('right', side === 'right');
    const tx = $('#dlgText'); Q.full = text; Q.n = 0; tx.textContent = '';
    if (KF.onDialogLine) try { KF.onDialogLine(Q, who, text, side); } catch (e) {}
    clearInterval(Q.tm);
    Q.tm = setInterval(() => { Q.n += 2; tx.textContent = Q.full.slice(0, Q.n); if (Q.n >= Q.full.length) clearInterval(Q.tm); }, 16);
  }
  $('#dialog').addEventListener('click', (e) => {
    if (!dlg) return;
    if (e.target.id === 'dlgSkip') { KF.sfx('back'); dlg.i = dlg.lines.length; nextLine(); return; }
    KF.sfx('select');
    if (dlg.n < dlg.full.length) { dlg.n = dlg.full.length; $('#dlgText').textContent = dlg.full; clearInterval(dlg.tm); return; }
    nextLine();
  });
  addEventListener('keydown', (e) => { if (dlg && ui.screen === 'dialog' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyJ')) { e.preventDefault(); $('#dialog').click(); } });
  S.runDialog = runDialog;
  // v3.9.2: a portrait drawn before its sprite / HD frames had loaded is redrawn once they arrive (registered on first use:
  // sprite38.js, which provides KF.onSpriteGen, loads after this file)
  let genHooked = false;
  function hookGen() { if (genHooked || !KF.onSpriteGen) return; genHooked = true; KF.onSpriteGen(() => { const Q = dlg; if (!Q) return; for (const c of [Q.L, Q.R]) if (c && c._lo && c._pid) portrait(c, c._pid, c._pside, c._ppal); }); }

  // ---------------- story ----------------
  let curArc = 1;
  const arcPrev = (n) => { const A = KF.STORY.ARCS.find((a) => a.n === n); return (A && A.opensAfter) || n - 1; };
  const arcOpen = (n) => n === 1 || !!D().story.flags['arc' + arcPrev(n)];
  function chapterDone(ch) { const st = D().story; return ch.branch ? !!st.flags[ch.branch.key] : !!st.done[ch.id]; }
  function renderStory(arc) {
    if (arc) curArc = arc;
    if (!arcOpen(curArc)) curArc = 1;
    const tabs = $('#arcTabs'); tabs.innerHTML = '';
    for (const A of KF.STORY.ARCS) {
      const b = document.createElement('button'); b.textContent = (arcOpen(A.n) ? '' : '🔒 ') + 'ARC ' + A.n; b.className = A.n === curArc ? 'on' : '';
      b.addEventListener('click', (e) => { e.stopPropagation(); if (!arcOpen(A.n)) { P.toast('LOCKED', 'Finish Arc ' + arcPrev(A.n) + ' first'); return; } KF.sfx('select'); renderStory(A.n); });
      tabs.appendChild(b);
    }
    const A = KF.STORY.ARCS[curArc - 1], flags = D().story.flags;
    const list = KF.storyList(curArc, flags);
    const done = list.filter(chapterDone).length;
    $('#arcInfo').innerHTML = `<canvas width="120" height="140"></canvas><div><b>ARC ${A.n}: ${esc(A.name)}</b><p>${esc(A.blurb)}</p><span>${done}/${list.length} chapters${flags['arc' + A.n] ? ' · ✓ COMPLETE' : ''}</span></div>`;
    try { const ld = byId(A.lead), pc = KF.renderPortrait(ld, 0, 120, 140, { zoom: 2.0 / ld.scale, footY: 1.08, dx: 0 }); $('#arcInfo canvas').getContext('2d').drawImage(pc, 0, 0); } catch (e) {}
    const box = $('#chapters'); box.innerHTML = '';
    let open = true;
    list.forEach((ch) => {
      const isDone = chapterDone(ch), avail = open;
      if (!isDone) open = false;
      const b = document.createElement('button'); b.className = 'chap' + (isDone ? ' done' : '') + (!avail ? ' locked' : '') + (avail && !isDone ? ' next' : '') + (ch.branch ? ' branch' : '') + (ch.boss ? ' boss' : '');
      const stars = D().story.done[ch.id] || 0;
      const who = ch.fight ? (ch.fight.p ? KF.storyResolve(ch, flags).p.map((x) => byId(x).name.split(' ')[0]).join(' + ') : 'Your team') + ' vs ' + KF.storyResolve(ch, flags).e.map((x) => byId(x).name.split(' ')[0]).join(' + ') : (flags[ch.branch.key] ? 'Chosen: ' + ch.branch.opts.find((o) => o.v === flags[ch.branch.key]).label + ' (tap to switch path)' : 'Make a choice');
      b.innerHTML = `<em>${ch.id.replace(/[abc]$/, '')}</em><b>${ch.branch ? '<u>CHOICE</u> ' : ''}${esc(ch.title)}</b><span>${esc(who)}</span><i>${ch.branch ? '' : isDone ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : avail ? 'NEW' : '🔒'}</i>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); if (!avail) { KF.sfx('back'); P.toast('LOCKED', 'Finish the chapter before it'); return; } KF.sfx('select'); playChapter(ch); });
      box.appendChild(b);
    });
    const nx = box.querySelector('.next'); if (nx) setTimeout(() => nx.scrollIntoView({ block: 'nearest', inline: 'nearest' }), 30);
  }
  function playChapter(ch) {
    const st = D().story;
    if (ch.branch) {
      choose({ title: ch.title, q: ch.branch.q, opts: ch.branch.opts.map((o) => ({ label: o.label, desc: o.desc, fn: () => { st.flags[ch.branch.key] = o.v; P.save(); renderStory(); const t = KF.storyChapter(o.to); if (t) playChapter(t); } })), onCancel: () => renderStory() });
      return;
    }
    const pals = {}; if (ch.fight.pals) { /* hollow copies use the shadow palette in dialogue too */ }
    const dlg = ch.comic && KF.comic ? KF.comic.run : runDialog; // v3.7: comic-panel cutscenes for comic chapters
    dlg(ch.pre, { stage: ch.stage, title: `CHAPTER ${ch.id.replace(/[abc]$/, '')} · ${ch.title}`, pals, song: ch.fight && ch.fight.song === 'boss2' ? 'boss' : null }, () => {
      if (ch.pick) {
        ui.startSelect({ sides: [{ label: 'FINAL TEAM', size: ch.pick }], back: 'story', onBack: () => { renderStory(); ui.show('story'); }, onDone: (teams, pl) => storyFight(ch, teams[0], pl[0]) });
      } else storyFight(ch);
    });
  }
  function storyFight(ch, pickTeam, pickPals) {
    const flags = D().story.flags, R = KF.storyResolve(ch, flags), F = ch.fight;
    const teams = [pickTeam || R.p, R.e];
    const pals = [pickPals || (F.pals && F.pals[0]) || teams[0].map(() => 0), (F.pals && F.pals[1]) || teams[1].map(() => 0)];
    const cfg = {
      mode: 'story', teams, pals, stage: ch.stage, difficulty: F.diff || 'normal', mods: F.mods || [], rounds: F.rounds || 1, song: F.song || null, boss37: F.boss37 || null, costumes: F.costumes || null,
      noProgress: false, noDrama: false,
      exitTo: () => { renderStory(); ui.show('story'); },
      onEnd: (r, g) => {
        const won = !!(r.winner && r.winner.side === 0);
        const res = P.matchEnd(g, won, { mult: won ? 1 + ch.arc * 0.25 : 0.5 });
        if (!won) { ui.showResult(r, { title: 'DEFEATED', sub: ch.title, gain: `+${res.xp} XP`, buttons: [{ label: 'Retry', big: true, fn: () => ui.startGame(cfg) }, { label: 'Story map', fn: () => { ui.endGame(); renderStory(); ui.show('story'); } }] }); return; }
        const hp = KF.v3.hpRatio(g, 0), stars = hp >= 0.6 ? 3 : hp >= 0.3 ? 2 : 1;
        const st = D().story, first = !st.done[ch.id];
        st.done[ch.id] = Math.max(st.done[ch.id] || 0, stars);
        if (ch.ends) st.flags['arc' + ch.ends] = true;
        if (first) { P.addXp(100 + ch.arc * 40); P.addCrystals(40 + ch.arc * 15); }
        P.checkAll(); P.save(true);
        ui.showResult(r, { title: 'CHAPTER CLEAR', sub: '★'.repeat(stars) + '☆'.repeat(3 - stars) + '  ' + ch.title, gain: `+${res.xp + (first ? 100 + ch.arc * 40 : 0)} XP · +${res.crystals + (first ? 40 + ch.arc * 15 : 0)} 💎${first ? ' · first clear bonus' : ''}`, buttons: [{ label: 'Continue', big: true, fn: () => { ui.endGame(); (ch.comic && KF.comic ? KF.comic.run : runDialog)(ch.post, { stage: ch.stage, title: ch.title, broken: g.stageBroken, post: true }, () => { renderStory(ch.ends && ch.arc < 4 ? ch.arc + 1 : ch.arc); ui.show('story'); }); } }, { label: 'Replay', fn: () => ui.startGame(cfg) }] });
      },
    };
    ui.startGame(cfg);
  }
  S.renderStory = renderStory; S.playChapter = playChapter;

  // ---------------- ladders (arcade / survival / boss rush) ----------------
  let L = null; // current ladder run
  function teamPick(label, onDone, backTo) {
    const mk = () => ({ sides: [{ label, size: ui.teamSize || 1 }], teamChip: true, back: 'title', onBack: backTo, rebuild: mk, onDone: (t, p) => onDone(t[0], p[0]) });
    ui.startSelect(mk());
  }
  function randTeam(n, avoid, pool) {
    const ids = shuffle((pool || KF.ROSTER.filter((d) => !d.boss).map((d) => d.id)).filter((id) => avoid.indexOf(id) < 0));
    while (ids.length < n) ids.push(KF.ROSTER[(Math.random() * 5) | 0].id);
    return ids.slice(0, n);
  }
  function arcadeMenu() {
    const A = D().arcade;
    choose({ title: 'ARCADE', q: 'Pick a ladder. Clear one to open the next.', opts: KF.ARCADE.map((t, i) => {
      const prev = i ? KF.ARCADE[i - 1].id : null, locked = prev && !A[prev];
      const best = A[t.id] ? ` · best ${A[t.id].rank} (${A[t.id].score})` : '';
      return { label: t.name, desc: t.desc + best, color: t.color, locked, lockMsg: 'Clear ' + (prev && KF.ARCADE[i - 1].name) + ' first', fn: () => teamPick('ARCADE · ' + t.name.toUpperCase(), (team, pals) => arcadeStart(t, team, pals), () => ui.show('title')) };
    }) });
  }
  function arcadeStart(tier, team, pals) {
    const n = team.length, fights = [];
    const lead = team[0];
    for (let i = 0; i < tier.n; i++) fights.push({ e: randTeam(n, team.concat(fights.map((f) => f.e[0]))), stage: KF.STAGES[i % 3].id, diff: tier.diff });
    const last = fights[fights.length - 1];
    if (tier.id === 'legend') { last.e = ['zerath'].concat(randTeam(n - 1, ['zerath'])); last.mods = [null, { form: 1, hpMul: n > 1 ? 1.2 : 1.5 }]; last.stage = 'citadel'; last.boss = true; }
    else if (tier.id === 'gold') { const rk = Object.keys(KF.RIVALS).find((k) => k.split('|').indexOf(lead) >= 0 && k.indexOf('zerath') < 0); if (rk) { const rv = rk.split('|').find((x) => x !== lead); last.e = [rv].concat(randTeam(n - 1, [rv, lead])); last.rival = true; } last.mods = [null, { power: 1.1 }]; }
    fights.forEach((f, i) => { if (i >= tier.n - 3 && !f.mods) f.mods = [null, { power: 1 + (i - tier.n + 4) * 0.03 }]; });
    L = { kind: 'arcade', tier, team, pals, fights, i: 0, score: 0, cont: 0, scores: [] };
    showLadder();
  }
  function survivalStart() {
    teamPick('SURVIVAL', (team, pals) => { L = { kind: 'survival', team, pals, i: 0, wins: 0, hp: team.map(() => 1), score: 0, next: null }; survivalNext(); showLadder(); }, () => ui.show('title'));
  }
  function survivalNext() {
    const w = L.wins, diff = w < 3 ? 'easy' : w < 6 ? 'normal' : w < 10 ? 'hard' : 'legend';
    const pool = KF.ROSTER.filter((d) => !d.boss || w >= 12).map((d) => d.id);
    const mods = [null, { power: 1 + Math.max(0, w - 10) * 0.03, hpMul: 1 + Math.max(0, w - 10) * 0.04 }];
    L.next = { e: randTeam(L.team.length, [], pool), stage: KF.STAGES.filter((s) => P.stageUnlocked(s.id))[w % KF.STAGES.filter((s) => P.stageUnlocked(s.id)).length].id, diff, mods };
  }
  function bossMenu() {
    const B = D().bossrush;
    choose({ title: 'BOSS RUSH', q: 'Five empowered bosses in a row. Health carries over (30% recovers between fights).', opts: [
      { label: 'Normal', desc: 'Hard CPU' + (B.normal ? ' · ✓ cleared' : ''), color: '#ffd23a', fn: () => teamPick('BOSS RUSH', (t, p) => bossStart('normal', t, p), () => ui.show('title')) },
      { label: 'Hard', desc: 'Legend CPU, +15% boss power' + (B.hard ? ' · ✓ cleared' : ''), color: '#ff4a9a', locked: !B.normal, lockMsg: 'Clear Normal first', fn: () => teamPick('BOSS RUSH · HARD', (t, p) => bossStart('hard', t, p), () => ui.show('title')) },
    ] });
  }
  function bossStart(level, team, pals) {
    const fights = KF.BOSSES.map((b) => ({ e: [b.id], name: b.name, stage: b.stage, diff: level === 'hard' ? 'legend' : 'hard', mods: [null, Object.assign({}, b.mods, level === 'hard' ? { power: (b.mods.power || 1) * 1.15 } : {})] }));
    L = { kind: 'boss', level, team, pals, fights, i: 0, hp: team.map(() => 1), score: 0 };
    showLadder();
  }
  function curFight() { return L.kind === 'survival' ? L.next : L.fights[L.i]; }
  function showLadder() {
    const kind = L.kind;
    $('#ladTitle').textContent = kind === 'arcade' ? 'ARCADE · ' + L.tier.name.toUpperCase() : kind === 'boss' ? 'BOSS RUSH · ' + L.level.toUpperCase() : 'SURVIVAL';
    $('#ladScore').textContent = kind === 'survival' ? `WINS ${L.wins} · BEST ${D().survival.best}` : kind === 'arcade' ? `SCORE ${L.score}${L.cont ? ' · continues ' + L.cont : ''}` : `BOSS ${L.i + 1}/${L.fights.length}`;
    const box = $('#ladList'); box.innerHTML = '';
    const list = kind === 'survival' ? [{ e: L.next.e, cur: true, label: 'Fight ' + (L.wins + 1) + ' · ' + L.next.diff.toUpperCase() }] : L.fights.map((f, i) => ({ e: f.e, cur: i === L.i, done: i < L.i, label: f.name || (f.boss ? 'FINAL BOSS' : f.rival ? 'RIVAL' : 'Fight ' + (i + 1)) }));
    for (const it of list) {
      const el = document.createElement('div'); el.className = 'rung' + (it.cur ? ' cur' : '') + (it.done ? ' done' : '');
      for (const id of it.e) { const c = document.createElement('canvas'); c.width = c.height = 64; try { c.getContext('2d').drawImage(KF.v3.icon(byId(id), 0, 0), 0, 0, 64, 64); } catch (e) {} el.appendChild(c); }
      el.insertAdjacentHTML('beforeend', `<b>${esc(it.label)}</b><span>${esc(it.e.map((x) => byId(x).name).join(' · '))}</span>`);
      box.appendChild(el);
    }
    if (kind !== 'arcade') {
      const t = document.createElement('div'); t.className = 'rung team';
      L.team.forEach((id, k) => { const c = document.createElement('canvas'); c.width = c.height = 64; try { c.getContext('2d').drawImage(KF.v3.icon(byId(id), L.pals[k] || 0, 0), 0, 0, 64, 64); } catch (e) {} if (L.hp[k] <= 0.01) c.classList.add('ko'); t.appendChild(c); });
      t.insertAdjacentHTML('beforeend', `<b>YOUR TEAM</b><span>${L.hp.map((h) => Math.round(h * 100) + '%').join(' · ')}</span>`);
      box.prepend(t);
    }
    $('#ladNote').textContent = kind === 'survival' ? 'Health carries over. 25% of missing health recovers after each win. Fallen teammates return at 20%.' : kind === 'boss' ? 'Health carries over. 30% of missing health recovers after each boss.' : 'Score: health left, longest combo, time and difficulty. Rank S needs a near-perfect run with no continues.';
    ui.show('ladder');
    const cur = box.querySelector('.cur'); if (cur) setTimeout(() => cur.scrollIntoView({ block: 'nearest', inline: 'center' }), 30);
  }
  $('#ladBack').addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('back'); choose({ title: 'Quit this run?', q: 'Progress in this run will be lost' + (L && L.kind === 'survival' ? ' (your best is kept).' : '.'), opts: [{ label: 'Quit', desc: 'Back to the main menu', color: '#ff5a4a', fn: () => { if (L && L.kind === 'survival') recordSurvival(); L = null; ui.show('title'); } }] }); });
  $('#ladGo').addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('announce'); ladderFight(); });
  function ladderFight() {
    const f = curFight();
    const cfg = {
      mode: L.kind, teams: [L.team, f.e], pals: [L.pals, f.e.map(() => 0)], stage: f.stage, difficulty: f.diff, mods: f.mods || [], rounds: 1,
      startHp: L.hp ? [L.hp.map((h) => (h <= 0.01 ? 0.2 : h)), null] : null,
      exitTo: () => showLadder(), onQuit: () => { if (L && L.kind === 'survival') recordSurvival(); L = null; },
      onEnd: (r, g) => ladderEnd(r, g, cfg),
    };
    ui.startGame(cfg);
  }
  function ladderEnd(r, g, cfg) {
    const won = !!(r.winner && r.winner.side === 0), run = L;
    if (!run) { ui.showResult(r); return; }
    const res = P.matchEnd(g, won, { mult: run.kind === 'arcade' ? run.tier.xp : run.kind === 'boss' ? 2 : 1 + Math.min(2, run.wins * 0.1) });
    const gainTxt = `+${res.xp} XP · +${res.crystals} 💎`;
    if (run.hp) run.hp = g.team[0].map((f) => Math.max(0, f.hp / f.maxHp));
    if (won) {
      if (run.kind === 'arcade') {
        const hp = KF.v3.hpRatio(g, 0), timeB = g.timer === Infinity ? 0 : Math.round(g.timer / 60) * 6;
        const sc = Math.round(1000 + hp * 1500 + Math.min(40, g._prog.maxCombo) * 25 + timeB + KF.ARCADE.indexOf(run.tier) * 150);
        run.score += sc; run.scores.push(sc); run.i++;
        if (run.i >= run.fights.length) return arcadeFinish(r, gainTxt);
        const exTxt = KF.arcadeEX ? KF.arcadeEX(run, sc) || '' : '';
        ui.showResult(r, { title: 'YOU WIN!', sub: `Fight ${run.i}/${run.fights.length} · +${sc} points${exTxt}`, gain: gainTxt, buttons: [{ label: 'Next fight', big: true, fn: () => { ui.endGame(); showLadder(); } }] });
      } else if (run.kind === 'survival') {
        run.wins++; run.hp = run.hp.map((h) => (h <= 0 ? 0 : Math.min(1, h + (1 - h) * 0.25)));
        recordSurvival(); survivalNext();
        ui.showResult(r, { title: `WIN ${run.wins}!`, sub: 'The next challenger approaches…', gain: gainTxt, buttons: [{ label: 'Next fight', big: true, fn: () => { ui.endGame(); showLadder(); } }, { label: 'Retire', fn: () => { ui.endGame(); L = null; ui.show('title'); } }] });
      } else {
        run.i++; run.hp = run.hp.map((h) => (h <= 0 ? 0 : Math.min(1, h + (1 - h) * 0.3)));
        if (run.i >= run.fights.length) {
          D().bossrush[run.level] = Math.max(D().bossrush[run.level] || 0, 1); P.addCrystals(run.level === 'hard' ? 500 : 250); P.addXp(run.level === 'hard' ? 900 : 500); P.checkAll(); P.save(true); L = null;
          ui.showResult(r, { title: 'BOSS RUSH CLEAR!', sub: 'Every boss has fallen', gain: gainTxt + ` · clear bonus +${run.level === 'hard' ? 500 : 250} 💎`, buttons: [{ label: 'Main menu', big: true, fn: () => { ui.endGame(); ui.show('title'); } }] });
          return;
        }
        ui.showResult(r, { title: 'BOSS DOWN!', sub: `${run.i}/${run.fights.length} · next: ${run.fights[run.i].name}`, gain: gainTxt, buttons: [{ label: 'Next boss', big: true, fn: () => { ui.endGame(); showLadder(); } }] });
      }
      return;
    }
    // lost
    if (run.kind === 'arcade') {
      ui.showResult(r, { title: 'YOU LOSE', sub: 'Continue? Your score drops by 30%.', gain: gainTxt, buttons: [{ label: 'Continue', big: true, fn: () => { run.cont++; run.score = Math.round(run.score * 0.7); ui.startGame(cfg); } }, { label: 'Give up', fn: () => { ui.endGame(); L = null; ui.show('title'); } }] });
    } else if (run.kind === 'survival') {
      recordSurvival(); const w = run.wins; L = null;
      ui.showResult(r, { title: 'RUN OVER', sub: `${w} win${w === 1 ? '' : 's'} · best ${D().survival.best}`, gain: gainTxt, buttons: [{ label: 'New run', big: true, fn: () => { ui.endGame(); survivalStart(); } }, { label: 'Main menu', fn: () => { ui.endGame(); ui.show('title'); } }] });
    } else {
      const lv = run.level, team = run.team, pals = run.pals; L = null;
      ui.showResult(r, { title: 'DEFEATED', sub: 'The bosses win this time', gain: gainTxt, buttons: [{ label: 'Try again', big: true, fn: () => { ui.endGame(); bossStart(lv, team, pals); } }, { label: 'Main menu', fn: () => { ui.endGame(); ui.show('title'); } }] });
    }
  }
  function recordSurvival() { const s = D().survival; if (L && L.wins > s.best) { s.best = L.wins; s.bestTeam = L.team.slice(); P.checkAll(); P.save(true); } }
  function arcadeFinish(r, gainTxt) {
    const run = L, avg = run.score / run.fights.length, rank = KF.arcadeRank(avg, run.cont);
    const prev = D().arcade[run.tier.id], first = !prev;
    const better = !prev || 'SABCD'.indexOf(rank) < 'SABCD'.indexOf(prev.rank) || run.score > prev.score;
    D().arcade[run.tier.id] = { rank: prev && 'SABCD'.indexOf(prev.rank) < 'SABCD'.indexOf(rank) ? prev.rank : rank, score: Math.max(run.score, prev ? prev.score : 0), team: run.team };
    const bonus = { bronze: 100, silver: 200, gold: 350, legend: 600 }[run.tier.id] * (first ? 1 : 0.3);
    P.addCrystals(bonus); P.addXp(300 * run.tier.xp);
    for (const id of run.team) if (KF.ARCADE.indexOf(run.tier) >= 2) P.grant('pal', id + ':4');
    P.checkAll(); P.save(true); L = null;
    ui.showResult(r, { title: `RANK ${rank}`, sub: `${run.tier.name} ladder clear · ${run.score} points${better ? ' · NEW BEST' : ''}`, quote: run.cont ? `Continues used: ${run.cont}` : 'No continues!', gain: gainTxt + ` · clear bonus +${Math.round(bonus)} 💎`, buttons: [{ label: 'Main menu', big: true, fn: () => { ui.endGame(); ui.show('title'); } }, { label: 'Arcade', fn: () => { ui.endGame(); ui.show('title'); arcadeMenu(); } }] });
  }

  // ---------------- missions ----------------
  let misFighter = 'kaizen';
  function renderMissions() {
    const tabs = $('#misTabs'); tabs.innerHTML = '';
    const total = KF.MISSIONS.length, doneN = KF.MISSIONS.filter((m) => D().missions[m.id]).length;
    $('#misCount').textContent = `${doneN}/${total} CLEARED`;
    for (const d of KF.ROSTER) {
      const lk = !P.fighterUnlocked(d.id), n = KF.MISSIONS.filter((m) => m.fighter === d.id && D().missions[m.id]).length;
      const b = document.createElement('button'); b.className = 'mistab' + (d.id === misFighter ? ' on' : '') + (lk ? ' locked' : '');
      const c = document.createElement('canvas'); c.width = c.height = 64; try { c.getContext('2d').drawImage(KF.v3.icon(d, 0, 0), 0, 0, 64, 64); } catch (e) {}
      b.appendChild(c); b.insertAdjacentHTML('beforeend', `<span>${lk ? '🔒' : n + '/6'}</span>`);
      b.addEventListener('click', (e) => { e.stopPropagation(); if (lk) { P.toast('LOCKED', P.HOW['fighter:' + d.id]); return; } KF.sfx('select'); misFighter = d.id; renderMissions(); });
      tabs.appendChild(b);
    }
    const box = $('#misList'); box.innerHTML = '';
    KF.MISSIONS.filter((m) => m.fighter === misFighter).forEach((m, i) => {
      const ok = D().missions[m.id];
      const b = document.createElement('button'); b.className = 'mis' + (ok ? ' done' : '');
      b.innerHTML = `<em>${i + 1}</em><b>${esc(m.name)}</b><span>${esc(m.desc)}${m.team ? ' (team: ' + m.team.map((x) => byId(x).name.split(' ')[0]).join(', ') + ')' : ''}</span><i>${ok ? '✓' : '+80 XP'}</i>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('announce'); startMission(m); });
      box.appendChild(b);
    });
  }
  function startMission(m) {
    const team = [m.fighter].concat(m.team || []);
    const opp = m.fighter === 'brakk' ? 'kaizen' : 'brakk';
    let count = 0, done = false;
    const cfg = {
      mode: 'mission', training: true, teams: [team, [opp]], pals: [team.map(() => 0), [0]], stage: 'temple', fillKi2: !!m.meteor, noDrama: true, noStageBreak: true, shardsInTraining: false,
      objective: m.name + ': ' + m.desc + (m.count ? ` (0/${m.count})` : ''),
      exitTo: () => { renderMissions(); ui.show('missions'); },
      onEvent: (t, d, g) => {
        if (done || !m.test(t, d, g)) return;
        count++;
        if (m.count && count < m.count) { g.opts.objective = m.name + ': ' + m.desc + ` (${count}/${m.count})`; return; }
        done = true; g.objectiveDone = true; if (m.count) g.opts.objective = m.name + ': ' + m.desc + ` (${count}/${m.count})`;
        g.setBanner('MISSION CLEAR!', 90, '#7dff5a', null);
        KF.sfx('announce');
        const first = !D().missions[m.id];
        D().missions[m.id] = Date.now();
        if (first) { P.addXp(80); P.addCrystals(20); }
        P.checkAll(); P.save(true);
        setTimeout(() => {
          if (ui.game !== g) return;
          const list = KF.MISSIONS.filter((x) => x.fighter === m.fighter), nx = list[list.indexOf(m) + 1];
          const r = { winner: g.f[0] };
          ui.showResult(r, { title: 'MISSION CLEAR!', sub: m.name, quote: '', gain: first ? '+80 XP · +20 💎' : 'Already cleared before', buttons: [nx ? { label: 'Next mission', big: true, fn: () => startMission(nx) } : { label: 'Missions', big: true, fn: () => { ui.endGame(); renderMissions(); ui.show('missions'); } }, { label: 'Retry', fn: () => startMission(m) }, { label: 'Missions', fn: () => { ui.endGame(); renderMissions(); ui.show('missions'); } }] });
        }, 1600);
      },
    };
    ui.startGame(cfg);
    const g = ui.game; g.dummyMode = m.dummy || 'stand'; g.infiniteKi = !!m.ki;
  }
  S.startMission = startMission;

  // ---------------- collection ----------------
  let colTab = 'fighters', shopKeep = null; // v3.9.3: shop card order is kept for the whole visit to the Shop tab (a bought card stays where it was)
  const TABS = [['fighters', 'Fighters'], ['stages', 'Stages'], ['titles', 'Titles'], ['stickers', 'Stickers'], ['ach', 'Achievements'], ['stats', 'Stats'], ['shop', 'Shop']];
  function sourceOf(kind, key) {
    if (P.HOW[kind + ':' + key]) return P.HOW[kind + ':' + key];
    for (const lv in P.LEVEL_REWARDS) { const r = P.LEVEL_REWARDS[lv]; if (r[0] === kind && r[1] === key) return 'Reach level ' + lv; }
    const a = P.ACH.find((x) => x.reward && x.reward[0] === kind && x.reward[1] === key); if (a) return 'Achievement: ' + a.name + ' (' + a.desc + ')';
    const s = P.SHOP.find((x) => x.kind === kind && x.key === key); if (s) return 'Shop: ' + s.cost + ' crystals';
    if (kind === 'title' && /^story-/.test(key)) return 'Finish Story Arc ' + key.slice(6);
    if (kind === 'title' && /^arcade-/.test(key)) return 'Clear Arcade on ' + key.slice(7);
    return 'Keep playing';
  }
  function renderCollection() {
    const tabs = $('#colTabs'); tabs.innerHTML = '';
    for (const [id, nm] of TABS) { const b = document.createElement('button'); b.textContent = nm; b.className = id === colTab ? 'on' : ''; b.addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('select'); colTab = id; shopKeep = null; renderCollection(); }); tabs.appendChild(b); }
    const box = $('#colBody'); box.innerHTML = ''; box.scrollTop = 0;
    const d = D();
    const head = document.createElement('div'); head.className = 'colhead';
    const own = (k) => Object.keys(d.un[k] || {}).length;
    head.innerHTML = `<b>LV ${d.level}</b><span>💎 ${d.crystals}</span><span>${Object.keys(d.ach).length}/${P.ACH.length} achievements</span><span>${own('sticker')}/${Object.keys(P.STICKERS).length} stickers</span><span>${own('title')}/${Object.keys(P.TITLES).length} titles</span>`;
    box.appendChild(head);
    const grid = document.createElement('div'); grid.className = 'colgrid ' + colTab; box.appendChild(grid);
    const card = (html, cls, fn) => { const b = document.createElement('button'); b.className = 'ccard ' + (cls || ''); b.innerHTML = html; if (fn) b.addEventListener('click', (e) => { e.stopPropagation(); fn(b); }); grid.appendChild(b); return b; };
    if (colTab === 'fighters') {
      for (const def of KF.ROSTER) {
        const lk = !P.fighterUnlocked(def.id);
        const b = card(`<canvas width="64" height="64" class="pt"></canvas><div><b>${lk ? '🔒 ' : ''}${esc(def.name)}</b> <span>${lk ? esc(P.HOW['fighter:' + def.id] || '') : esc(def.title) + (def.assist ? ' · Assist: ' + esc(def.assist.name) : '')}</span><div class="forms">${def.forms.map((f, i) => P.formUnlocked(def.id, i) ? `<span style="color:${f.aura};border-color:${f.aura}">${f.name}</span>` : `<span class="lk" data-how="${esc(P.HOW['form:' + def.id + ':' + i] || '')}">🔒 ${f.name}</span>`).join('')}</div><div class="pals"></div></div>`, 'fighter' + (lk ? ' locked' : ''));
        try { const cv = b.querySelector('canvas'), R = Math.min(3, Math.max(1, devicePixelRatio || 1)); cv.width = cv.height = Math.round(64 * R); cv.getContext('2d').drawImage(KF.v3.icon(def, 0, 0), 0, 0, cv.width, cv.height); } catch (e) {} // v3.9.2: DPR-sized
        const pals = b.querySelector('.pals');
        KF.PALETTES.forEach((pn, i) => { const ok = P.palUnlocked(def.id, i); const c = document.createElement('canvas'), R = Math.min(3, Math.max(1, devicePixelRatio || 1)); c.width = c.height = Math.round(40 * R); c.title = pn; if (ok) { try { c.getContext('2d').drawImage(KF.v3.icon(def, i, 0), 0, 0, c.width, c.height); } catch (e) {} } else c.className = 'lk'; c.dataset.how = ok ? pn : '🔒 ' + pn + ': ' + (P.HOW['pal:' + i] || ''); pals.appendChild(c); });
        b.addEventListener('click', (e) => { const t = e.target.closest('[data-how]'); if (t) { e.stopPropagation(); P.toast(t.dataset.how.startsWith('🔒') || t.classList.contains('lk') ? 'HOW TO UNLOCK' : 'PALETTE', t.dataset.how || t.textContent); } });
      }
    } else if (colTab === 'stages') {
      KF.STAGES.forEach((st, i) => {
        const lk = !P.stageUnlocked(st.id);
        const b = card(`<canvas width="320" height="180" class="stg"></canvas><div><b>${lk ? '🔒 ' : ''}${esc(st.name)}</b><span>${esc(lk ? P.HOW['stage:' + st.id] : st.desc)}</span></div>`, 'stage' + (lk ? ' locked' : ''));
        setTimeout(() => { try { const s2 = KF.buildStage(st.id, 0.4, false); KF.drawStage(b.querySelector('canvas').getContext('2d'), s2, { x: 0, y: -90, zoom: 0.62, groundY: -90 }, 320, 180, 0); } catch (e) {} }, 20 * i);
      });
      const n = document.createElement('p'); n.className = 'fine'; n.textContent = 'Every stage also has a destroyed version: finish a fighter near the edge with a heavy hit (super, meteor, smash or launcher) to break it.'; box.appendChild(n);
    } else if (colTab === 'titles') {
      for (const k in P.TITLES) {
        const ok = P.has('title', k), on = d.title === k;
        card(`<b>${ok ? '“' + esc(P.TITLES[k]) + '”' : '???'}</b><span>${on ? 'EQUIPPED' : ok ? 'Tap to equip' : esc(sourceOf('title', k))}</span>`, (ok ? '' : 'locked') + (on ? ' on' : ''), () => { if (!ok) return; d.title = k; P.save(); KF.sfx('select'); renderCollection(); });
      }
    } else if (colTab === 'stickers') {
      for (const k in P.STICKERS) {
        const ok = P.has('sticker', k), on = d.sticker === k;
        const b = card(`<canvas width="64" height="64"></canvas><b>${ok ? esc(P.STICKERS[k][0]) : '???'}</b><span>${on ? 'EQUIPPED' : ok ? 'Tap to equip' : esc(sourceOf('sticker', k))}</span>`, (ok ? '' : 'locked') + (on ? ' on' : ''), () => { if (!ok) return; d.sticker = k; P.save(); KF.sfx('select'); renderCollection(); });
        { const cv = b.querySelector('canvas'), R = Math.min(3, Math.max(1, devicePixelRatio || 1)); cv.width = cv.height = Math.round(64 * R); P.drawSticker(cv.getContext('2d'), k, 64 * R); } // v3.9.2: DPR-sized
      }
    } else if (colTab === 'ach') {
      for (const a of P.ACH) {
        const ok = !!d.ach[a.id];
        card(`<b>${ok ? '★ ' : '☆ '}${esc(a.name)}</b><span>${esc(a.desc)}</span><i>+${a.crystals} 💎${a.reward ? ' · ' + esc(P.nameOf(a.reward[0], a.reward[1])) : ''}</i>`, ok ? 'got' : 'locked');
      }
    } else if (colTab === 'stats') {
      const s = d.stats;
      const rows = [['Matches', s.matches], ['Wins', s.wins], ['Losses', s.losses], ['KOs', s.kos], ['Longest combo', s.maxCombo], ['Total hits', s.hits], ['Meteor supers', s.meteors], ['Supers', s.supers], ['Tag-ins', s.tags], ['Assists', s.assists], ['Rush Grabs', s.rushes], ['Rush breaks', s.rushBreaks], ['Ki blasts reflected', s.reflects], ['Sparking Blasts', s.sparks], ['Wishes', s.wishes], ['Stages destroyed', s.stageBreaks], ['Dramatic finishes', s.dramas], ['Perfect wins', s.perfects], ['Survival best', d.survival.best], ['Missions cleared', Object.keys(d.missions).length + '/' + KF.MISSIONS.length], ['Story chapters', Object.keys(d.story.done).length], ['Time played', Math.round(s.timePlayed / 60) + ' min']];
      for (const t of KF.ARCADE) rows.push(['Arcade ' + t.name, d.arcade[t.id] ? d.arcade[t.id].rank + ' · ' + d.arcade[t.id].score : '—']);
      for (const def of KF.ROSTER) { const f = s.fighters[def.id]; if (f) rows.push([def.name, `${f.wins}W / ${f.played} played`]); }
      grid.innerHTML = '<table class="keys">' + rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td></tr>`).join('') + '</table>';
    } else if (colTab === 'shop') {
      // v3.9.2 shop: sections, sharp DPR-sized previews (outfits show the outfit, titles a title ribbon), clear price / state
      // pills, two-tap confirm (no accidental buys while scrolling) and the scroll position kept after a purchase.
      grid.className = 'colgrid shop392';
      const R = Math.min(3, Math.max(1, devicePixelRatio || 1)), now = Date.now();
      const fid = (it) => (it.kind === 'pal' ? it.key.split(':')[0] : it.kind === 'costume' ? it.key : null);
      const stOf = (it) => { const f = fid(it); return P.has(it.kind, it.key) ? 'own' : f && !P.fighterUnlocked(f) ? 'lock' : d.crystals < it.cost ? 'poor' : 'buy'; };
      const ORD = { buy: 0, poor: 1, lock: 2, own: 3 };
      const SECT = [['pal', 'Palettes', 'New colours for a fighter'], ['costume', 'Outfits', 'A second outfit for a fighter'], ['sticker', 'Stickers', 'Shown on your profile card'], ['title', 'Titles', 'Shown under your name']];
      const tip = document.createElement('p'); tip.className = 'shoptip'; tip.textContent = 'Tap an item, then tap again to buy. Earn crystals by winning matches, clearing missions and story chapters, and from achievements.';
      box.insertBefore(tip, grid);
      for (const [kind, title, sub] of SECT) {
        const items = P.SHOP.filter((x) => x.kind === kind).map((it, i) => ({ it, st: stOf(it), i }));
        if (!shopKeep) shopKeep = {};
        const kk = shopKeep[kind]; if (kk) items.sort((a, b) => kk.indexOf(a.it.key) - kk.indexOf(b.it.key)); else { items.sort((a, b) => ORD[a.st] - ORD[b.st] || a.it.cost - b.it.cost || a.i - b.i); shopKeep[kind] = items.map((x) => x.it.key); }
        if (!items.length) continue;
        const h = document.createElement('div'); h.className = 'shophead'; h.innerHTML = `<b>${esc(title)}</b><span>${esc(sub)} · ${items.filter((x) => x.st === 'own').length}/${items.length} owned</span>`; grid.appendChild(h);
        for (const { it, st } of items) {
          const f = fid(it), def = f && byId(f), full = P.nameOf(it.kind, it.key), dot = full.indexOf(' · ');
          const top = def && dot > 0 ? full.slice(0, dot) : '', name = def && dot > 0 ? full.slice(dot + 3) : full;
          const pill = st === 'own' ? '<em class="own">✓ OWNED</em>' : st === 'lock' ? `<em class="lock">🔒 LOCKED</em>` : st === 'poor' ? `<em class="poor">${it.cost} 💎 · need ${it.cost - d.crystals} more</em>` : `<em class="price">${it.cost} 💎</em>`;
          const b = card(`<canvas class="si"></canvas><div class="sx">${top ? `<small>${esc(top)}</small>` : ''}<b>${esc(name)}</b>${pill}</div>`, 's392 ' + st, () => {
            if (st === 'own') { KF.sfx('select'); P.toast('OWNED', full); return; }
            if (st === 'lock') { KF.sfx('back'); P.toast('LOCKED', 'Unlock ' + (def ? def.name : 'this fighter') + ' first: ' + (P.HOW['fighter:' + f] || 'keep playing')); return; }
            if (st === 'poor') { KF.sfx('back'); P.toast('Not enough crystals', 'You need ' + (it.cost - d.crystals) + ' more. Win matches, clear missions and earn achievements.'); return; }
            if (!b._arm || Date.now() - b._arm > 4000) { // first tap: arm
              for (const o of grid.querySelectorAll('.s392.arm')) { o.classList.remove('arm'); o._arm = 0; const e = o.querySelector('em.price'); if (e) e.textContent = e.dataset.p; }
              b._arm = Date.now(); b.classList.add('arm'); const e = b.querySelector('em.price'); if (e) { e.dataset.p = e.textContent; e.textContent = 'CONFIRM · ' + it.cost + ' 💎'; }
              KF.sfx('select'); clearTimeout(b._t); b._t = setTimeout(() => { b._arm = 0; b.classList.remove('arm'); if (e) e.textContent = e.dataset.p; }, 4000); return;
            }
            const r = P.buy(it);
            if (r === 'ok') { KF.sfx('transform'); P.toast('BOUGHT!', full + ' · ' + d.crystals + ' 💎 left'); const y = box.scrollTop; renderCollection(); box.scrollTop = y; }
            else { KF.sfx('back'); P.toast(r === 'poor' ? 'Not enough crystals' : r === 'locked' ? 'LOCKED' : 'OWNED', full); }
          });
          const cv = b.querySelector('canvas'), S0 = 56; cv.width = cv.height = Math.round(S0 * R); const g = cv.getContext('2d');
          try {
            if (it.kind === 'sticker') P.drawSticker(g, it.key, S0 * R);
            else if (it.kind === 'pal') g.drawImage(KF.v3.icon(def, +it.key.split(':')[1], 0), 0, 0, cv.width, cv.height);
            else if (it.kind === 'costume') { const pc = KF.renderPortrait(def, 0, 44, 44, { zoom: 1.25, footY: (17 + 56.4 * def.scale * 1.25) / 44, dx: -4 * def.scale, costume: 1, dpr: cv.width / 44 }); g.drawImage(pc, 0, 0, cv.width, cv.height); }
            else { // title ribbon (cel: ink outline, 2 tones)
              const k = cv.width / 56; g.scale(k, k); g.lineJoin = 'round';
              g.beginPath(); g.moveTo(4, 18); g.lineTo(52, 18); g.lineTo(46, 28); g.lineTo(52, 38); g.lineTo(4, 38); g.lineTo(10, 28); g.closePath();
              g.fillStyle = '#ffd23a'; g.fill(); g.fillStyle = '#e0a21a'; g.fillRect(8, 31, 40, 6); g.lineWidth = 3; g.strokeStyle = '#1a0f1e'; g.stroke();
              g.fillStyle = '#1a0f1e'; g.font = '900 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TITLE', 28, 28.5);
            }
          } catch (e) { /* preview is decoration */ }
          if (st === 'lock') cv.classList.add('lk');
        }
      }
    }
  }
  S.renderCollection = renderCollection;

  // ---------------- settings: save backup ----------------
  function saveInfo() {
    const d = D();
    $('#saveInfo').textContent = `Level ${d.level} · ${Object.keys(d.ach).length} achievements · ${Object.keys(d.story.done).length} chapters · last saved ${new Date(d.updated).toLocaleString()}` + (P.loadedFrom === 'backup' || P.loadedFrom === 'daily' ? ' · restored from auto-backup' : '');
  }
  const msg = (t, bad) => { const el = $('#saveMsg'); el.textContent = t; el.style.color = bad ? '#ff8a8a' : '#7dff5a'; };
  let resetArm = 0;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-save]'); if (!b) return;
    e.stopPropagation(); KF.sfx('select');
    const a = b.dataset.save, ta = $('#saveCode');
    if (a === 'download') { try { P.save(true); P.exportFile(); msg('Backup file downloaded. Keep it somewhere safe.'); } catch (err) { msg('Download failed: ' + err.message + '. Use "Show backup code" instead.', true); } }
    if (a === 'copy') { ta.classList.remove('hidden'); ta.value = P.exportText(); ta.readOnly = true; $('#saveCopy').classList.remove('hidden'); $('#saveImport').classList.add('hidden'); ta.select(); msg('This code is your whole save. Copy it into a note to keep it.'); }
    if (a === 'clip') { const t = ta.value; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => msg('Copied to clipboard.'), () => { ta.select(); try { document.execCommand('copy'); msg('Copied.'); } catch (err) { msg('Select the text and copy it by hand.', true); } }); }
    if (a === 'paste') { ta.classList.remove('hidden'); ta.readOnly = false; ta.value = ''; ta.focus(); $('#saveImport').classList.remove('hidden'); $('#saveCopy').classList.add('hidden'); msg('Paste your backup code, then press Import code.'); }
    if (a === 'import') { const r = P.importText(ta.value); msg(r.msg, !r.ok); if (r.ok) { ta.value = ''; ta.classList.add('hidden'); $('#saveImport').classList.add('hidden'); saveInfo(); } }
    if (a === 'file') $('#saveFile').click();
    if (a === 'restore') { const ok = P.restoreBackup(); msg(ok ? 'Restored the previous auto-backup.' : 'No auto-backup found yet.', !ok); saveInfo(); }
    if (a === 'reset') {
      if (Date.now() - resetArm > 4000) { resetArm = Date.now(); msg('Tap "Reset all progress" again within 4 seconds to confirm. (Your current save goes into the auto-backup.)', true); return; }
      resetArm = 0; P.reset(); msg('Progress reset. "Restore auto-backup" brings it back.'); saveInfo();
    }
  });
  $('#saveFile').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { const r = P.importText(rd.result); msg(r.msg, !r.ok); saveInfo(); };
    rd.onerror = () => msg('Could not read that file.', true);
    rd.readAsText(f); e.target.value = '';
  });
  const oldOnShow = KF.onShow;
  KF.onShow = function (id) { oldOnShow(id); if (id === 'settings') { saveInfo(); $('#saveMsg').textContent = ''; } };

  // first run toast / initial checks
  setTimeout(() => { try { P.checkAll(); renderProfile(); if (P.loadedFrom === 'backup' || P.loadedFrom === 'daily') P.toast('Save restored', 'The main save was damaged, so the auto-backup was loaded'); if (P.loadedFrom === 'reset-corrupt') P.toast('Save damaged', 'Started fresh. Import a backup in Settings if you have one', 'bad'); } catch (e) { window.__kfErr && window.__kfErr(e.stack || e.message); } }, 300);
  renderProfile();
})();
