// Save data, XP/levels, unlocks, achievements, stats, stickers and backup export/import (all local, no network).
'use strict';
(function () {
  const KEY = 'kifighter-save3', BAK = 'kifighter-save3-bak', DAY = 'kifighter-save3-daily';
  const P = (KF.progress = {});
  const MAX_LV = 60;

  function hash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return ('00000000' + h.toString(16)).slice(-8); }
  function fresh() {
    return {
      v: 3, mig32: 1, created: Date.now(), updated: Date.now(), xp: 0, level: 1, crystals: 0,
      title: 'rookie', sticker: 'star',
      un: { fighter: {}, form: {}, pal: {}, stage: {}, title: { rookie: 1 }, sticker: { star: 1 } },
      seen: {}, ach: {}, missions: {},
      story: { done: {}, flags: {}, last: null },
      arcade: {}, survival: { best: 0, bestTeam: null }, bossrush: {},
      stats: { matches: 0, wins: 0, losses: 0, kos: 0, maxCombo: 0, hits: 0, meteors: 0, supers: 0, tags: 0, assists: 0, rushes: 0, rushBreaks: 0, reflects: 0, sparks: 0, wishes: 0, stageBreaks: 0, dramas: 0, perfects: 0, legendary: 0, tagCombos: 0, assistCombos: 0, timePlayed: 0, fighters: {} },
    };
  }
  function merge(base, d) { // fill missing fields from defaults (migration)
    if (!d || typeof d !== 'object') return base;
    for (const k in base) {
      if (!(k in d)) d[k] = base[k];
      else if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) { if (!d[k] || typeof d[k] !== 'object') d[k] = base[k]; else merge(base[k], d[k]); }
      else if (typeof base[k] === 'number' && typeof d[k] !== 'number') d[k] = base[k];
    }
    return d;
  }
  // v3.2: Kaizen's forms gained golden tiers, so VOID ASCENSION moved from index 3 to 5
  function migrate(d) {
    if (!d || typeof d !== 'object' || d.mig32) return d;
    const fm = d.un && d.un.form;
    if (fm && fm['kaizen:3']) { fm['kaizen:5'] = fm['kaizen:5'] || fm['kaizen:3']; delete fm['kaizen:3']; }
    d.mig32 = 1;
    return d;
  }
  P._migrate = migrate;
  function parse(raw) {
    try {
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (!o || o.v !== 3 || typeof o.data !== 'string' || hash(o.data) !== o.sum) return null;
      const d = JSON.parse(o.data);
      if (!d || typeof d.xp !== 'number') return null;
      return d;
    } catch (e) { return null; }
  }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); return true; } catch (e) { return v === undefined ? null : false; } }
  P.loadedFrom = 'new';
  function load() {
    let d = parse(ls(KEY)); P.loadedFrom = 'main';
    if (!d && ls(KEY)) ls(KEY + '-corrupt', ls(KEY)); // keep the damaged copy for rescue
    if (!d) { d = parse(ls(BAK)); P.loadedFrom = d ? 'backup' : P.loadedFrom; }
    if (!d) { d = parse(ls(DAY)); P.loadedFrom = d ? 'daily' : P.loadedFrom; }
    if (!d) { d = fresh(); P.loadedFrom = ls(KEY) ? 'reset-corrupt' : 'new'; }
    return merge(fresh(), migrate(d));
  }
  P.data = load();
  P.reloadFromStorage = function () { P.data = load(); return P.loadedFrom; };
  const S = () => P.data;
  let saveT = 0;
  P.save = function (now) {
    clearTimeout(saveT);
    const go = () => {
      const d = S(); d.updated = Date.now();
      const json = JSON.stringify(d), payload = JSON.stringify({ v: 3, sum: hash(json), t: d.updated, data: json });
      const prev = ls(KEY);
      if (prev && parse(prev)) ls(BAK, prev);
      if (!ls(KEY, payload)) { P.toast('Could not save', 'Storage is full or blocked. Use Backup in Settings.', 'bad'); return false; }
      const today = new Date().toDateString();
      if (ls(DAY + '-d') !== today) { ls(DAY, payload); ls(DAY + '-d', today); }
      return true;
    };
    if (now) return go();
    saveT = setTimeout(go, 400);
    return true;
  };
  addEventListener('pagehide', () => P.save(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) P.save(true); });
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}

  // ---------- export / import ----------
  P.exportText = function () {
    const json = JSON.stringify(S());
    return JSON.stringify({ app: 'ki-fighter', v: 3, exported: new Date().toISOString(), sum: hash(json), data: json });
  };
  P.exportFile = function () {
    const blob = new Blob([P.exportText()], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    const d = new Date(); a.download = `kifighter-save-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
  P.importText = function (txt) {
    let o; try { o = JSON.parse(String(txt).trim()); } catch (e) { return { ok: false, msg: 'That is not a Ki Fighter backup (not valid JSON).' }; }
    if (!o || o.app !== 'ki-fighter' || typeof o.data !== 'string') return { ok: false, msg: 'That is not a Ki Fighter backup.' };
    if (hash(o.data) !== o.sum) return { ok: false, msg: 'The backup is damaged (checksum mismatch).' };
    let d; try { d = JSON.parse(o.data); } catch (e) { return { ok: false, msg: 'The backup is damaged.' }; }
    if (!d || typeof d.xp !== 'number' || !d.un) return { ok: false, msg: 'The backup is missing save data.' };
    const prev = ls(KEY); if (prev) ls(BAK, prev);
    P.data = merge(fresh(), migrate(d)); P.save(true);
    return { ok: true, msg: `Restored: level ${P.data.level}, ${Object.keys(P.data.ach).length} achievements.` };
  };
  P.reset = function () { const prev = ls(KEY); if (prev) ls(BAK, prev); P.data = fresh(); P.save(true); };
  P.restoreBackup = function () { const d = parse(ls(BAK)); if (!d) return false; P.data = merge(fresh(), migrate(d)); P.save(true); return true; };

  // ---------- toasts ----------
  const toastQ = []; let toastOn = false;
  P.toast = function (text, sub, kind, icon) {
    toastQ.push({ text, sub, kind, icon });
    if (!toastOn) nextToast();
  };
  function nextToast() {
    if (!toastQ.length) { toastOn = false; return; }
    const g = KF.debug && KF.debug.game, ui = KF.debug && KF.debug.ui;
    if (g && ui && ui.screen === 'game' && (g.cine || g.meteor || g.drama || g.rush || g.wish || g.phase === 'intro')) { toastOn = true; setTimeout(nextToast, 400); return; }
    const t = toastQ.shift(); if (!t) { toastOn = false; return; }
    toastOn = true;
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const el = document.createElement('div'); el.className = 'toast ' + (t.kind || '');
    if (t.icon) { const c = document.createElement('canvas'); c.width = c.height = 64; P.drawSticker(c.getContext('2d'), t.icon, 64); el.appendChild(c); }
    const tx = document.createElement('div'); tx.innerHTML = `<b></b><span></span>`; tx.firstChild.textContent = t.text; tx.lastChild.textContent = t.sub || ''; el.appendChild(tx);
    box.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => { el.classList.remove('in'); setTimeout(() => { el.remove(); nextToast(); }, 260); }, toastQ.length > 3 ? 1300 : 2300);
  }

  // ---------- catalogue ----------
  const TITLES = {
    rookie: 'Rookie', brawler: 'Brawler', 'ki-adept': 'Ki Adept', 'combo-artist': 'Combo Artist', 'sky-dancer': 'Sky Dancer', 'beam-master': 'Beam Master',
    'tag-team': 'Tag Team Ace', 'assist-king': 'Assist Royalty', 'meteor-caller': 'Meteor Caller', 'grab-fiend': 'Rush Fiend', 'mirror': 'Living Mirror',
    'sparked': 'Sparked', 'wish-maker': 'Wish Maker', 'wrecker': 'Stage Wrecker', 'dramatist': 'Dramatist', 'legend-combo': 'Legendary Hands',
    'story-1': 'Spark of the Wastes', 'story-2': 'Gale Sworn', 'story-3': 'Star Breaker', 'story-4': 'Beyond Singularity',
    'arcade-bronze': 'Bronze Champion', 'arcade-silver': 'Silver Champion', 'arcade-gold': 'Gold Champion', 'arcade-legend': 'Arcade Legend',
    survivor: 'Survivor', 'endless': 'Endless', 'boss-slayer': 'Boss Slayer', 'mission-ace': 'Mission Ace', collector: 'Collector', 'level-30': 'Veteran', 'level-60': 'Ascended Master',
  };
  const STICKERS = {
    star: ['Star', '#ffd23a'], flame: ['Flame', '#ff6a2a'], bolt: ['Bolt', '#ffe23a'], crown: ['Crown', '#ffcc33'], moon: ['Moon', '#c8a8ff'], leaf: ['Jade Leaf', '#4fe08a'],
    gem: ['Gem', '#6ae0ff'], wave: ['Gale', '#9fe6ff'], orb: ['Ki Orb', '#ff3a6a'], shield: ['Shield', '#9fb3d0'], comet: ['Comet', '#ffb04a'], eye: ['Third Eye', '#b46aff'],
    heart: ['Heart', '#ff5a8a'], blade: ['Blade', '#dfe8ff'], spiral: ['Spiral', '#7ff0ff'], sun: ['Sun', '#ffb03a'], snow: ['Snowflake', '#dff6ff'], wing: ['Wing', '#ffffff'],
    drop: ['Drop', '#3ad1ff'], hex: ['Hex', '#7dff5a'], cross: ['Cross Strike', '#ff4a4a'], ring: ['Halo', '#ffe9a8'], meteor: ['Meteor', '#ff8a3a'], planet: ['Planet', '#8a7aff'],
  };
  P.TITLES = TITLES; P.STICKERS = STICKERS;
  // level rewards
  const LEVELS = {
    2: ['title', 'brawler'], 3: ['sticker', 'flame'], 4: ['stage', 'harbor'], 5: ['sticker', 'bolt'], 6: ['fighter', 'vela'], 7: ['title', 'ki-adept'], 8: ['sticker', 'leaf'],
    9: ['sticker', 'drop'], 10: ['title', 'sky-dancer'], 12: ['form', 'sora:2'], 13: ['sticker', 'wave'], 15: ['sticker', 'hex'], 17: ['sticker', 'snow'], 18: ['title', 'beam-master'],
    20: ['form', 'kiro:2'], 22: ['sticker', 'sun'], 25: ['sticker', 'wing'], 28: ['form', 'nyra:2'], 30: ['title', 'level-30'], 33: ['sticker', 'spiral'], 36: ['form', 'brakk:2'],
    40: ['sticker', 'ring'], 45: ['form', 'vela:2'], 50: ['sticker', 'planet'], 55: ['form', 'kaizen:5'], 60: ['title', 'level-60'],
    11: ['form', 'kaizen:2'], 14: ['form', 'kaizen:3'], 32: ['form', 'kiro:3'], 42: ['form', 'brakk:3'],
  };
  P.LEVEL_REWARDS = LEVELS;
  P.need = (lv) => 140 + lv * 45;
  // how each locked thing unlocks (shown in the collection)
  P.HOW = {
    'fighter:vela': 'Reach level 6, or finish Story chapter 1-3 on the Harbor path',
    'fighter:zerath': 'Defeat Zerath at the end of Story Arc 3, or clear Boss Rush',
    'form:kaizen:2': 'Finish Story chapter 1-2 (The Titan Returns), or reach level 11',
    'form:kaizen:3': 'Finish Story Arc 1, or reach level 14',
    'form:kaizen:5': 'Finish Story Arc 2, or reach level 55',
    'form:kiro:3': 'Win 15 matches as Kiro, or reach level 32',
    'form:brakk:3': 'Clear Boss Rush, or reach level 42',
    'form:sora:2': 'Reach level 12, or finish all Sora missions',
    'form:brakk:2': 'Clear Arcade on Silver or higher, or reach level 36',
    'form:nyra:2': 'Finish Story Arc 3, or reach level 28',
    'form:kiro:2': 'Win 10 fights in one Survival run, or reach level 20',
    'form:vela:2': 'Finish Story chapter 2-3 on the Trust path, or reach level 45',
    'form:zerath:2': 'Finish Story Arc 4 (Singularity), or clear Boss Rush on Hard',
    'stage:harbor': 'Reach level 4, or finish Story Arc 1',
    'stage:citadel': 'Reach Story chapter 3-4',
    'pal:1': 'Win 3 matches with this fighter',
    'pal:2': 'Clear 3 of this fighter\'s missions',
    'pal:3': 'Buy in the Shop (200 crystals)',
    'pal:4': 'Clear all 6 of this fighter\'s missions',
  };
  P.has = (kind, key) => !!(S().un[kind] && S().un[kind][key]);
  P.fighterUnlocked = (id) => { const d = KF.fighterById(id); return !d || !(d.locked || d.boss) || P.has('fighter', id); };
  P.formUnlocked = (id, i) => { const d = KF.fighterById(id); const f = d && d.forms[i]; return !f || !f.locked || P.has('form', id + ':' + i); };
  P.palUnlocked = (id, i) => !i || P.has('pal', id + ':' + i);
  P.stageUnlocked = (id) => { const s = KF.STAGES.find((x) => x.id === id); return !s || !s.locked || P.has('stage', id); };
  P.nameOf = function (kind, key) {
    if (kind === 'fighter') { const d = KF.fighterById(key); return d ? d.name : key; }
    if (kind === 'form') { const [id, i] = key.split(':'); const d = KF.fighterById(id); return d ? d.name + ' · ' + d.forms[+i].name : key; }
    if (kind === 'pal') { const [id, i] = key.split(':'); const d = KF.fighterById(id); return (d ? d.name : id) + ' · ' + KF.PALETTES[+i] + ' palette'; }
    if (kind === 'stage') { const s = KF.STAGES.find((x) => x.id === key); return s ? s.name : key; }
    if (kind === 'title') return '“' + (TITLES[key] || key) + '”';
    if (kind === 'sticker') return (STICKERS[key] || [key])[0] + ' sticker';
    return key;
  };
  P.grant = function (kind, key, quiet) {
    const u = S().un; u[kind] = u[kind] || {};
    if (u[kind][key]) return false;
    u[kind][key] = Date.now();
    if (!quiet) P.toast('UNLOCKED', { fighter: 'New fighter: ', form: 'New form: ', pal: '', stage: 'New stage: ', title: 'New title: ', sticker: '', costume: 'New outfit: ' }[kind] + P.nameOf(kind, key), 'unlock', kind === 'sticker' ? key : null);
    P.save();
    return true;
  };
  P.addXp = function (n, why) {
    const d = S(); n = Math.round(n);
    if (d.level >= MAX_LV) { d.xp = 0; return; }
    d.xp += n;
    while (d.level < MAX_LV && d.xp >= P.need(d.level)) {
      d.xp -= P.need(d.level); d.level++; d.crystals += 40;
      P.toast('LEVEL ' + d.level + '!', '+40 crystals', 'level');
      const r = LEVELS[d.level]; if (r) P.grant(r[0], r[1]);
    }
    P.save();
  };
  P.addCrystals = (n) => { S().crystals += Math.round(n); P.save(); };

  // ---------- shop ----------
  P.SHOP = [];
  for (const id of ['kaizen', 'sora', 'brakk', 'nyra', 'kiro', 'vela', 'zerath']) P.SHOP.push({ kind: 'pal', key: id + ':3', cost: 200 });
  for (const k of ['crown', 'gem', 'orb', 'shield', 'comet', 'eye', 'heart', 'blade', 'cross', 'meteor', 'moon']) P.SHOP.push({ kind: 'sticker', key: k, cost: 150 });
  for (const k of ['mirror', 'grab-fiend']) P.SHOP.push({ kind: 'title', key: k, cost: 250 });
  P.buy = function (item) {
    if (P.has(item.kind, item.key)) return 'owned';
    if (item.kind === 'pal' && !P.fighterUnlocked(item.key.split(':')[0])) return 'locked';
    if (S().crystals < item.cost) return 'poor';
    S().crystals -= item.cost; P.grant(item.kind, item.key); P.save(true); return 'ok';
  };

  // ---------- achievements ----------
  const st = () => S().stats;
  const ACH = [
    ['first-win', 'First Victory', 'Win a match', () => st().wins >= 1, 30, ['sticker', 'cross']],
    ['wins-10', 'Getting Good', 'Win 10 matches', () => st().wins >= 10, 50],
    ['wins-50', 'Veteran Fighter', 'Win 50 matches', () => st().wins >= 50, 120],
    ['wins-150', 'Unstoppable', 'Win 150 matches', () => st().wins >= 150, 250],
    ['combo-10', 'Combo Starter', 'Land a 10-hit combo', () => st().maxCombo >= 10, 30],
    ['combo-20', 'Combo Artist', 'Land a 20-hit combo', () => st().maxCombo >= 20, 60, ['title', 'combo-artist']],
    ['combo-30', 'Thirty Strikes', 'Land a 30-hit combo', () => st().maxCombo >= 30, 120],
    ['legendary', 'Legendary Hands', 'Get a LEGENDARY combo grade', () => st().legendary >= 1, 80, ['title', 'legend-combo']],
    ['meteor-1', 'Starfall', 'Land a meteor super', () => st().meteors >= 1, 50, ['title', 'meteor-caller']],
    ['meteor-10', 'Meteor Shower', 'Land 10 meteor supers', () => st().meteors >= 10, 120, ['sticker', 'meteor']],
    ['tag-1', 'Tag Out', 'Tag in a teammate', () => st().tags >= 1, 20],
    ['tag-combo', 'Relay', 'Tag in a teammate in the middle of a combo', () => st().tagCombos >= 1, 50, ['title', 'tag-team']],
    ['assist-25', 'Backup Plan', 'Call 25 assists', () => st().assists >= 25, 50],
    ['assist-combo', 'Combined Assault', 'Use an assist in a 10+ hit combo', () => st().assistCombos >= 1, 50, ['title', 'assist-king']],
    ['rush-1', 'Gotcha', 'Land a Rush Grab', () => st().rushes >= 1, 20],
    ['rush-break', 'Slippery', 'Break a Rush Grab', () => st().rushBreaks >= 1, 40],
    ['reflect-10', 'Return to Sender', 'Reflect 10 ki blasts', () => st().reflects >= 10, 60],
    ['spark-1', 'Sparked Up', 'Use Sparking Blast', () => st().sparks >= 1, 30, ['title', 'sparked']],
    ['wish-1', 'Seven Stars', 'Make a wish with 7 Star Shards', () => st().wishes >= 1, 60, ['title', 'wish-maker']],
    ['break-1', 'Collateral', 'Destroy a stage', () => st().stageBreaks >= 1, 40, ['title', 'wrecker']],
    ['drama-1', 'Dramatic Finish', 'Win with a Dramatic Finish', () => st().dramas >= 1, 60, ['title', 'dramatist']],
    ['perfect', 'Untouched', 'Win a 1v1 round without taking damage', () => st().perfects >= 1, 80],
    ['story-1', 'Arc 1 Complete', 'Finish Story Arc 1', () => !!S().story.flags.arc1, 100],
    ['story-2', 'Arc 2 Complete', 'Finish Story Arc 2', () => !!S().story.flags.arc2, 120],
    ['story-3', 'Arc 3 Complete', 'Finish Story Arc 3', () => !!S().story.flags.arc3, 150],
    ['story-4', 'The True End', 'Finish Story Arc 4', () => !!S().story.flags.arc4, 250],
    ['both-paths', 'Every Road', 'Play both sides of a story branch', () => Object.keys(S().story.done).filter((k) => /[ab]$/.test(k)).length >= 4, 100],
    ['arcade-bronze', 'Bronze Ladder', 'Clear Arcade on Bronze', () => !!S().arcade.bronze, 50],
    ['arcade-gold', 'Gold Ladder', 'Clear Arcade on Gold', () => !!S().arcade.gold, 150],
    ['arcade-s', 'S Rank', 'Get an S rank in Arcade', () => Object.values(S().arcade).some((a) => a && a.rank === 'S'), 150],
    ['survival-10', 'Survivor', 'Win 10 fights in one Survival run', () => S().survival.best >= 10, 100, ['title', 'survivor']],
    ['survival-25', 'Endless', 'Win 25 fights in one Survival run', () => S().survival.best >= 25, 200, ['title', 'endless']],
    ['bossrush', 'Boss Slayer', 'Clear Boss Rush', () => !!(S().bossrush.normal || S().bossrush.hard), 150, ['title', 'boss-slayer']],
    ['missions-10', 'Student', 'Clear 10 missions', () => Object.keys(S().missions).length >= 10, 60],
    ['missions-all', 'Mission Ace', 'Clear every mission', () => Object.keys(S().missions).length >= (KF.MISSIONS ? KF.MISSIONS.length : 999), 300, ['title', 'mission-ace']],
    ['all-fighters', 'Full Roster', 'Unlock every fighter', () => KF.ROSTER.every((d) => P.fighterUnlocked(d.id)), 100],
    ['collector', 'Collector', 'Own 20 stickers', () => Object.keys(S().un.sticker).length >= 20, 150, ['title', 'collector']],
    ['level-10', 'Level 10', 'Reach level 10', () => S().level >= 10, 50],
  ].map(([id, name, desc, test, crystals, reward]) => ({ id, name, desc, test, crystals, reward }));
  P.ACH = ACH;
  P.checkAll = function () {
    const d = S();
    for (const a of ACH) if (!d.ach[a.id]) {
      let ok = false; try { ok = a.test(); } catch (e) {}
      if (ok) { d.ach[a.id] = Date.now(); d.crystals += a.crystals; P.toast('ACHIEVEMENT', a.name + ' · +' + a.crystals + ' crystals', 'ach', 'star'); if (a.reward) P.grant(a.reward[0], a.reward[1]); }
    }
    // rule-based unlocks
    const s = d.stats, fl = d.story.flags;
    const R = (cond, kind, key) => { if (cond && !P.has(kind, key)) P.grant(kind, key); };
    R(d.level >= 6 || d.story.done['1-3b'], 'fighter', 'vela');
    R(fl.arc3 || d.bossrush.normal || d.bossrush.hard, 'fighter', 'zerath');
    R(fl.arc2, 'form', 'kaizen:5');
    R(d.story.done['1-2'] || d.level >= 11, 'form', 'kaizen:2');
    R(fl.arc1 || d.level >= 14, 'form', 'kaizen:3');
    R(((s.fighters.kiro || {}).wins || 0) >= 15 || d.level >= 32, 'form', 'kiro:3');
    R(d.bossrush.normal || d.bossrush.hard || d.level >= 42, 'form', 'brakk:3');
    R(KF.MISSIONS && KF.MISSIONS.filter((m) => m.fighter === 'sora').every((m) => d.missions[m.id]), 'form', 'sora:2');
    R(d.arcade.silver || d.arcade.gold || d.arcade.legend, 'form', 'brakk:2');
    R(fl.arc3, 'form', 'nyra:2');
    R(d.survival.best >= 10, 'form', 'kiro:2');
    R(d.story.done['2-3a'], 'form', 'vela:2');
    R(fl.arc4 || d.bossrush.hard, 'form', 'zerath:2');
    R(fl.arc1, 'stage', 'harbor');
    R(d.story.done['3-3a'] || d.story.done['3-3b'] || fl.arc3, 'stage', 'citadel');
    if (fl.arc1) R(1, 'title', 'story-1'); if (fl.arc2) R(1, 'title', 'story-2'); if (fl.arc3) R(1, 'title', 'story-3'); if (fl.arc4) R(1, 'title', 'story-4');
    for (const t of ['bronze', 'silver', 'gold', 'legend']) if (d.arcade[t]) R(1, 'title', 'arcade-' + t);
    for (const def of KF.ROSTER) {
      const fs = s.fighters[def.id] || {};
      R((fs.wins || 0) >= 3, 'pal', def.id + ':1');
      if (KF.MISSIONS) { const ms = KF.MISSIONS.filter((m) => m.fighter === def.id), n = ms.filter((m) => d.missions[m.id]).length; R(n >= 3, 'pal', def.id + ':2'); R(ms.length && n >= ms.length, 'pal', def.id + ':4'); }
    }
    P.save();
  };

  // ---------- live match tracking ----------
  // count only the local player (side 0) unless both are human (then neither counts for stats except matches)
  P.attach = function (g, cfg) {
    const counts = !cfg.noProgress && g.opts.inputs[0] && g.opts.inputs[0].isHuman;
    g._prog = { counts, maxCombo: 0, kos: 0, t0: Date.now() };
    const prev = g.onEvent;
    g.onEvent = (type, d, gg) => { if (prev) prev(type, d, gg); if (counts) P.onEvent(gg, type, d); if (cfg.onEvent) cfg.onEvent(type, d, gg); };
  };
  P.onEvent = function (g, type, d) {
    const s = st(), mine = d && d.side === 0;
    if (type === 'combo' && d.side === 0) {
      s.hits += d.hits || 0;
      if (d.hits > s.maxCombo) s.maxCombo = d.hits;
      g._prog.maxCombo = Math.max(g._prog.maxCombo, d.hits || 0);
      if (d.grade === 'LEGENDARY') s.legendary++;
      if (d.tagged && d.hits >= 6) s.tagCombos++;
      if (d.assisted && d.hits >= 10) s.assistCombos++;
    }
    if (!mine && type !== 'ko' && type !== 'rushBreak') return;
    switch (type) {
      case 'meteor': s.meteors++; break;
      case 'superStart': s.supers++; break;
      case 'tag': s.tags++; break;
      case 'assist': s.assists++; break;
      case 'rush': s.rushes++; break;
      case 'rushBreak': if (d.side === 0) s.rushBreaks++; break;
      case 'reflect': if (!d.melee) s.reflects++; break;
      case 'sparking': s.sparks++; break;
      case 'wish': s.wishes++; break;
      case 'stageBreak': s.stageBreaks++; break;
      case 'drama': s.dramas++; break;
      case 'ko': if (d.side === 1) { s.kos++; g._prog.kos++; } break;
    }
    if (type === 'meteor' || type === 'wish' || type === 'drama' || type === 'stageBreak' || type === 'tag' || type === 'rush' || type === 'sparking') P.checkAll();
  };
  // called when a match ends; returns {xp, crystals}
  P.matchEnd = function (g, won, extra) {
    if (!g._prog || !g._prog.counts) return { xp: 0, crystals: 0 };
    const s = st(); s.matches++; if (won) s.wins++; else s.losses++;
    s.timePlayed += Math.round((Date.now() - g._prog.t0) / 1000);
    for (const f of g.team[0]) { const fs = s.fighters[f.def.id] || (s.fighters[f.def.id] = { played: 0, wins: 0 }); fs.played++; if (won) fs.wins++; }
    if (won && !g.teamMode && g.f[0].hp >= g.f[0].maxHp) s.perfects++;
    const mult = (extra && extra.mult) || 1;
    const xp = Math.round(((won ? 120 : 45) + g._prog.maxCombo * 3 + g._prog.kos * 25) * mult);
    const cr = Math.round((won ? 30 : 10) * mult);
    P.addXp(xp); S().crystals += cr;
    P.checkAll(); P.save(true);
    return { xp, crystals: cr };
  };

  // ---------- stickers (drawn in code) ----------
  P.drawSticker = function (g, id, size) {
    const [, col] = STICKERS[id] || ['?', '#ffffff'];
    const s = size / 64; g.save(); g.scale(s, s);
    g.fillStyle = '#140c16'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
    g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.stroke();
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    const starP = (cx, cy, r, n, k) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r * k : r; p.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } poly(p); };
    switch (id) {
      case 'star': starP(32, 33, 19, 5, 0.45); break;
      case 'flame': g.beginPath(); g.moveTo(32, 10); g.bezierCurveTo(46, 24, 48, 34, 44, 44); g.bezierCurveTo(40, 54, 24, 54, 20, 44); g.bezierCurveTo(16, 34, 24, 28, 26, 20); g.bezierCurveTo(30, 28, 34, 26, 32, 10); g.fill(); g.fillStyle = '#ffe9a8'; g.beginPath(); g.ellipse(32, 44, 6, 8, 0, 0, 7); g.fill(); break;
      case 'bolt': poly([[36, 10], [18, 36], [30, 36], [26, 54], [46, 26], [34, 26]]); break;
      case 'crown': poly([[14, 44], [16, 22], [25, 32], [32, 16], [39, 32], [48, 22], [50, 44]]); g.fillRect(14, 46, 36, 5); break;
      case 'moon': g.beginPath(); g.arc(32, 32, 18, 0, 7); g.fill(); g.fillStyle = '#140c16'; g.beginPath(); g.arc(40, 26, 16, 0, 7); g.fill(); break;
      case 'leaf': g.beginPath(); g.moveTo(16, 48); g.quadraticCurveTo(14, 16, 48, 14); g.quadraticCurveTo(50, 46, 16, 48); g.fill(); g.strokeStyle = '#140c16'; g.lineWidth = 2; g.beginPath(); g.moveTo(18, 46); g.lineTo(44, 18); g.stroke(); break;
      case 'gem': poly([[20, 24], [26, 16], [38, 16], [44, 24], [32, 50]]); g.strokeStyle = '#140c16'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(20, 24); g.lineTo(44, 24); g.moveTo(32, 50); g.lineTo(28, 24); g.lineTo(32, 16); g.lineTo(36, 24); g.closePath(); g.stroke(); break;
      case 'wave': for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(14, 24 + i * 9); g.bezierCurveTo(22, 16 + i * 9, 30, 32 + i * 9, 38, 24 + i * 9); g.bezierCurveTo(42, 20 + i * 9, 48, 22 + i * 9, 50, 26 + i * 9); g.stroke(); } break;
      case 'orb': g.beginPath(); g.arc(32, 32, 16, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(27, 27, 5, 0, 7); g.fill(); break;
      case 'shield': poly([[32, 12], [48, 18], [46, 36], [32, 52], [18, 36], [16, 18]]); break;
      case 'comet': g.beginPath(); g.arc(40, 24, 9, 0, 7); g.fill(); g.lineWidth = 5; g.beginPath(); g.moveTo(34, 30); g.lineTo(16, 48); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(40, 34); g.lineTo(26, 50); g.moveTo(30, 24); g.lineTo(14, 38); g.stroke(); break;
      case 'eye': g.beginPath(); g.moveTo(12, 32); g.quadraticCurveTo(32, 12, 52, 32); g.quadraticCurveTo(32, 52, 12, 32); g.fill(); g.fillStyle = '#140c16'; g.beginPath(); g.arc(32, 32, 7, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(32, 32, 3, 0, 7); g.fill(); break;
      case 'heart': g.beginPath(); g.moveTo(32, 50); g.bezierCurveTo(10, 36, 14, 14, 32, 24); g.bezierCurveTo(50, 14, 54, 36, 32, 50); g.fill(); break;
      case 'blade': poly([[44, 12], [50, 14], [26, 42], [22, 40]]); g.fillRect(16, 40, 14, 4); g.fillRect(18, 44, 4, 8); break;
      case 'spiral': g.lineWidth = 3.5; g.beginPath(); for (let a = 0; a < 16; a += 0.2) { const r = a * 1.2; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.stroke(); break;
      case 'sun': g.beginPath(); g.arc(32, 32, 10, 0, 7); g.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(32 + Math.cos(a) * 15, 32 + Math.sin(a) * 15); g.lineTo(32 + Math.cos(a) * 22, 32 + Math.sin(a) * 22); g.stroke(); } break;
      case 'snow': g.lineWidth = 3; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(32 - Math.cos(a) * 20, 32 - Math.sin(a) * 20); g.lineTo(32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20); g.stroke(); } break;
      case 'wing': for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(26 + i * 5, 26 + i * 6, 16 - i * 2, 5, -0.6, 0, 7); g.fill(); } break;
      case 'drop': g.beginPath(); g.moveTo(32, 12); g.bezierCurveTo(44, 30, 46, 36, 44, 42); g.arc(32, 40, 12, 0.2, Math.PI - 0.2); g.bezierCurveTo(18, 36, 20, 30, 32, 12); g.fill(); break;
      case 'hex': { const p = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; p.push([32 + Math.cos(a) * 18, 32 + Math.sin(a) * 18]); } poly(p); g.fillStyle = '#140c16'; g.beginPath(); g.arc(32, 32, 7, 0, 7); g.fill(); break; }
      case 'cross': g.lineWidth = 7; g.beginPath(); g.moveTo(18, 18); g.lineTo(46, 46); g.moveTo(46, 18); g.lineTo(18, 46); g.stroke(); break;
      case 'ring': g.lineWidth = 5; g.beginPath(); g.ellipse(32, 24, 16, 6, 0, 0, 7); g.stroke(); starP(32, 40, 9, 4, 0.4); break;
      case 'meteor': g.beginPath(); g.arc(38, 38, 11, 0, 7); g.fill(); g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(30 - i * 4, 30 + i * 6 - 6); g.lineTo(12 - i * 2, 12 + i * 8); g.stroke(); } break;
      case 'planet': g.beginPath(); g.arc(32, 32, 12, 0, 7); g.fill(); g.lineWidth = 3; g.beginPath(); g.ellipse(32, 32, 22, 7, -0.4, 0, 7); g.stroke(); break;
      default: starP(32, 33, 18, 5, 0.45);
    }
    g.restore();
  };
})();
