// Offline shell: the app's own files are cached; API calls always go to the network.
const V = 'sofa-v6';
const SHELL = ['/', '/index.html', '/app.js', '/style.css', '/manifest.json', '/privacy.html', '/terms.html', '/sample-room.jpg', '/icons/icon-192.png', '/icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.startsWith('/api/') || u.pathname.startsWith('/team')) return;
  // network first so updates show at once; cached copy when offline
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && (u.origin === location.origin || u.host.includes('fonts.g'))) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('/index.html') : Response.error()))));
});
