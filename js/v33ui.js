// v3.3 modes and menus: replays, training extras (record/playback dummy, dummy HP, CPU level, always-counter),
// Battle Tutorial, local Tournament (pass the phone), Raid vs the Hollow Colossus, Side Story Arc 5, Arcade EX route,
// results stats, player card, capsule machine, assist loadout, keyboard remap, gamepads, touch size/opacity, unlocks.
'use strict';
(function () {
  const $ = (s) => document.querySelector(s);
  const ui = KF.ui, P = KF.progress, V = KF.v3, GP = KF.Game.prototype;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const D = () => P.data;
  const byId = (id) => KF.fighterById(id);
  const err = (e) => { if (window.__kfErr) window.__kfErr(e && (e.stack || e.message) || e); };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const X = () => { const d = D(); if (!d.v33 || typeof d.v33 !== 'object') d.v33 = {}; const x = d.v33; x.tourney = x.tourney || { wins: 0, played: 0 }; x.raid = x.raid || {}; x.tut = x.tut || {}; x.caps = x.caps || 0; if (!d.assistPick || typeof d.assistPick !== 'object') d.assistPick = {}; return x; };
  KF.v33ui = {};

  // ---------------- settings defaults + touch options ----------------
  for (const [k, v] of [['touchSize', 1], ['touchAlpha', 1], ['damage', true]]) if (KF.settings[k] == null) KF.settings[k] = v;
  function applyTouch() { document.documentElement.style.setProperty('--tAlpha', String(KF.settings.touchAlpha || 1)); try { if (ui.pad && ui.pad.players.length) ui.pad.layout(); } catch (e) {} }
  KF.onSetting = (k) => { if (k === 'touchSize' || k === 'touchAlpha') applyTouch(); };
  applyTouch();

  // ---------------- generic modal ----------------
  const xm = document.createElement('section'); xm.id = 'xmodal'; xm.className = 'screen modal hidden';
  xm.innerHTML = '<div class="panel choose xpanel"><h2 id="xmTitle"></h2><div id="xmBody"></div><div id="xmBtns" class="row wrap xbtns"></div></div>';
  document.body.appendChild(xm);
  xm.addEventListener('pointerdown', (e) => e.stopPropagation());
  function modal(title, html, buttons, wide) {
    $('#xmTitle').textContent = title || ''; $('#xmBody').innerHTML = html || '';
    xm.querySelector('.xpanel').classList.toggle('wide2', !!wide);
    const bx = $('#xmBtns'); bx.innerHTML = '';
    for (const b of buttons || [{ label: 'Close' }]) {
      const el = document.createElement('button'); el.className = 'pill' + (b.big ? ' go' : ''); el.textContent = b.label;
      el.addEventListener('click', (e) => { e.stopPropagation(); KF.sfx(b.back ? 'back' : 'select'); if (!b.keep) ui.modal('xmodal', false); if (b.fn) b.fn(el); });
      bx.appendChild(el);
    }
    ui.modal('xmodal', true);
    return $('#xmBody');
  }
  KF.v33ui.modal = modal;

  // ---------------- unlocks, titles, stickers, shop ----------------
  Object.assign(P.TITLES, { 'story-5': 'Dawn and Iron', 'story-6': 'Hollow Crown', 'tourney-champ': 'Tournament Champion', 'raid-breaker': 'Colossus Breaker', 'raid-legend': 'Star Toppler', graduate: 'Graduate', lucky: 'Lucky Star', 'counter-king': 'Counter King' });
  Object.assign(P.STICKERS, { capsule: ['Capsule', '#7ff0ff'], anvil: ['Anvil', '#ff8a3a'], lance: ['Dawn Lance', '#ffd9a0'], trophy: ['Trophy', '#ffd23a'] });
  Object.assign(P.HOW, {
    'fighter:mira': 'Finish Side Story chapter 5-2, or reach level 8',
    'fighter:juno': 'Finish Side Story Arc 5 (Dawn and Iron), or reach level 16',
    'form:mira:2': 'Clear the Raid on Normal, or reach level 38',
    'form:juno:2': 'Win a Tournament, or reach level 48',
    'stage:forge': 'Finish Side Story chapter 5-1, or reach level 9',
    'stage:ring': 'Win a Tournament, or clear the Raid',
    'pal:5': 'Shop (300 crystals) or the Capsule Machine',
    'pal:6': 'Capsule Machine (100 crystals a pull)',
    'pal:7': 'Capsule Machine (100 crystals a pull)',
    'title:story-5': 'Finish Side Story Arc 5', 'title:story-6': 'Finish Side Story Arc 6 (after Arc 4)', 'title:tourney-champ': 'Win a Tournament', 'title:raid-breaker': 'Clear the Raid on Normal',
    'title:raid-legend': 'Clear the Raid on Legend', 'title:graduate': 'Finish the Battle Tutorial', 'title:lucky': 'Capsule Machine', 'title:counter-king': 'Land 50 counter hits',
    'sticker:capsule': 'Capsule Machine', 'sticker:anvil': 'Capsule Machine', 'sticker:lance': 'Capsule Machine', 'sticker:trophy': 'Win a Tournament',
  });
  for (const id of ['mira', 'juno']) P.SHOP.unshift({ kind: 'pal', key: id + ':3', cost: 200 });
  for (const def of KF.ROSTER) P.SHOP.push({ kind: 'pal', key: def.id + ':5', cost: 300 });
  const oCheck = P.checkAll;
  P.checkAll = function () {
    oCheck.apply(this, arguments);
    try {
      const d = D(), x = X(), fl = d.story.flags, dn = d.story.done;
      const R = (cond, kind, key) => { if (cond && !P.has(kind, key)) P.grant(kind, key); };
      R(dn['5-2'] || d.level >= 8, 'fighter', 'mira');
      R(fl.arc5 || d.level >= 16, 'fighter', 'juno');
      R(dn['5-1'] || d.level >= 9, 'stage', 'forge');
      R(x.tourney.wins > 0 || x.raid.normal || x.raid.legend, 'stage', 'ring');
      R(x.raid.normal || x.raid.legend || d.level >= 38, 'form', 'mira:2');
      R(x.tourney.wins > 0 || d.level >= 48, 'form', 'juno:2');
      R(fl.arc5, 'title', 'story-5'); R(fl.arc6, 'title', 'story-6'); R(x.tourney.wins > 0, 'title', 'tourney-champ'); R(x.tourney.wins > 0, 'sticker', 'trophy');
      R(x.raid.normal || x.raid.legend, 'title', 'raid-breaker'); R(x.raid.legend, 'title', 'raid-legend');
      R(x.tut.done, 'title', 'graduate'); R((x.counters || 0) >= 50, 'title', 'counter-king');
    } catch (e) { err(e); }
  };

  // ---------------- side story: Arc 5 ----------------
  const N = 'narrator';
  if (KF.STORY && !KF.STORY.ARCS.find((a) => a.n === 5)) {
    KF.STORY.ARCS.push({ n: 5, name: 'Dawn and Iron', lead: 'mira', opensAfter: 1, blurb: 'Side story: a lancer from the eastern dawn and a mechanic with iron fists. (Opens after Arc 1.)' });
    KF.STORY.CH.push(
      { id: '5-1', arc: 5, title: 'The Ashen Forge', stage: 'forge',
        pre: [[N, 'Far from the valley, a forge burns under a mountain of ash.'], ['juno', 'Big guy! You stepped on my workshop. Again.'], ['brakk', 'BRAKK WAS LOOKING FOR THE STAR CORE. YOUR SHED WAS IN THE WAY.'], ['juno', 'My shed. My gauntlets. My turn.']],
        fight: { p: ['juno'], e: ['brakk'], diff: 'easy' },
        post: [['brakk', 'Small woman. Big hands. Brakk respects this.'], ['juno', 'You owe me a roof.'], [N, 'In the smoke, a figure with a golden lance watches from the ridge.']] },
      { id: '5-2', arc: 5, title: 'Lance at Daybreak', stage: 'temple',
        pre: [['mira', 'Vela Noct. The eastern shrines say you stole their dusk.'], ['vela', 'I borrowed it. Darkness is not something you can own, sunshine.'], ['mira', 'Then I will borrow it back.']],
        fight: { p: ['mira'], e: ['vela'], diff: 'normal' },
        post: [['vela', 'Fine. Take your sunrise. It hurts my eyes anyway.'], ['mira', 'The Starfall Ring opens tonight. Every fighter in the land will be there.'], [N, 'Mira Solenne joins your roster.']] },
      { id: '5-3', arc: 5, title: 'Sparks Fly', stage: 'forge',
        pre: [['kiro', 'Are those ROCKET GAUNTLETS? Can I try them? Can I break them?'], ['juno', 'You can try to break them. Nobody has yet.'], ['kiro', 'Challenge accepted!']],
        fight: { p: ['juno'], e: ['kiro'], diff: 'normal' },
        post: [['kiro', 'They are so heavy... how do you even lift your arms?'], ['juno', 'Practice. Lots of it.'], ['mira', 'Juno Kade. You fight well. Partner with me at the Ring?'], ['juno', 'Only if you carry the snacks.']] },
      { id: '5-4', arc: 5, title: 'Starfall Ring', stage: 'ring', boss: true,
        pre: [[N, 'The Starfall Ring floats above the clouds. The crowd roars.'], ['kaizen', 'New faces. Good. I was getting bored of Kiro.'], ['sora', 'Two on two. No holding back.'], ['mira', 'Dawn and Iron, Juno.'], ['juno', 'Dawn and Iron.']],
        fight: { p: ['mira', 'juno'], e: ['kaizen', 'sora'], diff: 'hard', mods: [null, { power: 1.05 }] },
        post: [['kaizen', 'Ha! I like these two.'], ['sora', 'Next time I won\'t go easy.'], ['juno', 'You weren\'t going easy.'], [N, 'SIDE STORY COMPLETE. Juno Kade joins your roster.']], ends: 5 },
    );
  }

  // ---------------- side story Arc 6: the Hollow Crown (villain side, play as Zerath) ----------------
  if (KF.STORY && !KF.STORY.ARCS.find((a) => a.n === 6)) {
    KF.STORY.ARCS.push({ n: 6, name: 'The Hollow Crown', lead: 'zerath', opensAfter: 4, blurb: 'Villain side story: Zerath before the singularity. Who was he before the dark? (Opens after Arc 4.)' });
    KF.STORY.CH.push(
      { id: '6-1', arc: 6, title: 'Cold Open', stage: 'citadel',
        pre: [[N, 'Before the Hollow Star woke, the Void Citadel was silent.'], ['zerath', 'Hollow copies. Obedient. Empty. This is the army I was promised.'], ['vela', 'You made them from my shadow, Zerath. Return it.'], ['zerath', 'Take it back, if you can carry it.']],
        fight: { p: ['zerath'], e: ['vela'], diff: 'normal' },
        post: [['vela', '...Your shadow is colder than I remember.'], ['zerath', 'It is no longer mine. Or yours.']] },
      { id: '6-2', arc: 6, title: 'The Student', stage: 'glacier',
        pre: [['nyra', 'I saw you in a dream, Zerath. You were smiling. You looked like a boy.'], ['zerath', 'Dreams lie. I was never a boy.'], ['nyra', 'Then why do you hold the star core so gently?']],
        fight: { p: ['zerath'], e: ['nyra'], diff: 'normal' },
        post: [['nyra', 'There. Under the armour. Someone is still listening.'], ['zerath', '...Silence. The Star calls.']] },
      { id: '6-3', arc: 6, title: 'Collapse', stage: 'ring', boss: true,
        pre: [[N, 'The Hollow Crown pulses. Every light in the Citadel bends toward it.'], ['kaizen', 'Zerath! I will end this before it starts!'], ['zerath', 'You are the spark that lit it, Kaizen. Watch what you made.']],
        fight: { p: ['zerath'], e: ['kaizen'], diff: 'hard', mods: [{ allForms: true }, { power: 1.05 }] },
        post: [['zerath', 'The crown is quiet at last...'], [N, 'VILLAIN SIDE STORY COMPLETE.']], ends: 6 },
    );
  }

  // ---------------- arcade EX route ----------------
  const DIFF_UP = { easy: 'normal', normal: 'hard', hard: 'legend', legend: 'legend' };
  KF.arcadeEX = function (run, sc) {
    let txt = '';
    const prev = run.fights[run.i - 1];
    if (prev && prev.ex) { run.score += 400; txt += ' · EX bonus +400'; }
    const nx = run.fights[run.i];
    if (sc >= 2400 && nx && !nx.ex && !nx.boss && !nx.rival && !run.exUsed) {
      run.exUsed = true; nx.ex = true; nx.name = '⚡ EX CHALLENGER';
      const n = nx.e.length, strong = P.fighterUnlocked('zerath') ? 'zerath' : 'brakk';
      nx.e = [strong].concat(nx.e.filter((x) => x !== strong)).slice(0, n);
      nx.diff = DIFF_UP[nx.diff] || 'hard'; nx.mods = [null, { power: 1.12, hpMul: 1.15, form: 1, allForms: true }];
      txt += ' · ⚡ EX ROUTE: a stronger challenger appears!';
    }
    return txt;
  };

  // ---------------- replays ----------------
  const RKEY = 'kifighter-replays-v1', RMAX = 10;
  const snap = (I) => { let b = ''; for (const k in I.buf) if (I.buf[k] > 0) b += k + ':' + I.buf[k] + ','; return b + '|' + (I.held.block ? 1 : 0) + (I.held.charge ? 1 : 0) + '|' + (I.x || 0) + '|' + (I.y || 0) + '|' + (I.mash || 0) + '|' + (I.prevBlock ? 1 : 0); };
  const apply = (I, s) => {
    const [b, h, x, y, m, pb] = s.split('|'); I.buf = {};
    for (const e of b.split(',')) if (e) { const j = e.lastIndexOf(':'); I.buf[e.slice(0, j)] = +e.slice(j + 1); }
    I.held.block = h[0] === '1'; I.held.charge = h[1] === '1'; I.x = +x; I.y = +y; I.mash = +m; I.prevBlock = pb === '1';
  };
  const chk = (g) => { let s = 0; for (const t of g.team) for (const f of t) s += f.hp * 3 + f.x * 7 + f.y * 11 + (f.ki || 0); return Math.round(s * 100) / 100; };
  function loadReplays() { try { const a = JSON.parse(localStorage.getItem(RKEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveReplays(a) { try { localStorage.setItem(RKEY, JSON.stringify(a.slice(-RMAX))); return true; } catch (e) { return false; } }
  function startRecording(g, cfg) {
    const c = {}; for (const k in cfg) { const v = cfg[k]; if (typeof v !== 'function' && k !== 'replay') c[k] = v; }
    try { Object.assign(c, JSON.parse(JSON.stringify(c))); } catch (e) { return; }
    c.mode = g.opts.mode; c.difficulty = g.opts.difficulty; c.stage = g.opts.stage;
    if (c.rounds == null) c.rounds = KF.settings.rounds; if (c.time == null) c.time = KF.settings.time;
    c.assistPick = g.team.map((t) => t.map((f) => f.assistIdx || 0));
    const forms = {}; for (const t of g.team) for (const f of t) f.def.forms.forEach((x, i) => { forms[f.def.id + ':' + i] = !!P.formUnlocked(f.def.id, i); });
    const ins = g.opts.inputs;
    const R = g._rec = { v: 1, cfg: c, forms, s0: [[], []], s1: [[], []], wish: [], chk: [], n: 0, call: [0, 0], init: ins.map(snap), end: ins.map(snap),
      human: ins.map((I) => !!I.isHuman), lv: ins.map((I) => (I.L && I.L.name) || null), date: Date.now(),
      names: g.team.map((t) => t.map((f) => f.def.id)), pals: g.team.map((t) => t.map((f) => f.pal || 0)) };
    ins.forEach((I, s) => {
      if (!I.update) return;
      const ou = I.update;
      I.update = function (gg) { const b = snap(this); const r = ou.apply(this, arguments); const RR = gg && gg._rec; if (RR) { const v = snap(this); if (v !== b) RR.s1[s].push([RR.n, RR.call[s], v]); RR.call[s]++; } return r; };
    });
  }
  class Playback extends KF.Input {
    constructor(rec, s) { super(); this.isHuman = rec.human[s]; this.side = s; if (rec.lv[s]) this.L = Object.assign({}, KF.AI_LEVELS[rec.lv[s]] || {}, { name: rec.lv[s] }); }
    update(g) { const PB = g._pb; if (!PB) return; const k = PB.n + ':' + PB.call[this.side]; PB.call[this.side]++; const v = PB.s1[this.side].get(k); if (v != null) apply(this, v); }
  }
  KF.replay = {
    inputs(cfg) {
      const rec = cfg.replay; KF._rpForms = rec.forms;
      const ins = [new Playback(rec, 0), new Playback(rec, 1)]; ins.forEach((I, s) => apply(I, rec.init[s]));
      return ins;
    },
    last: null, load: loadReplays,
    play(rec, back) {
      const cfg = Object.assign({}, rec.cfg, { replay: rec, noIntro: rec.cfg.noIntro,
        onEnd: (r, g) => { const pb = g._pb; ui.showResult(r, { title: 'REPLAY END', sub: pb && pb.desync ? 'This replay drifted from the original (older version?)' : rec.names.map((t) => t.map((id) => byId(id).name.split(' ')[0]).join(' + ')).join('  vs  '), quote: '', gain: '', buttons: [{ label: 'Watch again', big: true, fn: () => KF.replay.play(rec, back) }, { label: 'Replays', fn: () => { ui.endGame(); openReplays(); } }, { label: 'Main menu', fn: () => { ui.endGame(); ui.show('title'); } }] }); },
        exitTo: () => openReplays(), onQuit: () => {} });
      ui.startGame(cfg);
    },
  };
  const oFU = P.formUnlocked;
  P.formUnlocked = function (id, i) { if (KF._rpForms && ui.lastCfg && ui.lastCfg.replay) return !!KF._rpForms[id + ':' + i] || !i; return oFU.apply(this, arguments); };
  function setupPlayback(g, cfg) {
    const rec = cfg.replay;
    const toMap = (arr, key) => { const m = new Map(); for (const e of arr) m.set(key(e), e[e.length - 1]); return m; };
    g._pb = { n: 0, call: [0, 0], s0: rec.s0.map((a) => toMap(a, (e) => e[0])), s1: rec.s1.map((a) => toMap(a, (e) => e[0] + ':' + e[1])), wish: {}, chk: new Map(rec.chk), len: rec.n, speed: 1, paused: false, desync: false };
    for (const w of rec.wish) (g._pb.wish[w[0]] = g._pb.wish[w[0]] || []).push(w);
    g.onWish = () => {};
    const step = GP.step;
    g.step = function () { const PB = this._pb; if (PB.paused) return; for (let i = 0; i < PB.speed; i++) { if (PB.n > PB.len + 900 && this.phase !== 'over') { this.phase = 'over'; if (this.onMatchEnd) this.onMatchEnd({ winner: null }); return; } step.call(this); } };
    document.body.classList.add('replaying'); rpBar.classList.remove('hidden'); syncRp(g);
  }
  const oGrant = V.grantWish;
  V.grantWish = function (g, side, choice) { if (g && g._rec && !g._inStep) g._rec.wish.push([g._rec.n, side, choice]); return oGrant.apply(this, arguments); };
  // replay bar
  const rpBar = document.createElement('div'); rpBar.id = 'rpBar'; rpBar.className = 'hidden';
  rpBar.innerHTML = '<b>▶ REPLAY</b><button data-rp="pause">❚❚</button><button data-rp="speed">1×</button><button data-rp="exit">✕ EXIT</button><i id="rpT"></i>';
  document.body.appendChild(rpBar);
  rpBar.addEventListener('pointerdown', (e) => e.stopPropagation());
  rpBar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const g = ui.game; if (!g || !g._pb) return; KF.sfx('select');
    const a = b.dataset.rp;
    if (a === 'pause') g._pb.paused = !g._pb.paused;
    if (a === 'speed') g._pb.speed = g._pb.speed === 1 ? 2 : g._pb.speed === 2 ? 4 : 1;
    if (a === 'exit') { ui.endGame(); openReplays(); }
    syncRp(g);
  });
  function syncRp(g) { const pb = g && g._pb; if (!pb) return; rpBar.querySelector('[data-rp=pause]').textContent = pb.paused ? '▶' : '❚❚'; rpBar.querySelector('[data-rp=speed]').textContent = pb.speed + '×'; }
  setInterval(() => { const g = ui.game; if (g && g._pb && ui.screen === 'game') { const t = $('#rpT'); if (t) t.textContent = Math.min(100, Math.round(g._pb.n / Math.max(1, g._pb.len) * 100)) + '%' + (g._pb.desync ? ' · drift' : ''); } }, 250);
  function openReplays() {
    const list = loadReplays();
    const rows = list.slice().reverse().map((r, k) => {
      const i = list.length - 1 - k, dt = new Date(r.date), mins = Math.floor(r.n / 3600), secs = Math.round(r.n / 60) % 60;
      const vs = r.names.map((t) => t.map((id) => esc(byId(id).name.split(' ')[0])).join(' + ')).join(' <i>vs</i> ');
      return `<div class="rprow"><div><b>${vs}</b><span>${esc((r.cfg.mode || '').toUpperCase())} · ${dt.toLocaleDateString()} ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${mins}:${String(secs).padStart(2, '0')}${r.result ? ' · ' + esc(r.result) : ''}</span></div><button class="pill go" data-play="${i}">▶ Watch</button><button class="pill danger" data-del="${i}">Delete</button></div>`;
    }).join('');
    const body = modal('REPLAYS', rows || '<p class="fine">No saved replays yet. After any match, press “Save replay” on the results screen. The last 10 are kept on this device.</p>', [{ label: 'Close', back: true }], true);
    body.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('announce'); ui.modal('xmodal', false); KF.replay.play(list[+b.dataset.play]); }));
    body.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('back'); list.splice(+b.dataset.del, 1); saveReplays(list); openReplays(); }));
  }
  KF.v33ui.openReplays = openReplays;

  // ---------------- per-game hooks: stats, recording, training, tutorial ----------------
  const oGS = KF.onGameStart;
  KF.onGameStart = function (g, cfg) {
    if (oGS) oGS(g, cfg);
    g._st = { dmg: [0, 0], hits: [0, 0], max: [0, 0], sup: [0, 0], sp: [0, 0], ctr: [0, 0], blk: [0, 0], ast: [0, 0], tag: [0, 0] };
    const prev = g.onEvent;
    g.onEvent = (t, d, gg) => {
      if (prev) prev(t, d, gg);
      const S = g._st, s = d && d.side;
      if (s === 0 || s === 1) {
        if (t === 'combo') { S.hits[s] += d.hits || 0; S.max[s] = Math.max(S.max[s], d.hits || 0); }
        else if (t === 'superStart' || t === 'meteor') S.sup[s]++; else if (t === 'special') S.sp[s]++; else if (t === 'counter') { S.ctr[s]++; if (s === 0 && !cfg.replay && !g.training && g.opts.inputs[0].isHuman) X().counters = (X().counters || 0) + 1; }
        else if (t === 'assist') S.ast[s]++; else if (t === 'tag') S.tag[s]++;
      }
      if (g._tut) g._tut.ev.push([t, d]);
    };
    document.body.classList.toggle('replaying', !!cfg.replay); rpBar.classList.toggle('hidden', !cfg.replay);
    document.body.classList.toggle('tut', !!cfg.tutorial);
    if (!cfg.tutorial) tutBox.classList.add('hidden');
    if (cfg.replay) { setupPlayback(g, cfg); return; }
    KF._rpForms = null;
    if (!g.training && !cfg.tutorial) startRecording(g, cfg);
    if (g.training) trainSetup(g, cfg);
    if (cfg.tutorial) tutSetup(g, cfg);
  };
  const oShow = KF.onShow;
  KF.onShow = function (id) { if (oShow) oShow(id); if (id !== 'game') { document.body.classList.remove('replaying', 'tut'); rpBar.classList.add('hidden'); tutBox.classList.add('hidden'); } };
  const oAH = GP.applyHit;
  GP.applyHit = function (att, def, h) {
    const hp = def ? def.hp : 0;
    const r = oAH.apply(this, arguments);
    const S = this._st;
    if (S && att && def && (att.side === 0 || att.side === 1)) { S.dmg[att.side] += Math.max(0, hp - def.hp); if (r === 'blocked') S.blk[def.side]++; }
    if (this._tut && r === 'blocked' && def && def.side === 0) this._tut.blk++;
    return r;
  };
  const oStep = GP.step;
  GP.step = function () {
    const R = this._rec, PB = this._pb, ins = this.opts.inputs;
    if (R) { for (let s = 0; s < 2; s++) { const v = snap(ins[s]); if (v !== R.end[s]) R.s0[s].push([R.n, v]); } R.call[0] = R.call[1] = 0; }
    else if (PB) {
      const n = PB.n; for (const w of PB.wish[n] || []) oGrant.call(V, this, w[1], w[2]);
      for (let s = 0; s < 2; s++) { const v = PB.s0[s].get(n); if (v != null) apply(ins[s], v); }
      PB.call[0] = PB.call[1] = 0;
    }
    if (this._trRec) trRecTick(this);
    if (!this._bondDone && this.phase === 'fight' && this.team) { this._bondDone = true; if (this.teamMode) applyBonds(this); }
    this._inStep = true; let r; try { r = oStep.apply(this, arguments); } finally { this._inStep = false; }
    if (R) { R.end = ins.map(snap); R.n++; if (R.n % 60 === 0) R.chk.push([R.n, chk(this)]); if (R.n > 60 * 60 * 12) this._rec = null; }
    else if (PB) { PB.n++; const c = PB.chk.get(PB.n); if (c != null && Math.abs(c - chk(this)) > 0.05) PB.desync = true; }
    if (this.training && this._dHp < 1) { const d = this.f[1]; if (!d.inCombo() && d.hp > d.maxHp * this._dHp) { d.hp = d.maxHp * this._dHp; d.redHp = Math.min(d.redHp || d.hp, d.maxHp); } }
    if (this._tut) tutTick(this);
    return r;
  };

  // ---------------- team bonds: friends on the same team start with extra ki ----------------
  KF.BONDS = [['kaizen', 'kiro', 'SPARK BOND'], ['sora', 'nyra', 'SKY SIBLINGS'], ['mira', 'juno', 'DAWN AND IRON'], ['brakk', 'juno', 'FORGE FRIENDS']];
  function applyBonds(g) {
    for (let s = 0; s < 2; s++) {
      const ids = g.team[s].map((f) => f.def.id);
      for (const [a, b, name] of KF.BONDS) if (ids.indexOf(a) >= 0 && ids.indexOf(b) >= 0) {
        for (const f of g.team[s]) if (f.def.id === a || f.def.id === b) f.ki = Math.min(100, (f.ki || 0) + 25);
        const f = g.f[s]; if (f && g.fx.announceSmall) g.fx.announceSmall(f, 'BOND: ' + name, '#ffd23a');
        g.emit('bond', { side: s, name });
      }
    }
  }
  KF.v33ui.applyBonds = applyBonds;

  // ---------------- results stats + save replay ----------------
  KF.onResult = function (r, g) {
    const S = g && g._st;
    let box = $('#resStats');
    if (!box) { box = document.createElement('div'); box.id = 'resStats'; $('#resGain').after(box); }
    box.innerHTML = '';
    if (S) {
      const two = !g.opts.inputs[1].isHuman ? [0] : [0, 1];
      const row = (s) => `<div class="stl"><b>${s ? 'P2' : two.length > 1 ? 'P1' : 'YOU'}</b> <span>DMG <i>${Math.round(S.dmg[s])}</i></span><span>BEST COMBO <i>${S.max[s]}</i></span><span>HITS <i>${S.hits[s]}</i></span><span>SUPERS <i>${S.sup[s]}</i></span><span>SPECIALS <i>${S.sp[s]}</i></span><span>COUNTERS <i>${S.ctr[s]}</i></span><span>BLOCKS <i>${S.blk[s]}</i></span></div>`;
      box.innerHTML = two.map(row).join('');
    }
    if (g && g._rec && g._rec.n > 120) {
      const R = g._rec; KF.replay.last = R;
      R.result = !r.winner ? 'Draw' : (r.winner.side === 0 ? (g.opts.inputs[0].isHuman ? 'P1 won' : 'Left won') : (g.opts.inputs[1].isHuman ? 'P2 won' : 'CPU won'));
      const b = document.createElement('button'); b.textContent = '💾 Save replay'; b.className = 'pill savrp';
      b.addEventListener('click', (e) => {
        e.stopPropagation(); if (b.disabled) return;
        const rec = Object.assign({}, R); delete rec.call; delete rec.end;
        const list = loadReplays(); list.push(rec);
        let ok = saveReplays(list); if (!ok) { list.splice(0, 3); ok = saveReplays(list); }
        KF.sfx(ok ? 'select' : 'back'); b.textContent = ok ? '✓ Saved' : 'No space'; b.disabled = true;
        if (ok) P.toast('REPLAY SAVED', 'Extras › Replays');
      });
      (box.querySelector('.stl') || box).appendChild(b);
    }
  };

  // ---------------- training extras ----------------
  const tb = $('#trainBar');
  tb.insertAdjacentHTML('beforeend', '<button data-tx="hp">HP: <b id="trHp">100%</b></button><button data-tx="lv">CPU: <b id="trLv">NORMAL</b></button><button data-tx="ctr">COUNTER: <b id="trCtr">OFF</b></button><button data-tx="rec">● <b id="trRec">REC</b></button><button data-tx="play">▶ <b id="trPlay">PLAY</b></button>');
  const TX = { hp: 1, lv: 'normal', ctr: false, rec: null };
  function syncTx(g) {
    $('#trHp').textContent = Math.round(TX.hp * 100) + '%'; $('#trLv').textContent = TX.lv.toUpperCase(); $('#trCtr').textContent = TX.ctr ? 'ON' : 'OFF';
    $('#trRec').textContent = g && g._trRec ? 'STOP' : TX.rec ? 'REC (' + (TX.rec.length / 60).toFixed(1) + 's)' : 'REC';
    $('#trPlay').textContent = g && g.dummyMode === 'play' ? 'STOP' : 'PLAY';
    $('#trDummy').textContent = (g && g.dummyMode === 'play' ? 'PLAYBACK' : (ui.trDummy || 'stand')).toUpperCase();
  }
  function trainSetup(g) { g._dHp = TX.hp; g.alwaysCounter = TX.ctr; const d = g.opts.inputs[1]; if (d && d.ai) d.ai.L = KF.AI_LEVELS[TX.lv]; if (g.f[1]) g.f[1].hp = g.f[1].maxHp * TX.hp; syncTx(g); }
  tb.querySelectorAll('[data-tx]').forEach((b) => {
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => {
      e.stopPropagation(); const g = ui.game; if (!g) return; KF.sfx('select');
      const a = b.dataset.tx;
      if (a === 'hp') { TX.hp = TX.hp === 1 ? 0.5 : TX.hp === 0.5 ? 0.25 : 1; g._dHp = TX.hp; g.f[1].hp = g.f[1].maxHp * TX.hp; }
      if (a === 'lv') { const L = ['easy', 'normal', 'hard', 'legend']; TX.lv = L[(L.indexOf(TX.lv) + 1) % 4]; const d = g.opts.inputs[1]; if (d.ai) d.ai.L = KF.AI_LEVELS[TX.lv]; }
      if (a === 'ctr') { TX.ctr = !TX.ctr; g.alwaysCounter = TX.ctr; }
      if (a === 'rec') { if (g._trRec) { TX.rec = g._trRec.fr; g._trRec = null; } else { g._trRec = { fr: [], prev: {} }; if (g.dummyMode === 'play') g.dummyMode = ui.trDummy || 'stand'; P.toast('RECORDING', 'Your moves are recorded for 10 s. The dummy can then play them back.'); } }
      if (a === 'play') { if (g.dummyMode === 'play') g.dummyMode = ui.trDummy || 'stand'; else if (TX.rec && TX.rec.length) { g._trRec = null; g.dummyMode = 'play'; g.opts.inputs[1].pt = 0; g.opts.inputs[1].clear(); } else P.toast('NOTHING RECORDED', 'Press REC first, then fight for a few seconds'); }
      syncTx(g);
    });
  });
  tb.querySelector('[data-tr=dummy]').addEventListener('click', () => setTimeout(() => syncTx(ui.game), 0));
  function trRecTick(g) {
    const I = g.opts.inputs[0], f = g.f[0], R = g._trRec, fr = { x: (I.x || 0) * f.facing, y: I.y || 0, b: I.held.block, c: I.held.charge, p: [] };
    for (const k in I.buf) if (I.buf[k] > (R.prev[k] || 0)) fr.p.push(k);
    R.prev = Object.assign({}, I.buf); for (const k in R.prev) R.prev[k] = Math.max(0, R.prev[k] - 1);
    R.fr.push(fr);
    if (R.fr.length >= 600) { TX.rec = R.fr; g._trRec = null; P.toast('RECORDED', '10 s saved. Press PLAY to make the dummy repeat it.'); syncTx(g); }
  }
  const oDU = KF.Dummy.prototype.update;
  KF.Dummy.prototype.update = function (g) {
    if (g.dummyMode === 'heavy') { // tutorial: a slow, readable heavy punch to counter
      const me = g.f[1], o = g.f[0]; this.x = 0; this.y = 0; this.held.block = false; this.cd = Math.max(0, (this.cd == null ? 60 : this.cd) - 1);
      if (me.canAct() && !me.inCombo() && me.state !== 'attack') {
        me.faceTo(o);
        if (this.cd <= 0) { this.cd = 75; if (Math.abs(me.x - o.x) > 56 || Math.abs(me.x - o.x) < 20) me.x = o.x + Math.sign(me.x - o.x || 1) * 46; me.y = Math.max(me.y, o.y > -20 ? 0 : me.y); me.startMove('H', o); }
      }
      return;
    }
    if (g.dummyMode !== 'play' || !TX.rec || !TX.rec.length) return oDU.apply(this, arguments);
    const me = g.f[1], fr = TX.rec[(this.pt = (this.pt || 0) + 1) % TX.rec.length];
    this.x = fr.x * me.facing; this.y = fr.y; this.held.block = fr.b; this.held.charge = fr.c; for (const k of fr.p) this.press(k);
  };

  // ---------------- battle tutorial ----------------
  const tutBox = document.createElement('div'); tutBox.id = 'tutBox'; tutBox.className = 'hidden';
  tutBox.innerHTML = '<div class="tl"><b id="tutN"></b><span id="tutT"></span></div><p id="tutD"></p><div class="tr"><i id="tutP"></i><button id="tutSkip">Skip ›</button><button id="tutQuit">Quit</button></div>';
  document.body.appendChild(tutBox);
  tutBox.addEventListener('pointerdown', (e) => e.stopPropagation());
  const ev = (G, type, f) => G._tut.ev.some(([t, d]) => t === type && (!f || f(d)));
  const mine = (d) => d && d.side === 0;
  const LESSONS = [
    { t: 'Move', d: 'Use the stick (or A / D keys) to walk left and right.', ok: (g, T) => Math.abs(g.f[0].x - T.x0) > 110 },
    { t: 'Jump and fly', d: 'Push the stick up (W) to jump. Keep holding up to fly. Down lands.', ok: (g) => g.f[0].y < -70 },
    { t: 'Punch chain', d: 'Walk close and tap P a few times. Land a 3-hit chain.', ok: (g) => (g.f[1].combo && g.f[1].combo.hits >= 3) || ev(g, 'combo', (d) => mine(d) && d.hits >= 3) },
    { t: 'Real combo', d: 'Mix P and K: P, P, K, K… Land a 6-hit combo. (Open COMBOS in Training for routes.)', ok: (g) => (g.f[1].combo && g.f[1].combo.hits >= 6) || ev(g, 'combo', (d) => mine(d) && d.hits >= 6) },
    { t: 'Ki blast', d: 'Tap KI (L key) to throw a ki blast.', ok: (g) => g.projectiles.some((q) => q.owner === g.f[0] || q.owner === 0) },
    { t: 'Charge ki', d: 'Hold CHG (U key) until your ki bar is almost full.', setup: (g) => { g.f[0].ki = 10; g.infiniteKi = false; }, ok: (g) => g.f[0].ki >= 90 },
    { t: 'Block', d: 'The dummy now attacks. Hold BLK (Space) to block 3 hits.', dummy: 'cpu', ok: (g, T) => T.blk >= 3 },
    { t: 'Dash', d: 'Tap DASH (Shift) to dash. Dash toward the foe from far away for a super dash.', ok: (g) => /dash/.test(g.f[0].state) },
    { t: 'Vanish', d: 'Hold BLK and tap DASH to vanish behind the foe (costs ki).', ki: true, ok: (g) => g.f[0].state === 'vanish' || g.f[0].vanishExt },
    { t: 'Ki beam', d: 'Tap SP (I key) to fire your ki beam (50 ki).', ki: true, ok: (g) => /beam/i.test(g.f[0].state) },
    { t: 'Super move', d: 'Land a punch, then tap SP while it hits: the hit cancels into your super (100 ki).', ki: true, ok: (g) => ev(g, 'superStart', mine) || ev(g, 'meteorStart', mine) || (!!g.cine && g.cine.att === g.f[0]) },
    { t: 'Power up', d: 'Tap PWR (O key) to transform into your next form.', ki: true, ok: (g) => g.f[0].form > 0 },
    { t: 'Special move 1', d: 'Hold DOWN and tap KI for your first special move.', ki: true, ok: (g) => ev(g, 'special', (d) => mine(d) && d.n === 0) },
    { t: 'Special move 2', d: 'Hold BLK and tap KI for your second special move.', ki: true, ok: (g) => ev(g, 'special', (d) => mine(d) && d.n === 1) },
    { t: 'Assist', d: 'Tap the small A1 button (Q) to call a teammate assist.', ok: (g) => ev(g, 'assist', mine) },
    { t: 'Tag in', d: 'HOLD A1 (or Q) for a moment to tag your teammate in.', ok: (g) => ev(g, 'tag', mine) },
    { t: 'Guard cancel', d: 'The dummy attacks. While blocking, hold A1 with 50 ki: your partner jumps in and strikes back.', dummy: 'cpu', ki: true, ok: (g) => ev(g, 'guardCancel', mine) },
    { t: 'Counter hit', d: 'Stand close. The dummy winds up a slow heavy punch: hit it during the wind-up for a “COUNTER!” (extra damage and stun).', dummy: 'heavy', ok: (g) => ev(g, 'counter', mine) },
  ];
  KF.LESSONS = LESSONS;
  function tutSetup(g, cfg) { g._tut = { i: cfg.lesson || 0, ev: [], blk: 0, x0: 0, done: 0, wait: 0 }; tutBegin(g); tutBox.classList.remove('hidden'); }
  function tutBegin(g) {
    const T = g._tut, L = LESSONS[T.i]; T.ev = []; T.blk = 0; T.x0 = g.f[0].x; T.done = 0;
    g.dummyMode = L.dummy || 'stand'; g.infiniteKi = !!L.ki; g.opts.fillKi2 = !!L.ki; if (L.ki) g.f[0].ki = Math.max(g.f[0].ki, 100);
    const di = g.opts.inputs[1]; if (di && di.ai) di.ai.L = KF.AI_LEVELS.easy; if (di && di.clear) di.clear();
    if (L.setup) L.setup(g);
    $('#tutN').textContent = 'LESSON ' + (T.i + 1) + '/' + LESSONS.length; $('#tutT').textContent = L.t; $('#tutD').textContent = L.d;
    $('#tutP').innerHTML = LESSONS.map((x, i) => `<u class="${i < T.i ? 'ok' : i === T.i ? 'cur' : ''}"></u>`).join('');
    tutBox.classList.remove('good');
  }
  function tutTick(g) {
    const T = g._tut; if (!T || g.phase !== 'fight') return;
    const LL = LESSONS[T.i]; if (LL) { g.dummyMode = LL.dummy || 'stand'; g.infiniteKi = !!LL.ki; }
    if (T.done) { if (--T.wait <= 0) { T.i++; if (T.i >= LESSONS.length) return tutFinish(g); tutBegin(g); } return; }
    let ok = false; try { ok = LESSONS[T.i].ok(g, T); } catch (e) {}
    if (T.ev.length > 200) T.ev.splice(0, 100);
    if (ok) { T.done = 1; T.wait = 70; KF.sfx('announce'); g.setBanner('GREAT!', 50, '#7dff9a'); tutBox.classList.add('good'); }
  }
  function tutFinish(g) {
    g._tut = null; tutBox.classList.add('hidden');
    const x = X(), first = !x.tut.done; x.tut.done = 1; if (first) { P.addCrystals(150); P.addXp(300); } P.checkAll(); P.save(true);
    ui.setPause(false);
    modal('TUTORIAL COMPLETE', `<p>You know every move now. ${first ? '<b>+150 💎 · +300 XP</b> and the title “Graduate”.' : ''}</p>`, [{ label: 'Main menu', big: true, fn: () => { ui.endGame(); ui.show('title'); } }, { label: 'Keep training', fn: () => {} }]);
  }
  $('#tutSkip').addEventListener('click', (e) => { e.stopPropagation(); const g = ui.game; if (!g || !g._tut) return; KF.sfx('select'); g._tut.i++; if (g._tut.i >= LESSONS.length) tutFinish(g); else tutBegin(g); });
  $('#tutQuit').addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('back'); ui.endGame(); ui.show('title'); });
  function tutorialStart(lesson) {
    ui.mode = 'training';
    ui.startGame({ mode: 'training', training: true, tutorial: true, lesson: lesson || 0, teams: [['kaizen', 'sora', 'nyra'], ['kiro']], pals: [[0, 0, 0], [0]], stage: 'wastes', difficulty: 'easy',
      exitTo: () => ui.show('title'), onQuit: () => {} });
  }
  KF.v33ui.tutorialStart = tutorialStart;

  // ---------------- tournament ----------------
  const tsc = document.createElement('section'); tsc.id = 'tourney'; tsc.className = 'screen hidden';
  tsc.innerHTML = '<header><button class="back" id="tnBack">‹</button><h2 id="tnTitle">TOURNAMENT</h2><div id="tnInfo" class="ladscore"></div></header><div id="tnBracket" class="bracket"></div><footer class="tnfoot"><p class="fine" id="tnNote"></p><button class="pill" id="tnSim">Simulate</button><button class="big" id="tnGo">FIGHT!</button></footer>';
  document.body.appendChild(tsc);
  let TN = null;
  function tourneyMenu() {
    KF.screens.choose({ title: 'TOURNAMENT', q: 'A knockout bracket on this phone. Pass the phone for 2 players.', opts: [
      { label: '4 fighters', desc: '2 rounds · CPU entrants fill the bracket', color: '#7ff0ff', fn: () => tourneyWho(4) },
      { label: '8 fighters', desc: '3 rounds · bigger prize', color: '#ffd23a', fn: () => tourneyWho(8) },
      { label: '16 fighters', desc: '4 rounds · biggest prize', color: '#ff5a8a', fn: () => tourneyWho(16) },
    ] });
  }
  function tourneyWho(size) {
    KF.screens.choose({ title: 'WHO IS PLAYING?', q: size + '-fighter bracket', opts: [
      { label: '1 player', desc: 'You and ' + (size - 1) + ' CPU fighters', color: '#ff5a4a', fn: () => tourneyPick(size, 1) },
      { label: '2 players', desc: 'Pass the phone. If you meet, it is a 2-player match', color: '#8a5aff', fn: () => tourneyPick(size, 2) },
      { label: 'Watch only', desc: 'All CPU. Watch or simulate every match', color: '#9fb3d0', fn: () => tourneyStart(size, []) },
    ] });
  }
  function tourneyPick(size, humans) {
    const sides = humans === 2 ? [{ label: 'PLAYER 1', size: 1 }, { label: 'PLAYER 2', size: 1 }] : [{ label: 'YOUR FIGHTER', size: 1 }];
    ui.startSelect({ sides, back: 'title', onBack: () => ui.show('title'), onDone: (t, p) => tourneyStart(size, t.map((x, i) => ({ id: x[0], pal: p[i][0] || 0, human: i + 1 }))) });
  }
  function tourneyStart(size, humans) {
    const used = humans.map((h) => h.id);
    const pool = shuffle(KF.ROSTER.filter((d) => P.fighterUnlocked(d.id) && !d.boss).map((d) => d.id));
    const ents = humans.slice();
    while (ents.length < size) { const id = pool.find((x) => used.indexOf(x) < 0) || pool[(Math.random() * pool.length) | 0] || 'kaizen'; used.push(id); ents.push({ id, pal: (used.filter((u) => u === id).length - 1) % 3, human: 0 }); }
    const order = shuffle(ents.slice());
    const rounds = []; let n = size, r0 = [];
    for (let i = 0; i < size; i += 2) r0.push({ a: order[i], b: order[i + 1], w: null });
    rounds.push(r0); n /= 2;
    while (n > 1) { const r = []; for (let i = 0; i < n; i += 2) r.push({ a: null, b: null, w: null }); rounds.push(r); n /= 2; }
    TN = { size, rounds, humans: humans.length, champ: null };
    X().tourney.played++; P.save();
    showTourney();
  }
  function nextMatch() { for (let r = 0; r < TN.rounds.length; r++) for (let i = 0; i < TN.rounds[r].length; i++) { const m = TN.rounds[r][i]; if (!m.w && m.a && m.b) return { r, i, m }; } return null; }
  const eName = (e) => e ? byId(e.id).name.split(' ')[0] + (e.human ? ' (P' + e.human + ')' : '') : '—';
  function showTourney() {
    const box = $('#tnBracket'); box.innerHTML = '';
    const nm = nextMatch(), RN = TN.rounds.length;
    TN.rounds.forEach((R, r) => {
      const col = document.createElement('div'); col.className = 'bcol';
      col.innerHTML = `<h4>${r === RN - 1 ? 'FINAL' : r === RN - 2 ? 'SEMI-FINALS' : r === RN - 3 ? 'QUARTER-FINALS' : 'ROUND OF 16'}</h4>`;
      R.forEach((m, i) => {
        const el = document.createElement('div'); el.className = 'bm' + (nm && nm.r === r && nm.i === i ? ' cur' : '') + (m.w ? ' done' : '');
        for (const e of [m.a, m.b]) {
          const row = document.createElement('div'); row.className = 'be' + (m.w && e && m.w === e ? ' win' : m.w && e ? ' lose' : '') + (e && e.human ? ' hum' : '');
          const c = document.createElement('canvas'); c.width = c.height = 40; if (e) try { c.getContext('2d').drawImage(KF.v3.icon(byId(e.id), e.pal || 0, 0), 0, 0, 40, 40); } catch (x) {}
          row.appendChild(c); row.insertAdjacentHTML('beforeend', `<span>${esc(eName(e))}</span>`); el.appendChild(row);
        }
        col.appendChild(el);
      });
      box.appendChild(col);
    });
    $('#tnTitle').textContent = 'TOURNAMENT · ' + TN.size;
    const go = $('#tnGo'), sim = $('#tnSim');
    if (TN.champ) {
      $('#tnInfo').textContent = '🏆 ' + eName(TN.champ);
      $('#tnNote').textContent = TN.champ.human ? 'CHAMPION! The trophy is yours.' : 'The CPU takes the trophy this time.';
      go.textContent = 'New tournament'; sim.classList.add('hidden');
    } else {
      const m = nm.m, hum = (m.a.human ? 1 : 0) + (m.b.human ? 1 : 0);
      $('#tnInfo').textContent = 'NEXT: ' + eName(m.a) + ' vs ' + eName(m.b);
      $('#tnNote').textContent = hum === 2 ? 'Player vs player: pass the phone, P1 plays on the left.' : hum === 1 ? 'Your match. Win to move on.' : 'CPU vs CPU: watch it, or simulate the result.';
      go.textContent = hum ? 'FIGHT!' : 'WATCH'; sim.classList.toggle('hidden', !!hum);
    }
    ui.show('tourney');
  }
  function stageFor(r) { if (r === TN.rounds.length - 1) return 'ring'; const st = KF.STAGES.filter((s) => P.stageUnlocked(s.id)); return st[(r * 2 + (TN.size >= 8 ? 1 : 0)) % st.length].id; }
  function decide(nm, winnerEnt) {
    const { r, i, m } = nm; m.w = winnerEnt;
    if (r + 1 < TN.rounds.length) { const nx = TN.rounds[r + 1][i >> 1]; if (i % 2 === 0) nx.a = winnerEnt; else nx.b = winnerEnt; }
    else {
      TN.champ = winnerEnt;
      if (winnerEnt.human) { const x = X(); x.tourney.wins++; const prize = TN.size === 16 ? 700 : TN.size === 8 ? 400 : 200; P.addCrystals(prize); P.addXp(TN.size === 16 ? 900 : TN.size === 8 ? 600 : 300); P.checkAll(); P.save(true); P.toast('CHAMPION!', '+' + prize + ' crystals'); }
    }
  }
  function simulate(nm) {
    const pw = (e) => { const d = byId(e.id); return 1 + (d.forms.length * 0.06) + (d.boss ? 0.3 : 0); };
    const a = nm.m.a, b = nm.m.b; decide(nm, Math.random() < pw(a) / (pw(a) + pw(b)) ? a : b);
  }
  $('#tnSim').addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('select'); const nm = nextMatch(); if (nm) simulate(nm); showTourney(); });
  $('#tnBack').addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('back'); if (TN && !TN.champ) KF.screens.choose({ title: 'Leave the tournament?', q: 'The bracket will be lost.', opts: [{ label: 'Leave', color: '#ff5a4a', fn: () => { TN = null; ui.show('title'); } }, { label: 'Stay', color: '#7ff0ff', fn: () => showTourney() }] }); else { TN = null; ui.show('title'); } });
  $('#tnGo').addEventListener('click', (e) => {
    e.stopPropagation(); KF.sfx('announce');
    if (TN.champ) { tourneyMenu(); return; }
    const nm = nextMatch(), m = nm.m;
    let L = m.a, Rt = m.b; if (!L.human && Rt.human) { L = m.b; Rt = m.a; }
    if (L.human === 2 && Rt.human === 1) { L = m.a.human === 1 ? m.a : m.b; Rt = L === m.a ? m.b : m.a; }
    const hum = (L.human ? 1 : 0) + (Rt.human ? 1 : 0);
    const cfg = { mode: hum === 2 ? '2p' : 'cpu', teams: [[L.id], [Rt.id]], pals: [[L.pal || 0], [Rt.pal || 0]], stage: stageFor(nm.r), difficulty: KF.settings.difficulty, rounds: 1, tourney: true,
      exitTo: () => showTourney(), onQuit: () => { TN = null; },
      onEnd: (r, g) => {
        const w = r.winner ? (r.winner.side === 0 ? L : Rt) : (Math.random() < 0.5 ? L : Rt);
        let gain = '';
        if (hum === 1) { const res = P.matchEnd(g, w === L, { mult: 1 + nm.r * 0.3 }); gain = `+${res.xp} XP · +${res.crystals} 💎`; }
        decide(nm, w);
        ui.showResult(r, { title: TN.champ ? (TN.champ.human ? '🏆 CHAMPION!' : 'TOURNAMENT OVER') : (w.human ? eName(w) + ' ADVANCES' : (hum ? 'KNOCKED OUT' : eName(w) + ' ADVANCES')), sub: TN.champ ? eName(TN.champ) + ' wins the ' + TN.size + '-fighter bracket' : 'Round ' + (nm.r + 1), gain: gain + (TN.champ && TN.champ.human ? ' · prize +' + (TN.size === 16 ? 700 : TN.size === 8 ? 400 : 200) + ' 💎' : ''), buttons: [{ label: 'Bracket', big: true, fn: () => { ui.endGame(); showTourney(); } }] });
      } };
    if (!hum) cfg.cpuP1 = KF.settings.difficulty;
    ui.mode = cfg.mode; ui.startGame(cfg);
  });
  KF.v33ui.tourneyStart = tourneyStart; KF.v33ui.tourney = () => TN;

  // ---------------- raid ----------------
  function raidMenu() {
    const x = X();
    KF.screens.choose({ title: 'RAID: HOLLOW COLOSSUS', q: 'Three of your fighters against a giant. Its shockwave hits everyone on the ground: jump or fly when it glows.', opts: [
      { label: 'Normal', desc: 'Huge health · Hard CPU' + (x.raid.normal ? ' · ✓ cleared' : ' · first clear +300 💎'), color: '#b46aff', fn: () => raidPick('normal') },
      { label: 'Legend', desc: 'Even bigger · Legend CPU' + (x.raid.legend ? ' · ✓ cleared' : ' · first clear +600 💎'), color: '#ff4a9a', locked: !x.raid.normal, lockMsg: 'Clear Normal first', fn: () => raidPick('legend') },
    ] });
  }
  function raidPick(level) { ui.startSelect({ sides: [{ label: 'RAID TEAM', size: 3 }], back: 'title', onBack: () => ui.show('title'), onDone: (t, p) => raidStart(level, t[0], p[0]) }); }
  function raidStart(level, team, pals) {
    const lg = level === 'legend';
    const cfg = { mode: 'raid', teams: [team, ['colossus']], pals: [pals, [0]], stage: 'ring', difficulty: lg ? 'legend' : 'hard', rounds: 1, time: 240,
      mods: [null, { hpMul: lg ? 6 : 4.2, power: lg ? 1.2 : 1.05, form: 1, allForms: true }],
      exitTo: () => ui.show('title'), onQuit: () => {},
      onEnd: (r, g) => {
        const won = !!(r.winner && r.winner.side === 0), res = P.matchEnd(g, won, { mult: won ? (lg ? 3 : 2) : 0.6 });
        const x = X(), first = won && !x.raid[level]; if (won) x.raid[level] = 1;
        if (first) P.addCrystals(lg ? 600 : 300);
        P.checkAll(); P.save(true);
        ui.showResult(r, { title: won ? 'COLOSSUS DOWN!' : 'THE COLOSSUS STANDS', sub: 'Raid · ' + level.toUpperCase(), gain: `+${res.xp} XP · +${res.crystals + (first ? (lg ? 600 : 300) : 0)} 💎${first ? ' · first clear' : ''}`, buttons: [{ label: won ? 'Again' : 'Retry', big: true, fn: () => raidStart(level, team, pals) }, { label: 'Main menu', fn: () => { ui.endGame(); ui.show('title'); } }] });
      } };
    ui.mode = 'raid'; ui.startGame(cfg);
  }
  KF.v33ui.raidStart = raidStart;

  // ---------------- player card ----------------
  function playerCard() {
    const d = D(), s = d.stats, x = X();
    let fav = null, best = -1; for (const id in s.fighters) { const f = s.fighters[id]; if (f.played > best) { best = f.played; fav = id; } }
    const body = modal('PLAYER CARD', '<canvas id="pcard" width="720" height="380"></canvas>', [{ label: 'Save image', keep: true, fn: () => { try { const a = document.createElement('a'); a.download = 'ki-fighter-card.png'; a.href = $('#pcard').toDataURL('image/png'); a.click(); } catch (e) {} } }, { label: 'Close', back: true }], true);
    const c = body.querySelector('canvas'), g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 720, 380); grd.addColorStop(0, '#2a0a1e'); grd.addColorStop(0.6, '#1a0c2a'); grd.addColorStop(1, '#0c0612'); g.fillStyle = grd; g.fillRect(0, 0, 720, 380);
    g.strokeStyle = '#ffd23a'; g.lineWidth = 4; g.strokeRect(6, 6, 708, 368);
    g.strokeStyle = 'rgba(255,90,74,0.15)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28; g.moveTo(560, 200); g.lineTo(560 + Math.cos(a) * 600, 200 + Math.sin(a) * 600); } g.stroke();
    if (fav) try { const def = byId(fav); const pc = KF.renderPortrait(def, Math.max(0, def.forms.length - 1 > 0 && P.formUnlocked(fav, 1) ? 1 : 0), 300, 360, { zoom: 3.2, footY: 1.0, aura: true }); g.drawImage(pc, 420, 10, 300, 360); } catch (e) {}
    g.save(); g.translate(30, 26); P.drawSticker(g, d.sticker, 84); g.restore();
    g.fillStyle = '#fff'; g.font = '900 italic 34px system-ui, sans-serif'; g.fillText('KI FIGHTER', 130, 60);
    g.fillStyle = '#ffd23a'; g.font = '800 20px system-ui, sans-serif'; g.fillText('LV ' + d.level + ' · “' + (P.TITLES[d.title] || '') + '”', 130, 92);
    const wr = s.matches ? Math.round(s.wins / s.matches * 100) : 0;
    const rows = [['Matches', s.matches], ['Wins', s.wins + ' (' + wr + '%)'], ['Longest combo', s.maxCombo], ['KOs', s.kos], ['Supers', s.supers], ['Favourite', fav ? byId(fav).name : '—'],
      ['Arcade best', ['legend', 'gold', 'silver', 'bronze'].map((t) => d.arcade[t] ? t[0].toUpperCase() + ':' + d.arcade[t].rank : '').filter(Boolean).join(' ') || '—'], ['Tournaments won', x.tourney.wins], ['Raids cleared', (x.raid.normal ? 1 : 0) + (x.raid.legend ? 1 : 0) + '/2'], ['Crystals', d.crystals]];
    g.font = '700 17px system-ui, sans-serif';
    rows.forEach(([a, b], i) => { const col = i % 2, row = i >> 1, X0 = 34 + col * 200, Y0 = 150 + row * 44; g.fillStyle = '#b9a8c8'; g.fillText(a.toUpperCase(), X0, Y0); g.fillStyle = '#fff'; g.font = '900 19px system-ui, sans-serif'; g.fillText(String(b), X0, Y0 + 21); g.font = '700 17px system-ui, sans-serif'; });
  }

  // ---------------- capsule machine ----------------
  function capsulePool() {
    const d = D(), pool = [];
    for (const def of KF.ROSTER) if (P.fighterUnlocked(def.id)) {
      const ms = KF.MISSIONS ? KF.MISSIONS.filter((m) => m.fighter === def.id) : [];
      for (const i of [5, 6, 7].concat(ms.length ? [] : [2, 4])) if (!P.palUnlocked(def.id, i)) pool.push(['pal', def.id + ':' + i, 6]);
    }
    for (const k in P.STICKERS) if (!P.has('sticker', k) && k !== 'trophy') pool.push(['sticker', k, 3]);
    if (!P.has('title', 'lucky')) pool.push(['title', 'lucky', 2]);
    return pool;
  }
  function capsules(last) {
    const d = D(), pool = capsulePool();
    const html = `<div class="caps"><canvas id="capC" width="220" height="220"></canvas><div><p>Each pull costs <b>100 💎</b> and always gives something new: palettes (Crimson Dawn, Frostbite, Midnight and more), stickers or a rare title.</p><p class="fine">${pool.length} prizes left · you have <b>${d.crystals} 💎</b></p>${last ? `<p class="prize">${esc(last)}</p>` : ''}</div></div>`;
    const body = modal('CAPSULE MACHINE', html, [{ label: 'Pull · 100 💎', big: true, keep: true, fn: () => pull() }, { label: 'Close', back: true }], true);
    drawCapsule(body.querySelector('canvas'), 0);
  }
  function drawCapsule(c, t, col) { // an upright gacha capsule: clear dome on top, coloured base, star inside
    const g = c.getContext('2d'); g.clearRect(0, 0, 220, 220);
    g.fillStyle = 'rgba(127,240,255,0.08)'; g.beginPath(); g.arc(110, 110, 100, 0, 7); g.fill();
    const shake = Math.max(0, 1 - t / 30), open = Math.max(0, (t - 26) / 14);
    g.save(); g.translate(110, 118); g.rotate(Math.sin(t * 0.6) * 0.2 * shake);
    const w = 58, h = 78, rr = 29;
    const capsule = (y0, y1) => { g.beginPath(); g.moveTo(-w / 2, y1); g.lineTo(-w / 2, y0 + rr); g.arc(-w / 2 + rr, y0 + rr, rr, Math.PI, 1.5 * Math.PI); g.arc(w / 2 - rr, y0 + rr, rr, 1.5 * Math.PI, 0); g.lineTo(w / 2, y1); g.closePath(); };
    // base (bottom half, rounded at the bottom)
    g.fillStyle = col || '#ff8a3a'; g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(-w / 2, h / 2 - rr); g.arc(-w / 2 + rr, h / 2 - rr, rr, Math.PI, 0.5 * Math.PI, true); g.arc(w / 2 - rr, h / 2 - rr, rr, 0.5 * Math.PI, 0, true); g.lineTo(w / 2, 0); g.closePath(); g.fill();
    g.strokeStyle = '#140c16'; g.lineWidth = 4; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(-w / 2 + 8, 6, 7, h / 2 - 22);
    // star inside the dome
    g.save(); g.translate(0, -h / 4 - open * 20); g.rotate(t * 0.05);
    g.fillStyle = '#ffd23a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.571, r = i % 2 ? 7 : 16; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.restore();
    // clear dome (lifts off when it opens)
    g.save(); g.translate(0, -open * 34); g.rotate(-open * 0.5);
    capsule(-h / 2, 0); g.fillStyle = 'rgba(200,240,255,0.25)'; g.fill(); g.strokeStyle = '#dff6ff'; g.lineWidth = 4; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(-12, -h / 2 + 16, 6, 11, -0.4, 0, 7); g.fill();
    g.restore();
    if (open > 0) { g.globalAlpha = Math.min(1, open); g.fillStyle = 'rgba(255,246,200,0.8)'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28 + t * 0.04; g.beginPath(); g.moveTo(0, -18); g.lineTo(Math.cos(a) * 110, -18 + Math.sin(a) * 110); g.lineTo(Math.cos(a + 0.1) * 110, -18 + Math.sin(a + 0.1) * 110); g.fill(); } }
    g.restore();
  }
  function pull() {
    const d = D(), pool = capsulePool();
    if (!pool.length) { P.toast('ALL COLLECTED', 'The capsule machine is empty. Amazing!'); return; }
    if (d.crystals < 100) { KF.sfx('back'); P.toast('NOT ENOUGH CRYSTALS', 'A pull costs 100 💎'); return; }
    d.crystals -= 100; X().caps++;
    let tot = 0; for (const p of pool) tot += p[2]; let r = Math.random() * tot, pick = pool[0];
    for (const p of pool) { r -= p[2]; if (r <= 0) { pick = p; break; } }
    const c = $('#capC'); let t = 0; KF.sfx('charge');
    const col = pick[0] === 'pal' ? '#ff8a3a' : pick[0] === 'sticker' ? '#3ad1ff' : '#b46aff';
    const tick = () => { t++; if (c && c.isConnected) drawCapsule(c, t, col); if (t < 48) requestAnimationFrame(tick); else { P.grant(pick[0], pick[1], true); P.save(true); KF.sfx('transform'); capsules('NEW: ' + P.nameOf(pick[0], pick[1])); } };
    requestAnimationFrame(tick);
  }

  // ---------------- assist loadout ----------------
  function assistLoadout() {
    X();
    const d = D();
    const rows = KF.ROSTER.filter((f) => P.fighterUnlocked(f.id) && f.assists).map((f) => {
      const k = d.assistPick[f.id] || 0;
      return `<div class="alrow"><b>${esc(f.name)}</b><span class="chips">${f.assists.map((a, i) => `<button data-al="${f.id}:${i}" class="${i === k ? 'on' : ''}">${'ABC'[i]} · ${esc(a.name)}</button>`).join('')}</span><i>${esc(f.assists[k].note || '')}</i></div>`;
    }).join('');
    const body = modal('ASSIST LOADOUT', '<p class="fine">Pick which assist each fighter brings when they are your partner (tap A1 / A2 in team battles).</p>' + rows, [{ label: 'Done', back: true }], true);
    body.querySelectorAll('[data-al]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const [id, i] = b.dataset.al.split(':'); d.assistPick[id] = +i; P.save(); KF.sfx('select'); const sc = $('#xmBody').scrollTop; assistLoadout(); $('#xmBody').scrollTop = sc; }));
  }

  // ---------------- extras menu ----------------
  function extrasMenu() {
    const x = X();
    KF.screens.choose({ title: 'EXTRAS', q: '', opts: [
      { label: 'Battle Tutorial', desc: LESSONS.length + ' quick lessons' + (x.tut.done ? ' · ✓ done' : ' · +150 💎'), color: '#7dff9a', fn: () => { tutorialStart(0); ui.tryFullscreen(); } },
      { label: 'Tournament', desc: '4 or 8 fighter bracket · 1-2 players', color: '#ffd23a', fn: tourneyMenu },
      { label: 'Raid', desc: 'Your team vs the Hollow Colossus', color: '#b46aff', fn: raidMenu },
      { label: 'Replays', desc: loadReplays().length + ' saved', color: '#7ff0ff', fn: openReplays },
      { label: 'Assist Loadout', desc: 'Choose assist A, B or C', color: '#ff8a3a', fn: assistLoadout },
      { label: 'Capsule Machine', desc: '100 💎 a pull · new palettes', color: '#ff5a8a', fn: () => capsules() },
      { label: 'Player Card', desc: 'Your stats on one card', color: '#c8d0e0', fn: playerCard },
    ] });
  }
  const oGo = KF.screens.go;
  KF.screens.go = function (go) { if (go === 'extras') { extrasMenu(); return true; } return oGo.apply(this, arguments); };
  Object.assign(KF.v33ui, { extrasMenu, tourneyMenu, raidMenu, playerCard, capsules, assistLoadout });

  // ---------------- keyboard remap ----------------
  const KKEY = 'kifighter-keys-v1', DEF0 = JSON.parse(JSON.stringify(KF.KEYMAPS[0]));
  try { const m = JSON.parse(localStorage.getItem(KKEY) || 'null'); if (m && typeof m === 'object') for (const k in m) if (KF.KEYMAPS[0][k] && Array.isArray(m[k]) && m[k].length) KF.KEYMAPS[0][k] = m[k].map(String); } catch (e) {}
  const ACT = { up: 'Up / fly', down: 'Down', left: 'Left', right: 'Right', P: 'Punch', K: 'Kick', B: 'Ki blast', S: 'Super beam', T: 'Power up', D: 'Dash', block: 'Block', charge: 'Charge', A1: 'Assist 1 / tag', A2: 'Assist 2 / tag' };
  const nice = (c) => String(c).replace(/^Key/, '').replace(/^Digit/, '').replace('Numpad', 'Num ').replace('ShiftLeft', 'L-Shift').replace('ShiftRight', 'R-Shift').replace('Arrow', '');
  let waiting = null;
  function remap() {
    const M = KF.KEYMAPS[0];
    const body = modal('REMAP KEYS · PLAYER 1', '<p class="fine">Tap an action, then press the new key.</p><div class="remap">' + Object.keys(ACT).map((k) => `<button data-rm="${k}" class="${waiting === k ? 'on' : ''}"><span>${ACT[k]}</span><kbd>${waiting === k ? 'press a key…' : esc(M[k].map(nice).join(' / '))}</kbd></button>`).join('') + '</div>', [{ label: 'Done', back: true, fn: () => { waiting = null; } }], true);
    body.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); waiting = b.dataset.rm; remap(); }));
  }
  addEventListener('keydown', (e) => {
    if (!waiting) return; e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === 'Escape') { waiting = null; remap(); return; }
    const M = KF.KEYMAPS[0]; for (const k in M) M[k] = M[k].filter((c) => c !== e.code);
    for (const k in M) if (!M[k].length && k !== waiting) M[k] = DEF0[k].filter((c) => !Object.values(M).some((a) => a.indexOf(c) >= 0) && c !== e.code).slice(0, 1);
    M[waiting] = [e.code]; waiting = null;
    try { localStorage.setItem(KKEY, JSON.stringify(M)); } catch (x) {}
    KF.sfx('select'); remap();
  }, true);
  $('#remapBtn').addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('select'); remap(); });
  $('#remapReset').addEventListener('click', (e) => { e.stopPropagation(); KF.sfx('select'); for (const k in DEF0) KF.KEYMAPS[0][k] = DEF0[k].slice(); try { localStorage.removeItem(KKEY); } catch (x) {} P.toast('KEYS RESET', 'Default keyboard layout restored'); });

  // ---------------- gamepads ----------------
  const GPB = { 0: 'P', 1: 'K', 2: 'B', 3: 'S', 5: 'D', 7: 'T' };
  const gpPrev = [{}, {}];
  function gpPoll() {
    requestAnimationFrame(gpPoll);
    if (!navigator.getGamepads) return;
    let pads; try { pads = navigator.getGamepads(); } catch (e) { return; }
    if (!pads) return;
    let pi = 0;
    for (const gp of pads) {
      if (!gp || !gp.connected || pi > 1) continue;
      const slot = pi++, prev = gpPrev[slot], btn = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
      const now = {}; for (let i = 0; i < gp.buttons.length; i++) now[i] = btn(i);
      if (now[9] && !prev[9] && ui.screen === 'game') ui.setPause(!ui.paused);
      const ins = ui.ctl || ui.inputs, I = ins && (ui.mode === '2p' ? ins[slot] : slot === 0 ? ins[0] : null);
      if (I && I.isHuman && ui.screen === 'game' && ui.game && !ui.paused) {
        for (const i in GPB) if (now[i] && !prev[i]) I.press(GPB[i]);
        if (now[4] !== !!prev[4]) I.held.block = !!now[4];
        if (now[6] !== !!prev[6]) I.held.charge = !!now[6];
        if (now[8] !== !!prev[8] || now[10] !== !!prev[10]) I.holdKey('1', !!(now[8] || now[10]));
        if (now[11] !== !!prev[11]) I.holdKey('2', !!now[11]);
        let x = gp.axes[0] || 0, y = gp.axes[1] || 0;
        if (Math.abs(x) < 0.25) x = 0; if (Math.abs(y) < 0.25) y = 0;
        if (now[14]) x = -1; if (now[15]) x = 1; if (now[12]) y = -1; if (now[13]) y = 1;
        if (x || y || prev.stick) { I.setStick(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))); now.stick = !!(x || y); }
      }
      gpPrev[slot] = now;
    }
  }
  requestAnimationFrame(gpPoll);
  addEventListener('gamepadconnected', (e) => { P.toast('GAMEPAD CONNECTED', (e.gamepad && e.gamepad.id ? e.gamepad.id.slice(0, 40) : 'Controller') + ' · A punch, B kick, X ki, Y beam, LB block, RB dash, LT charge, RT power'); const pi = $('#padInfo'); if (pi) pi.textContent = 'Gamepad connected: A punch · B kick · X ki · Y beam · LB block · RB dash · LT charge · RT power · Back/L3 assist 1 · R3 assist 2 · Start pause.'; });

  KF.v33ui.X = X;
  try { X(); } catch (e) {}
})();

// ---------------- story cutscene acting (v3.3): speaker lunges in, camera push on the backdrop, shake / flash / droop by line ----------------
(function () {
  const $ = (s) => document.querySelector(s);
  let last = null, k = 0;
  KF.onDialogLine = function (Q, who, text, side) {
    const L = $('#dlgL'), R = $('#dlgR'), bg = $('#dlgBg'), box = $('#dlgBox');
    for (const el of [L, R]) el.classList.remove('act-in', 'act-shout', 'act-ask', 'act-sad');
    bg.classList.remove('cam-a', 'cam-b', 'cam-shake', 'cam-flash'); box.classList.remove('shout');
    void bg.offsetWidth; k++;
    bg.classList.add(k % 2 ? 'cam-a' : 'cam-b');
    const sp = side === 'left' ? L : side === 'right' ? R : null;
    if (sp) {
      const shout = /!/.test(text) && (text.replace(/[^A-Z]/g, '').length > 8 || /!!|\bNOW\b|\bFIGHT\b/.test(text) || (text.match(/!/g) || []).length >= 2);
      const ask = /\?\s*$/.test(text), sad = /\.\.\.|…/.test(text.slice(0, 40));
      if (shout) { sp.classList.add('act-shout'); bg.classList.add('cam-shake'); box.classList.add('shout'); }
      else if (ask) sp.classList.add('act-ask'); else if (sad) sp.classList.add('act-sad');
      else if (last !== who) sp.classList.add('act-in');
    } else if (/shake|roar|explod|burst|crack|boom|rumbl|slam/i.test(text)) bg.classList.add('cam-shake');
    else if (/light|flash|glow|gold|crackle/i.test(text)) bg.classList.add('cam-flash');
    last = who;
  };
})();
