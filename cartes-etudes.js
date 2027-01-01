/* ==========================================================================
   Just do - cartes-etudes.js : les cartes de révision et tes études
   - Contrôles (planning.js) : un paquet peut être relié à un contrôle. Ses
     nouvelles cartes sont réparties pour être toutes vues avant, puis chaque
     carte repasse une fois dans les 3 derniers jours. Rien n'est écrit dans
     le planning : seul le paquet connaît son contrôle (decks.ex). Contrôle
     passé ou supprimé : le lien est ignoré, les dates normales reprennent.
     Les dates calculées par FSRS ne sont jamais modifiées : une carte est
     seulement montrée plus tôt.
   - Accueil : une petite carte, seulement s'il y a quelque chose à réviser.
   La règle de la série est dans cartes-donnees.js.
   ========================================================================== */
(function () {
  'use strict';

  const F = window.JustDoFSRS;
  const D = window.JustDoCartes;
  const U = window.JustDoCartesUI;
  const t = U.t, esc = U.esc, nf = U.nf;
  const FIN = 3;                                /* jours du dernier tour */
  const ICO = U.svg('<rect x="8" y="3" width="13" height="15" rx="2.5"/><path d="M16 21H5.5A2.5 2.5 0 0 1 3 18.5V8"/>');
  const PLAY = U.svg('<path d="M8 5.5v13l11-6.5z"/>');

  /* contrôles a venir ; le jour meme, jusqu'a l'heure du contrôle */
  const aVenir = () => (window.JustDoExam && window.JustDoExam.soon ? window.JustDoExam.soon() : [])
    .filter((x) => !x.over);

  /* ---------- Ce qu'il faut voir aujourd'hui pour les contrôles ----------
     reste : ce qui n'est pas encore fait, fait : deja fait aujourd'hui.
     Parts egales sur les jours qu'il reste ; un jour saute se rattrape tout
     seul sur les suivants. */
  const part = (reste, fait, jours) =>
    Math.min(reste, Math.max(0, Math.ceil((reste + fait) / jours) - fait));
  function objectifs(e, now) {
    const X = new Map(), de = new Map(), auj = F.jour(now);
    aVenir().forEach((x) => {
      const dj = F.jour(new Date(x.date + 'T12:00:00').getTime());
      const j = dj - auj;                       /* jours qu'il reste, aujourd'hui compris */
      if (j >= 0) {
        X.set(x.id, { id: x.id, name: x.name, n: x.n, j: j, dj: dj, proche: j <= FIN, k: new Set(),
          total: 0, vues: 0, stock: 0, loin: [], neuves: 0, avance: [] });
      }
    });
    e.decks.forEach((p) => {
      const o = p.del ? null : X.get(p.ex);
      if (o) { o.k.add(p.id); de.set(p.id, o); }
    });
    if (!de.size) return [];
    e.cards.forEach((c) => {
      const o = c.del ? null : de.get(c.k);
      if (!o) return;
      o.total++;
      if (!c.st) { o.stock++; return; }
      if (!o.proche || F.jour(c.last) >= o.dj - FIN) o.vues++;
      /* elle ne reviendrait que le jour du contrôle, ou apres */
      else if (c.st === F.REVISION && F.jour(c.due) >= o.dj && F.jour(c.due) > auj) o.loin.push(c);
    });
    const fait = D.jourDe(e, now).par;
    const L = Array.from(X.values()).filter((o) => o.k.size);
    L.forEach((o) => {
      let neuves = 0, avance = 0;
      o.k.forEach((id) => {
        const p = fait.get(id);
        if (p) { neuves += p.neuves; avance += p.avance; }
      });
      const jours = Math.max(1, o.j);
      /* nouvelles finies un peu avant, pour avoir le temps de les revoir */
      o.neuves = part(o.stock, neuves, jours - Math.min(FIN, Math.floor(jours / 3)));
      if (!o.proche) return;
      /* les moins sures d'abord */
      const r = new Map(o.loin.map((c) => [c.id, F.chances(c, now)]));
      o.avance = o.loin.map((c) => c.id).sort((a, b) => r.get(a) - r.get(b) || (a < b ? -1 : 1))
        .slice(0, part(o.loin.length, avance, jours));
    });
    return L;
  }
  D.viser(objectifs);

  /* ---------- Textes ---------- */
  const dans = (n) => (n < 1 ? t('aujourd\'hui', 'today') : n === 1 ? t('demain', 'tomorrow')
    : t('dans ' + n + ' jours', 'in ' + n + ' days'));
  const jj = (n) => (n > 0 ? t('J-', 'D-') + n : t('Jour J', 'D-day'));
  /* espaces insecables : « 9 sur 24 » n'est jamais coupe en bout de ligne */
  const point = (o) => (o.proche
    ? t('dernier tour : ', 'final round: ') + nf(o.vues) + t('\u00a0sur\u00a0', '\u00a0of\u00a0') + nf(o.total)
    : t(nf(o.vues) + (o.vues > 1 ? '\u00a0vues' : '\u00a0vue') + ' sur\u00a0' + nf(o.total),
      nf(o.vues) + '\u00a0of\u00a0' + nf(o.total) + ' seen'));
  const phrase = (o) => o.name + ' ' + dans(o.n) + '\u00a0· ' + point(o);

  /* pour les ecrans des cartes (cartes.js) : paquet -> son contrôle */
  function paquets(e) {
    const m = new Map();
    objectifs(e, Date.now()).forEach((o) => {
      o.k.forEach((id) => m.set(id, { jj: jj(o.n), texte: phrase(o), avance: o.avance }));
    });
    return m;
  }
  /* dans combien de jours commencent les derniers tours */
  const derniersTours = (e) => objectifs(e, Date.now()).filter((o) => !o.proche).map((o) => o.j - FIN);

  /* choix du contrôle dans la fenetre d'un paquet */
  function champ(ex) {
    const L = aVenir();
    return !L.length ? '' : '<label class="fc-f"><span>' + t('Pour quel contrôle ? (facultatif)',
      'For which test? (optional)') + '</span><select class="cfg-in" name="ex"><option value="">' +
      t('Aucun', 'None') + '</option>' + L.map((x) => '<option value="' + esc(x.id) + '"' +
      (x.id === ex ? ' selected' : '') + '>' + esc(x.name + ', ' + dans(x.n)) + '</option>').join('') + '</select></label>';
  }

  /* ---------- Fiche d'un contrôle (planning.js) ---------- */
  function ficheHtml(id) {
    const e = U.lues(), now = Date.now();
    if (!e || !aVenir().some((x) => x.id === id)) return '';
    const o = objectifs(e, now).find((x) => x.id === id);
    if (!o) {
      return '<button type="button" class="ghost fcx-lier" data-fcx-a="lier">' + ICO +
        t('Relier des cartes de révision', 'Link flashcards') + '</button>';
    }
    const k = Array.from(o.k), n = U.aFaire(D.comptes(e, now, k).tout);
    return '<div class="fcx-h"><b>' + t('Cartes de révision', 'Flashcards') + '</b><button type="button" class="pl-mini" ' +
      'data-fcx-a="lier">' + t('Choisir', 'Choose') + '</button></div><div class="ex-bar"><i style="transform:scaleX(' +
      (o.total ? o.vues / o.total : 0).toFixed(3) + ')"></i></div><p class="ex-sum">' + esc(k.map((x) => e.decks.get(x).name)
      .join(', ') + ' · ' + (o.total ? point(o) : t('aucune carte pour l\'instant', 'no cards yet'))) + '</p>' + (n
      ? '<button type="button" class="ex-go" data-fcx-a="rev">' + PLAY + '<span>' + esc(t('Réviser ' + U.cartes(n),
        'Review ' + U.cartes(n))) + '</span></button>'
      : o.total ? '<p class="fcx-ok">' + t('Tout est vu pour aujourd\'hui.', 'All done for today.') + '</p>' : '');
  }
  const fiche = (id) => '<section class="fcx" data-fcx="' + esc(id) + '">' + ficheHtml(id) + '</section>';

  /* quels paquets pour ce contrôle ? */
  function lier(id) {
    const e = U.lues(), x = aVenir().find((y) => y.id === id);
    if (!e || !x) return;
    /* relues au moment d'enregistrer : une autre fenetre a pu les changer */
    const noter = (ids) => (U.lues() ? D.relier(U.lues(), id, ids) : Promise.reject({ code: 'compte' }));
    /* le nouveau paquet s'ajoute a ceux deja coches */
    const nouveau = (ids) => U.formPaquet(null, (k) => {
      const p = U.paquets().find((y) => y.id === k);
      noter(ids.concat(p && p.ex === id ? k : [])).then(() => { U.maj(); U.paquet(k); }, U.rate);
    }, { subj: x.subj, ex: id });
    const L = U.paquets();
    if (!L.length) { nouveau([]); return; }
    const autre = (p) => (p.ex && p.ex !== id && aVenir().find((y) => y.id === p.ex)) || null;
    const meme = (p) => (window.JustDoExam.same(p.subj, x.subj) ? 1 : 0);
    L.sort((a, b) => meme(b) - meme(a));
    /* premiere fois : les paquets de la meme matiere sont deja coches */
    const deja = L.some((p) => p.ex === id);
    const n = new Map(L.map((p) => [p.id, 0]));
    e.cards.forEach((c) => { if (!c.del && n.has(c.k)) n.set(c.k, n.get(c.k) + 1); });
    U.fenetre('fc-form', '<form class="dlg-in"><div class="dlg-head"><h3>' + esc(x.name) + '</h3></div><p class="fc-aide">' +
      t('Choisis les paquets à savoir. Leurs nouvelles cartes seront réparties pour être toutes vues avant, puis tout ' +
        'repassera une fois dans les ' + FIN + ' derniers jours.', 'Pick the decks you need to know. Their new cards will be ' +
        'spread out so you see them all before, then everything comes up once more in the last ' + FIN + ' days.') +
      '</p><div class="fcx-l">' + L.map((p) => '<label class="fc-maj"><input type="checkbox" name="k" value="' + esc(p.id) + '"' +
        ((deja ? p.ex === id : meme(p) && !autre(p)) ? ' checked' : '') + '><span><b>' + esc(p.name) + '</b><small>' +
        esc([U.cartes(n.get(p.id)), autre(p) && t('déjà pour : ', 'already for: ') + autre(p).name].filter(Boolean).join(' · ')) +
        '</small></span></label>').join('') + '</div><button type="button" class="ghost fcx-lier" data-nv>' +
      t('Nouveau paquet', 'New deck') + '</button><div class="dlg-actions"><span class="sp"></span><button type="button" ' +
      'class="ghost" data-close>' + t('Annuler', 'Cancel') + '</button><button class="primary">' + t('Enregistrer', 'Save') +
      '</button></div></form>', (d) => {
      const coches = () => Array.from(d.querySelectorAll('[name="k"]:checked')).map((i) => i.value);
      d.querySelector('[data-nv]').onclick = () => { const ids = coches(); d.close(); nouveau(ids); };
      d.querySelector('form').onsubmit = (ev) => {
        ev.preventDefault();
        noter(coches()).then(() => { d.close(); U.maj(); }, U.rate);
      };
    });
  }

  /* combien il en reste aujourd'hui (planning : plan-idees.js) */
  let compte = null;
  function reste() {
    const e = U.lues(), now = Date.now();
    if (!e) return 0;
    if (!compte || compte.e !== e || now - compte.t > 20000) compte = { e: e, t: now, n: U.aFaire(D.comptes(e, now).tout) };
    return compte.n;
  }

  /* ---------- Accueil (accueil.js) ---------- */
  function homeHtml() {
    const e = U.lues(), now = Date.now();
    if (!e) return '';
    const c = D.comptes(e, now).tout, n = U.aFaire(c);
    if (!n) return '';
    const o = objectifs(e, now).find((x) => U.aFaire(D.comptes(e, now, Array.from(x.k)).tout));
    return '<div class="ex-card is-go fcx-home"><button type="button" class="ex-hit" data-home="cartes" aria-label="' +
      t('Cartes de révision', 'Flashcards') + '"></button><span class="fcx-i">' + ICO + '</span><span class="ex-tx"><b>' +
      esc(U.cartes(n) + t(' à réviser', ' to review')) + '</b><small>' + esc(o ? phrase(o) : U.phrase(c)) + '</small></span>' +
      '<button type="button" class="ex-play" data-fcx-a="tout" aria-label="' + t('Réviser', 'Review') + '">' + PLAY + '</button></div>';
  }

  /* ---------- Branchement ---------- */
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-fcx-a]');
    if (!b) return;
    const a = b.dataset.fcxA, s = b.closest('[data-fcx]');
    if (a === 'tout') {
      /* compte change ou cartes pas encore lues : on relit d'abord */
      (U.lues() ? Promise.resolve(true) : U.lire()).then((ok) => { if (ok) U.reviser(null); });
    } else if (a === 'lier') lier(s.dataset.fcx);
    else if (a === 'rev') {
      const e = U.lues();
      const o = e && objectifs(e, Date.now()).find((x) => x.id === s.dataset.fcx);
      if (!o) return;
      /* la fiche se ferme : la fete de la serie passerait derriere elle */
      s.closest('dialog').close();
      U.reviser(Array.from(o.k));
    }
  });
  /* les cartes ont change : fiche ouverte et badge de la serie */
  document.addEventListener('justdo:cartes', () => {
    compte = null;
    document.querySelectorAll('[data-fcx]').forEach((s) => {
      const la = s.contains(document.activeElement);
      s.innerHTML = ficheHtml(s.dataset.fcx);
      const b = la && s.querySelector('button');
      if (b) b.focus({ preventScroll: true });
    });
    if (window.paintStreak) window.paintStreak();
  });
  /* lues une fois au lancement : pour l'accueil et les fiches */
  document.addEventListener('DOMContentLoaded', () => U.lire());

  window.JustDoEtudes = { paquets: paquets, derniersTours: derniersTours, champ: champ, fiche: fiche, homeHtml: homeHtml, reste: reste };
})();
