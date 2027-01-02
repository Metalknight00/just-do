'use strict';

/* ==========================================================================
   Just do - Progres
   Tout ce qui motive, au meme endroit : la serie et ses jokers, le voeu
   (et ses votes de la semaine), le rang, le bilan, le classement.
   Rien n'est calcule ici : on lit serie.js, voeu.js, rangs.js, bilan.js.
   ========================================================================== */
(function () {
  const TX = {
    fr: {
      title: 'Progrès', days: 'jours', day: 'jour', streak: 'de série',
      today: 'Aujourd\'hui validé', todayNo: 'Une action aujourd\'hui pour la garder',
      todayZero: 'Une action aujourd\'hui et elle démarre',
      jokers: 'jokers', best: 'record', how: 'Comment ça marche',
      voeu: 'Ton vœu', voeuNone: 'Tu n\'as pas encore écrit ton vœu.',
      voeuWrite: 'Écrire mon vœu', voeuEdit: 'changer',
      rank: 'Ton rang', pts: 'pts', toNext: 'avant', top: 'Rang maximum atteint',
      bilan: 'Bilan de la semaine', bilanSub: 'Ta semaine en un coup d\'œil',
      bilanNew: 'Nouveau',
      board: 'Classement', boardSub: 'Qui est le plus discipliné ?',
      notif: 'Activer les rappels', notifSub: 'Pour ne plus jamais perdre ta série par oubli'
    },
    en: {
      title: 'Progress', days: 'days', day: 'day', streak: 'streak',
      today: 'Today done', todayNo: 'One action today to keep it',
      todayZero: 'One action today and it starts',
      jokers: 'jokers', best: 'best', how: 'How it works',
      voeu: 'Your vow', voeuNone: 'You have not written your vow yet.',
      voeuWrite: 'Write my vow', voeuEdit: 'change',
      rank: 'Your rank', pts: 'pts', toNext: 'to', top: 'Highest rank reached',
      bilan: 'Weekly recap', bilanSub: 'Your week at a glance',
      bilanNew: 'New',
      board: 'Leaderboard', boardSub: 'Who is the most disciplined?',
      notif: 'Turn on reminders', notifSub: 'Never lose your streak by forgetting again'
    }
  };
  const lg = () => (localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr');
  const T = () => TX[lg()];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const svg = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  const ARR = '<path d="M9 6l6 6-6 6"/>';
  const ICO_BILAN = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
  const ICO_BELL = '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>';
  const ICO_BOARD = '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/>' +
    '<path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/>';

  let slot = null;

  function serieHTML(L) {
    const S = window.JustDoSerie;
    if (!S) return '';
    const r = S.get();
    const strip = S.days(14).map((x) => '<i class="sr-d s-' + x.st + (x.today ? ' t' : '') + '"></i>').join('');
    const jk = [0, 1].map((i) => '<span class="sr-jk' + (i < r.jokers ? ' on' : '') + '">' + S.SHIELD + '</span>').join('');
    return '<button type="button" class="pg-card pg-serie' + (r.todayOn ? ' ok' : '') + '" data-pg="serie">' +
      '<div class="pg-sr-top"><span class="sr-fl">' + S.FLAME + '</span>' +
      '<div class="pg-sr-n"><b>' + r.count + '</b>' + (lg() === 'en' ? '<span>-day streak</span>'
        : ' <span>' + esc(r.count > 1 ? L.days : L.day) + ' ' + esc(L.streak) + '</span>') +
      '</div><span class="pg-sr-jks">' + jk + '</span></div>' +
      '<div class="sr-strip">' + strip + '</div>' +
      '<div class="pg-sr-foot"><span>' + esc(r.todayOn ? L.today : r.count ? L.todayNo : L.todayZero) + '</span>' +
      '<span class="pg-mut">' + esc(L.best) + ' ' + r.best + ' · ' + esc(L.how) + '</span></div></button>';
  }

  function voeuHTML(L) {
    const V = window.JustDoVoeu;
    if (!V) return '';
    const v = V.get();
    if (!v) {
      return '<div class="pg-card pg-voeu none"><div class="pg-k">' + esc(L.voeu) + '</div>' +
        '<p class="pg-mut">' + esc(L.voeuNone) + '</p>' +
        '<button type="button" class="primary pg-btn" data-pg="voeu">' + esc(L.voeuWrite) + '</button></div>';
    }
    return '<div class="pg-card pg-voeu"><div class="pg-k">' + esc(L.voeu) +
      '<button type="button" class="pg-link" data-pg="voeu">' + esc(L.voeuEdit) + '</button></div>' +
      '<blockquote class="pg-vtext">' + esc(v.text) + '</blockquote>' +
      '<div class="pg-votes">' + esc(V.votesText(V.votes())) + '</div></div>';
  }

  function rankHTML(L) {
    if (!window.rangsInfo) return '';
    let rk = null;
    try { rk = window.rangsInfo(); } catch (e) { rk = null; }
    if (!rk) return '';
    /* meme calcul que la page Rangs : le chemin fait DANS le rang actuel */
    const pct = rk.next ? Math.max(3, Math.min(100, Math.round(
      (rk.points - rk.min) / Math.max(1, rk.next.min - rk.min) * 100))) : 100;
    const sub = rk.next
      ? (Math.max(0, rk.next.min - rk.points) + ' ' + L.pts + ' ' + L.toNext + ' ' + rk.next.name)
      : L.top;
    return '<button type="button" class="pg-card pg-rank" data-pg="rank" style="--c:' + esc(rk.color) + '">' +
      '<span class="pg-rk-art">' + rk.art() + '</span>' +
      '<span class="pg-rk-tx"><span class="pg-k">' + esc(L.rank) + '</span>' +
      '<b>' + esc(rk.name) + '</b><span class="pg-mut">' + rk.points + ' ' + esc(L.pts) + ' · ' + esc(sub) + '</span>' +
      '<span class="pg-bar"><i style="width:' + pct + '%"></i></span></span>' + svg(ARR) + '</button>';
  }

  function rowHTML(go, ico, color, title, sub, badge) {
    return '<button type="button" class="pg-card pg-row" data-pg="' + go + '" style="--c:' + color + '">' +
      '<span class="pg-ico">' + svg(ico) + '</span><span class="pg-rw-tx"><b>' + esc(title) +
      (badge ? ' <em class="pg-new">' + esc(badge) + '</em>' : '') + '</b><span class="pg-mut">' + esc(sub) +
      '</span></span>' + svg(ARR) + '</button>';
  }

  function render() {
    if (!slot) return;
    const L = T();
    const pend = window.JustDoBilan && window.JustDoBilan.pending && window.JustDoBilan.pending();
    slot.innerHTML = '<div class="pg">' + serieHTML(L) + '<div id="pg-jours"></div>' + voeuHTML(L) + rankHTML(L) +
      '<div id="pg-succes"></div>' +
      '<div class="pg-rows">' +
      rowHTML('bilan', ICO_BILAN, '#e5383b', L.bilan, L.bilanSub, pend ? L.bilanNew : '') +

      '</div></div>';
    if (window.JustDoRecompense) window.JustDoRecompense.paint();
    if (window.JustDoSucces) window.JustDoSucces.paint();
  }

  function onClick(e) {
    const b = e.target.closest('[data-pg]');
    if (!b) return;
    const a = b.getAttribute('data-pg');
    if (a === 'serie' && window.JustDoSerie) window.JustDoSerie.sheet();
    else if (a === 'voeu' && window.JustDoVoeu) window.JustDoVoeu.ask(() => render());
    else if (a === 'rank') {
      const chip = document.getElementById('rk-chip');
      if (chip) chip.click();
    } else if (a === 'bilan' && window.JustDoBilan) window.JustDoBilan.open();
    else if (a === 'board' && window.setView) window.setView('board');

  }

  let bound = false;
  function show() {
    slot = document.getElementById('prog-view');
    if (!slot) return;
    if (!bound) {
      bound = true;
      slot.addEventListener('click', onClick);
      const again = () => { if (slot && !slot.classList.contains('hidden')) render(); };
      document.addEventListener('justdo:voeu', again);
      document.addEventListener('justdo:entry', () => setTimeout(again, 80));
      document.addEventListener('justdo:action', () => setTimeout(again, 80));
    }
    render();
  }

  window.EXTRA_VIEWS = window.EXTRA_VIEWS || {};
  window.EXTRA_VIEWS.prog = { el: '#prog-view', title: () => T().title, show: show };
})();
