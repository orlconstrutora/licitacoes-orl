// Gestão ORL — service worker
// VERSÃO: manter igual a APP_VERSAO (index.html) e versao.json
const VERSAO = '3.3.0';
const CACHE = 'orl-lic-' + VERSAO;
const ASSETS = ['./', './index.html', './manifest.json', './logo.png', './favicon.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  // baixa direto da rede (sem cache do navegador) para não instalar uma cópia antiga
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(a => fetch(a, {cache:'reload'}).then(r => r.ok && c.put(a, r)).catch(()=>{})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Rede primeiro, sempre conferindo com o servidor (cache:'no-cache'); cópia guardada só quando estiver sem internet.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Apps Script e CDNs passam direto
  if (url.pathname.endsWith('versao.json')) return; // nunca do cache
  const chave = e.request.mode === 'navigate' ? './index.html' : e.request;
  e.respondWith(fetch(url.href, {cache:'no-cache', credentials:'same-origin'})
    .then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(chave, cp)); } return r; })
    .catch(() => caches.match(chave).then(r => r || caches.match('./index.html'))));
});
