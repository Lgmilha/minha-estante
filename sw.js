// Abre sem internet: tenta a versão nova e, sem rede, usa a guardada.
const NOME = 'estante-1';
const ARQ = ['./', 'index.html', 'app.css', 'app.js', 'logica.js', 'reacoes.js', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NOME).then(c => c.addAll(ARQ)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('estante-') && k !== NOME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const fonte = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !fonte)) return;
  e.respondWith((async () => {
    const c = await caches.open(NOME);
    if (fonte) { const g = await c.match(e.request); if (g) return g; }
    try { const r = await fetch(e.request); if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }
    catch (err) { return (await c.match(e.request)) || (e.request.mode === 'navigate' ? c.match('./') : Response.error()); }
  })());
});
