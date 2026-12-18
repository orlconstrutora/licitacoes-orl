// ORL Licitações — service worker
// VERSÃO: manter igual a APP_VERSAO (index.html) e versao.json
const VERSAO = '2.0.0';
const CACHE = 'orl-lic-' + VERSAO;
const ASSETS = ['./', './index.html', './manifest.json', './logo.png', './favicon.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Rede primeiro (o app sempre pega a versão mais nova); cache só quando estiver sem internet.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Apps Script passa direto
  if (url.pathname.endsWith('versao.json')) return; // nunca do cache
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
