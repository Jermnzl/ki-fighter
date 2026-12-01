// v3 roster data: two new original fighters, extra (locked) forms, assists, meteor supers,
// alternate palettes, rivalries, intro lines, win quotes and two new stages.
'use strict';
(function () {
  const R = KF.ROSTER;
  R.push(
    {
      id: 'vela', name: 'VELA NOCT', title: 'Night Veil',
      desc: 'Shadow duelist. Twin dusk blades, cheap vanishes and the fastest dash in the game.',
      scale: 0.96, hp: 900, speed: 1.18, power: 0.98, defense: 0.92, kiRate: 1.1,
      stats: { power: 3, speed: 5, ki: 4, defense: 2 },
      build: { chest: 13, waist: 9.5, arm: 5, leg: 7.8, female: true },
      c: { skin: '#e8c3a8', hair: '#c9c2e8', eye: '#c06bff', top: '#3e2f66', sleeve: '#3e2f66', wrist: '#8a5ae8',
           pants: '#2f2552', belt: '#8a5ae8', boots: '#4c3f70', accent: '#c06bff', brow: '#7a6fa0' },
      ki: { core: '#f4e8ff', glow: '#a04dff' },
      hair: [[-28, 10, 1.2, 0.2], [-50, 14, 1.25, -0.65], [-76, 17, 0.45, -1.4], [-104, 17, -0.5, -1.35], [-132, 17, -1.25, -0.8],
             [-160, 13, -1.4, 0.4], [-186, 10, -1.1, 1.2]], hairInner: [-0.35, 0.2],
      blast: 'shade', beamName: 'DUSK PIERCER', vanishCost: 12,
      forms: [
        { name: 'BASE', hair: '#c9c2e8', aura: '#a04dff', eye: '#c06bff', mult: 1 },
        { name: 'ECLIPSE', hair: '#1a1030', aura: '#ff3a9a', eye: '#ff9ad0', mult: 1.3 },
        { name: 'NEW MOON', hair: '#ffffff', aura: '#d8d0ff', eye: '#ffffff', mult: 1.4, locked: true },
      ],
      combo: { lights: 4, sdMax: 2, vanishMax: 2, vanishCost: 15 },
      superName: 'NIGHTFALL WALTZ',
      signature: { name: 'Veil Spiral', note: 'Four-hit light chain and two vanishes per combo.',
        steps: ['P', 'P', 'P', 'P', 'BLK+DASH', 'K', '↓K', 'DASH', 'P', 'P', 'BLK+DASH', 'P', 'P', 'K'],
        ai: ['P', 'P', 'P', 'P', 'V', 'K', 'dK', 'D', 'P', 'P', 'V', 'P', 'P', 'K'] },
      extras: ['longhair', 'collar', 'sashTail', 'circlet'],
      locked: true,
    },
    {
      id: 'zerath', name: 'ZERATH', title: 'The Hollow Star',
      desc: 'A dead star given a body. Slow, armoured and crushing. Gravity bends to him.',
      scale: 1.26, hp: 1250, speed: 0.9, power: 1.16, defense: 1.12, kiRate: 1.05,
      stats: { power: 5, speed: 2, ki: 4, defense: 5 },
      build: { chest: 20, waist: 13, arm: 7.5, leg: 10 },
      c: { skin: '#c4c0e2', hair: '#2a1c40', eye: '#ff2a6a', top: '#33215a', sleeve: '#33215a', wrist: '#8a3aff',
           pants: '#3a2860', belt: '#8a3aff', boots: '#3e2c62', accent: '#7a2aff', brow: '#3a2a50' },
      ki: { core: '#ffe0ff', glow: '#9b4dff' },
      hair: [[-34, 9, 1.1, -0.3], [-56, 12, 1.2, -1.2], [-78, 12, 0.55, -2.3], [-100, 12, -0.35, -2.45], [-124, 12, -1.15, -2.05],
             [-148, 12, -1.9, -1.1], [-172, 12, -2.1, 0.1], [-196, 10, -1.5, 1.1]], hairInner: [-0.1, -0.5],
      blast: 'void', beamName: 'EVENT HORIZON', vanishCost: 25,
      forms: [
        { name: 'BASE', hair: '#2a1c40', aura: '#9b4dff', eye: '#ff2a6a', mult: 1 },
        { name: 'HOLLOW CROWN', hair: '#ff2a6a', aura: '#ff2a6a', eye: '#ffffff', mult: 1.25 },
        { name: 'SINGULARITY', hair: '#ffffff', aura: '#ffffff', eye: '#ff2a6a', mult: 1.4, locked: true },
      ],
      combo: { lights: 3, sdMax: 2, vanishMax: 1, vanishCost: 25, groundSlam: true },
      superName: 'GRAVITY TOMB',
      signature: { name: 'Collapse Chain', note: 'His heavy slams and his ki orbs are huge and slow.',
        steps: ['P', 'P', 'K', 'K', '↓K', 'DASH', 'P', 'K', '↓K', 'KI', 'SP'],
        ai: ['P', 'P', 'K', 'K', 'dK', 'D', 'P', 'K', 'dK', 'B', 'S'] },
      extras: ['horns', 'pauldron', 'robe', 'circlet'],
      boss: true,
    }
  );
  KF.BLAST.shade = { cost: 6, spd: 11, dmg: 22, r: 6, n: 2 };
  KF.BLAST.void = { cost: 9, spd: 6, dmg: 46, r: 11, n: 1 };

  const extra = {
    kaizen: { assist: { name: 'Crimson Rush', type: 'rush', note: 'Dashes in with a launching uppercut.' }, meteorName: 'SOVEREIGN STARFALL' },
    sora: { assist: { name: 'Gale Blades', type: 'blade', note: 'Three wind blades straight ahead.' }, meteorName: 'HEAVENFALL GALE',
      form: { name: 'STORM EMPRESS', hair: '#c8a8ff', aura: '#a98bff', eye: '#ffffff', mult: 1.4, locked: true } },
    brakk: { assist: { name: 'Titan Quake', type: 'quake', note: 'Leaps and slams the ground. Ground bounce.' }, meteorName: 'WORLDBREAKER COMET',
      form: { name: 'CORE BREAKER', hair: '#ff2a6a', aura: '#ff2a6a', eye: '#ffffff', mult: 1.42, skin: '#5a3a4a', locked: true } },
    nyra: { assist: { name: 'Jade Barrier', type: 'barrier', note: 'A barrier that eats ki blasts, then a spread shot.' }, meteorName: 'JADE CONSTELLATION',
      form: { name: 'WORLD TREE', hair: '#ffd86a', aura: '#ffd86a', eye: '#ffffff', mult: 1.4, locked: true } },
    kiro: { assist: { name: 'Thunder Rail', type: 'rail', note: 'A fast horizontal lightning rail.' }, meteorName: 'GIGAVOLT METEOR',
      form: { name: 'GIGAVOLT', hair: '#ff6af0', aura: '#ff6af0', eye: '#ffffff', mult: 1.4, locked: true } },
    vela: { assist: { name: 'Shadow Step', type: 'shadow', note: 'Appears behind the foe and kicks them toward you.' }, meteorName: 'ECLIPSE FALL' },
    zerath: { assist: { name: 'Gravity Well', type: 'gravity', note: 'Drags the foe in and pops them up.' }, meteorName: 'HOLLOW STAR COLLAPSE' },
  };
  for (const d of R) {
    const e = extra[d.id]; if (!e) continue;
    d.assist = e.assist; d.meteorName = e.meteorName;
    if (e.form) d.forms.push(e.form);
  }
  // v3.2 golden states (appended so existing save keys keep their meaning)
  const GOLD = {
    kiro: { name: 'GOLD SURGE', hair: '#ffd84a', aura: '#ffd23a', eye: '#2ee6c8', mult: 1.42, gold: 2, locked: true },
    brakk: { name: 'GILDED TITAN', hair: '#ffd23a', aura: '#ffb020', eye: '#fff2a0', skin: '#a99a86', mult: 1.45, gold: 1, locked: true },
  };
  for (const d of R) if (GOLD[d.id]) d.forms.push(GOLD[d.id]);

  // ---- alternate palettes (body colours; hair follows the form) ----
  const keep = { skin: 1, eye: 1 };
  function hue(hex, deg) {
    const [r, g, b] = KF.hexToRgb(hex).map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    let h = 0, s = 0;
    if (mx !== mn) {
      const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6;
    }
    h = (h + deg / 360) % 1; if (h < 0) h += 1;
    const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    let R2, G2, B2;
    if (s === 0) R2 = G2 = B2 = l; else { const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; R2 = f(p, q, h + 1 / 3); G2 = f(p, q, h); B2 = f(p, q, h - 1 / 3); }
    return '#' + [R2, G2, B2].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  }
  KF.hueRotate = hue;
  const PAL_DEFS = [
    { name: 'Original', make: () => ({}) },
    { name: 'Prism', make: (c) => mapC(c, (v) => hue(v, 120)) },
    { name: 'Spectral', make: (c) => mapC(c, (v) => hue(v, 240)) },
    { name: 'Shadow', make: (c) => mapC(c, (v) => KF.shade(v, -0.5)) },
    { name: 'Royal Gold', make: (c) => ({ top: '#e8b43a', sleeve: c.sleeve === c.skin ? c.skin : '#e8b43a', pants: '#f4ecd8', belt: '#ffffff', boots: '#7a4a10', accent: '#ffffff', wrist: '#ffd86a' }) },
    // v3.3: three more (capsules / shop)
    { name: 'Crimson Dawn', make: (c) => ({ top: '#b3202e', sleeve: c.sleeve === c.skin ? c.skin : '#b3202e', pants: '#2c1a20', belt: '#ffd23a', boots: '#1c1014', accent: '#ffd23a', wrist: '#ffd23a' }) },
    { name: 'Frostbite', make: (c) => ({ top: '#dff4ff', sleeve: c.sleeve === c.skin ? c.skin : '#dff4ff', pants: '#56789c', belt: '#7fe0ff', boots: '#2a3a52', accent: '#7fe0ff', wrist: '#7fe0ff' }) },
    { name: 'Midnight', make: (c) => ({ top: '#22346e', sleeve: c.sleeve === c.skin ? c.skin : '#22346e', pants: '#141d40', belt: '#ffd23a', boots: '#0e142c', accent: '#ffd23a', wrist: '#ffd23a' }) },
  ];
  function mapC(c, fn) { const o = {}; for (const k in c) if (!keep[k] && k !== 'hair' && !(k === 'sleeve' && c.sleeve === c.skin)) o[k] = fn(c[k]); return o; }
  KF.PALETTES = PAL_DEFS.map((p) => p.name);
  KF.paletteFor = function (def, i) {
    def._pal = def._pal || [];
    if (!def._pal[i]) def._pal[i] = (PAL_DEFS[i] || PAL_DEFS[0]).make(def.c);
    return def._pal[i];
  };

  // ---- intros, win quotes and rivalries (all original) ----
  KF.LINES = {
    kaizen: { intro: ['My crimson ki doesn\'t lose twice.', 'Show me everything you have.', 'Let\'s make this one count.'],
      win: ['Get stronger. Then come find me again.', 'The Sovereign stands.', 'Good fight. My turn to rest.'] },
    sora: { intro: ['Try to keep up with the wind.', 'One breath and I\'m behind you.', 'Dance with me!'],
      win: ['Too slow! The wind waits for no one.', 'That was a nice breeze.', 'Light feet, heavy heart. You did well.'] },
    brakk: { intro: ['BRAKK WILL CRUSH.', 'A dead star taught me patience. You will not.', 'Small one. Stand still.'],
      win: ['Mountains do not apologise.', 'Rest in the crater.', 'BRAKK IS STILL STANDING.'] },
    nyra: { intro: ['I have already seen how this ends.', 'The jade leaves whisper your name.', 'Breathe, and be still.'],
      win: ['Exactly as the leaves foretold.', 'Your future is still bright. Just not today.', 'Peace returns to the grove.'] },
    kiro: { intro: ['Bzzzt! Ready, set, ZAP!', 'I\'ve been charging all day for this!', 'Bet you can\'t even see me move!'],
      win: ['Ha! Shocking, right?', 'Fully charged, totally unbeaten!', 'Someone write that one down!'] },
    vela: { intro: ['You won\'t see the blade that ends you.', 'Night falls. So will you.', 'Quiet now.'],
      win: ['The veil closes.', 'You fought in the light. I live in the dark.', 'Sleep well.'] },
    zerath: { intro: ['I swallowed a sun before your world was born.', 'Kneel to the hollow star.', 'Your light will feed me.'],
      win: ['Every star collapses. You were no different.', 'Silence. At last.', 'Darkness keeps what it takes.'] },
  };
  // key: sorted 'a|b'. intro/win are per fighter id. drama[id] = [line id says when it LOSES the dramatic finish, line it says when it WINS].
  KF.RIVALS = {
    'brakk|kaizen': { name: 'Ashes of the Crimson Valley',
      intro: { kaizen: 'You burned my valley, Titan. Today I pay it back.', brakk: 'The little flame from the valley. You grew.' },
      win: { kaizen: 'That was for every home you burned.', brakk: 'Your valley sleeps. Join it.' },
      drama: { kaizen: ['Brakk... why... my home...', 'For the Crimson Valley. This ends NOW!'], brakk: ['You still... burn so bright...', 'Embers go out, Sovereign.'] } },
    'nyra|sora': { name: 'Wind and Jade',
      intro: { sora: 'Sister. The temple can\'t hold me anymore.', nyra: 'You left the order, Sora. I came to bring you home.' },
      win: { sora: 'I\'m free, Nyra. Let me go.', nyra: 'Come home when the wind is tired.' },
      drama: { sora: ['You never... understood me...', 'I understood. I just chose the sky!'], nyra: ['The leaves... lied to me...', 'They never lie. You stopped listening, sister.'] } },
    'kaizen|kiro': { name: 'The Master and the Spark',
      intro: { kiro: 'Kaizen! Today I finally beat my hero!', kaizen: 'Then stop talking and show me, kid.' },
      win: { kiro: 'I... I did it! Sign my goggles!', kaizen: 'Closer every time. I\'m proud of you.' },
      drama: { kaizen: ['Heh... you really did it...', 'Not yet, Kiro. Watch closely. This is the Sovereign\'s way.'], kiro: ['Aww... so close...', 'This is the spark you lit, Kaizen! FULL POWER!'] } },
    'nyra|zerath': { name: 'The Prophecy of the Hollow Star',
      intro: { nyra: 'I saw you in every bad dream, Zerath.', zerath: 'Little oracle. Did you foresee your end?' },
      win: { nyra: 'The prophecy is broken. You are not.', zerath: 'Your visions go dark now.' },
      drama: { zerath: ['A seer... unmade me...?', 'See the dark, oracle. It is all that remains.'], nyra: ['The visions... fade...', 'The future was never yours to write!'] } },
    'kaizen|zerath': { name: 'The Void Within',
      intro: { kaizen: 'The void in my ki. It was always you.', zerath: 'You wear my power like borrowed armour, Sovereign.' },
      win: { kaizen: 'Your void is mine now. And I choose the light.', zerath: 'Return what you stole.' },
      drama: { zerath: ['You turned... my own void... against me...', 'I gave you the void. I take it back.'], kaizen: ['Not... like this...', 'This power was never yours to give. VOID ASCENSION!'] } },
    'sora|vela': { name: 'Hunter of the Wind',
      intro: { vela: 'Seven years I have hunted you, Gale Dancer.', sora: 'Then you know I\'m faster than you.' },
      win: { vela: 'The hunt is over.', sora: 'Tell whoever hired you: catch the wind yourself.' },
      drama: { sora: ['You... finally caught me...', 'You hunted wind. Wind doesn\'t stay to be caught!'], vela: ['Impossible... I never miss...', 'Seven years. The night always wins.'] } },
    'brakk|kiro': { name: 'The Stolen Star Core',
      intro: { brakk: 'TINY THIEF. GIVE BACK BRAKK\'S STAR CORE.', kiro: 'Finders keepers! It powers my goggles now!' },
      win: { brakk: 'Brakk takes back the core.', kiro: 'Still mine! Bzzzt!' },
      drama: { brakk: ['The core... it shocks... BRAKK...', 'BRAKK SAYS: TOO LATE.'], kiro: ['Okay okay you can have it back...', 'Your star core, FULL VOLTAGE!'] } },
  };
  KF.rivalKey = (a, b) => [a, b].sort().join('|');
  KF.rivalry = (a, b) => KF.RIVALS[KF.rivalKey(a, b)] || null;
  const pick = (arr, seed) => arr[Math.abs(seed | 0) % arr.length];
  KF.introLine = function (me, them, seed) {
    const r = KF.rivalry(me.id, them.id);
    if (r && r.intro[me.id]) return r.intro[me.id];
    const L = KF.LINES[me.id]; return L ? pick(L.intro, seed) : '';
  };
  KF.winQuote = function (me, them, seed) {
    const r = them && KF.rivalry(me.id, them.id);
    if (r && r.win[me.id]) return r.win[me.id];
    const L = KF.LINES[me.id]; return L ? pick(L.win, seed) : '';
  };

  KF.STAGES.push(
    { id: 'harbor', name: 'Neon Harbor', desc: 'Night docks under a glowing skyline', locked: true },
    { id: 'citadel', name: 'Void Citadel', desc: 'Zerath\'s fortress at the edge of the dark', locked: true },
  );
  KF.ROUTES.push(
    { name: 'Tag & assists (3v3)', steps: ['tap A1 / A2', 'hold A1 / A2'], note: 'Tap to call a benched teammate for one move. Hold to tag them in. Mid-combo tag-ins fly in with a homing strike.' },
    { name: 'Meteor super', steps: ['…combo', 'SP (2 full ki bars)'], note: 'Fill the gold METEOR bar (ki beyond 100) then cancel a hit into SP for a longer, stronger cinematic.' },
    { name: 'Rush Grab', steps: ['BLK+P'], note: 'Unblockable grab that starts a combo. The victim can break it by pressing P, K or KI quickly.' },
    { name: 'Reflect', steps: ['BLK+K'], note: 'Bat ki blasts back and push attackers away.' },
    { name: 'Sparking Blast', steps: ['PWR (once per match)'], note: 'When you can\'t power up, PWR triggers Sparking: more damage, faster ki and recovering health. Lasts longer with fewer teammates left.' },
  );
})();
