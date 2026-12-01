// v3.3 roster data: two new original fighters (Mira Solenne, Juno Kade), three assist choices per fighter,
// two command specials per fighter, one unique trait per fighter, the timed GOLD SURGE, a hidden raid boss
// and two new stages (Ashen Forge, Starfall Ring). Everything is original and drawn in code.
'use strict';
(function () {
  const R = KF.ROSTER;
  R.push(
    {
      id: 'mira', name: 'MIRA SOLENNE', title: 'Dawn Lancer',
      desc: 'Sun-knight with a lance of light. Long reach, fast thrusts and a radiant burst that eats ki blasts.',
      scale: 1.0, hp: 960, speed: 1.06, power: 1.02, defense: 0.98, kiRate: 1.05,
      stats: { power: 4, speed: 4, ki: 4, defense: 3 },
      build: { chest: 13, waist: 9.5, arm: 5, leg: 8, female: true },
      c: { skin: '#f3d2b4', hair: '#ff7a2e', eye: '#ffb02a', top: '#f2efe6', sleeve: '#f2efe6', wrist: '#e8b43a',
           pants: '#c2a46e', belt: '#e8b43a', boots: '#7a5a2a', accent: '#e8b43a', brow: '#c0501e' },
      ki: { core: '#fff6d6', glow: '#ff9a2a' },
      hair: [[-30, 10, 1.15, 0.0], [-52, 13, 1.2, -0.7], [-78, 15, 0.5, -1.45], [-104, 15, -0.45, -1.4], [-130, 15, -1.2, -0.9],
             [-158, 12, -1.35, 0.2], [-184, 10, -1.05, 1.0]], hairInner: [-0.3, 0.1],
      blast: 'blade', beamName: 'ZENITH SPEAR', vanishCost: 20,
      forms: [
        { name: 'BASE', hair: '#ff7a2e', aura: '#ff9a2a', eye: '#ffb02a', mult: 1 },
        { name: 'DAYBREAK', hair: '#ffd23a', aura: '#ffd860', eye: '#fff2b0', mult: 1.3 },
        { name: 'ZENITH', hair: '#ffffff', aura: '#fff2c8', eye: '#ffb02a', mult: 1.4, locked: true },
      ],
      combo: { lights: 4, sdMax: 2, vanishMax: 1, vanishCost: 20 },
      superName: 'SOLAR CORONATION', meteorName: 'SUNFALL JUDGEMENT',
      assist: { name: 'Solar Lance', type: 'rail', note: 'A fast lance of light straight ahead.' },
      signature: { name: 'Daybreak Thrust', note: 'Four-hit chain into her Dawn Lance special (↓+KI) for a wall bounce.',
        steps: ['P', 'P', 'P', 'P', '↓+KI', 'DASH', 'P', 'P', 'K', '↓K', 'DASH', 'P', 'P', 'SP'],
        ai: ['P', 'P', 'P', 'P', 'SP1', 'D', 'P', 'P', 'K', 'dK', 'D', 'P', 'P', 'S'] },
      extras: ['ponytail', 'circlet', 'pauldron'],
      locked: true,
    },
    {
      id: 'juno', name: 'JUNO KADE', title: 'Iron Fist',
      desc: 'Scrap-yard brawler with a piston arm. Command grab, armoured heavies and a rocket punch.',
      scale: 1.08, hp: 1080, speed: 0.95, power: 1.1, defense: 1.05, kiRate: 0.95,
      stats: { power: 5, speed: 3, ki: 3, defense: 4 },
      build: { chest: 18, waist: 12.5, arm: 7, leg: 9.5 },
      c: { skin: '#c98e64', hair: '#2c2c36', eye: '#ff8a1a', top: '#405e44', sleeve: '#405e44', wrist: '#ff8a1a',
           pants: '#2c3240', belt: '#ff8a1a', boots: '#22252e', accent: '#ff8a1a', brow: '#1c1c24' },
      ki: { core: '#fff0d8', glow: '#ff8a1a' },
      hair: [[-42, 9, 0.9, -0.95], [-62, 10, 0.55, -1.95], [-84, 10, 0.0, -2.25], [-106, 10, -0.6, -2.05], [-128, 10, -1.1, -1.4], [-160, 9, -1.2, -0.3]], hairInner: [-0.1, -0.4],
      blast: 'boulder', beamName: 'FURNACE CANNON', vanishCost: 25,
      forms: [
        { name: 'BASE', hair: '#2c2c36', aura: '#ff8a1a', eye: '#ff8a1a', mult: 1 },
        { name: 'OVERCLOCK', hair: '#ff8a1a', aura: '#ff9a2a', eye: '#ffffff', mult: 1.3 },
        { name: 'MELTDOWN', hair: '#ff3a2a', aura: '#ff4a2a', eye: '#ffe0a0', mult: 1.42, locked: true },
      ],
      combo: { lights: 3, sdMax: 2, vanishMax: 1, vanishCost: 25, groundSlam: true },
      superName: 'PISTON STORM', meteorName: 'SCRAPYARD COMET',
      assist: { name: 'Iron Quake', type: 'quake', note: 'Leaps and slams the ground. Ground bounce.' },
      signature: { name: 'Hydraulic Press', note: 'Her heavy slam ground-bounces. Finish with Piston Jab (↓+KI).',
        steps: ['P', 'P', 'K', 'K', '↓K', 'DASH', 'P', 'P', 'K', '↓+KI', 'SP'],
        ai: ['P', 'P', 'K', 'K', 'dK', 'D', 'P', 'P', 'K', 'SP1', 'S'] },
      extras: ['pauldron', 'undercut'],
      locked: true,
    }
  );
  KF.LINES.mira = { intro: ['The dawn always comes. Today it comes for you.', 'Lance up. Let\'s shine.', 'Stand in the light with me.'],
    win: ['Morning has broken.', 'Rest. The sun keeps watch.', 'You burned bright. Not bright enough.'] };
  KF.LINES.juno = { intro: ['Piston\'s warm. Let\'s go.', 'I fixed this arm with scrap. Imagine what it does to you.', 'Hold still, I\'m calibrating.'],
    win: ['Built different.', 'That\'s what scrap can do.', 'Somebody hand me a wrench. You broke a bolt.'] };
  Object.assign(KF.RIVALS, {
    'juno|kiro': { name: 'Spark and Scrap',
      intro: { juno: 'You stole my generator, goggle kid.', kiro: 'Borrowed! I BORROWED it!' },
      win: { juno: 'I\'m taking my generator back.', kiro: 'Bzzt! Finders keepers, again!' },
      drama: { juno: ['My arm... shorted out...', 'Overclock this, kid!'], kiro: ['Okay... you can have it back...', 'Gigavolt beats scrap!'] } },
    'mira|vela': { name: 'Dawn and Dusk',
      intro: { mira: 'Every night ends, Vela.', vela: 'And every day bleeds into dark.' },
      win: { mira: 'Dawn wins this time.', vela: 'The veil swallows the sun.' },
      drama: { mira: ['The light... dims...', 'Rise, sun! ZENITH!'], vela: ['Too bright... I can\'t see...', 'Night falls on you, sun-knight.'] } },
    'brakk|juno': { name: 'Iron and Stone',
      intro: { brakk: 'METAL ARM. BRAKK WANTS TO SEE IT BEND.', juno: 'Big guy. Bigger dent.' },
      win: { brakk: 'Stone breaks metal.', juno: 'Metal breaks stone. Physics.' },
      drama: { brakk: ['Metal... too strong...', 'BRAKK CRUSHES SCRAP.'], juno: ['Hydraulics... failing...', 'Full pressure. GO!'] } },
  });

  // ---- three assist choices per fighter (A is the v3 assist) ----
  const AS = {
    kaizen: [['Crimson Rush', 'rush'], ['Sovereign Shadow', 'shadow'], ['Crimson Quake', 'quake']],
    sora: [['Gale Blades', 'blade'], ['Gale Rush', 'rush'], ['Tailwind Rail', 'rail']],
    brakk: [['Titan Quake', 'quake'], ['Core Gravity', 'gravity'], ['Boulder Rush', 'rush']],
    nyra: [['Jade Barrier', 'barrier'], ['Vine Blades', 'blade'], ['Leaf Step', 'shadow']],
    kiro: [['Thunder Rail', 'rail'], ['Volt Rush', 'rush'], ['Static Field', 'barrier']],
    vela: [['Shadow Step', 'shadow'], ['Dusk Blades', 'blade'], ['Night Pull', 'gravity']],
    zerath: [['Gravity Well', 'gravity'], ['Hollow Rail', 'rail'], ['Void Quake', 'quake']],
    mira: [['Solar Lance', 'rail'], ['Sunshield', 'barrier'], ['Dawn Rush', 'rush']],
    juno: [['Iron Quake', 'quake'], ['Piston Rush', 'rush'], ['Magnet Pull', 'gravity']],
  };
  const NOTE = { rush: 'Dashes in with a launching uppercut.', blade: 'Three blades straight ahead.', quake: 'Leaps and slams the ground. Ground bounce.',
    barrier: 'A barrier that eats ki blasts, then a spread shot.', rail: 'A fast horizontal beam.', shadow: 'Appears behind the foe and kicks them toward you.', gravity: 'Drags the foe in and pops them up.' };
  for (const d of R) { const a = AS[d.id]; if (a) d.assists = a.map(([name, type], i) => (i === 0 && d.assist ? d.assist : { name, type, note: NOTE[type] })); }

  // ---- command specials (↓+KI and BLK+KI) and traits; the move scripts live in v33.js ----
  const SP = {
    kaizen: [['Crimson Rising', 15, 'Invincible rising uppercut that launches.'], ['Sovereign Step', 20, 'Teleports behind the foe with a wall-bouncing kick.']],
    sora: [['Gale Spiral', 15, 'Spinning three-hit kick that travels forward.'], ['Tailwind Blades', 20, 'Two fast wind blades.']],
    brakk: [['Titan Stomp', 15, 'Ground shockwave that knocks down grounded foes.'], ['Meteor Grip', 25, 'Unblockable command grab and slam.']],
    nyra: [['Thorn Lance', 15, 'Low vine shot that pops the foe up.'], ['Jade Ward', 20, 'Counter stance: catches a melee hit and strikes back.']],
    kiro: [['Volt Drill', 15, 'Four-hit electric drill dash.'], ['Spark Mine', 20, 'Leaves a mine that explodes when touched.']],
    vela: [['Moon Scythe', 15, 'Rising crescent: a strong anti-air.'], ['Veil Dive', 20, 'Leaps and dives down with a spiking kick.']],
    zerath: [['Void Grip', 15, 'Drags the foe in, then pops them up.'], ['Collapse Orb', 25, 'A dark star appears on the foe and implodes.']],
    mira: [['Dawn Lance', 15, 'Lightning-fast lance thrust. Wall bounce.'], ['Sunburst', 25, 'Radiant burst around her that eats ki blasts.']],
    juno: [['Piston Jab', 15, 'Three armoured punches that walk forward.'], ['Rocket Knuckle', 20, 'Fires her piston fist across the screen.']],
  };
  const TR = {
    kaizen: ['Crimson Heat', 'Landing a 10+ hit combo refunds 20 ki.'],
    sora: ['Tailwind', 'Dashes and super dashes are 12% faster.'],
    brakk: ['Titan Armour', 'His heavy attacks absorb one hit during start-up.'],
    nyra: ['Jade Bloom', 'Recoverable (red) health heals even while she fights.'],
    kiro: ['Overcharge', 'Charges ki 35% faster. GOLD SURGE is timed but huge.'],
    vela: ['Night Veil', 'After a vanish she fades and ki blasts pass through her.'],
    zerath: ['Event Horizon', 'Blocking ki blasts feeds him ki.'],
    mira: ['Radiance', '+10% damage while above 70% health.'],
    juno: ['Iron Body', 'Takes 15% less damage from ki blasts and beams.'],
  };
  for (const d of R) { if (SP[d.id]) d.specials = SP[d.id].map(([name, cost, note]) => ({ name, cost, note })); if (TR[d.id]) d.trait = { name: TR[d.id][0], note: TR[d.id][1] }; }
  // GOLD SURGE becomes a timed power-up (25 s), then Kiro drops back to his best other form
  const kiro = R.find((d) => d.id === 'kiro'); const gs = kiro && kiro.forms.find((f) => f.name === 'GOLD SURGE'); if (gs) { gs.timed = 1500; gs.mult = 1.5; }

  // ---- hidden raid boss (not in the roster lists) ----
  const zer = R.find((d) => d.id === 'zerath');
  const HIDDEN = {
    colossus: Object.assign({}, zer, { id: 'colossus', name: 'HOLLOW COLOSSUS', title: 'Raid Boss', scale: 1.7, hp: 1250, speed: 0.82, power: 1.12, defense: 1.0,
      desc: 'A giant echo of the Hollow Star.', raid: true, boss: true, hidden: true, specials: zer.specials, trait: { name: 'Colossal', note: 'Super armour against light hits. Shockwave every few seconds.' },
      forms: zer.forms.map((f) => Object.assign({}, f, { locked: false })), c: Object.assign({}, zer.c, { top: '#2a1a4a', skin: '#9a8ec8' }) }),
  };
  KF.HIDDEN_FIGHTERS = HIDDEN;
  const oById = KF.fighterById;
  KF.fighterById = (id) => HIDDEN[id] || oById(id);

  // ---- looks (render2 LOOK table) ----
  if (KF.LOOK) {
    KF.LOOK.mira = { bangs: [[-30, 10, 1.0, -0.22]], gi: 0, tight: 1, belt: 'buckle', beltTails: 0, bootCuff: 1, wrap: 0, muscle: 0.95, glove: '#f2e2b8', bodyLines: 'armor' };
    KF.LOOK.juno = { bangs: [], gi: 0, tight: 0, belt: 'buckle', beltTails: 0, bootCuff: 1, wrap: 1, muscle: 1.3, glove: '#8f9aae', bodyLines: 'jacket' };
    KF.LOOK.colossus = KF.LOOK.zerath;
  }

  // ---- new stages ----
  const SD = KF.STAGE_DEFS, LW = 2 * KF.ARENA + 900, BOT = 160;
  const glow = (g, c, x, y, r, a) => KF.drawGlow && KF.drawGlow(g, c, x, y, r, a);
  SD.forge = {
    sky: [[0, '#140806'], [0.5, '#3a1208'], [0.8, '#8a2a0a'], [1, '#ff7a1a']],
    ambient: { color: '#ffb36a', kind: 'ember' },
    far(g, rnd) {
      for (let i = 0; i < 8; i++) { const x = -LW / 2 + rnd() * LW, h = 160 + rnd() * 160, w = 30 + rnd() * 30; // smoke stacks
        g.fillStyle = '#2a1410'; g.fillRect(x - w / 2, -h, w, h + 40); g.fillStyle = '#3a1c14'; g.fillRect(x - w / 2 - 4, -h - 8, w + 8, 10);
        glow(g, '#ff6a1a', x, -h - 4, 26, 0.6); }
      g.fillStyle = '#1e0c0a'; g.beginPath(); g.moveTo(-LW / 2, 40); for (let x = -LW / 2; x <= LW / 2; x += 60) g.lineTo(x, -40 - rnd() * 70); g.lineTo(LW / 2, 40); g.fill();
    },
    mid(g, rnd) {
      for (let i = 0; i < 6; i++) { const x = -LW / 2 + 200 + i * 380 + rnd() * 80; // furnaces with glowing mouths
        g.fillStyle = '#3a2420'; g.fillRect(x - 60, -150, 120, 160); g.fillStyle = '#2a1814'; g.fillRect(x - 70, -165, 140, 18);
        g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(x, -40, 30, Math.PI, 0); g.lineTo(x + 30, -10); g.lineTo(x - 30, -10); g.fill();
        g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(x, -34, 18, Math.PI, 0); g.fill(); glow(g, '#ff7a1a', x, -40, 70, 0.7);
        g.strokeStyle = '#1a0e0c'; g.lineWidth = 4; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x - 50 + k * 50, -300); g.lineTo(x - 50 + k * 50, -165); g.stroke(); } }
    },
    ground(g, rnd) {
      const grd = g.createLinearGradient(0, 0, 0, BOT); grd.addColorStop(0, '#4a3028'); grd.addColorStop(1, '#1a0e0a');
      g.fillStyle = grd; g.fillRect(-LW / 2, 0, LW, BOT); g.fillStyle = '#7a5040'; g.fillRect(-LW / 2, 0, LW, 3);
      for (let i = 0; i < 7; i++) { const x = -LW / 2 + rnd() * LW, w = 90 + rnd() * 120, y = 30 + rnd() * 120; // molten channels
        g.fillStyle = '#ff6a1a'; g.beginPath(); g.ellipse(x, y, w, 6 + rnd() * 4, 0, 0, 7); g.fill(); g.fillStyle = '#ffd27a'; g.beginPath(); g.ellipse(x, y, w * 0.7, 2.5, 0, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(20,10,8,0.6)'; g.lineWidth = 2; for (let x = -LW / 2; x < LW / 2; x += 80) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x + 20, BOT); g.stroke(); }
    },
  };
  SD.ring = {
    sky: [[0, '#070a22'], [0.5, '#141a4a'], [0.85, '#2a2a6a'], [1, '#4a3a7a']],
    ambient: { color: '#ffe9a8', kind: 'petal' },
    far(g, rnd) {
      g.fillStyle = '#ffffff'; for (let i = 0; i < 140; i++) { const x = -LW / 2 + rnd() * LW, y = -420 + rnd() * 380, r = rnd() * 1.6 + 0.3; g.globalAlpha = 0.4 + rnd() * 0.6; g.fillRect(x, y, r, r); } g.globalAlpha = 1;
      glow(g, '#dfe6ff', -260, -250, 60, 0.6); g.fillStyle = '#f2f4ff'; g.beginPath(); g.arc(-260, -250, 26, 0, 7); g.fill();
      g.fillStyle = '#1a1c40'; g.beginPath(); g.moveTo(-LW / 2, 60); for (let x = -LW / 2; x <= LW / 2; x += 40) g.lineTo(x, -50 - Math.abs(Math.sin(x * 0.01)) * 50); g.lineTo(LW / 2, 60); g.fill();
    },
    mid(g, rnd) {
      // tournament stands with lanterns and banners
      g.fillStyle = '#262a5a'; g.beginPath(); g.moveTo(-LW / 2, 0); g.lineTo(-LW / 2, -120); g.lineTo(LW / 2, -120); g.lineTo(LW / 2, 0); g.fill();
      for (let row = 0; row < 4; row++) { g.fillStyle = row % 2 ? '#30346a' : '#2a2e60'; g.fillRect(-LW / 2, -120 + row * 28, LW, 26); }
      for (let i = 0; i < 160; i++) { const x = -LW / 2 + rnd() * LW, y = -112 + ((rnd() * 4) | 0) * 28; g.fillStyle = ['#ff8a5a', '#7fe0ff', '#ffd23a', '#d0a0ff', '#ffffff'][(rnd() * 5) | 0]; g.beginPath(); g.arc(x, y + 6, 4, 0, 7); g.fill(); }
      for (let x = -LW / 2 + 60; x < LW / 2; x += 160) { g.strokeStyle = '#141633'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, -120); g.lineTo(x, -230); g.stroke();
        g.fillStyle = rnd() < 0.5 ? '#c0182b' : '#e8b43a'; g.beginPath(); g.moveTo(x, -228); g.lineTo(x + 34, -218); g.lineTo(x, -204); g.fill();
        g.fillStyle = '#ffcf6a'; g.beginPath(); g.arc(x, -132, 6, 0, 7); g.fill(); glow(g, '#ffcf6a', x, -132, 26, 0.6); }
    },
    ground(g, rnd) {
      const grd = g.createLinearGradient(0, 0, 0, BOT); grd.addColorStop(0, '#c8c0b0'); grd.addColorStop(1, '#5a5468');
      g.fillStyle = grd; g.fillRect(-LW / 2, 0, LW, BOT); g.fillStyle = '#efe8da'; g.fillRect(-LW / 2, 0, LW, 3);
      g.strokeStyle = 'rgba(60,50,70,0.5)'; g.lineWidth = 1.5;
      for (let row = 0; row < 8; row++) { const y = 8 + row * 18; g.beginPath(); g.moveTo(-LW / 2, y); g.lineTo(LW / 2, y); g.stroke(); for (let x = -LW / 2 + (row % 2) * 40; x < LW / 2; x += 80) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 18); g.stroke(); } }
      g.strokeStyle = '#c0182b'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 60, 260, 40, 0, 0, 7); g.stroke();
    },
  };
  if (KF.STAGE_LIGHT) {
    KF.STAGE_LIGHT.forge = { rim: '#ff9a50', sun: [0.5, 0.85], sunC: '#ff7a2a', haze: 'rgba(255,100,40,', cloud: 'rgba(60,20,10,', rays: 1 };
    KF.STAGE_LIGHT.ring = { rim: '#dfe6ff', sun: [0.25, 0.2], sunC: '#dfe6ff', haze: 'rgba(160,170,255,', cloud: 'rgba(40,40,90,', aurora: 1 };
  }
  KF.STAGES.push(
    { id: 'forge', name: 'Ashen Forge', desc: 'Molten foundry where Juno builds her arm', locked: true },
    { id: 'ring', name: 'Starfall Ring', desc: 'Tournament ring under a night full of stars', locked: true },
  );
  KF.ROUTES.push(
    { name: 'Command specials', steps: ['↓+KI', 'BLK+KI'], note: 'Every fighter has two specials (see the fighter list). Both cancel from a hit to extend combos.' },
    { name: 'Guard Cancel', steps: ['BLK (blocking)', 'hold A1 / A2'], note: 'While blocking, tag a teammate in for 50 ki. They burst in with a strike that knocks the attacker away.' },
    { name: 'Super chain', steps: ['during your super', 'tap A1 / A2'], note: 'With 100 ki left, a teammate follows straight into their own super.' },
    { name: 'Air dash', steps: ['jump', 'DASH + back / up / down'], note: 'Jumping air dash in 8 directions. DASH toward the foe is still the homing super dash.' },
    { name: 'Throw tech', steps: ['BLK+P when grabbed'], note: 'Grab at the same moment to break a Rush Grab.' },
  );
})();
