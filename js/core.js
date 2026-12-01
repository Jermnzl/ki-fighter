// KI FIGHTER core helpers: math, colour, glow sprite cache, synthesized sound.
'use strict';
const KF = (window.KF = window.KF || {});
KF.VERSION = '3.9.3';

// Fallbacks for older Chromium / Samsung Internet builds that may lack
// CanvasRenderingContext2D.ellipse or .roundRect. Native methods are wrapped
// so a throw still draws an oval / rounded rect instead of killing the frame.
(function patchCanvas2D() {
  const P = typeof CanvasRenderingContext2D !== 'undefined' && CanvasRenderingContext2D.prototype;
  if (!P) return;
  function ellipseFallback(x, y, rx, ry, rot, a0, a1, ccw) {
    this.save();
    this.translate(x, y);
    this.rotate(rot || 0);
    const sx = Number(rx), sy = Number(ry);
    this.scale(sx === 0 ? 1e-4 : sx, sy === 0 ? 1e-4 : sy);
    this.arc(0, 0, 1, a0 || 0, a1 == null ? Math.PI * 2 : a1, !!ccw);
    this.restore();
  }
  function roundRectFallback(x, y, w, h, r) {
    const rad = typeof r === 'number' ? r : (r && (Array.isArray(r) ? r[0] : r.x)) || 0;
    const rr = Math.min(Math.max(0, rad), Math.abs(w) / 2, Math.abs(h) / 2);
    this.beginPath();
    this.moveTo(x + rr, y);
    this.arcTo(x + w, y, x + w, y + h, rr);
    this.arcTo(x + w, y + h, x, y + h, rr);
    this.arcTo(x, y + h, x, y, rr);
    this.arcTo(x, y, x + w, y, rr);
    this.closePath();
    return this;
  }
  if (typeof P.ellipse !== 'function') P.ellipse = ellipseFallback;
  else {
    const native = P.ellipse;
    P.ellipse = function () {
      try { return native.apply(this, arguments); } catch (err) { return ellipseFallback.apply(this, arguments); }
    };
  }
  if (typeof P.roundRect !== 'function') P.roundRect = roundRectFallback;
})();

KF.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
KF.lerp = (a, b, t) => a + (b - a) * t;
KF.rand = (a, b) => a + Math.random() * (b - a);
KF.pick = (arr) => arr[(Math.random() * arr.length) | 0];
KF.sign = (v) => (v < 0 ? -1 : 1);

KF.hexToRgb = function (hex) {
  if (typeof hex !== 'string') return [255, 255, 255];
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  if (isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
KF.rgba = function (hex, a) {
  const [r, g, b] = KF.hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};
// amt in -1..1: negative darkens, positive lightens
// v3.6 fight camera tuning (render only): close-range zoom cap = viewport height / maxDiv, framing pads in world units,
// drawK = in-fight fighter draw scale about the feet (visual only, hitboxes unchanged),
// ground line as a fraction of the viewport below centre, zoom easing (in = closing the gap, out = splitting) and follow speed.
KF.CAM = { drawK: 1.12, maxDiv: 150, padW: 14, padH: 24, ground: 0.36, easeIn: 0.07, easeOut: 0.18, follow: 0.18 };
KF.shade = function (hex, amt) {
  let [r, g, b] = KF.hexToRgb(hex);
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
};

// Pre-rendered radial glow sprites (much cheaper than shadowBlur on phones).
const glowCache = new Map();
KF.glow = function (color, size = 64) {
  const key = color + size;
  let c = glowCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, KF.rgba(color, 1));
  grd.addColorStop(0.25, KF.rgba(color, 0.65));
  grd.addColorStop(0.6, KF.rgba(color, 0.18));
  grd.addColorStop(1, KF.rgba(color, 0));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  glowCache.set(key, c);
  return c;
};
KF.drawGlow = function (ctx, color, x, y, r, alpha = 1) {
  const s = KF.glow(color, r > 40 ? 128 : 64);
  ctx.globalAlpha = alpha;
  ctx.drawImage(s, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
};

// ---------- Settings ----------
KF.settings = Object.assign(
  { sound: true, vibrate: true, fps: false, difficulty: 'normal', rounds: 2, time: 99, fx: 'auto' },
  (() => { try { return JSON.parse(localStorage.getItem('kifighter-settings') || '{}'); } catch (e) { return {}; } })()
);
if (!['auto', 'high', 'low'].includes(KF.settings.fx)) KF.settings.fx = 'auto'; // v3.1: visual effects quality
KF.saveSettings = () => { try { localStorage.setItem('kifighter-settings', JSON.stringify(KF.settings)); } catch (e) {} };
KF.buzz = (ms) => { if (KF.settings.vibrate && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} };

// ---------- Sound: everything synthesized with WebAudio (no audio files) ----------
const Snd = (KF.snd = { ctx: null, master: null, noiseBuf: null, beamNodes: new Map() });
Snd.unlock = function () {
  if (Snd.ctx) { if (Snd.ctx.state === 'suspended') Snd.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  Snd.ctx = new AC();
  Snd.master = Snd.ctx.createGain();
  Snd.master.gain.value = 0.5;
  Snd.master.connect(Snd.ctx.destination);
  const len = Snd.ctx.sampleRate;
  Snd.noiseBuf = Snd.ctx.createBuffer(1, len, Snd.ctx.sampleRate);
  const d = Snd.noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
};
function env(g, t, a, peak, dec) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
}
function tone(type, f0, f1, dur, vol, when = 0) {
  const c = Snd.ctx, t = c.currentTime + when;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, 0.005, vol, dur);
  o.connect(g); g.connect(Snd.master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, freq, q = 1, type = 'bandpass', when = 0, f1) {
  const c = Snd.ctx, t = c.currentTime + when;
  const s = c.createBufferSource(); s.buffer = Snd.noiseBuf; s.loop = true;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain(); env(g, t, 0.005, vol, dur);
  s.connect(f); f.connect(g); g.connect(Snd.master); s.start(t); s.stop(t + dur + 0.05);
}
KF.sfx = function (name) {
  if (!KF.settings.sound || !Snd.ctx || Snd.ctx.state !== 'running') return;
  switch (name) {
    case 'swing': noise(0.08, 0.25, 1800, 0.8, 'bandpass', 0, 600); break;
    case 'hit': tone('square', 180, 60, 0.09, 0.35); noise(0.07, 0.4, 900, 0.7); break;
    case 'heavy': tone('sawtooth', 140, 40, 0.18, 0.45); noise(0.16, 0.5, 500, 0.6); break;
    case 'block': tone('triangle', 900, 500, 0.06, 0.25); noise(0.05, 0.25, 3000, 2); break;
    case 'blast': tone('sawtooth', 700, 180, 0.16, 0.18); noise(0.14, 0.2, 2500, 1, 'bandpass', 0, 800); break;
    case 'boom': tone('sine', 120, 35, 0.35, 0.6); noise(0.3, 0.45, 400, 0.5, 'lowpass'); break;
    case 'charge': noise(0.25, 0.12, 300, 0.7, 'bandpass', 0, 900); break;
    case 'dash': noise(0.12, 0.25, 600, 0.7, 'bandpass', 0, 2400); break;
    case 'vanish': tone('sine', 1400, 300, 0.12, 0.2); tone('sine', 300, 1600, 0.12, 0.15, 0.08); break;
    case 'beamcharge': tone('sawtooth', 120, 600, 0.55, 0.15); noise(0.55, 0.15, 400, 1, 'bandpass', 0, 2000); break;
    case 'beam': tone('sawtooth', 90, 70, 1.0, 0.3); noise(1.1, 0.35, 700, 0.6, 'bandpass', 0, 300); break;
    case 'clash': tone('square', 60, 50, 0.4, 0.25); noise(0.4, 0.4, 250, 0.5, 'lowpass'); break;
    case 'transform': tone('sawtooth', 80, 900, 1.1, 0.25); noise(1.1, 0.3, 300, 0.6, 'bandpass', 0, 3000); break;
    case 'ko': tone('sine', 200, 30, 0.9, 0.7); noise(0.8, 0.5, 300, 0.4, 'lowpass'); break;
    case 'select': tone('triangle', 660, 990, 0.08, 0.2); break;
    case 'back': tone('triangle', 500, 300, 0.08, 0.2); break;
    case 'announce': tone('square', 440, 440, 0.12, 0.15); tone('square', 660, 660, 0.2, 0.15, 0.12); break;
    case 'jump': tone('triangle', 300, 700, 0.1, 0.15); break;
  }
};
