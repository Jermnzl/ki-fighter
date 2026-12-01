// v3 single-player content: story arcs (branching), arcade tiers, survival, boss rush and per-fighter missions.
'use strict';
(function () {
  const N = 'narrator';
  // ---------------- STORY ----------------
  // chapter: { id, arc, title, stage, lead, pre:[[who,text]], post:[[who,text]], fight:{p,e,diff,mods,pals,rounds}, branch, when, pick }
  const SH = 3; // Shadow palette index for hollow-touched copies
  const ARCS = [
    { n: 1, name: 'Embers of the Valley', lead: 'kaizen', blurb: 'A stolen star core wakes something in the dark.' },
    { n: 2, name: 'Hunter of the Wind', lead: 'sora', blurb: 'Seven years of being hunted. Tonight the hunter strikes.' },
    { n: 3, name: 'The Hollow Star', lead: 'nyra', blurb: 'The prophecy comes true. Storm the Void Citadel.' },
    { n: 4, name: 'Singularity', lead: 'kaizen', blurb: 'Old rivals, one last enemy, and the true end.' },
  ];
  const CH = [
    // ---- ARC 1 ----
    { id: '1-1', arc: 1, title: 'Spark in the Wastes', stage: 'wastes',
      pre: [[N, 'The Crimson Wastes. Heat shimmers over red stone.'], ['kiro', 'KAIZEN! Over here! It\'s me, Kiro! Your biggest fan!'], ['kaizen', 'The kid from the market. Why are your goggles glowing?'], ['kiro', 'Found a shiny rock. It buzzes. Anyway, fight me! If I win, I\'m your rival!'], ['kaizen', 'One round. Don\'t cry after.']],
      fight: { p: ['kaizen'], e: ['kiro'], diff: 'easy' },
      post: [['kiro', 'Ow... okay, maybe not rival yet. Sidekick?'], ['kaizen', 'That "shiny rock" has a heartbeat, Kiro.'], [N, 'The ground shakes. Something huge is coming over the ridge.']] },
    { id: '1-2', arc: 1, title: 'The Titan Returns', stage: 'wastes',
      pre: [['brakk', 'TINY THIEF. GIVE BACK BRAKK\'S STAR CORE.'], ['kaizen', 'Brakk. Last time I saw you, my valley was on fire.'], ['brakk', 'The little flame. You grew. Move, or burn again.'], ['kaizen', 'Kiro, stay back. This one is personal.']],
      fight: { p: ['kaizen'], e: ['brakk'], diff: 'normal' },
      post: [['brakk', 'The core... is not a toy. It is a piece of a dead star.'], ['brakk', 'The Hollow Star. If it wakes, every light goes out.'], ['kiro', '...So I should NOT have plugged it into my goggles?'], [N, 'Kaizen\'s hair still crackles gold. The fight pushed him past his limit.'], ['kaizen', 'That heat... a second golden tier. GOLDEN ASCENSION II.'], [N, 'When Kaizen turns around, Kiro is gone. So is the core.']] },
    { id: '1-3', arc: 1, title: 'Which Way?', branch: { key: 'a1', q: 'Kiro ran off with the star core. Where does Kaizen go?', opts: [
      { v: 'a', to: '1-3a', label: 'The Sky Temple', desc: 'Ask the Jade Oracle what the core is. (Fight Sora)' },
      { v: 'b', to: '1-3b', label: 'The Neon Harbor', desc: 'Follow Kiro\'s trail of sparks to the docks. (Fight Vela, unlocks her)' }] } },
    { id: '1-3a', arc: 1, title: 'Steps of the Sky Temple', stage: 'temple', when: { a1: 'a' },
      pre: [['sora', 'The temple is closed to outsiders. Even famous ones.'], ['kaizen', 'Sora Vale. I heard you left the order.'], ['sora', 'I left. I still guard the stairs when my sister asks. Show me you\'re worth her time.']],
      fight: { p: ['kaizen'], e: ['sora'], diff: 'normal' },
      post: [['sora', 'Fine. Nyra is waiting. She says she dreamt about you.'], ['sora', 'And about a boy with glowing goggles. He\'s already inside.']] },
    { id: '1-3b', arc: 1, title: 'Lights over the Harbor', stage: 'harbor', when: { a1: 'b' },
      pre: [[N, 'Neon Harbor. Rain on steel, music from somewhere.'], ['vela', 'Quiet now. The boy and his core belong to my client.'], ['kaizen', 'Your client can come ask me himself.'], ['vela', 'He will. Long after you\'re gone.']],
      fight: { p: ['kaizen'], e: ['vela'], diff: 'normal', mods: [null, { hpMul: 0.9 }] },
      post: [['vela', 'You\'re strong. My client said you would be.'], ['vela', 'He also said you carry his void inside you. Ask yourself what that means.'], [N, 'Vela vanishes into the rain. Kiro crawls out from behind a crate.'], ['kiro', 'Can we go somewhere with fewer ninjas?']] },
    { id: '1-4', arc: 1, title: 'The Oracle\'s Warning', stage: 'temple',
      pre: [['nyra', 'The Crimson Sovereign and the spark. Just as the leaves said.'], ['nyra', 'Before I tell you what is coming, I need to see you fight together.'], ['kiro', 'Team-up! Kaizen, I call the cool poses.'], ['sora', 'I\'ll take her side. Sorry, Sovereign.']],
      fight: { p: ['kaizen', 'kiro'], e: ['nyra', 'sora'], diff: 'normal' },
      post: [['nyra', 'Good. You will need each other.'], ['nyra', 'The core is a splinter of Zerath, the Hollow Star. It wants to go home.'], ['nyra', 'And every time Kiro uses it, Zerath hears.'], [N, 'The temple bells ring on their own. Ice creeps across the courtyard.']] },
    { id: '1-5', arc: 1, title: 'Echo of the Hollow Star', stage: 'glacier',
      pre: [[N, 'An echo of Zerath forms out of the frozen dark.'], ['zerath', 'Little spark. You hold a piece of me.'], ['zerath', 'And you, Sovereign. Do you remember the void I gave you?'], ['kaizen', 'Whatever you are, you don\'t get the kid.']],
      fight: { p: ['kaizen', 'kiro'], e: ['zerath'], diff: 'normal', mods: [null, { hpMul: 0.8 }] },
      post: [['zerath', 'This is only an echo. My body sleeps in the Citadel.'], ['zerath', 'Keep the core warm for me.'], [N, 'The echo shatters into black snow.'], ['kaizen', 'He knows me. Why does he know me?'], [N, 'The cold cannot touch him. Gold fire runs down his back like a mane.'], [N, 'ARC 1 COMPLETE. GOLDEN ASCENSION III and the Neon Harbor stage are unlocked.']], ends: 1 },
    // ---- ARC 2 ----
    { id: '2-1', arc: 2, title: 'Night Ambush', stage: 'harbor',
      pre: [['sora', 'Seven years of looking over my shoulder. Come out, Veil.'], ['vela', 'Seven years I have hunted you, Gale Dancer.'], ['sora', 'Then you know I\'m faster than you.'], ['vela', 'Tonight I was promised a faster blade.']],
      fight: { p: ['sora'], e: ['vela'], diff: 'normal' },
      post: [['vela', 'He told me you would run. You didn\'t.'], ['sora', 'Who is "he"?'], ['vela', 'A voice from the dark. He pays in starlight.']] },
    { id: '2-2', arc: 2, title: 'Sisters', stage: 'temple',
      pre: [['nyra', 'You left the order, Sora. I came to bring you home.'], ['sora', 'Not now, Nyra. Vela\'s client is the Hollow Star, isn\'t it?'], ['nyra', 'Come home and I will tell you everything.'], ['sora', 'You know I won\'t. So let\'s do this the old way.']],
      fight: { p: ['sora'], e: ['nyra'], diff: 'normal' },
      post: [['nyra', 'Yes. Zerath hired her to bring him the wind. Your wind.'], ['nyra', 'A storm and a star core. Enough to wake him fully.'], ['sora', 'Then the hunter is a pawn. Maybe pawns can switch sides.']] },
    { id: '2-3', arc: 2, title: 'The Hunter\'s Choice', branch: { key: 'a2', q: 'Brakk and Kiro are fighting over the core at the docks. Vela is watching. What does Sora do?', opts: [
      { v: 'a', to: '2-3a', label: 'Trust Vela', desc: 'Team up with your hunter to stop the brawl. (2v2, unlocks Vela\'s NEW MOON)' },
      { v: 'b', to: '2-3b', label: 'Hunt the Hunter', desc: 'End seven years of running. (1v1 vs Eclipse Vela, hard)' }] } },
    { id: '2-3a', arc: 2, title: 'Unlikely Partners', stage: 'harbor', when: { a2: 'a' },
      pre: [['sora', 'Vela. One night, we stop being enemies.'], ['vela', '...One night.'], ['brakk', 'MORE TINY PEOPLE.'], ['kiro', 'Sora! Help! He\'s trying to unplug my goggles!']],
      fight: { p: ['sora', 'vela'], e: ['brakk', 'kiro'], diff: 'normal' },
      post: [['vela', 'For the first time in seven years, I don\'t want to finish the job.'], ['vela', 'Zerath can find another blade.'], ['brakk', 'Brakk will hold the core. Brakk does not plug things into his face.']] },
    { id: '2-3b', arc: 2, title: 'End of the Hunt', stage: 'harbor', when: { a2: 'b' },
      pre: [['vela', 'Running out of sky, Gale Dancer?'], ['sora', 'No more running. Show me that faster blade.'], [N, 'Vela\'s shadow splits. Her eyes go pink: ECLIPSE.']],
      fight: { p: ['sora'], e: ['vela'], diff: 'hard', mods: [null, { form: 1, hpMul: 1.15 }] },
      post: [['vela', 'Impossible... I never miss...'], ['sora', 'You never had a reason to. Find one.'], [N, 'While they fought, Brakk took the core from Kiro. Somewhere, Zerath laughs.']] },
    { id: '2-4', arc: 2, title: 'The Void Mirror', stage: 'glacier',
      pre: [[N, 'Kaizen trains alone on the glacier. The void in his ki is louder now.'], ['kaizen', 'You again. My own shadow, wearing my face.'], [N, 'The reflection smiles. It burns with a darker crimson.']],
      fight: { p: ['kaizen'], e: ['kaizen'], diff: 'hard', mods: [null, { form: 4, power: 1.08 }], pals: [[0], [SH]] },
      post: [['kaizen', 'Zerath put this in me when I was a child. In the valley fire.'], ['kaizen', 'Fine. Then it\'s mine now.'], [N, 'Kaizen\'s aura cracks open. Black flame, crimson edge. VOID ASCENSION.']] },
    { id: '2-5', arc: 2, title: 'Storm over the Temple', stage: 'temple',
      pre: [[N, 'Shadows pour from the star core. Old friends rise with hollow eyes.'], ['nyra', 'They are hollow-touched. Zerath is using the core to puppet them.'], ['sora', 'Then we cut the strings.'], ['kaizen', 'Three on three. Let\'s go.']],
      fight: { p: ['kaizen', 'sora', '$a2'], e: ['brakk', 'kiro', '$a2x'], diff: 'hard', pals: [[0, 0, 0], [SH, SH, SH]], mods: [null, { power: 1.05 }] },
      post: [['kiro', 'Ugh... my head. Did I do something dumb again?'], ['brakk', 'The core is gone. It flew north. To the Citadel.'], ['nyra', 'Then the prophecy begins.'], [N, 'ARC 2 COMPLETE. Kaizen\'s VOID ASCENSION form is unlocked.']], ends: 2 },
    // ---- ARC 3 ----
    { id: '3-1', arc: 3, title: 'The Prophecy', stage: 'glacier',
      pre: [['nyra', 'I saw you in every bad dream, Zerath.'], ['zerath', 'Little oracle. Did you foresee your end?'], ['nyra', 'I saw a fight. I never saw who won.']],
      fight: { p: ['nyra'], e: ['zerath'], diff: 'normal', mods: [null, { hpMul: 0.9 }] },
      post: [['zerath', 'Enough. Come to the Citadel, all of you. I want an audience.'], [N, 'The sky above the glacier tears open, revealing a black star.']] },
    { id: '3-2', arc: 3, title: 'Hollow-Touched', stage: 'harbor',
      pre: [['kiro', 'Nyra! Sora and Vela are acting weird! Like, weirder!'], ['nyra', 'The core reached them. Hold them back without breaking them.'], ['kiro', 'No promises!']],
      fight: { p: ['nyra', 'kiro'], e: ['sora', 'vela'], diff: 'hard', pals: [[0, 0], [SH, SH]] },
      post: [['sora', 'Nyra? Sorry... it felt like being a kite in someone else\'s hand.'], ['vela', 'The Citadel has two ways in. The iron gate, or the shadow road.']] },
    { id: '3-3', arc: 3, title: 'Two Roads', branch: { key: 'a3', q: 'How does Nyra enter the Void Citadel?', opts: [
      { v: 'a', to: '3-3a', label: 'The Iron Gate', desc: 'Smash through with Brakk. (2v2 vs hollow Kaizen and Sora)' },
      { v: 'b', to: '3-3b', label: 'The Shadow Road', desc: 'Sneak in with Vela. (2v2 vs hollow Kiro and Brakk)' }] } },
    { id: '3-3a', arc: 3, title: 'The Iron Gate', stage: 'citadel', when: { a3: 'a' },
      pre: [['brakk', 'BRAKK KNOCKS.'], [N, 'The gate falls. Behind it, copies of Kaizen and Sora made of void.'], ['nyra', 'Echoes. Strike true, they break.']],
      fight: { p: ['nyra', 'brakk'], e: ['kaizen', 'sora'], diff: 'hard', pals: [[0, 0], [SH, SH]] },
      post: [['brakk', 'Brakk likes the gate way.'], ['nyra', 'The heart of the Citadel is close. I can hear it beating.']] },
    { id: '3-3b', arc: 3, title: 'The Shadow Road', stage: 'citadel', when: { a3: 'b' },
      pre: [['vela', 'Stay in my shadow. Step where I step.'], [N, 'Two hollow copies block the path: Kiro and Brakk, made of void.'], ['vela', 'Well. So much for quiet.']],
      fight: { p: ['nyra', 'vela'], e: ['kiro', 'brakk'], diff: 'hard', pals: [[0, 0], [SH, SH]] },
      post: [['vela', 'The road ends here. The heart is behind that door.'], ['nyra', 'Thank you, Vela. You chose well.']] },
    { id: '3-4', arc: 3, title: 'Citadel Heart', stage: 'citadel',
      pre: [[N, 'The heart of the Citadel: a hall of floating obsidian.'], ['kaizen', 'Sorry we\'re late. Sora wanted to make an entrance.'], ['sora', 'It worked, didn\'t it?'], ['nyra', 'Three guardians. Hollow copies of our friends. Last wall before him.']],
      fight: { p: ['nyra', 'kaizen', 'sora'], e: ['brakk', 'vela', 'kiro'], diff: 'hard', pals: [[0, 0, 0], [SH, SH, SH]], mods: [null, { power: 1.08 }] },
      post: [['zerath', 'You came. All my little lights in one place.'], ['zerath', 'Now feed me.']] },
    { id: '3-5', arc: 3, title: 'Collapse', stage: 'citadel', boss: true,
      pre: [['zerath', 'Kneel to the hollow star.'], ['kiro', 'I\'ve got the core back in my goggles! Let\'s turn it against him!'], ['kaizen', 'Everyone, together. This is it.'], ['nyra', 'The leaves are silent. We write this ending ourselves.']],
      fight: { p: ['kaizen', 'nyra', 'kiro'], e: ['zerath'], diff: 'hard', mods: [null, { hpMul: 2.3, form: 1, power: 1.06 }] },
      post: [['zerath', 'A seer... unmade me...?'], [N, 'Zerath collapses into a single black spark. The Citadel goes quiet.'], ['nyra', 'It is over. For now.'], ['zerath', '...a star cannot die. It only collapses... and waits...'], [N, 'ARC 3 COMPLETE. ZERATH joins the roster. The Void Citadel stage and Nyra\'s WORLD TREE form are unlocked.']], ends: 3 },
    // ---- ARC 4 ----
    { id: '4-1', arc: 4, title: 'Rival Road', branch: { key: 'a4', q: 'Peace, for a while. Old rivals come knocking. Whose story do you settle first?', opts: [
      { v: 'a', to: '4-1a', label: 'Ashes of the Valley', desc: 'Kaizen vs Brakk, the fire that started it all.' },
      { v: 'b', to: '4-1b', label: 'Wind and Jade', desc: 'Sora vs Nyra, two sisters and one temple.' },
      { v: 'c', to: '4-1c', label: 'Hunter of the Wind', desc: 'Vela vs Sora, as equals this time.' }] } },
    { id: '4-1a', arc: 4, title: 'Ashes of the Valley', stage: 'wastes', when: { a4: 'a' },
      pre: [['brakk', 'Sovereign. Brakk burned your valley. Zerath\'s core whispered. Brakk listened.'], ['kaizen', 'I know. I listened to him too.'], ['brakk', 'Then fight Brakk. Fair. No whispers.']],
      fight: { p: ['kaizen'], e: ['brakk'], diff: 'hard', mods: [null, { form: 1 }] },
      post: [['kaizen', 'That was for every home you burned. And it\'s done now.'], ['brakk', 'Brakk will help rebuild the valley. Brakk is good at lifting.']] },
    { id: '4-1b', arc: 4, title: 'Wind and Jade', stage: 'temple', when: { a4: 'b' },
      pre: [['nyra', 'One more time, sister. For old times.'], ['sora', 'No visions, no prophecy. Just us.']],
      fight: { p: ['sora'], e: ['nyra'], diff: 'hard', mods: [null, { form: 1 }] },
      post: [['nyra', 'Come home when the wind is tired.'], ['sora', 'I\'ll visit. Wind comes back around.']] },
    { id: '4-1c', arc: 4, title: 'Hunter of the Wind', stage: 'harbor', when: { a4: 'c' },
      pre: [['vela', 'No client this time. Just me wanting to know who\'s faster.'], ['sora', 'Finally a reason I like.']],
      fight: { p: ['vela'], e: ['sora'], diff: 'hard', mods: [null, { form: 1 }] },
      post: [['sora', 'Okay, okay. You\'re fast.'], ['vela', 'Say it again. Slower.']] },
    { id: '4-2', arc: 4, title: 'The Black Spark Wakes', stage: 'citadel',
      pre: [[N, 'Months later. The black spark in the Citadel begins to pulse.'], ['nyra', 'He is pulling himself back together. And he is sending his shadows first.'], ['kiro', 'Shadow us again?! Get original!']],
      fight: { p: ['kaizen', 'sora', 'nyra'], e: ['vela', 'brakk', 'kiro'], diff: 'hard', pals: [[0, 0, 0], [SH, SH, SH]], mods: [null, { power: 1.12, hpMul: 1.1 }] },
      post: [['zerath', 'Every star collapses. And every collapse makes something denser.'], ['zerath', 'Behold. SINGULARITY.']] },
    { id: '4-3', arc: 4, title: 'Singularity', stage: 'citadel', boss: true, pick: 3,
      pre: [['zerath', 'No echo. No puppets. Only me.'], ['kaizen', 'Pick your team. Whoever goes in, we all go in.'], [N, 'Choose any three fighters for the final battle.']],
      fight: { p: null, e: ['zerath'], diff: 'hard', mods: [null, { hpMul: 2.8, form: 2, allForms: true, power: 1.12 }] },
      post: [['zerath', 'Silence... at last...'], [N, 'The singularity bursts into a sky full of new stars.'], ['kiro', 'Is that... the core? It\'s just a normal rock now.'], ['kaizen', 'Keep it. A souvenir.'], ['nyra', 'For the first time, I cannot see what comes next. It\'s wonderful.'], [N, 'THE TRUE END. Zerath\'s SINGULARITY form is unlocked. Thanks for playing!']], ends: 4 },
  ];
  // the third 2-5 teammate depends on the arc 2 branch
  KF.STORY = { ARCS, CH, SUB: { a2: { a: 'vela', b: 'nyra' }, a2x: { a: 'nyra', b: 'vela' } } };
  KF.storyChapter = (id) => CH.find((c) => c.id === id);
  KF.storyResolve = function (ch, flags) {
    const sub = (id) => { if (id && id[0] === '$') { const k = id.slice(1); const v = flags[k.replace(/x$/, '')] || 'a'; return KF.STORY.SUB[k][v]; } return id; };
    const f = ch.fight; return { p: f.p && f.p.map(sub), e: f.e.map(sub) };
  };
  // chapters visible in an arc given flags (branch picks)
  KF.storyList = function (arc, flags) {
    return CH.filter((c) => c.arc === arc && (!c.when || Object.keys(c.when).every((k) => !flags[k] || flags[k] === c.when[k])));
  };

  // ---------------- ARCADE ----------------
  KF.ARCADE = [
    { id: 'bronze', name: 'Bronze', diff: 'easy', n: 5, color: '#d08a4a', desc: '5 fights · Easy CPU', xp: 1 },
    { id: 'silver', name: 'Silver', diff: 'normal', n: 6, color: '#c8d0e0', desc: '6 fights · Normal CPU', xp: 1.4 },
    { id: 'gold', name: 'Gold', diff: 'hard', n: 7, color: '#ffd23a', desc: '7 fights · Hard CPU · rival finale', xp: 1.9 },
    { id: 'legend', name: 'Legend', diff: 'legend', n: 8, color: '#ff4a9a', desc: '8 fights · Legend CPU · Zerath finale', xp: 2.6 },
  ];
  KF.arcadeRank = function (avg, continues) {
    let r = avg >= 2700 ? 'S' : avg >= 2200 ? 'A' : avg >= 1700 ? 'B' : avg >= 1200 ? 'C' : 'D';
    if (continues && r === 'S') r = 'A';
    return r;
  };
  // ---------------- BOSS RUSH ----------------
  KF.BOSSES = [
    { id: 'brakk', name: 'Molten Titan', mods: { form: 1, hpMul: 2.0, power: 1.08 }, stage: 'wastes' },
    { id: 'sora', name: 'Eye of the Storm', mods: { form: 2, allForms: true, hpMul: 1.8, power: 1.08 }, stage: 'temple' },
    { id: 'kiro', name: 'Gigavolt Overload', mods: { form: 2, allForms: true, hpMul: 1.8, power: 1.1 }, stage: 'harbor' },
    { id: 'nyra', name: 'World Tree Warden', mods: { form: 2, allForms: true, hpMul: 2.0, defense: 1.1 }, stage: 'glacier' },
    { id: 'zerath', name: 'The Hollow Star', mods: { form: 2, allForms: true, hpMul: 2.0, power: 1.15 }, stage: 'citadel' },
  ];
  // ---------------- MISSIONS ----------------
  const M = [];
  const PARTNERS = { kaizen: ['kiro', 'sora'], sora: ['nyra', 'vela'], brakk: ['kiro', 'kaizen'], nyra: ['sora', 'brakk'], kiro: ['kaizen', 'brakk'], vela: ['sora', 'kaizen'], zerath: ['vela', 'brakk'] };
  const SIG = { kaizen: 14, sora: 13, brakk: 11, nyra: 13, kiro: 14, vela: 14, zerath: 11 };
  Object.keys(PARTNERS).forEach((id, fi) => {
    const n = SIG[id];
    M.push({ id: id + ':1', fighter: id, name: 'Signature Chain', desc: `Land a ${n}+ hit combo.`, dummy: 'stand', test: (t, d) => t === 'combo' && d.side === 0 && d.hits >= n });
    M.push({ id: id + ':2', fighter: id, name: 'Beam Finisher', desc: 'End a 6+ hit combo with your super beam (SP).', dummy: 'stand', ki: true, test: (t, d) => t === 'combo' && d.side === 0 && d.superHit && d.hits >= 6 });
    M.push({ id: id + ':3', fighter: id, name: 'Rush Down', desc: 'Start a 10+ hit combo with a Rush Grab (BLK+P).', dummy: 'stand', test: (t, d) => t === 'combo' && d.side === 0 && d.rush && d.hits >= 10 });
    M.push({ id: id + ':4', fighter: id, name: 'Return to Sender', desc: 'Reflect 3 ki blasts (BLK+K).', dummy: 'zoner', count: 3, test: (t, d) => t === 'reflect' && d.side === 0 && !d.melee });
    M.push({ id: id + ':5', fighter: id, name: 'Starfall', desc: 'Land your meteor super (SP with the gold bar full, mid-combo).', dummy: 'stand', ki: true, meteor: true, test: (t, d) => t === 'meteor' && d.side === 0 });
    const tag = fi % 2 === 0;
    M.push({ id: id + ':6', fighter: id, name: tag ? 'Relay Combo' : 'Combined Assault', desc: tag ? 'Tag a teammate in mid-combo (hold A1/A2) and reach 15 hits.' : 'Call an assist (tap A1/A2) inside a 12+ hit combo.', dummy: 'stand', team: PARTNERS[id], test: tag ? (t, d) => t === 'combo' && d.side === 0 && d.tagged && d.hits >= 15 : (t, d) => t === 'combo' && d.side === 0 && d.assisted && d.hits >= 12 });
  });
  KF.MISSIONS = M;
})();
