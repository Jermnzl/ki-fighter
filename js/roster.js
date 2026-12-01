// Original fighters only. Every look here is drawn in code (see render.js).
'use strict';
(function () {
  // Hair spikes: [baseAngleDeg, halfWidthDeg, tipX, tipY] in head-radius units, facing right.
  // Angles run from the forehead (about -15) over the top (-90) to the nape (about -200).
  const R = (KF.ROSTER = [
    {
      id: 'kaizen', name: 'KAIZEN', title: 'The Crimson Sovereign',
      desc: 'Balanced brawler with crimson ki. Climbs three golden Ascension tiers, then AURA GOD and VOID.',
      scale: 1.0, hp: 1000, speed: 1.0, power: 1.0, defense: 1.0, kiRate: 1.0,
      stats: { power: 4, speed: 4, ki: 4, defense: 4 },
      build: { chest: 16.6, waist: 10.6, arm: 6.4, leg: 9.2 },
      // v3.8 Kaizen pass: flat saturated 90s TV palette - crimson wrap gi, charcoal undershirt / wristbands / boots, gold belt
      // v3.8 Blender sprite: navy sleeveless gi with red trim + red sash (the all-red gi is the alt outfit, roster37 COST)
      c: { skin: '#f6c193', hair: '#d8d4e8', eye: '#f2a81c', top: '#2a2e57', sleeve: '#f6c193', wrist: '#25212e',
           pants: '#2a2e57', belt: '#cc2030', boots: '#25212e', accent: '#c0182b', brow: '#2a2434' },
      ki: { core: '#ffe2e2', glow: '#ff2b3c' },
      hair: [[-30, 9, 1.25, -0.05], [-48, 12, 1.45, -0.8], [-68, 13, 0.85, -1.85], [-90, 13, 0.0, -2.1], [-112, 13, -0.95, -1.9],
             [-135, 13, -1.8, -1.25], [-158, 13, -2.1, -0.35], [-183, 11, -1.6, 0.6]], hairInner: [-0.05, -0.5],
      blast: 'crescent', beamName: 'SOVEREIGN CANNON', vanishCost: 20,
      // v3.2: golden Ascension tiers. Locked tiers are skipped when powering up, so AURA GOD stays reachable.
      // Save keys are 'kaizen:<index>'; v3.1 saves that owned 'kaizen:3' (VOID) are migrated to 'kaizen:5' in progress.js.
      forms: [
        { name: 'BASE', hair: '#d8d4e8', aura: '#ff2b3c', eye: '#f2b72c', mult: 1 },
        { name: 'GOLDEN ASCENSION', hair: '#ffd23a', aura: '#ffc21a', eye: '#2ee6c8', mult: 1.15, gold: 1 },
        { name: 'GOLDEN ASCENSION II', hair: '#ffdb45', aura: '#ffd23a', eye: '#2ee6c8', mult: 1.21, gold: 2, locked: true },
        { name: 'GOLDEN ASCENSION III', hair: '#ffe15a', aura: '#ffcc22', eye: '#2ee6c8', mult: 1.27, gold: 3, locked: true },
        { name: 'AURA GOD', hair: '#3ab8ff', aura: '#2aa8ff', eye: '#bfefff', mult: 1.32 },
        { name: 'VOID ASCENSION', hair: '#b46bff', aura: '#9b4dff', eye: '#ecd2ff', mult: 1.4, locked: true },
      ],
      combo: { lights: 3, sdMax: 2, vanishMax: 1, vanishCost: 25, jugBonusPerForm: 3 },
      superName: 'SOVEREIGN FINALE',
      signature: { name: 'Crimson Sovereign Chain', note: 'Each transformation raises his juggle limit, so his air loops last longer.',
        steps: ['P', 'P', 'K', 'K', 'DASH', 'P', 'P', 'K', '↓K', 'BLK+DASH', 'DASH', 'P', 'P', 'SP'],
        ai: ['P', 'P', 'K', 'K', 'D', 'P', 'P', 'K', 'dK', 'V', 'D', 'P', 'P', 'S'] },
      extras: ['ponytail', 'scar', 'undercut'],
    },
    {
      id: 'sora', name: 'SORA VALE', title: 'Gale Dancer',
      desc: 'Lightning-fast wind fighter. Weak hits, long combos and piercing wind blades.',
      scale: 0.95, hp: 930, speed: 1.2, power: 0.96, defense: 0.97, kiRate: 1.05,
      stats: { power: 3, speed: 5, ki: 4, defense: 3 },
      build: { chest: 13, waist: 9.5, arm: 5, leg: 7.5, female: true },
      c: { skin: '#f6d3b5', hair: '#2fc4b8', eye: '#1fa7c9', top: '#eef3f6', sleeve: '#eef3f6', wrist: '#2fc4b8',
           pants: '#1e5662', belt: '#2fc4b8', boots: '#dfe6ea', accent: '#ff4fa3', brow: '#1b7f78' },
      ki: { core: '#e9ffff', glow: '#37e6ff' },
      hair: [[-28, 10, 1.2, 0.25], [-48, 14, 1.3, -0.55], [-72, 18, 0.65, -1.35], [-100, 18, -0.3, -1.35], [-128, 18, -1.2, -1.0],
             [-154, 14, -1.45, 0.15], [-177, 12, -1.35, 1.15], [-198, 10, -0.7, 1.4]], hairInner: [-0.35, 0.2],
      blast: 'blade', beamName: 'GALE LANCE', vanishCost: 18,
      forms: [
        { name: 'BASE', hair: '#2fc4b8', aura: '#37e6ff', eye: '#1fa7c9', mult: 1 },
        { name: 'TEMPEST', hair: '#f2fbff', aura: '#bff8ff', eye: '#6ff3ff', mult: 1.3 },
      ],
      combo: { lights: 4, sdMax: 3, vanishMax: 1, vanishCost: 25 },
      superName: 'TEMPEST WALTZ',
      signature: { name: 'Gale Step Loop', note: 'Four-hit light chain and three super dashes per combo.',
        steps: ['P', 'P', 'P', 'P', 'K', '↓K', 'DASH', 'P', 'K', 'DASH', 'P', 'P', 'K', '↓K', 'DASH', 'P', 'P', 'P'],
        ai: ['P', 'P', 'P', 'P', 'K', 'dK', 'D', 'P', 'K', 'D', 'P', 'P', 'K', 'dK', 'D', 'P', 'P', 'P'] },
      extras: ['ribbon', 'collar', 'sashTail'],
    },
    {
      id: 'brakk', name: 'BRAKK', title: 'Iron Titan',
      desc: 'Horned giant from a dead star. Slow, huge health, and every hit lands like a meteor.',
      scale: 1.2, hp: 1100, speed: 0.84, power: 1.14, defense: 1.08, kiRate: 0.9,
      stats: { power: 5, speed: 2, ki: 3, defense: 5 },
      build: { chest: 19, waist: 13, arm: 7.5, leg: 10 },
      c: { skin: '#7f91aa', hair: '#a32a1c', eye: '#ff5a2a', top: '#2f4a2a', sleeve: '#7f91aa', wrist: '#6b6f78',
           pants: '#4a3524', belt: '#6b6f78', boots: '#2a2a2e', accent: '#b8873a', brow: '#3c4658' },
      ki: { core: '#fff0c8', glow: '#ff7a1a' },
      hair: [[-100, 14, -0.35, -1.6], [-122, 12, -0.9, -1.55]], hairCap: false,
      blast: 'boulder', beamName: 'MAGMA CANNON', vanishCost: 25,
      forms: [
        { name: 'BASE', hair: '#a32a1c', aura: '#ff7a1a', eye: '#ff5a2a', mult: 1, skin: '#7f91aa' },
        { name: 'MOLTEN', hair: '#ffb43a', aura: '#ff4a12', eye: '#fff2a0', mult: 1.3, skin: '#b8604a' },
      ],
      combo: { lights: 3, sdMax: 2, vanishMax: 1, vanishCost: 25, groundSlam: true },
      superName: 'METEOR TITAN',
      signature: { name: 'Titan Slam', note: 'His heavy (K K) slams foes into the floor and bounces them up for a launcher.',
        steps: ['P', 'K', 'K', '↓K', 'DASH', 'K', '↓K', 'P', 'P', 'K'],
        ai: ['P', 'K', 'K', 'dK', 'D', 'K', 'dK', 'P', 'P', 'K'] },
      extras: ['horns', 'pauldron', 'harness'],
    },
    {
      id: 'nyra', name: 'NYRA ORU', title: 'Jade Oracle',
      desc: 'Mystic zoner. Fires three-way ki spreads, charges ki fastest and keeps you at range.',
      scale: 0.98, hp: 950, speed: 0.95, power: 1.0, defense: 0.95, kiRate: 1.3,
      stats: { power: 4, speed: 3, ki: 5, defense: 3 },
      build: { chest: 13.5, waist: 10, arm: 5, leg: 8, female: true },
      c: { skin: '#d9a982', hair: '#3fcf6a', eye: '#7dffb0', top: '#3b2b5c', sleeve: '#3b2b5c', wrist: '#e0c060',
           pants: '#2a1f44', belt: '#3fcf6a', boots: '#1d1630', accent: '#e0c060', brow: '#1f7d3e' },
      ki: { core: '#eafff0', glow: '#3dff7a' },
      hair: [[-28, 10, 1.2, 0.3], [-50, 15, 1.2, -0.6], [-74, 18, 0.5, -1.3], [-102, 18, -0.45, -1.3], [-130, 18, -1.2, -0.85],
             [-158, 14, -1.35, 0.3], [-185, 10, -1.2, 1.0]], hairInner: [-0.35, 0.2],
      blast: 'spread', beamName: 'VERDANT RAY', vanishCost: 20,
      forms: [
        { name: 'BASE', hair: '#3fcf6a', aura: '#3dff7a', eye: '#7dffb0', mult: 1 },
        { name: 'EMERALD ASCENT', hair: '#c9ffe2', aura: '#7affb8', eye: '#ffffff', mult: 1.3 },
      ],
      combo: { lights: 3, sdMax: 2, vanishMax: 1, vanishCost: 25, blastFloat: true },
      superName: 'JADE SERAPH',
      signature: { name: 'Jade Lattice', note: 'Her ki blasts float juggled foes, so she can cancel into KI twice.',
        steps: ['P', 'P', 'K', '↓K', 'KI', 'KI', 'DASH', 'P', 'P', 'K', '↓K', 'SP'],
        ai: ['P', 'P', 'K', 'dK', 'B', 'B', 'D', 'P', 'P', 'K', 'dK', 'S'] },
      extras: ['longhair', 'robe', 'circlet'],
    },
    {
      id: 'kiro', name: 'KIRO VOLT', title: 'Thunder Kid',
      desc: 'Small, cheeky and electric. Cheap teleports and rapid double ki shots.',
      scale: 0.86, hp: 920, speed: 1.12, power: 0.95, defense: 0.95, kiRate: 1.1,
      stats: { power: 3, speed: 5, ki: 4, defense: 3 },
      build: { chest: 14, waist: 11, arm: 5.5, leg: 8 },
      c: { skin: '#f3c9a0', hair: '#2b4bd6', eye: '#3ad1ff', top: '#ff8a1f', sleeve: '#ff8a1f', wrist: '#2a2f3a',
           pants: '#2c3552', belt: '#ffd23a', boots: '#e9e9ee', accent: '#ffd23a', brow: '#182c84' },
      ki: { core: '#fffbe0', glow: '#ffe23a' },
      hair: [[-30, 10, 1.25, -0.15], [-48, 12, 1.5, -0.95], [-66, 12, 1.0, -1.85], [-88, 12, 0.1, -2.15], [-110, 12, -0.85, -2.0],
             [-133, 12, -1.65, -1.45], [-158, 12, -2.0, -0.5], [-182, 10, -1.5, 0.4]], hairInner: [-0.3, -0.1],
      blast: 'double', beamName: 'THUNDER RAIL', vanishCost: 12,
      forms: [
        { name: 'BASE', hair: '#2b4bd6', aura: '#ffe23a', eye: '#3ad1ff', mult: 1 },
        { name: 'OVERDRIVE', hair: '#7ff6ff', aura: '#8ff0ff', eye: '#ffffff', mult: 1.3 },
      ],
      combo: { lights: 3, sdMax: 2, vanishMax: 2, vanishCost: 12 },
      superName: 'THUNDERCLAP BARRAGE',
      signature: { name: 'Thunder Step', note: 'Vanish costs only 12 ki, and he can vanish twice per combo.',
        steps: ['P', 'P', 'P', 'BLK+DASH', 'K', 'K', 'BLK+DASH', 'P', '↓K', 'DASH', 'P', 'P', 'P'],
        ai: ['P', 'P', 'P', 'V', 'K', 'K', 'V', 'P', 'dK', 'D', 'P', 'P', 'P'] },
      extras: ['goggles', 'scarfY', 'jacket'],
    },
  ]);
  KF.fighterById = (id) => R.find((f) => f.id === id) || R[0];

  // Universal combo routes (shown in How to play and Training)
  KF.ROUTES = [
    { name: 'Auto combo', steps: ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'], note: 'Just mash P: jabs, launcher, auto super dash, air string, smash, chase again.' },
    { name: 'Knockback ender', steps: ['P', 'P', 'P', '→+P'], note: 'Hold the stick sideways on the 4th P for a wall-bounce finisher instead of a launcher.' },
    { name: 'Gatling', steps: ['P', 'K', 'K', 'DASH', 'P', 'P', 'K', '↓K'], note: 'Light > medium > heavy. Heavy wall-bounces; DASH chases.' },
    { name: 'Launcher', steps: ['P', 'K', '↓K', 'DASH', 'P', 'P', 'K', '↓K'], note: '↓K launches. DASH super-dashes to the foe. ↓K in the air smashes down (ground bounce).' },
    { name: 'Vanish extender', steps: ['…combo', 'BLK+DASH', 'P', 'K'], note: 'Teleport behind a hit-stunned foe and keep going (costs ki).' },
    { name: 'Ki / beam cancel', steps: ['P', 'P', 'K', 'KI', 'DASH'], note: 'KI or SP straight out of any hit. SP costs 50 ki.' },
    { name: 'Level 3 super', steps: ['…combo', 'SP (100 ki)'], note: 'At full ki, cancel any hit into SP for a cinematic super finisher. In neutral SP is still your beam.' },
    { name: 'Combo breaker', steps: ['BLK while hit'], note: 'Costs 50 ki, once per round, after 3+ hits. Blows the attacker away.' },
  ];

  KF.STAGES = [
    { id: 'wastes', name: 'Crimson Wastes', desc: 'Sunset canyon of red stone' },
    { id: 'temple', name: 'Sky Temple', desc: 'Floating ruins above the clouds' },
    { id: 'glacier', name: 'Glacier Rift', desc: 'Frozen night under the aurora' },
  ];
})();
