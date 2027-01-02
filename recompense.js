/* ==========================================================================
   Just do - recompense.js (v1.18.0) : feter et revoir ses journees reussies
   - La fete : la derniere importante vient d'etre faite (evenement
     justdo:jour, plan-jour.js). Un ecran plein, trois secondes, une fois par
     jour ; toucher l'ecran le ferme. Si le meme geste vient de securiser la
     serie, la flamme (serie.js) est deja la : on y ajoute une ligne, jamais
     deux ecrans a la suite.
   - Le calendrier, dans Progres : une etoile d'or par journee reussie, un
     contour quand seule une partie des importantes est faite. Un jour sans
     rien n'est pas un echec : il reste neutre.
   Les journees viennent de jours.js. Ni points, ni deuxieme serie.
   ========================================================================== */
(function () {
  'use strict';

  const KF = 'justdo-jour-fete';       /* jour de la derniere fete (cet appareil) */
  const PALIERS = [5, 10, 25, 50, 75, 100, 150, 200, 250, 300, 365];
  const J = window.JustDoJours;
  const en = () => localStorage.getItem('justdo-lang') === 'en';
  const t = (f, e) => (en() ? e : f);
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const p2 = (n) => String(n).padStart(2, '0');
  const cle = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const date = (k) => new Date(k + 'T12:00:00');
  const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const dow = (d) => (d.getDay() + 6) % 7;                    /* lundi = 0 */
  const ecrit = (d, o) => d.toLocaleDateString(en() ? 'en-GB' : 'fr-FR', o);
  const nomMois = (k) => ecrit(date(k + (k.length === 7 ? '-01' : '')), { month: 'long' });
  const calme = () => document.documentElement.classList.contains('perf-mode') ||
    (!!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const svg = (d, cls) => '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ETOILE = '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>';
  const GAUCHE = svg('<path d="M15 6l-6 6 6 6"/>');
  const DROITE = svg('<path d="M9 6l6 6-6 6"/>');
  const OR = '<defs><linearGradient id="rc-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdf0c8"/>' +
    '<stop offset=".5" stop-color="#e6c26a"/><stop offset="1" stop-color="#bd9038"/></linearGradient></defs>';

  /* ---------- Les chiffres ---------- */
  const reussies = () => { const d = J.tous(); return Object.keys(d).filter((k) => d[k].w).sort(); };
  function parMois(L) {
    const m = {};
    L.forEach((k) => { m[k.slice(0, 7)] = (m[k.slice(0, 7)] || 0) + 1; });
    return m;
  }
  const semaine = (k) => { const a = plus(date(k), -dow(date(k))); return [0, 1, 2, 3, 4, 5, 6].map((i) => cle(plus(a, i))); };

  /* une seule phrase, avec ses vrais chiffres */
  function mot(k) {
    const L = reussies();
    const n = L.length;
    const m = parMois(L);
    const a = k.slice(0, 7);
    const ici = m[a] || 1;
    const avant = Object.keys(m).reduce((x, y) => (y < a ? Math.max(x, m[y]) : x), 0);
    if (n <= 1) return t('Ta première. Il y en aura d\'autres.', 'Your first one. More to come.');
    if (PALIERS.indexOf(n) >= 0) return t(n + ' journées réussies en tout.', n + ' days won in total.');
    if (semaine(k).every((d) => J.reussie(d))) return t('Sept sur sept cette semaine.', 'Seven out of seven this week.');
    if (avant >= 3 && ici === avant + 1) return t('C\'est ton meilleur mois.', 'Your best month so far.');
    return ici === 1 ? t('La première de ce mois-ci.', 'The first one this month.')
      : t(ici + ' journées réussies en ' + nomMois(a) + '.', ici + ' days won in ' + nomMois(a) + '.');
  }

  /* ---------- La fete ---------- */
  function arcs(n) {
    const R = 52;
    const gap = n > 1 ? 21 : 0;
    const pt = (x) => (60 + R * Math.sin(x * Math.PI / 180)).toFixed(2) + ' ' + (60 - R * Math.cos(x * Math.PI / 180)).toFixed(2);
    let h = '';
    for (let i = 0; i < n; i++) {
      const a = 360 / n * i + gap / 2;
      const z = 360 / n * (i + 1) - gap / 2;
      h += n > 1 ? '<path style="--i:' + i + '" d="M' + pt(a) + ' A' + R + ' ' + R + ' 0 ' + (z - a > 180 ? 1 : 0) + ' 1 ' + pt(z) + '"/>'
        : '<circle style="--i:0" cx="60" cy="60" r="' + R + '"/>';
    }
    return h;
  }
  function montre(k) {
    if (document.getElementById('fete-ov')) return;
    try { localStorage.setItem(KF, k); } catch (e) { /* plein */ }
    window.__jdFeteAt = Date.now();
    const c = calme();
    const r = J.lire(k) || {};
    let feu = '';
    for (let i = 0; i < 14 && !c; i++) {
      feu += '<i style="--a:' + ((i / 14) * 360 + (i % 2 ? 9 : -6)) + 'deg;--d:' + (84 + (i * 37) % 58) + 'px;--t:' +
        (0.24 + (i % 5) * 0.035).toFixed(3) + 's"></i>';
    }
    const titre = t('Journée réussie', 'You won the day');
    const ov = document.createElement('div');
    /* meme nom que la fete de la serie : les autres messages attendent deja
       qu'elle soit partie (focus.js, succes.js, pomodoro.js) */
    ov.id = 'fete-ov';
    ov.className = 'fete-ov rc-ov' + (c ? ' calm' : '');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', titre + '. ' + mot(k));
    ov.innerHTML = '<div class="fete-in"><div class="rc-an"><span class="fete-glow"></span><svg class="rc-arc" viewBox="0 0 120 120" ' +
      'aria-hidden="true">' + OR + arcs(Math.max(1, Math.min(3, r.n || 1))) + '</svg><span class="fete-sp">' + feu + '</span>' +
      svg(ETOILE, 'rc-star') + '</div><div class="rc-t">' + titre + '</div><p class="rc-m">' + esc(mot(k)) + '</p>' +
      '<ol class="rc-sem" aria-hidden="true">' + semaine(k).map((d, i) => '<li class="' + (d === k ? 'auj' : J.reussie(d) ? 'win' : d > k ? 'rc-fut' : '') +
        '" style="--i:' + i + '">' + svg(ETOILE) + '<small>' + esc(ecrit(date(d), { weekday: 'narrow' })) + '</small></li>').join('') +
      '</ol><div class="fete-tap">' + t('Touche pour continuer', 'Tap to continue') + '</div></div>';
    document.body.appendChild(ov);
    let fini = false;
    const ferme = () => {
      if (fini) return;
      fini = true;
      ov.classList.remove('show');
      ov.classList.add('out');
      document.removeEventListener('keydown', touche, true);
      setTimeout(() => ov.remove(), 420);
      paint();
    };
    /* la touche ferme l'ecran, elle ne decoche pas la tache en dessous */
    const touche = (e) => {
      if (e.key !== 'Escape' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      ferme();
    };
    ov.addEventListener('click', ferme);
    document.addEventListener('keydown', touche, true);
    requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('show')));
    try { if (!c && navigator.vibrate) navigator.vibrate([14, 70, 14, 70, 34]); } catch (e) { /* */ }
    setTimeout(ferme, c ? 2600 : 3000);
  }
  /* la flamme est la : une ligne de plus, sur le meme ecran */
  function ajoute(ov, k) {
    try { localStorage.setItem(KF, k); } catch (e) { /* plein */ }
    const box = ov.querySelector('.fete-in');
    const el = document.createElement('div');
    el.className = 'rc-plus';
    el.innerHTML = svg(ETOILE) + '<span>' + t('Journée réussie', 'You won the day') + '</span>';
    box.insertBefore(el, box.querySelector('.fete-tap'));
    ov.setAttribute('aria-label', ov.getAttribute('aria-label') + '. ' + el.textContent);
    paint();
  }

  let attend = '';                     /* une fete est prevue */
  function prevoit(k) {
    if (attend || localStorage.getItem(KF) === k) return;
    attend = k;
    setTimeout(function essai() {
      /* decochee entre-temps, ou minuit passe */
      if (cle(new Date()) !== k || !J.reussie(k)) { attend = ''; return; }
      const ov = document.getElementById('fete-ov');
      /* appli en arriere-plan, demarrage ou fenetre ouverte : juste apres */
      if (document.hidden || document.getElementById('boot') || document.querySelector('dialog[open], .fx-perfect')) {
        setTimeout(essai, 350);
      } else if (ov && !ov.classList.contains('out')) {
        attend = '';
        ajoute(ov, k);
      } else if (ov || Date.now() - (window.__jdFeteAt || 0) < 1700) setTimeout(essai, 40);
      else { attend = ''; montre(k); }
    }, 430);
  }
  document.addEventListener('justdo:jour', (e) => { if (e.detail && e.detail.k) prevoit(e.detail.k); });

  /* ---------- Le calendrier (Progres) ---------- */
  let mois = '';                       /* AAAA-MM affiche, vide = ce mois-ci */
  const P = () => window.JustDoPlan || {};
  const parJour = () => !!(P().parJour && P().parJour());

  function jourHtml(k, auj) {
    const r = J.lire(k) || {};
    const part = !r.w && !!r.ok && r.f > 0;
    const cls = 'rc-d' + (r.w ? ' win' : part ? ' part' : '') + (k === auj ? ' auj' : k > auj ? ' rc-fut' : '');
    const dit = ecrit(date(k), { weekday: 'long', day: 'numeric', month: 'long' }) + (r.w ? t(' : journée réussie', ': day won')
      : part ? t(' : ' + r.f + (r.f > 1 ? ' importantes faites sur ' : ' importante faite sur ') + r.n, ': ' + r.f + ' of ' + r.n + ' top tasks done') : '');
    const in_ = (r.w || part ? svg(ETOILE) : '') + '<b>' + Number(k.slice(8)) + '</b>';
    return parJour() && (r.w || part || k === auj)
      ? '<button type="button" class="' + cls + '" data-rc="jour" data-k="' + k + '" title="' + esc(dit) + '" aria-label="' + esc(dit) + '">' + in_ + '</button>'
      : '<span class="' + cls + '"' + (r.w || part ? ' title="' + esc(dit) + '" role="img" aria-label="' + esc(dit) + '"' : '') + '>' + in_ + '</span>';
  }
  function html() {
    const auj = cle(new Date());
    const ici = auj.slice(0, 7);
    const d = J.tous();
    const connus = Object.keys(d).filter((k) => d[k].w || d[k].ok).sort();
    const debut = connus.length ? connus[0].slice(0, 7) : ici;
    if (!mois || mois > ici || mois < debut) mois = ici;
    const a = date(mois + '-01');
    const L = reussies();
    const m = parMois(L);
    const n = m[mois] || 0;
    const top = Object.keys(m).sort().reduce((x, y) => (!x || m[y] > m[x] ? y : x), '');
    const nav = (sens, lab, ico, ok) => '<button type="button" class="rc-nav" data-rc="' + sens + '"' + (ok ? '' : ' disabled') +
      ' aria-label="' + lab + '">' + ico + '</button>';
    let grille = [0, 1, 2, 3, 4, 5, 6].map((i) => '<small aria-hidden="true">' + esc(ecrit(plus(date('2024-01-01'), i), { weekday: 'narrow' })) + '</small>').join('');
    for (let i = 0; i < dow(a); i++) grille += '<i></i>';
    for (let x = new Date(a); cle(x).slice(0, 7) === mois; x = plus(x, 1)) grille += jourHtml(cle(x), auj);
    const texte = !L.length ? '<p class="rc-vide">' + t('Une étoile pour chaque journée réussie. Fais tes 1 à 3 tâches importantes, et la première est à toi.',
      'One star for each day you win. Do your 1 to 3 top tasks and the first one is yours.') + '</p><button type="button" class="rc-go" data-rc="plan">' +
      t('Voir ma journée', 'See my day') + '</button>'
      : '<p class="rc-n"><b>' + n + '</b><span>' + t((n > 1 ? 'journées réussies' : 'journée réussie') + ' en ' + nomMois(mois),
        (n === 1 ? 'day' : 'days') + ' won in ' + nomMois(mois)) + '</span></p><ul class="rc-l">' +
        (Object.keys(m).length > 1 ? '<li>' + t('Meilleur mois', 'Best month') + '<b>' + esc(nomMois(top)) + ' · ' + m[top] + '</b></li>' : '') +
        '<li>' + t('En tout', 'In total') + '<b>' + L.length + '</b></li></ul><p class="rc-leg"><span class="win">' + svg(ETOILE) + t('réussie', 'won') +
        '</span><span class="part">' + svg(ETOILE) + t('en partie', 'partly') + '</span></p>';
    return '<div class="pg-card rc"><div class="rc-top"><span class="pg-k">' + t('Journées réussies', 'Days won') + '</span><span class="rc-mois">' +
      nav('avant', t('Mois précédent', 'Previous month'), GAUCHE, mois > debut) + '<b aria-live="polite">' +
      esc(ecrit(a, { month: 'long', year: 'numeric' })) + '</b>' + nav('apres', t('Mois suivant', 'Next month'), DROITE, mois < ici) +
      '</span></div><div class="rc-in"><div class="rc-g">' + '<svg class="rc-def" width="0" height="0" aria-hidden="true">' + OR + '</svg>' + grille +
      '</div><div class="rc-tx">' + texte + '</div></div></div>';
  }
  function paint() {
    const box = document.getElementById('pg-jours');
    if (!box) return;
    const act = document.activeElement;
    const sens = act && box.contains(act) ? act.getAttribute('data-rc') : '';
    box.innerHTML = html();
    const b = sens && box.querySelector('[data-rc="' + sens + '"]:not(:disabled)');
    if (b) b.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-rc]');
    if (!b) return;
    const a = b.getAttribute('data-rc');
    if (a === 'avant' || a === 'apres') {
      const d = date(mois + '-01');
      d.setMonth(d.getMonth() + (a === 'avant' ? -1 : 1));
      mois = cle(d).slice(0, 7);
      paint();
    } else if (a === 'jour' && P().ouvreJour) P().ouvreJour(b.getAttribute('data-k'));
    else if (a === 'plan' && window.setView) window.setView('plan');
  });

  window.JustDoRecompense = { paint: paint, montre: () => montre(cle(new Date())), mot: mot };
})();
