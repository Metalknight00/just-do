'use strict';

/* ==========================================================================
   Just do - jours.js (v1.16.0) : les journees reussies
   Une journee est reussie quand ses 1 a 3 taches importantes sont faites ;
   si on n'en a pas choisi, quand tout est fait. Ce fichier garde seulement
   le resultat de chaque jour : le choix et l'affichage sont dans
   plan-jour.js, les taches restent dans le planning.
   justdo-jours = { v: 1, d: { 'AAAA-MM-JJ': { n, f, w, ok, i, p, ts } } }
     n, f : combien, et combien de faites ; w : 1 si reussie ;
     ok : 1 si les importantes ont ete choisies ; i : { id: faite ? 1 : 0 },
     garde 60 jours ; p : 1 si on a voulu son plan normal (plan-reprise.js) ;
     ts : dernier changement.
   Aucun point : ni les rangs, ni le classement, ni la serie ne le lisent.
   Synchro (compte.js) : jour par jour, le dernier changement gagne.
   ========================================================================== */
(function () {
  const K = 'justdo-jours';
  const GARDE = 400;       /* jours gardes */
  const DETAIL = 60;       /* jours ou l'on garde aussi lesquelles */
  const RE = /^\d{4}-\d{2}-\d{2}$/;

  const p2 = (n) => String(n).padStart(2, '0');
  const cle = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const avant = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return cle(d); };
  const objet = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  /* une ligne lisible, d'ou qu'elle vienne (Cloud, sauvegarde, autre version) */
  function propre(r) {
    if (!objet(r)) return null;
    const nb = (v) => Math.max(0, Math.min(99, Math.round(Number(v)) || 0));
    const o = { n: nb(r.n), f: nb(r.f), w: r.w ? 1 : 0, ts: Number(r.ts) || 0 };
    if (r.ok) o.ok = 1;
    if (r.p) o.p = 1;
    if (objet(r.i)) {
      o.i = {};
      Object.keys(r.i).slice(0, 12).forEach((id) => { o.i[String(id).slice(0, 80)] = r.i[id] ? 1 : 0; });
    }
    return o;
  }
  function jours(v) {
    const out = {};
    const m = objet(v) && objet(v.d) ? v.d : {};
    const lim = avant(GARDE);
    const det = avant(DETAIL);
    Object.keys(m).forEach((k) => {
      if (!RE.test(k) || k < lim) return;
      const r = propre(m[k]);
      if (!r) return;
      if (k < det) delete r.i;
      out[k] = r;
    });
    return out;
  }

  let vu = null;           /* texte deja lu, et ce qu'il contient */
  let tout = {};
  function tous() {
    let raw = null;
    try { raw = localStorage.getItem(K); } catch (e) { raw = null; }
    if (raw !== vu) {
      vu = raw;
      try { tout = jours(JSON.parse(raw)); } catch (e) { tout = {}; }
    }
    return tout;
  }
  const lire = (k) => tous()[k] || null;
  const reussie = (k) => !!(lire(k) || {}).w;

  function ecrire(k, r) {
    if (!RE.test(k)) return;
    const d = Object.assign({}, tous());
    d[k] = propre(Object.assign({}, r, { ts: Date.now() }));
    try {
      localStorage.setItem(K, JSON.stringify({ v: 1, d: jours({ d: d }) }));
    } catch (e) { return; /* plein */ }
    const A = window.JustDoAuth;
    if (A && A.pushCloud) A.pushCloud();
  }

  /* deux copies donnent toujours la meme reponse, dans un sens ou dans
     l'autre : sinon deux appareils s'echangeraient leurs versions sans fin */
  const texte = (r) => JSON.stringify([r.w, r.f, r.n, r.ok || 0, r.p || 0,
    Object.keys(r.i || {}).sort().map((id) => [id, r.i[id]])]);
  function merge(a, b) {
    const x = jours(a);
    const y = jours(b);
    Object.keys(y).forEach((k) => {
      const o = x[k];
      if (!o || y[k].ts > o.ts || (y[k].ts === o.ts && texte(y[k]) > texte(o))) x[k] = y[k];
    });
    return { v: 1, d: x };
  }

  window.JustDoJours = { lire: lire, tous: tous, reussie: reussie, ecrire: ecrire, merge: merge };
})();
