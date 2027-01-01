/* ==========================================================================
   Just do - cartes-themes.js : les paquets de cartes rangés par thème
   Le thème d'un paquet est sa matière (decks.subj) : rien de nouveau dans la
   base ni dans le compte. « SVT » et « svt » sont le même thème. Sans aucun
   thème, la liste des paquets reste une simple liste.
   Les thèmes repliés sont notés sur cet appareil seulement.
   Appelé par cartes.js (écrans).
   ========================================================================== */
(function () {
  'use strict';

  const D = window.JustDoCartes;
  const U = window.JustDoCartesUI;
  const t = U.t, esc = U.esc, nf = U.nf;
  const K = 'justdo-cartes-plies';
  const MAX = 60;
  const FLECHE = U.svg('<path d="M9 6l6 6-6 6"/>');
  const PLUS = U.svg('<path d="M12 5v14M5 12h14"/>');
  const paquets = (n) => t(nf(n) + (n > 1 ? ' paquets' : ' paquet'), nf(n) + (n === 1 ? ' deck' : ' decks'));

  /* sans accents, majuscules ni espaces en trop */
  const cle = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\s+/g, ' ').trim();

  /* [{ k, nom, L }] par ordre alphabétique, « Sans thème » (k vide) à la fin.
     Le nom affiché est l'écriture la plus fréquente, sinon celle en majuscules. */
  function groupes(L) {
    const M = new Map();
    L.forEach((p) => {
      const k = cle(p.subj);
      if (!M.has(k)) M.set(k, { k: k, nom: '', L: [], n: new Map() });
      const g = M.get(k);
      g.L.push(p);
      g.n.set(p.subj, (g.n.get(p.subj) || 0) + 1);
    });
    const G = Array.from(M.values());
    G.forEach((g) => {
      g.nom = g.k ? Array.from(g.n).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]
        : t('Sans thème', 'No topic');
    });
    return G.sort((a, b) => (!a.k) - (!b.k) || a.nom.localeCompare(b.nom, undefined, { numeric: true }));
  }
  const themes = (L) => groupes(L || U.paquets()).filter((g) => g.k);
  /* ce qui est tapé, écrit comme le thème qui existe déjà. sauf : les paquets
     qu'on est en train de changer (pour pouvoir corriger « svt » en « SVT ») */
  function nom(s, sauf) {
    const x = String(s || '').replace(/\s+/g, ' ').trim().slice(0, MAX);
    const g = themes(U.paquets().filter((p) => !(sauf || []).includes(p.id))).find((y) => y.k === cle(x));
    return g ? g.nom : x;
  }

  /* ---------- Replier ---------- */
  function plies() {
    try {
      const x = JSON.parse(localStorage.getItem(K));
      return x && x.o === D.espace() && Array.isArray(x.l) ? x.l : [];
    } catch (e) { return []; }
  }
  function plier(k, on) {
    const l = plies().filter((x) => x !== k).concat(on ? k : []).slice(-200);
    try { localStorage.setItem(K, JSON.stringify({ o: D.espace(), l: l })); } catch (e) { /* plein */ }
  }
  /* un paquet vient d'y être ajouté : il doit se voir */
  const ouvrir = (s) => { if (plies().includes(cle(s))) plier(cle(s), false); };

  /* ---------- La liste ---------- */
  /* c : D.comptes ; ligne(p, seul) : le HTML d'un paquet */
  function liste(L, c, ligne) {
    const G = groupes(L);
    const ul = (x, plus) => '<ul class="fc-decks"' + (plus || '') + '>' + x.map(ligne).join('') + '</ul>';
    if (G.length === 1 && !G[0].k) return ul(L);
    const P = plies();
    return G.map((g, i) => {
      const n = U.aFaire(c.de(g.L.map((p) => p.id)));
      const plie = P.includes(g.k);
      return '<section class="fct" data-theme="' + esc(g.k) + '"><header><h4><button type="button" data-th="plier" ' +
        'aria-expanded="' + !plie + '" aria-controls="fct-' + i + '">' + FLECHE + '<span><b>' + esc(g.nom) + '</b><small>' +
        esc(paquets(g.L.length)) + '</small></span></button></h4>' + (n ? '<button type="button" class="ghost" data-th="rev" ' +
        'aria-label="' + esc(t('Réviser ', 'Review ') + g.nom + ' (' + nf(n) + ')') + '">' + t('Réviser', 'Review') +
        ' <em>' + nf(n) + '</em></button>' : '') + (g.k ? '<button type="button" class="fc-ic" data-th="plus" aria-label="' +
        esc(t('Nouveau paquet dans ', 'New deck in ') + g.nom) + '">' + PLUS + '</button>' : '') + '</header>' +
        ul(g.L, ' id="fct-' + i + '"' + (plie ? ' hidden' : '')) + '</section>';
    }).join('');
  }
  /* un appui dans l'écran des cartes ; true s'il était pour un thème */
  function clic(e) {
    const b = e.target.closest('[data-th]');
    if (!b) return false;
    const a = b.dataset.th;
    if (a === 'ranger') { ranger(); return true; }
    const s = b.closest('.fct');
    const g = groupes(U.paquets()).find((x) => x.k === s.dataset.theme);
    if (!g) { U.maj(); return true; }
    if (a === 'plier') {
      const on = b.getAttribute('aria-expanded') === 'true';
      plier(g.k, on);
      b.setAttribute('aria-expanded', String(!on));
      s.querySelector('.fc-decks').hidden = on;
    } else if (a === 'rev') U.reviser(g.L.map((p) => p.id));
    else if (a === 'plus') U.formPaquet(null, (id) => U.paquet(id), { subj: g.nom });
    return true;
  }

  /* ---------- Ranger plusieurs paquets d'un coup ---------- */
  function ranger() {
    const L = U.paquets();
    const G = groupes(L);
    G.sort((a, b) => (!b.k) - (!a.k));        /* ce qui reste à ranger d'abord */
    const T = G.filter((g) => g.k);
    const case1 = (attr, txt) => '<label class="fc-maj"><input type="checkbox" ' + attr + '><span><b>' + esc(txt) +
      '</b></span></label>';
    U.fenetre('fc-form fct-dlg', '<form class="dlg-in"><div class="dlg-head"><h3>' + t('Ranger les paquets', 'Sort your decks') +
      '</h3></div><p class="fc-aide">' + t('Coche des paquets, puis choisis leur thème.', 'Tick some decks, then pick their topic.') +
      '</p><div class="fcx-l">' + G.map((g) => '<fieldset aria-label="' + esc(g.nom) + '">' +
        case1('data-tous', T.length ? g.nom : t('Tous les paquets', 'All decks')) +
        g.L.map((p) => case1('name="p" value="' + esc(p.id) + '"', p.name)).join('') + '</fieldset>').join('') + '</div>' +
      '<label class="fc-f"><span>' + t('Thème', 'Topic') + '</span><input class="cfg-in" name="th" maxlength="' + MAX +
      '" autocomplete="off" placeholder="' + t('Ex : SVT', 'E.g. Biology') + '"></label>' + (T.length
      ? '<div class="fct-puces" role="group" aria-label="' + t('Thèmes existants', 'Existing topics') + '">' + T.map((g) =>
        '<button type="button" data-puce="' + esc(g.nom) + '">' + esc(g.nom) + '</button>').join('') + '</div>' : '') +
      '<div class="dlg-actions"><span class="sp"></span><button type="button" class="ghost" data-close>' + t('Annuler', 'Cancel') +
      '</button><button class="primary" disabled></button></div></form>', (d) => {
      const f = d.querySelector('form'), th = f.elements.th, go = f.querySelector('.primary');
      const cases = (x) => Array.from((x || d).querySelectorAll('[name="p"]'));
      const ids = () => cases().filter((i) => i.checked).map((i) => i.value);
      const peindre = () => {
        d.querySelectorAll('fieldset').forEach((x) => {
          const C = cases(x), n = C.filter((i) => i.checked).length, tous = x.querySelector('[data-tous]');
          tous.checked = n === C.length;
          tous.indeterminate = n > 0 && n < C.length;
        });
        const I = ids(), v = nom(th.value, I);
        const change = L.some((p) => I.includes(p.id) && p.subj !== v);
        go.disabled = !change;
        go.textContent = !v && change ? t('Retirer du thème', 'Remove from topic')
          : I.length ? t('Ranger ' + paquets(I.length), 'Move ' + paquets(I.length)) : t('Ranger', 'Move');
        d.querySelectorAll('[data-puce]').forEach((b) => b.setAttribute('aria-pressed', String(!!v && cle(b.dataset.puce) === cle(v))));
      };
      d.addEventListener('change', (e) => {
        if (e.target.matches('[data-tous]')) cases(e.target.closest('fieldset')).forEach((i) => { i.checked = e.target.checked; });
        peindre();
      });
      th.oninput = peindre;
      d.addEventListener('click', (e) => {
        const b = e.target.closest('[data-puce]');
        if (!b) return;
        th.value = b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.puce;
        peindre();
      });
      f.onsubmit = (e) => {
        e.preventDefault();
        if (go.disabled) return;
        const E = U.lues();
        if (!E) { U.rate({ code: 'compte' }); return; }
        const I = ids(), v = nom(th.value, I), avant = new Map();
        I.forEach((id) => { const p = E.decks.get(id); if (p && p.subj !== v) avant.set(id, p.subj); });
        go.disabled = true;
        D.ranger(E, new Map(Array.from(avant.keys(), (id) => [id, v]))).then(() => {
          d.close();
          ouvrir(v);
          U.maj();
          const n = paquets(avant.size);
          setTimeout(() => U.dire(v ? t(n + (avant.size > 1 ? ' rangés' : ' rangé') + ' dans « ' + v + ' »', n + ' moved to "' + v + '"')
            : t(n + ' sans thème', n + ' without a topic'), t('Annuler', 'Undo'), () => {
            const e2 = U.lues();
            (e2 ? D.ranger(e2, avant) : Promise.reject({ code: 'compte' })).then(U.maj, U.rate);
          }), 60);
        }, (x) => { go.disabled = false; U.rate(x); });
      };
      peindre();
    });
  }

  window.JustDoThemes = { groupes: groupes, themes: themes, nom: nom, ouvrir: ouvrir, liste: liste, clic: clic, MAX: MAX };
})();
