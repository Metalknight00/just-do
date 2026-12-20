/* ====================================================================
   Just do - Service Worker (v1.4.0)
   Réseau d'abord : on demande toujours le fichier au serveur,
   la copie du cache ne sert que hors ligne.
   ==================================================================== */
const CACHE_NAME = 'justdo-cache-v1.7.0-test';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './methodes.css',
  './rangs.css',
  './compte.css',
  './ui.css',
  './planning.css',
  './accueil.css',
  './maj.css',
  './voeu.css',
  './orga.css',
  './bilan.css',
  './classement.css',
  './anim.css',
  './loader.js',
  './serie.js',
  './app.js',
  './sonneries.js',
  './pomodoro.js',
  './methodes.js',
  './classement.js',
  './progres.js',
  './rangs.js',
  './compte.js',
  './planning.js',
  './bilan.js',
  './accueil.js',
  './maj.js',
  './mesure.js',
  './notif.js',
  './depart.js',
  './voeu.js',
  './mobile.js',
  './fx.js',
  './edt.js',
  './tuto.html',
  './confidentialite.html',
  './logo-square.png',
  './ouroboros.webp',
  './manifest.json'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.map(k => (k !== CACHE_NAME ? caches.delete(k) : null))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* les videos (pub) ne passent pas par le cache : trop lourdes */
  if (/\.mp4$/i.test(url.pathname)) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});

/* fin de sw.js */
/* ===== Rappels (notifications) : voir notif.js et la fonction
   serveur supabase/functions/push-rappels ===== */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Just do', {
    body: d.body || '',
    icon: 'logo-square.png',
    badge: 'logo-square.png',
    tag: d.tag || 'justdo',
    data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
        if ('navigate' in c && c.url !== url) c.navigate(url).catch(() => {});
        return c.focus();
      }
    }
    return self.clients.openWindow(url);
  }));
});
