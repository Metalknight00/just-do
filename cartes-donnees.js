/* ==========================================================================
   Just do - cartes-donnees.js : paquets, cartes et historique
   Base IndexedDB « justdo-cartes », à part du reste de l'app. L'échange avec
   le compte est dans cartes-synchro.js. Seuls les jours validés pour la série
   sont dans localStorage : serie.js les lit dès l'ouverture.

   Chaque ligne porte son espace o : 'u:<compte>' ou 'local' (sans compte).
   Toute lecture ou écriture se fait dans l'espace en cours ; si le compte
   change entre-temps, l'écriture est refusée.

   decks { o, id, cr, ts, del, name, subj, chap,
           tx, ex (contrôle relié, planning.js) }
   cards { o, id, cr, ts, del, k (paquet), q, a, n (ordre),
           tm, st, step, s, d, due, last, reps, laps }   voir cartes-memoire.js
   logs  { o, id, c (carte), k (paquet), t, r (1 à 4), ms (temps de réponse),
           j (jours avant la suite), wt (ms si moins d'un jour), x (1 : annulée),
           f (1 : carte nouvelle, + 2 : vue en avance, + 4 : pendant un Pomodoro) ;
           sur l'appareil où elle est née : vus, av (état avant), s, d (après) }
   meta  { o, k: 'opts', ts, neuves, ret, plus }, { o, k: 'synchro', ... }

   Une ligne a deux parties, chacune avec sa date : ts pour le texte, tm pour
   ce qui est appris (tx pour le contrôle d'un paquet). Entre deux versions
   d'une ligne, la plus récente gagne, partie par partie.
   del = date de suppression : la ligne reste, pour pouvoir annuler et pour
   prévenir les autres appareils.
   env = changée ici, à envoyer au compte. Sa valeur est nouvelle à chaque
   changement : la synchro n'enlève la marque que si rien n'a bougé depuis.
   ========================================================================== */
(function () {
  'use strict';

  const F = window.JustDoFSRS;
  const BASE = 'justdo-cartes';
  const STORES = ['decks', 'cards', 'logs', 'meta'];
  const Q_MAX = 2000, A_MAX = 10000, NOM_MAX = 80;
  const IMPORT_MAX = 20000;                    /* cartes par import */
  const TEXTE_MAX = 8 * 1024 * 1024;
  const DEF = { neuves: 20, ret: 0.9 };
  const ETAT = ['st', 'step', 's', 'd', 'due', 'last', 'reps', 'laps'];
  const RE_ID = /^[a-z]_[a-z0-9]{6,40}$/;
  const RE_EX = /^ex_\w{1,40}$/;
  const RE_JOUR = /^\d{4}-\d{2}-\d{2}$/;
  /* la date de chaque partie d'une ligne, et ses champs */
  const PARTIES = {
    decks: { ts: ['del', 'name', 'subj', 'chap'], tx: ['ex'] },
    cards: { ts: ['del', 'k', 'n', 'q', 'a'], tm: ETAT }
  };

  const err = (code) => { const e = new Error(code); e.code = code; return e; };
  const uid = (p) => {
    const a = new Uint32Array(3);
    crypto.getRandomValues(a);
    return p + '_' + Array.from(a, (x) => x.toString(36).padStart(7, '0')).join('');
  };
  /* une réponse, c'est une carte et un instant : même nom sur tous les appareils */
  const idLog = (c, t) => 'h_' + c.slice(2).slice(-30) + t.toString(36);
  const drapeaux = (av, t, pomo) => (av.st ? 0 : 1) +
    (av.st === F.REVISION && F.jour(av.due) > F.jour(t) ? 2 : 0) + (pomo ? 4 : 0);
  /* jamais deux fois la meme valeur dans cet onglet, au hasard d'un onglet a
     l'autre */
  let jetons = 0;
  const jeton = () => (jetons = Math.max(Date.now() + Math.random(), jetons + 0.001));
  function espace() {
    let u = null;
    try { u = window.JustDoAuth && window.JustDoAuth.user(); } catch (e) { /* */ }
    return u && u.id ? 'u:' + u.id : 'local';
  }

  /* ---------- IndexedDB ---------- */
  let base = null;
  function db() {
    if (base) return base;
    base = new Promise((ok, ko) => {
      if (!window.indexedDB) { ko(err('stockage')); return; }
      let r;
      try { r = indexedDB.open(BASE, 2); } catch (e) { ko(err('stockage')); return; }
      r.onupgradeneeded = (ev) => {
        const d = r.result, t = r.transaction;
        if (!ev.oldVersion) {
          d.createObjectStore('decks', { keyPath: ['o', 'id'] });
          d.createObjectStore('cards', { keyPath: ['o', 'id'] });
          const l = d.createObjectStore('logs', { keyPath: ['o', 'id'] });
          l.createIndex('ot', ['o', 't']);
          l.createIndex('oc', ['o', 'c']);
          d.createObjectStore('meta', { keyPath: ['o', 'k'] });
        }
        /* seules les lignes a envoyer sont dans cet index */
        ['decks', 'cards', 'meta'].forEach((s) => t.objectStore(s).createIndex('env', ['o', 'env']));
        if (ev.oldVersion === 1) reprendre(t);
      };
      r.onsuccess = () => {
        const d = r.result;
        const fin = () => { base = null; };
        d.onversionchange = () => { d.close(); fin(); };
        d.onclose = fin;
        ok(d);
      };
      r.onerror = () => ko(err('stockage'));
    });
    base.catch(() => { base = null; });
    return base;
  }
  /* Cartes d'avant la synchro : une seule date par ligne, historique numerote
     au hasard, rien d'envoye */
  function reprendre(t) {
    const chaque = (s, f) => {
      t.objectStore(s).openCursor().onsuccess = (ev) => {
        const c = ev.target.result;
        if (!c) return;
        f(c.value, c);
        c.continue();
      };
    };
    chaque('decks', (x, c) => c.update(Object.assign(x, { tx: x.ts, env: jeton() })));
    chaque('cards', (x, c) => c.update(Object.assign(x, { tm: x.ts, env: jeton() })));
    chaque('meta', (x, c) => c.update(Object.assign(x, { ts: 1, env: jeton() })));
    chaque('logs', (x, c) => {
      const id = idLog(x.c, x.t);
      if (x.id === id) return;
      c.delete();
      const n = Object.assign({}, x, { id: id, f: drapeaux(x.av, x.t, x.p) });
      delete n.p;
      t.objectStore('logs').put(n);
    });
  }
  const erreur = (e) => (typeof e.code === 'string' ? e
    : err(e.name === 'QuotaExceededError' ? 'plein' : 'stockage'));
  /* fn(tx, stop) lance ses requetes ; tout est ecrit, ou rien */
  function tx(stores, mode, fn) {
    return db().then((d) => new Promise((ok, ko) => {
      let t, res, pb = null;
      try { t = d.transaction(stores, mode); } catch (e) { base = null; ko(err('stockage')); return; }
      t.oncomplete = () => ok(typeof res === 'function' ? res() : res);
      t.onabort = () => ko(pb || erreur(t.error || {}));
      const stop = (e) => { pb = erreur(e); try { t.abort(); } catch (x) { /* deja fini */ } };
      try { res = fn(t, stop); } catch (e) { stop(e); }
    }));
  }
  /* suite d'une requete : une erreur dedans annule toute la transaction */
  const puis = (r, stop, f) => {
    r.onsuccess = () => { try { f(r.result); } catch (e) { stop(e); } };
  };
  const de = (o) => IDBKeyRange.bound([o], [o, []]);
  const tout = (t, s, o) => t.objectStore(s).getAll(de(o));

  /* ecoute : la base a change sans que cet ecran le sache (autre onglet,
     synchro), il la relit. ecrits : la personne vient de changer quelque
     chose ici (cartes-synchro.js). */
  let canal = null;
  const ecoute = [], ecrits = [];
  const relire = (o) => { if (o === espace()) ecoute.forEach((f) => f()); };
  try {
    canal = new BroadcastChannel(BASE);
    canal.onmessage = (m) => relire(m.data);
  } catch (e) { /* vieux navigateur */ }
  const prevenir = (o) => { try { if (canal) canal.postMessage(o); } catch (e) { /* */ } };
  const ecrit = (o) => { prevenir(o); ecrits.forEach((f) => f(o)); };

  /* ---------- Nettoyage de ce qui vient d'un fichier ---------- */
  /* saute les caracteres de controle, garde retours a la ligne et tabulations.
     Un emoji s'ecrit avec deux codes : une moitie seule serait refusee par le
     serveur. */
  const texte = (v) => String(v == null ? '' : v).replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ufeff]/g, '')
    .replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]/g, (x) => (x.length > 1 ? x : '')).trim();
  const coupe = (v, n) => texte(texte(v).slice(0, n));
  const nombre = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const entier = (v, max) => Math.min(max, Math.max(0, Math.round(nombre(v, 0))));
  const date = (v) => (typeof v === 'number' && v > 0 && v < 8.64e15 ? Math.floor(v) : 0);
  /* date d'une partie ; ligne d'avant la synchro : celle de la ligne */
  const datePartie = (x, d) => date(x[d] === undefined ? x.ts : x[d]);
  const objet = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

  function proprePaquet(x) {
    if (!objet(x) || !RE_ID.test(x.id)) return null;
    const name = coupe(x.name, NOM_MAX);
    if (!name) return null;
    return { id: x.id, cr: date(x.cr), ts: date(x.ts), del: date(x.del), name: name,
      subj: coupe(x.subj, 60), chap: coupe(x.chap, 60), tx: datePartie(x, 'tx'),
      ex: RE_EX.test(x.ex) ? x.ex : '' };
  }
  const NEUF = { st: 0, step: 0, s: 0, d: 0, due: 0, last: 0, reps: 0, laps: 0 };
  /* etat FSRS lisible, sinon null */
  function propreEtat(x) {
    if (!objet(x)) return null;
    if (x.st === 0) return Object.assign({}, NEUF);
    if (![1, 2, 3].includes(x.st) || !(nombre(x.s, 0) > 0) || !(nombre(x.d, 0) >= 1) ||
        x.d > 10 || !date(x.due) || !date(x.last)) return null;
    return { st: x.st, step: x.step === 1 ? 1 : 0, s: x.s, d: x.d, due: date(x.due), last: date(x.last),
      reps: Math.max(1, entier(x.reps, 1e9)), laps: entier(x.laps, 1e9) };
  }
  function propreCarte(x) {
    if (!objet(x) || !RE_ID.test(x.id) || !RE_ID.test(x.k)) return null;
    const q = texte(x.q), a = texte(x.a);
    if (!q || !a || q.length > Q_MAX || a.length > A_MAX) return null;
    return Object.assign({ id: x.id, cr: date(x.cr), ts: date(x.ts), del: date(x.del), k: x.k,
      q: q, a: a, n: entier(x.n, 1e9), tm: datePartie(x, 'tm') }, propreEtat(x) || NEUF);
  }
  function propreLog(x) {
    if (!objet(x) || !RE_ID.test(x.c) || !RE_ID.test(x.k) ||
        !date(x.t) || ![1, 2, 3, 4].includes(x.r)) return null;
    const av = propreEtat(x.av), t = date(x.t);
    const f = [0, 1, 2, 3, 4, 5, 6, 7].includes(x.f) ? x.f : av ? drapeaux(av, t, x.p) : -1;
    if (f < 0) return null;
    return Object.assign({ id: idLog(x.c, t), c: x.c, k: x.k, t: t, r: x.r, ms: entier(x.ms, 600000),
      j: entier(x.j, 99999), wt: entier(x.wt, 864e5), f: f, x: x.x ? 1 : 0 },
    av ? { vus: entier(x.vus, 1e6), av: av, s: nombre(x.s, 0), d: nombre(x.d, 0) } : null);
  }
  /* ts : 0 si personne n'a encore rien choisi */
  function propreOpts(x) {
    const o = objet(x) ? x : { ts: 0 };
    const p = objet(o.plus) ? o.plus : {};
    return { ts: o.ts === undefined ? 1 : date(o.ts), neuves: entier(nombre(o.neuves, DEF.neuves), 200),
      ret: Math.min(0.97, Math.max(0.7, nombre(o.ret, DEF.ret))),
      plus: { j: entier(p.j, 1e9), n: entier(p.n, 1e9) } };
  }

  /* ---------- Lire un espace ----------
     e = { o, decks: Map, cards: Map, opts, serie (voir plus bas),
           jour: { j, neuves, n, ok, ms, par: paquet -> { neuves, avance } } }
     avance : cartes vues avant leur date, pour un contrôle */
  function bilanJour(logs, j) {
    const b = { j: j, neuves: 0, n: 0, ok: 0, ms: 0, par: new Map() };
    logs.forEach((l) => { if (!l.x) compter(b, l, 1); });
    return b;
  }
  function compter(b, l, s) {
    if (F.jour(l.t) !== b.j) return;
    const p = b.par.get(l.k) || { neuves: 0, avance: 0 };
    b.par.set(l.k, p);
    b.n += s;
    if (l.r > 1) b.ok += s;
    b.ms += s * Math.min(l.ms, 60000);
    if (l.f & 1) {
      b.neuves += s;
      p.neuves += s;
    } else if (l.f & 2) p.avance += s;
  }
  const jourDe = (e, t) => (e.jour.j === F.jour(t) ? e.jour : bilanJour([], F.jour(t)));
  function debutJour(t) {
    const d = new Date(t - F.BASCULE);
    d.setHours(0, 0, 0, 0);
    d.setHours(F.BASCULE / 3600000);
    return d.getTime();
  }
  function lire() {
    const o = espace(), t0 = Date.now();
    let a, b, c, m;
    return tx(STORES, 'readonly', (t) => {
      a = tout(t, 'decks', o);
      b = tout(t, 'cards', o);
      c = t.objectStore('logs').index('ot').getAll(
        IDBKeyRange.bound([o, Math.min(debutJour(t0), minuit(t0))], [o, []]));
      m = t.objectStore('meta').get([o, 'opts']);
    }).then(() => {
      if (espace() !== o) throw err('compte');
      return { o: o, decks: new Map(a.result.map((x) => [x.id, x])),
        cards: new Map(b.result.map((x) => [x.id, x])), opts: propreOpts(m.result),
        jour: bilanJour(c.result, F.jour(t0)), serie: tempsDe(c.result, dk(t0)) };
    });
  }
  function garde(e) { if (e.o !== espace()) throw err('compte'); }
  const attendre = (f) => { try { return f(); } catch (x) { return Promise.reject(x); } };

  /* ---------- Ecrire ---------- */
  /* date d'un changement : toujours apres la precedente, meme si l'horloge
     de l'appareil a recule */
  const apres = (d) => Math.max(Date.now(), (d || 0) + 1);
  /* demande au navigateur de ne pas effacer la base s'il manque de place */
  let demande = false;
  function garderBase() {
    if (demande) return;
    demande = true;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }
    catch (e) { /* */ }
  }
  /* Change des lignes. M : identifiant -> f(v), v etant la ligne telle qu'elle
     est dans la base a cet instant : la synchro ou un autre onglet a pu la
     changer depuis la lecture. f renvoie la nouvelle, ou null : pas touche.
     neuves : lignes a ajouter. */
  function changer(e, store, M, neuves) {
    return attendre(() => {
      garde(e);
      const out = [];
      return tx([store], 'readwrite', (t, stop) => {
        const s = t.objectStore(store);
        const poser = (x) => {
          const n = Object.assign({}, x, { o: e.o, env: jeton() });
          s.put(n);
          out.push(n);
        };
        (neuves || []).forEach(poser);
        M.forEach((f, id) => puis(s.get([e.o, id]), stop, (v) => {
          const n = f(v);
          if (n) poser(n);
        }));
      }).then(() => {
        out.forEach((x) => e[store].set(x.id, x));
        ecrit(e.o);
        return out;
      });
    });
  }
  const une = (e, store, id, f) => changer(e, store, new Map([[id, f]])).then((L) => L[0]);
  function paquet(e, x) {
    const id = x.id || uid('d');
    garderBase();
    return une(e, 'decks', id, (v) => {
      if (x.id && !v) throw err('absent');
      const p = proprePaquet(Object.assign({ id: id, cr: Date.now(), tx: 0 }, v, x,
        { id: id, del: 0, ts: apres(v && v.ts) }));
      if (!p) throw err('vide');
      if (p.ex !== (v ? v.ex : '')) p.tx = apres(p.tx);
      return p;
    });
  }
  /* les paquets ids, et eux seuls, sont relies au contrôle ex */
  function relier(e, ex, ids) {
    const M = new Map();
    const voulu = (p) => (ids.includes(p.id) ? ex : p.ex === ex ? '' : p.ex);
    e.decks.forEach((p) => {
      if (!p.del && voulu(p) !== p.ex) {
        M.set(p.id, (v) => (!v || voulu(v) === v.ex ? null
          : Object.assign({}, v, { ex: voulu(v), tx: apres(v.tx) })));
      }
    });
    return M.size ? changer(e, 'decks', M) : Promise.resolve([]);
  }
  /* M : paquet -> son theme (cartes-themes.js). Le reste du paquet ne bouge pas. */
  function ranger(e, M) {
    return changer(e, 'decks', new Map(Array.from(M, ([id, s]) => [id, (v) => (!v || v.del || v.subj === coupe(s, 60) ? null
      : Object.assign({}, v, { subj: coupe(s, 60), ts: apres(v.ts) }))])));
  }
  /* texte d'une carte, sans toucher a ce qu'elle a appris ; supprimee ailleurs
     entre-temps, elle revient */
  const corrigee = (x) => (v) => {
    const n = v && propreCarte(Object.assign({}, v, x, { del: 0, ts: apres(v.ts) }));
    if (!n) throw err(v ? 'vide' : 'absent');
    return n;
  };
  const corriger = (e, id, q, a) => une(e, 'cards', id, corrigee({ q: q, a: a }));
  function supprimer(e, store, id, on) {
    /* la suppression d'un paquet vient apres ses cartes : voir ranimer() */
    let fin = 0;
    if (on && store === 'decks') e.cards.forEach((c) => { if (c.k === id && c.ts > fin) fin = c.ts; });
    return une(e, store, id, (v) => {
      if (!v) throw err('absent');
      return Object.assign({}, v, { del: on ? Date.now() : 0, ts: Math.max(fin, apres(v.ts)) });
    });
  }
  /* Paquet supprime sur un appareil, alors qu'une carte y a ete ajoutee ou
     corrigee plus tard sur un autre : il revient, sinon elle serait perdue
     sans que personne le voie. Tous les appareils arrivent au meme resultat. */
  function ranimer(e) {
    const max = new Map();
    e.cards.forEach((c) => {
      const p = c.del ? null : e.decks.get(c.k);
      if (p && p.del && c.ts > Math.max(p.ts, max.get(p.id) || 0)) max.set(p.id, c.ts);
    });
    if (!max.size) return Promise.resolve([]);
    return changer(e, 'decks', new Map(Array.from(max, ([id, ts]) => [id, (v) => (v && v.del && ts > v.ts
      ? Object.assign({}, v, { del: 0, ts: ts }) : null)])));
  }
  /* L : [{ q, a }], maj : [{ id, a }] (reponse remplacee), en une fois */
  function ajouter(e, k, L, maj) {
    return attendre(() => {
      garde(e);
      const p = e.decks.get(k);
      if (!p || p.del) throw err('absent');
      const now = Date.now();
      let n = 0;
      e.cards.forEach((c) => { if (c.n > n) n = c.n; });
      garderBase();
      return changer(e, 'cards', new Map((maj || []).map((m) => [m.id, corrigee({ a: m.a })])),
        L.map((x) => propreCarte(Object.assign({}, NEUF, { id: uid('c'), k: k, q: x.q, a: x.a,
          n: ++n, cr: now, ts: now, tm: 0 }))).filter(Boolean));
    });
  }
  function options(e, o) {
    return attendre(() => {
      garde(e);
      let n;
      return tx(['meta'], 'readwrite', (t, stop) => {
        const s = t.objectStore('meta');
        puis(s.get([e.o, 'opts']), stop, (v) => {
          n = Object.assign(propreOpts(Object.assign({}, v || e.opts, o)), { ts: apres(v && v.ts) });
          s.put(Object.assign({ o: e.o, k: 'opts', env: jeton() }, n));
        });
      }).then(() => { e.opts = n; ecrit(e.o); });
    });
  }

  /* ---------- Reviser ---------- */
  const visible = (e, c) => { const p = e.decks.get(c.k); return !c.del && !!p && !p.del; };
  function resteNeuves(e, t) {
    const d = jourDe(e, t);
    return Math.max(0, e.opts.neuves + (e.opts.plus.j === d.j ? e.opts.plus.n : 0) - d.neuves);
  }
  /* n nouvelles de plus aujourd'hui, meme si un contrôle a deja fait
     depasser la limite du jour */
  function encore(e, n, t) {
    const d = jourDe(e, t);
    return options(e, { plus: { j: d.j,
      n: Math.max(0, d.neuves + resteNeuves(e, t) + n - e.opts.neuves) } });
  }
  /* Contrôles relies (cartes-etudes.js) : ce qu'il faut voir aujourd'hui pour
     eux, le plus proche d'abord. [{ k: Set de paquets, proche (derniers jours),
     neuves (a voir aujourd'hui), avance: [cartes a revoir avant leur date] }] */
  let viser = () => [];
  /* k : un paquet, une liste de paquets, ou rien pour tout */
  const dans = (k) => (!k ? () => true : Array.isArray(k) ? (x) => k.includes(x) : (x) => x === k);
  /* Nouvelles a montrer aujourd'hui dans les paquets ids. La limite du jour
     vaut pour tout. Les contrôles passent d'abord et peuvent la depasser :
     toutes leurs cartes doivent etre vues avant. */
  function neuvesDe(e, t, ob, par, ids) {
    let stock = 0, besoin = 0, tous = 0;
    ids.forEach((id) => { stock += par.get(id).stock; });
    ob.forEach((x) => {
      let s = 0;
      ids.forEach((id) => { if (x.k.has(id)) s += par.get(id).stock; });
      besoin += Math.min(s, x.neuves);
      tous += x.neuves;
    });
    return Math.max(besoin, Math.min(stock, Math.max(0, resteNeuves(e, t) - (tous - besoin))));
  }
  /* par paquet, et en tout pour k : { rev, neuves (possibles aujourd'hui), stock, n } ;
     de(ids) : le meme total pour ces paquets-la */
  function comptes(e, t, k) {
    const vide = () => ({ rev: 0, neuves: 0, stock: 0, n: 0 });
    const o = { tout: vide(), par: new Map() };
    e.decks.forEach((p) => { if (!p.del) o.par.set(p.id, vide()); });
    e.cards.forEach((c) => {
      const p = o.par.get(c.k);
      if (!p || c.del) return;
      p.n++;
      if (!c.st) p.stock++;
      /* en cours d'apprentissage : comptee meme si elle attend encore 10 min */
      else if (F.due(c, t) || c.st !== F.REVISION) p.rev++;
    });
    const ob = viser(e, t);
    ob.forEach((x) => x.avance.forEach((id) => { o.par.get(e.cards.get(id).k).rev++; }));
    o.par.forEach((p, id) => { p.neuves = neuvesDe(e, t, ob, o.par, [id]); });
    o.de = (ids) => {
      const s = vide();
      ids.forEach((id) => ['rev', 'stock', 'n'].forEach((x) => { s[x] += o.par.get(id)[x]; }));
      s.neuves = neuvesDe(e, t, ob, o.par, ids);
      return s;
    };
    o.tout = o.de(Array.from(o.par.keys()).filter(dans(k)));
    return o;
  }
  /* La carte suivante, ou null. Dans l'ordre : celles en cours
     d'apprentissage dont l'attente est finie ; tout ce qu'il faut pour un
     contrôle tout proche ; celles a revoir (la plus pres d'etre oubliee
     d'abord) ; les nouvelles ; puis celles en cours qui attendent encore : on
     ne fait pas patienter devant un ecran vide. */
  const AVANCE = 20 * 60000;
  function suivante(e, k, t) {
    const la = dans(k), ob = viser(e, t), pres = new Set();
    ob.forEach((x) => { if (x.proche) x.k.forEach((id) => pres.add(id)); });
    const rev = [null, null], rMin = [2, 2], neuves = new Map();
    const avant = (a, b) => !b || a.n < b.n || (a.n === b.n && a.id < b.id);
    let cours = null, attend = null;
    e.cards.forEach((c) => {
      if (!la(c.k) || !visible(e, c)) return;
      if (!c.st) {
        if (avant(c, neuves.get(c.k))) neuves.set(c.k, c);
      } else if (c.st === F.REVISION) {
        if (!F.due(c, t)) return;
        const r = F.chances(c, t), i = pres.has(c.k) ? 0 : 1;
        if (r < rMin[i]) { rMin[i] = r; rev[i] = c; }
      } else if (c.due <= t) {
        if (!cours || c.due < cours.due) cours = c;
      } else if (c.due <= t + AVANCE && (!attend || c.due < attend.due)) attend = c;
    });
    const premiere = (ok) => {
      let b = null;
      neuves.forEach((c, id) => { if (ok(id) && avant(c, b)) b = c; });
      return b;
    };
    const neuvePour = (proche) => ob.reduce((c, x) => c || (x.proche === proche && x.neuves > 0
      ? premiere((id) => x.k.has(id)) : null), null);
    const avancee = () => ob.reduce((c, x) => c || x.avance.map((id) => e.cards.get(id))
      .find((y) => la(y.k)) || null, null);
    return cours || rev[0] || neuvePour(true) || avancee() || rev[1] || neuvePour(false) ||
      (neuves.size && comptes(e, t, k).tout.neuves > 0 ? premiere(() => true) : null) || attend;
  }
  const reglage = (e) => ({ ret: e.opts.ret });
  const apercu = (e, c, t) => [1, 2, 3, 4].map((g) => F.noter(c, g, t, reglage(e)));

  /* Une reponse : la carte et sa ligne d'historique, ensemble ou pas du tout.
     pomo : un Pomodoro tournait, ce temps est deja compte par lui */
  function repondre(e, id, g, t, ms, pomo) {
    return attendre(() => {
      garde(e);
      const c = e.cards.get(id);
      if (!c) throw err('absent');
      const r = F.noter(c, g, t, reglage(e));
      const av = {};
      ETAT.forEach((k) => { av[k] = c[k]; });
      const l = { o: e.o, id: idLog(id, t), c: id, k: c.k, t: t, r: g,
        ms: Math.max(0, Math.min(600000, Math.round(ms || 0))), j: r.j, wt: r.ms,
        f: drapeaux(av, t, pomo), x: 0, vus: r.vus, av: av, s: r.etat.s, d: r.etat.d };
      let n;
      return tx(['cards', 'logs'], 'readwrite', (tr, stop) => {
        const s = tr.objectStore('cards');
        puis(s.get([e.o, id]), stop, (v) => {
          /* deja revue ailleurs (autre onglet, autre appareil) : on ne l'ecrase pas */
          if (!v || v.tm !== c.tm || v.del) throw err('conflit');
          n = Object.assign({}, v, r.etat, { tm: Math.max(t, v.tm + 1), env: jeton() });
          s.put(n);
          tr.objectStore('logs').put(l);
        });
      }).then(() => {
        e.cards.set(id, n);
        e.jour = jourDe(e, t);
        compter(e.jour, l, 1);
        chronometrer(e, l, 1);
        validerJour(e, t);
        ecrit(e.o);
        return l;
      });
    });
  }
  /* Annuler une reponse : la carte redevient comme avant ; la ligne reste
     dans l'historique, marquee annulee */
  function annuler(e, l) {
    return attendre(() => {
      garde(e);
      const c = e.cards.get(l.c);
      if (!c) throw err('absent');
      let n;
      return tx(['cards', 'logs'], 'readwrite', (tr, stop) => {
        const s = tr.objectStore('cards');
        puis(s.get([e.o, c.id]), stop, (v) => {
          if (!v || v.tm !== c.tm || v.last !== l.t) throw err('conflit');
          n = Object.assign({}, v, l.av, { tm: apres(v.tm), env: jeton() });
          s.put(n);
          tr.objectStore('logs').put(Object.assign({}, l, { x: 1 }));
        });
      }).then(() => {
        e.cards.set(c.id, n);
        compter(e.jour, l, -1);
        chronometrer(e, l, -1);
        ecrit(e.o);
        return n;
      });
    });
  }
  function historique(e, id) {
    let r;
    return attendre(() => {
      garde(e);
      return tx(['logs'], 'readonly', (t) => {
        r = t.objectStore('logs').index('oc').getAll([e.o, id]);
      });
    }).then(() => r.result.sort((a, b) => a.t - b.t));
  }

  /* ---------- La série (serie.js) ----------
     Un jour compte avec 5 minutes de révision, ou quand tout ce qui était
     prévu est fait en 2 minutes au moins. 60 secondes au plus par carte et par
     jour : la montrer dix fois ne rapporte rien. Le temps passé pendant un
     Pomodoro n'est pas compté (il l'est déjà par lui), ni celui d'une réponse
     annulée. Le jour change à minuit, comme pour le reste de la série.
     Une fois validé, un jour le reste. Aucun point : rangs.js n'en sait rien. */
  const K_JOURS = 'jd-cartes-jours';           /* { marque du compte: [jours] } */
  const PAR_CARTE = 60000, SEANCE = 5 * 60000, TOUT_FAIT = 2 * 60000;
  const p2 = (n) => String(n).padStart(2, '0');
  function dk(t) {
    const d = new Date(t);
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  }
  function minuit(t) { return new Date(t).setHours(0, 0, 0, 0); }
  /* e.serie = { d (jour), par: carte -> temps } */
  function tempsDe(logs, d) {
    const e = { serie: { d: d, par: new Map() } };
    logs.forEach((l) => { if (dk(l.t) === d) chronometrer(e, l, 1); });
    return e.serie;
  }
  function chronometrer(e, l, s) {
    if (l.x || l.f & 4) return;
    const d = dk(l.t);
    if (e.serie.d !== d) {
      if (s < 0) return;
      e.serie = { d: d, par: new Map() };
    }
    e.serie.par.set(l.c, (e.serie.par.get(l.c) || 0) + s * l.ms);
  }
  function cumul(s) {
    let n = 0;
    s.par.forEach((ms) => { n += Math.min(ms, PAR_CARTE); });
    return n;
  }
  const tempsSerie = (e, t) => (e.serie.d === dk(t) ? cumul(e.serie) : 0);
  function lireJours() {
    try {
      const x = JSON.parse(localStorage.getItem(K_JOURS));
      return objet(x) ? x : {};
    } catch (e) { return {}; }
  }
  const propresJours = (L) => Array.from(new Set((Array.isArray(L) ? L : [])
    .filter((d) => RE_JOUR.test(d) && dk(new Date(d + 'T12:00:00').getTime()) === d))).sort();
  const joursDe = (o) => propresJours(lireJours()[marque(o)]);
  /* L ajoutes a l'espace o ; L = null : on les oublie */
  function noterJours(o, L) {
    const x = lireJours(), m = marque(o);
    if (L ? !L.length : !x[m]) return;
    if (L) x[m] = propresJours((x[m] || []).concat(L));
    else delete x[m];
    try { localStorage.setItem(K_JOURS, JSON.stringify(x)); } catch (e) { /* plein */ }
  }
  /* jours validés du compte en cours. Avant que compte.js soit chargé, on ne
     sait pas encore qui c'est : rien. */
  const jours = () => (window.JustDoAuth ? joursDe(espace()) : []);
  let aAnnoncer = '';
  function validerJour(e, t, muet) {
    const d = dk(t);
    if (joursDe(e.o).includes(d)) return;
    const ms = tempsSerie(e, t);
    if (ms < TOUT_FAIT) return;
    if (ms < SEANCE) {
      const c = comptes(e, t).tout;
      if (c.rev + c.neuves) return;
    }
    noterJours(e.o, [d]);
    if (!muet) aAnnoncer = d;
  }
  /* Des réponses de ces jours sont arrivées d'un autre appareil : 3 minutes sur
     le téléphone et 2 sur le PC font bien 5 minutes. Un jour passé ne se
     rattrape qu'avec ces 5 minutes : on ne sait plus ce qui était prévu.
     Aucune réponse reçue : rien ne se valide (cartes supprimées ailleurs). */
  function rattraper(e, L, t) {
    const q = [];
    return tx(['logs'], 'readonly', (tr) => {
      const ix = tr.objectStore('logs').index('ot'), deja = joursDe(e.o);
      L.forEach((d) => {
        if (deja.includes(d)) return;
        const a = new Date(d + 'T00:00:00').getTime();
        q.push([d, ix.getAll(IDBKeyRange.bound([e.o, a], [e.o, F.plusJours(a, 1)]))]);
      });
    }).then(() => {
      noterJours(e.o, q.filter((x) => cumul(tempsDe(x[1].result, x[0])) >= SEANCE).map((x) => x[0]));
      if (L.includes(dk(t))) validerJour(e, t, true);
    });
  }
  /* le jour qui vient d'être validé, une seule fois : l'écran l'annonce */
  function annoncer() { const d = aAnnoncer; aAnnoncer = ''; return d; }
  /* où en est ce jour, pour l'écran de fin */
  const serie = (e, t) => ({ ok: joursDe(e.o).includes(dk(t)), ms: tempsSerie(e, t), min: TOUT_FAIT });

  /* ---------- Importer une liste ---------- */
  const SEPS = ['\t', '::', ';', '|'];
  function separateur(txt) {
    const L = txt.slice(0, 200000).split('\n').filter((x) => x.trim() && x[0] !== '#').slice(0, 300);
    let best = ';', n = 0;
    SEPS.forEach((s) => {
      const k = L.filter((x) => x.indexOf(s) > 0).length;
      if (k > n) { n = k; best = s; }
    });
    return best;
  }
  const html = (s) => {
    const d = new DOMParser().parseFromString(
      s.replace(/<(br|\/div|\/p|\/li)\b[^>]*>/gi, '\n'), 'text/html');
    return d.body.textContent || '';
  };
  /* Texte -> { L: [{ q, a, l (ligne) }], pb: [{ l, why, txt }], sep, trop }
     Une carte par ligne. Un champ peut etre entre guillemets (Excel, Anki) :
     il contient alors des retours a la ligne et le separateur. */
  function analyser(brut, sepVoulu) {
    const out = { L: [], pb: [], sep: ';', trop: false };
    let s = String(brut || '');
    if (s.length > TEXTE_MAX) { out.trop = true; return out; }
    s = s.replace(/\r\n?/g, '\n').replace(/^\ufeff/, '');
    /* en-tete des exports d'Anki */
    let balises = false, anki = '';
    const tete = /^#(separator|html|tags|deck|notetype|guid|columns)\b[^\n]*(\n|$)/i;
    let i = 0, ligne = 1, m;
    while ((m = tete.exec(s.slice(i, i + 2000)))) {
      if (/^#html:true/i.test(m[0])) balises = true;
      const x = /^#separator:(\S+)/i.exec(m[0]);
      if (x) anki = { tab: '\t', semicolon: ';', pipe: '|', comma: ',' }[x[1].toLowerCase()] || '';
      i += m[0].length;
      ligne++;
    }
    const sep = out.sep = sepVoulu || anki || separateur(s.slice(i));
    const dernier = s.lastIndexOf('"');
    const N = s.length;
    /* champ entre guillemets commencant en p : [texte, fin] ou null */
    const cite = (p) => {
      if (s[p] !== '"' || p >= dernier) return null;
      let v = '', a = p + 1;
      for (;;) {
        const g = s.indexOf('"', a);
        if (g < 0 || g - p > A_MAX * 2) return null;
        v += s.slice(a, g);
        if (s[g + 1] === '"') { v += '"'; a = g + 2; continue; }
        let f = g + 1;
        while (s[f] === ' ' && f < N) f++;
        return f >= N || s[f] === '\n' || s.startsWith(sep, f) ? [v, f] : null;
      }
    };
    while (i < N) {
      let fin = s.indexOf('\n', i);
      if (fin < 0) fin = N;
      if (!s.slice(i, fin).trim()) { i = fin + 1; ligne++; continue; }
      const debut = i, no = ligne;
      let q, a = null;
      let c = cite(i);
      if (c) {
        q = c[0];
        i = c[1];
      } else {
        const x = s.indexOf(sep, i);
        i = x < 0 || x > fin ? fin : x;
        q = s.slice(debut, i);
      }
      if (s.startsWith(sep, i) && i < N) {
        i += sep.length;
        while (s[i] === ' ') i++;
        c = cite(i);
        if (c) {
          a = c[0];
          i = c[1];
        } else {
          fin = s.indexOf('\n', i);
          if (fin < 0) fin = N;
          a = s.slice(i, fin);
          /* fichier a colonnes (Anki, tableur) : les suivantes sont ignorees.
             Ailleurs, la reponse peut contenir le separateur. */
          if (sep === '\t' && a.indexOf('\t') >= 0) a = a.slice(0, a.indexOf('\t'));
          i = fin;
        }
      }
      fin = s.indexOf('\n', i);
      if (fin < 0) fin = N;
      for (let p = debut; p < fin; p++) if (s.charCodeAt(p) === 10) ligne++;
      i = fin + 1;
      ligne++;
      if (balises) { q = html(q); if (a !== null) a = html(a); }
      q = texte(q);
      if (a !== null) a = texte(a);
      const why = a === null ? 'sep' : !q ? 'q' : !a ? 'a'
        : q.length > Q_MAX || a.length > A_MAX ? 'long' : out.L.length >= IMPORT_MAX ? 'max' : '';
      if (why) out.pb.push({ l: no, why: why, txt: s.slice(debut, debut + 80).split('\n')[0] });
      else out.L.push({ q: q, a: a, l: no });
    }
    return out;
  }
  /* Meme question = memes mots, espaces mis a part. Les majuscules comptent :
     Co (cobalt) n'est pas CO. */
  const cle = (q) => texte(q).normalize('NFC').replace(/\s+/g, ' ');
  /* -> { neuves, pareilles (deja la), autres: [{ id, a }] (reponse differente) } */
  function trier(e, k, L) {
    const la = new Map();
    if (k) e.cards.forEach((c) => { if (c.k === k && !c.del) la.set(cle(c.q), c); });
    const o = { neuves: [], pareilles: 0, autres: [] };
    const vues = new Set();
    L.forEach((x) => {
      const q = cle(x.q);
      if (vues.has(q)) { o.pareilles++; return; }
      vues.add(q);
      const c = la.get(q);
      if (!c) o.neuves.push(x);
      else if (cle(c.a) === cle(x.a)) o.pareilles++;
      else o.autres.push({ id: c.id, a: x.a });
    });
    return o;
  }

  /* ---------- Sauvegarde (Paramètres > Sauvegarde, app.js) ---------- */
  /* Reconnait le compte d'un fichier sans y ecrire ni e-mail ni identifiant */
  function marque(o) {
    if (o === 'local') return o;
    return [2166136261, 84696351].map((h) => {
      for (let i = 0; i < o.length; i++) h = Math.imul(h ^ o.charCodeAt(i), 16777619);
      return (h >>> 0).toString(36);
    }).join('-');
  }
  function exporter() {
    const o = espace(), r = {};
    return tx(STORES, 'readonly', (t) => {
      STORES.forEach((s) => { r[s] = tout(t, s, o); });
    }).then(() => {
      if (espace() !== o) throw err('compte');
      const sans = (x) => { const y = Object.assign({}, x); delete y.o; delete y.env; return y; };
      if (!r.decks.result.length) return null;
      return { v: 1, de: marque(o), decks: r.decks.result.map(sans), cards: r.cards.result.map(sans),
        logs: r.logs.result.map(sans), opts: propreOpts(r.meta.result.find((x) => x.k === 'opts')),
        jours: joursDe(o) };
    });
  }
  /* Fichier -> contenu verifie, ou null s'il n'y a pas de cartes dedans.
     Les lignes illisibles sont comptees dans « perdues ». */
  function verifier(x) {
    if (x == null) return null;
    if (!objet(x) || x.v !== 1 || !Array.isArray(x.decks) || !Array.isArray(x.cards) ||
        !Array.isArray(x.logs)) throw err('format');
    const filtre = (L, f) => { const m = new Map(); L.forEach((y) => { const z = f(y); if (z) m.set(z.id, z); }); return m; };
    const d = filtre(x.decks, proprePaquet), c = filtre(x.cards, propreCarte), l = filtre(x.logs, propreLog);
    c.forEach((y, id) => { if (!d.has(y.k)) c.delete(id); });
    l.forEach((y, id) => { if (!c.has(y.c)) l.delete(id); });
    return { decks: d, cards: c, logs: l, opts: propreOpts(x.opts), jours: propresJours(x.jours),
      de: typeof x.de === 'string' ? x.de : '',
      perdues: x.cards.length - c.size,
      n: Array.from(c.values()).filter((y) => !y.del && !d.get(y.k).del).length };
  }
  /* Deux versions d'une meme ligne : la plus recente, partie par partie. A
     egalite de dates, x (le serveur fait pareil : il garde la sienne). */
  function reunies(s, y, x) {
    const r = Object.assign({}, y), P = PARTIES[s];
    Object.keys(P).forEach((d) => {
      if (x[d] < y[d]) return;
      [d].concat(P[d]).forEach((k) => { r[k] = x[k]; });
    });
    return r;
  }
  /* y : la ligne d'ici, x : celle du fichier. Supprimee d'un seul cote : elle
     revient, telle qu'elle etait en dernier. Rien de neuf : y elle-meme. */
  function recente(s, y, x) {
    if (!y) return x;
    const r = reunies(s, x, y);
    const revient = r.del && !(y.del && x.del);
    if (revient) { r.del = 0; r.ts = apres(r.ts); }
    return revient || Object.keys(PARTIES[s]).some((d) => r[d] !== y[d]) ? r : y;
  }
  /* Ajoute des lignes a l'espace o, dans la transaction t. Rien n'est retire,
     rien n'est double. L : { decks, cards, logs } (lignes), opts */
  function reunir(t, stop, o, L) {
    puis(tout(t, 'logs', o), stop, (V) => {
      const lg = t.objectStore('logs'), la = new Map(V.map((x) => [x.id, x])), vues = new Set();
      L.logs.forEach((x) => {
        const y = la.get(x.id);
        if (y && (y.x || !x.x)) return;
        lg.put(Object.assign({}, x, y, { o: o, x: x.x }));
        vues.add(x.c);
      });
      ['decks', 'cards'].forEach((s) => puis(tout(t, s, o), stop, (W) => {
        const st = t.objectStore(s), ici = new Map(W.map((x) => [x.id, x]));
        L[s].forEach((x) => {
          const y = ici.get(x.id), r = recente(s, y, x);
          /* une carte part avec son historique : s'il a change, elle aussi */
          if (r !== y || vues.has(x.id)) st.put(Object.assign({}, r, { o: o, env: jeton() }));
        });
      }));
    });
    if (!L.opts || !L.opts.ts) return;
    const mt = t.objectStore('meta');
    puis(mt.get([o, 'opts']), stop, (v) => {
      if (!v) mt.put(Object.assign({}, L.opts, { o: o, k: 'opts', env: jeton() }));
    });
  }
  /* v = resultat de verifier(), o = l'espace montre a la personne */
  function restaurer(v, o) {
    return attendre(() => {
      if (o !== espace()) throw err('compte');
      return tx(STORES, 'readwrite', (t, stop) => reunir(t, stop, o, v))
        .then(() => { noterJours(o, v.jours); garderBase(); ecrit(o); return v.n; });
    });
  }
  /* D'ou viennent les cartes d'un fichier : '' (ce compte, ou sans compte),
     'autre' (un autre compte), 'absent' (un compte, et personne n'est connecte) */
  const provenance = (v) => (!v.de || v.de === 'local' || v.de === marque(espace()) ? ''
    : espace() === 'local' ? 'absent' : 'autre');

  /* ---------- Cartes creees sans compte ---------- */
  /* { local: cartes en attente sur l'appareil, ailleurs: un compte en a } */
  function autres() {
    const o = espace();
    let a, b, c;
    return tx(['decks', 'cards'], 'readonly', (t) => {
      a = tout(t, 'decks', 'local');
      b = tout(t, 'cards', 'local');
      c = t.objectStore('decks').getAll(IDBKeyRange.lowerBound(['u:']));
    }).then(() => {
      const d = new Set(a.result.filter((x) => !x.del).map((x) => x.id));
      return { local: o === 'local' ? 0 : b.result.filter((x) => !x.del && d.has(x.k)).length,
        paquets: o === 'local' ? 0 : d.size,
        ailleurs: c.result.some((x) => !x.del && x.o !== o) };
    });
  }
  /* Tout change d'espace en une seule fois ; ce qui est deja la-bas en plus
     recent reste. Les jours de la serie suivent : copies avant, oublies apres,
     pour n'en perdre aucun si l'app se ferme entre les deux. */
  function deplacer(d, o) {
    noterJours(o, joursDe(d));
    return tx(STORES, 'readwrite', (t, stop) => {
      const L = {};
      STORES.forEach((s, i) => puis(tout(t, s, d), stop, (V) => {
        L[s] = V;
        if (i < STORES.length - 1) return;
        L.opts = L.meta.find((x) => x.k === 'opts');
        reunir(t, stop, o, L);
        STORES.forEach((x) => t.objectStore(x).delete(de(d)));
      }));
    }).then(() => { noterJours(d, null); ecrit(o); prevenir(d); });
  }
  /* Les ranger dans le compte connecte, a la demande de la personne */
  function adopter() {
    return attendre(() => {
      const o = espace();
      if (o === 'local') throw err('compte');
      return deplacer('local', o);
    });
  }
  /* Compte supprime (compte.js) : les cartes de son espace o restent sur
     l'appareil, sans compte. C'est note d'abord : si l'app est fermee avant
     la fin, le prochain lancement reprend. */
  const RENDRE = 'jd-cartes-rendre';
  function rendre(o) {
    if (!/^u:./.test(o || '')) return Promise.resolve();
    try { localStorage.setItem(RENDRE, o); } catch (e) { /* plein */ }
    return deplacer(o, 'local').then(() => localStorage.removeItem(RENDRE));
  }
  try { rendre(localStorage.getItem(RENDRE)).catch(() => {}); } catch (e) { /* bloque */ }

  window.JustDoCartes = {
    espace: espace, lire: lire, paquet: paquet, relier: relier, ranger: ranger, corriger: corriger,
    supprimer: supprimer, ajouter: ajouter, options: options, encore: encore, comptes: comptes,
    suivante: suivante, viser: (f) => { viser = f; }, jourDe: jourDe, apercu: apercu,
    repondre: repondre, annuler: annuler, historique: historique, jours: jours, serie: serie,
    annoncer: annoncer, analyser: analyser,
    trier: trier, cle: cle, exporter: exporter, verifier: verifier, restaurer: restaurer,
    autres: autres, adopter: adopter, rendre: rendre, provenance: provenance,
    change: (f) => ecoute.push(f), apresEcrit: (f) => ecrits.push(f),
    MAX: { q: Q_MAX, a: A_MAX, nom: NOM_MAX, cartes: IMPORT_MAX },
    /* pour cartes-synchro.js seulement */
    interne: { STORES: STORES, ETAT: ETAT, tx: tx, puis: puis, err: err, idLog: idLog, dk: dk,
      proprePaquet: proprePaquet, propreCarte: propreCarte, propreOpts: propreOpts, reunies: reunies,
      ranimer: ranimer, rattraper: rattraper, joursDe: joursDe, noterJours: noterJours, jeton: jeton,
      relire: (o) => { prevenir(o); relire(o); } }
  };
})();
