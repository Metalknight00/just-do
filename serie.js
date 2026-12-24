'use strict';

/* ==========================================================================
   Just do - La serie (unique) et les jokers
   Un jour compte s'il y a au moins UNE action : une habitude notee
   (n'importe quel tableau), 5 minutes de focus, une tache cochee dans
   Planifier, ou une vraie revision de cartes (regle : cartes-donnees.js).
   Aujourd'hui ne casse jamais la serie : on a jusqu'a minuit.
   Jokers : +1 tous les 7 jours actifs d'affilee (2 au plus). Un jour
   manque est couvert automatiquement par un joker : la serie ne monte pas
   ce jour-la, mais elle ne tombe pas.
   Tout est recalcule a partir des donnees (donc synchronise avec le
   compte). Seul le point de depart est garde : a la mise a jour, le
   compteur de jours du badge (justdo-visits) sert de depart pour ne
   faire perdre a personne la serie qu'il voyait.
   Meme serie partout : badge du haut, rangs, classement, bilan.
   ========================================================================== */
(function () {
  const K = 'justdo-serie';        /* { v, seed: { date, count } | null, best } */
  const JOKER_EVERY = 7;
  const JOKER_MAX = 2;
  const SPAN = 400;                /* jours d'historique regardes au plus */

  const p2 = (n) => String(n).padStart(2, '0');
  const day0 = (d) => { const x = d ? new Date(d) : new Date(); x.setHours(0, 0, 0, 0); return x; };
  const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const key = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const parse = (k) => new Date(k + 'T00:00:00');
  const read = (k, d) => {
    try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; }
  };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* plein */ } };
  const lg = () => (localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr');

  /* ---------- Jours actifs ---------- */
  /* jours valides par les cartes de revision, pour le compte en cours */
  const cartes = () => (window.JustDoCartes && window.JustDoCartes.jours ? window.JustDoCartes.jours() : []);
  function filled(e) {
    if (e == null || e === '' || e === false) return false;
    if (typeof e === 'number') return true;
    if (typeof e === 'object') return e.value !== undefined ? e.value !== null && e.value !== '' : true;
    return true;
  }
  function activeSet() {
    const set = new Set();
    const data = read('justdo-data', {}) || {};
    Object.keys(data).forEach((t) => {
      const m = data[t];
      if (!m || typeof m !== 'object') return;
      Object.keys(m).forEach((d) => { if (filled(m[d])) set.add(d); });
    });
    const ps = read('justdo-pomo-stats', {}) || {};
    /* sur ce site, byDay compte aussi les sessions par jour (avant history) */
    const h = Object.assign({}, ps.byDay || {}, ps.history || {});
    Object.keys(h).forEach((d) => { if ((parseInt(h[d], 10) || 0) > 0) set.add(d); });
    /* 5 minutes de focus dans la journee suffisent, meme sans pomodoro entier */
    const md = ps.minByDay || {};
    Object.keys(md).forEach((d) => { if ((parseInt(md[d], 10) || 0) >= 5) set.add(d); });
    const plan = read('justdo-discipline-plan', null);
    if (plan && plan.done && typeof plan.done === 'object') {
      Object.keys(plan.done).forEach((d) => {
        if (plan.done[d] && Object.keys(plan.done[d]).length) set.add(d);
      });
    }
    /* taches de la liste cochees (date du jour ou elles ont ete faites) */
    if (plan && plan.agenda && typeof plan.agenda === 'object') {
      Object.keys(plan.agenda).forEach((d) => {
        const l = plan.agenda[d];
        if (Array.isArray(l)) {
          l.forEach((x) => { if (x && x.done) set.add(x.doneOn || d); });
        }
      });
    }
    cartes().forEach((d) => set.add(d));
    return set;
  }

  /* ---------- Point de depart (une seule fois) ---------- */
  function state() {
    let s = read(K, null);
    if (s && s.v === 1) return s;
    s = { v: 1, seed: null, best: 0 };
    const vis = read('justdo-visits', null);
    const today = day0();
    if (vis && typeof vis.count === 'number' && vis.count > 1 &&
        typeof vis.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(vis.last)) {
      const gap = Math.round((today - parse(vis.last)) / 86400000);
      if (gap >= 0 && gap <= 1) s.seed = { date: vis.last, count: Math.min(vis.count, 999) };
    }
    write(K, s);
    return s;
  }

  /* ---------- Calcul ---------- */
  function simulate(act, from, seed) {
    const today = day0();
    const tk = key(today);
    let streak = 0, run = 0, jokers = 0, best = 0;
    const status = {};              /* date -> 'a' actif | 'j' joker | 'x' rate */
    let d = from;
    if (seed) {
      streak = run = seed.count;
      jokers = Math.min(JOKER_MAX, Math.floor(seed.count / JOKER_EVERY));
      best = streak;
      status[seed.date] = 'a';
      d = addD(parse(seed.date), 1);
    }
    for (; d < today; d = addD(d, 1)) {
      const k = key(d);
      if (act.has(k)) {
        streak++; run++;
        if (run % JOKER_EVERY === 0 && jokers < JOKER_MAX) jokers++;
        status[k] = 'a';
      } else if (streak > 0 && jokers > 0) {
        jokers--;
        status[k] = 'j';
      } else {
        if (streak > 0) status[k] = 'x';
        streak = 0; run = 0;
      }
      if (streak > best) best = streak;
    }
    const todayOn = act.has(tk) || (seed && seed.date === tk);
    if (act.has(tk) && !(seed && seed.date === tk)) {
      streak++; run++;
      if (run % JOKER_EVERY === 0 && jokers < JOKER_MAX) jokers++;
    }
    if (todayOn) status[tk] = 'a';
    if (streak > best) best = streak;
    /* prochain joker dans n jours actifs */
    const toJoker = jokers >= JOKER_MAX ? 0 : JOKER_EVERY - (run % JOKER_EVERY);
    return { count: streak, jokers: jokers, best: best, status: status, todayOn: !!todayOn, toJoker: toJoker };
  }

  let cache = null, cacheSig = '';
  function sig() {
    return [localStorage.getItem('justdo-data'), localStorage.getItem('justdo-pomo-stats'),
      localStorage.getItem('justdo-discipline-plan'), localStorage.getItem(K), key(day0()), cartes().join()]
      .map((x) => (x ? x.length + ':' + x.slice(-40) : '-')).join('|');
  }

  function get() {
    const sg = sig();
    if (cache && sg === cacheSig) return cache;
    const s = state();
    const act = activeSet();
    const today = day0();
    const floor = addD(today, -SPAN);
    let first = null;
    act.forEach((k) => {
      const d = parse(k);
      if (d >= floor && d <= today && (!first || d < first)) first = d;
    });
    let r = simulate(act, first || today, null);
    if (s.seed && parse(s.seed.date) <= today) {
      const r2 = simulate(act, null, s.seed);
      if (r2.count > r.count || (r2.count === r.count && r2.jokers > r.jokers)) r = r2;
    }
    const y = key(addD(today, -1));
    /* 'a' actif, 'j' couvert par un joker, 'x' serie tombee hier, '-' rien
       (pas de serie en cours : ce n'est pas un « raté » tout frais) */
    r.yesterday = r.status[y] || '-';
    r.hadHistory = act.size > 0 || !!s.seed;
    r.best = Math.max(r.best, s.best || 0);
    if (r.best > (s.best || 0)) { s.best = r.best; write(K, s); }
    r.act = act;
    cache = r;
    cacheSig = sig();
    return r;
  }

  /* les 14 derniers jours (pour l'affichage) */
  function lastDays(n) {
    const r = get();
    const out = [];
    const today = day0();
    for (let i = n - 1; i >= 0; i--) {
      const d = addD(today, -i);
      const k = key(d);
      const st = r.status[k] || (r.act.has(k) ? 'a' : (i === 0 ? 'o' : '-'));
      out.push({ key: k, d: d, st: st, today: i === 0 });
    }
    return out;
  }

  /* ---------- Fenetre « Ta serie » (toucher le badge) ---------- */
  const TX = {
    fr: {
      title: 'Ta série', days: 'jours', day: 'jour', best: 'Record',
      jokers: 'Jokers', jokerNext: 'Prochain joker dans {n} {d}', act1: 'jour actif', actN: 'jours actifs',
      jokerFull: 'Tu as le maximum de jokers.',
      how: 'Comment ça marche',
      how1: 'Un jour compte dès que tu fais une action : noter une habitude, faire 5 minutes de focus, cocher une tâche dans Planifier ou réviser tes cartes (5 minutes, ou toutes celles du jour en 2 minutes au moins).',
      how2: 'Tu as jusqu\'à minuit : aujourd\'hui ne casse jamais ta série.',
      how3: 'Tous les 7 jours actifs d\'affilée, tu gagnes un joker (2 au maximum). Si tu rates un jour, un joker le couvre tout seul : ta série ne tombe pas.',
      how4: 'C\'est la même série partout : ici, dans les rangs et dans le classement.',
      today: 'Aujourd\'hui : validé', todayNo: 'Aujourd\'hui : pas encore d\'action',
      ok: 'OK', legA: 'actif', legJ: 'joker', legX: 'raté'
    },
    en: {
      title: 'Your streak', days: 'days', day: 'day', best: 'Best',
      jokers: 'Jokers', jokerNext: 'Next joker in {n} {d}', act1: 'active day', actN: 'active days',
      jokerFull: 'You have the maximum number of jokers.',
      how: 'How it works',
      how1: 'A day counts as soon as you take one action: log a habit, do 5 minutes of focus, tick a task in Plan or review your cards (5 minutes, or all of today\'s in at least 2 minutes).',
      how2: 'You have until midnight: today never breaks your streak.',
      how3: 'Every 7 active days in a row, you earn a joker (2 max). Miss a day and a joker covers it automatically: your streak does not fall.',
      how4: 'It is the same streak everywhere: here, in ranks and on the leaderboard.',
      today: 'Today: done', todayNo: 'Today: no action yet',
      ok: 'OK', legA: 'active', legJ: 'joker', legX: 'missed'
    }
  };
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22c4 0 7-2.7 7-6.8 0-3.4-2.2-5.6-3.6-7.2-.3 1.6-1.1 2.7-2.2 3.3.3-3.4-1.2-6.4-4.2-8.3.2 3.1-1.5 5-3 6.8C4.8 11.3 5 13 5 15.2 5 19.3 8 22 12 22z"/></svg>';
  const SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z"/></svg>';

  function sheet() {
    const L = TX[lg()];
    const r = get();
    let dlg = document.getElementById('serie-dlg');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'serie-dlg';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    }
    const loc = lg() === 'en' ? 'en-GB' : 'fr-FR';
    const strip = lastDays(14).map((x) =>
      '<i class="sr-d s-' + x.st + (x.today ? ' t' : '') + '" title="' +
      esc(x.d.toLocaleDateString(loc, { weekday: 'short', day: 'numeric' })) + '"></i>').join('');
    const jk = [0, 1].map((i) => '<span class="sr-jk' + (i < r.jokers ? ' on' : '') + '">' + SHIELD + '</span>').join('');
    const next = r.jokers >= JOKER_MAX ? L.jokerFull
      : L.jokerNext.replace('{n}', r.toJoker).replace('{d}', r.toJoker > 1 ? L.actN : L.act1);
    dlg.innerHTML = '<div class="dlg-in sr">' +
      '<div class="sr-top"><span class="sr-fl">' + FLAME + '</span>' +
      '<div><div class="sr-n">' + r.count + ' <small>' + esc(r.count > 1 ? L.days : L.day) + '</small></div>' +
      '<div class="sr-sub">' + esc(r.todayOn ? L.today : L.todayNo) + ' · ' + esc(L.best) + ' ' + r.best + '</div></div></div>' +
      '<div class="sr-strip">' + strip + '</div>' +
      '<div class="sr-leg"><span><i class="sr-d s-a"></i>' + esc(L.legA) + '</span><span><i class="sr-d s-j"></i>' +
      esc(L.legJ) + '</span><span><i class="sr-d s-x"></i>' + esc(L.legX) + '</span></div>' +
      '<div class="sr-jks"><b>' + esc(L.jokers) + '</b>' + jk + '<span class="sr-next">' + esc(next) + '</span></div>' +
      '<div class="sr-how"><b>' + esc(L.how) + '</b><p>' + esc(L.how1) + '</p><p>' + esc(L.how2) +
      '</p><p>' + esc(L.how3) + '</p><p>' + esc(L.how4) + '</p></div>' +
      '<div class="dlg-actions"><span class="sp"></span><button type="button" class="primary" data-x>' +
      esc(L.ok) + '</button></div></div>';
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    dlg.showModal();
  }

  /* toute action peut changer la serie : le badge se repeint */
  const repaint = () => { cache = null; if (window.paintStreak) setTimeout(window.paintStreak, 0); };
  document.addEventListener('justdo:entry', repaint);
  document.addEventListener('justdo:action', repaint);
  window.addEventListener('storage', repaint);

  /* ---------- La fete : premiere action du jour = serie securisee ----------
     Un seul ecran plein, une fois par jour : la flamme s'allume, le compteur
     roule (39 -> 40), quelques etincelles, une vibration courte. Toucher
     n'importe ou ferme. Mode Performance / mouvement reduit : simple fondu. */
  const K_FETE = 'justdo-fete';    /* date du dernier affichage (local) */
  const FX = {
    fr: { secured: 'Série sécurisée', sub: 'Aujourd\'hui compte. Reviens demain.', day: 'jour de série', days: 'jours de série',
      first: 'Le premier jour. Le plus dur est fait.', joker: '+1 joker : un jour raté ne cassera pas ta série.',
      record: 'Nouveau record.', vow: 'Un jour de plus pour : ', tap: 'Touche pour continuer',
      m: { 3: '3 jours. C\'est souvent là que ça lâche. Pas cette fois.', 7: 'Une semaine entière.', 14: 'Deux semaines sans lâcher.',
        21: '3 semaines. Avoue, tu pensais pas tenir.', 30: 'Un mois. Respect.', 50: '50 jours. La moitié de 100.',
        100: '100 jours. Obsession.', 200: '200 jours. Inarrêtable.', 365: 'Un an. Légende.' } },
    en: { secured: 'Streak secured', sub: 'Today counts. Come back tomorrow.', day: 'day streak', days: 'day streak',
      first: 'Day one. The hardest part is done.', joker: '+1 joker: a missed day won\'t break your streak.',
      record: 'New record.', vow: 'One more day for: ', tap: 'Tap to continue',
      m: { 3: '3 days. This is where most people quit. Not this time.', 7: 'A full week.', 14: 'Two weeks without quitting.',
        21: '3 weeks. Admit it, you didn\'t think you\'d last.', 30: 'One month. Respect.', 50: '50 days. Halfway to 100.',
        100: '100 days. Obsession.', 200: '200 days. Unstoppable.', 365: 'One year. Legend.' } }
  };
  const FLAME_FX = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs>' +
    '<linearGradient id="fete-g1" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff4d2e"/><stop offset=".55" stop-color="#ff9a2e"/><stop offset="1" stop-color="#ffd86b"/></linearGradient>' +
    '<linearGradient id="fete-g2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#ffc24a"/></linearGradient></defs>' +
    '<path fill="url(#fete-g1)" d="M12 22c4 0 7-2.7 7-6.8 0-3.4-2.2-5.6-3.6-7.2-.3 1.6-1.1 2.7-2.2 3.3.3-3.4-1.2-6.4-4.2-8.3.2 3.1-1.5 5-3 6.8C4.8 11.3 5 13 5 15.2 5 19.3 8 22 12 22z"/>' +
    '<path class="fete-core" fill="url(#fete-g2)" d="M12 21c2.1 0 3.6-1.4 3.6-3.4 0-1.8-1.1-3-1.9-3.9-.2.9-.7 1.5-1.3 1.8.1-1.9-.7-3.5-2.3-4.6.1 1.7-.8 2.8-1.6 3.8-.6.8-.5 1.7-.5 2.9 0 2 1.6 3.4 4 3.4z"/></svg>';
  let feteWas = null;   /* todayOn + compteur au dernier regard */
  function feteLook() {
    cache = null;
    const r = get();
    return { on: r.todayOn, count: r.count, jokers: r.jokers, best: r.best };
  }
  function feteCheck(kind) {
    const before = feteWas;
    let now;
    try { now = feteLook(); } catch (e) { return; }
    feteWas = now;
    if (!before || before.on || !now.on) return;
    const tk = key(day0());
    if (localStorage.getItem(K_FETE) === tk) return;
    try { localStorage.setItem(K_FETE, tk); } catch (e) { /* plein */ }
    window.__jdFeteAt = Date.now();
    /* la fenetre de saisie se ferme d'abord */
    setTimeout(() => fete(before, now), kind === 'pomo' ? 1250 : 380);
  }
  function feteNote(before, now) {
    const L = FX[lg()];
    if (now.jokers > before.jokers) return L.joker;
    if (L.m[now.count]) return L.m[now.count];
    if (now.count === 1) return L.first;
    if (now.count > 3 && now.count >= now.best && now.count > before.best) return L.record;
    return L.sub;
  }
  function fete(before, now) {
    if (document.getElementById('fete-ov')) return;
    const L = FX[lg()];
    const calm = document.documentElement.classList.contains('perf-mode') ||
      (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    let vow = '';
    try {
      const v = window.JustDoVoeu && JustDoVoeu.get();
      if (v && v.text) vow = v.text.length > 70 ? v.text.slice(0, 68) + '…' : v.text;
    } catch (e) { /* ignore */ }
    const from = Math.max(0, now.count - 1);
    let sparks = '';
    if (!calm) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 360 + (i % 2 ? 9 : -6);
        const d = 70 + (i * 37) % 60;
        sparks += '<i style="--a:' + a + 'deg;--d:' + d + 'px;--t:' + (0.1 + (i % 5) * 0.035).toFixed(3) + 's"></i>';
      }
    }
    const ov = document.createElement('div');
    ov.id = 'fete-ov';
    ov.className = 'fete-ov' + (calm ? ' calm' : '');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', L.secured + ' : ' + now.count);
    ov.innerHTML =
      '<div class="fete-in">' +
        '<div class="fete-fl"><span class="fete-glow"></span><span class="fete-sp">' + sparks + '</span>' + FLAME_FX + '</div>' +
        '<div class="fete-k">' + esc(L.secured) + '</div>' +
        '<div class="fete-n"><span class="fete-roll"><b>' + from + '</b><b>' + now.count + '</b></span></div>' +
        '<div class="fete-u">' + esc(now.count > 1 ? L.days : L.day) + '</div>' +
        '<p class="fete-note">' + esc(feteNote(before, now)) + '</p>' +
        (vow ? '<p class="fete-vow">' + esc(L.vow) + '<b>«\u00A0' + esc(vow) + '\u00A0»</b></p>' : '') +
        '<div class="fete-tap">' + esc(L.tap) + '</div>' +
      '</div>';
    document.body.appendChild(ov);
    let shut = false;
    const close = () => {
      if (shut) return;
      shut = true;
      ov.classList.remove('show');
      ov.classList.add('out');
      setTimeout(() => ov.remove(), 420);
      document.removeEventListener('keydown', onKey);
      if (window.paintStreak) window.paintStreak();
    };
    const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') close(); };
    ov.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('show')));
    try { if (!calm && navigator.vibrate) navigator.vibrate([16, 60, 26]); } catch (e) { /* ignore */ }
    setTimeout(close, calm ? 2600 : 3400);
  }
  setTimeout(() => { try { feteWas = feteLook(); } catch (e) { /* ignore */ } }, 0);
  const onAct = (e) => { const k = e && e.detail && e.detail.kind; setTimeout(() => feteCheck(k), 0); };
  document.addEventListener('justdo:entry', onAct);
  document.addEventListener('justdo:action', onAct);
  /* donnees arrivees d'un autre appareil : on reprend sans feter */
  window.addEventListener('storage', () => { try { feteWas = feteLook(); } catch (e) { /* ignore */ } });

  window.JustDoSerie = { fete: () => { const n = feteLook(); fete({ on: false, count: n.count - 1, jokers: n.jokers, best: n.best }, n); }, get: get, days: lastDays, sheet: sheet, active: activeSet, FLAME: FLAME, SHIELD: SHIELD };
})();
