/* ==========================================================================
   Just do - cartes-donnees.js : paquets, cartes et historique
   Base IndexedDB « justdo-cartes », à part du reste de l'app : rien vers le
   compte Cloud (la synchro viendra plus tard). Seuls les jours validés pour
   la série sont dans localStorage : serie.js les lit dès l'ouverture.

   Chaque ligne porte son espace o : 'u:<compte>' ou 'local' (sans compte).
   Toute lecture ou écriture se fait dans l'espace en cours ; si le compte
   change entre-temps, l'écriture est refusée.

   decks { o, id, name, subj, chap, ex (contrôle relié, planning.js), cr, ts, del }
   cards { o, id, k (paquet), q, a, n (ordre), cr, ts, del,
           st, step, s, d, due, last, reps, laps }   voir cartes-memoire.js
   logs  { o, id, c (carte), k (paquet), t, r (1 à 4), ms (temps de réponse),
           j (jours avant la suite), wt (ms si moins d'un jour), vus,
           av (état avant), s, d (après), x (1 : annulée),
           p (1 : pendant un Pomodoro) }
   meta  { o, k: 'opts', neuves, ret, plus }
   del = date de suppression : la ligne reste, pour pouvoir annuler et, plus
   tard, prévenir les autres appareils.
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

  const err = (code) => { const e = new Error(code); e.code = code; return e; };
  const uid = (p) => {
    const a = new Uint32Array(3);
    crypto.getRandomValues(a);
    return p + '_' + Array.from(a, (x) => x.toString(36).padStart(7, '0')).join('');
  };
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
      try { r = indexedDB.open(BASE, 1); } catch (e) { ko(err('stockage')); return; }
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('decks', { keyPath: ['o', 'id'] });
        d.createObjectStore('cards', { keyPath: ['o', 'id'] });
        const l = d.createObjectStore('logs', { keyPath: ['o', 'id'] });
        l.createIndex('ot', ['o', 't']);
        l.createIndex('oc', ['o', 'c']);
        d.createObjectStore('meta', { keyPath: ['o', 'k'] });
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
  /* fn(tx) lance ses requetes ; tout est ecrit, ou rien */
  function tx(stores, mode, fn) {
    return db().then((d) => new Promise((ok, ko) => {
      let t, res, pb = null;
      try { t = d.transaction(stores, mode); } catch (e) { base = null; ko(err('stockage')); return; }
      t.oncomplete = () => ok(typeof res === 'function' ? res() : res);
      t.onabort = () => ko(pb || err(t.error && t.error.name === 'QuotaExceededError'
        ? 'plein' : 'stockage'));
      const stop = (e) => { pb = e; try { t.abort(); } catch (x) { /* deja fini */ } };
      try { res = fn(t, stop); } catch (e) {
        stop(typeof e.code === 'string' ? e : err(e.name === 'QuotaExceededError' ? 'plein' : 'stockage'));
      }
    }));
  }
  const de = (o) => IDBKeyRange.bound([o], [o, []]);
  const tout = (t, s, o) => t.objectStore(s).getAll(de(o));

  /* autres onglets de l'app : ils relisent la base */
  let canal = null;
  const ecoute = [];
  try {
    canal = new BroadcastChannel(BASE);
    canal.onmessage = (m) => { if (m.data === espace()) ecoute.forEach((f) => f()); };
  } catch (e) { /* vieux navigateur */ }
  const prevenir = (o) => { try { if (canal) canal.postMessage(o); } catch (e) { /* */ } };

  /* ---------- Nettoyage de ce qui vient d'un fichier ---------- */
  /* saute les caracteres de controle, garde retours a la ligne et tabulations */
  const texte = (v) => String(v == null ? '' : v).replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ufeff]/g, '').trim();
  const nombre = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const date = (v) => (typeof v === 'number' && v > 0 && v < 8.64e15 ? v : 0);
  const objet = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

  function proprePaquet(x) {
    if (!objet(x) || !RE_ID.test(x.id)) return null;
    const name = texte(x.name).slice(0, NOM_MAX);
    if (!name) return null;
    return { id: x.id, name: name, subj: texte(x.subj).slice(0, 60),
      chap: texte(x.chap).slice(0, 60), ex: RE_EX.test(x.ex) ? x.ex : '',
      cr: date(x.cr), ts: date(x.ts), del: date(x.del) };
  }
  const NEUF = { st: 0, step: 0, s: 0, d: 0, due: 0, last: 0, reps: 0, laps: 0 };
  /* etat FSRS lisible, sinon null */
  function propreEtat(x) {
    if (!objet(x)) return null;
    if (x.st === 0) return Object.assign({}, NEUF);
    if (![1, 2, 3].includes(x.st) || !(nombre(x.s, 0) > 0) || !(nombre(x.d, 0) >= 1) ||
        x.d > 10 || !date(x.due) || !date(x.last)) return null;
    return { st: x.st, step: x.step === 1 ? 1 : 0, s: x.s, d: x.d, due: x.due, last: x.last,
      reps: Math.max(1, Math.round(nombre(x.reps, 1))), laps: Math.max(0, Math.round(nombre(x.laps, 0))) };
  }
  function propreCarte(x) {
    if (!objet(x) || !RE_ID.test(x.id) || !RE_ID.test(x.k)) return null;
    const q = texte(x.q), a = texte(x.a);
    if (!q || !a || q.length > Q_MAX || a.length > A_MAX) return null;
    return Object.assign({ id: x.id, k: x.k, q: q, a: a, n: nombre(x.n, 0), cr: date(x.cr),
      ts: date(x.ts), del: date(x.del) }, propreEtat(x) || NEUF);
  }
  function propreLog(x) {
    if (!objet(x) || !RE_ID.test(x.id) || !RE_ID.test(x.c) || !RE_ID.test(x.k) ||
        !date(x.t) || ![1, 2, 3, 4].includes(x.r)) return null;
    const av = propreEtat(x.av);
    if (!av) return null;
    return { id: x.id, c: x.c, k: x.k, t: x.t, r: x.r, ms: Math.max(0, nombre(x.ms, 0)),
      j: Math.max(0, nombre(x.j, 0)), wt: Math.max(0, nombre(x.wt, 0)),
      vus: Math.max(0, nombre(x.vus, 0)), av: av, s: nombre(x.s, 0), d: nombre(x.d, 0),
      x: x.x ? 1 : 0, p: x.p ? 1 : 0 };
  }
  function propreOpts(x) {
    const o = objet(x) ? x : {};
    const p = objet(o.plus) ? o.plus : {};
    return { neuves: Math.min(200, Math.max(0, Math.round(nombre(o.neuves, DEF.neuves)))),
      ret: Math.min(0.97, Math.max(0.7, nombre(o.ret, DEF.ret))),
      plus: { j: nombre(p.j, 0), n: Math.max(0, nombre(p.n, 0)) } };
  }

  /* ---------- Lire un espace ----------
     e = { o, decks: Map, cards: Map, opts, serie (voir plus bas),
           jour: { j, neuves, n, ok, ms, par: paquet -> { neuves, avance } } }
     avance : cartes revues avant leur date, pour un contrôle */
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
    if (!l.av.st) {
      b.neuves += s;
      p.neuves += s;
    } else if (l.av.st === F.REVISION && F.jour(l.av.due) > b.j) p.avance += s;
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
  const range = (e, x) => Object.assign({}, x, { o: e.o });
  const attendre = (f) => { try { return f(); } catch (x) { return Promise.reject(x); } };

  /* ---------- Ecrire ---------- */
  /* date d'un changement : toujours apres la precedente, meme si l'horloge
     de l'appareil a recule */
  const apres = (x) => Math.max(Date.now(), ((x && x.ts) || 0) + 1);
  /* demande au navigateur de ne pas effacer la base s'il manque de place */
  let demande = false;
  function garderBase() {
    if (demande) return;
    demande = true;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }
    catch (e) { /* */ }
  }
  function ecrire(e, store, L) {
    return attendre(() => {
      garde(e);
      return tx([store], 'readwrite', (t) => {
        const s = t.objectStore(store);
        L.forEach((x) => s.put(x));
      }).then(() => {
        if (store !== 'meta') L.forEach((x) => e[store].set(x.id, x));
        prevenir(e.o);
        return L;
      });
    });
  }
  function paquet(e, x) {
    const now = Date.now();
    const vieux = x.id && e.decks.get(x.id);
    const p = proprePaquet(Object.assign({ id: uid('d'), cr: now }, vieux, x, { ts: apres(vieux) }));
    if (!p) return Promise.reject(err('vide'));
    garderBase();
    return ecrire(e, 'decks', [range(e, p)]).then((L) => L[0]);
  }
  /* les paquets ids, et eux seuls, sont relies au contrôle ex */
  function relier(e, ex, ids) {
    const L = [];
    e.decks.forEach((p) => {
      const v = !p.del && ids.includes(p.id) ? ex : p.ex === ex ? '' : p.ex || '';
      if (!p.del && v !== (p.ex || '')) L.push(range(e, Object.assign({}, p, { ex: v, ts: apres(p) })));
    });
    return L.length ? ecrire(e, 'decks', L) : Promise.resolve(L);
  }
  /* texte d'une carte, sans toucher a ce qu'elle a appris */
  function corriger(e, id, q, a) {
    const c = e.cards.get(id);
    const n = c && propreCarte(Object.assign({}, c, { q: q, a: a, ts: apres(c) }));
    if (!n) return Promise.reject(err('vide'));
    return ecrire(e, 'cards', [range(e, n)]).then((L) => L[0]);
  }
  function supprimer(e, store, id, on) {
    const x = e[store].get(id);
    if (!x) return Promise.reject(err('absent'));
    return ecrire(e, store, [Object.assign({}, x, { del: on ? Date.now() : 0, ts: apres(x) })]);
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
      const out = L.map((x) => propreCarte(Object.assign({}, NEUF, { id: uid('c'), k: k, q: x.q,
        a: x.a, n: ++n, cr: now, ts: now }))).filter(Boolean);
      (maj || []).forEach((m) => {
        const c = e.cards.get(m.id);
        const x = c && propreCarte(Object.assign({}, c, { a: m.a, ts: apres(c) }));
        if (x) out.push(x);
      });
      garderBase();
      return ecrire(e, 'cards', out.map((x) => range(e, x)));
    });
  }
  function options(e, o) {
    const n = propreOpts(Object.assign({}, e.opts, o));
    return ecrire(e, 'meta', [Object.assign({ o: e.o, k: 'opts' }, n)]).then(() => { e.opts = n; });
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
  /* par paquet, et en tout pour k : { rev, neuves (possibles aujourd'hui), stock, n } */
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
    const ids = Array.from(o.par.keys()).filter(dans(k));
    o.par.forEach((p, id) => { p.neuves = neuvesDe(e, t, ob, o.par, [id]); });
    ids.forEach((id) => ['rev', 'stock', 'n'].forEach((x) => { o.tout[x] += o.par.get(id)[x]; }));
    o.tout.neuves = neuvesDe(e, t, ob, o.par, ids);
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
      const n = Object.assign({}, c, r.etat, { ts: apres(c) });
      const l = { o: e.o, id: uid('h'), c: id, k: c.k, t: t, r: g,
        ms: Math.max(0, Math.min(600000, Math.round(ms || 0))), j: r.j, wt: r.ms, vus: r.vus,
        av: av, s: n.s, d: n.d, x: 0, p: pomo ? 1 : 0 };
      return tx(['cards', 'logs'], 'readwrite', (tr, stop) => {
        const s = tr.objectStore('cards');
        s.get([e.o, id]).onsuccess = (ev) => {
          const v = ev.target.result;
          /* deja changee dans un autre onglet : on ne l'ecrase pas */
          if (!v || v.ts !== c.ts || v.reps !== c.reps || v.del) { stop(err('conflit')); return; }
          s.put(n);
          tr.objectStore('logs').put(l);
        };
      }).then(() => {
        e.cards.set(id, n);
        e.jour = jourDe(e, t);
        compter(e.jour, l, 1);
        chronometrer(e, l, 1);
        validerJour(e, t);
        prevenir(e.o);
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
      const n = Object.assign({}, c, l.av, { ts: apres(c) });
      return tx(['cards', 'logs'], 'readwrite', (tr, stop) => {
        const s = tr.objectStore('cards');
        s.get([e.o, c.id]).onsuccess = (ev) => {
          const v = ev.target.result;
          if (!v || v.reps !== c.reps || v.last !== l.t) { stop(err('conflit')); return; }
          s.put(n);
          tr.objectStore('logs').put(Object.assign({}, l, { x: 1 }));
        };
      }).then(() => {
        e.cards.set(c.id, n);
        compter(e.jour, l, -1);
        chronometrer(e, l, -1);
        prevenir(e.o);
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
    if (l.x || l.p) return;
    const d = dk(l.t);
    if (e.serie.d !== d) {
      if (s < 0) return;
      e.serie = { d: d, par: new Map() };
    }
    e.serie.par.set(l.c, (e.serie.par.get(l.c) || 0) + s * l.ms);
  }
  function tempsSerie(e, t) {
    let n = 0;
    if (e.serie.d === dk(t)) e.serie.par.forEach((ms) => { n += Math.min(ms, PAR_CARTE); });
    return n;
  }
  function lireJours() {
    try {
      const x = JSON.parse(localStorage.getItem(K_JOURS));
      return objet(x) ? x : {};
    } catch (e) { return {}; }
  }
  const propresJours = (L) => Array.from(new Set((Array.isArray(L) ? L : [])
    .filter((d) => RE_JOUR.test(d)))).sort();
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
  function validerJour(e, t) {
    const d = dk(t);
    if (joursDe(e.o).includes(d)) return;
    const ms = tempsSerie(e, t);
    if (ms < TOUT_FAIT) return;
    if (ms < SEANCE) {
      const c = comptes(e, t).tout;
      if (c.rev + c.neuves) return;
    }
    noterJours(e.o, [d]);
    aAnnoncer = d;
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
      const sans = (x) => { const y = Object.assign({}, x); delete y.o; return y; };
      if (!r.decks.result.length) return null;
      return { v: 1, de: marque(o), decks: r.decks.result.map(sans), cards: r.cards.result.map(sans),
        logs: r.logs.result.map(sans), opts: propreOpts(r.meta.result[0]), jours: joursDe(o) };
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
  /* De deux versions d'une meme ligne, la plus recente. Supprimee d'un seul
     cote : elle revient, telle qu'elle etait en dernier. */
  function recente(y, x) {
    if (!y) return x;
    const r = y.ts >= x.ts ? y : x;
    return r.del && !(y.del && x.del) ? Object.assign({}, r, { del: 0, ts: apres(r) }) : r;
  }
  /* Ajoute des lignes a l'espace o, dans la transaction t. Rien n'est retire,
     rien n'est double. L : { decks, cards, logs } (lignes), opts */
  function reunir(t, o, L) {
    ['decks', 'cards'].forEach((s) => {
      const st = t.objectStore(s);
      st.getAll(de(o)).onsuccess = (ev) => {
        const la = new Map(ev.target.result.map((x) => [x.id, x]));
        L[s].forEach((x) => {
          const y = la.get(x.id), r = recente(y, x);
          if (r !== y) st.put(Object.assign({}, r, { o: o }));
        });
      };
    });
    const lg = t.objectStore('logs');
    lg.getAll(de(o)).onsuccess = (ev) => {
      const la = new Map(ev.target.result.map((x) => [x.id, x]));
      L.logs.forEach((x) => {
        const y = la.get(x.id);
        if (!y || (x.x && !y.x)) lg.put(Object.assign({}, x, { o: o }));
      });
    };
    if (!L.opts) return;
    const mt = t.objectStore('meta');
    mt.get([o, 'opts']).onsuccess = (ev) => {
      if (!ev.target.result) mt.put(Object.assign({}, L.opts, { o: o, k: 'opts' }));
    };
  }
  /* v = resultat de verifier(), o = l'espace montre a la personne */
  function restaurer(v, o) {
    return attendre(() => {
      if (o !== espace()) throw err('compte');
      return tx(STORES, 'readwrite', (t) => reunir(t, o, v))
        .then(() => { noterJours(o, v.jours); garderBase(); prevenir(o); return v.n; });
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
    return tx(STORES, 'readwrite', (t) => {
      const L = {};
      STORES.forEach((s, i) => {
        tout(t, s, d).onsuccess = (ev) => {
          L[s] = ev.target.result;
          if (i < STORES.length - 1) return;
          L.opts = L.meta.find((x) => x.k === 'opts');
          reunir(t, o, L);
          STORES.forEach((x) => t.objectStore(x).delete(de(d)));
        };
      });
    }).then(() => { noterJours(d, null); prevenir(o); prevenir(d); });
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
    espace: espace, lire: lire, paquet: paquet, relier: relier, corriger: corriger,
    supprimer: supprimer, ajouter: ajouter, options: options, encore: encore, comptes: comptes,
    suivante: suivante, viser: (f) => { viser = f; }, jourDe: jourDe, apercu: apercu,
    repondre: repondre, annuler: annuler, historique: historique, jours: jours, serie: serie,
    annoncer: annoncer, analyser: analyser,
    trier: trier, cle: cle, exporter: exporter, verifier: verifier, restaurer: restaurer,
    autres: autres, adopter: adopter, rendre: rendre, provenance: provenance,
    change: (f) => ecoute.push(f),
    MAX: { q: Q_MAX, a: A_MAX, nom: NOM_MAX, cartes: IMPORT_MAX }
  };
})();
