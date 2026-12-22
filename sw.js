// Guarda o "esqueleto" do app para abrir rápido e funcionar sem internet.
const CACHE = 'tutscine-v20';
const SHELL = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'js/app.js', 'js/api.js', 'js/decide.js', 'js/demo.js', 'js/art.js', 'js/stickers.js', 'js/recs.js', 'js/retro.js', 'js/festa.js', 'js/genres.js', 'js/voice.js', 'js/config.js', 'vendor/supabase-2.120.0.js', 'icons/icon-192.png', 'icons/logo.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Supabase e TMDB sempre pela rede
  // Rede primeiro (pega a versão nova), cache se estiver offline
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});

// Notificações no celular (enviadas pela função supabase/functions/notify)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch { d = { title: 'Tutscine', body: e.data?.text() || '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Tutscine', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/favicon-64.png', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => x.url.startsWith(self.registration.scope));
    return w ? (w.navigate(url), w.focus()) : clients.openWindow(url);
  }));
});
