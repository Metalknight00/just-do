/* ==========================================================================
   Just do - cartes-memoire.js : FSRS-6, quand revoir une carte
   Calcul pur : ni page, ni stockage. Mêmes formules et mêmes 21 paramètres
   que l'implémentation de référence (Open Spaced Repetition, py-fsrs 6).
   Une carte garde trois choses : sa stabilité s (en jours : au bout de s
   jours, 90 % de chances de s'en souvenir), sa difficulté d (1 à 10) et la
   date de la prochaine révision.
   Seul choix propre à l'app, comme dans Anki : les jours se comptent au
   calendrier et changent à 4 h du matin. Une carte vue hier soir est donc
   bien « d'hier » ce matin.
   Tests : tests/t_cartes.py, comparé à tests/fsrs_reference.py.
   ========================================================================== */
(function () {
  'use strict';

  const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722,
    0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912,
    0.0658, 0.1542];
  const DECAY = -W[20];
  const FACTOR = Math.pow(0.9, 1 / DECAY) - 1;
  const MIN = 60000;
  const APPRENDRE = [1 * MIN, 10 * MIN];
  const REAPPRENDRE = [10 * MIN];
  const IVL_MAX = 36500;
  const BASCULE = 4 * 3600000;               /* le jour des cartes change a 4 h */
  /* evaluations : Again, Hard, Good, Easy */
  const RATE = 1, DIFFICILE = 2, CORRECT = 3, FACILE = 4;
  /* etats */
  const NEUVE = 0, APPREND = 1, REVISION = 2, REAPPREND = 3;

  /* ---------- Jours ---------- */
  function jour(t) {
    const d = new Date(t - BASCULE);
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  }
  function plusJours(t, n) {
    const d = new Date(t);
    d.setDate(d.getDate() + n);
    return d.getTime();
  }

  /* ---------- Formules FSRS-6 ---------- */
  const borne = (x, a, b) => Math.min(Math.max(x, a), b);
  const stab = (s) => Math.max(s, 0.001);
  /* arrondi au pair, comme la reference */
  function rond(x) {
    const f = Math.floor(x), r = x - f;
    if (r < 0.5) return f;
    if (r > 0.5) return f + 1;
    return f % 2 ? f + 1 : f;
  }
  const d0 = (g) => W[4] - Math.exp(W[5] * (g - 1)) + 1;
  function difficulte(d, g) {
    const y = d + (10 - d) * -(W[6] * (g - 3)) / 9;
    return borne(W[7] * d0(FACILE) + (1 - W[7]) * y, 1, 10);
  }
  /* chances de se souvenir apres j jours */
  const rappel = (s, j) => Math.pow(1 + FACTOR * j / s, DECAY);
  function memeJour(s, g) {
    let k = Math.exp(W[17] * (g - 3 + W[18])) * Math.pow(s, -W[19]);
    if (g > RATE) k = Math.max(k, 1);
    return stab(s * k);
  }
  function stabilite(d, s, r, g) {
    if (g === RATE) {
      const long = W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) *
        Math.exp((1 - r) * W[14]);
      return stab(Math.min(long, s / Math.exp(W[17] * W[18])));
    }
    return stab(s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) *
      (Math.exp((1 - r) * W[10]) - 1) * (g === DIFFICILE ? W[15] : 1) *
      (g === FACILE ? W[16] : 1)));
  }
  function intervalle(s, ret) {
    return borne(rond(s / FACTOR * (Math.pow(ret, 1 / DECAY) - 1)), 1, IVL_MAX);
  }
  /* petit ecart, pour que des cartes apprises ensemble ne reviennent pas
     toujours ensemble. u dans [0, 1[ */
  function bornesEcart(n) {
    if (n < 2.5) return [n, n];
    let e = 1;
    [[2.5, 7, 0.15], [7, 20, 0.1], [20, Infinity, 0.05]].forEach((x) => {
      e += x[2] * Math.max(Math.min(n, x[1]) - x[0], 0);
    });
    const max = Math.min(rond(n + e), IVL_MAX);
    return [Math.min(Math.max(2, rond(n - e)), max), max];
  }
  function ecart(n, u) {
    const b = bornesEcart(n);
    return Math.min(Math.floor(u * (b[1] - b[0] + 1)) + b[0], IVL_MAX);
  }
  /* hasard fixe pour une carte et une revision : le delai ecrit sur le
     bouton est exactement celui qui sera applique */
  function hasard(txt) {
    let h = 2166136261;
    for (let i = 0; i < txt.length; i++) h = Math.imul(h ^ txt.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), h | 1);
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  }

  /* ---------- Une reponse ----------
     c : { id, st, step, s, d, due, last, reps, laps }, g : 1 a 4, t : maintenant
     o : { ret: memoire visee (0,9), ecart: false pour le calcul exact }
     Renvoie le nouvel etat (c n'est pas modifiee) et l'attente :
     j (jours) ou ms (etapes courtes). */
  function noter(c, g, t, o) {
    if (![1, 2, 3, 4].includes(g)) throw new Error('note');
    const ret = borne((o && o.ret) || 0.9, 0.7, 0.97);
    const n = { st: c.st || NEUVE, step: c.step || 0, s: c.s, d: c.d, due: 0, last: t,
      reps: (c.reps || 0) + 1, laps: c.laps || 0 };
    const vus = c.last ? Math.max(0, jour(t) - jour(c.last)) : 0;
    if (n.st === NEUVE) {
      n.s = stab(W[g - 1]);
      n.d = borne(d0(g), 1, 10);
      n.st = APPREND;
      n.step = 0;
    } else {
      n.s = vus < 1 ? memeJour(c.s, g) : stabilite(c.d, c.s, rappel(c.s, vus), g);
      n.d = difficulte(c.d, g);
    }

    let ms = 0;
    if (n.st === REVISION) {
      if (g === RATE) {
        n.st = REAPPREND;
        n.step = 0;
        n.laps++;
        ms = REAPPRENDRE[0];
      }
    } else {
      const et = n.st === APPREND ? APPRENDRE : REAPPRENDRE;
      if (g === RATE) {
        n.step = 0;
        ms = et[0];
      } else if (g === DIFFICILE && n.step < et.length) {
        ms = n.step ? et[n.step] : et.length > 1 ? (et[0] + et[1]) / 2 : et[0] * 1.5;
      } else if (g === CORRECT && n.step + 1 < et.length) {
        n.step++;
        ms = et[n.step];
      } else {
        n.st = REVISION;
      }
    }
    let j = 0;
    if (n.st === REVISION) {
      n.step = 0;
      j = intervalle(n.s, ret);
      if (!o || o.ecart !== false) j = ecart(j, hasard(c.id + '/' + n.reps));
      n.due = plusJours(t, j);
    } else {
      n.due = t + ms;
    }
    return { etat: n, j: j, ms: ms, vus: vus };
  }

  /* une carte est-elle a revoir maintenant ? (les nouvelles : non) */
  function due(c, t) {
    if (!c.st) return false;
    return c.st === REVISION ? jour(c.due) <= jour(t) : c.due <= t;
  }
  const chances = (c, t) => (c.st && c.s ? rappel(c.s, Math.max(0, jour(t) - jour(c.last))) : 0);

  window.JustDoFSRS = {
    noter: noter, due: due, chances: chances, jour: jour, plusJours: plusJours,
    bornesEcart: bornesEcart, BASCULE: BASCULE,
    NEUVE: NEUVE, APPREND: APPREND, REVISION: REVISION, REAPPREND: REAPPREND
  };
})();
