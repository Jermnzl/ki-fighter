// v3.8 shared Blender sprite renderer (generalised from kaizen38.js). Fighters listed in SPRITES are drawn from
// Blender-rendered cel frames (img/kaizen/*, img/fighters/<id>/*, packed by blender/kaizen/pack_atlas.py and
// blender/roster/pack.py). Frames were posed from the game's own KF.POSES angles, so timing, reach and hurtboxes are
// unchanged; the runtime picks the nearest rendered pose, places it at the hip and applies hx/hy/rot, facing, squash,
// flashes and form glow. Roster hair atlases are grey-ramp and recoloured per form once at load (tintHair).
// Fallbacks to the code renderer: atlas not decoded yet (or offline and never cached), KF.SPRITE38 = false, alt palettes
// and outfits (Kaizen: palette or outfit = red gi, both = code), costumes for the other fighters, file:// tint errors.
'use strict';
(function () {
  if (!window.KF || !KF.drawFighter) return;
  const V = '?v=4.2.0', TAU = Math.PI * 2;
  const SPRITES = { kaizen: { base: 'img/kaizen/', json: 'kaizen-atlas.json' } };
  for (const id of ['sora', 'brakk', 'nyra', 'kiro', 'vela', 'zerath', 'mira', 'juno', 'tavi', 'halden']) SPRITES[id] = { base: 'img/fighters/' + id + '/', json: id + '-atlas.json' };
  const ALIAS = { colossus: 'zerath' }; // hidden raid boss = a giant Zerath (its slightly darker code palette is not re-rendered)
  KF.SPRITE_IDS = Object.keys(SPRITES);
  KF.SPRITE38 = KF.SPRITE38 !== false;
  const ST = {}; // id -> { A, IMG:{}, tint:{}, cand, req }
  function st(id) { return ST[id] || (ST[id] = { A: null, IMG: {}, tint: {}, cand: null, req: 0 }); }
  function fetchJson(id) {
    const s = st(id); if (s.req || !SPRITES[id]) return; s.req = 1;
    try {
      fetch(SPRITES[id].base + SPRITES[id].json + V).then((r) => r.json()).then((j) => { s.A = j; if (id === 'kaizen') KF._k38atlas = j; if (s.want) preload(id, s.want > 1); }).catch(() => { s.req = 0; });
    } catch (e) { s.req = 0; /* file:// or no fetch: code renderer */ }
  }
  function load(id, n) {
    const s = st(id), A = s.A; if (!A || !A.atlases[n]) return null;
    let im = s.IMG[n]; if (im) return im;
    im = s.IMG[n] = new Image(); im.decoding = 'async';
    im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { im._ok = 1; bump(); }); };
    im.onerror = () => { im._bad = 1; delete s.IMG[n]; };
    im.src = SPRITES[id].base + A.atlases[n].file + V; return im;
  }
  const ready = (id, n) => { const im = load(id, n); return im && im._ok ? im : null; };
  function preload(id, all) {
    const s = st(id); if (!s.A) { s.want = Math.max(s.want || 0, all ? 2 : 1); fetchJson(id); return; }
    for (const n of Object.keys(s.A.atlases)) if (all || /navy|base/.test(n)) load(id, n);
  }
  KF.spritePreload = preload;
  KF.spriteReady = (id) => { const s = st(id); if (!s.A) return false; return id === 'kaizen' ? !!(ready(id, 'body_navy') && ready(id, 'hair_base')) : !!(ready(id, 'body_base') && ready(id, 'hair_base')); };
  KF.kaizenSpriteReady = () => KF.spriteReady('kaizen');
  KF.kaizenPreload = (all) => preload('kaizen', all);
  fetchJson('kaizen'); st('kaizen').want = 1;
  setTimeout(() => { KF.kaizenPreload(true); for (const id of KF.SPRITE_IDS) fetchJson(id); }, 1200);

  // grey-ramp hair -> form colours (same mapping as blender/roster/tint.py): luminance anchors ink .055 / shade .35 / base .65 / light .95
  function hexRGB(h) { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); }
  const mixH = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  function tonesOf(h) { const c = hexRGB(h), sh = mixH(mixH(c, [26, 16, 48], 0.5), [0, 0, 0], 0.16); return [sh, c, mixH(c, [255, 255, 255], 0.3)]; }
  // polish: each form has its own hair SHAPE atlas (hair_fN, taller / spikier for higher forms); hair_base for form 0
  const hairAtlas = (s, fi) => { const fm = s.A.forms[fi]; const n = fm && fm.hairAtlas; return n && s.A.atlases[n] ? n : 'hair_base'; };
  function tintHair(id, fi, hairHex, hn, IM, KP) { // v3.9.2: IM/KP = tint another image (the HD hair sheet) under its own cache key
    const s = st(id), fm = s.A.forms[fi] || s.A.forms[0]; hn = hn || hairAtlas(s, fi); const key = (KP || '') + hn + (hairHex || ''); if (s.tint[key]) return s.tint[key]._ok ? s.tint[key] : null;
    const im = IM || ready(id, hn); if (!im || !fm) return null;
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; s.tint[key] = c;
    try {
      const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      const xs = [0, 0.055, 0.35, 0.65, 0.95, 1.0], [sh, ba, li] = hairHex ? tonesOf(hairHex) : fm.hair.map(hexRGB), ink = [14, 10, 20], cs = [ink, ink, sh, ba, li, li], LUT = new Uint8ClampedArray(256 * 3);
      for (let i = 0; i < 256; i++) {
        const L = i / 255; let k = 0; while (k < xs.length - 2 && L > xs[k + 1]) k++;
        const u = (L - xs[k]) / (xs[k + 1] - xs[k]); for (let ch = 0; ch < 3; ch++) LUT[i * 3 + ch] = cs[k][ch] + (cs[k + 1][ch] - cs[k][ch]) * u;
      }
      for (let p = 0; p < a.length; p += 4) { if (!a[p + 3]) continue; const r = a[p], g = a[p + 1], b = a[p + 2]; if (Math.max(r, g, b) - Math.min(r, g, b) > 28) continue; /* coloured head gear drawn over the hair keeps its colour */ const L = ((a[p] + a[p + 1] + a[p + 2]) / 3) | 0; a[p] = LUT[L * 3]; a[p + 1] = LUT[L * 3 + 1]; a[p + 2] = LUT[L * 3 + 2]; }
      x.putImageData(d, 0, 0); c._ok = 1; return c;
    } catch (e) { c._bad = 1; return null; }
  }

  // polish: alt palettes / outfits as sprites. body_id (lossless, same layout as body_base) holds per pixel the material slot
  // (R = 20*(slot+1)) and cel tone (G 60/140/220); pixels whose slot colour the palette changes are repainted with that colour's
  // 3 tones (darkened like the original pixel at ink edges); skin, face, ink, hair-coloured gear etc. keep the rendered pixel.
  const ALT = new Map(); // key -> canvas (LRU, 10)
  function idData(id, s) {
    if (s.idd) return s.idd; const im = ready(id, 'body_id'); if (!im) { load(id, 'body_id'); return null; }
    try { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); s.idd = x.getImageData(0, 0, c.width, c.height).data; } catch (e) { s.idd = null; s.idBad = 1; }
    return s.idd;
  }
  function altCols(s, def0, f, ck) {
    const A = s.A, d2 = ck && KF.costumeDef ? KF.costumeDef(def0, ck) : def0, pi = f.pal || 0;
    const pal = KF.palette(d2, f.form || 0, false, pi), b0 = def0.c || {}, lk = (KF.LOOK && KF.LOOK[d2.id]) || {};
    return A.slots.map((k) => {
      const src = (k in b0) ? k : A.slotSrc[k], o = A.slotCol[k];
      if (src && pal[src] && pal[src] !== b0[src]) return (A.slotShade && A.slotShade[k]) ? KF.shade(pal[src], A.slotShade[k]) : pal[src]; // Kaizen lapel = a lighter top
      if (src) return o;
      if (ck) return k === 'glove' && lk.glove ? lk.glove : o;
      return pi === 1 ? KF.hueRotate(o, 120) : pi === 2 ? KF.hueRotate(o, 240) : pi === 3 ? KF.shade(o, -0.5) : o;
    });
  }
  function altBody(id, s, body, bim, def0, f, ck) {
    const A = s.A; if (!A.slots || !A.atlases.body_id || s.idBad) return null;
    const cols = altCols(s, def0, f, ck), key = id + body + cols.join('');
    let c = ALT.get(key); if (c) { ALT.delete(key); ALT.set(key, c); return c; }
    const idd = idData(id, s); if (!idd) return null;
    c = document.createElement('canvas'); c.width = bim.width; c.height = bim.height;
    try {
      const x = c.getContext('2d'); x.drawImage(bim, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
      if (idd.length !== a.length) return null;
      const n = A.slots.length, T = cols.map(tonesOf), O = A.slots.map((k) => tonesOf(A.slotCol[k])), same = cols.map((h, i) => h === A.slotCol[A.slots[i]]);
      for (let p = 0; p < a.length; p += 4) {
        if (!a[p + 3] || idd[p + 2] > 128) continue;
        const k = Math.round(idd[p] / 20) - 1; if (k < 0 || k >= n || same[k]) continue;
        const g = idd[p + 1], t = g < 100 ? 0 : g < 180 ? 1 : 2, tc = T[k][t], oc = O[k][t];
        const lo = oc[0] + oc[1] + oc[2] + 1, m = Math.min(1, (a[p] + a[p + 1] + a[p + 2] + 1) / lo);
        a[p] = tc[0] * m; a[p + 1] = tc[1] * m; a[p + 2] = tc[2] * m;
      }
      x.putImageData(d, 0, 0);
    } catch (e) { s.idBad = 1; return null; }
    ALT.set(key, c); if (ALT.size > 10) ALT.delete(ALT.keys().next().value);
    return c;
  }
  KF.spriteAltOK = (id) => { const s = st(id); return !!(s.A && s.A.slots && ready(id, 'body_id')); };

  // ---- v3.9.2 HD portrait frames: img/.../<id>-hd.json + <id>-hd-body.webp + <id>-hd-hair.webp (12 px/unit, Blender
  // blender/roster/portrait_hd.py; poses guard/charge/jab/hit/block for form 0, guard + charge for the other forms). Only used
  // while KF.HD392 is set (story / dialogue portraits, super cut-ins, menus, character select), so fights draw as before.
  // KF.spriteGen goes up whenever an atlas or HD sheet finishes loading; KF.onSpriteGen(fn) is told (debounced) so cached
  // portraits that were drawn early (code fallback or no HD yet: f._lo) can redraw themselves.
  const HD = {}; KF.spriteGen = 0; const genL = [];
  KF.onSpriteGen = (fn) => { genL.push(fn); };
  function bump() { KF.spriteGen++; clearTimeout(bump.t); bump.t = setTimeout(() => { for (const fn of genL) { try { fn(); } catch (e) { /* listener */ } } }, 40); }
  function hdLoad(id) {
    let h = HD[id]; if (h) return h; h = HD[id] = { J: null, IM: {} };
    try {
      fetch(SPRITES[id].base + id + '-hd.json' + V).then((r) => (r.ok ? r.json() : null)).then((j) => {
        if (!j || !j.sheets) { h.bad = 1; return; } h.J = j;
        for (const k of ['body', 'hair']) {
          const sh = j.sheets[k]; if (!sh) continue; const im = new Image(); im.decoding = 'async';
          im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { im._ok = 1; bump(); }); };
          im.onerror = () => { h.bad = 1; }; im.src = SPRITES[id].base + sh.file + V; h.IM[k] = im;
        }
      }).catch(() => { h.bad = 1; });
    } catch (e) { h.bad = 1; }
    return h;
  }
  KF.hdPreload = (id) => { id = ALIAS[id] || id; if (!SPRITES[id]) return; hdLoad(id); preload(id, true); };
  KF.hdReady = (id) => { id = ALIAS[id] || id; const h = HD[id]; return !!(h && h.J && h.IM.body && h.IM.body._ok && h.IM.hair && h.IM.hair._ok); };
  function hdFrames(id, bodyN, hairN, key) {
    const h = hdLoad(id); if (!KF.hdReady(id)) return null;
    const bf = h.J.sheets.body.frames[bodyN + ':' + key], hf = h.J.sheets.hair.frames[hairN + ':' + key];
    return bf ? { h, bf, hf } : null;
  }
  // v3.9.2 perf: during a fight HD is only used when it is already loaded + tinted (warmed on select/story screens); never start a 4K load or tint mid-fight
  KF.hdCheap = () => !!(KF.ui && KF.ui.screen === 'game' && KF.ui.game); // in a fight: never a whole-sheet tint; per-frame tints only from the match warm-up job (KF.hdWarmNow, v3.9.3)
  // v3.9.3: tint ONE hair frame of the HD sheet (a cut-in needs one pose per form) - ~10-35x fewer pixels than the whole sheet.
  // Only the match warm-up job (KF.hdWarmNow) creates them; in a fight they are only looked up.
  function tintFrame(id, fi, hairHex, hn, IM, fr) {
    const s = st(id), key = 'HDF:' + hn + (hairHex || '') + ':' + fr[0] + ',' + fr[1]; let e = s.tint[key];
    if (e) return e._ok ? e : null; if (!KF.hdWarmNow || !IM || !IM._ok) return null;
    const fm = s.A.forms[fi] || s.A.forms[0]; if (!fm) return null;
    const [sx, sy, w, h, ox, oy] = fr, c = document.createElement('canvas'); c.width = w; c.height = h; e = s.tint[key] = c; c.fr = [0, 0, w, h, ox, oy];
    try {
      const x = c.getContext('2d'); x.drawImage(IM, sx, sy, w, h, 0, 0, w, h); const d = x.getImageData(0, 0, w, h), a = d.data;
      const xs = [0, 0.055, 0.35, 0.65, 0.95, 1.0], [sh, ba, li] = hairHex ? tonesOf(hairHex) : fm.hair.map(hexRGB), ink = [14, 10, 20], cs = [ink, ink, sh, ba, li, li], LUT = new Uint8ClampedArray(256 * 3);
      for (let i = 0; i < 256; i++) { const L = i / 255; let k = 0; while (k < xs.length - 2 && L > xs[k + 1]) k++; const u = (L - xs[k]) / (xs[k + 1] - xs[k]); for (let ch = 0; ch < 3; ch++) LUT[i * 3 + ch] = cs[k][ch] + (cs[k + 1][ch] - cs[k][ch]) * u; }
      for (let p = 0; p < a.length; p += 4) { if (!a[p + 3]) continue; const r = a[p], g = a[p + 1], b = a[p + 2]; if (Math.max(r, g, b) - Math.min(r, g, b) > 28) continue; const L = ((r + g + b) / 3) | 0; a[p] = LUT[L * 3]; a[p + 1] = LUT[L * 3 + 1]; a[p + 2] = LUT[L * 3 + 2]; }
      x.putImageData(d, 0, 0); c._ok = 1; return c;
    } catch (err) { c._bad = 1; return null; }
  }
  KF.hdFrameTints = (id) => { id = ALIAS[id] || id; return Object.keys(st(id).tint).filter((k) => k.startsWith('HDF:')).length; };
  function tintPeek(id, hn, hairHex, KP) { const t = st(id).tint[(KP || '') + hn + (hairHex || '')]; return t && t._ok ? t : null; }
  KF.withHD = function (fn) { const o = KF.HD392; KF.HD392 = true; try { return fn(); } finally { KF.HD392 = o; } };

  const W = { fs: 1, fe: 0.8, bs: 0.8, be: 0.6, fh: 1, fk: 0.8, bh: 1, bk: 0.8, torso: 1.4, head: 0.4, rot: 0.6, open: 0.5 };
  const WK = Object.keys(W);
  function pick(s, bodyN, p, f) {
    const P = KF.POSES, stt = f.state;
    if (stt === 'walk' && f.walkPhase != null) { let i = Math.round(f.walkPhase / (TAU / 8)) % 8; if (i < 0) i += 8; return 'walk' + i; }
    if (stt === 'down' || stt === 'ko') return (stt === 'ko' || f.hp <= 0) ? 'down_ko' : 'down';
    if (!s.cand) s.cand = Object.keys(P).filter((k) => s.A.atlases[bodyN].frames[k]);
    let best = 'guard', bd = 1e9;
    for (const k of s.cand) {
      const q = P[k]; let d = 0;
      for (const n of WK) { const a = p[n] || 0, b = q[n] || 0; d += W[n] * Math.abs(a - b); if (d >= bd) break; }
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  function kaizenHair(def, form) {
    const fm = def.forms && def.forms[form];
    if (!form || !fm) return 'hair_base';
    if (fm.gold === 3) return 'hair_gold3';
    if (fm.gold) return 'hair_gold';
    return (fm.name || '').toUpperCase().indexOf('VOID') >= 0 ? 'hair_purple' : 'hair_blue';
  }
  let scratch = null;
  function blit(ctx, im, fr, ppu, flash) {
    const [sx, sy, w, h, ox, oy] = fr, dw = w / ppu, dh = h / ppu;
    if (!flash) { ctx.drawImage(im, sx, sy, w, h, -ox / ppu, -oy / ppu, dw, dh); return; }
    if (!scratch) { scratch = document.createElement('canvas'); scratch.width = 512; scratch.height = 512; }
    const c = scratch, x = c.getContext('2d');
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
    x.globalCompositeOperation = 'copy'; x.drawImage(im, sx, sy, w, h, 0, 0, w, h);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = flash > 1 ? 'rgba(255,248,236,0.78)' : 'rgba(255,255,255,0.62)'; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over';
    ctx.drawImage(c, 0, 0, w, h, -ox / ppu, -oy / ppu, dw, dh);
  }
  const dir = (a) => [Math.sin(a), Math.cos(a)];
  const oDraw = KF.drawFighter;
  KF.drawFighter = function (ctx, f) {
    f._lo = true; // v3.9.2: cleared below once the sprite (and, when asked for, the HD frame) is drawn
    const def = f.def, id = def && (ALIAS[def.baseId || def.id] || def.baseId || def.id), sp = id && SPRITES[id];
    if (!sp || !KF.SPRITE38 || !f.cur) return oDraw.call(this, ctx, f);
    const s = st(id); if (!s.A) { preload(id, false); return oDraw.call(this, ctx, f); }
    const kz = id === 'kaizen';
    let body, bim, him;
    if (kz) {
      // polish: palettes recolour the navy body through body_id (with the Crimson Gi colours when the outfit is on too);
      // the outfit alone stays the hand-made all-red body_red. Until body_id has loaded a palette shows body_red as before.
      const hairN = kaizenHair(def, f.form), def0 = def._base || def;
      body = f.pal ? 'body_navy' : f.costume ? 'body_red' : 'body_navy';
      bim = ready(id, body); him = ready(id, hairN);
      if (!bim || !him) { load(id, body); load(id, hairN); return oDraw.call(this, ctx, f); }
      if (f.pal) { const ab = altBody(id, s, body, bim, def0, f, f.costume || 0); if (ab) bim = ab; else { load(id, 'body_id'); const r = ready(id, 'body_red'); if (!r) { load(id, 'body_red'); return oDraw.call(this, ctx, f); } bim = r; } }
      var hairFrames = s.A.atlases[hairN].frames, HN_ = hairN, FI_ = 0, HX_ = null;
    } else {
      const def0 = def._base || def, ck = f.costume || (def.costumeName ? 1 : 0), alt = !!(ck || f.pal);
      const fi = Math.min(f.form || 0, s.A.forms.length - 1); body = s.A.forms[fi].body; if (!s.A.atlases[body]) body = 'body_base';
      if (!s.all) { s.all = 1; preload(id, true); } // fetch every form's atlases once the fighter is on screen
      let hn = hairAtlas(s, fi); if (hn !== 'hair_base' && !ready(id, hn)) { load(id, hn); hn = 'hair_base'; } // until the form's shape loads
      bim = ready(id, body); if (!bim || !ready(id, hn)) { load(id, body); load(id, hn); return oDraw.call(this, ctx, f); }
      if (alt) { const ab = altBody(id, s, body, bim, def0, f, ck); if (!ab) { load(id, 'body_id'); return oDraw.call(this, ctx, f); } bim = ab; } // until the ID map has loaded: code look
      const dfm = def.forms && def.forms[f.form || 0]; // hair colour straight from the game's form data (falls back to the packed tones)
      him = tintHair(id, fi, dfm && dfm.hair, hn); if (!him) return oDraw.call(this, ctx, f);
      hairFrames = s.A.atlases[hn].frames; HN_ = hn; FI_ = fi; HX_ = dfm && dfm.hair;
    }
    const p = f.cur, t = f.anim != null ? f.anim : (f.t || 0), S = def.scale * (f.sizeMul || 1), ppu = s.A.ppu, HIP = s.A.hipY || 38;
    const ghost = f.flash > 0 && f.alpha != null && f.alpha < 1;
    const key = pick(s, body, p, f), bf = s.A.atlases[body].frames[key], hf = hairFrames[key];
    if (!bf) return oDraw.call(this, ctx, f);
    let BF = bf, HF = hf, BIM = bim, HIM = him, PPU = ppu, usedHD = false;
    const hdWant = !!KF.HD392 && !ghost && !(f.pal || f.costume || (!kz && def.costumeName));
    if (hdWant) {
      const cheap = KF.hdCheap(); const q = cheap && !(HD[id] && KF.hdReady(id)) ? null : hdFrames(id, body, HN_, key);
      if (q && (q.hf || !hf)) { let ht = !q.hf ? null : kz ? q.h.IM.hair : cheap ? tintPeek(id, HN_, HX_, 'HD:') : tintHair(id, FI_, HX_, HN_, q.h.IM.hair, 'HD:'), hfr = q.hf;
        if (!ht && q.hf && !kz && cheap) { const tf = tintFrame(id, FI_, HX_, HN_, q.h.IM.hair, q.hf); if (tf) { ht = tf; hfr = tf.fr; } }
        if (ht || !q.hf) { BF = q.bf; HF = hfr; BIM = q.h.IM.body; HIM = ht; PPU = q.h.J.ppu; usedHD = true; } }
    }
    const sig = KF.SIG37 && (id === 'tavi' || id === 'halden'); if (sig && f._head) KF.SIG37.pre(ctx, f); // back glyph stones (last frame's head point)
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.sq) ctx.scale(1 + f.sq * 0.7, 1 - f.sq);
    ctx.scale(f.facing * S, S);
    if (f.alpha != null && f.alpha < 1) ctx.globalAlpha = f.alpha;
    const rot = p.rot || 0, lie = Math.abs(Math.sin(rot));
    let hy = p.hy || 0;
    if (f.state === 'idle') hy += Math.sin(t * 0.15) * 0.7;
    const hip = [p.hx || 0, -HIP + 5 * lie + hy];
    ctx.translate(hip[0], hip[1]); if (rot) ctx.rotate(rot);
    // effect anchors on the model's skeleton (hand trails, head FX, damage marks)
    const sw = s.A.body === 'big' ? 1.12 : s.A.body === 'fem' ? 0.84 : s.A.body === 'kid' ? 0.9 : 1;
    const td = [Math.sin(p.torso), -Math.cos(p.torso)], neck = [td[0] * 21, td[1] * 21];
    const shp = [neck[0] - td[0] * 2.6, neck[1] - td[1] * 2.6], perp = [-td[1], td[0]];
    const fsP = [shp[0] + perp[0] * 2.4 * sw, shp[1] + perp[1] * 2.4 * sw], bsP = [shp[0] - perp[0] * 3.6 * sw, shp[1] - perp[1] * 3.6 * sw];
    const arm = (q, a1, a2) => { const d1 = dir(a1), e = [q[0] + d1[0] * 11.4, q[1] + d1[1] * 11.4], d2 = dir(a1 + a2); return [e, [e[0] + d2[0] * 11.6, e[1] + d2[1] * 11.6]]; };
    const leg = (a1, a2) => { const d1 = dir(a1), k = [d1[0] * 16.3, d1[1] * 18]; const d2 = dir(a1 - a2); return [k, [k[0] + d2[0] * 15.3, k[1] + d2[1] * 17]]; };
    const [fE, fH] = arm(fsP, p.fs, p.fe), [bE, bH] = arm(bsP, p.bs, p.be), [fK, fA] = leg(p.fh, p.fk), [bK, bA] = leg(p.bh, p.bk);
    const nk = p.torso + p.head * 0.5, hc = [neck[0] + Math.sin(nk) * 8.5, neck[1] - Math.cos(nk) * 8.5];
    const loc = (q) => { const c = Math.cos(rot), sn = Math.sin(rot); return [hip[0] + q[0] * c - q[1] * sn, hip[1] + q[0] * sn + q[1] * c]; };
    f._hand = loc(fH); f._head = loc(hc); f._foot = loc(fA);
    const fm = def.forms && def.forms[f.form];
    if (f.form > 0 && fm && !ghost && f.flash <= 0 && !KF.fxLow && KF.drawGlow && !(KF.aura42 && KF.aura42.on && f._a42core === t)) { // v4.2: the cel aura has its own core
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      KF.drawGlow(ctx, fm.aura || '#ffd23a', hc[0], hc[1] - 6, 7 * ((fm.gold ? 2.9 : 2.3) + 0.15 * Math.sin(t * 0.25)), (fm.gold ? 0.5 : 0.32) + 0.05 * Math.min(3, f.form));
      ctx.restore(); if (f.alpha != null && f.alpha < 1) ctx.globalAlpha = f.alpha;
    }
    const fl = ghost ? 2 : f.flash > 0 ? 1 : 0;
    blit(ctx, BIM, BF, PPU, fl);
    if (HF && HIM) blit(ctx, HIM, HF, PPU, fl);
    if (!ghost && KF.drawDamage && f.maxHp) {
      const c = def.c || {}, pal = kz ? { skin: '#f3c391', top: (f.costume || f.pal) ? '#c6222f' : '#2a2e57' } : { skin: (fm && fm.skin) || c.skin || '#f3c391', top: c.top || '#444' };
      ctx.save();
      KF.drawDamage(ctx, f, { hip: [0, 0], neck, fK, bK, fA, bA, fE, bE, fsP, bsP, hc, r: 7, pal, low: !!KF.fxLow, t });
      ctx.restore();
    }
    ctx.restore();
    if (sig) KF.SIG37.post(ctx, f);
    if (kz) f._k38 = key;
    f._s38 = id + ':' + key; f._lo = hdWant && !usedHD; f._hd = usedHD;
  };
})();
