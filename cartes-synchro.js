/* ==========================================================================
   Just do - cartes-synchro.js : les cartes de révision sur tous tes appareils
   Les cartes vivent sur l'appareil (cartes-donnees.js) et tout marche sans
   Internet. Avec un compte, ce fichier les échange avec la fonction fc_synchro
   du serveur (supabase/cartes.sql).

   Un échange : l'appareil dit où il en était (rev) et ce qu'il a changé (les
   lignes marquées env) ; il reçoit ce que les autres ont changé depuis. Le
   serveur enregistre tout l'envoi ou rien, l'appareil toute la réponse ou
   rien. Coupé n'importe où, l'échange suivant reprend sans perdre ni doubler.

   Quand : au lancement, au retour sur l'app, peu après un changement, à la fin
   d'une révision (et de temps en temps pendant), en quittant l'app.

   meta { o, k: 'synchro', rev, jours (de la série, connus du serveur),
          finir (reçu, mais pas encore vérifié : voir finir()) }
   ========================================================================== */
(function () {
  'use strict';

  const D = window.JustDoCartes;
  const B = D.interne;
  const LIGNES = 500, POIDS = 300000;          /* un envoi, au plus (octets) */
  const ADIEU = 50000;                          /* en quittant l'app : 64 Ko au plus */
  const PATIENCE = 45000;                       /* attente d'une réponse */
  const PAUSE = 30000;                          /* entre deux retours sur l'app */
  const PAQUET = ['id', 'ts', 'del', 'cr', 'name', 'subj', 'chap', 'tx', 'ex'];
  const CARTE = ['id', 'ts', 'del', 'cr', 'k', 'n', 'q', 'a', 'tm'].concat(B.ETAT);

  const prend = (x, L) => { const r = {}; L.forEach((k) => { r[k] = x[k]; }); return r; };
  const octets = (x) => new TextEncoder().encode(JSON.stringify(x)).length;
  const cache = () => document.visibilityState === 'hidden';

  /* ---------- L'historique d'une carte, en court ----------
     { "instant en base 36": "note temps jours attente drapeaux" }, et pour une
     réponse annulée { "-instant": 1 }. On ajoute, on ne remplace jamais. */
  function court(logs) {
    const h = {};
    logs.forEach((l) => {
      const i = l.t.toString(36);
      h[i] = [l.r, l.ms, l.j, l.wt, l.f].join(' ');
      if (l.x) h['-' + i] = 1;
    });
    return h;
  }
  const RE_H = /^([1-4]) (\d{1,6}) (\d{1,5}) (\d{1,8}) ([0-7])$/;
  function long(o, c, h) {
    const L = [];
    Object.keys(h || {}).forEach((i) => {
      const m = RE_H.exec(h[i]), t = parseInt(i, 36);
      if (!m || !(t > 0) || t.toString(36) !== i) return;
      L.push({ o: o, id: B.idLog(c.id, t), c: c.id, k: c.k, t: t, r: +m[1], ms: +m[2], j: +m[3],
        wt: +m[4], f: +m[5], x: h['-' + i] ? 1 : 0 });
    });
    return L;
  }

  /* ---------- Ce que l'appareil a changé ----------
     Au plus « lignes » lignes et « place » octets. marques : ce qui est pris,
     avec sa marque du moment. */
  function aEnvoyer(o, lignes, place, jours) {
    const r = { rev: 0, finir: null, opts: null, jours: [], paquets: [], cartes: [], marques: [] };
    return B.tx(B.STORES, 'readonly', (t, stop) => {
      const mt = t.objectStore('meta');
      B.puis(mt.get([o, 'synchro']), stop, (m) => {
        if (m) { r.rev = m.rev; r.finir = m.finir || null; }
        const su = new Set(m ? m.jours : []);
        if (lignes && jours) r.jours = B.joursDe(o).filter((d) => !su.has(d));
      });
      if (!lignes) return;
      B.puis(mt.get([o, 'opts']), stop, (m) => {
        if (!m || !(m.env > 0)) return;
        r.opts = prend(m, ['ts', 'neuves', 'ret', 'plus']);
        r.marques.push(['meta', 'opts', m.env]);
      });
      /* f donne la ligne a envoyer ; plus de place : on s'arrete la */
      const chaque = (s, liste, f, fin) => {
        const q = t.objectStore(s).index('env').openCursor(IDBKeyRange.bound([o, 0], [o, Infinity]));
        B.puis(q, stop, (c) => {
          if (!c) { fin(); return; }
          const x = c.value;
          f(x, (y) => {
            const n = octets(y);
            if (r.marques.length && (r.marques.length >= lignes || n > place)) return;
            place -= n;
            liste.push(y);
            r.marques.push([s, x.id, x.env]);
            c.continue();
          });
        });
      };
      const logs = t.objectStore('logs').index('oc');
      chaque('decks', r.paquets, (x, ok) => ok(prend(x, PAQUET)), () => {
        chaque('cards', r.cartes, (x, ok) => B.puis(logs.getAll([o, x.id]), stop, (L) =>
          ok(Object.assign(prend(x, CARTE), { h: court(L) }))), () => {});
      });
    }).then(() => r);
  }

  /* ---------- L'échange avec le serveur ----------
     Erreurs : 'ligne' (le serveur refuse le contenu : codes 22 et 23 de
     PostgreSQL, ou envoi trop gros), 'complet', 'compte', 'absent' (fonction
     pas installée), 'net' (pas d'Internet), 'panne' (tout le reste). */
  const REFUS = { plein: 'complet', autre_compte: 'compte', not_logged_in: 'compte' };
  function demander(o, r) {
    const A = window.JustDoAuth, stop = new AbortController();
    const fin = setTimeout(() => stop.abort(), PATIENCE);
    const p = { v: 1, pour: o.slice(2), heure: Date.now(), depuis: r.rev };
    if (r.opts) p.opts = r.opts;
    ['jours', 'paquets', 'cartes'].forEach((k) => { if (r[k].length) p[k] = r[k]; });
    return A.fetch(A.url + '/rest/v1/rpc/fc_synchro', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p: p }),
      keepalive: cache(), signal: stop.signal
    }).then((q) => q.json().then((x) => [q, x], (e) => { if (q.ok) throw e; return [q, {}]; })).then((z) => {
      const q = z[0], x = z[1] || {};
      if (q.ok) return x;
      throw B.err(REFUS[x.message] || (q.status === 404 ? 'absent' : q.status === 413 ||
        (q.status === 400 && /^2[23]/.test(x.code)) ? 'ligne' : 'panne'));
    }).catch((e) => {
      throw B.err(stop.signal.aborted ? 'panne' : typeof e.code === 'string' ? e.code : 'net');
    }).finally(() => clearTimeout(fin));
  }

  /* La réponse x à l'envoi r : lignes reçues, marques enlevées et numéro rev,
     ensemble ou pas du tout. Renvoie true si quelque chose a changé ici. */
  function recevoir(o, r, x) {
    const pris = !x.suite;                      /* sinon, le serveur n'a rien gardé de r */
    const M = { decks: new Map(), cards: new Map(), meta: new Map() }, histo = [], jours = new Set();
    const place = (s, id, w) => M[s].set(id, Object.assign(M[s].get(id) || {}, w));
    (x.paquets || []).map(B.proprePaquet).forEach((y) => { if (y) place('decks', y.id, { x: y }); });
    (x.cartes || []).forEach((z) => {
      const y = B.propreCarte(z);
      if (!y) return;
      place('cards', y.id, { x: y });
      histo.push([y.id, long(o, y, z.h)]);
    });
    if (x.opts && x.opts.ts) place('meta', 'opts', { x: B.propreOpts(x.opts) });
    if (pris) r.marques.forEach((m) => place(m[0], m[1], { env: m[2] }));
    let bouge = false;
    B.noterJours(o, x.jours || []);             /* avant : on ne peut qu'en ajouter */
    return B.tx(B.STORES, 'readwrite', (t, stop) => {
      if (D.espace() !== o) throw B.err('compte');
      Object.keys(M).forEach((s) => {
        const st = t.objectStore(s);
        M[s].forEach((w, id) => B.puis(st.get([o, id]), stop, (v) => {
          if (!v && !w.x) return;
          let n = v || w.x;
          if (v && w.x) n = s !== 'meta' ? B.reunies(s, v, w.x) : w.x.ts >= v.ts ? Object.assign({}, v, w.x) : v;
          if (w.x && (!v || Object.keys(w.x).some((k) => k !== 'plus' && n[k] !== v[k]))) bouge = true;
          n = Object.assign(s === 'meta' ? { k: id } : {}, n, { o: o });
          /* changee pendant l'envoi : sa nouvelle marque reste */
          if (!v || v.env === w.env) delete n.env;
          st.put(n);
        }));
      });
      const lg = t.objectStore('logs');
      histo.forEach((z) => {
        if (!z[1].length) return;
        B.puis(lg.index('oc').getAll([o, z[0]]), stop, (V) => {
          const la = new Map(V.map((l) => [l.id, l]));
          z[1].forEach((l) => {
            const v = la.get(l.id), n = Object.assign({}, v, l, { x: (v && v.x) || l.x });
            if (v && ['k', 'r', 'ms', 'j', 'wt', 'f', 'x'].every((k) => v[k] === n[k])) return;
            lg.put(n);
            jours.add(B.dk(l.t));
            bouge = true;
          });
        });
      });
      /* demande en dernier : jours et bouge sont alors connus */
      const mt = t.objectStore('meta');
      B.puis(mt.get([o, 'synchro']), stop, (m) => {
        if ((m ? m.rev : 0) !== r.rev) throw B.err('occupe');       /* un autre onglet est passe */
        const n = { o: o, k: 'synchro', rev: x.rev, jours: Array.from(new Set((m ? m.jours : [])
          .concat(x.jours || [], pris ? r.jours : []))).sort() };
        if (bouge || (m && m.finir)) n.finir = Array.from(new Set(((m && m.finir) || []).concat(Array.from(jours))));
        mt.put(n);
      });
    }).then(() => bouge || !!(x.jours && x.jours.length));
  }
  /* Une fois tout reçu : les paquets à faire revenir, et les jours de série
     gagnés à deux appareils. Noté dans finir jusqu'au bout : si l'app se ferme
     avant, l'échange suivant commence par là. Renvoie true si un paquet revient. */
  function finir(o, jours, rev) {
    let L;
    return D.lire().then((e) => {
      if (e.o !== o) throw B.err('compte');
      return B.ranimer(e).then((x) => { L = x; return B.rattraper(e, jours, Date.now()); });
    }).then(() => B.tx(['meta'], 'readwrite', (t, stop) => {
      const mt = t.objectStore('meta');
      B.puis(mt.get([o, 'synchro']), stop, (m) => {
        /* un autre onglet a reçu une suite : elle reste à vérifier */
        if (!m || !m.finir || m.rev !== rev) return;
        delete m.finir;
        mt.put(m);
      });
    })).then(() => L.length > 0);
  }
  /* Le serveur a perdu des échanges (base restaurée) : on lui redonne tout */
  function toutRenvoyer(o) {
    return B.tx(B.STORES, 'readwrite', (t, stop) => {
      ['decks', 'cards', 'meta'].forEach((s) => {
        const st = t.objectStore(s);
        B.puis(st.getAll(IDBKeyRange.bound([o], [o, []])), stop, (V) => V.forEach((x) => {
          st.put(Object.assign(x, x.k === 'synchro' ? { rev: 0, jours: [] } : { env: B.jeton() }));
        }));
      });
    });
  }
  /* Ligne refusée par le serveur : de côté (marque négative) pour ne pas
     bloquer les autres. Elle repartira à son prochain changement. */
  function refuser(o, m) {
    return B.tx([m[0]], 'readwrite', (t, stop) => {
      const st = t.objectStore(m[0]);
      B.puis(st.get([o, m[1]]), stop, (v) => {
        if (v && v.env === m[2]) st.put(Object.assign(v, { env: -m[2] }));
      });
    });
  }

  /* La personne demande un nouvel essai : les refusées aussi */
  function repecher(o) {
    const L = ['decks', 'cards', 'meta'];
    return B.tx(L, 'readwrite', (t, stop) => L.forEach((s) => {
      const q = t.objectStore(s).index('env').openCursor(IDBKeyRange.bound([o, -Infinity], [o, 0], false, true));
      B.puis(q, stop, (c) => {
        if (!c) return;
        c.update(Object.assign(c.value, { env: B.jeton() }));
        c.continue();
      });
    }));
  }

  let bloque = false;                           /* compte plein : on ne fait que recevoir */
  let revu = false;                             /* finir() est passé depuis l'ouverture */
  let retente = false;                          /* repecher() d'abord */
  async function echanger(o) {
    let lot = bloque ? 0 : LIGNES, jours = true, suite = false, vu = false, recu = false;
    try {
      if (retente) { retente = false; await repecher(o); }
      for (let i = 0; i < 2000; i++) {
        const r = await aEnvoyer(o, suite ? 0 : lot, cache() ? ADIEU : POIDS, jours);
        if (!suite && (r.finir || (vu && !revu))) {
          if (r.finir) recu = true;
          if (await finir(o, r.finir || [], r.rev)) recu = true;
          if (vu) revu = true;
          continue;
        }
        if (vu && !r.marques.length && !r.jours.length) return;
        let x;
        try { x = await demander(o, r); } catch (e) {
          const plein = e.code === 'complet';
          if (!plein && e.code !== 'ligne') throw e;
          /* les jours de la série, ou une ligne ? */
          if (!plein && r.jours.length) { jours = false; continue; }
          if (!r.marques.length) throw e;
          /* une seule ligne refuse tout l'envoi : on coupe en deux, pour
             garder ce qui passe */
          lot = Math.ceil(r.marques.length / 2);
          if (r.marques.length === 1) {
            if (plein) { bloque = true; lot = 0; } else await refuser(o, r.marques[0]);
          }
          continue;
        }
        if (x.horloge) throw B.err('horloge');
        if (x.recommence) { await toutRenvoyer(o); continue; }
        if (await recevoir(o, r, x)) recu = true;
        suite = !!x.suite;
        if (!suite) { vu = true; lot = Math.min(LIGNES, lot * 2); }
      }
    } finally {
      if (recu) B.relire(o);
    }
  }
  /* un seul onglet à la fois */
  const verrou = (f) => (navigator.locks && navigator.locks.request
    ? navigator.locks.request('justdo-cartes', { ifAvailable: true }, (v) => {
      if (!v) throw B.err('occupe');
      return f();
    }) : f());
  /* ce qui reste à envoyer, ce qui a été refusé */
  function combien(o) {
    const q = [], somme = (i) => q[i].result + q[i + 2].result;
    return B.tx(['decks', 'cards'], 'readonly', (t) => {
      ['decks', 'cards'].forEach((s) => {
        const ix = t.objectStore(s).index('env');
        q.push(ix.count(IDBKeyRange.bound([o, 0], [o, Infinity])),
          ix.count(IDBKeyRange.bound([o, -Infinity], [o, 0], false, true)));
      });
    }).then(() => [somme(0), somme(1)]);
  }

  /* ---------- Quand ---------- */
  /* s : '' (rien a dire), 'cours' (ou sur le point de), 'ok', 'net', 'panne',
     'horloge', 'complet', 'appareil' ; n : lignes en attente ; refus : lignes
     refusees ; vu : un premier echange est termine, bien ou mal */
  let etat = { s: '', n: 0, refus: 0, vu: false };
  let pret = false, absent = false, sale = false, encore = false, encours = null;
  let pose = null, quand = 0, dernier = -1e9, heure = 0, essais = 0, ecrits = 0;
  const noter = (x, fini) => {
    etat = Object.assign({}, etat, x);
    document.dispatchEvent(new CustomEvent('justdo:cartes-synchro', { detail: { fini: !!fini } }));
  };
  const compte = () => { const u = window.JustDoAuth && window.JustDoAuth.user(); return u ? 'u:' + u.id : ''; };
  const enRevision = () => !!document.querySelector('dialog.fc-rev[open]');

  function bientot(ms) {
    const q = performance.now() + ms;
    if (pose && quand <= q) return;
    clearTimeout(pose);
    quand = q;
    pose = setTimeout(() => { pose = null; lancer(); }, ms);
  }
  function lancer() {
    const o = compte();
    if (!pret || absent || !o) return Promise.resolve();
    if (encours) { encore = true; return encours; }
    clearTimeout(pose);
    pose = null;
    sale = false;
    dernier = performance.now();
    heure = Date.now();
    noter({ s: 'cours' });
    encours = verrou(() => echanger(o)).then(() => 'ok', (e) => (e && e.code) || 'panne').then((s) => {
      const k = ecrits;
      return combien(o).catch(() => [0, 0]).then((n) => {
        encours = null;
        bilan(s, n[0], n[1], k === ecrits);
        if (encore) { encore = false; bientot(300); }
      });
    });
    return encours;
  }
  /* calme : rien n'a ete ecrit pendant qu'on comptait */
  function bilan(s, n, refus, calme) {
    const x = { n: n, refus: refus, s: s, vu: etat.vu || s !== 'occupe' };
    if (s === 'ok') {
      essais = 0;
      if (bloque && n) x.s = 'complet';
      else if (n || !calme) { x.s = 'cours'; sale = true; bientot(1500); }
      else { sale = false; clearTimeout(pose); pose = null; }
    } else {
      sale = true;
      if (s === 'absent') { absent = true; x.s = ''; }
      else if (s === 'expired') x.s = '';
      else if (s === 'compte') { x.s = ''; bientot(5000); }
      else if (s === 'occupe') { x.s = etat.vu ? 'ok' : ''; bientot(4000); }
      else if (s === 'plein' || s === 'stockage') x.s = 'appareil';
      else if (s !== 'horloge') {
        x.s = s === 'net' ? 'net' : 'panne';
        /* hors ligne : le retour d'Internet relance */
        if (navigator.onLine !== false) bientot([15, 30, 60, 120, 300][Math.min(essais++, 4)] * 1000);
      }
    }
    noter(x, true);
  }
  /* de retour sur l'app : ce que les autres appareils ont fait entre-temps.
     Revenue avant la fin de la pause, la personne l'aura a la fin. Deux
     mesures du temps passe : une horloge s'arrete quand l'appareil dort,
     l'autre peut etre reglee entre-temps. */
  const retour = () => {
    if (cache()) return;
    const reste = PAUSE - Math.max(performance.now() - dernier, Math.abs(Date.now() - heure));
    if (sale || reste <= 0) lancer(); else bientot(reste);
  };

  document.addEventListener('justdo:synced', () => { pret = true; lancer(); });
  D.apresEcrit(() => {
    ecrits++;
    sale = true;
    if (etat.s === 'ok') noter({ s: 'cours' });
    bientot(enRevision() ? 20000 : 1500);
  });
  document.addEventListener('visibilitychange', () => { if (!cache()) retour(); else if (sale) lancer(); });
  window.addEventListener('focus', retour);
  window.addEventListener('online', () => { essais = 0; lancer(); });
  document.addEventListener('close', (e) => {
    if (sale && e.target.classList && e.target.classList.contains('fc-rev')) bientot(300);
  }, true);
  /* demande par la personne : on reessaie tout */
  function maintenant() {
    bloque = absent = false;
    retente = true;
    essais = 0;
    return lancer();
  }
  /* « Synchroniser maintenant » (compte.js) : les cartes aussi */
  document.addEventListener('click', (e) => { if (e.target.closest('#acc-sync')) maintenant(); });

  window.JustDoCartesSynchro = {
    /* pour l'écran des cartes : null sans compte */
    etat: () => (compte() ? etat : null),
    ouvrir: retour, maintenant: maintenant
  };
})();
