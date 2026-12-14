// Guarda os arquivos do app para abrir rápido e sem internet.
// Os dados (Supabase) nunca passam por aqui: vão sempre direto para a nuvem.
const CACHE = 'financas-casal-v4';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // config.js e manifest: sempre a versão nova (podem ser editados no GitHub); sem internet, a guardada.
  if (req.mode === 'navigate' || /\/(config\.js|manifest\.webmanifest)$/.test(url.pathname)) {
    // Página: tenta a versão nova; sem internet, usa a guardada.
    e.respondWith(fetch(req, { cache: 'no-store' }).then((res) => {
      const copy = res.clone();
      const key = req.mode === 'navigate' ? './index.html' : req;
      if (res.ok) caches.open(CACHE).then((c) => c.put(key, copy));
      return res;
    }).catch(() => caches.match(req.mode === 'navigate' ? './index.html' : req)));
    return;
  }
  // Arquivos com hash no nome (JS/CSS/ícones): usa o guardado, senão baixa e guarda.
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
