/* ====================================================================
   Just do - Service Worker (v1.5.0)
   Réseau d'abord : on demande toujours le fichier au serveur,
   la copie du cache ne sert que hors ligne.
   ==================================================================== */
const CACHE_NAME = 'justdo-cache-v1.5.0-r2';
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
  './anim.css',
  './loader.js',
  './app.js',
  './pomodoro.js',
  './methodes.js',
  './rangs.js',
  './compte.js',
  './planning.js',
  './accueil.js',
  './maj.js',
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


// Clic sur une notification de fin de session : retour sur l'appli
self.addEventListener('notificationclick', e => {
  e.notification.close();
  /* rappel du planning : la page ouvre le planning, ou lance un Pomodoro
     (bouton d'action de la notification) */
  const d = e.notification.data;
  const msg = d && d.justdo ? { type: 'justdo-notif', kind: d.justdo,
    action: e.action || '' } : null;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(list => {
        for (const c of list) {
          if ('focus' in c) {
            if (msg) c.postMessage(msg);
            return c.focus();
          }
        }
        return self.clients.openWindow ? self.clients.openWindow('./') : null;
      })
  );
});

/* fin de sw.js */
