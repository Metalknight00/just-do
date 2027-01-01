/* ==========================================================================
   Just do - cartes.js : les écrans des cartes de révision
   Onglet Focus > Cartes : paquets, liste d'un paquet, ajout, import d'une
   liste, révision. Les données sont dans cartes-donnees.js, le calcul des
   dates dans cartes-memoire.js, les thèmes dans cartes-themes.js, le lien avec les contrôles et l'accueil dans
   cartes-etudes.js, l'échange avec le compte dans cartes-synchro.js.
   Paquet et révision s'ouvrent en fenêtre (plein écran sur téléphone) : le
   retour Android et Échap les ferment, comme partout dans l'app.
   ========================================================================== */
(function () {
  'use strict';

  const F = window.JustDoFSRS;
  const D = window.JustDoCartes;
  const en = () => (localStorage.getItem('justdo-lang') || 'fr') === 'en';
  const t = (fr, e) => (en() ? e : fr);
  const nf = (n) => Number(n).toLocaleString(en() ? 'en-GB' : 'fr-FR');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const svg = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  const I = {
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    liste: svg('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
    crayon: svg('<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/>'),
    regl: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
    dossier: svg('<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2.5h8.5A1.5 1.5 0 0 1 21 10v7.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>'),
    fleche: svg('<path d="M9 6l6 6-6 6"/>')
  };
  const NOTES = () => [t('Raté', 'Again'), t('Difficile', 'Hard'), t('Correct', 'Good'), t('Facile', 'Easy')];
  const COUL = ['#9aa4ff', '#4fd1a5', '#f0b438', '#ff8f6b', '#6cc4ff', '#e58ae0', '#a6d65c', '#ff7b93'];
  /* meme matiere, meme couleur */
  const coul = (p) => {
    const s = (p.subj || p.name).toLowerCase();
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return COUL[h % COUL.length];
  };
  const pl = (n, un, des) => nf(n) + ' ' + (n > 1 ? des : un);
  const cartes = (n) => (en() ? nf(n) + (n === 1 ? ' card' : ' cards') : pl(n, 'carte', 'cartes'));

  /* « 10 min », « 3 j », « 2 mois », « 1,4 an » */
  function delai(r) {
    if (!r.j) return Math.max(1, Math.round((r.ms || r.wt) / 60000)) + ' min';
    const j = r.j;
    if (j < 31) return j + t(' j', ' d');
    const un = (x) => nf(Math.round(x * 10) / 10);
    if (j < 365) return un(j / 30.44) + t(' mois', ' mo');
    return un(j / 365.25) + (j < 730 ? t(' an', ' yr') : t(' ans', ' yrs'));
  }
  const ERR = (e) => ({
    stockage: t('Ton navigateur bloque l\'enregistrement sur cet appareil (navigation privée ?).',
      'Your browser blocks saving on this device (private browsing?).'),
    plein: t('Plus assez de place sur l\'appareil. Rien n\'a été enregistré.',
      'Not enough space on this device. Nothing was saved.'),
    compte: t('Le compte a changé. Rouvre l\'onglet Cartes.', 'The account changed. Open the Cards tab again.'),
    conflit: t('Cette carte vient de changer ailleurs (autre fenêtre ou autre appareil).',
      'This card just changed elsewhere (another window or device).')
  }[e && e.code] || t('Ça n\'a pas marché. Rien n\'a été modifié.', 'That did not work. Nothing was changed.'));

  let E = null;                       /* l'espace lu (cartes-donnees.js) */
  let extra = { local: 0, paquets: 0, ailleurs: false };
  let lecture = null, relecture = false;
  let perime = false;                 /* la base a changé pendant une révision */
  const vue = () => document.getElementById('cartes-view');
  const ouverte = () => { const v = vue(); return !!v && !v.classList.contains('hidden'); };

  /* ---------- Fenetres et messages ---------- */
  function fenetre(cls, html, bind) {
    const d = document.createElement('dialog');
    d.className = 'fc-dlg ' + cls;
    d.innerHTML = html;
    document.body.appendChild(d);
    d.addEventListener('close', () => setTimeout(() => d.remove(), 50));
    d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) d.close(); });
    if (bind) bind(d);
    d.showModal();
    return d;
  }
  /* le message normal de l'app passerait derriere une fenetre ouverte */
  function dire(msg, label, fn) {
    const L = document.querySelectorAll('dialog.fc-dlg[open]');
    const d = L[L.length - 1];
    if (!d) { window.jdToast(msg, label, fn); return; }
    const vieux = d.querySelector('.fc-msg');
    if (vieux) vieux.remove();
    const m = document.createElement('div');
    m.className = 'fc-msg';
    m.setAttribute('role', 'status');
    m.innerHTML = '<span>' + esc(msg) + '</span>' + (label ? '<button type="button">' + esc(label) + '</button>' : '');
    if (label) m.querySelector('button').onclick = () => { m.remove(); fn(); };
    d.appendChild(m);
    setTimeout(() => m.remove(), label ? 7000 : 4500);
  }
  const rate = (e) => { dire(ERR(e)); if (e && (e.code === 'compte' || e.code === 'conflit')) relire(); };

  /* ---------- Lecture ---------- */
  function relire() {
    if (lecture) return lecture;
    lecture = Promise.all([D.lire(), D.autres()]).then((r) => {
      lecture = null;
      if (relecture) { relecture = false; return relire(); }
      E = r[0];
      extra = r[1];
      perime = false;
      if (ouverte()) accueil();
      document.dispatchEvent(new CustomEvent('justdo:cartes'));
      return E;
    }, (e) => {
      lecture = null;
      relecture = false;
      E = null;
      if (e && e.code === 'compte') return relire();
      const v = vue();
      if (v && ouverte()) v.innerHTML = '<div class="fc"><p class="fc-vide">' + esc(ERR(e)) + '</p></div>';
      return null;
    });
    return lecture;
  }
  /* compte change (connexion, deconnexion) : on ferme tout et on relit */
  function verifierCompte() {
    if (!E || E.o === D.espace()) return;
    E = null;
    document.querySelectorAll('dialog.fc-dlg[open]').forEach((d) => d.close());
    const v = vue();
    if (v) v.innerHTML = '';
    relire();
  }

  /* ---------- Accueil des cartes ---------- */
  const lesPaquets = () => Array.from(E.decks.values()).filter((p) => !p.del)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const aFaire = (c) => c.rev + c.neuves;
  function phrase(c) {
    const a = [];
    if (c.rev) a.push(nf(c.rev) + t(' à revoir', ' to review'));
    if (c.neuves) a.push(en() ? nf(c.neuves) + ' new' : pl(c.neuves, 'nouvelle', 'nouvelles'));
    return a.join(' · ');
  }
  function accueil() {
    const v = vue();
    if (!v || !E) return;
    const c = D.comptes(E, Date.now());
    const L = lesPaquets();
    const n = aFaire(c.tout);
    const ctl = window.JustDoEtudes.paquets(E);
    let h = '<div class="fc">';
    if (extra.local) {
      h += '<div class="fc-info"><p>' + esc(t(cartes(extra.local) + ' sur cet appareil, sans compte. ' +
        'Si ce sont les tiennes, range-les dans ton compte.', cartes(extra.local) + ' on this device, ' +
        'without an account. If they are yours, move them to your account.')) +
        '</p><button type="button" class="ghost" data-a="adopter">' +
        t('Les ranger dans mon compte', 'Move to my account') + '</button></div>';
    } else if (extra.ailleurs && E.o === 'local') {
      h += '<div class="fc-info"><p>' + t('Des cartes sont rangées dans un compte. Connecte-toi pour ' +
        'les retrouver.', 'Some cards are stored in an account. Log in to find them.') + '</p></div>';
    }
    if (!L.length && cherche()) {
      v.innerHTML = h + '<p class="fc-vide">' + t('On cherche tes cartes dans ton compte…',
        'Looking for your cards in your account…') + '</p></div>';
      return;
    }
    if (!L.length) {
      h += '<div class="card fc-start"><div class="fc-pile" aria-hidden="true"><i></i><i></i><i>?</i></div><h3>' +
        t('Apprends une fois, retiens longtemps', 'Learn once, remember for long') + '</h3><p>' +
        t('Une question d\'un côté, la réponse de l\'autre. L\'app te remontre chaque carte juste avant ' +
          'que tu l\'oublies.', 'A question on one side, the answer on the other. The app shows each card ' +
          'again just before you forget it.') + '</p>' +
        '<button type="button" class="primary" data-a="nouveau">' + t('Créer un paquet', 'Create a deck') +
        '</button><button type="button" class="ghost" data-a="import">' + t('Coller une liste', 'Paste a list') +
        '</button></div>' + ligneSynchro() + '</div>';
      v.innerHTML = h;
      return;
    }
    const j = E.jour.j === F.jour(Date.now()) ? E.jour : { n: 0, ok: 0, ms: 0 };
    h += '<div class="card fc-top"><div><b class="fc-n">' + nf(n) + '</b><span>' + (n
      ? (n > 1 ? t('cartes pour aujourd\'hui', 'cards for today') : t('carte pour aujourd\'hui', 'card for today'))
      : t('C\'est tout pour aujourd\'hui', 'All done for today')) + '</span><small>' + esc(n ? phrase(c.tout)
      : prochaine()) + '</small></div><button type="button" class="primary" data-a="rev"' +
      (n ? '' : ' disabled') + '>' + t('Réviser', 'Review') + '</button></div>';
    if (j.n) {
      h += '<p class="fc-fait">' + esc(t('Aujourd\'hui : ' + pl(j.n, 'réponse', 'réponses') + ', ' +
        Math.round(j.ok / j.n * 100) + ' % réussies, ' + minutes(j.ms), 'Today: ' + nf(j.n) +
        (j.n === 1 ? ' answer, ' : ' answers, ') + Math.round(j.ok / j.n * 100) + '% correct, ' + minutes(j.ms))) + '</p>';
    }
    h += '<div class="fc-h"><h3>' + t('Mes paquets', 'My decks') + '</h3>' + (L.length > 1 ? '<button type="button" ' +
      'class="ghost sm" data-th="ranger">' + I.dossier + t('Ranger', 'Sort') + '</button>' : '') + '<button type="button" class="ghost sm" ' +
      'data-a="import">' + I.liste + t('Coller une liste', 'Paste a list') + '</button><button type="button" ' +
      'class="ghost sm" data-a="nouveau">' + I.plus + t('Paquet', 'Deck') + '</button></div>';
    h += window.JustDoThemes.liste(L, c, (p) => {
      const x = c.par.get(p.id);
      return '<li><button type="button" class="fc-deck" data-deck="' + esc(p.id) + '" style="--c:' + coul(p) +
        '"><i></i><span><b>' + esc(p.name) + '</b><small>' + esc([ctl.has(p.id) && ctl.get(p.id).jj,
        p.chap, cartes(x.n)].filter(Boolean).join(' · ')) + '</small></span><em>' + (aFaire(x) ? nf(aFaire(x)) : '') + '</em>' +
        I.fleche + '</button></li>';
    });
    h += '<button type="button" class="fc-regl" data-a="regl">' + I.regl +
      t('Réglages des cartes', 'Card settings') + '</button>' + ligneSynchro() + '</div>';
    v.innerHTML = h;
  }
  /* ---------- La synchro (cartes-synchro.js) ---------- */
  const synchro = () => window.JustDoCartesSynchro && window.JustDoCartesSynchro.etat();
  /* premier échange pas encore fini : peut-être que des cartes arrivent */
  const cherche = () => { const s = synchro(); return !!s && !s.vu && (s.s === '' || s.s === 'cours'); };
  function texteSynchro() {
    const s = synchro();
    if (!s) {
      return E.o === 'local' ? t('Connecte-toi pour avoir tes cartes sur tous tes appareils',
        'Log in to get your cards on all your devices') : '';
    }
    const reste = s.n ? t(pl(s.n, 'changement attend', 'changements attendent'), nf(s.n) +
      (s.n === 1 ? ' change waiting' : ' changes waiting')) : '';
    const x = {
      cours: t('Synchronisation…', 'Syncing…'),
      ok: t('À jour dans ton compte', 'Up to date in your account'),
      net: t('Hors ligne', 'Offline') + (reste ? t(' : ', ': ') + reste : ''),
      panne: t('La synchro ne répond pas. Tes cartes sont bien sur cet appareil.',
        'Sync is not responding. Your cards are safe on this device.'),
      horloge: t('L\'heure de cet appareil est fausse : la synchro attend. Règle-la, puis touche ici.',
        'This device\'s clock is wrong, so sync is paused. Fix it, then tap here.'),
      complet: t('Plus de place dans ton compte pour tes cartes : les dernières restent sur cet appareil.',
        'No more room for your cards in your account: the latest ones stay on this device.'),
      appareil: t('Plus assez de place sur cet appareil : la synchro attend.',
        'Not enough space on this device: sync is paused.')
    }[s.s] || '';
    return x + (s.refus ? ' ' + t('(' + pl(s.refus, 'carte n\'a', 'cartes n\'ont') + ' pas pu partir)',
      '(' + cartes(s.refus) + ' could not be sent)') : '');
  }
  const ligneSynchro = () => '<button type="button" class="fc-sync" data-a="synchro"' + (texteSynchro() ? '' : ' hidden') +
    '>' + esc(texteSynchro()) + '</button>';
  document.addEventListener('justdo:cartes-synchro', () => {
    const v = vue(), b = v && v.querySelector('.fc-sync');
    if (!E || !ouverte()) return;
    /* « on cherche tes cartes » n'a pas cette ligne : l'écran se refait */
    if (!b) { if (!cherche()) accueil(); return; }
    b.textContent = texteSynchro();
    b.hidden = !b.textContent;
  });
  const minutes = (ms) => { const m = Math.round(ms / 60000); return m < 1 ? t('moins d\'1 min', 'under 1 min') : m + ' min'; };
  /* quand il y aura de nouveau quelque chose : demain (nouvelles cartes), le
     dernier tour avant un contrôle, ou la prochaine carte a revoir */
  function prochaine() {
    const now = Date.now();
    let d = Infinity;
    E.cards.forEach((c) => {
      const p = E.decks.get(c.k);
      if (!c.del && p && !p.del && c.st && c.due < d) d = c.due;
    });
    let j = d - now < Infinity ? Math.max(1, F.jour(d) - F.jour(now)) : Infinity;
    [1].concat(window.JustDoEtudes.derniersTours(E)).forEach((n) => {
      if (n < j && aFaire(D.comptes(E, F.plusJours(now, n)).tout)) j = n;
    });
    return j === Infinity ? t('Ajoute des cartes pour commencer', 'Add cards to start')
      : j === 1 ? t('La suite demain', 'More tomorrow')
        : t('La suite dans ' + j + ' jours', 'More in ' + j + ' days');
  }

  /* ---------- Un paquet ---------- */
  const PAGE = 50;
  function paquet(id) {
    let q = '', max = PAGE;
    const d = fenetre('fc-page', '', (dl) => {
      dl.dataset.deck = id;
      dl.innerHTML = '<div class="fc-in"><header class="fc-bar"><button type="button" class="fc-ic" data-close ' +
        'aria-label="' + t('Fermer', 'Close') + '">' + I.x + '</button><h3></h3><button type="button" class="fc-ic" ' +
        'data-a="edit" aria-label="' + t('Modifier le paquet', 'Edit deck') + '">' + I.crayon + '</button></header>' +
        '<p class="fc-sous"></p><p class="fc-ctl"></p><div class="fc-acts"><button type="button" class="primary" data-a="rev"></button>' +
        '<button type="button" class="ghost" data-a="carte">' + I.plus + t('Carte', 'Card') + '</button>' +
        '<button type="button" class="ghost" data-a="import">' + I.liste + t('Liste', 'List') + '</button></div>' +
        '<input type="search" class="cfg-in fc-q" autocomplete="off" placeholder="' + t('Chercher une carte', 'Search cards') +
        '" aria-label="' + t('Chercher une carte', 'Search cards') + '"><ul class="fc-cards"></ul>' +
        '<button type="button" class="ghost fc-plus" data-a="plus"></button></div>';
    });
    const peindre = () => {
      const p = E && E.decks.get(id);
      if (!p || p.del) { d.close(); return; }
      const now = Date.now();
      const c = D.comptes(E, now).par.get(id);
      d.style.setProperty('--c', coul(p));
      d.querySelector('h3').textContent = p.name;
      d.querySelector('.fc-sous').textContent = [p.subj, p.chap, cartes(c.n), phrase(c)].filter(Boolean).join(' · ');
      const ctl = window.JustDoEtudes.paquets(E).get(id);
      const lien = d.querySelector('.fc-ctl');
      lien.hidden = !ctl;
      lien.textContent = ctl ? ctl.texte : '';
      const b = d.querySelector('[data-a="rev"]');
      b.disabled = !aFaire(c);
      b.textContent = aFaire(c) ? t('Réviser (' + nf(aFaire(c)) + ')', 'Review (' + nf(aFaire(c)) + ')')
        : c.n ? t('À jour', 'Up to date') : t('Réviser', 'Review');
      const mot = q.trim().toLowerCase();
      const L = [];
      E.cards.forEach((x) => {
        if (x.k !== id || x.del) return;
        if (mot && x.q.toLowerCase().indexOf(mot) < 0 && x.a.toLowerCase().indexOf(mot) < 0) return;
        L.push(x);
      });
      L.sort((a, z) => z.n - a.n);
      d.querySelector('.fc-q').hidden = !c.n;
      d.querySelector('.fc-cards').innerHTML = L.length ? L.slice(0, max).map((x) =>
        '<li><button type="button" data-card="' + esc(x.id) + '"><span><b>' + esc(x.q) + '</b><small>' + esc(x.a) +
        '</small></span><em' + (F.due(x, now) || (ctl && ctl.avance.includes(x.id)) ? ' class="on">' + t('à revoir', 'due')
        : '>' + esc(quand(x, now))) + '</em></button></li>').join('')
        : '<li class="fc-vide">' + (mot ? t('Aucune carte ne contient ce mot.', 'No card contains this word.')
          : t('Ce paquet est vide. Ajoute une carte, ou colle une liste.', 'This deck is empty. Add a card or paste a list.')) + '</li>';
      const pb = d.querySelector('.fc-plus');
      pb.hidden = L.length <= max;
      pb.textContent = t('Afficher la suite (' + nf(L.length - max) + ')', 'Show more (' + nf(L.length - max) + ')');
    };
    const suivre = () => { if (d.open) peindre(); };
    document.addEventListener('justdo:cartes', suivre);
    d.addEventListener('close', () => { document.removeEventListener('justdo:cartes', suivre); if (ouverte()) accueil(); });
    d.querySelector('.fc-q').oninput = (e) => { q = e.target.value; max = PAGE; peindre(); };
    d.addEventListener('click', (e) => {
      const c = e.target.closest('[data-card]');
      if (c) { editer(id, c.dataset.card); return; }
      const b = e.target.closest('[data-a]');
      const a = b && b.dataset.a;
      if (a === 'edit') formPaquet(id);
      else if (a === 'carte') editer(id, null);
      else if (a === 'import') importer(id);
      else if (a === 'plus') { max += 200; peindre(); }
      else if (a === 'rev') { d.close(); reviser(id); }
    });
    peindre();
  }
  function quand(c, now) {
    if (!c.st) return t('nouvelle', 'new');
    if (c.st !== F.REVISION) return t('en cours', 'learning');
    const j = F.jour(c.due) - F.jour(now);
    return j <= 0 ? t('à revoir', 'due') : j === 1 ? t('demain', 'tomorrow') : t('dans ', 'in ') + delai({ j: j });
  }
  const majTout = () => { if (ouverte()) accueil(); document.dispatchEvent(new CustomEvent('justdo:cartes')); };

  const pied = (del) => '<div class="dlg-actions">' + (del ? '<button type="button" class="ghost danger" data-a="del">' +
    t('Supprimer', 'Delete') + '</button>' : '') + '<span class="sp"></span><button type="button" class="ghost" data-close>' +
    t('Annuler', 'Cancel') + '</button><button class="primary">' + t('Enregistrer', 'Save') + '</button></div>';

  const listeThemes = () => '<datalist id="fc-subj">' + window.JustDoThemes.themes().map((g) => '<option value="' + esc(g.nom) +
    '">').join('') + '</datalist>';
  /* debut : ce qui est deja rempli pour un nouveau paquet */
  function formPaquet(id, apres, debut) {
    const p = id ? E.decks.get(id) : Object.assign({ name: '', subj: '', chap: '', ex: '' }, debut);
    const champ = (k, lab, ph, max, plus) => '<label class="fc-f"><span>' + lab + '</span><input class="cfg-in" name="' + k +
      '" maxlength="' + max + '" value="' + esc(p[k]) + '" placeholder="' + ph + '" autocomplete="off"' + (plus || '') + '></label>';
    fenetre('fc-form', '<form class="dlg-in"><div class="dlg-head"><h3>' + (id ? t('Modifier le paquet', 'Edit deck')
      : t('Nouveau paquet', 'New deck')) + '</h3></div>' +
      champ('name', t('Nom', 'Name'), t('Ex : Dérivées', 'E.g. Derivatives'), 80, ' required') +
      champ('subj', t('Thème (facultatif)', 'Topic (optional)'), t('Ex : SVT', 'E.g. Biology'), 60, ' list="fc-subj"') +
      champ('chap', t('Chapitre (facultatif)', 'Chapter (optional)'), t('Ex : Chapitre 4', 'E.g. Chapter 4'), 60) +
      listeThemes() +
      window.JustDoEtudes.champ(p.ex) +
      pied(!!id) + '</form>', (d) => {
      const f = d.querySelector('form');
      f.onsubmit = (e) => {
        e.preventDefault();
        const x = { name: f.elements.name.value, subj: window.JustDoThemes.nom(f.elements.subj.value, id ? [id] : []), chap: f.elements.chap.value };
        if (!x.name.trim()) { f.elements.name.focus(); return; }
        if (id) x.id = id;
        /* sans contrôle a venir, le choix n'est pas montre : rien ne change */
        if (f.elements.ex) x.ex = f.elements.ex.value;
        D.paquet(E, x).then((r) => { d.close(); window.JustDoThemes.ouvrir(r.subj); majTout(); if (apres) apres(r.id); }, rate);
      };
      d.addEventListener('click', (e) => {
        if (!e.target.closest('[data-a="del"]')) return;
        D.supprimer(E, 'decks', id, true).then(() => {
          d.close();
          majTout();
          setTimeout(() => dire(t('Paquet supprimé', 'Deck deleted'), t('Annuler', 'Undo'), () =>
            D.supprimer(E, 'decks', id, false).then(majTout, rate)), 60);
        }, rate);
      });
    });
  }

  /* Nouvelle carte (la fenetre reste ouverte pour la suivante) ou correction */
  let brouillon = null;
  function editer(k, id, apres) {
    const c = id ? E.cards.get(id) : null;
    const b = !c && brouillon && brouillon.k === k ? brouillon : { q: '', a: '' };
    fenetre('fc-form', '<form class="dlg-in"><div class="dlg-head"><h3>' + (c ? t('Modifier la carte', 'Edit card')
      : t('Nouvelle carte', 'New card')) + '</h3></div><label class="fc-f"><span>' + 'Question' +
      '</span><textarea class="cfg-in" name="q" rows="3" maxlength="' + D.MAX.q + '">' + esc(c ? c.q : b.q) +
      '</textarea></label><label class="fc-f"><span>' + t('Réponse', 'Answer') + '</span><textarea class="cfg-in" name="a" rows="4" ' +
      'maxlength="' + D.MAX.a + '">' + esc(c ? c.a : b.a) + '</textarea></label><p class="fc-note" role="status"></p>' +
      (c ? '<div class="fc-histo"></div>' : '') + (c ? pied(true) : '<div class="dlg-actions"><span class="sp"></span>' +
        '<button type="button" class="ghost" data-close>' + t('Fermer', 'Close') + '</button><button class="primary">' +
        t('Ajouter', 'Add') + '</button></div>') + '</form>', (d) => {
      const f = d.querySelector('form'), q = f.elements.q, a = f.elements.a, note = d.querySelector('.fc-note');
      let vu = '', occupe = false;
      f.oninput = () => { if (!c) brouillon = { k: k, q: q.value, a: a.value }; };
      f.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); f.requestSubmit(); } };
      f.onsubmit = (e) => {
        e.preventDefault();
        if (occupe) return;
        if (!q.value.trim()) { q.focus(); return; }
        if (!a.value.trim()) { a.focus(); return; }
        const la = D.cle(q.value);
        if (vu !== la) {
          let deja = false;
          E.cards.forEach((x) => { if (x.k === k && !x.del && x.id !== id && D.cle(x.q) === la) deja = true; });
          if (deja) {
            vu = la;
            note.textContent = t('Cette question est déjà dans le paquet. Valide encore pour la garder en double.',
              'This question is already in the deck. Confirm again to keep both.');
            return;
          }
        }
        occupe = true;
        (c ? D.corriger(E, id, q.value, a.value) : D.ajouter(E, k, [{ q: q.value, a: a.value }])).then(() => {
          occupe = false;
          majTout();
          if (c) { d.close(); if (apres) apres(); return; }
          brouillon = null;
          vu = '';
          q.value = a.value = '';
          q.focus();
          note.textContent = t('Carte ajoutée. La suivante ?', 'Card added. Next one?');
        }, (x) => { occupe = false; rate(x); });
      };
      d.addEventListener('click', (e) => {
        if (!e.target.closest('[data-a="del"]')) return;
        D.supprimer(E, 'cards', id, true).then(() => {
          d.close();
          majTout();
          if (apres) apres();
          setTimeout(() => dire(t('Carte supprimée', 'Card deleted'), t('Annuler', 'Undo'), () =>
            D.supprimer(E, 'cards', id, false).then(() => { majTout(); if (apres) apres(); }, rate)), 60);
        }, rate);
      });
      if (c) D.historique(E, id).then((L) => histo(d.querySelector('.fc-histo'), L), () => {});
    });
  }
  function histo(box, L) {
    if (!L.length) return;
    const N = NOTES();
    box.innerHTML = '<details><summary>' + t('Historique (' + L.length + ')', 'History (' + L.length + ')') +
      '</summary><ul>' + L.slice().reverse().map((l) => '<li' + (l.x ? ' class="off"' : '') + '><span>' +
      esc(new Date(l.t).toLocaleDateString(en() ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })) +
      '</span><b class="g' + l.r + '">' + N[l.r - 1] + '</b><em>' + (l.x ? t('annulée', 'undone')
        : t('revoir dans ', 'next in ') + delai(l)) + '</em></li>').join('') + '</ul></details>';
  }

  /* ---------- Coller une liste ---------- */
  function importer(k) {
    let txt = '', res = null, tri = null, pose = 0, occupe = false;
    const G = window.JustDoThemes.groupes(lesPaquets());
    const option = (p) => '<option value="' + esc(p.id) + '"' + (p.id === k ? ' selected' : '') + '>' + esc(p.name) + '</option>';
    fenetre('fc-form fc-imp', '<form class="dlg-in"><div class="dlg-head"><h3>' + t('Coller une liste', 'Paste a list') +
      '</h3></div><p class="fc-aide">' + t('Une carte par ligne : la question, un point-virgule, la réponse. ' +
        'Les listes d\'Anki, d\'Excel et de Quizlet marchent aussi.', 'One card per line: the question, a semicolon, ' +
        'the answer. Lists from Anki, Excel and Quizlet work too.') + '</p><textarea class="cfg-in" name="txt" rows="6" ' +
      'spellcheck="false" aria-label="' + t('Ta liste', 'Your list') + '" placeholder="' +
      t('Capitale du Japon ; Tokyo', 'Capital of Japan ; Tokyo') + '"></textarea>' +
      '<div class="fc-ligne"><label class="ghost fc-file">' + t('Choisir un fichier', 'Choose a file') +
      '<input type="file" accept=".txt,.csv,.tsv,text/plain,text/csv"></label><select class="cfg-in" name="sep" aria-label="' +
      t('Séparateur', 'Separator') + '"><option value="">' + t('Séparateur : auto', 'Separator: auto') + '</option>' +
      '<option value=";">' + t('Point-virgule', 'Semicolon') + ' ;</option><option value="&#9;">' + t('Tabulation', 'Tab') +
      '</option><option value="::">::</option><option value="|">|</option><option value=",">' + t('Virgule', 'Comma') +
      ' ,</option></select></div><label class="fc-f"><span>' + t('Dans le paquet', 'Into deck') + '</span>' +
      '<select class="cfg-in" name="k">' + G.map((g) => (G.length === 1 && !g.k ? g.L.map(option).join('')
        : '<optgroup label="' + esc(g.nom) + '">' + g.L.map(option).join('') + '</optgroup>')).join('') + '<option value=""' + (k ? '' : ' selected') + '>' +
      t('+ Nouveau paquet', '+ New deck') + '</option></select></label><input class="cfg-in fc-nom" name="nom" maxlength="80" ' +
      'placeholder="' + t('Nom du paquet', 'Deck name') + '" aria-label="' + t('Nom du paquet', 'Deck name') + '" autocomplete="off">' +
      '<input class="cfg-in fc-nom" name="th" maxlength="60" placeholder="' + t('Thème (facultatif)', 'Topic (optional)') +
      '" aria-label="' + t('Thème (facultatif)', 'Topic (optional)') + '" autocomplete="off" list="fc-subj">' + listeThemes() + '<div class="fc-res" role="status"></div>' +
      '<label class="fc-maj" hidden><input type="checkbox" name="maj"><span></span></label>' +
      '<div class="dlg-actions"><span class="sp"></span><button type="button" class="ghost" data-close>' + t('Annuler', 'Cancel') +
      '</button><button class="primary" disabled>' + t('Ajouter', 'Add') + '</button></div></form>', (d) => {
      const f = d.querySelector('form'), el = f.elements, go = f.querySelector('.primary');
      const WHY = { sep: t('pas de séparateur', 'no separator'), q: t('question vide', 'empty question'),
        a: t('réponse vide', 'empty answer'), long: t('trop longue', 'too long'),
        max: t('au-delà de ' + nf(D.MAX.cartes) + ' cartes', 'over ' + nf(D.MAX.cartes) + ' cards') };
      const montrer = () => {
        const box = d.querySelector('.fc-res'), maj = d.querySelector('.fc-maj');
        el.nom.hidden = el.th.hidden = !!el.k.value;
        res = txt.trim() ? D.analyser(txt, el.sep.value) : null;
        tri = res && D.trier(E, el.k.value, res.L);
        maj.hidden = !(tri && tri.autres.length);
        if (!res) { box.innerHTML = ''; go.disabled = true; go.textContent = t('Ajouter', 'Add'); return; }
        if (res.trop) {
          box.innerHTML = '<p class="bad">' + t('Ce texte est trop gros (8 Mo au plus).', 'This text is too big (8 MB max).') + '</p>';
          go.disabled = true;
          return;
        }
        const n = tri.neuves.length + (el.maj.checked ? tri.autres.length : 0);
        if (tri.autres.length) {
          maj.querySelector('span').textContent = t(
            pl(tri.autres.length, 'carte existe déjà', 'cartes existent déjà') + ' avec une autre réponse : la remplacer',
            nf(tri.autres.length) + ' already there with a different answer: replace it');
        }
        box.innerHTML = '<p><b>' + (en() ? nf(tri.neuves.length) + ' new cards' : pl(tri.neuves.length, 'nouvelle carte', 'nouvelles cartes')) +
          '</b>' + (tri.pareilles ? t(' · ' + pl(tri.pareilles, 'doublon ignoré', 'doublons ignorés'),
          ' · ' + nf(tri.pareilles) + ' duplicates skipped') : '') + '</p>' +
          tri.neuves.slice(0, 3).map((x) => '<div class="fc-ex"><b>' + esc(x.q.slice(0, 160)) + '</b><span>' +
            esc(x.a.slice(0, 160)) + '</span></div>').join('') + (res.pb.length
          ? '<details><summary>' + t(pl(res.pb.length, 'ligne ignorée', 'lignes ignorées'), nf(res.pb.length) + ' lines skipped') +
            '</summary><ul>' + res.pb.slice(0, 20).map((x) => '<li>' + t('Ligne ', 'Line ') + nf(x.l) + ', ' + WHY[x.why] +
            ' : <q>' + esc(x.txt) + '</q></li>').join('') + (res.pb.length > 20 ? '<li>…</li>' : '') + '</ul></details>' : '');
        go.disabled = !n;
        go.textContent = n ? t('Ajouter ' + cartes(n), 'Add ' + cartes(n)) : t('Ajouter', 'Add');
      };
      const bientot = () => { clearTimeout(pose); pose = setTimeout(montrer, 180); };
      el.txt.oninput = () => { txt = el.txt.value; bientot(); };
      el.sep.onchange = el.k.onchange = el.maj.onchange = montrer;
      d.querySelector('.fc-file input').onchange = (e) => {
        const x = e.target.files && e.target.files[0];
        if (!x) return;
        if (x.size > 8 * 1024 * 1024) { dire(t('Ce fichier est trop gros (8 Mo au plus).', 'This file is too big (8 MB max).')); return; }
        x.arrayBuffer().then((b) => {
          const u = new Uint8Array(b);
          let s;
          /* Excel sous Windows enregistre souvent en UTF-16 ou en windows-1252 */
          if (u[0] === 0xff && u[1] === 0xfe) s = new TextDecoder('utf-16le').decode(b);
          else if (u[0] === 0xfe && u[1] === 0xff) s = new TextDecoder('utf-16be').decode(b);
          else {
            try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); }
            catch (z) { s = new TextDecoder('windows-1252').decode(b); }
          }
          txt = s;
          el.txt.value = s.length > 20000 ? s.slice(0, 20000) + '\n…' : s;
          if (!el.k.value && !el.nom.value) el.nom.value = x.name.replace(/\.[^.]+$/, '').slice(0, 80);
          montrer();
        }, () => dire(t('Fichier illisible.', 'Unreadable file.')));
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        clearTimeout(pose);
        montrer();
        if (occupe || go.disabled) return;
        if (!el.k.value && !el.nom.value.trim()) { el.nom.focus(); return; }
        occupe = true;
        go.disabled = true;
        const L2 = tri.neuves, maj = el.maj.checked ? tri.autres : [];
        (el.k.value ? Promise.resolve({ id: el.k.value }) : D.paquet(E, { name: el.nom.value, subj: window.JustDoThemes.nom(el.th.value) })).then((p) => {
          /* le paquet existe : si la suite echoue, un nouvel essai ne le recree pas */
          if (!el.k.value) { el.k.add(new Option(p.name, p.id, true, true), 0); el.k.value = p.id; el.nom.hidden = el.th.hidden = true; }
          window.JustDoThemes.ouvrir((E.decks.get(p.id) || p).subj);
          return D.ajouter(E, p.id, L2, maj);
        }).then((r) => {
          d.close();
          majTout();
          setTimeout(() => dire(t(cartes(r.length) + (r.length > 1 ? ' enregistrées' : ' enregistrée'), cartes(r.length) + ' saved')), 60);
        }, (x) => { occupe = false; go.disabled = false; rate(x); });
      };
      montrer();
    });
  }

  /* ---------- Reviser ---------- */
  /* pendant un Pomodoro, c'est lui qui compte le temps (serie) */
  const pomo = () => {
    const p = window.JustDoPomo && window.JustDoPomo.get();
    return !!p && p.run && p.mode === 'focus';
  };
  /* k : un paquet, une liste de paquets, ou null pour tout */
  function reviser(k) {
    let c = null, retourne = false, vu = 0, pret = 0, occupe = false, pris = false;
    const faites = [];
    const d = fenetre('fc-page fc-rev', '<div class="fc-in" data-noswipe><header class="fc-bar"><button type="button" class="fc-ic" ' +
      'data-close aria-label="' + t('Arrêter', 'Stop') + '">' + I.x + '</button><div class="fc-prog"><i></i></div><span class="fc-reste"></span>' +
      '<button type="button" class="fc-ic" data-a="undo" aria-label="' + t('Annuler la dernière réponse', 'Undo last answer') + '">' + I.undo +
      '</button><button type="button" class="fc-ic" data-a="edit" aria-label="' + t('Modifier la carte', 'Edit card') + '">' + I.crayon +
      '</button></header><div class="fc-face" tabindex="-1"></div><footer class="fc-notes"></footer></div>');
    const $ = (s) => d.querySelector(s);
    const reste = () => aFaire(D.comptes(E, Date.now(), k).tout);
    const barre = () => {
      const r = reste();
      const n = faites.length;
      $('.fc-reste').textContent = r ? t('encore ' + nf(r), nf(r) + ' left') : '';
      $('.fc-prog i').style.transform = 'scaleX(' + (n + r ? n / (n + r) : 1).toFixed(3) + ')';
      $('[data-a="undo"]').disabled = !n;
      $('[data-a="edit"]').disabled = !c;
    };
    /* voulue : la carte d'une reponse annulee, a remontrer tout de suite */
    const suite = (voulue) => {
      /* la synchro a apporté du nouveau : on relit avant de choisir la carte */
      if (perime && !lecture) {
        perime = false;
        occupe = true;
        relire().then(() => { occupe = false; if (d.open) suite(voulue && E && E.cards.get(voulue.id)); });
        return;
      }
      if (!E) { d.close(); return; }
      c = voulue || D.suivante(E, k, Date.now());
      retourne = false;
      if (!c) { fin(); return; }
      const p = E.decks.get(c.k);
      d.style.setProperty('--c', coul(p));
      $('.fc-face').innerHTML = '<small>' + esc(p.name) + (c.st ? '' : ' · ' + t('nouvelle', 'new')) + '</small>' +
        '<div class="fc-qq">' + esc(c.q) + '</div>';
      $('.fc-face').scrollTop = 0;
      $('.fc-notes').innerHTML = '<button type="button" class="primary fc-voir" data-a="voir">' +
        t('Voir la réponse', 'Show answer') + '</button>';
      vu = Date.now();
      pris = pomo();
      pret = vu + 200;
      barre();
      $('.fc-voir').focus({ preventScroll: true });
    };
    const voir = () => {
      if (!c || retourne) return;
      retourne = true;
      /* pas de note par erreur en touchant deux fois « Voir la réponse » */
      pret = Date.now() + 300;
      $('.fc-face').insertAdjacentHTML('beforeend', '<hr><div class="fc-aa" role="status">' + esc(c.a) + '</div>');
      const A = D.apercu(E, c, Date.now()), N = NOTES();
      $('.fc-notes').innerHTML = '<div class="fc-g4" role="group" aria-label="' + t('Tu t\'en souvenais ?', 'Did you remember?') + '">' +
        N.map((x, i) => '<button type="button" class="g' + (i + 1) + '" data-g="' + (i + 1) + '"><b>' + x + '</b><small>' +
          delai(A[i]) + '</small></button>').join('') + '</div>';
      $('.fc-face').focus({ preventScroll: true });
    };
    const noter = (g) => {
      const now = Date.now();
      if (!c || !retourne || occupe || now < pret) return;
      occupe = true;
      D.repondre(E, c.id, g, now, now - vu, pris || pomo()).then((l) => {
        occupe = false;
        faites.push(l);
        suite();
      }, (x) => { occupe = false; dire(ERR(x)); if (x.code === 'conflit' || x.code === 'compte') relire().then(() => suite()); });
    };
    const defaire = () => {
      const l = faites[faites.length - 1];
      if (!l || occupe) return;
      occupe = true;
      D.annuler(E, l).then((x) => {
        occupe = false;
        faites.pop();
        suite(x);
      }, (x) => { occupe = false; dire(ERR(x)); if (x.code === 'conflit') { faites.pop(); relire().then(() => suite()); } });
    };
    const fin = () => {
      const n = faites.length;
      const ok = faites.filter((l) => l.r > 1).length;
      const ms = faites.reduce((a, l) => a + Math.min(l.ms, 60000), 0);
      const stock = D.comptes(E, Date.now(), k).tout.stock;
      /* une partie des paquets seulement : ce qu'il reste dans les autres */
      const autres = k ? aFaire(D.comptes(E, Date.now()).tout) : 0;
      $('.fc-face').innerHTML = '<div class="fc-fin"><h3>' + (autres ? t('C\'est fait', 'Done')
        : t('C\'est fait pour aujourd\'hui', 'Done for today')) + '</h3>' + (n
        ? '<p><b>' + nf(n) + '</b> ' + (n > 1 ? t('réponses', 'answers') : t('réponse', 'answer')) + '</p><p><b>' + Math.round(ok / n * 100) +
          (en() ? '%' : ' %') + '</b> ' + t('réussies', 'correct') + '</p><p><b>' + minutes(ms) + '</b></p>' : '') +
        '<small>' + esc(autres ? t('Il reste ' + cartes(autres) + ' dans tes autres paquets',
          cartes(autres) + ' left in your other decks') : prochaine()) + '</small>' + ligneSerie() + '</div>';
      $('.fc-notes').innerHTML = (stock ? '<button type="button" class="ghost" data-a="encore">' +
        t('Encore 10 nouvelles', '10 more new cards') + '</button>' : '') +
        '<button type="button" class="primary" data-close>' + t('Terminer', 'Finish') + '</button>';
      barre();
      $('.fc-notes .primary').focus({ preventScroll: true });
    };
    d.addEventListener('click', (e) => {
      const g = e.target.closest('[data-g]');
      if (g) { noter(Number(g.dataset.g)); return; }
      const b = e.target.closest('[data-a]');
      const a = b && b.dataset.a;
      if (a === 'voir') voir();
      else if (a === 'undo') defaire();
      else if (a === 'edit' && c) {
        const id = c.id;
        editer(c.k, id, () => {
          const n = E.cards.get(id);
          if (n && !n.del && c && c.id === id) {
            c = n;
            $('.fc-qq').textContent = n.q;
            if (retourne) $('.fc-aa').textContent = n.a;
          } else suite();
        });
      } else if (a === 'encore') D.encore(E, 10, Date.now()).then(() => suite(), rate);
    });
    d.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !c) return;
      if (e.key === ' ' || e.key === 'Enter') {
        /* un bouton atteint au clavier garde son role */
        if (e.target.closest('button') && !e.target.closest('.fc-voir')) return;
        e.preventDefault();
        if (!retourne) voir();
        else noter(3);
      } else if (retourne && e.key >= '1' && e.key <= '4') { e.preventDefault(); noter(Number(e.key)); }
      else if (e.key.toLowerCase() === 'z') { e.preventDefault(); defaire(); }
    });
    d.addEventListener('close', () => {
      c = null;
      if (perime) relire();
      majTout();
      /* la fete de la serie passerait derriere la fenetre : on attend sa fermeture */
      const j = D.annoncer();
      if (j) document.dispatchEvent(new CustomEvent('justdo:action', { detail: { kind: 'cartes', date: j } }));
    });
    suite();
  }
  /* ecran de fin : la serie, s'il y a quelque chose a en dire */
  function ligneSerie() {
    const s = D.serie(E, Date.now());
    const r = window.JustDoSerie && window.JustDoSerie.get();
    const sec = Math.floor(s.ms / 1000);
    const txt = s.ok ? t('Ta série est validée pour aujourd\'hui.', 'Your streak is safe for today.')
      : !r || r.todayOn || !sec || s.ms >= s.min ? ''
        : t('Pour ta série, il faut au moins 2 minutes de révision. Tu en es à ',
          'Your streak needs at least 2 minutes of review. You are at ') +
          (sec < 60 ? sec + ' s' : '1 min ' + (sec % 60 ? sec % 60 + ' s' : '')).trim() + '.';
    return txt ? '<small>' + esc(txt) + '</small>' : '';
  }

  /* ---------- Reglages ---------- */
  function reglages() {
    const o = E.opts;
    const choix = (L, v, f) => L.concat(L.includes(v) ? [] : [v]).sort((a, b) => a - b).map((x) => '<option value="' + x + '"' +
      (x === v ? ' selected' : '') + '>' + f(x) + '</option>').join('');
    fenetre('fc-form', '<form class="dlg-in"><div class="dlg-head"><h3>' + t('Réglages des cartes', 'Card settings') + '</h3></div>' +
      '<label class="fc-f"><span>' + t('Nouvelles cartes par jour', 'New cards per day') + '</span><select class="cfg-in" name="n">' +
      choix([0, 5, 10, 20, 30, 50, 100], o.neuves, nf) + '</select></label><p class="fc-aide">' +
      t('Chaque nouvelle carte revient plusieurs fois ensuite. 20 par jour, c\'est déjà bien.',
        'Each new card comes back several times. 20 a day is already plenty.') + '</p>' +
      '<label class="fc-f"><span>' + t('Mémoire visée', 'Target memory') + '</span><select class="cfg-in" name="r">' +
      choix([80, 85, 90, 95], Math.round(o.ret * 100), (x) => x + (en() ? '%' : ' %')) + '</select></label><p class="fc-aide">' +
      t('À 90 %, tu te souviens de 9 cartes sur 10 quand elles reviennent. Plus haut : plus de révisions.',
        'At 90%, you remember 9 cards out of 10 when they come back. Higher means more reviews.') + '</p>' +
      '<div class="fc-f"><span>' + t('Et la série ?', 'What about the streak?') + '</span></div><p class="fc-aide">' +
      t('Un jour compte après 5 minutes de révision, ou quand tout est fait, avec 2 minutes au moins. Une carte ' +
        'compte pour 60 secondes au plus. Pendant un Pomodoro, c\'est lui qui compte. Les cartes ne donnent pas de points.',
      'A day counts after 5 minutes of review, or once everything is done, with at least 2 minutes. One card counts ' +
        'for 60 seconds at most. During a Pomodoro, the Pomodoro counts instead. Cards give no points.') + '</p>' +
      pied(false) + '</form>', (d) => {
      const f = d.querySelector('form');
      f.onsubmit = (e) => {
        e.preventDefault();
        D.options(E, { neuves: Number(f.elements.n.value), ret: Number(f.elements.r.value) / 100 })
          .then(() => { d.close(); majTout(); }, rate);
      };
    });
  }

  /* ---------- Branchement ---------- */
  const v0 = vue();
  if (v0) {
    v0.addEventListener('click', (e) => {
      verifierCompte();
      if (!E || window.JustDoThemes.clic(e)) return;
      const p = e.target.closest('[data-deck]');
      if (p) { paquet(p.dataset.deck); return; }
      const b = e.target.closest('[data-a]');
      const a = b && b.dataset.a;
      if (a === 'nouveau') formPaquet(null, (id) => paquet(id));
      else if (a === 'import') importer(null);
      else if (a === 'rev') reviser(null);
      else if (a === 'regl') reglages();
      else if (a === 'synchro') {
        if (synchro()) window.JustDoCartesSynchro.maintenant();
        else window.justdoOpenAccount();
      }
      else if (a === 'adopter') {
        b.disabled = true;
        D.adopter().then(() => relire()).then(() => dire(t('Cartes rangées dans ton compte', 'Cards moved to your account')),
          (x) => { b.disabled = false; rate(x); });
      }
    });
  }
  document.addEventListener('close', () => setTimeout(verifierCompte, 0), true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    verifierCompte();
    if (E && ouverte() && !document.querySelector('dialog[open]')) accueil();
  });
  D.change(() => {
    if (lecture) relecture = true;      /* celle en cours est deja depassee */
    else if (document.querySelector('dialog.fc-rev[open]')) perime = true;
    else if (E) relire();
  });

  /* pour cartes-themes.js et cartes-etudes.js */
  window.JustDoCartesUI = {
    /* les cartes du compte en cours, ou null (pas encore lues) */
    lues: () => (E && E.o === D.espace() ? E : null),
    lire: relire, paquets: lesPaquets, paquet: paquet, formPaquet: formPaquet, reviser: reviser,
    fenetre: fenetre, dire: dire, rate: rate, maj: majTout, aFaire: aFaire, phrase: phrase, cartes: cartes,
    t: t, nf: nf, esc: esc, svg: svg
  };

  window.EXTRA_VIEWS = window.EXTRA_VIEWS || {};
  window.EXTRA_VIEWS.cartes = {
    el: '#cartes-view',
    title: () => t('Cartes de révision', 'Flashcards'),
    show: () => {
      verifierCompte();
      if (E) accueil();
      relire();
      if (window.JustDoCartesSynchro) window.JustDoCartesSynchro.ouvrir();
    }
  };
})();
