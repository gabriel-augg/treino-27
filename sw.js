// Treino 27: modo offline, isolado por pasta do GitHub Pages.
const PREFIX = 'treino27-pwa-' + self.registration.scope + ':';
const CACHE = PREFIX + 'v3.5';
const ROOT = new URL('./', self.location.href);
const url = name => new URL(name, ROOT).href;
const FONTS = 'https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&family=Barlow+Condensed:wght@700&display=swap';
const ASSETS = ['index.html', 'manifest.webmanifest', 'icone.png', 'icone-192.png', 'icone-512.png', 'icone.webp'].map(url);
const PAGE = url('index.html');

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(src => new Request(src, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

// HTML: tenta a versão online, recorrendo à cópia offline após 3 segundos.
const page = async e => {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(PAGE);
  const net = fetch(e.request, { cache: 'no-cache' }).then(async r => {
    if (r.ok) { try { await cache.put(PAGE, r.clone()); } catch {} }
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  if (!saved) return net;
  const slow = new Promise(resolve => setTimeout(() => resolve(saved.clone()), 3000));
  return Promise.race([net.then(r => r.ok ? r : saved, () => saved), slow]);
};

// Manifesto e ícones: prioriza a versão publicada; fontes: usa o cache primeiro.
const file = async (req, onlineFirst) => {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(req.url);
  if (!onlineFirst && saved) return saved;
  try {
    const r = await fetch(req, { cache: onlineFirst ? 'no-cache' : 'default' });
    if (r.ok || r.type === 'opaque') {
      try { await cache.put(req.url, r.clone()); } catch {}
      return r;
    }
    return saved || r;
  } catch (err) {
    if (saved) return saved;
    throw err;
  }
};
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (e.request.mode === 'navigate' && u.origin === ROOT.origin &&
      (u.pathname === ROOT.pathname || u.pathname === ROOT.pathname + 'index.html')) {
    e.respondWith(page(e));
  } else if (ASSETS.includes(u.href)) {
    e.respondWith(file(e.request, true));
  } else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(file(e.request, false));
  }
  // Login e sincronização passam direto, sem cache.
});
