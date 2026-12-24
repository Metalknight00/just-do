/* ==========================================================================
   Just do - grille.js (v1.11.0) : construire son emploi du temps en blocs
   Chargé à la demande par planning.js (écran « Ton emploi du temps »).
   - On choisit une matière dans la palette, puis on touche ou on glisse
     sur les cases : chaque case est un créneau. Toucher à nouveau enlève.
     « Cours », choisi d'office la première fois, suffit pour marquer ses
     heures ; avec les matières, l'app trouve le jour des contrôles.
   - On peut aussi faire glisser une matière de la palette jusqu'à une case.
   - Appui long sur un cours : on le soulève et on le pose ailleurs.
   - Gomme, Annuler, semaines A/B, samedi, « Mes horaires » (heures des lignes).
   - Sans matière choisie : toucher un cours l'ouvre (salle, horaires exacts),
     toucher une case vide propose les matières.
   Les cours restent des objets { id, day, start, end, subject, room, week,
   color } : rien ne change pour le reste de l'application.
   ========================================================================== */
(function () {
  'use strict';

  const ERASE = '__erase';
  const LONG_MS = 380;      /* appui long pour soulever un cours */
  const MOVE_TOL = 8;       /* px avant de considérer un glissé */

  const SUBJ_FR = [
    ['Maths', '#6fa8ff'], ['Français', '#ff8f6b'], ['Anglais', '#4fd1a1'],
    ['Histoire-Géo', '#c58bff'], ['Physique-Chimie', '#4cc3e8'],
    ['SVT', '#a3d955'], ['SES', '#ffb86b'], ['Espagnol', '#f0b438'],
    ['Allemand', '#8f95ff'], ['EPS', '#ff6b6b'], ['Philosophie', '#ff6b9a'],
    ['Enseignement scientifique', '#7be0b5'], ['EMC', '#b0b6c8'],
    ['NSI', '#5ee0e0'], ['SNT', '#66d9c4'], ['Italien', '#f7a1c4'],
    ['Latin', '#c9b28a'], ['Arts plastiques', '#e879f9'],
    ['Musique', '#fb7185'], ['Technologie', '#94a3b8'],
    ['Vie de classe', '#a8a8b8']
  ];
  const SUBJ_EN = [
    ['Maths', '#6fa8ff'], ['English', '#ff8f6b'], ['Biology', '#a3d955'],
    ['Chemistry', '#4cc3e8'], ['Physics', '#5ee0e0'], ['History', '#c58bff'],
    ['Geography', '#7be0b5'], ['Spanish', '#f0b438'], ['French', '#4fd1a1'],
    ['German', '#8f95ff'], ['PE', '#ff6b6b'], ['Computer Science', '#66d9c4'],
    ['Economics', '#ffb86b'], ['Philosophy', '#ff6b9a'], ['Art', '#e879f9'],
    ['Music', '#fb7185'], ['Science', '#b7e27a']
  ];

  /* Lignes par défaut : 8 h – 18 h, une heure par ligne */
  const hourly = () => {
    const P = [];
    for (let h = 8; h < 18; h++) P.push({ s: h * 60, e: (h + 1) * 60 });
    return P;
  };
  /* Grille de lycée la plus courante : 55 min, récréations à 9 h 50 et 15 h 45 */
  const lycee = () => [
    [480, 535], [535, 590], [605, 660], [660, 715], [720, 775], [780, 835],
    [835, 890], [890, 945], [960, 1015], [1015, 1070]
  ].map((x) => ({ s: x[0], e: x[1] }));

  const ovl = (aS, aE, bS, bE) => Math.min(aE, bE) - Math.max(aS, bS);

  /* Lignes déduites des cours existants (photo, .ics, ancien emploi du
     temps), complétées par les heures pleines qui ne les chevauchent pas */
  function derivePeriods(classes) {
    const base = hourly();
    if (!classes || !classes.length) return base;
    const starts = Array.from(new Set(classes.map((c) => c.start))).sort((a, b) => a - b);
    let P = starts.map((s, i) => {
      let e = Math.min.apply(null, classes.filter((c) => c.start === s).map((c) => c.end));
      if (i + 1 < starts.length) e = Math.min(e, starts[i + 1]);
      return { s: s, e: e };
    }).filter((p) => p.e - p.s >= 15);
    /* une ligne trop longue (cours de 2 h seul) est coupée en deux */
    const cut = [];
    P.forEach((p) => {
      let s = p.s;
      while (p.e - s > 80) { cut.push({ s: s, e: s + 60 }); s += 60; }
      cut.push({ s: s, e: p.e });
    });
    P = cut;
    base.forEach((b) => {
      if (!P.some((p) => ovl(p.s, p.e, b.s, b.e) > 0)) P.push(b);
    });
    P.sort((a, b) => a.s - b.s);
    return P.slice(0, 16);
  }

  function mount(host, o) {
    const t = o.t;
    const st = o.state;
    const dr = o.draft;
    if (!Array.isArray(dr.periods) || !dr.periods.length) dr.periods = derivePeriods(dr.classes);
    const per = () => dr.periods;
    const cls = () => dr.classes;
    const hist = st.hist || (st.hist = []);
    const SUBJ = o.isEN() ? SUBJ_EN : SUBJ_FR;
    const colorOf = (name) => {
      if (name === 'Cours' || name === 'Class') return '#6fa8ff';
      const f = SUBJ.find((x) => x[0].toLowerCase() === String(name).toLowerCase());
      if (f) return f[1];
      const ex = cls().find((c) => c.subject === name && c.color);
      return ex ? ex.color : o.subjectColor(name);
    };
    const hhmm = (m) => o.toHHMM(m).replace(':', 'h');
    /* Première fois : le bloc « Cours » est choisi d'office, il n'y a qu'à
       toucher ses heures. Si des cours ont déjà leur matière, rien n'est
       choisi : toucher un cours l'ouvre. */
    const COURS = t('Cours', 'Class');
    if (!st.brush && !cls().some((c) => c.subject !== 'Cours' && c.subject !== 'Class')) {
      st.brush = COURS;
    }

    /* ---------- Règles des semaines A/B ---------- */
    const vis = (c) => !st.week || !c.week || c.week === st.week;
    /* Modifier un cours « toutes les semaines » en vue A : la semaine B
       garde sa copie intacte */
    function own(c) {
      if (st.week && !c.week) {
        cls().push(Object.assign({}, c, { id: o.uid('c'), week: st.week === 'A' ? 'B' : 'A' }));
        c.week = st.week;
      }
    }
    /* Un même cours en A et en B redevient « toutes les semaines » */
    function unsplit() {
      const L = cls();
      for (let i = 0; i < L.length; i++) {
        const a = L[i];
        if (a.week !== 'A') continue;
        const j = L.findIndex((b) => b.week === 'B' && b.day === a.day &&
          b.start === a.start && b.end === a.end && b.subject === a.subject &&
          (b.room || '') === (a.room || ''));
        if (j >= 0) { a.week = null; L.splice(j, 1); if (j < i) i--; }
      }
    }

    /* ---------- Cours <-> lignes ---------- */
    function rowsOf(c) {
      const P = per();
      let a = -1, b = -1;
      for (let i = 0; i < P.length; i++) {
        if (ovl(c.start, c.end, P[i].s, P[i].e) >= Math.min(20, (P[i].e - P[i].s) / 2)) {
          if (a < 0) a = i;
          b = i;
        }
      }
      if (a < 0) {
        let bd = 1e9;
        P.forEach((p, i) => {
          const d = Math.abs(p.s - c.start);
          if (d < bd) { bd = d; a = b = i; }
        });
      }
      return [Math.max(0, a), Math.max(0, b)];
    }
    const covers = (c, p) => { const r = rowsOf(c); return p >= r[0] && p <= r[1]; };
    const del = (c) => { const i = cls().indexOf(c); if (i >= 0) cls().splice(i, 1); };

    function removeRow(c, p) {
      const P = per();
      const r = rowsOf(c);
      const a = r[0], b = r[1];
      if (p < a || p > b) return;
      own(c);
      delete c.guess;
      if (a === b) { del(c); return; }
      if (p === a) { c.start = P[a + 1].s; return; }
      if (p === b) { c.end = P[b - 1].e; return; }
      const c2 = Object.assign({}, c, { id: o.uid('c'), start: P[p + 1].s });
      c.end = P[p - 1].e;
      cls().push(c2);
    }

    function merge(d) {
      const L = cls().filter((c) => c.day === d).sort((a, b) => a.start - b.start);
      for (let i = 0; i < L.length; i++) {
        for (let j = i + 1; j < L.length; j++) {
          const a = L[i], b = L[j];
          if (a.subject !== b.subject || (a.room || '') !== (b.room || '') ||
            (a.week || '') !== (b.week || '')) continue;
          const ra = rowsOf(a), rb = rowsOf(b);
          if (rb[0] <= ra[1] + 1 && b.start >= a.start) {
            a.end = Math.max(a.end, b.end);
            delete a.guess;
            del(b);
            L.splice(j, 1);
            j = i;
          }
        }
      }
    }

    function paint(d, p, mode, subject) {
      const P = per();
      if (!P[p]) return false;
      const here = cls().filter((c) => c.day === d && vis(c) && covers(c, p));
      if (mode === 'erase') {
        if (!here.length) return false;
        here.forEach((c) => removeRow(c, p));
        unsplit();
        return true;
      }
      /* « Cours » ne remplace jamais une matière déjà notée */
      if (here.length && (subject === COURS ||
        (here.length === 1 && here[0].subject === subject))) return false;
      here.forEach((c) => removeRow(c, p));
      /* la salle d'un cours voisin de la même matière est reprise */
      const nb = cls().find((c) => c.day === d && vis(c) && c.subject === subject &&
        (covers(c, p - 1) || covers(c, p + 1)));
      cls().push({
        id: o.uid('c'), day: d, start: P[p].s, end: P[p].e, subject: subject,
        room: nb ? nb.room || '' : '', week: st.week || null, color: colorOf(subject)
      });
      merge(d);
      unsplit();
      return true;
    }

    function moveTo(c, d, p) {
      const P = per();
      const r = rowsOf(c);
      const n = r[1] - r[0] + 1;
      const p2 = Math.max(0, Math.min(p, P.length - n));
      if (c.day === d && r[0] === p2) return false;
      const aligned = c.start === P[r[0]].s && c.end === P[r[1]].e;
      own(c);
      for (let q = p2; q < p2 + n; q++) {
        cls().filter((x) => x !== c && x.day === d && vis(x) && covers(x, q))
          .forEach((x) => removeRow(x, q));
      }
      const from = c.day;
      c.day = d;
      if (aligned) {
        c.start = P[p2].s;
        c.end = P[p2 + n - 1].e;
      } else {
        const sh = P[p2].s - P[r[0]].s;
        c.start += sh;
        c.end += sh;
      }
      delete c.guess;
      merge(d);
      if (from !== d) merge(from);
      unsplit();
      return true;
    }

    /* ---------- Annuler ---------- */
    const snap = () => JSON.stringify({ c: cls(), p: per() });
    function remember() {
      hist.push(snap());
      if (hist.length > 40) hist.shift();
    }
    function undo() {
      const s = hist.pop();
      if (!s) return;
      const j = JSON.parse(s);
      dr.classes.length = 0;
      j.c.forEach((c) => dr.classes.push(c));
      if (Array.isArray(j.p) && j.p.length) dr.periods = j.p;
      o.vib(8);
      draw();
    }

    /* ---------- Rendu ---------- */
    const nDays = () => {
      if (cls().some((c) => c.day === 6)) return 7;
      return st.sat || cls().some((c) => c.day === 5) ? 6 : 5;
    };

    function paletteHtml() {
      const used = {};
      cls().forEach((c) => { if (c.subject) used[c.subject] = (used[c.subject] || 0) + 1; });
      delete used[COURS];
      const names = [COURS].concat(Object.keys(used).sort((a, b) => used[b] - used[a]));
      (st.custom || []).forEach((n) => { if (names.indexOf(n) < 0) names.push(n); });
      SUBJ.forEach((x) => { if (names.indexOf(x[0]) < 0) names.push(x[0]); });
      return '<button type="button" class="gr-chip gr-erase' + (st.brush === ERASE ? ' on' : '') +
        '" data-gb="' + ERASE + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 20h12' +
        'M5.5 14.5l7-7 6 6-5.5 5.5H9z"/><path d="M9.5 10.5l6 6"/></svg>' + t('Gomme', 'Eraser') +
        '</button>' + names.map((n) => '<button type="button" class="gr-chip' +
          (st.brush === n ? ' on' : '') + '" data-gb="' + o.esc(n) + '" style="--c:' +
          o.esc(colorOf(n)) + '"><i></i>' + o.esc(n) + '</button>').join('') +
        '<button type="button" class="gr-chip gr-more" data-gx="other">+ ' +
        t('Autre', 'Other') + '</button>';
    }

    function hintText() {
      if (st.brush === ERASE) return t('Gomme : touche ou glisse sur les cours à effacer.',
        'Eraser: tap or swipe over the classes to remove.');
      if (st.brush === COURS) return t('Touche ou glisse sur tes heures de cours. En ' +
        'choisissant la matière, l\'app trouvera le jour de tes contrôles.', 'Tap or swipe ' +
        'over your class hours. If you pick the subject, the app will find the day of your ' +
        'tests.');
      if (st.brush) return '<b style="color:' + o.esc(colorOf(st.brush)) + '">' +
        o.esc(st.brush) + '</b> : ' + t('touche ou glisse sur les cases. Touche un cours ' +
          'pour l\'enlever.', 'tap or swipe over the cells. Tap a class to remove it.');
      return t('Touche un cours pour le modifier, appui long pour le déplacer. Ou choisis ' +
        'une matière et touche les cases.', 'Tap a class to edit it, long-press to move it. ' +
        'Or pick a subject and tap the cells.');
    }

    let seen = null; /* cours deja affiches : seuls les nouveaux apparaissent en douceur */
    function gridHtml() {
      const P = per();
      const prev = seen;
      seen = {};
      const D = nDays();
      const names = o.shortDays();
      let h = '<div class="gr-dh gr-corner" aria-hidden="true"></div>';
      for (let d = 0; d < D; d++) {
        h += '<div class="gr-dh" style="grid-column:' + (d + 2) + '">' + names[d] + '</div>';
      }
      P.forEach((p, i) => {
        h += '<div class="gr-th" style="grid-row:' + (i + 2) + '"><b>' + hhmm(p.s) +
          '</b><span>' + hhmm(p.e) + '</span></div>';
        for (let d = 0; d < D; d++) {
          h += '<div class="gr-c" data-d="' + d + '" data-p="' + i + '" style="grid-row:' +
            (i + 2) + ';grid-column:' + (d + 2) + '"></div>';
        }
      });
      for (let d = 0; d < D; d++) {
        const L = cls().filter((c) => c.day === d && vis(c))
          .map((c) => ({ c: c, r: rowsOf(c) }))
          .sort((a, b) => a.r[0] - b.r[0] || a.c.start - b.c.start);
        /* cours qui se chevauchent (semaines A et B) : côte à côte */
        const lanes = [];
        L.forEach((x) => {
          let k = lanes.findIndex((end) => end < x.r[0]);
          if (k < 0) { k = lanes.length; lanes.push(-1); }
          lanes[k] = x.r[1];
          x.k = k;
        });
        L.forEach((x) => {
          const grp = L.filter((y) => y.r[0] <= x.r[1] && y.r[1] >= x.r[0]);
          const n = Math.max.apply(null, grp.map((y) => y.k)) + 1;
          const c = x.c;
          const key = c.id + '|' + c.day + '|' + x.r[0] + '|' + x.r[1];
          seen[key] = 1;
          h += '<div class="gr-b' + (c.guess ? ' is-guess' : '') +
            (prev && !prev[key] ? ' is-new' : '') + '" data-id="' +
            o.esc(c.id) + '" style="grid-row:' + (x.r[0] + 2) + ' / span ' +
            (x.r[1] - x.r[0] + 1) + ';grid-column:' + (d + 2) + ';--c:' +
            o.esc(c.color || colorOf(c.subject)) + ';--ln:' + x.k + ';--lns:' + n + '">' +
            '<b>' + o.esc(c.subject || '?') + '</b>' +
            (c.room ? '<small>' + o.esc(c.room) + '</small>' : '') +
            (c.week ? '<i>' + c.week + '</i>' : '') + '</div>';
        });
      }
      return h;
    }

    host.innerHTML =
      '<div class="gr-pal" data-noswipe></div>' +
      '<p class="gr-hint" aria-live="polite"></p>' +
      '<div class="gr-tools">' +
      '<button type="button" class="gr-tool" data-gx="undo" aria-label="' +
      t('Annuler', 'Undo') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5"/>' +
      '<path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button>' +
      '<div class="gr-seg" role="group" aria-label="' + t('Semaines', 'Weeks') + '">' +
      [['', t('Toutes sem.', 'All weeks')], ['A', 'A'], ['B', 'B']]
        .map((w) => '<button type="button" data-gw="' + w[0] + '"' + (w[0] ? ' aria-label="' +
          t('Semaine ', 'Week ') + w[0] + '"' : '') + '>' + w[1] + '</button>').join('') +
      '</div>' +
      '<button type="button" class="gr-tool" data-gx="sat"></button>' +
      '<button type="button" class="gr-tool" data-gx="hours" aria-label="' +
      t('Mes horaires', 'My hours') + '"><svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><span>' +
      t('Heures', 'Hours') + '</span></button>' +
      '</div>' +
      '<div class="gr" data-noswipe role="application" aria-label="' +
      t('Grille de l\'emploi du temps', 'Timetable grid') + '"></div>';

    const pal = host.querySelector('.gr-pal');
    const hint = host.querySelector('.gr-hint');
    const grid = host.querySelector('.gr');
    const tools = host.querySelector('.gr-tools');

    function draw() {
      pal.innerHTML = paletteHtml();
      hint.innerHTML = hintText();
      grid.style.setProperty('--days', nDays());
      grid.style.setProperty('--rows', per().length);
      grid.classList.toggle('has-brush', !!st.brush && st.brush !== ERASE);
      grid.classList.toggle('is-erase', st.brush === ERASE);
      grid.style.setProperty('--bc', st.brush && st.brush !== ERASE ? colorOf(st.brush) : 'transparent');
      grid.innerHTML = gridHtml();
      tools.querySelector('[data-gx="undo"]').disabled = !hist.length;
      tools.querySelectorAll('[data-gw]').forEach((b) => {
        b.classList.toggle('on', b.getAttribute('data-gw') === (st.week || ''));
      });
      const sat = tools.querySelector('[data-gx="sat"]');
      const satOn = nDays() >= 6;
      sat.classList.toggle('on', satOn);
      sat.disabled = cls().some((c) => c.day >= 5) && satOn;
      sat.innerHTML = (satOn ? '✓ ' : '+ ') + t('Sam.', 'Sat');
      sat.setAttribute('aria-label', t('Samedi', 'Saturday'));
      o.onChange();
    }

    function setBrush(b) {
      st.brush = st.brush === b ? null : b;
      o.vib(6);
      draw();
      const on = pal.querySelector('.gr-chip.on');
      if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    /* ---------- Géométrie : quelle case sous le doigt ---------- */
    let geo = null;
    function measure() {
      const D = nDays();
      const cols = [], rows = [];
      for (let d = 0; d < D; d++) {
        const r = grid.querySelector('.gr-c[data-d="' + d + '"][data-p="0"]').getBoundingClientRect();
        cols.push((r.left + r.right) / 2);
      }
      per().forEach((_, p) => {
        const r = grid.querySelector('.gr-c[data-d="0"][data-p="' + p + '"]').getBoundingClientRect();
        rows.push((r.top + r.bottom) / 2);
      });
      const g = grid.getBoundingClientRect();
      const c0 = grid.querySelector('.gr-c[data-d="0"][data-p="0"]').getBoundingClientRect();
      geo = { cols: cols, rows: rows, l: c0.left - 2, r: g.right, t: c0.top - 2, b: g.bottom };
    }
    function cellAt(x, y) {
      if (!geo) measure();
      if (x < geo.l || x > geo.r || y < geo.t || y > geo.b) return null;
      const near = (arr, v) => {
        let k = 0, bd = 1e9;
        arr.forEach((a, i) => { const dd = Math.abs(a - v); if (dd < bd) { bd = dd; k = i; } });
        return k;
      };
      return { d: near(geo.cols, x), p: near(geo.rows, y) };
    }
    function mark(cells) {
      grid.querySelectorAll('.gr-c.is-target').forEach((e) => e.classList.remove('is-target'));
      (cells || []).forEach((c) => {
        const e = grid.querySelector('.gr-c[data-d="' + c.d + '"][data-p="' + c.p + '"]');
        if (e) e.classList.add('is-target');
      });
    }

    /* ---------- Gestes sur la grille ---------- */
    let g = null; /* geste en cours */

    function ghostOf(label, color) {
      const el = document.createElement('div');
      el.className = 'gr-ghost';
      el.style.setProperty('--c', color);
      el.textContent = label;
      document.body.appendChild(el);
      return el;
    }
    const placeGhost = (el, x, y) => {
      el.style.transform = 'translate3d(' + (x - 40) + 'px,' + (y - 30) + 'px,0)';
    };

    function strokeAt(cell) {
      if (!cell || !g || g.done[cell.d + ':' + cell.p]) return;
      g.done[cell.d + ':' + cell.p] = 1;
      if (!g.saved) { remember(); g.saved = true; }
      if (paint(cell.d, cell.p, g.mode, st.brush)) {
        o.vib(5);
        g.changed = true;
        draw();
      }
    }

    function lift() {
      if (!g || !g.cls) return;
      g.kind = 'move';
      const blk = grid.querySelector('.gr-b[data-id="' + CSS.escape(g.cls.id) + '"]');
      if (blk) blk.classList.add('is-lifted');
      g.ghost = ghostOf(g.cls.subject, g.cls.color || colorOf(g.cls.subject));
      placeGhost(g.ghost, g.x, g.y);
      o.vib([10, 30, 10]);
    }

    function targetCells(cell) {
      if (!cell || !g || !g.cls) return [];
      const r = rowsOf(g.cls);
      const n = r[1] - r[0] + 1;
      const p2 = Math.max(0, Math.min(cell.p, per().length - n));
      const out = [];
      for (let q = p2; q < p2 + n; q++) out.push({ d: cell.d, p: q });
      return out;
    }

    grid.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || g) return;
      measure();
      const blk = e.target.closest('.gr-b');
      const cell = cellAt(e.clientX, e.clientY);
      if (!cell) return;
      try { grid.setPointerCapture(e.pointerId); } catch (er) { /* */ }
      const c = blk ? cls().find((x) => x.id === blk.getAttribute('data-id')) : null;
      g = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY,
        cell: cell, cls: c, kind: 'press', done: {}, saved: false, changed: false };
      if (st.brush) {
        g.mode = st.brush === ERASE ? 'erase'
          : (cls().some((x) => x.day === cell.d && vis(x) && covers(x, cell.p) &&
            (x.subject === st.brush || st.brush === COURS)) ? 'erase' : 'paint');
        /* case vide : on peint tout de suite (réactif) ; sur un cours, on
           attend de savoir si c'est un appui long (déplacer) */
        if (!c) { g.kind = 'stroke'; strokeAt(cell); }
      }
      if (c) g.timer = setTimeout(lift, LONG_MS);
      e.preventDefault();
    });

    grid.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return;
      g.x = e.clientX; g.y = e.clientY;
      const moved = Math.hypot(g.x - g.x0, g.y - g.y0) > MOVE_TOL;
      if (g.kind === 'move') {
        placeGhost(g.ghost, g.x, g.y);
        mark(targetCells(cellAt(g.x, g.y)));
        return;
      }
      if (g.kind === 'press' && moved) {
        clearTimeout(g.timer);
        if (st.brush) { g.kind = 'stroke'; strokeAt(g.cell); } else g.kind = 'none';
      }
      if (g.kind === 'stroke') strokeAt(cellAt(g.x, g.y));
    });

    function endGesture(e, cancelled) {
      if (!g || (e && e.pointerId !== g.id)) return;
      clearTimeout(g.timer);
      const G = g;
      g = null;
      if (G.ghost) G.ghost.remove();
      mark(null);
      if (cancelled) { draw(); return; }
      if (G.kind === 'move') {
        const cell = cellAt(G.x, G.y);
        if (cell) {
          remember();
          if (moveTo(G.cls, cell.d, cell.p)) o.vib(12);
          else hist.pop();
        }
        draw();
        return;
      }
      if (G.kind === 'press') {
        if (st.brush) { G.kind = 'stroke'; g = G; strokeAt(G.cell); g = null; return; }
        /* la fenêtre s'ouvre après le « clic » du toucher : sinon ce clic
           tombe sur le fond de la fenêtre et la referme aussitôt */
        tapAct = G.cls ? () => o.openClass(G.cls.id) : () => pick(G.cell);
        clearTimeout(tapTimer);
        tapTimer = setTimeout(doTap, 400);
      }
    }
    let tapAct = null, tapTimer = 0;
    function doTap() {
      clearTimeout(tapTimer);
      const f = tapAct;
      tapAct = null;
      if (f) f();
    }
    grid.addEventListener('click', () => { if (tapAct) setTimeout(doTap, 0); });
    grid.addEventListener('pointerup', (e) => endGesture(e, false));
    grid.addEventListener('pointercancel', (e) => endGesture(e, true));
    grid.addEventListener('contextmenu', (e) => e.preventDefault());

    /* ---------- Palette : choisir, ou glisser jusqu'à une case ---------- */
    let pd = null;
    pal.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-gb]');
      if (!b || e.button > 0) return;
      pd = { id: e.pointerId, b: b, x0: e.clientX, y0: e.clientY, drag: false };
    });
    pal.addEventListener('pointermove', (e) => {
      if (!pd || e.pointerId !== pd.id) return;
      const dx = e.clientX - pd.x0, dy = e.clientY - pd.y0;
      if (!pd.drag) {
        if (Math.hypot(dx, dy) < MOVE_TOL) return;
        const name = pd.b.getAttribute('data-gb');
        /* vers le bas : on emporte la matière ; sur le côté : la palette défile */
        if (name === ERASE || Math.abs(dy) < Math.abs(dx)) { pd = null; return; }
        pd.drag = true;
        pd.name = name;
        try { pal.setPointerCapture(e.pointerId); } catch (er) { /* */ }
        pd.ghost = ghostOf(name, colorOf(name));
        measure();
        o.vib(8);
      }
      placeGhost(pd.ghost, e.clientX, e.clientY);
      const cell = cellAt(e.clientX, e.clientY);
      mark(cell ? [cell] : null);
    });
    const palEnd = (e, cancelled) => {
      if (!pd || e.pointerId !== pd.id) return;
      const P = pd;
      pd = null;
      if (!P.drag) return;
      P.ghost.remove();
      mark(null);
      const cell = cancelled ? null : cellAt(e.clientX, e.clientY);
      if (!cell) return;
      remember();
      st.brush = P.name;
      if (paint(cell.d, cell.p, 'paint', P.name)) o.vib(10);
      else hist.pop();
      draw();
      P.b.dataset.skip = '1';
    };
    pal.addEventListener('pointerup', (e) => palEnd(e, false));
    pal.addEventListener('pointercancel', (e) => palEnd(e, true));
    pal.addEventListener('click', (e) => {
      const b = e.target.closest('[data-gb],[data-gx]');
      if (!b) return;
      if (b.dataset.skip) { delete b.dataset.skip; return; }
      if (b.getAttribute('data-gx') === 'other') { askOther(null); return; }
      setBrush(b.getAttribute('data-gb'));
    });

    /* ---------- Outils ---------- */
    tools.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const w = b.getAttribute('data-gw');
      if (w !== null) { st.week = w || ''; o.vib(6); draw(); return; }
      const x = b.getAttribute('data-gx');
      if (x === 'undo') undo();
      else if (x === 'sat') { st.sat = !st.sat; draw(); }
      else if (x === 'hours') hours();
    });

    /* ---------- Fenêtres : matière pour une case, autre matière, horaires ---- */
    function pick(cell) {
      const P = per();
      const names = o.shortDays();
      const list = [COURS];
      cls().forEach((c) => { if (c.subject && list.indexOf(c.subject) < 0) list.push(c.subject); });
      SUBJ.forEach((x) => { if (list.indexOf(x[0]) < 0) list.push(x[0]); });
      o.openDlg('<div class="dlg-head"><h3>' + names[cell.d] + ' · ' + hhmm(P[cell.p].s) +
        ' – ' + hhmm(P[cell.p].e) + '</h3></div><p class="gr-dlg-sub">' +
        t('Quel cours ? (il devient ta matière en cours : touche les autres cases pour ' +
          'la poser)', 'Which class? (it becomes your brush: tap other cells to place it)') +
        '</p><div class="gr-pick">' + list.map((n) => '<button type="button" class="gr-chip" ' +
          'data-pk="' + o.esc(n) + '" style="--c:' + o.esc(colorOf(n)) + '"><i></i>' + o.esc(n) +
          '</button>').join('') + '<button type="button" class="gr-chip gr-more" data-pk="">+ ' +
        t('Autre', 'Other') + '</button></div><div class="dlg-actions"><span class="sp"></span>' +
        '<button type="button" class="ghost" data-x="cancel">' + t('Fermer', 'Close') +
        '</button></div>', (dlg) => {
        dlg.querySelector('[data-x="cancel"]').onclick = () => dlg.close();
        dlg.querySelector('.gr-pick').onclick = (e) => {
          const b = e.target.closest('[data-pk]');
          if (!b) return;
          const n = b.getAttribute('data-pk');
          dlg.close();
          if (!n) { askOther(cell); return; }
          remember();
          st.brush = n;
          paint(cell.d, cell.p, 'paint', n);
          o.vib(10);
          draw();
        };
      });
    }

    function askOther(cell) {
      o.openDlg('<div class="dlg-head"><h3>' + t('Autre matière', 'Other subject') + '</h3></div>' +
        '<input class="pl-input pl-wide" name="subject" maxlength="40" required ' +
        'autocomplete="off" placeholder="' + t('Ex. : Spé Maths, Grec, Étude…',
          'E.g. Further Maths, Latin, Study hall…') + '">' +
        '<div class="dlg-actions"><span class="sp"></span><button type="button" class="ghost" ' +
        'data-x="cancel">' + t('Annuler', 'Cancel') + '</button><button type="submit" ' +
        'class="primary">' + t('Ajouter', 'Add') + '</button></div>', (dlg) => {
        const f = dlg.querySelector('form');
        dlg.querySelector('[data-x="cancel"]').onclick = () => dlg.close();
        setTimeout(() => { try { f.elements.subject.focus(); } catch (e) { /* */ } }, 60);
        f.onsubmit = (e) => {
          e.preventDefault();
          const n = f.elements.subject.value.trim().replace(/\s+/g, ' ');
          if (!n) return;
          st.custom = (st.custom || []).filter((x) => x !== n);
          st.custom.unshift(n);
          st.brush = n;
          dlg.close();
          if (cell) { remember(); paint(cell.d, cell.p, 'paint', n); }
          o.vib(8);
          draw();
        };
      });
    }

    function hours() {
      const P = per().map((p) => ({ s: p.s, e: p.e }));
      const rowH = (p, i) => '<div class="gr-hrow" data-i="' + i + '"><span>' + (i + 1) +
        '</span><input type="time" class="pl-input" data-h="s" value="' + o.toHHMM(p.s) +
        '"><em>→</em><input type="time" class="pl-input" data-h="e" value="' + o.toHHMM(p.e) +
        '"><button type="button" class="pl-icon-btn" data-hx="del" aria-label="' +
        t('Supprimer la ligne', 'Delete row') + '">×</button></div>';
      o.openDlg('<div class="dlg-head"><h3>' + t('Mes horaires', 'My hours') + '</h3></div>' +
        '<p class="gr-dlg-sub">' + t('Les heures de chaque ligne de ta grille, comme sur ' +
          'ton carnet. Tes cours suivent.', 'The times of each row of your grid. Your ' +
          'classes follow.') + '</p><div class="gr-presets">' +
        '<button type="button" class="gr-chip" data-hx="hourly">' +
        t('Heures pleines (8 h, 9 h…)', 'On the hour (8, 9…)') + '</button>' +
        '<button type="button" class="gr-chip" data-hx="lycee">' +
        t('Cours de 55 min (8 h 00, 8 h 55…)', '55-min classes (8:00, 8:55…)') + '</button>' +
        '</div><div class="gr-hrows">' + P.map(rowH).join('') + '</div>' +
        '<button type="button" class="pl-link" data-hx="add">+ ' +
        t('Ajouter une ligne', 'Add a row') + '</button>' +
        '<div class="dlg-actions"><span class="sp"></span><button type="button" class="ghost" ' +
        'data-x="cancel">' + t('Annuler', 'Cancel') + '</button><button type="submit" ' +
        'class="primary">' + t('Enregistrer', 'Save') + '</button></div>', (dlg) => {
        const f = dlg.querySelector('form');
        const box = dlg.querySelector('.gr-hrows');
        dlg.querySelector('[data-x="cancel"]').onclick = () => dlg.close();
        const read = () => Array.from(box.querySelectorAll('.gr-hrow')).map((r) => ({
          s: o.toMin(r.querySelector('[data-h="s"]').value || '08:00'),
          e: o.toMin(r.querySelector('[data-h="e"]').value || '09:00')
        }));
        const fill = (L) => { box.innerHTML = L.map(rowH).join(''); };
        dlg.addEventListener('click', (e) => {
          const b = e.target.closest('[data-hx]');
          if (!b) return;
          const k = b.getAttribute('data-hx');
          if (k === 'hourly') fill(hourly());
          else if (k === 'lycee') fill(lycee());
          else if (k === 'add') {
            const L = read();
            const last = L[L.length - 1] || { e: 8 * 60 };
            L.push({ s: last.e, e: Math.min(23 * 60 + 59, last.e + 60) });
            fill(L);
          } else if (k === 'del') {
            if (box.children.length > 1) b.closest('.gr-hrow').remove();
          }
        });
        f.onsubmit = (e) => {
          e.preventDefault();
          let L = read().filter((p) => p.e > p.s).sort((a, b) => a.s - b.s);
          if (!L.length) return;
          L = L.filter((p, i) => i === 0 || p.s >= L[i - 1].e - 1);
          remember();
          setPeriods(L);
          dlg.close();
          draw();
        };
      });
    }

    /* Nouvelles lignes : un cours posé sur des lignes reprend les heures
       des mêmes lignes ; un cours aux horaires libres garde les siens */
    function setPeriods(L) {
      const old = per();
      cls().forEach((c) => {
        const r = rowsOf(c);
        const aligned = old[r[0]] && old[r[1]] && c.start === old[r[0]].s && c.end === old[r[1]].e;
        if (!aligned) return;
        const a = Math.min(r[0], L.length - 1), b = Math.min(r[1], L.length - 1);
        c.start = L[a].s;
        c.end = Math.max(L[b].e, L[a].s + 15);
      });
      dr.periods = L;
    }

    draw();
    return { draw: draw, undo: undo };
  }

  window.JustDoGrille = { mount: mount, derivePeriods: derivePeriods };
})();
