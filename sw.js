// Offline cache for Ki Fighter. Bump CACHE and the asset ?v= query together on every release.
// HTML is always network-first and is only cached in THIS version's store, so a stale
// worker can never mix an old index.html with new scripts (or the other way around).
const VERSION = '4.2.0';
const CACHE = 'kifighter-v' + VERSION;
// Roster Blender atlases (img/fighters/<id>/*) are all precached so every fighter's new art works offline (Lauren: size is fine).
const FILES = [
  './index.html',
  'styles.css?v=' + VERSION,
  'manifest.json',
  'js/core.js?v=' + VERSION,
  'js/audio.js?v=' + VERSION,
  'js/roster.js?v=' + VERSION,
  'js/render.js?v=' + VERSION,
  'js/render2.js?v=' + VERSION,
  'js/stages.js?v=' + VERSION,
  'js/fighter.js?v=' + VERSION,
  'js/roster3.js?v=' + VERSION,
  'js/roster33.js?v=' + VERSION,
  'js/game.js?v=' + VERSION,
  'js/v3.js?v=' + VERSION,
  'js/input.js?v=' + VERSION,
  'js/ai.js?v=' + VERSION,
  'js/progress.js?v=' + VERSION,
  'js/modes.js?v=' + VERSION,
  'js/ui.js?v=' + VERSION,
  'js/screens.js?v=' + VERSION,
  'js/polish.js?v=' + VERSION,
  'js/gold.js?v=' + VERSION,
  'js/v33.js?v=' + VERSION,
  'js/v33ui.js?v=' + VERSION,
  'js/v34.js?v=' + VERSION,
  'js/render36.js?v=' + VERSION,
  'js/stages37.js?v=' + VERSION,
  'js/scenery37.js?v=' + VERSION,
  'js/supers37.js?v=' + VERSION,
  'js/audio37.js?v=' + VERSION,
  'js/roster37.js?v=' + VERSION,
  'js/story37.js?v=' + VERSION,
  'js/stages38.js?v=' + VERSION,
  'js/anime38.js?v=' + VERSION,
  'js/sprite38.js?v=' + VERSION,
  'js/vfx39.js?v=' + VERSION,
  'js/fix391.js?v=' + VERSION,
  'js/v393.js?v=' + VERSION,
  'js/v40.js?v=' + VERSION, 'js/aura42.js?v=' + VERSION, 'js/audio42.js?v=' + VERSION, 'js/tut41.js?v=' + VERSION,
  // v3.9.2 HD portrait frames (story / dialogue / cut-ins / menus)
  'img/kaizen/kaizen-hd-body.webp?v=' + VERSION,
  'img/kaizen/kaizen-hd-hair.webp?v=' + VERSION,
  'img/kaizen/kaizen-hd.json?v=' + VERSION,
  'img/fighters/brakk/brakk-hd-body.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-hd-hair.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-hd.json?v=' + VERSION,
  'img/fighters/halden/halden-hd-body.webp?v=' + VERSION,
  'img/fighters/halden/halden-hd-hair.webp?v=' + VERSION,
  'img/fighters/halden/halden-hd.json?v=' + VERSION,
  'img/fighters/juno/juno-hd-body.webp?v=' + VERSION,
  'img/fighters/juno/juno-hd-hair.webp?v=' + VERSION,
  'img/fighters/juno/juno-hd.json?v=' + VERSION,
  'img/fighters/kiro/kiro-hd-body.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-hd-hair.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-hd.json?v=' + VERSION,
  'img/fighters/mira/mira-hd-body.webp?v=' + VERSION,
  'img/fighters/mira/mira-hd-hair.webp?v=' + VERSION,
  'img/fighters/mira/mira-hd.json?v=' + VERSION,
  'img/fighters/nyra/nyra-hd-body.webp?v=' + VERSION,
  'img/fighters/nyra/nyra-hd-hair.webp?v=' + VERSION,
  'img/fighters/nyra/nyra-hd.json?v=' + VERSION,
  'img/fighters/sora/sora-hd-body.webp?v=' + VERSION,
  'img/fighters/sora/sora-hd-hair.webp?v=' + VERSION,
  'img/fighters/sora/sora-hd.json?v=' + VERSION,
  'img/fighters/tavi/tavi-hd-body.webp?v=' + VERSION,
  'img/fighters/tavi/tavi-hd-hair.webp?v=' + VERSION,
  'img/fighters/tavi/tavi-hd.json?v=' + VERSION,
  'img/fighters/vela/vela-hd-body.webp?v=' + VERSION,
  'img/fighters/vela/vela-hd-hair.webp?v=' + VERSION,
  'img/fighters/vela/vela-hd.json?v=' + VERSION,
  'img/fighters/zerath/zerath-hd-body.webp?v=' + VERSION,
  'img/fighters/zerath/zerath-hd-hair.webp?v=' + VERSION,
  'img/fighters/zerath/zerath-hd.json?v=' + VERSION,
  'img/kaizen/kaizen-atlas.json?v=' + VERSION,
  'img/kaizen/kaizen-body_navy.webp?v=' + VERSION,
  'img/kaizen/kaizen-hair_base.webp?v=' + VERSION,
  'img/kaizen/kaizen-body_red.webp?v=' + VERSION,
  'img/kaizen/kaizen-body_id.webp?v=' + VERSION,
  'img/kaizen/kaizen-hair_gold.webp?v=' + VERSION,
  'img/kaizen/kaizen-hair_gold3.webp?v=' + VERSION,
  'img/kaizen/kaizen-hair_blue.webp?v=' + VERSION,
  'img/kaizen/kaizen-hair_purple.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-atlas.json?v=' + VERSION,
  'img/fighters/brakk/brakk-body_base.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-body_f1.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-body_f2.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-body_f3.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-body_id.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-hair_base.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-hair_f1.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-hair_f2.webp?v=' + VERSION,
  'img/fighters/brakk/brakk-hair_f3.webp?v=' + VERSION,
  'img/fighters/halden/halden-atlas.json?v=' + VERSION,
  'img/fighters/halden/halden-body_base.webp?v=' + VERSION,
  'img/fighters/halden/halden-body_id.webp?v=' + VERSION,
  'img/fighters/halden/halden-hair_base.webp?v=' + VERSION,
  'img/fighters/halden/halden-hair_f1.webp?v=' + VERSION,
  'img/fighters/halden/halden-hair_f2.webp?v=' + VERSION,
  'img/fighters/juno/juno-atlas.json?v=' + VERSION,
  'img/fighters/juno/juno-body_base.webp?v=' + VERSION,
  'img/fighters/juno/juno-body_id.webp?v=' + VERSION,
  'img/fighters/juno/juno-hair_base.webp?v=' + VERSION,
  'img/fighters/juno/juno-hair_f1.webp?v=' + VERSION,
  'img/fighters/juno/juno-hair_f2.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-atlas.json?v=' + VERSION,
  'img/fighters/kiro/kiro-body_base.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-body_f1.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-body_f2.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-body_f3.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-body_id.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-hair_base.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-hair_f1.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-hair_f2.webp?v=' + VERSION,
  'img/fighters/kiro/kiro-hair_f3.webp?v=' + VERSION,
  'img/fighters/mira/mira-atlas.json?v=' + VERSION,
  'img/fighters/mira/mira-body_base.webp?v=' + VERSION,
  'img/fighters/mira/mira-body_id.webp?v=' + VERSION,
  'img/fighters/mira/mira-hair_base.webp?v=' + VERSION,
  'img/fighters/mira/mira-hair_f1.webp?v=' + VERSION,
  'img/fighters/mira/mira-hair_f2.webp?v=' + VERSION,
  'img/fighters/nyra/nyra-atlas.json?v=' + VERSION,
  'img/fighters/nyra/nyra-body_base.webp?v=' + VERSION,
  'img/fighters/nyra/nyra-body_id.webp?v=' + VERSION,
  'img/fighters/nyra/nyra-hair_base.webp?v=' + VERSION,
  'img/fighters/nyra/nyra-hair_f1.webp?v=' + VERSION,
  'img/fighters/nyra/nyra-hair_f2.webp?v=' + VERSION,
  'img/fighters/sora/sora-atlas.json?v=' + VERSION,
  'img/fighters/sora/sora-body_base.webp?v=' + VERSION,
  'img/fighters/sora/sora-body_id.webp?v=' + VERSION,
  'img/fighters/sora/sora-hair_base.webp?v=' + VERSION,
  'img/fighters/sora/sora-hair_f1.webp?v=' + VERSION,
  'img/fighters/sora/sora-hair_f2.webp?v=' + VERSION,
  'img/fighters/tavi/tavi-atlas.json?v=' + VERSION,
  'img/fighters/tavi/tavi-body_base.webp?v=' + VERSION,
  'img/fighters/tavi/tavi-body_id.webp?v=' + VERSION,
  'img/fighters/tavi/tavi-hair_base.webp?v=' + VERSION,
  'img/fighters/tavi/tavi-hair_f1.webp?v=' + VERSION,
  'img/fighters/tavi/tavi-hair_f2.webp?v=' + VERSION,
  'img/fighters/vela/vela-atlas.json?v=' + VERSION,
  'img/fighters/vela/vela-body_base.webp?v=' + VERSION,
  'img/fighters/vela/vela-body_id.webp?v=' + VERSION,
  'img/fighters/vela/vela-hair_base.webp?v=' + VERSION,
  'img/fighters/vela/vela-hair_f1.webp?v=' + VERSION,
  'img/fighters/vela/vela-hair_f2.webp?v=' + VERSION,
  'img/fighters/zerath/zerath-atlas.json?v=' + VERSION,
  'img/fighters/zerath/zerath-body_base.webp?v=' + VERSION,
  'img/fighters/zerath/zerath-body_id.webp?v=' + VERSION,
  'img/fighters/zerath/zerath-hair_base.webp?v=' + VERSION,
  'img/fighters/zerath/zerath-hair_f1.webp?v=' + VERSION,
  'img/fighters/zerath/zerath-hair_f2.webp?v=' + VERSION,
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map(async (u) => {
      try {
        const res = await fetch(u, { cache: 'reload' });
        if (res && res.ok) await cache.put(u, res);
      } catch (_) { /* skip a missing file so one 404 cannot abort install */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function isHTMLRequest(req) {
  if (req.mode === 'navigate' || req.destination === 'document') return true;
  const url = new URL(req.url);
  const path = url.pathname;
  if (path === '/' || path.endsWith('/') || path.endsWith('.html') || path.endsWith('/index.html')) return true;
  const acc = req.headers.get('accept') || '';
  return acc.indexOf('text/html') !== -1 && req.destination !== 'script' && req.destination !== 'style' && req.destination !== 'image';
}

async function matchHTML(cache) {
  return (await cache.match('index.html'))
    || (await cache.match('./index.html'))
    || (await cache.match('./'))
    || (await cache.match('/'))
    || (await cache.match(new Request('./index.html'), { ignoreSearch: true }));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Always let the browser fetch the worker script itself from the network.
  if (url.pathname.endsWith('/sw.js')) return;

  if (isHTMLRequest(req)) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE);
          // Store under stable keys so offline fallback is the same version as the JS.
          await cache.put(req, fresh.clone());
          await cache.put('index.html', fresh.clone());
          await cache.put('./index.html', fresh.clone());
          return fresh;
        }
      } catch (_) { /* use this version's cached HTML only */ }
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req) || await matchHTML(cache);
      if (hit) return hit;
      return new Response('Ki Fighter is offline and no saved copy of this version is available. Reconnect and refresh.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    })());
    return;
  }

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req) || await cache.match(url.pathname + url.search);
    if (hit) return hit;
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) await cache.put(req, fresh.clone());
      return fresh;
    } catch (_) {
      const loose = await cache.match(req, { ignoreSearch: true });
      if (loose) return loose;
      throw _;
    }
  })());
});
