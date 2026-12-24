/* ==========================================================================
   Just do - succes.js (v1.11.0) : les succès à débloquer
   21 succès calculés à partir de ce que l'app sait déjà (série, focus,
   sommeil, sport, Planifier...). Carte dans Progrès : « Succès 7/21 »,
   les 3 prochains à portée de main, et tout le tableau au toucher.
   Un succès débloqué s'annonce une fois. Clé 'justdo-succes' =
   { id: date } (synchronisée : on garde la date la plus ancienne).
   ========================================================================== */
(function () {
  'use strict';

  const K = 'justdo-succes';
  const en = () => (localStorage.getItem('justdo-lang') || 'fr') === 'en';
  const t = (fr, e) => (en() ? e : fr);
  const get = (k, d) => {
    try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }
    catch (e) { return d; }
  };
  /* store (app.js) : enregistre et envoie vers le compte */
  const save = (k, v) => {
    if (typeof store === 'object' && store && store.set) store.set(k, v);
    else localStorage.setItem(k, JSON.stringify(v));
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const svg = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  const I = {
    flame: '<path d="M12 2.5c.6 3.6 4.9 5.6 4.9 10.6A4.9 4.9 0 0 1 12 18a4.9 4.9 0 0 1-4.9-4.9c0-2.5 1.4-3.9 2.5-5 .2 1.7 1 2.8 2.1 3.3C11.4 8.7 11.2 5.3 12 2.5z"/><path d="M8 21h8"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
    gym: '<path d="M6.5 6.5l11 11M3 10l7-7M14 21l7-7M2 6l4-4M18 22l4-4"/>',
    work: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5h6v2M3 12.5h18"/>',
    grid: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9"/>',
    star: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    hour: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    step: '<path d="M5 19h4v-4h4v-4h4V7h3"/>'
  };

  /* ---------- Ce que l'app sait ---------- */
  function stats() {
    const s = { best: 0, pomo: 0, min: 0, perfect: 0, nights: 0, gym: 0, prodH: 0,
      tt: false, tasks: 0, voeu: false, cd: false };
    try {
      const r = window.JustDoSerie && window.JustDoSerie.get();
      if (r) s.best = Math.max(r.best || 0, r.count || 0);
    } catch (e) { /* */ }
    const ps = get('justdo-pomo-stats', {}) || {};
    s.pomo = Number(ps.sessions) || 0;
    s.min = Number(ps.totalMinutes) || 0;
    s.perfect = get('justdo-focus-parfait', 0) | 0;
    const d = get('justdo-data', {}) || {};
    Object.keys(d.sleep || {}).forEach((k) => {
      const v = Number(d.sleep[k] && d.sleep[k].value);
      if (v >= 8 && v <= 9) s.nights++;
    });
    Object.keys(d.gym || {}).forEach((k) => {
      const r = d.gym[k];
      if (!r) return;
      s.gym += Array.isArray(r.cats) && r.cats.length ? r.cats.length : 1;
    });
    Object.keys(d.prod || {}).forEach((k) => { s.prodH += Number(d.prod[k] && d.prod[k].value) || 0; });
    const p = get('justdo-discipline-plan', null);
    if (p) {
      s.tt = !!(p.timetable && p.timetable.classes && p.timetable.classes.length) || !!p.routine;
      Object.keys(p.agenda || {}).forEach((k) => {
        (p.agenda[k] || []).forEach((x) => { if (x && x.done) s.tasks++; });
      });
    }
    const v = get('justdo-voeu', null);
    s.voeu = !!(v && v.text && String(v.text).trim());
    const c = get('justdo-countdown', null);
    s.cd = !!(c && Array.isArray(c.list) && c.list.length) ||
      !!(p && Array.isArray(p.exams) && p.exams.length);
    return s;
  }

  /* [id, icône, couleur, titre FR, titre EN, objectif FR, objectif EN, valeur, cible] */
  const LIST = () => {
    const s = stats();
    const A = (id, ico, col, fr, e, dfr, den, val, goal) =>
      ({ id: id, ico: ico, col: col, name: t(fr, e), desc: t(dfr, den), val: Math.min(val, goal), goal: goal });
    return [
      A('s1', I.step, '#ff8c42', 'Premier pas', 'First step', 'Une première journée gagnée', 'Win your first day', s.best, 1),
      A('s3', I.flame, '#ff8c42', 'Lancé', 'On a roll', '3 jours de série', '3-day streak', s.best, 3),
      A('s7', I.flame, '#ff8c42', 'Une semaine', 'One week', '7 jours de série', '7-day streak', s.best, 7),
      A('s14', I.flame, '#ff7a45', 'Deux semaines', 'Two weeks', '14 jours de série', '14-day streak', s.best, 14),
      A('s30', I.flame, '#ff6a3d', 'Un mois de fer', 'Iron month', '30 jours de série', '30-day streak', s.best, 30),
      A('s60', I.flame, '#ff5a36', 'Inarrêtable', 'Unstoppable', '60 jours de série', '60-day streak', s.best, 60),
      A('s100', I.crown, '#ffd479', 'Centurion', 'Centurion', '100 jours de série', '100-day streak', s.best, 100),
      A('p1', I.timer, '#9aa4ff', 'Premier focus', 'First focus', 'Un pomodoro terminé', 'One pomodoro done', s.pomo, 1),
      A('p25', I.timer, '#9aa4ff', 'Machine', 'Machine', '25 pomodoros', '25 pomodoros', s.pomo, 25),
      A('p100', I.timer, '#8a95ff', 'Moine', 'Monk', '100 pomodoros', '100 pomodoros', s.pomo, 100),
      A('h100', I.hour, '#8a95ff', '100 heures', '100 hours', '100 h de focus', '100 h of focus', Math.floor(s.min / 60), 100),
      A('z1', I.lock, '#c9ceff', 'Focus parfait', 'Perfect focus', 'Un focus sans sortir de l\'app (mode moine)', 'A focus without leaving the app (monk mode)', s.perfect, 1),
      A('z10', I.lock, '#c9ceff', 'Zen absolu', 'Absolute zen', '10 focus parfaits', '10 perfect focus sessions', s.perfect, 10),
      A('n10', I.moon, '#7891ff', 'Nuits de champion', 'Champion nights', '10 nuits entre 8 et 9 h', '10 nights of 8 to 9 h', s.nights, 10),
      A('g10', I.gym, '#ff6b6b', 'Athlète', 'Athlete', '10 séances de sport', '10 workouts', s.gym, 10),
      A('g50', I.gym, '#ff5b5b', 'Bête de salle', 'Gym beast', '50 séances de sport', '50 workouts', s.gym, 50),
      A('w50', I.work, '#2dd47b', 'Bosseur', 'Grinder', '50 h de travail notées', '50 h of work logged', Math.floor(s.prodH), 50),
      A('tt', I.grid, '#d4af5a', 'Architecte', 'Architect', 'Ta semaine planifiée', 'Your week planned', s.tt ? 1 : 0, 1),
      A('t25', I.check, '#d4af5a', 'Exécuteur', 'Executor', '25 tâches cochées', '25 tasks done', s.tasks, 25),
      A('v', I.star, '#f0b438', 'Le vœu', 'The vow', 'Écrire qui tu veux devenir', 'Write who you want to become', s.voeu ? 1 : 0, 1),
      A('cd', I.hour, '#f3d48a', 'Le compte est bon', 'Countdown on', 'Un compte à rebours ou un contrôle noté', 'Add a countdown or a test', s.cd ? 1 : 0, 1)
    ];
  };

  /* ---------- Débloquer (et l'annoncer une fois) ---------- */
  let checking = false;
  function check(list) {
    if (checking) return;
    checking = true;
    try {
      const had = get(K, null);
      const got = Object.assign({}, had || {});
      const fresh = [];
      /* date d'ici : a 0 h 30, l'heure anglaise donnait encore la veille */
      const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
      const today = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
      (Array.isArray(list) ? list : LIST()).forEach((a) => {
        if (a.val >= a.goal && !got[a.id]) { got[a.id] = today; fresh.push(a); }
      });
      if (fresh.length || !had) save(K, got);
      /* première fois : on range sans fêter tout ce qui était déjà fait */
      if (had && fresh.length) {
        const a = fresh[fresh.length - 1], n = fresh.length;
        if (window.JustDoAfter) window.JustDoAfter(() => announce(a, n), 1700);
        else announce(a, n);
      }
    } catch (e) { /* */ }
    checking = false;
  }

  function announce(a, n) {
    const el = document.createElement('div');
    el.className = 'sc-pop';
    el.setAttribute('role', 'status');
    el.style.setProperty('--c', a.col);
    el.innerHTML = '<span class="sc-pop-ico">' + svg(a.ico) + '</span><span><small>' +
      (n > 1 ? t(n + ' succès débloqués', n + ' achievements unlocked')
        : t('Succès débloqué', 'Achievement unlocked')) + '</small><b>' + esc(a.name) +
      '</b></span>';
    document.body.appendChild(el);
    try { if (navigator.vibrate) navigator.vibrate([18, 50, 18]); } catch (e) { /* */ }
    requestAnimationFrame(() => el.classList.add('show'));
    el.onclick = () => { el.classList.remove('show'); if (window.setView) window.setView('prog'); };
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 500); }, 4200);
  }

  /* ---------- Carte dans Progrès ---------- */
  let open = false;
  function badge(a, on) {
    return '<div class="sc-b' + (on ? ' on' : '') + '" style="--c:' + a.col + '" title="' +
      esc(a.desc) + '"><span class="sc-hex">' + svg(on ? a.ico : I.lock) + '</span><b>' +
      esc(a.name) + '</b><small>' + (on ? esc(a.desc) : a.val + ' / ' + a.goal) + '</small></div>';
  }
  function html(L) {
    const got = get(K, {}) || {};
    const n = L.filter((a) => got[a.id] || a.val >= a.goal).length;
    const next = L.filter((a) => !(got[a.id] || a.val >= a.goal))
      .sort((a, b) => b.val / b.goal - a.val / a.goal).slice(0, 3);
    const body = open
      ? L.map((a) => badge(a, !!(got[a.id] || a.val >= a.goal))).join('')
      : next.map((a) => badge(a, false)).join('');
    return '<div class="pg-card sc"><div class="sc-head"><span class="pg-k">' +
      t('Succès', 'Achievements') + '</span><b class="sc-n">' + n + '<small>/' + L.length +
      '</small></b></div><div class="sc-bar"><i style="transform:scaleX(' +
      (n / L.length).toFixed(3) + ')"></i></div>' +
      (!open && next.length ? '<p class="sc-sub">' + t('Les prochains, à portée de main :',
        'Next up, within reach:') + '</p>' : '') +
      '<div class="sc-grid">' + body + '</div><button type="button" class="sc-more" data-sc="all">' +
      (open ? t('Réduire', 'Show less') : t('Voir les ' + L.length + ' succès', 'See all ' +
        L.length)) + '</button></div>';
  }
  function paint() {
    const slot = document.getElementById('pg-succes');
    if (!slot) return;
    const L = LIST();
    check(L);
    slot.innerHTML = html(L);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#pg-succes [data-sc]');
    if (!b) return;
    open = !open;
    paint();
  });

  const later = () => setTimeout(() => check(), 120);
  document.addEventListener('justdo:action', later);
  document.addEventListener('justdo:entry', later);
  document.addEventListener('justdo:voeu', later);
  document.addEventListener('justdo:pomo', (e) => { if (e.detail && e.detail.type === 'done') setTimeout(() => check(), 900); });
  setTimeout(() => check(), 3000);

  window.JustDoSucces = { paint: paint, list: LIST, check: () => check() };
})();
