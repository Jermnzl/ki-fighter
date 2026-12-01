// Input: a shared virtual pad used by touch, keyboard and the CPU.
'use strict';
(function () {
  class Input {
    constructor() { this.isHuman = true; this.clear(); }
    clear() { this.held = { block: false, charge: false }; this.x = 0; this.y = 0; this.buf = {}; this.mash = 0; this.prevUp = false; this.prevDown = false; this.prevBlock = false; this.log = []; this.aHold = {}; }
    press(k) {
      this.buf[k] = (k === 'P' || k === 'K') ? 10 : (k[0] === 'A' || k[0] === 'X') && k.length === 2 ? 12 : 7; if ('PKBSDT'.indexOf(k) >= 0) this.mash++;
      if (this.logOn && k !== 'N') {
        const d = (this.y < -0.5 ? '↑' : this.y > 0.5 ? '↓' : '') + (this.x > 0.5 ? '→' : this.x < -0.5 ? '←' : '') || '·';
        const label = { P: 'P', K: 'K', B: 'KI', S: 'SP', D: this.held.block ? 'VAN' : 'DASH', T: 'PWR', U: 'JUMP', G: 'BLK' }[k] || k;
        const f = this.frame || 0, prev = this.log[this.log.length - 1];
        this.log.push({ k, d, label, f: prev ? Math.min(99, f - prev.t) : 0, t: f });
        if (this.log.length > 30) this.log.shift();
      }
    }
    consume(k) { if (this.buf[k] > 0) { this.buf[k] = 0; return true; } return false; }
    peek(k) { return this.buf[k] > 0; }
    // team buttons: a tap (< 14 frames) calls an assist (A1/A2), holding calls a tag-in (X1/X2)
    holdKey(n, down) {
      const h = this.aHold || (this.aHold = {});
      if (down) { if (!h[n]) h[n] = { t: 0, fired: false }; }
      else if (h[n]) { if (!h[n].fired) this.press('A' + n); delete h[n]; }
    }
    endFrame(frozen) {
      this.frame = (this.frame || 0) + 1;
      if (this.aHold) for (const n in this.aHold) { const h = this.aHold[n]; h.t++; if (h.t >= 14 && !h.fired) { h.fired = true; this.press('X' + n); } }
      // a block press edge = 'G' (used for the combo breaker)
      if (this.held.block && !this.prevBlock) this.press('G');
      this.prevBlock = this.held.block;
      if (frozen) return; // keep buffered presses through hitstop so chains feel responsive
      for (const k in this.buf) if (this.buf[k] > 0) this.buf[k]--;
    }
    mashCount() { const m = this.mash; this.mash = 0; return m; }
    clashStart() { this.mash = 0; }
    clashEnd() { this.buf = {}; this.mash = 0; }
    setStick(x, y) {
      this.x = x; this.y = y;
      const up = y < -0.55, dn = y > 0.55;
      if (up && !this.prevUp) this.press('U');
      if (dn && !this.prevDown) this.press('N');
      this.prevUp = up; this.prevDown = dn;
    }
  }
  KF.Input = Input;

  // ---------------- keyboard ----------------
  const MAPS = [
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], P: ['KeyJ', 'KeyF'], K: ['KeyK', 'KeyG'], B: ['KeyL', 'KeyH'], S: ['KeyI', 'KeyT'], T: ['KeyO', 'KeyY'], D: ['ShiftLeft', 'Semicolon', 'KeyB'], block: ['Space', 'KeyV'], charge: ['KeyU', 'KeyR'], A1: ['KeyQ'], A2: ['KeyE'] },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], P: ['Numpad1', 'Comma'], K: ['Numpad2', 'Period'], B: ['Numpad3', 'Slash'], S: ['Numpad5', 'BracketRight'], T: ['Numpad6', 'Backslash'], D: ['NumpadDecimal', 'ShiftRight'], block: ['Numpad0', 'Enter'], charge: ['Numpad4', 'BracketLeft'], A1: ['Numpad7', 'Quote'], A2: ['Numpad8', 'Minus'] },
  ];
  KF.KEYMAPS = MAPS;
  class Keyboard {
    constructor() {
      this.inputs = [null, null]; this.down = new Set(); this.single = true;
      addEventListener('keydown', (e) => this.key(e, true));
      addEventListener('keyup', (e) => this.key(e, false));
      addEventListener('blur', () => { this.down.clear(); this.inputs.forEach((i) => i && this.sync(i, MAPS[this.inputs.indexOf(i)])); });
    }
    attach(inputs, single) { this.inputs = inputs; this.single = single; }
    key(e, isDown) {
      if (!KF.ui || KF.ui.screen !== 'game' || KF.ui.paused) return;
      const code = e.code;
      for (let pi = 0; pi < 2; pi++) {
        const inp = this.single ? this.inputs[0] : this.inputs[pi];
        if (!inp || !inp.isHuman) continue;
        const m = MAPS[pi];
        let hit = false;
        for (const k in m) if (m[k].indexOf(code) >= 0) {
          hit = true;
          if (isDown) this.down.add(code); else this.down.delete(code);
          if (isDown && !e.repeat && 'PKBSTD'.indexOf(k) >= 0 && k.length === 1) inp.press(k);
          if ((k === 'A1' || k === 'A2') && !e.repeat) inp.holdKey(k[1], isDown);
          this.sync(inp, m, pi);
        }
        if (hit) { e.preventDefault(); if (this.single) break; }
      }
    }
    sync(inp, m, pi) {
      const d = (arr) => arr.some((c) => this.down.has(c));
      let all = [m]; if (this.single) all = MAPS;
      const any = (k) => all.some((mm) => d(mm[k]));
      const x = (any('right') ? 1 : 0) - (any('left') ? 1 : 0), y = (any('down') ? 1 : 0) - (any('up') ? 1 : 0);
      inp.setStick(x, y);
      inp.held.block = any('block'); inp.held.charge = any('charge');
    }
  }
  KF.keyboard = new Keyboard();

  // ---------------- touch ----------------
  const BTN = {
    P: { label: 'P', cap: 'PUNCH', color: '#ff7a3a' },
    K: { label: 'K', cap: 'KICK', color: '#ffb02a' },
    B: { label: 'KI', cap: 'BLAST', color: '#3ad1ff' },
    S: { label: 'SP', cap: 'SUPER', color: '#ff3a6a' },
    block: { label: 'BLK', cap: 'BLOCK', color: '#8f9bb3', hold: true },
    charge: { label: 'CHG', cap: 'CHARGE', color: '#ffe23a', hold: true },
    D: { label: 'DASH', cap: '+BLK = VANISH', color: '#b98bff' },
    T: { label: 'PWR', cap: 'POWER UP', color: '#ffd23a' },
    A1: { label: 'A1', cap: 'HOLD TAG', color: '#7ff0ff', team: 1 },
    A2: { label: 'A2', cap: 'HOLD TAG', color: '#7ff0ff', team: 2 },
  };
  class TouchPad {
    constructor(root) {
      this.root = root; this.players = []; this.ptr = new Map(); this.els = [];
      const opt = { passive: false };
      root.addEventListener('pointerdown', (e) => this.down(e), opt);
      root.addEventListener('pointermove', (e) => this.move(e), opt);
      root.addEventListener('pointerup', (e) => this.up(e), opt);
      root.addEventListener('pointercancel', (e) => this.up(e), opt);
      root.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    setup(inputs, twoP, team) {
      this.inputs = inputs; this.twoP = twoP; this.team = !!team;
      this.root.innerHTML = ''; this.els = []; this.ptr.clear();
      this.players = [];
      const n = twoP ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const pl = { input: inputs[i], i, btns: [], stick: null };
        const base = div('stick-base'), knob = div('stick-knob');
        base.appendChild(knob); this.root.appendChild(base);
        pl.stickEl = base; pl.knobEl = knob;
        for (const id of ['P', 'K', 'B', 'S', 'block', 'charge', 'D', 'T'].concat(team ? ['A1', 'A2'] : [])) {
          const d = BTN[id], el = div('tbtn tbtn-' + id);
          el.innerHTML = `<b>${d.label}</b><i>${d.cap}</i>`;
          el.style.setProperty('--c', d.color);
          this.root.appendChild(el);
          pl.btns.push({ id, el, x: 0, y: 0, r: 0, d });
        }
        this.players.push(pl);
      }
      this.layout();
    }
    layout() {
      const vw = innerWidth, vh = innerHeight;
      const sl = KF.safeLeft || 0, sr = KF.safeRight || 0, badge = Math.max(KF.badgeInset || 0, 58);
      this.vw = vw; this.vh = vh;
      for (const pl of this.players) {
        let B, gap, right, bottom, stickR, sx, sy, zone;
        if (!this.twoP) {
          const tz = (KF.settings && KF.settings.touchSize) || 1;
          B = KF.clamp(vh * 0.14 * tz, 40, 66); gap = Math.round(B * 0.2);
          right = vw - 12 - sr; bottom = vh - badge;
          stickR = KF.clamp(vh * 0.17 * tz, 44, 76);
          sx = 18 + sl + stickR; sy = vh - 14 - stickR;
          zone = { x: 0, y: 70, w: vw * 0.45, h: vh - 70 };
          pl.B = B;
          const grid = { K: [0, 0], P: [1, 0], block: [2, 0], D: [3, 0], S: [0, 1], B: [1, 1], charge: [2, 1], T: [3, 1] };
          for (const b of pl.btns) {
            if (b.d.team) {
              const sB = Math.round(B * 0.74), c = b.d.team === 1 ? 1 : 0;
              b.r = sB / 2;
              b.x = right - B / 2 - c * (B + gap) - B * 0.28;
              b.y = bottom - 2 * B - 2 * gap - sB / 2;
              Object.assign(b.el.style, { left: b.x - b.r + 'px', top: b.y - b.r + 'px', width: sB + 'px', height: sB + 'px' });
              b.el.style.fontSize = Math.round(sB * 0.3) + 'px';
              continue;
            }
            const [c, r] = grid[b.id];
            b.r = B / 2;
            b.x = right - B / 2 - c * (B + gap) - (r ? B * 0.28 : 0);
            b.y = bottom - B / 2 - r * (B + gap);
            Object.assign(b.el.style, { left: b.x - b.r + 'px', top: b.y - b.r + 'px', width: B + 'px', height: B + 'px' });
            b.el.style.fontSize = Math.round(B * 0.3) + 'px';
          }
          KF.padClearR = Math.min(...pl.btns.filter((b) => !b.d.team).map((b) => b.x - b.r)) - 8; // camera keeps fighters left of the buttons
          KF.padClearL = (pl.stick && (pl.stick.hx + pl.stick.r + 8)) || 130;
        } else {
          // two players: each gets a 2x4 button column on their outer edge and a stick beside it
          const tz2 = (KF.settings && KF.settings.touchSize) || 1;
          B = KF.clamp(vh * 0.11 * tz2, 34, 50); gap = Math.round(B * 0.16);
          stickR = KF.clamp(vh * 0.12 * tz2, 36, 54);
          const colW = 2 * B + gap, edge = pl.i ? vw - 10 - sr : 10 + sl;
          const gb = pl.i ? vh - badge : vh - 12;
          const g2 = { P: [0, 0], K: [1, 0], B: [0, 1], S: [1, 1], block: [0, 2], charge: [1, 2], D: [0, 3], T: [1, 3] };
          pl.B = B;
          for (const b of pl.btns) {
            if (b.d.team) {
              const sB = Math.round(B * 0.78), c = b.d.team === 1 ? 0 : 1, off = B / 2 + c * (B + gap);
              b.r = sB / 2;
              b.x = pl.i ? edge - colW + off : edge + off;
              b.y = gb - 4 * B - 4 * gap - sB / 2;
              Object.assign(b.el.style, { left: b.x - b.r + 'px', top: b.y - b.r + 'px', width: sB + 'px', height: sB + 'px' });
              b.el.style.fontSize = Math.round(sB * 0.3) + 'px';
              continue;
            }
            const [c, r] = g2[b.id];
            b.r = B / 2;
            const off = B / 2 + c * (B + gap);
            b.x = pl.i ? edge - colW + off : edge + off;
            b.y = gb - B / 2 - r * (B + gap);
            Object.assign(b.el.style, { left: b.x - b.r + 'px', top: b.y - b.r + 'px', width: B + 'px', height: B + 'px' });
            b.el.style.fontSize = Math.round(B * 0.3) + 'px';
          }
          sx = pl.i ? edge - colW - 18 - stickR : edge + colW + 18 + stickR;
          sy = (pl.i ? vh - badge : vh - 14) - stickR;
          const zx = pl.i ? sx - stickR - 30 : vw / 2 - (vw / 2 - (sx + stickR + 30));
          zone = pl.i ? { x: zx, y: 70, w: sx + stickR + 30 - zx, h: vh - 70 } : { x: 0, y: 70, w: sx + stickR + 30, h: vh - 70 };
          pl.stick = { hx: sx, hy: sy, cx: sx, cy: sy, r: stickR, zone, dyn: false };
          this.placeStick(pl, sx, sy, 0, 0);
          continue;
        }
        pl.stick = { hx: sx, hy: sy, cx: sx, cy: sy, r: stickR, zone, dyn: !this.twoP };
        this.placeStick(pl, sx, sy, 0, 0);
      }
    }
    placeStick(pl, cx, cy, kx, ky) {
      const s = pl.stick, R = s.r;
      Object.assign(pl.stickEl.style, { left: cx - R + 'px', top: cy - R + 'px', width: R * 2 + 'px', height: R * 2 + 'px' });
      pl.knobEl.style.transform = `translate(${kx * R * 0.6}px, ${ky * R * 0.6}px)`;
    }
    hitBtn(x, y, pl) {
      let best = null, bd = 1e9;
      for (const b of pl.btns) { if (b.id === 'T' && b.el.classList.contains('off') && false) continue; const d = Math.hypot(x - b.x, y - b.y); if (d < b.r * 1.18 && d < bd) { bd = d; best = b; } }
      return best;
    }
    owner(x) { return this.twoP ? (x < this.vw / 2 ? this.players[0] : this.players[1]) : this.players[0]; }
    down(e) {
      e.preventDefault(); KF.snd.unlock();
      const pl = this.owner(e.clientX); if (!pl) return;
      const b = this.hitBtn(e.clientX, e.clientY, pl);
      if (b) { this.ptr.set(e.pointerId, { pl, b }); this.pressBtn(pl, b); return; }
      const z = pl.stick.zone;
      if (e.clientX >= z.x && e.clientX <= z.x + z.w && e.clientY >= z.y) {
        const s = pl.stick;
        if (s.dyn) { s.cx = e.clientX; s.cy = e.clientY; }
        else { s.cx = s.hx; s.cy = s.hy; }
        this.ptr.set(e.pointerId, { pl, stick: true });
        pl.stickEl.classList.add('on');
        this.stickMove(pl, e.clientX, e.clientY);
      }
    }
    move(e) {
      const p = this.ptr.get(e.pointerId); if (!p) return;
      e.preventDefault();
      if (p.stick) return this.stickMove(p.pl, e.clientX, e.clientY);
      const b = this.hitBtn(e.clientX, e.clientY, p.pl);
      if (b && b !== p.b) { this.releaseBtn(p.pl, p.b); p.b = b; this.pressBtn(p.pl, b); }
    }
    up(e) {
      const p = this.ptr.get(e.pointerId); if (!p) return;
      this.ptr.delete(e.pointerId);
      if (p.stick) { const s = p.pl.stick; s.cx = s.hx; s.cy = s.hy; this.placeStick(p.pl, s.hx, s.hy, 0, 0); p.pl.stickEl.classList.remove('on'); p.pl.input.setStick(0, 0); }
      else if (p.b) this.releaseBtn(p.pl, p.b);
    }
    stickMove(pl, x, y) {
      const s = pl.stick;
      let dx = (x - s.cx) / s.r, dy = (y - s.cy) / s.r;
      const l = Math.hypot(dx, dy);
      if (l > 1) { // drag the base along when the thumb goes past the rim (dynamic mode)
        if (s.dyn) { s.cx += (dx / l) * (l - 1) * s.r; s.cy += (dy / l) * (l - 1) * s.r; }
        dx /= l; dy /= l;
      }
      this.placeStick(pl, s.cx, s.cy, dx, dy);
      const dead = 0.22, ll = Math.hypot(dx, dy);
      if (ll < dead) pl.input.setStick(0, 0);
      else pl.input.setStick(Math.abs(dx) < 0.3 ? 0 : dx, Math.abs(dy) < 0.3 ? 0 : dy);
    }
    pressBtn(pl, b) {
      b.el.classList.add('on');
      if (b.d.team) pl.input.holdKey(String(b.d.team), true);
      else if (b.d.hold) pl.input.held[b.id] = true; else pl.input.press(b.id);
      if (navigator.vibrate && KF.settings.vibrate) try { navigator.vibrate(8); } catch (e) {}
    }
    releaseBtn(pl, b) {
      b.el.classList.remove('on');
      if (b.d.team) { for (const q of this.ptr.values()) if (q.b === b) return; pl.input.holdKey(String(b.d.team), false); return; }
      if (b.d.hold) {
        // only release if no other pointer still holds this button
        for (const q of this.ptr.values()) if (q.b === b) return;
        pl.input.held[b.id] = false;
      }
    }
    releaseAll() { for (const pl of this.players) { pl.input.held.block = false; pl.input.held.charge = false; pl.input.aHold = {}; pl.input.setStick(0, 0); pl.btns.forEach((b) => b.el.classList.remove('on')); } this.ptr.clear(); }
    // reflect game state on buttons (power-up ready, beam ready, mash)
    sync(g) {
      for (const pl of this.players) {
        const f = g.f[pl.i];
        for (const b of pl.btns) {
          if (b.id === 'T') b.el.classList.toggle('ready', (f.ki >= 100 && f.form < f.topForm()) || (f.form >= f.topForm() && g.sparkUsed && !g.sparkUsed[pl.i] && g.phase === 'fight'));
          if (b.id === 'S') b.el.classList.toggle('ready', f.ki >= 50);
          if (b.d.team && KF.v3) {
            const m = KF.v3.benchMate(g, pl.i, b.d.team);
            b.el.classList.toggle('off', !m);
            const cd = m ? g.assistCd[pl.i][m.slot] / KF.v3.ASSIST_CD : 0;
            const v = Math.round(Math.min(1, cd) * 100);
            if (b._cd !== v) { b._cd = v; b.el.style.setProperty('--cd', v + '%'); }
            if (m && b._who !== m.def.id) { b._who = m.def.id; b.el.style.setProperty('--c', m.def.forms[0].aura || '#7ff0ff'); }
          }
        }
        const mashing = !!g.clash && (g.clash.a === f || g.clash.b === f);
        if (pl.mashing !== mashing) { pl.mashing = mashing; this.root.classList.toggle('mash', !!g.clash); }
      }
    }
  }
  function div(c) { const d = document.createElement('div'); d.className = c; return d; }
  KF.TouchPad = TouchPad;
})();
