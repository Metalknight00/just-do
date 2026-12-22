/* ====================================================================
   Just do - Service Worker (v1.4.0)
   Réseau d'abord : on demande toujours le fichier au serveur,
   la copie du cache ne sert que hors ligne.
   ==================================================================== */
const CACHE_NAME = 'justdo-cache-v1.10.0';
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
  './export.js',
  './pomodoro.js',
  './methodes.js',
  './classement.js',
  './progres.js',
  './rangs.js',
  './compte.js',
  './planning.js',
  './examen.js',
  './bilan.js',
  './accueil.js',
  './maj.js',
  './mesure.js',
  './notif.js',
  './depart.js',
  './focus.js',
  './raccourcis.js',
  './rebours.js',
  './succes.js',
  './grille.js',
  './grille.css',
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

/* sons d'ambiance (focus.js) : gardes a part, jamais retelecharges a
   chaque version. Changer un son = changer ce nom. */
const CACHE_SONS = 'justdo-sons-1';

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.map(k => (k !== CACHE_NAME && k !== CACHE_SONS ? caches.delete(k) : null))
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
  if (/\/sons\/[a-z]+\.mp3$/.test(url.pathname)) {
    e.respondWith(caches.open(CACHE_SONS).then(c => c.match(req).then(hit => hit ||
      fetch(req).then(res => {
        if (res.status === 200) c.put(req, res.clone());
        return res;
      }))));
    return;
  }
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
function kvGet(key) {
  return new Promise(ok => {
    try {
      const r = indexedDB.open('justdo-sw', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
      r.onsuccess = () => {
        try {
          const g = r.result.transaction('kv').objectStore('kv').get(key);
          g.onsuccess = () => { ok(g.result || null); r.result.close(); };
          g.onerror = () => { ok(null); r.result.close(); };
        } catch (x) { ok(null); r.result.close(); }
      };
      r.onerror = () => ok(null);
    } catch (x) { ok(null); }
  });
}

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  const pomo = d.kind === 'focus' || d.kind === 'brk';
  e.waitUntil((async () => {
    let body = d.body || '';
    if (d.kind === 'voeu') {
      const v = await kvGet('voeu');                 /* l'objectif, gardé sur le téléphone */
      if (v && v.text) body = '« ' + v.text + ' »\n' + body;
    }
    let visible = false;
    if (pomo) {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      visible = list.some(c => c.visibilityState === 'visible');
    }
    await self.registration.showNotification(d.title || 'Just do', {
      body: body,
      icon: 'logo-square.png',
      badge: 'logo-square.png',
      tag: d.tag || 'justdo',
      data: { url: d.url || './' },
      renotify: pomo,
      requireInteraction: pomo && !visible,
      silent: visible,                               /* app ouverte : sa sonnerie joue déjà */
      vibrate: visible ? undefined : (pomo ? [300, 150, 300, 150, 600] : [120])
    });
    /* pastille sur l'icône : la journée n'est pas encore gagnée (l'app
       l'efface à la première action du jour) */
    if (!pomo && self.navigator && self.navigator.setAppBadge) {
      try { await self.navigator.setAppBadge(1); } catch (x) { /* non supporté */ }
    }
    if (visible) {                                   /* on ne double pas : on l'efface tout de suite */
      await new Promise(r => setTimeout(r, 2500));
      const ns = await self.registration.getNotifications({ tag: d.tag || 'justdo' });
      ns.forEach(n => n.close());
    }
  })());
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
