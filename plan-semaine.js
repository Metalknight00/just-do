/* ==========================================================================
   Just do - plan-semaine.js (v1.14.0) : la semaine du planning, en vraie
   grille horaire. Une colonne par jour, la hauteur d'un bloc suit sa duree :
   les cours sont pleins, une plage vide est en pointilles, repas et trajets
   restent discrets. Un moment libre se touche pour y ajouter une tache.
   planning.js prepare les jours et leurs blocs ; ici, seulement la mise en
   page (aucune donnee lue ni ecrite). Sert aussi d'apercu (« mini »).
   ========================================================================== */
(function () {
  'use strict';

  /* Blocs qui se chevauchent : cote a cote. Pose l (rang) et n (combien). */
  function lanes(list) {
    const L = list.slice().sort((a, b) => a.s - b.s || b.e - a.e);
    let group = [];
    let end = -1;
    const close = () => {
      const n = group.reduce((m, x) => Math.max(m, x.l + 1), 1);
      group.forEach((x) => { x.n = n; });
      group = [];
    };
    L.forEach((x) => {
      if (group.length && x.s >= end) close();
      if (!group.length) end = -1;
      const used = group.filter((y) => y.e > x.s).map((y) => y.l);
      x.l = 0;
      while (used.indexOf(x.l) >= 0) x.l++;
      group.push(x);
      end = Math.max(end, x.e);
    });
    if (group.length) close();
    return L;
  }

  /* moments libres d'un jour, coupes aux heures pleines : [debut, fin du
     morceau, fin du moment libre] */
  function libres(list, from, to) {
    const out = [];
    let p = from;
    const gap = (a, b) => {
      if (b - a < 20) return;
      let s = a;
      while (s < b) {
        let e = Math.min(b, (Math.floor(s / 60) + 1) * 60);
        if (b - e < 20) e = b;
        if (e - s < 20 && e < b) e = Math.min(b, e + 60);
        out.push([s, e, b]);
        s = e;
      }
    };
    list.slice().sort((a, b) => a.s - b.s).forEach((x) => {
      if (x.s > p) gap(p, Math.min(x.s, to));
      p = Math.max(p, x.e);
    });
    if (to > p) gap(p, to);
    return out;
  }

  /* de quelle heure a quelle heure : ce qu'il y a dans la semaine, arrondi */
  function bornes(days) {
    let a = Infinity;
    let b = -Infinity;
    days.forEach((d) => d.ev.forEach((x) => { a = Math.min(a, x.s); b = Math.max(b, x.e); }));
    if (!isFinite(a)) { a = 480; b = 1080; }
    a = Math.max(0, Math.floor(a / 60) * 60);
    b = Math.min(1560, Math.ceil(b / 60) * 60);
    if (b - a < 480) b = a + 480;
    return [a, b];
  }

  /* place dans le bloc : rien, une petite ligne, une ligne, le titre et
     l'heure, ou un titre sur plusieurs lignes ; h-half : deux cote a cote */
  const taille = (x) => {
    const m = x.e - x.s;
    return (m < 20 ? 'h-no' : m < 30 ? 'h-xs' : m < 50 ? 'h-sm' : m < 80 ? 'h-md' : 'h-lg') + (x.n > 1 ? ' h-half' : '');
  };

  function bloc(x, esc) {
    const m = x.e - x.s;
    return '<button type="button" class="pl-wev ' + taille(x) + ' ' + x.cls + '" style="--c:' + x.color +
      ';--s:' + x.s + ';--m:' + m + (x.n > 1 ? ';--l:' + x.l + ';--n:' + x.n : '') + '" ' + x.attr +
      ' aria-label="' + esc(x.label) + '" title="' + esc(x.label) + '"><b>' + esc(x.title) + '</b>' +
      (x.sub ? '<span>' + esc(x.sub) + '</span>' : '') + '</button>';
  }

  /* W : { days, now (minutes, -1 si une autre semaine), t, esc, hhmm, en,
     plus (icone), mini (apercu : rien a toucher), r ([debut, fin] voulus) } */
  function html(W) {
    const t = W.t;
    const esc = W.esc;
    const R = W.r || bornes(W.days);
    const chips = W.mini ? 0 : W.days.reduce((n, d) => Math.max(n, d.chips.length), 0);
    let axe = '';
    for (let h = R[0]; h <= R[1]; h += 60) {
      const x = (h / 60) % 24;
      axe += '<span' + (h === R[1] ? ' class="end"' : '') + ' style="--s:' + h + '">' + (W.en ? x + ':00' : x + '\u00a0h') + '</span>';
    }
    const line = (n) => '<i class="pl-wnow" style="--s:' + n + '" aria-hidden="true"></i>';
    const nowOn = W.now >= R[0] && W.now <= R[1];
    const cols = W.days.map((d) => {
      const L = lanes(d.ev);
      const free = W.mini || d.past ? [] : libres(L, d.today ? Math.max(R[0], Math.ceil(W.now / 5) * 5) : R[0], R[1]);
      return '<div class="pl-wcol' + (d.today ? ' is-today' : '') + (d.past ? ' is-past' : '') +
        (d.holi ? ' is-holi' : '') + '" role="group" aria-label="' + esc(d.label) + '">' +
        (W.mini ? '<div class="pl-wcol-head"><span>' + esc(d.name) + '</span></div>'
          : '<div class="pl-wtop"><button type="button" class="pl-wcol-head" data-act="openDay" data-k="' + d.k +
            '" aria-label="' + esc(t('Ouvrir ', 'Open ') + d.label) + '"' +
            (d.holi ? ' title="' + esc(d.holi) + '"' : '') + '><span>' + esc(d.name) + '</span><b>' + d.num + '</b>' +
            (d.holi ? '<em>' + t('Vac.', 'Hol.') + '</em>' : '') + '<i class="pl-wbar"><i style="transform:scaleX(' +
            d.pct + ')"></i></i></button><button type="button" class="pl-wadd" data-act="addTask" data-k="' + d.k +
            '" aria-label="' + esc(t('Ajouter une tâche, ', 'Add a task, ') + d.label) + '">' + W.plus + '</button></div>' +
            '<div class="pl-wchips">' + d.chips.join('') + '</div>') +
        '<div class="pl-wbody">' + free.map((f) => '<button type="button" class="pl-wfree" tabindex="-1" data-act="addAt" ' +
          'data-k="' + d.k + '" data-s="' + f[0] + '" data-e="' + f[2] + '" style="--s:' + f[0] + ';--m:' + (f[1] - f[0]) +
          '" aria-label="' + esc(t('Ajouter à ', 'Add at ') + W.hhmm(f[0])) + '"><span>+ ' + W.hhmm(f[0]) + '</span></button>').join('') +
        L.map((x) => (W.mini ? '<div class="pl-wev ' + (x.e - x.s < 40 ? 'h-xs' : taille(x)) + ' ' + x.cls + '" style="--c:' + x.color +
          ';--s:' + x.s + ';--m:' + (x.e - x.s) + (x.n > 1 ? ';--l:' + x.l + ';--n:' + x.n : '') + '"><b>' +
          esc(x.title) + '</b></div>' : bloc(x, esc))).join('') +
        (d.today && nowOn ? line(W.now) : '') + '</div></div>';
    }).join('');
    return '<div class="pl-week' + (W.mini ? ' is-mini' : '') + '" style="--t0:' + R[0] + ';--t1:' + R[1] +
      ';--chips:' + chips + '"' + (W.mini ? ' aria-hidden="true"' : '') + '><div class="pl-waxis" aria-hidden="true">' + axe +
      (nowOn && !W.mini ? '<em class="pl-wnow-h" style="--s:' + W.now + '">' + W.hhmm(W.now) + '</em>' : '') +
      '</div>' + cols + '</div>';
  }

  /* l'heure avance : on deplace le trait, sans rien redessiner */
  function tick(box, nm, hhmm) {
    box.querySelectorAll('.pl-wnow, .pl-wnow-h').forEach((el) => {
      el.style.setProperty('--s', nm);
      if (el.classList.contains('pl-wnow-h')) el.textContent = hhmm(nm);
    });
  }

  window.JustDoSemaine = { html: html, tick: tick, lanes: lanes, libres: libres };
})();
