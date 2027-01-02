/* ==========================================================================
   Just do - minimal.js (v1.19.0) : le mode minimal
   Une seule chose par jour : la tache, un bouton « 5 minutes », la serie et
   les amis. Le reste est cache, jamais efface, et revient d'un toucher.
   - On le choisit au premier lancement (depart.js) ou dans Parametres >
     Affichage. Propre a chaque appareil (justdo-minimal), comme le mode
     Performance ; index.html pose la classe avant le premier affichage.
   - La tache est une vraie tache du jour, et la seule importante : la journee
     est reussie quand elle est faite (plan-jour.js). Rien de note ? Cinq
     minutes sur ce qu'on veut font la journee (plan-reprise.js).
   - La page prend la place de l'accueil (accueil.js). Le minuteur est celui
     de la page Pomodoro, sans qu'on ait besoin de l'ouvrir.
   ========================================================================== */
(function () {
  'use strict';

  const K = 'justdo-minimal';
  const CINQ = 5;
  const H = document.documentElement;
  const t = (f, e) => (localStorage.getItem('justdo-lang') === 'en' ? e : f);
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const svg = (d, cls) => '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ETOILE = '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>';
  const COCHE = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
  const PLAY = '<path d="M8 5.5v13l10.5-6.5z"/>';
  const PAUSE = '<path d="M9 6.5v11M15 6.5v11"/>';
  const CROIX = '<path d="M7 7l10 10M17 7L7 17"/>';
  const low = (s) => String(s || '').trim().toLowerCase();
  const vib = (n) => { try { if (navigator.vibrate) navigator.vibrate(n); } catch (e) { /* */ } };

  const on = () => H.classList.contains('mn-on');
  const page = () => document.getElementById('home-view');
  /* la page du mode minimal est-elle sous les yeux ? */
  const la = () => on() && !!page() && !page().classList.contains('hidden');
  const une = () => window.JustDoPlan.une;
  /* rien de note : le nom des cinq minutes, aussi dans la page Pomodoro */
  const libre = () => t('Mes 5 minutes', 'My 5 minutes');

  /* ---------- Le minuteur, vu d'ici ----------
     pret, marche, pause, fini (les cinq minutes de CETTE tache sont faites) */
  function minuteur(u) {
    const p = window.JustDoPomo.get();
    if (p.mode !== 'focus') return { e: 'pret' };
    const nom = (s) => low(String(s || '').slice(0, 80));      /* coupe comme dans pomodoro.js */
    const sien = [nom(libre()), nom(u.c && u.c.focus)].indexOf(nom(p.subj)) >= 0;
    if (p.run) return { e: 'marche', fin: p.endAt, dur: p.dur, sien: sien, titre: p.subj };
    if (!p.paused || !sien) return { e: 'pret' };
    return { e: p.mini === 2 ? 'fini' : 'pause', rem: p.rem, dur: p.dur, sien: true };
  }
  const mmss = (s) => { const n = Math.max(0, Math.ceil(s)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
  const reste = (m) => (m.e === 'marche' ? Math.max(0, (m.fin - Date.now()) / 1000) : m.rem);

  /* ---------- Les morceaux de la page ---------- */
  function quoiHtml(u, m) {
    const c = u.c;
    if (!c) {
      return '<h3 class="mn-k">' + t('Une seule chose aujourd\'hui', 'Just one thing today') + '</h3>' +
        '<form class="mn-form" novalidate><input name="q" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="' +
        t('Ex. : un exercice de maths', 'E.g. one maths exercise') + '" aria-label="' + t('Ta tâche du jour', 'Your task for today') +
        '"><button type="submit">OK</button></form>';
    }
    const rang = u.n > 1 ? ' · ' + t(Math.min(u.n, u.f + (u.w ? 0 : 1)) + ' sur ' + u.n, Math.min(u.n, u.f + (u.w ? 0 : 1)) + ' of ' + u.n) : '';
    return '<h3 class="mn-k">' + (u.w ? svg(ETOILE) + t('Journée réussie', 'You won the day')
      : t('Ta tâche du jour', 'Your task for today')) + rang + '</h3><div class="mn-t' + (c.done && !libreC(c) ? ' is-done' : '') + '">' +
      esc(c.title) + '</div><p class="mn-w">' + (c.why ? '<span>' + esc(c.why) + '</span>' : '') +
      (u.w || m.e === 'marche' ? '' : '<button type="button" class="mn-l" data-mn="changer">' + t('Changer', 'Change') + '</button>') + '</p>';
  }

  /* le rond : un seul gros bouton, qui dit toujours ce qu'il fait */
  function rondHtml(u, m) {
    const arc = '<svg class="mn-arc" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="93" class="bg"/>' +
      '<circle cx="100" cy="100" r="93" class="av" pathLength="100" stroke-dasharray="100 100" transform="rotate(-90 100 100)"/></svg>';
    const b = (cls, grand, ico, petit, dit) => '<button type="button" class="mn-rond ' + cls + '" data-mn="go" aria-label="' + esc(dit) +
      '">' + arc + '<span class="mn-rt">' + grand + '<small>' + svg(ico) + petit + '</small></span></button>';
    if (m.e === 'marche') {
      return b('is-marche', '<b class="mn-h">' + mmss(reste(m)) + '</b>', PAUSE, t('Pause', 'Pause'), t('Mettre en pause', 'Pause the timer'));
    }
    if (m.e === 'pause') {
      return b('is-pause', '<b class="mn-h">' + mmss(reste(m)) + '</b>', PLAY, t('Reprendre', 'Resume'), t('Reprendre le minuteur', 'Resume the timer'));
    }
    if (u.w) return '<div class="mn-rond is-win">' + arc + svg(ETOILE, 'mn-star') + '</div>';
    return m.e === 'fini' ? b('is-fini', '<b>+' + CINQ + '<i>min</i></b>', PLAY, t('Encore', 'More'), t('Encore 5 minutes', 'Five more minutes'))
      : b('is-pret', '<b>' + CINQ + '<i>min</i></b>', PLAY, t('Commencer', 'Start'), t('Lancer 5 minutes', 'Start 5 minutes'));
  }

  /* une phrase, et dessous au plus un bouton et un lien */
  function mot(u, m) {
    const c = u.c;
    return esc(m.e === 'marche' ? (m.sien || !m.titre ? t('Reste dessus. Le reste peut attendre.', 'Stay on it. The rest can wait.')
      : t('En cours : ', 'Running: ') + m.titre)
      : u.w ? t('Tu peux t\'arrêter là. À demain.', 'You can stop here. See you tomorrow.')
        : m.e === 'pause' ? t('En pause. Tu reprends quand tu veux.', 'Paused. Pick it up whenever you like.')
          : m.e === 'fini' ? t(CINQ + ' minutes de faites. Tu continues, ou c\'est fait ?', CINQ + ' minutes done. Keep going, or is it done?')
            : c ? t('Juste 5 minutes. Après, tu vois si tu continues.', 'Just 5 minutes. Then you decide if you keep going.')
              : t('Rien en tête ? Lance 5 minutes sur ce que tu veux : ça suffit pour aujourd\'hui.',
                'Nothing in mind? Start 5 minutes on anything you like: that is enough for today.'));
  }
  function gestes(u, m) {
    const c = u.c;
    const b = (act, cls, ico, lab) => '<button type="button" class="' + cls + '" data-mn="' + act + '">' + ico + '<span>' + lab + '</span></button>';
    if (!u.w) return c ? b('fait', 'mn-b' + (m.e === 'fini' ? ' is-fort' : ''), svg(COCHE), t('C\'est fait', 'It\'s done')) : '';
    return (m.e === 'marche' || m.e === 'pause' ? '' : b('encore', 'mn-b', svg(PLAY), t('Encore 5 minutes', 'Five more minutes'))) +
      (c && !libreC(c) ? b('defait', 'mn-l', '', t('Pas encore fini', 'Not done yet')) : '');
  }
  /* les cinq minutes libres se cochent toutes seules : rien a decocher */
  const libreC = (c) => !!window.JustDoReprise && window.JustDoReprise.est(c);

  const cle = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function serieHtml(seul) {
    const r = window.JustDoSerie.get();
    const J = window.JustDoJours;
    const n = r.count;
    const auj = cle(new Date());
    let sem = '';
    if (seul) {        /* avec des amis, leur tableau montre deja ma semaine */
      const l = new Date();
      l.setHours(12, 0, 0, 0);
      l.setDate(l.getDate() - (l.getDay() + 6) % 7);
      for (let i = 0; i < 7; i++) {
        const k = cle(l);
        const st = J.reussie(k) ? 'win' : r.status[k] === 'j' ? 'jok' : r.act.has(k) ? 'on' : k === auj ? 'now' : k > auj ? 'next' : 'off';
        const nom = { win: t('journée réussie', 'day won'), jok: t('sauvé par un joker', 'saved by a joker'), on: t('fait', 'done'),
          now: t('pas encore fait', 'not done yet'), next: t('à venir', 'to come'), off: t('rien ce jour-là', 'nothing that day') }[st];
        const loc = t('fr-FR', 'en-GB');
        sem += '<span class="mn-j' + (k === auj ? ' auj' : '') + '"><small aria-hidden="true">' +
          esc(l.toLocaleDateString(loc, { weekday: 'narrow' })) + '</small><i class="' + st + '" role="img" aria-label="' +
          esc(l.toLocaleDateString(loc, { weekday: 'long' }) + ' : ' + nom) + '">' + (st === 'win' ? svg(ETOILE) : '') + '</i></span>';
        l.setDate(l.getDate() + 1);
      }
      sem = '<span class="mn-sem">' + sem + '</span>';
    }
    const sous = r.todayOn ? t('Aujourd\'hui compte déjà.', 'Today already counts.')
      : r.yesterday === 'j' ? t('Hier, un joker l\'a sauvée. 5 minutes, et elle repart.', 'A joker saved it yesterday. 5 minutes and it is back on.')
        : n ? t('5 minutes suffisent pour la garder.', '5 minutes are enough to keep it.')
          : t('5 minutes suffisent.', '5 minutes are enough.');
    return '<button type="button" class="mn-c mn-serie' + (r.todayOn ? ' is-on' : '') + '" data-mn="serie"><span class="mn-fl">' +
      window.JustDoSerie.FLAME + '</span><span class="mn-sx"><b>' + (n ? '<em>' + n + '</em> ' + t(n > 1 ? 'jours de série' : 'jour de série', 'day streak')
      : r.act.size ? t('Ta série repart aujourd\'hui', 'Your streak starts again today')
        : t('Ta série commence aujourd\'hui', 'Your streak starts today')) + '</b><small>' + sous + '</small></span>' + sem + '</button>';
  }

  const inviteHtml = () => '<section class="mn-c mn-inv"><div><b>' + t('À deux, on lâche moins', 'Two people quit less') + '</b><p>' +
    t('Invite un ami : chaque semaine, vos jours s\'additionnent.', 'Invite a friend: every week, your days add up.') +
    '</p></div><button type="button" class="mn-b" data-mn="amis"><span>' + t('Inviter un ami', 'Invite a friend') + '</span></button></section>';

  /* ---------- La page ----------
     Chaque morceau n'est repeint que s'il a change : rien ne clignote, et ce
     qu'on est en train d'ecrire reste. */
  let vus = {};
  let m = { e: 'pret' };
  let tic = 0;
  function pose(s, id, h) {
    const e = s.querySelector('#' + id);
    if (!e || vus[id] === h) return;
    vus[id] = h;
    /* au clavier, on reste au meme endroit */
    const f = e.contains(document.activeElement) ? document.activeElement : null;
    const act = f ? f.dataset.mn : '';
    e.innerHTML = h;
    if (!f) return;
    const b = (act && e.querySelector('[data-mn="' + act + '"]')) || e.querySelector('button, input') || s.querySelector('.mn-rond[data-mn]');
    if (b) b.focus({ preventScroll: true });
  }
  function peint(s) {
    const u = une().lit();
    m = minuteur(u);
    const A = window.JustDoAmis;
    const sem = A && A.weekHtml(true);
    s.querySelector('.mn-une').className = 'mn-c mn-une' + (u.w ? ' is-win' : '') + (m.e === 'marche' ? ' is-run' : '');
    pose(s, 'mn-hi', salut());
    pose(s, 'mn-quoi', quoiHtml(u, m));
    /* l'heure qui tourne n'est pas une raison de tout repeindre */
    pose(s, 'mn-tour', rondHtml(u, m).replace(/(<b class="mn-h">)[^<]*/, '$1'));
    pose(s, 'mn-mot', mot(u, m));
    pose(s, 'mn-acts', gestes(u, m));
    pose(s, 'mn-se', serieHtml(!/<table/.test(sem)));
    pose(s, 'mn-am', A ? A.inviteHtml() + (sem || (A.nobody() && !A.invited() ? inviteHtml() : '')) : '');
    pose(s, 'mn-nt', window.JustDoNotif ? window.JustDoNotif.homeCardHTML() : '');
    bat();
  }
  function heure() {
    const s = page();
    const h = s && s.querySelector('.mn-h');
    const a = s && s.querySelector('.mn-arc .av');
    const r = m.e === 'pret' ? 0 : reste(m);
    if (h) h.textContent = mmss(r);
    if (a) a.style.strokeDashoffset = (m.e === 'marche' || m.e === 'pause' ? 100 - Math.min(100, (1 - r / m.dur) * 100) : 0).toFixed(2);
  }
  function bat() {
    clearInterval(tic);
    tic = 0;
    heure();
    if (m.e === 'marche') tic = setInterval(() => { if (la()) heure(); else { clearInterval(tic); tic = 0; } }, 500);
  }

  function salut() {
    const d = new Date();
    const h = d.getHours();
    return '<div class="home-hello">' + (h >= 18 || h < 4 ? t('Bonsoir', 'Good evening') : t('Bonjour', h < 12 ? 'Good morning' : 'Good afternoon')) +
      '</div><div class="home-date">' + esc(d.toLocaleDateString(t('fr-FR', 'en-GB'), { weekday: 'long', day: 'numeric', month: 'long' })) + '</div>';
  }
  function rend(s) {
    if (!s.querySelector('.mn')) {
      vus = {};
      document.querySelector('#mn-back span').textContent = t('Retour', 'Back');
      s.innerHTML = '<div class="mn"><div class="home-hero mn-hi" id="mn-hi"></div><div class="mn-g"><section class="mn-c mn-une">' +
        '<div id="mn-quoi"></div><div id="mn-tour"></div><p class="mn-mot" id="mn-mot" aria-live="polite"></p>' +
        '<div class="mn-acts" id="mn-acts"></div></section>' +
        '<div class="mn-d"><div id="mn-se"></div><div id="mn-am"></div><div id="mn-nt"></div></div></div>' +
        '<p class="mn-bas"><button type="button" class="mn-l" data-mn="reglages">' + t('Paramètres', 'Settings') + '</button>' +
        '<button type="button" class="mn-l" data-mn="tout">' + t('Afficher tout Just do', 'Show all of Just do') + '</button></p></div>';
    }
    peint(s);
  }
  /* accueil.js l'appelle a chaque action, a chaque minute, et au retour */
  const rafraichit = () => { if (la() && page().querySelector('.mn')) rend(page()); };

  /* ---------- Les gestes ---------- */
  function lance(bonus) {
    const P = window.JustDoPomo;
    if (!bonus && (m.e === 'marche' || m.e === 'pause')) { P.toggle(); return; }
    if (!bonus) une().accepte();
    const u = une().lit();
    const c = bonus || u.w ? null : u.c;
    vib(8);
    window.pomoFocus({ title: c ? c.focus : libre(), color: c ? c.color : '#d4af5a', ref: c ? c.ref : '', est: 1,
      mini: true, neuf: true, ici: true });
  }
  function fait(oui) {
    const u = une().lit();
    if (!u.c) return;
    if (oui && minuteur(u).sien) window.JustDoPomo.fin();
    une().coche(oui);
    vib(oui ? 12 : 6);
    rafraichit();
  }
  function changer() {
    const L = une().autres();
    const d = document.createElement('dialog');
    d.className = 'mn-dlg';
    d.setAttribute('aria-labelledby', 'mn-dt');
    d.innerHTML = '<form class="dlg-in" novalidate><div class="dlg-head"><h3 id="mn-dt">' + t('Une seule chose aujourd\'hui', 'Just one thing today') +
      '</h3></div><div class="mn-form"><input name="q" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="' +
      t('Écris-la ici', 'Write it here') + '" aria-label="' + t('Ta tâche du jour', 'Your task for today') + '"><button type="submit">OK</button></div>' +
      (L.length ? '<div class="mn-ou"><p>' + t('Ou choisis', 'Or pick one') + '</p><ul class="mn-pick">' + L.map((c, i) => '<li><button type="button" data-i="' + i +
        '" style="--c:' + esc(c.color) + '"><b>' + esc(c.title) + '</b>' + (c.why ? '<small>' + esc(c.why) + '</small>' : '') + '</button>' +
        (c.c.task ? '<button type="button" class="mn-x" data-jette="' + i + '" aria-label="' + esc(t('Retirer : ', 'Remove: ') + c.title) + '">' + svg(CROIX) +
          '</button>' : '') + '</li>').join('') + '</ul></div>' : '') + '<div class="dlg-actions"><span class="sp"></span><button type="button" class="ghost" data-x>' + t('Annuler', 'Cancel') +
      '</button></div></form>';
    document.body.appendChild(d);
    const f = d.querySelector('form');
    const ferme = (run) => { d.close(); run(); rafraichit(); };
    f.onsubmit = (e) => {
      e.preventDefault();
      const v = f.elements.q.value.trim();
      if (v) ferme(() => une().ecrit(v)); else f.elements.q.focus();
    };
    d.addEventListener('click', (e) => {
      if (e.target === d || e.target.closest('[data-x]')) { d.close(); return; }
      const b = e.target.closest('[data-i]');
      if (b) { ferme(() => une().prend(L[+b.dataset.i].c)); return; }
      const x = e.target.closest('[data-jette]');
      if (!x) return;
      const c = L[+x.dataset.jette];
      const remet = une().jette(c.c);
      x.closest('li').remove();
      if (!d.querySelector('.mn-pick li')) d.querySelector('.mn-ou').remove();
      f.elements.q.focus();
      window.jdToast(t('Tâche retirée : ', 'Task removed: ') + c.title, t('Annuler', 'Undo'), () => { remet(); rafraichit(); });
    });
    d.addEventListener('close', () => setTimeout(() => d.remove(), 50));
    d.showModal();
  }

  /* entrer, sortir : rien n'est efface, tout se retrouve dans l'autre mode */
  function mets(v) {
    H.classList.toggle('mn-on', !!v);
    try { localStorage.setItem(K, v ? 'true' : 'false'); } catch (e) { /* plein */ }
    vus = {};
    if (window.setView) window.setView('home');
    window.scrollTo(0, 0);
  }
  function sort() {
    mets(false);
    window.jdToast(t('Te voilà dans tout Just do. Le mode minimal reste dans Paramètres.', 'Here is all of Just do. Minimal mode is still in Settings.'),
      t('Annuler', 'Undo'), () => mets(true));
  }
  function entre() {
    mets(true);
    window.jdToast(t('Mode minimal activé. Rien n\'est effacé.', 'Minimal mode is on. Nothing was deleted.'), t('Annuler', 'Undo'), () => mets(false));
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('[data-mn]') : null;
    if (!b) return;
    const a = b.dataset.mn;
    if (a === 'go') lance(false);
    else if (a === 'encore') lance(true);
    else if (a === 'fait') fait(true);
    else if (a === 'defait') fait(false);
    else if (a === 'changer') changer();
    else if (a === 'serie') window.JustDoSerie.sheet();
    else if (a === 'amis') window.JustDoBoard.friends();
    else if (a === 'reglages') window.setView('settings');
    else if (a === 'retour') window.setView('home');
    else if (a === 'tout') sort();
    else if (a === 'bascule') { if (on()) sort(); else entre(); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (!f.classList || !f.classList.contains('mn-form')) return;
    e.preventDefault();
    const v = f.elements.q.value.trim();
    if (!v) { f.elements.q.focus(); return; }
    f.elements.q.blur();
    une().ecrit(v);
    vib(8);
    rafraichit();
  });
  /* rien de note, cinq minutes faites : c'etait la chose du jour */
  document.addEventListener('justdo:pomo', (e) => {
    const d = e.detail || {};
    if (on() && d.type !== 'start' && une().assez(CINQ)) rafraichit();
  });

  /* mis en pause, coche... dans une autre fenetre */
  let tm = 0;
  window.addEventListener('storage', () => { clearTimeout(tm); tm = setTimeout(rafraichit, 120); });

  /* ---------- Ailleurs dans l'appli ---------- */
  /* « Retour » en haut des autres pages : il n'y a plus de barre d'onglets */
  const barre = document.querySelector('.topbar');
  if (barre) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'mn-back';
    b.className = 'ghost';
    b.dataset.mn = 'retour';
    b.innerHTML = svg('<path d="M15 5l-7 7 7 7"/>') + '<span></span>';
    barre.insertBefore(b, barre.firstChild);
  }

  /* Parametres > Affichage (app.js) */
  const carte = () => '<div class="st-card"><div class="st-perf-row"><div><div class="st-title">' + t('Mode minimal', 'Minimal mode') +
    '</div><p class="st-desc">' + t('Une seule tâche par jour, un bouton «\u00a05\u00a0minutes\u00a0», ta série et tes amis. Le reste est caché, rien n\'est effacé.',
      'One task a day, a "5 minutes" button, your streak and your friends. The rest is hidden, nothing is deleted.') + '</p></div>' +
    '<button type="button" class="st-toggle-btn' + (on() ? ' is-on' : '') + '" data-mn="bascule" aria-pressed="' + on() + '">' +
    (on() ? t('Activé', 'Enabled') : t('Désactivé', 'Disabled')) + '</button></div></div>';

  window.JustDoMinimal = { on: on, la: la, mets: mets, rend: rend, carte: carte };
})();
