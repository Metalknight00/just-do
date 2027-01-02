/* ====================================================================
   Just do - Service Worker (v1.19.0)
   Réseau d'abord : on demande toujours le fichier au serveur,
   la copie du cache ne sert que hors ligne.
   ==================================================================== */
const CACHE_NAME = 'justdo-cache-v1.19.0-r1';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './methodes.css',
  './rangs.css',
  './compte.css',
  './ui.css',
  './planning.css',
  './plan-semaine.css',
  './plan-reglages.css',
  './plan-jour.css',
  './plan-controle.css',
  './recompense.css',
  './accueil.css',
  './maj.css',
  './voeu.css',
  './orga.css',
  './bilan.css',
  './classement.css',
  './amis.css',
  './cartes.css',
  './anim.css',
  './minimal.css',
  './survols.css',
  './loader.js',
  './serie.js',
  './app.js',
  './sonneries.js',
  './export.js',
  './courbe.js',
  './presence.js',
  './pomodoro.js',
  './focus.js',
  './methodes.js',
  './cartes-memoire.js',
  './cartes-donnees.js',
  './cartes.js',
  './cartes-themes.js',
  './cartes-etudes.js',
  './cartes-synchro.js',
  './classement.js',
  './amis.js',
  './motiver.js',
  './progres.js',
  './rangs.js',
  './jours.js',
  './compte.js',
  './plan-idees.js',
  './plan-semaine.js',
  './plan-reglages.js',
  './plan-jour.js',
  './plan-controle.js',
  './plan-reprise.js',
  './recompense.js',
  './planning.js',
  './bilan.js',
  './minimal.js',
  './accueil.js',
  './maj.js',
  './rebours.js',
  './succes.js',
  './notif.js',
  './depart.js',
  './voeu.js',
  './raccourcis.js',
  './grille.js',
  './grille.css',
  './mobile.js',
  './fx.js',
  './edt.js',
  './tuto.html',
  './confidentialite.html',
  './logo-square.png',
  './badge.png',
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

/* ===== Rappels (notifications) : voir notif.js, planning.js et la
   fonction serveur supabase/functions/push-rappels =====
   Memoire partagee avec la page (IndexedDB « justdo-sw ») :
   - voeu    : { text, lang }, jamais envoye au serveur
   - plan    : { lang, ev: { cle: { n: titre, i: salle } }, days: { date: texte } },
               pour qui n'a pas de compte (le serveur ne connait que les heures)
   - planlog : { cle: date }, rappels du planning deja montres ici */
function kv(mode, fn) {
  return new Promise(ok => {
    try {
      const r = indexedDB.open('justdo-sw', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
      r.onerror = () => ok(null);
      r.onsuccess = () => {
        const db = r.result;
        try {
          const tx = db.transaction('kv', mode);
          const q = fn(tx.objectStore('kv'));
          tx.oncomplete = () => { db.close(); ok(q ? q.result : null); };
          tx.onerror = tx.onabort = () => { db.close(); ok(null); };
        } catch (x) { db.close(); ok(null); }
      };
    } catch (x) { ok(null); }
  });
}
const kvGet = key => kv('readonly', s => s.get(key));
const kvPut = (key, v) => kv('readwrite', s => s.put(v, key));

/* pages de l'appli ouvertes (pas le tuto ni la page de confidentialite) */
const isApp = c => c.url.startsWith(self.registration.scope) &&
  /\/(index\.html)?$/.test(new URL(c.url).pathname);
const appPages = () =>
  self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(l => l.filter(isApp));

const p2 = n => String(n).padStart(2, '0');
const hhmm = ms => { const d = new Date(ms); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
const dayKey = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());

/* « Dans 10 min · 17:30 → 18:30 · B12 » (meme texte que planning.js) */
function planBody(d, room) {
  const en = d.lang === 'en';
  const now = Date.now();
  const mins = Math.round((d.at - now) / 60000);
  const when = mins >= 1 ? (en ? 'In ' : 'Dans ') + mins + ' min'
    : now - d.at < 90000 ? (en ? "It's time" : "C'est l'heure")
      : (en ? 'Since ' : 'Depuis ') + hhmm(d.at);
  return when + ' · ' + hhmm(d.at) + (d.end ? ' → ' + hhmm(d.end) : '') +
    (room ? ' · ' + room : '');
}

async function logPlan(key) {
  const log = (await kvGet('planlog')) || {};
  const lim = Date.now() - 2 * 86400000;
  Object.keys(log).forEach(k => { if (!(log[k] > lim)) delete log[k]; });
  log[key] = Date.now();
  await kvPut('planlog', log);
}

async function showPush(d) {
  const en = d.lang === 'en';
  const pomo = d.kind === 'focus' || d.kind === 'brk';
  const plan = d.kind === 'plan' && !!d.key;
  const pages = await appPages();
  /* appli sous les yeux : elle previent deja elle-meme (sonnerie, message) */
  const seen = pomo ? pages.some(c => c.visibilityState === 'visible')
    : plan && pages.some(c => c.focused);
  let title = d.title || 'Just do';
  const o = {
    body: d.body || '', icon: 'logo-square.png', badge: 'badge.png',
    tag: d.tag || 'justdo', data: { url: d.url || './' },
    renotify: pomo, requireInteraction: pomo && !seen, silent: seen,
    vibrate: seen ? undefined : pomo ? [300, 150, 300, 150, 600] : [120, 60, 120]
  };
  if (plan) {
    const m = await kvGet('plan');
    const ev = (m && m.ev && m.ev[d.key]) || {};
    title = d.name || ev.n || title;
    o.body = planBody(d, d.room || ev.i);
    o.timestamp = d.at;
    o.data = { justdo: 'plan', focus: !!d.focus, key: d.key, url: './#plan' };
    if (d.focus) {
      o.actions = [{ action: 'pomo', title: en ? 'Start a Pomodoro' : 'Lancer un Pomodoro' }];
    }
    if (!seen) await logPlan(d.key);
    pages.forEach(c => c.postMessage({ type: 'justdo-notif', kind: 'due', key: d.key }));
  } else if (d.kind === 'voeu') {
    const v = await kvGet('voeu');
    const vow = v && v.text ? '« ' + v.text + ' »' : '';
    const m = d.day ? null : await kvGet('plan');
    const day = d.day || (m && m.days && m.days[dayKey(new Date())]) || '';
    if (day) {
      title = en ? 'Your day' : 'Ton programme du jour';
      o.body = day + (vow ? '\n' + vow : '');
    } else if (vow) {
      o.body = vow + '\n' + o.body;
    }
  }
  await self.registration.showNotification(title, o);
  /* pastille sur l'icone : la journee n'est pas encore gagnee (l'appli
     l'efface a la premiere action du jour, raccourcis.js) */
  if ((d.kind === 'voeu' || d.kind === 'serie') && self.navigator && self.navigator.setAppBadge) {
    try { await self.navigator.setAppBadge(1); } catch (x) { /* non supporte */ }
  }
  if (seen) {                                      /* on ne double pas : on l'efface tout de suite */
    await new Promise(r => setTimeout(r, 2500));
    const ns = await self.registration.getNotifications({ tag: o.tag });
    ns.forEach(n => n.close());
  }
}

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(showPush(d));
});

/* Clic sur une notification : retour sur l'appli. Rappel du planning : elle
   ouvre le planning, ou lance un Pomodoro sur ce creneau (bouton) ; les
   autres ouvrent leur page (./#home, ./#prog...). Appli fermee : l'adresse
   dit quoi ouvrir (./#plan, ./#focus=cle). */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {};
  const msg = d.justdo ? { type: 'justdo-notif', kind: d.justdo,
    action: e.action || '', key: d.key || '' } : null;
  const to = msg && msg.action === 'pomo' ? './#focus=' + encodeURIComponent(msg.key)
    : d.url || (msg ? './#plan' : './');
  const url = new URL(to, self.registration.scope).href;
  e.waitUntil(appPages().then(async list => {
    const c = list.find(x => x.focused) || list.find(x => x.visibilityState === 'visible') || list[0];
    if (!c) return self.clients.openWindow ? self.clients.openWindow(url) : null;
    if (msg) c.postMessage(msg);
    else if (d.url && c.url !== url && c.navigate) c.navigate(url).catch(() => {});
    return c.focus();
  }));
});

/* fin de sw.js */
