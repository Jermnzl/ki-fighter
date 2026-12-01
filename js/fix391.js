// Ki Fighter v3.9.1 fix: a beam ends the moment its firer is interrupted.
// Bug (since v3.x, reported 1 Dec 2026): applyHit only cleared a beam still charging (phase 'start'). A beam that was already
// firing stayed in phase 'fire' with a frozen timer (beamUpdate only runs in the 'beam' state), so it hung in the air at the
// old hand position after the firer was knocked away, and it could still hit a foe who walked into it.
// Now any beam whose owner is hit, or is no longer in the 'beam' state (grabbed, launched, etc.), is removed at once, with a
// short cel break-up burst. Level 3 cinematic beams (B.cine) and the clash (its own end rules) are left as they were.
// No Math.random is used here, so fights only differ from v3.9 where a stale beam used to exist.
(function () {
  const GP = KF.Game.prototype;
  function cut(g, f) {
    const B = f.beam;
    if (!B || B.cine || B.phase === 'clash' || g.cine) return false;
    if (B.phase !== 'start') { try { KF.vfx39 && KF.vfx39.beamCut && KF.vfx39.beamCut(g, f, B); } catch (e) { /* visual only */ } }
    f.beam = null; g._beamCuts = (g._beamCuts || 0) + 1;
    return true;
  }
  const applyHit0 = GP.applyHit;
  GP.applyHit = function (att, def, h) {
    const r = applyHit0.apply(this, arguments);
    if (def && def.beam && def.state !== 'beam' && !this.clash) cut(this, def);
    return r;
  };
  function sweep(g) { if (g.clash || g.cine) return; for (const f of g.f) if (f.beam && f.state !== 'beam') cut(g, f); }
  const step0 = GP.step;
  GP.step = function () { sweep(this); const r = step0.apply(this, arguments); sweep(this); return r; };
  KF.fix391 = { cut, sweep };
})();
