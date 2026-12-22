/* Just do - planning.js v1.2.0
   Planifier la discipline : le prolongement de l'emploi du temps.
   - L'eleve donne son emploi du temps (photo, fichier .ics, ou a la main)
   - l'app en deduit ses cours et propose une journee du reveil au coucher
   - vues Jour / Semaine / Mois, taches programmees a n'importe quelle date
   Donnees : localStorage 'justdo-discipline-plan' (format 2, migration
   automatique depuis le format de la v1.0.2 / v1.1.0). */
(function () {
  'use strict';

  const STORAGE_KEY = 'justdo-discipline-plan';
  const DAYS_FR = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi',
    'Samedi', 'Dimanche'];
  const DAYS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday',
    'Saturday', 'Sunday'];
  const SHORT_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const SHORT_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  /* types de creneaux que l'on peut cocher */
  const TICK = { prod: 1, sport: 1, task: 1 };
  /* couleurs par type (les cours ont la couleur de leur matiere) */
  const TYPE_COL = {
    prod: '#9aa4ff', sport: '#ff7a7a', hobby: '#4fd1a1', meal: '#f0b438',
    sleep: '#8f95d6', travel: '#8a8a9c', task: '#d4af5a', school: '#6fa8ff'
  };
  const SUBJECT_COLS = ['#6fa8ff', '#ff8f6b', '#4fd1a1', '#c58bff',
    '#f0b438', '#ff6b9a', '#4cc3e8', '#a3d955', '#ffb86b', '#8f95ff'];
  const PRESETS = [
    ['Gaming / Détente|5|16:00|18:30', '+ Gaming (Sam)', '+ Gaming (Sat)',
      'Gaming / Chill|5|16:00|18:30'],
    ['Sortie Amis|5|20:30|22:30', '+ Sortie (Sam soir)',
      '+ Night out (Sat)', 'Night out with friends|5|20:30|22:30'],
    ['Temps libre / Famille|6|14:00|17:00', '+ Famille (Dim)',
      '+ Family (Sun)', 'Free time / Family|6|14:00|17:00'],
    ['Lecture / Passion|6|17:30|19:00', '+ Passion (Dim)',
      '+ Passion (Sun)', 'Reading / Passion|6|17:30|19:00']
  ];

  /* ---------- Icones (SVG, jamais d'emoji) ---------- */
  const svg = (d, extra) => '<svg viewBox="0 0 24 24" aria-hidden="true"' +
    (extra || '') + '>' + d + '</svg>';
  const ICO = {
    share: svg('<path d="M12 3v12M7 8l5-5 5 5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    strike: svg('<path d="M4 12h16M8 7c0-1.7 1.8-3 4-3s4 1.2 4 2.6' +
      'M16 17c0 1.7-1.8 3-4 3s-4-1.2-4-2.6"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    left: svg('<path d="M15 5l-7 7 7 7"/>'),
    right: svg('<path d="M9 5l7 7-7 7"/>'),
    cam: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/>' +
      '<circle cx="12" cy="13" r="3.6"/>'),
    img: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/>' +
      '<path d="M3.5 16l5-5 4 4 3-3 5 5"/><circle cx="15.5" cy="9" r="1.4"/>'),
    file: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M9.5 13h7' +
      'M9.5 16.5h7"/>'),
    pen: svg('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'),
    grid: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/>' +
      '<path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17"/>' +
      '<rect x="9.9" y="9.9" width="4.2" height="4.2" rx="1" fill="currentColor" stroke="none"/>'),
    play: svg('<path d="M8 5.5v13l10.5-6.5z"/>'),
    bell: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/>' +
      '<path d="M10 20.5a2 2 0 0 0 4 0"/>'),
    spark: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5' +
      'M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>'),
    cal: svg('<rect x="3.5" y="5" width="17" height="15" rx="3"/>' +
      '<path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    tune: svg('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/>' +
      '<circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
    trash: svg('<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    exam: svg('<path d="M12 4.5L2.5 9 12 13.5 21.5 9z"/>' +
      '<path d="M6.5 11v5c3 2.4 8 2.4 11 0v-5M21.5 9v5"/>'),
    back: svg('<path d="M10 6l-6 6 6 6M4 12h16"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5' +
      'M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8' +
      'M16.9 7.1l1.8-1.8"/>')
  };

  /* ---------- Outils ---------- */
  let langCache = null;
  const isEN = () => {
    if (langCache === null) {
      const l = localStorage.getItem('justdo-lang');
      if (l === 'fr' || l === 'en') langCache = l;
      return l === 'en';
    }
    return langCache === 'en';
  };
  const t = (fr, en) => (isEN() ? en : fr);
  const daysList = () => (isEN() ? DAYS_EN : DAYS_FR);
  const shortDays = () => (isEN() ? SHORT_EN : SHORT_FR);
  const loc = () => (isEN() ? 'en-GB' : 'fr-FR');
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const byStart = (a, b) => a.start - b.start || a.end - b.end;

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function toMin(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return 0;
    const p = hhmm.split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }
  function toHHMM(min) {
    const m = ((Math.round(min) % 1440) + 1440) % 1440;
    return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  }
  function fmtDur(min) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (!h) return m + ' min';
    return m ? h + 'h' + pad(m) : h + 'h';
  }
  const overlaps = (aS, aE, bS, bE) => Math.max(aS, bS) < Math.min(aE, bE);
  function isFree(list, s, e) {
    for (let i = 0; i < list.length; i++) {
      if (overlaps(s, e, list[i].start, list[i].end)) return false;
    }
    return true;
  }
  const uid = (p) => (p || 'sl') + '_' + Math.random().toString(36).slice(2, 9);
  const nowMin = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };

  /* Dates : toujours a midi pour eviter les pieges du changement d'heure */
  function day0(d) {
    const x = d ? new Date(d) : new Date();
    x.setHours(12, 0, 0, 0);
    return x;
  }
  const addD = (d, n) => {
    const x = day0(d);
    x.setDate(x.getDate() + n);
    return x;
  };
  const dow = (d) => (d.getDay() + 6) % 7;
  const weekStart = (d) => addD(d, -dow(d));
  function dkey(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' +
      pad(d.getDate());
  }
  function fromKey(k) {
    const p = String(k).split('-').map(Number);
    return day0(new Date(p[0], (p[1] || 1) - 1, p[2] || 1));
  }
  const todayKey = () => dkey(day0());
  /* numero de semaine ISO (sert aux semaines A / B) */
  /* numero de semaine continu (pas de saut en fin d'annee, contrairement
     au numero ISO : 2026 a 53 semaines, la semaine 53 et la 1 seraient
     toutes deux impaires) -> sert a l'alternance semaine A / B */
  function weekNo(d) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
    x.setDate(x.getDate() - (x.getDay() + 6) % 7);
    return Math.round((x - new Date(2024, 0, 1, 12)) / 6048e5);
  }
  function fmtLong(d) {
    return d.toLocaleDateString(loc(), {
      weekday: 'long', day: 'numeric', month: 'long'
    });
  }
  const fmtShort = (d) => d.toLocaleDateString(loc(),
    { day: 'numeric', month: 'short' });
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function subjectColor(name) {
    let h = 0;
    const s = String(name || '').toLowerCase().trim();
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return SUBJECT_COLS[h % SUBJECT_COLS.length];
  }



  /* =====================================================================
     1. DONNEES : format 2 + migration
     ===================================================================== */
  function defaultConfig() {
    const fixedSport = [];
    for (let i = 0; i < 7; i++) {
      fixedSport.push({
        enabled: i === 1 || i === 3 || i === 5,
        start: i >= 5 ? '10:30' : '18:00', duration: 90
      });
    }
    return {
      wake: '06:30', sleep: '22:30', dinner: '19:30', dinnerDur: 45,
      travel: 0, sportMode: 'auto', sportCount: 3, sportDur: 60,
      fixedSport: fixedSport, focusMax: 3, focusDur: 0, abEven: 'A',
      /* vacances scolaires : zone officielle ('' = pas encore choisie,
         'none' = aucune) et periodes ajoutees a la main */
      holiZone: '', holiCustom: [],
      hobbies: [
        { day: 5, title: t('Sortie / Détente', 'Outing / Chill'),
          start: '16:00', end: '19:00' },
        { day: 6, title: t('Temps libre / Famille', 'Free time / Family'),
          start: '14:00', end: '17:30' }
      ]
    };
  }

  function fixConfig(c) {
    const d = defaultConfig();
    if (!c || typeof c !== 'object') return d;
    Object.keys(d).forEach((k) => { if (c[k] == null) c[k] = d[k]; });
    if (!Array.isArray(c.fixedSport)) c.fixedSport = d.fixedSport;
    while (c.fixedSport.length < 7) {
      c.fixedSport.push({ enabled: false, start: '18:00', duration: 90 });
    }
    if (!Array.isArray(c.hobbies)) c.hobbies = [];
    if (typeof c.holiZone !== 'string') c.holiZone = '';
    c.holiCustom = (Array.isArray(c.holiCustom) ? c.holiCustom : [])
      .filter((h) => h && /^\d{4}-\d{2}-\d{2}$/.test(h.s) &&
        /^\d{4}-\d{2}-\d{2}$/.test(h.e) && h.e >= h.s)
      .map((h) => ({ id: String(h.id || uid('hv')), s: h.s, e: h.e,
        title: String(h.title || '').slice(0, 60) }));
    return c;
  }

  const emptyWeek = () => [[], [], [], [], [], [], []];
  const DINNER_FROM = 15 * 60;
  /* reperes de la journee type : reveil (matin), coucher (soir), diner */
  const isWakeSlot = (s) => s.type === 'sleep' && s.start < 720;
  const isBedSlot = (s) => s.type === 'sleep' && s.start >= 720;
  const isDinnerSlot = (s) => s.type === 'meal' && s.start >= DINNER_FROM;
  /* cle d'un creneau propose par l'app : sert a garder son id quand la
     semaine est refaite (coches et jours masques conserves) et a ne pas
     faire revenir ce que l'eleve a retire de sa semaine */
  const genKey = (d, s) => d + '|' + s.type + '|' + s.title +
    (s.type === 'prod' ? '|' + s.start : '');


  function fixSlot(s) {
    if (!s || typeof s !== 'object') return null;
    const start = Number(s.start);
    const end = Number(s.end);
    if (!isFinite(start) || !isFinite(end)) return null;
    const o = {
      id: s.id || uid(), type: s.type || 'prod',
      title: String(s.title || ''), start: start, end: Math.max(end, start)
    };
    if (Array.isArray(s.items)) o.items = s.items.map(String).slice(0, 30);
    if (s.auto) o.auto = true;
    if (s.gen) o.gen = true;
    if (s.user) o.user = true;
    if (s.room) o.room = String(s.room);
    if (s.color) o.color = String(s.color);
    if (s.from) o.from = String(s.from);
    if (s.ifThen) o.ifThen = String(s.ifThen).slice(0, 160);
    return o;
  }

  /* Ancien format (v1.0.2 / v1.1.0) : { config, schedule[7], skips, done }
     -> cours = creneaux "school", le reste devient la routine. */
  function migrateV1(p) {
    const out = blankData();
    if (p.config && typeof p.config === 'object') {
      const c = Object.assign({}, p.config);
      delete c.days;
      out.config = fixConfig(c);
    }
    const classes = [];
    const routine = emptyWeek();
    const overrides = {};
    if (Array.isArray(p.schedule)) {
      p.schedule.slice(0, 7).forEach((list, d) => {
        (Array.isArray(list) ? list : []).forEach((raw) => {
          const s = fixSlot(raw);
          if (!s) return;
          if (raw.once) {
            const o = overrides[raw.once] || (overrides[raw.once] = {});
            (o.add || (o.add = [])).push(s);
            return;
          }
          if (s.type === 'school') {
            classes.push({
              id: s.id, day: d, start: s.start, end: s.end,
              subject: s.title || t('Cours', 'Classes'), room: '',
              color: '', week: null
            });
            return;
          }
          /* les plages proposees restent regenerables ; le reste est
             garde tel quel lors d'une regeneration complete */
          if (s.auto) s.gen = true;
          else s.user = true;
          routine[d].push(s);
        });
      });
      out.routine = routine.map((l) => l.sort(byStart));
    }
    if (classes.length) {
      out.timetable = { classes: classes, source: 'manual', updated: Date.now() };
    }
    const sk = p.skips && typeof p.skips === 'object' ? p.skips : {};
    Object.keys(sk).forEach((k) => {
      if (!Array.isArray(sk[k]) || !sk[k].length) return;
      const o = overrides[k] || (overrides[k] = {});
      o.skip = sk[k].slice();
    });
    out.overrides = overrides;
    out.done = p.done && typeof p.done === 'object' ? p.done : {};
    out.view = p.viewMode === 'week' ? 'week' : 'day';
    return out;
  }

  function blankData() {
    return {
      version: 2, updated: Date.now(), config: defaultConfig(),
      timetable: null, routine: null, agenda: {}, overrides: {}, done: {},
      deleted: {}, removed: {}, ticks: {}, view: 'day',
      /* 'list' (liste de taches) ou 'plan' (planning heure par heure) ;
         null = pas encore choisi */
      mode: null,
      /* taches « plus tard », sans date */
      someday: [],
      /* examens prepares (examen.js) */
      exams: []
    };
  }

  /* on ne purge que le passe de plus de 60 jours ; le futur est garde */
  function prune(m) {
    const out = {};
    const lim = dkey(addD(day0(), -60));
    if (m && typeof m === 'object') {
      Object.keys(m).forEach((k) => { if (k >= lim) out[k] = m[k]; });
    }
    return out;
  }

  function normalize(p) {
    const o = blankData();
    o.updated = Number(p.updated) || Date.now();
    o.config = fixConfig(p.config);
    if (p.timetable && Array.isArray(p.timetable.classes)) {
      o.timetable = {
        classes: p.timetable.classes.filter((c) => c &&
          isFinite(c.start) && isFinite(c.end) && c.day >= 0 && c.day < 7)
          .map((c) => ({
            id: c.id || uid('c'), day: Number(c.day), start: Number(c.start),
            end: Number(c.end), subject: String(c.subject || ''),
            room: String(c.room || ''), color: String(c.color || ''),
            week: c.week === 'A' || c.week === 'B' ? c.week : null,
            ifThen: c.ifThen ? String(c.ifThen).slice(0, 160) : ''
          })),
        source: p.timetable.source || 'manual',
        updated: Number(p.timetable.updated) || Date.now()
      };
      const per = Array.isArray(p.timetable.periods) ? p.timetable.periods
        .map((x) => ({ s: Number(x && x.s), e: Number(x && x.e) }))
        .filter((x) => isFinite(x.s) && isFinite(x.e) && x.e > x.s && x.s >= 0 && x.e <= 1440)
        .slice(0, 16) : [];
      if (per.length) o.timetable.periods = per;
    }
    if (Array.isArray(p.routine)) {
      o.routine = emptyWeek().map((_, d) =>
        (Array.isArray(p.routine[d]) ? p.routine[d] : [])
          .map(fixSlot).filter(Boolean).sort(byStart));
    }
    const ag = prune(p.agenda);
    Object.keys(ag).forEach((k) => {
      if (!Array.isArray(ag[k])) { delete ag[k]; return; }
      ag[k] = ag[k].filter((x) => x && x.title).map((x) => ({
        id: x.id || uid('tk'), title: String(x.title),
        start: x.start == null ? null : Number(x.start),
        end: x.end == null ? null : Number(x.end),
        cat: x.cat || 'prod', done: !!x.done, struck: !!x.struck,
        rep: x.rep ? String(x.rep) : undefined,
        top: x.top ? true : undefined,
        late: Number(x.late) > 0 ? Math.min(999, Number(x.late)) : undefined,
        doneOn: /^\d{4}-\d{2}-\d{2}$/.test(x.doneOn || '') ? x.doneOn : undefined
      }));
      if (!ag[k].length) delete ag[k];
    });
    o.agenda = ag;
    o.overrides = prune(p.overrides);
    Object.keys(o.overrides).forEach((k) => {
      const v = o.overrides[k] || {};
      o.overrides[k] = {
        skip: Array.isArray(v.skip) ? v.skip.map(String) : [],
        add: Array.isArray(v.add) ? v.add.map(fixSlot).filter(Boolean) : []
      };
    });
    o.done = prune(p.done);
    o.ticks = prune(p.ticks);
    /* taches supprimees { id: date } : la synchro cloud ne les remet pas */
    const lim = Date.now() - 365 * 864e5;
    if (p.deleted && typeof p.deleted === 'object') {
      Object.keys(p.deleted).forEach((id) => {
        const at = Number(p.deleted[id]) || 0;
        if (at > lim) o.deleted[id] = at;
      });
    }
    /* propositions retirees de la semaine { cle: date } (genKey) */
    if (p.removed && typeof p.removed === 'object') {
      Object.keys(p.removed).forEach((k) => {
        const at = Number(p.removed[k]) || 0;
        if (at > lim) o.removed[k] = at;
      });
    }
    o.view = ['day', 'week', 'month'].indexOf(p.view) >= 0 ? p.view : 'day';
    o.mode = p.mode === 'list' || p.mode === 'plan' ? p.mode : null;
    o.someday = (Array.isArray(p.someday) ? p.someday : [])
      .filter((x) => x && x.title && !o.deleted[x.id]).slice(0, 300)
      .map((x) => ({
        id: x.id || uid('tk'), title: String(x.title).slice(0, 120),
        cat: x.cat || 'prod', done: false, struck: false
      }));
    /* examens : gardes un an (examen.js) */
    const old = dkey(addD(day0(), -365));
    o.exams = (Array.isArray(p.exams) ? p.exams : [])
      .filter((x) => x && x.id && /^\d{4}-\d{2}-\d{2}$/.test(x.date || '') && x.date >= old &&
        !o.deleted[x.id]).slice(-80)
      .map((x) => ({
        id: String(x.id).replace(/[^a-z0-9]/gi, ''), date: x.date,
        kind: ['controle', 'partiel', 'oral', 'concours'].indexOf(x.kind) >= 0 ? x.kind : 'controle',
        subj: String(x.subj || '').slice(0, 40),
        chap: (Array.isArray(x.chap) ? x.chap : []).map((c) => String(c).slice(0, 60)).slice(0, 20),
        m: Math.max(10, Math.min(180, Number(x.m) || 45)),
        n: Math.max(1, Math.min(24, Number(x.n) || 1)),
        steps: (Array.isArray(x.steps) ? x.steps : []).slice(0, 24).map((s) => ({
          k: ['mem', 'exo', 'sujet', 'err'].indexOf(s && s.k) >= 0 ? s.k : 'mem',
          c: String((s && s.c) || '').slice(0, 200) })),
        at: Number(x.at) || 0,
        res: ['ok', 'mid', 'ko'].indexOf(x.res) >= 0 ? x.res : undefined
      }));
    return o;
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return blankData();
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return blankData();
      const n = normalize(p.version !== 2 ? migrateV1(p) : p);
      /* migration ou heures de la journee type reparees : ecrit tout de
         suite (sans changer la date de modification, pour ne pas passer
         devant une version plus recente dans le cloud) */
      if (syncTypicalTimes(n) || p.version !== 2) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(n)); }
        catch (e) { /* plein */ }
      }
      return n;
    } catch (e) {
      return blankData();
    }
  }

  let D = loadData();

  function save() {
    D.updated = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(D));
      if (window.JustDoAuth && window.JustDoAuth.pushCloud) {
        window.JustDoAuth.pushCloud();
      }
    } catch (e) { /* stockage plein ou bloque */ }
  }

  /* rangement fait par l'app (tache reportee, seance replacee) : ecrit sans
     changer la date de modification. Sinon ce telephone passait devant une
     version plus recente du compte et l'effacait. */
  function saveQuiet() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(D)); } catch (e) { /* plein */ }
  }

  /* etat de l'interface (non sauvegarde) */
  const ui = {
    screen: null,        /* null = calcule ; 'start','review','rhythm','scan' */
    cursor: day0(),      /* date affichee */
    draft: null,         /* emploi du temps en cours de verification */
    scan: null,          /* { pct, msg, err } pendant la lecture photo */
    lastView: null,
    dir: 'u',
    /* grille de l'emploi du temps (grille.js) : matière choisie, semaine
       A/B, samedi, vue grille ou liste, matières ajoutées, historique */
    grid: { brush: null, week: '', sat: false, view: 'grid', custom: [], hist: [] }
  };

  const hasTT = () => !!(D.timetable && D.timetable.classes.length);
  const hasRoutine = () => !!D.routine;
  function screenNow() {
    if (ui.screen) return ui.screen;
    if (D.mode === 'list') return 'list';
    /* nouveau venu (rien de commence) : liste ou planning ? */
    if (!D.mode && !hasRoutine() && !Object.keys(D.agenda).length) return 'choose';
    if (!hasRoutine()) return 'start';
    return 'board';
  }



  /* =====================================================================
     2. GENERATION de la routine autour des cours
     ===================================================================== */
  const classesOfDow = (d, list) =>
    (list || (D.timetable ? D.timetable.classes : []))
      .filter((c) => c.day === d);

  function focusTitle() { return t('Plage de concentration', 'Focus block'); }

  function proposeBlocks(slots, cfg, maxNew) {
    const out = [];
    if (maxNew <= 0) return out;
    const wakeM = toMin(cfg.wake);
    let sleepM = toMin(cfg.sleep);
    if (sleepM <= wakeM) sleepM += 1440;
    const limit = sleepM - 60;
    const forced = parseInt(cfg.focusDur, 10) || 0;
    const list = slots.slice().sort(byStart);
    const gaps = [];
    let cursor = wakeM + 30;
    list.forEach((s) => {
      if (s.start > cursor + 15) gaps.push([cursor, s.start]);
      cursor = Math.max(cursor, s.end + 15);
    });
    if (limit > cursor + 15) gaps.push([cursor, limit]);
    for (let g = 0; g < gaps.length; g++) {
      let p = gaps[g][0];
      const e = Math.min(gaps[g][1], limit);
      while (e - p >= 45 && out.length < maxNew) {
        let dur = forced || (e - p >= 95 ? 90 : 60);
        if (p + dur > e) {
          if (forced) break;
          dur = e - p;
        }
        out.push({ start: p, end: p + dur });
        p += dur + 25;
      }
    }
    return out;
  }

  /* avertissements de la derniere generation (sport ou loisir impossible
     a placer a l'heure demandee) */
  let genWarn = [];

  /* Routine complete : on garde les creneaux crees par l'eleve (user),
     on regenere le reste autour des cours. Ordre : ce que l'eleve a fixe
     lui-meme (loisirs, sport a heure fixe) passe avant les propositions. */
  function generateRoutine(cfg, classes, keep, removed) {
    const week = emptyWeek();
    const gone = removed || {};
    const wakeM = toMin(cfg.wake);
    let sleepM = toMin(cfg.sleep);
    if (sleepM <= wakeM) sleepM += 1440;
    const dinM = toMin(cfg.dinner);
    const dinDur = parseInt(cfg.dinnerDur, 10) || 45;
    const travel = parseInt(cfg.travel, 10) || 0;
    const busy = emptyWeek();
    const classMin = [0, 0, 0, 0, 0, 0, 0];
    const names = daysList();
    genWarn = [];

    for (let d = 0; d < 7; d++) {
      const cl = classesOfDow(d, classes);
      cl.forEach((c) => {
        busy[d].push({ start: c.start, end: c.end });
        classMin[d] += c.end - c.start;
      });
      ((keep && keep[d]) || []).forEach((s) => {
        week[d].push(s);
        busy[d].push(s);
      });
    }
    /* un creneau que l'eleve a modifie (user) remplace la proposition du
       meme nom ; un creneau retire de la semaine ne revient pas */
    const add = (d, type, title, start, end, extra) => {
      const s = Object.assign({
        id: uid(), type: type, title: title, start: start, end: end, gen: true
      }, extra || {});
      if (gone[genKey(d, s)]) return false;
      if (type !== 'prod' && week[d].some((x) => x.user && x.type === type &&
          x.title === title)) return false;
      week[d].push(s);
      busy[d].push(s);
      return true;
    };
    const userHas = (d, fn) => week[d].some((s) => s.user && fn(s));

    /* loisirs : heures choisies par l'eleve */
    (cfg.hobbies || []).forEach((hb) => {
      const hd = parseInt(hb.day, 10);
      const hs = toMin(hb.start);
      const he = toMin(hb.end);
      const title = hb.title || t('Loisir', 'Hobby');
      if (!(hd >= 0 && hd < 7 && he > hs)) return;
      if (isFree(busy[hd], hs, he)) add(hd, 'hobby', title, hs, he);
      else if (!userHas(hd, (x) => x.type === 'hobby' && x.title === title)) {
        genWarn.push(title + ' (' + names[hd].toLowerCase() + ')');
      }
    });

    /* sport a heures fixes (la journee type fait foi) : place avant les
       trajets et les repas proposes */
    const sDur = parseInt(cfg.sportDur, 10) || 60;
    const sportTitle = t('Sport', 'Workout');
    if (cfg.sportMode === 'fixed') {
      for (let fd = 0; fd < 7; fd++) {
        const fs = cfg.fixedSport[fd];
        if (!fs || !fs.enabled) continue;
        const st = toMin(fs.start);
        const dr = parseInt(fs.duration, 10) || 60;
        if (isFree(busy[fd], st, st + dr)) add(fd, 'sport', sportTitle, st, st + dr);
        else if (!userHas(fd, (x) => x.type === 'sport')) {
          genWarn.push(sportTitle + ' (' + names[fd].toLowerCase() + ')');
        }
      }
    }

    for (let d = 0; d < 7; d++) {
      const cl = classesOfDow(d, classes);
      if (!userHas(d, isWakeSlot)) {
        add(d, 'sleep', t('Réveil & routine du matin', 'Wake up & morning routine'),
          wakeM, wakeM + 30);
      }
      if (cl.length && travel > 0) {
        const first = Math.min.apply(null, cl.map((c) => c.start));
        const last = Math.max.apply(null, cl.map((c) => c.end));
        if (isFree(busy[d], first - travel, first)) {
          add(d, 'travel', t('Trajet', 'Commute'), first - travel, first);
        }
        if (isFree(busy[d], last, last + travel)) {
          add(d, 'travel', t('Trajet retour', 'Commute home'), last, last + travel);
        }
      }
    }

    for (let d = 0; d < 7; d++) {
      if (!userHas(d, (s) => s.type === 'meal' && s.start < DINNER_FROM)) {
        /* dejeuner : premier trou libre autour de midi */
        let placed = false;
        const tries = [720, 735, 705, 750, 690, 765, 780, 675, 795];
        for (let len = 60; len >= 30 && !placed; len -= 15) {
          for (let i = 0; i < tries.length && !placed; i++) {
            if (isFree(busy[d], tries[i], tries[i] + len)) {
              add(d, 'meal', t('Déjeuner', 'Lunch'), tries[i], tries[i] + len);
              placed = true;
            }
          }
        }
      }
      if (!userHas(d, isDinnerSlot)) {
        /* diner a l'heure choisie ; si elle est prise (sport, loisir),
           juste apres, sinon un peu avant */
        const cands = [dinM];
        busy[d].forEach((b) => {
          if (b.end > dinM && b.end <= dinM + 120) cands.push(b.end);
        });
        cands.sort((a, b) => a - b);
        [dinM - 15, dinM - 30, dinM - 45, dinM - 60].forEach((m) => cands.push(m));
        for (let i = 0; i < cands.length; i++) {
          const ds = cands[i];
          if (ds + dinDur <= sleepM && isFree(busy[d], ds, ds + dinDur)) {
            add(d, 'meal', t('Dîner & déconnexion', 'Dinner & unwind'), ds, ds + dinDur);
            break;
          }
        }
      }
      if (!userHas(d, isBedSlot)) {
        add(d, 'sleep', t('Coucher', 'Bedtime'), sleepM, sleepM + 60);
      }
    }

    if (cfg.sportMode !== 'fixed') {
      const target = Math.min(7, Math.max(0, parseInt(cfg.sportCount, 10) || 0));
      const ranked = [0, 1, 2, 3, 4, 5, 6].sort((a, b) =>
        (classMin[a] - (a >= 5 ? 60 : 0)) - (classMin[b] - (b >= 5 ? 60 : 0)));
      /* les seances deja calees par l'eleve comptent */
      const used = [];
      for (let d = 0; d < 7; d++) {
        if (userHas(d, (s) => s.type === 'sport')) used.push(d);
      }
      let placed = used.length;
      /* on evite deux jours de sport colles quand c'est possible */
      const tryDay = (di, spread) => {
        if (used.indexOf(di) >= 0) return false;
        if (spread && used.some((u) => Math.abs(u - di) === 1)) return false;
        const cl = classesOfDow(di, classes);
        const last = cl.length ? Math.max.apply(null, cl.map((c) => c.end)) : 0;
        const cands = cl.length
          ? [last + travel + 30, 1050, 1080, 1020, 990, wakeM + 30]
          : [630, 960, 1020, 540, 1080];
        for (let c = 0; c < cands.length; c++) {
          const cs = Math.round(cands[c] / 15) * 15;
          const ce = cs + sDur;
          if (cs >= wakeM + 30 && ce <= sleepM - 45 && isFree(busy[di], cs, ce) &&
              add(di, 'sport', sportTitle, cs, ce)) {
            used.push(di);
            return true;
          }
        }
        return false;
      };
      for (let r = 0; r < ranked.length && placed < target; r++) {
        if (tryDay(ranked[r], true)) placed++;
      }
      for (let r = 0; r < ranked.length && placed < target; r++) {
        if (tryDay(ranked[r], false)) placed++;
      }
    }

    const maxN = Math.min(4, Math.max(0, parseInt(cfg.focusMax, 10) || 0));
    for (let pd = 0; pd < 7; pd++) {
      proposeBlocks(busy[pd], cfg, maxN).forEach((b) => {
        add(pd, 'prod', focusTitle(), b.start, b.end, { items: [], auto: true });
      });
      week[pd].sort(byStart);
    }
    return week;
  }

  /* les creneaux proposes gardent l'id de leur equivalent d'avant :
     les coches du jour et les « pas ce jour » restent valables */
  function reuseIds(old, week) {
    for (let d = 0; d < 7; d++) {
      const pool = (old[d] || []).filter((s) => !s.user);
      week[d].forEach((s) => {
        if (s.user) return;
        let i = pool.findIndex((o) => genKey(d, o) === genKey(d, s));
        if (i < 0) i = pool.findIndex((o) => o.type === s.type && o.title === s.title);
        if (i < 0) return;
        s.id = pool[i].id;
        pool.splice(i, 1);
      });
    }
  }

  /* creneau « Sport » sans contenu particulier : c'est celui de la
     journee type, pas une activite a part (« Foot », « Piscine »...) */
  const isPlainSport = (s) => s.type === 'sport' &&
    (s.title === 'Sport' || s.title === 'Workout') &&
    !(s.items && s.items.length) && !s.ifThen;

  /* Heures fixes : la journee type fait foi pour le sport. Un « Sport »
     modifie a la main dans le planning ne la suivait plus jamais (il
     restait a l'ancienne heure). On le replie dans la journee type :
     s'il tombe un jour de repos, ce jour devient un jour de sport a cette
     heure ; sinon c'est l'heure de la journee type qui gagne. */
  function foldSport(p) {
    if (!p.routine || p.config.sportMode !== 'fixed') return false;
    let hit = false;
    p.routine.forEach((list, d) => {
      const mine = list.filter((s) => s.user && isPlainSport(s));
      if (!mine.length) return;
      const fs = p.config.fixedSport[d];
      if (fs && !fs.enabled) {
        fs.enabled = true;
        fs.start = toHHMM(mine[0].start);
        fs.duration = Math.max(15, mine[0].end - mine[0].start);
      }
      p.routine[d] = list.filter((s) => mine.indexOf(s) < 0);
      hit = true;
    });
    return hit;
  }

  function regenWeek(p, fresh) {
    const old = p.routine;
    const keep = old ? old.map((l) => l.filter((s) => s.user)) : null;
    if (fresh) p.removed = {};
    const week = generateRoutine(p.config,
      p.timetable ? p.timetable.classes : [], keep, p.removed);
    if (old) reuseIds(old, week);
    p.routine = week;
  }

  /* routine complete (garde les creneaux de l'eleve). fresh : « Refaire
     ma semaine », les propositions retirees peuvent revenir. */
  function rebuildRoutine(fresh) {
    foldSport(D);
    regenWeek(D, fresh);
  }

  /* Au lancement : si le sport de la semaine ne correspond plus a la
     journee type (semaine faite par une ancienne version, ou sport
     deplace a la main), la semaine est refaite. */
  const sportSig = (week) => week.map((l, d) => l.filter((s) => s.type === 'sport')
    .map((s) => d + '@' + s.start + '-' + s.end).join(',')).join(';');
  function repairSport() {
    if (!D.routine) return false;
    const folded = foldSport(D);
    const before = sportSig(D.routine);
    const probe = JSON.parse(JSON.stringify({
      config: D.config, timetable: D.timetable, routine: D.routine,
      removed: D.removed
    }));
    regenWeek(probe, false);
    if (!folded && sportSig(probe.routine) === before) return false;
    D.routine = probe.routine;
    return true;
  }

  /* Journee type modifiee : la semaine suit tout de suite (avant, il
     fallait « Refaire ma semaine » et le sport ou les loisirs changes
     n'etaient meme pas enregistres). */
  let rhythmToastT = 0;
  function applyRhythm(kind) {
    if (kind) {
      Object.keys(D.removed).forEach((k) => {
        if (k.split('|')[1] === kind) delete D.removed[k];
      });
    }
    if (D.routine) {
      rebuildRoutine(false);
      clearTimeout(rhythmToastT);
      rhythmToastT = setTimeout(() => {
        if (genWarn.length) {
          toast(t('Pas de place pour : ', 'No room for: ') + genWarn.join(', ') +
            t('. Change l\'heure ou ton créneau du jour.',
              '. Change the time or that day\'s slot.'));
        } else {
          toast(t('Ta semaine est à jour.', 'Your week is up to date.'));
        }
      }, 350);
    }
    save();
  }

  /* Reveil, diner, coucher : les creneaux que l'eleve a modifies a la
     main suivent aussi la nouvelle heure s'ils etaient a l'ancienne ;
     les creneaux proposes sont refaits par applyRhythm. */
  function applyTime(key, oldV, newV) {
    if (!D.routine) return;
    const wk = toMin(D.config.wake);
    let o = toMin(oldV);
    let n = toMin(newV);
    if (key === 'sleep') {
      if (o <= wk) o += 1440;
      if (n <= wk) n += 1440;
    }
    const pick = key === 'dinner' ? isDinnerSlot : key === 'wake' ? isWakeSlot : isBedSlot;
    D.routine.forEach((list) => {
      list.forEach((s) => {
        if (!s.user || !pick(s) || s.start !== o) return;
        const dur = Math.max(15, s.end - s.start);
        s.start = n;
        s.end = n + dur;
      });
      list.sort(byStart);
    });
  }

  /* Au chargement : les creneaux proposes (reveil, diner, coucher)
     doivent etre a l'heure de la journee type. Repare les semaines
     faites avant que la nouvelle heure s'applique d'elle-meme (le diner
     restait a 19 h 30 alors que la journee type disait 21 h). */
  function syncTypicalTimes(p) {
    if (!p.routine) return false;
    const cfg = p.config;
    const wakeM = toMin(cfg.wake);
    let sleepM = toMin(cfg.sleep);
    if (sleepM <= wakeM) sleepM += 1440;
    const dinM = toMin(cfg.dinner);
    const cls = p.timetable ? p.timetable.classes : [];
    let moved = false;
    p.routine.forEach((list, d) => {
      let hit = false;
      list.forEach((s) => {
        if (!s.gen || s.user) return;
        const dur = Math.max(15, s.end - s.start);
        let want = null;
        if (isWakeSlot(s)) want = wakeM;
        else if (isBedSlot(s)) want = sleepM;
        else if (isDinnerSlot(s)) {
          /* le diner a pu etre decale parce que l'heure etait prise
             (sport, loisir, cours) : on le laisse alors ou il est */
          const fixed = list.filter((x) => x !== s && !(x.auto && !x.user))
            .concat(cls.filter((c) => c.day === d));
          if (isFree(fixed, dinM, dinM + dur)) want = dinM;
        }
        if (want == null || s.start === want) return;
        s.start = want;
        s.end = want + dur;
        hit = true;
      });
      if (!hit) return;
      moved = true;
      /* les plages de concentration proposees qui chevauchent sont retirees */
      p.routine[d] = list.filter((x) => !(x.auto && !x.user &&
        !(x.items && x.items.length) && list.some((y) => y !== x &&
          !(y.auto && !y.user) && overlaps(x.start, x.end, y.start, y.end))))
        .sort(byStart);
    });
    return moved;
  }

  /* ne refait que les plages de concentration proposees */
  function reproposeFocus() {
    if (!D.routine) return;
    for (let d = 0; d < 7; d++) {
      const kept = D.routine[d].filter((s) => !(s.auto && !s.user));
      const busy = kept.concat(classesOfDow(d));
      const maxN = Math.min(4, Math.max(0, parseInt(D.config.focusMax, 10) || 0));
      proposeBlocks(busy, D.config, maxN).forEach((b) => {
        kept.push({
          id: uid(), type: 'prod', title: focusTitle(), start: b.start,
          end: b.end, items: [], auto: true, gen: true
        });
      });
      D.routine[d] = kept.sort(byStart);
    }
  }



  /* =====================================================================
     VACANCES SCOLAIRES : pas de cours (ni de trajet) ces jours-la.
     Calendrier officiel (data.education.gouv.fr, sans compte), garde
     sur l'appareil ; zones A, B, C et Corse aussi integrees ici pour
     marcher hors ligne. Plus les periodes ajoutees a la main.
     ===================================================================== */
  const HOLI_KEY = 'justdo-holidays';
  const HOLI_ZONES = ['Zone A', 'Zone B', 'Zone C', 'Corse', 'Guadeloupe',
    'Guyane', 'Martinique', 'Mayotte', 'Réunion', 'Polynésie',
    'Nouvelle Calédonie', 'Saint Pierre et Miquelon', 'Wallis et Futuna'];
  const HOLI_BASE = (() => {
    const year = [
      ['2026-10-17|2026-11-01|Vacances de la Toussaint',
        '2026-12-19|2027-01-03|Vacances de Noël'],
      '2027-05-07|2027-05-07|Pont de l\'Ascension',
      '2027-07-03|2027-09-01|Vacances d\'Été',
      '2027-10-23|2027-11-07|Vacances de la Toussaint',
      '2027-12-18|2028-01-02|Vacances de Noël',
      '2028-05-25|2028-05-28|Pont de l\'Ascension',
      '2028-07-04|2028-08-31|Vacances d\'Été'
    ];
    const zone = (hiver1, print1, hiver2, print2) => [].concat(year[0], [
      hiver1 + '|Vacances d\'Hiver', print1 + '|Vacances de Printemps'],
    year.slice(1, 5), [hiver2 + '|Vacances d\'Hiver',
      print2 + '|Vacances de Printemps'], year.slice(5));
    const A = zone('2027-02-13|2027-02-28', '2027-04-10|2027-04-25',
      '2028-02-19|2028-03-05', '2028-04-22|2028-05-08');
    return {
      'Zone A': A,
      'Zone B': zone('2027-02-20|2027-03-07', '2027-04-17|2027-05-02',
        '2028-02-05|2028-02-20', '2028-04-08|2028-04-23'),
      'Zone C': zone('2027-02-06|2027-02-21', '2027-04-03|2027-04-18',
        '2028-02-12|2028-02-27', '2028-04-15|2028-05-01'),
      'Corse': A.slice(0, 4).concat(['2027-05-07|2027-05-09|Pont de l\'Ascension'])
    };
  })();
  const holiRow = (x) => {
    const p = x.split('|');
    return { s: p[0], e: p[1], title: p[2] };
  };
  function readHoli() {
    try {
      const h = JSON.parse(localStorage.getItem(HOLI_KEY) || 'null');
      return h && Array.isArray(h.list) ? h : null;
    } catch (e) { return null; }
  }
  let holiCache = readHoli();
  let holiMemo = null;
  const holiOn = () => !!D.config.holiZone && D.config.holiZone !== 'none';

  function holiList() {
    const z = D.config.holiZone;
    const sig = z + '|' + (holiCache ? holiCache.at : 0) + '|' +
      JSON.stringify(D.config.holiCustom);
    if (holiMemo && holiMemo.sig === sig) return holiMemo.list;
    let list = [];
    if (z && z !== 'none') {
      list = holiCache && holiCache.zone === z ? holiCache.list.slice()
        : (HOLI_BASE[z] || []).map(holiRow);
    }
    list = list.concat(D.config.holiCustom.map((h) => ({
      s: h.s, e: h.e, title: h.title || t('Vacances', 'Holidays'), id: h.id
    }))).sort((a, b) => (a.s < b.s ? -1 : a.s > b.s ? 1 : 0));
    holiMemo = { sig: sig, list: list };
    return list;
  }
  /* periode de vacances qui contient ce jour, ou null */
  function holidayOf(date) {
    const k = typeof date === 'string' ? date : dkey(date);
    const l = holiList();
    for (let i = 0; i < l.length; i++) {
      if (l[i].s <= k && k <= l[i].e) return l[i];
    }
    return null;
  }

  /* la date ISO en UTC (« 2026-12-18T23:00:00+00:00 ») tombe la veille a
     minuit heure de Paris : +12 h donne le bon jour */
  const isoDay = (v) => new Date(Date.parse(v) + 432e5).toISOString().slice(0, 10);
  const prevDay = (k) => dkey(addD(fromKey(k), -1));
  let holiBusy = false;
  function refreshHolidays(force) {
    const z = D.config.holiZone;
    if (!z || z === 'none' || holiBusy || !window.fetch) return;
    if (!force && holiCache && holiCache.zone === z &&
        Date.now() - holiCache.at < 7 * 864e5) return;
    if (navigator.onLine === false) return;
    holiBusy = true;
    const where = 'zones="' + z + '" and end_date>="' +
      dkey(addD(day0(), -200)) + '"';
    const url = 'https://data.education.gouv.fr/api/explore/v2.1/catalog/' +
      'datasets/fr-en-calendrier-scolaire/records?select=description,' +
      'start_date,end_date,population&group_by=description,start_date,' +
      'end_date,population&order_by=start_date&limit=100&where=' +
      encodeURIComponent(where);
    fetch(url).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j || !Array.isArray(j.results) || D.config.holiZone !== z) return;
      const per = {};
      j.results.forEach((r) => {
        let d = String(r.description || '');
        if (r.population === 'Enseignants' || !r.start_date || !r.end_date ||
            !/vacances|pont|car[eê]me/i.test(d)) return;
        const s = isoDay(r.start_date);
        let ex = isoDay(r.end_date);
        if (/^d[ée]but/i.test(d)) {
          /* « Debut des vacances d'ete » : jusqu'a la rentree */
          ex = s.slice(0, 4) + '-09-01';
          d = d.replace(/^d[ée]but des /i, '');
          d = d.charAt(0).toUpperCase() + d.slice(1);
        }
        const e = ex > s ? prevDay(ex) : s;
        const key = d + '|' + s;
        if (!per[key] || e < per[key].e) per[key] = { s: s, e: e, title: d };
      });
      const list = Object.keys(per).map((k) => per[k]);
      if (!list.length) return;
      holiCache = { zone: z, at: Date.now(), list: list };
      try { localStorage.setItem(HOLI_KEY, JSON.stringify(holiCache)); }
      catch (e) { /* plein */ }
      const r = root();
      if (r && !r.classList.contains('hidden') && r.style.display !== 'none') render();
    }).catch(() => { /* hors ligne : le calendrier integre suffit */ })
      .then(() => { holiBusy = false; });
  }

  /* =====================================================================
     3. LECTURE d'une journee
     ===================================================================== */
  function weekLetter(date) {
    const even = weekNo(date) % 2 === 0;
    const a = D.config.abEven === 'B' ? !even : even;
    return a ? 'A' : 'B';
  }

  function ov(k) { return D.overrides[k] || { skip: [], add: [] }; }
  function ovw(k) {
    if (!D.overrides[k]) D.overrides[k] = { skip: [], add: [] };
    return D.overrides[k];
  }

  /* tous les creneaux d'une date : cours + routine + ajouts ponctuels */
  function slotsOn(date, raw) {
    const k = dkey(date);
    const d = dow(date);
    const o = ov(k);
    const out = [];
    const wl = weekLetter(date);
    const hol = holidayOf(k);
    if (D.timetable && !hol) {
      D.timetable.classes.forEach((c) => {
        if (c.day !== d || (c.week && c.week !== wl)) return;
        const id = 'c:' + c.id;
        if (o.skip.indexOf(id) >= 0) return;
        out.push({
          id: id, src: 'class', type: 'school', title: c.subject,
          room: c.room, start: c.start, end: c.end,
          color: c.color || subjectColor(c.subject), week: c.week,
          ifThen: c.ifThen || ''
        });
      });
    }
    if (D.routine) {
      D.routine[d].forEach((s) => {
        if (o.skip.indexOf(s.id) >= 0) return;
        if (hol && s.type === 'travel' && s.gen) return;
        out.push(Object.assign({ src: 'routine' }, s));
      });
    }
    o.add.forEach((s) => out.push(Object.assign({ src: 'once' }, s)));
    out.sort(byStart);
    return raw ? out : fitBlocks(out, k);
  }

  const tasksOn = (date) => D.agenda[dkey(date)] || [];
  /* « maths 17h » n'a pas d'heure de fin : on compte une heure */
  const taskEnd = (x) => (x.end != null && x.end > x.start ? x.end : x.start + 60);
  const isAuto = (s) => s.type === 'prod' && s.auto && !(s.items && s.items.length);

  /* Une « plage de concentration » proposee par l'app laisse sa place aux
     taches a heure fixe posees dedans (sinon les deux s'affichaient l'une
     sur l'autre). S'il reste au moins 30 minutes, elle garde le reste. */
  function fitBlocks(slots, k) {
    const tk = (D.agenda[k] || []).filter((x) => x.start != null && !x.struck);
    if (!tk.length) return slots;
    const out = [];
    slots.forEach((s) => {
      if (!isAuto(s) || (D.done[k] && D.done[k][s.id])) { out.push(s); return; }
      const free = [];
      let p = s.start;
      tk.slice().sort(byStart).forEach((x) => {
        const e = taskEnd(x);
        if (e <= p || x.start >= s.end) return;
        if (x.start > p) free.push([p, x.start]);
        p = Math.max(p, e);
      });
      if (p === s.start && !free.length) { out.push(s); return; }
      if (p < s.end) free.push([p, s.end]);
      free.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
      if (free.length && free[0][1] - free[0][0] >= 30) {
        out.push(Object.assign({}, s, { start: free[0][0], end: free[0][1] }));
      }
    });
    return out.sort(byStart);
  }

  /* tout ce qui a une heure ce jour-la : creneaux et taches ensemble */
  const asSlot = (x) => ({
    id: x.id, src: 'task', type: 'task', title: x.title, start: x.start,
    end: taskEnd(x), open: !(x.end != null && x.end > x.start),
    color: TYPE_COL[x.cat] || TYPE_COL.task, task: x
  });
  const flowOn = (date, slots) => (slots || slotsOn(date)).concat(tasksOn(date)
    .filter((x) => x.start != null).map(asSlot)).sort(byStart);

  function unitsOf(s) {
    if (!TICK[s.type]) return [];
    if (s.items && s.items.length) return s.items.map((_, i) => s.id + '#' + i);
    return [s.id];
  }
  const isDone = (k, u) => !!(D.done[k] && D.done[k][u]);
  function setDone(k, u, on) {
    if (!on || D.ticks[k + '|' + u]) D.ticks[k + '|' + u] = Date.now();
    if (on) {
      if (!D.done[k]) D.done[k] = {};
      D.done[k][u] = true;
      setTimeout(() => document.dispatchEvent(new CustomEvent('justdo:action',
        { detail: { kind: 'plan', date: k } })), 0);
    } else if (D.done[k]) {
      delete D.done[k][u];
      /* decoche : note, sinon l'autre appareil remettait la coche */
      if (!Object.keys(D.done[k]).length) delete D.done[k];
    }
  }

  function progress(date, slots) {
    const k = dkey(date);
    let total = 0;
    let done = 0;
    (slots || slotsOn(date)).forEach((s) => {
      unitsOf(s).forEach((u) => {
        total++;
        if (isDone(k, u)) done++;
      });
    });
    tasksOn(date).forEach((x) => {
      if (x.struck) return;
      total++;
      if (x.done) done++;
    });
    return { total: total, done: done };
  }



  /* =====================================================================
     4. RENDU
     ===================================================================== */
  const root = () => document.getElementById('plan-view');
  const calm = () => document.documentElement.classList.contains('perf-mode') ||
    !!(window.matchMedia &&
      matchMedia('(prefers-reduced-motion: reduce)').matches);


  /* =====================================================================
     4c. « maths demain 17h » : le jour et l'heure ecrits dans la tache
     sont compris, montres AVANT d'ajouter, et une pastille permet de les
     ignorer. Rien de clair = null, le texte reste tel quel.
     (Pas de (?<=...) ici : les iPhone d'avant iOS 16.4 refuseraient tout
     le fichier.)
     ===================================================================== */
  const W_DAYS = {
    fr: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
    en: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
  };
  const W_MONTHS = {
    fr: ['janv(?:ier)?\\.?', 'f[ée]v(?:rier)?\\.?', 'mars', 'avr(?:il)?\\.?', 'mai', 'juin',
      'juil(?:let)?\\.?', 'ao[ûu]t', 'sept(?:embre)?\\.?', 'oct(?:obre)?\\.?',
      'nov(?:embre)?\\.?', 'd[ée]c(?:embre)?\\.?'],
    en: ['jan(?:uary)?', 'feb(?:ruary)?', 'mar(?:ch)?', 'apr(?:il)?', 'may', 'june?', 'july?',
      'aug(?:ust)?', 'sept?(?:ember)?', 'oct(?:ober)?', 'nov(?:ember)?', 'dec(?:ember)?']
  };
  const W_NUM = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, a: 1, one: 1, two: 2, three: 3, four: 4 };
  /* « demain soir » : une heure raisonnable, modifiable ensuite */
  const W_PART = [[/^mat|^morn/i, 540], [/^midi|^noon/i, 720], [/^apr|^after/i, 840],
    [/^soir|^even/i, 1140], [/^night/i, 1200]];

  function readWhen(raw) {
    const en = isEN();
    const base = day0();
    let s = ' ' + String(raw).replace(/\s+/g, ' ').trim() + ' ';
    let date = null;
    let start = null;
    let end = null;
    let part = null;
    let today = false;
    const cut = (src, fn) => {
      let hit = false;
      s = s.replace(new RegExp(' (?:' + src + ')(?=[ ,;.!?])', 'gi'), (m, ...r) => {
        const str = r.pop();
        const off = r.pop();
        if (hit || fn(r, str.slice(0, off), str.slice(off + m.length)) === false) return m;
        hit = true;
        return ' ';
      });
      return hit;
    };
    const setDay = (n) => { date = addD(base, n); };
    const setPart = (p) => {
      const f = p && W_PART.find((x) => x[0].test(p));
      if (f) part = f[1];
    };
    const at = (h, m) => (h != null && +h < 24 && +(m || 0) < 60 ? +h * 60 + +(m || 0) : null);
    /* « avant 18h », « pendant 2h » : on ne touche pas */
    const LIMIT = en ? /(?:before|until|till|by|for|during)$/i
      : /(?:avant|jusqu['’]? ?[àa]|d['’]ici|pendant|durant)$/i;
    const OF = en ? /^ of /i : /^ (?:de |d['’])/i;

    /* ---- l'heure ---- */
    const span = (r, before) => {
      if (LIMIT.test(before)) return false;
      const a = at(r[0], r[1]);
      const b = at(r[2], r[3]);
      if (a == null || b == null || b <= a) return false;
      start = a;
      end = b;
      return true;
    };
    let ok = cut((en ? '(?:from )?' : '(?:de |entre )?') +
      '(\\d{1,2})(?:(?: ?h ?|:)(\\d{2})?)? ?(?:-|–|à|et|to) ?(\\d{1,2})(?: ?h ?|:)(\\d{2})?', span);
    if (!ok && en) {
      const pm = (h, x) => (/^p/i.test(x) ? +h % 12 + 12 : +h % 12);
      ok = cut('(?:from )?(\\d{1,2})(?::(\\d{2}))? ?(?:-|–|to) ?(\\d{1,2})(?::(\\d{2}))? ?(am|pm)',
        (r, before) => span([pm(r[0], r[4]), r[1], pm(r[2], r[4]), r[3]], before)) ||
        cut('(?:at |around |@ ?)?(\\d{1,2})(?::(\\d{2}))? ?(am|pm)', (r, before) => {
          if (LIMIT.test(before)) return false;
          start = at(pm(r[0], r[2]), r[1]);
          return start != null;
        });
    }
    if (!ok) {
      ok = cut((en ? '(at |around |@ ?)?' : '(à |a |vers |pour |d[èe]s |@ ?)?') +
        '(\\d{1,2})(?: ?h ?(\\d{2})?|:(\\d{2}))', (r, before, after) => {
        /* « réviser 2h », « 1h de sport » : une durée, pas une heure */
        if (LIMIT.test(before) || (!r[0] && (+r[1] < 6 || OF.test(after)))) return false;
        start = at(r[1], r[2] || r[3]);
        return start != null;
      });
    }
    if (!ok) {
      ok = cut(en ? 'at (noon)' : '[àa] (midi)', () => { start = 720; return true; }) ||
        (en && cut('at (\\d{1,2})', (r) => {
          start = at(+r[0] < 7 ? +r[0] + 12 : r[0], 0);
          return start != null;
        }));
    }

    /* ---- le jour ---- */
    const days = W_DAYS[en ? 'en' : 'fr'];
    const D7 = '(' + days.join('|') + ')';
    const MO = '(' + W_MONTHS[en ? 'en' : 'fr'].join('|') + ')';
    const PART = en ? '(?: (morning|noon|afternoon|evening|night))?'
      : '(?: (matin|midi|apr[èe]s[- ]midi|aprem|soir))?';
    const calendar = (dd, mm, yy) => {
      const y = yy ? (+yy < 100 ? 2000 + +yy : +yy) : base.getFullYear();
      let d = new Date(y, mm - 1, dd);
      if (d.getDate() !== +dd || d.getMonth() !== mm - 1) return false;
      if (!yy && d < base) d = new Date(y + 1, mm - 1, dd);
      date = d;
      return true;
    };
    const month = (txt) => W_MONTHS[en ? 'en' : 'fr']
      .findIndex((x) => new RegExp('^' + x + '$', 'i').test(txt)) + 1;
    const weekday = (r) => {
      setDay((days.indexOf(r[0].toLowerCase()) - dow(base) + 7) % 7 || 7);
      setPart(r[1]);
      return true;
    };
    const LIM = (fn) => (r, before, after) => (LIMIT.test(before) ? false : fn(r, before, after));
    if (en) {
      cut('(?:for |on )?(?:the )?day after tomorrow', () => { setDay(2); }) ||
      cut('(?:for |by )?tomorrow' + PART, (r) => { setDay(1); setPart(r[0]); }) ||
      cut('(?:for )?today', () => { setDay(0); today = true; }) ||
      cut('tonight', () => { setDay(0); part = 1140; }) ||
      cut('this (morning|afternoon|evening)', (r) => { setDay(0); setPart(r[0]); }) ||
      cut('(?:for |on )?(?:' + D7 + ',? )?' + MO + ' (\\d{1,2})(?:st|nd|rd|th)?',
        (r) => calendar(r[2], month(r[1]))) ||
      cut('(?:for |on )?(?:' + D7 + ',? )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?' + MO,
        (r) => calendar(r[1], month(r[2]))) ||
      cut('(?:for |on )?(?:this |next )?' + D7 + PART, LIM(weekday)) ||
      cut('in (\\d{1,2}|a|one|two|three|four) (day|week)s?', (r) => {
        setDay((W_NUM[r[0].toLowerCase()] || +r[0]) * (/^w/i.test(r[1]) ? 7 : 1));
      }) ||
      cut('(?:for )?next week', () => { setDay(7 - dow(base)); }) ||
      cut('(?:for )?(?:this |the )weekend', () => { setDay(Math.max(0, 5 - dow(base))); }) ||
      cut('(?:for |on )?(\\d{1,2})/(\\d{2})(?:/(\\d{2,4}))?', LIM((r) => calendar(r[0], r[1], r[2])));
    } else {
      cut('(?:pour )?apr[èe]s[- ]demain' + PART, LIM((r) => { setDay(2); setPart(r[0]); })) ||
      cut('(?:pour )?(?:demain|dmn|2main)' + PART, LIM((r) => { setDay(1); setPart(r[0]); })) ||
      cut('(?:pour )?(?:aujourd[\'’]hui|ajd|auj)', () => { setDay(0); today = true; }) ||
      cut('(?:pour )?cet? (matin|midi|apr[èe]s[- ]midi|aprem|soir)',
        (r) => { setDay(0); setPart(r[0]); }) ||
      cut('(?:pour )?(?:le )?(?:' + D7 + ' )?(\\d{1,2})(?:er)? ' + MO,
        LIM((r) => calendar(r[1], month(r[2])))) ||
      cut('(?:pour )?(?:le |ce )?' + D7 + '(?: prochain)?' + PART, LIM(weekday)) ||
      cut('dans (\\d{1,2}|une?|deux|trois|quatre) (jour|semaine)s?', (r) => {
        setDay((W_NUM[r[0].toLowerCase()] || +r[0]) * (/^s/i.test(r[1]) ? 7 : 1));
      }) ||
      cut('(?:pour )?la semaine prochaine', () => { setDay(7 - dow(base)); }) ||
      cut('(?:pour )?(?:ce|le) week[- ]?end', () => { setDay(Math.max(0, 5 - dow(base))); }) ||
      cut('(?:pour )?le (\\d{1,2})[/.](\\d{1,2})(?:[/.](\\d{2,4}))?',
        LIM((r) => calendar(r[0], r[1], r[2]))) ||
      cut('(\\d{1,2})/(\\d{2})(?:/(\\d{2,4}))?', LIM((r) => calendar(r[0], r[1], r[2]))) ||
      /* « le 12 » : seulement a la fin (« faire le 4 page 52 » n'est pas une date) */
      cut('(?:pour )?le (\\d{1,2})(?:er)?', LIM((r, before, after) => {
        if (after.trim() || +r[0] < 1 || +r[0] > 31) return false;
        for (let i = 0; i < 4; i++) {
          const d = new Date(base.getFullYear(), base.getMonth() + i, +r[0]);
          if (d.getDate() === +r[0] && d > base) { date = d; return true; }
        }
        return false;
      }));
    }
    if (!date && start == null) return null;
    if (start == null && part != null &&
      !(dkey(date) === todayKey() && part <= nowMin())) start = part;

    const tail = en ? /(?:[\s,;:–-]|\s(?:at|on|for|by|in|to|from))+$/i
      : /(?:[\s,;:–-]|\s(?:pour|à|le|du|de|vers|d[èe]s))+$/i;
    const title = s.replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').trim()
      .replace(tail, '').replace(/^[\s,;:–-]+/, '');
    if (!title) return null;
    return { title: title, date: date ? dkey(date) : null, start: start, end: end, today: today };
  }

  /* ou va la tache : base = 'today', 'tomorrow', 'later' ou une date */
  function placeOf(w, base) {
    const tk = todayKey();
    const tm = dkey(addD(day0(), 1));
    if (w && w.date) return w.date;
    const k = base === 'today' ? tk : base === 'tomorrow' ? tm
      : base === 'later' ? (w && w.start != null ? tk : null) : base;
    /* « maths 8h » ecrit a 13 h : c'est pour demain */
    return k === tk && w && w.start != null && w.start <= nowMin() ? tm : k;
  }
  const whenLabel = (k, w) => (k === todayKey() ? t("Aujourd'hui", 'Today')
    : k === dkey(addD(day0(), 1)) ? t('Demain', 'Tomorrow') : cap(fmtDay(k))) +
    (w && w.start != null ? ' · ' + toHHMM(w.start) +
      (w.end != null ? ' – ' + toHHMM(w.end) : '') : '');

  /* La ligne d'ajout, commune a la Liste et a la vue Jour (day = le jour) */
  function quickForm(day) {
    const where = ui.quick || 'today';
    return '<form class="pl-quick' + (day ? ' is-day' : '') + '" data-form="quick" ' +
      'autocomplete="off"' + (day ? ' data-k="' + day + '"' : '') + '>' +
      '<input class="pl-input pl-grow" name="q" maxlength="80" enterkeyhint="done" ' +
      'placeholder="' + esc(day ? t('Ajouter : maths 17h', 'Add: maths 5pm')
        : t('Ex. : maths demain 17h', 'E.g. maths tomorrow 5pm')) +
      '" aria-label="' + esc(t('Nouvelle tâche', 'New task')) + '">' +
      (day ? '<button type="button" class="pl-icon-btn pl-quick-more" data-act="quickMore" ' +
        'aria-label="' + t('Avec plus d\'options', 'With more options') + '" title="' +
        t('Jour, durée, répétition…', 'Day, length, repeat…') + '">' + ICO.tune + '</button>' : '') +
      '<button type="submit" class="pl-btn pl-btn-primary pl-quick-go" aria-label="' +
      t('Ajouter', 'Add') + '">' + ICO.plus + '</button>' +
      '<div class="pl-quick-when"' + (day ? ' hidden' : ' role="radiogroup"') + '>' +
      (day ? '' : [['today', t("Aujourd'hui", 'Today')], ['tomorrow', t('Demain', 'Tomorrow')],
        ['later', t('Plus tard', 'Later')]].map((w) => '<button type="button" ' +
        'data-act="quickWhen" data-v="' + w[0] + '" role="radio" aria-checked="' +
        (where === w[0]) + '" class="' + (where === w[0] ? 'on' : '') + '">' + w[1] +
        '</button>').join('')) +
      '<button type="button" class="pl-quick-read" data-act="quickRaw" hidden></button>' +
      '</div></form>';
  }
  const examIn = (w) => (EX() && w ? EX().fromText(w.title) : null);
  function quickChip(form, html, cls) {
    const c = form.querySelector('.pl-quick-read');
    c.className = 'pl-quick-read' + (cls ? ' ' + cls : '');
    c.innerHTML = html;
    c.hidden = !html;
    form.classList.toggle('auto', !!html && !cls);
    if (form.dataset.k) c.parentNode.hidden = !html;
  }
  /* a chaque lettre : ce que l'app a compris */
  function quickRead(form) {
    const v = form.elements.q.value.trim();
    if (!v) ui.raw = false;
    const w = v && !ui.raw ? readWhen(v) : null;
    const k = w && placeOf(w, form.dataset.k || ui.quick || 'today');
    const ex = w && k && k > todayKey() && examIn(w);
    quickChip(form, w ? (ex ? ICO.exam : ICO.clock) + '<span>' + esc(whenLabel(k, w)) +
      '</span><i aria-label="' + t('Ignorer', 'Ignore') + '">×</i>' : '');
  }

  /* les lignes glissent a leur nouvelle place au lieu de sauter */
  function renderFlip() {
    const r = root();
    const was = {};
    const rows = () => [].slice.call(r.querySelectorAll('.pl-li[data-id]'));
    if (!calm()) rows().forEach((e) => { was[e.dataset.id] = e.getBoundingClientRect().top; });
    render();
    if (calm()) return;
    rows().map((e) => [e, was[e.dataset.id] - e.getBoundingClientRect().top])
      .forEach((m) => {
        if (Math.abs(m[1]) > 1 && m[0].animate) {
          m[0].animate([{ transform: 'translateY(' + m[1] + 'px)' }, { transform: 'none' }],
            { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' });
        }
      });
  }

  /* =====================================================================
     4b. LISTE : une to-do list pour ceux qui ne veulent pas de planning
     heure par heure. Memes taches que le Planifier (D.agenda), plus
     D.someday (« plus tard », sans date).
     ===================================================================== */
  const TOP_MAX = 3;
  const ICO_STAR = svg('<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8' +
    '-4.2-4.1 5.8-.8z"/>');

  /* Une tache sans heure, ni faite ni barree, d'un jour passe passe a
     aujourd'hui (« reportee »). Les taches a heure fixe et les taches
     repetees chaque jour restent ou elles sont. */
  function carryOver() {
    const tk = todayKey();
    const lim = dkey(addD(day0(), -30));
    let moved = 0;
    Object.keys(D.agenda).forEach((k) => {
      if (k >= tk || k < lim) return;
      const keep = [];
      D.agenda[k].forEach((x) => {
        if (!x.done && !x.struck && x.start == null && !x.rep) {
          x.late = (x.late || 0) + Math.max(1,
            Math.round((fromKey(tk) - fromKey(k)) / 864e5));
          (D.agenda[tk] || (D.agenda[tk] = [])).push(x);
          moved++;
        } else keep.push(x);
      });
      if (keep.length) D.agenda[k] = keep;
      else delete D.agenda[k];
    });
    if (moved) saveQuiet();
    return moved;
  }

  const lateTxt = (n) => (n === 1 ? t('reportée d\'hier', 'from yesterday')
    : t('reportée · ' + n + ' j', 'carried · ' + n + ' d'));

  /* ordre : a faire (avec heure d'abord), puis fait, puis barre */
  function sortList(a) {
    const rank = (x) => (x.struck ? 2 : x.done ? 1 : 0);
    return a.slice().sort((x, y) => rank(x) - rank(y) ||
      (x.start == null ? 1e4 : x.start) - (y.start == null ? 1e4 : y.start));
  }

  function listRow(x, k, opt) {
    const today = k === todayKey();
    const col = TYPE_COL[x.cat] || TYPE_COL.task;
    const meta = [];
    if (x.start != null) {
      meta.push(ICO.clock + toHHMM(x.start) +
        (x.end != null && x.end > x.start ? ' – ' + toHHMM(x.end) : ''));
    }
    if (opt && opt.date) meta.push(esc(cap(fmtShort(fromKey(k)))));
    if (EX() && EX().subOf(x)) meta.push(esc(EX().subOf(x)));
    if (x.late && !x.done) meta.push('<i class="pl-late">' + esc(lateTxt(x.late)) + '</i>');
    const sd = k === 'someday';
    return '<li class="pl-task pl-li' + (x.done ? ' is-done' : '') +
      (x.struck ? ' is-struck' : '') + (x.top ? ' is-top' : '') +
      (x.id === ui.fresh ? ' is-new' : '') +
      '" data-id="' + esc(x.id) + '" style="--c:' + col + '">' +
      '<button type="button" class="pl-chk" data-act="lTick" data-k="' + k +
      '" data-id="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" aria-label="' +
      t('Fait', 'Done') + '">' + ICO.check + '</button>' +
      '<button type="button" class="pl-task-main" data-act="' + (sd ? 'sdEdit' : 'taskEdit') +
      '" data-k="' + k + '" data-id="' + esc(x.id) + '"><span class="pl-task-t">' +
      esc(x.title) + '</span>' + (meta.length
        ? '<span class="pl-task-h">' + meta.join(' · ') + '</span>' : '') + '</button>' +
      (today && !x.done && !x.struck
        /* reportee plusieurs fois : le plus dur est de commencer, 5 min suffisent */
        ? focusBtn(x.title, col, x.end != null && x.start != null ? x.end - x.start : 0,
          k + '|' + x.id, x.late > 1) : '') +
      (today && !x.struck && (!x.done || x.top)
        ? '<button type="button" class="pl-icon-btn pl-star" data-act="lTop" data-k="' + k +
          '" data-id="' + esc(x.id) + '" aria-pressed="' + !!x.top + '" aria-label="' +
          t('Importante', 'Important') + '" title="' + t('Parmi les 3 importantes du jour',
          'One of today\'s top 3') + '">' + ICO_STAR + '</button>' : '') +
      '</li>';
  }

  const modeSwitch = () => {
    const list = D.mode === 'list';
    return '<div class="pl-seg2 pl-mode" role="tablist" aria-label="' +
      t('Affichage', 'View') + '">' +
      '<button type="button" role="tab" data-act="mode" data-v="list" aria-selected="' +
      list + '" class="' + (list ? 'on' : '') + '">' + t('Liste', 'List') + '</button>' +
      '<button type="button" role="tab" data-act="mode" data-v="plan" aria-selected="' +
      !list + '" class="' + (list ? '' : 'on') + '">' + t('Planning', 'Schedule') +
      '</button></div>';
  };

  /* Une fois la semaine construite, « Liste / Planning » et « Jour /
     Semaine / Mois » ne font qu'une ligne. */
  function viewSwitch() {
    const list = D.mode === 'list';
    if (list && !hasRoutine()) return modeSwitch();
    const V = [['list', t('Liste', 'List')], ['day', t('Jour', 'Day')],
      ['week', t('Semaine', 'Week')], ['month', t('Mois', 'Month')]];
    const on = list ? 'list' : D.view;
    return '<div class="pl-seg3 n4" style="--i:' + V.findIndex((v) => v[0] === on) +
      '" role="tablist" aria-label="' + t('Affichage', 'View') + '">' +
      '<i class="pl-seg3-ind" aria-hidden="true"></i>' +
      V.map((v) => '<button type="button" role="tab" ' +
        (v[0] === 'list' ? 'data-act="mode" data-v="list"'
          : list ? 'data-act="mode" data-v="plan" data-view="' + v[0] + '"'
            : 'data-act="view" data-v="' + v[0] + '"') +
        ' aria-selected="' + (v[0] === on) + '" class="' + (v[0] === on ? 'on' : '') + '">' +
        v[1] + '</button>').join('') + '</div>';
  }

  function listHtml() {
    carryOver();
    const tk = todayKey();
    const tm = dkey(addD(day0(), 1));
    const today = D.agenda[tk] || [];
    const tops = sortList(today.filter((x) => x.top && !x.struck));
    const rest = sortList(today.filter((x) => !(x.top && !x.struck)));
    const tomorrow = sortList(D.agenda[tm] || []);
    const later = [];
    const shown = {};
    const lim = dkey(addD(day0(), 90));
    Object.keys(D.agenda).sort().forEach((k) => {
      if (k <= tm || k > lim) return;
      D.agenda[k].forEach((x) => {
        if (x.done || x.struck) return;
        const ex = EX() ? EX().examOf(x) : '';
        if (ex && shown[ex]) return;
        if (ex) shown[ex] = true;
        later.push([k, x]);
      });
    });
    const counted = today.filter((x) => !x.struck);
    const nDone = counted.filter((x) => x.done).length;
    const pct = counted.length ? Math.round(nDone / counted.length * 100) : 0;
    const sec = (cls, title, count, body, empty) => '<section class="pl-todo pl-lsec ' +
      cls + '"><div class="pl-todo-head"><h4>' + title + '</h4>' +
      (count ? '<span class="pl-lcount">' + count + '</span>' : '') + '</div>' +
      (body ? '<ul class="pl-tasks">' + body + '</ul>'
        : '<p class="pl-empty">' + empty + '</p>') + '</section>';
    const head = headHtml(t('Tâches pour aujourd\'hui', 'Tasks for today'), '',
      viewSwitch() + (counted.length ? '<div class="pl-ring" style="--p:' + pct + '" title="' +
      t('Faites aujourd\'hui', 'Done today') + '"><b>' + pct + '%</b></div>' : '')) + quickForm() +
      examRow(tk);

    /* rien nulle part : une seule chose a faire, et comment */
    if (!today.length && !tomorrow.length && !later.length && !D.someday.length) {
      return head + '<section class="pl-l0"><h4>' + t('Rien de noté pour l\'instant.',
        'Nothing written down yet.') + '</h4><p>' + t('Écris tout ce que tu as en tête, ' +
        'même en vrac. Le jour et l\'heure sont compris.', 'Write down everything on your ' +
        'mind, in any order. The day and time are understood.') + '</p><div class="pl-pills">' +
        [t('DM de maths pour vendredi', 'maths homework for Friday'),
          t('réviser l\'anglais demain 17h', 'revise French tomorrow 5pm'),
          t('ranger mon sac ce soir', 'pack my bag tonight')].map((x) =>
          '<button type="button" class="pl-pill" data-act="quickEx">' + esc(x) + '</button>')
          .join('') + '</div></section>';
    }

    const todo = counted.filter((x) => !x.done);
    /* tout est coche : on le dit, simplement */
    const win = counted.length && !todo.length ? '<p class="pl-lwin">' + ICO.check + '<span>' +
      (nowMin() < 1080 ? t('Tout est fait. Le reste de la journée est à toi.',
        'All done. The rest of the day is yours.') : t('Tout est fait. La soirée est à toi.',
        'All done. The evening is yours.')) + '</span></p>' : '';
    const hint = !tops.length && todo.length > 2 ? '<p class="pl-lhint">' + ICO_STAR + '<span>' +
      t('Par où commencer ? Touche l\'étoile des 3 plus importantes.',
        'Where to start? Tap the star on the 3 that matter most.') + '</span></p>' : '';
    return head + win +
      (tops.length ? sec('pl-ltop', ICO_STAR + t('Les 3 importantes', 'Top 3'),
        tops.length + '/' + TOP_MAX, tops.map((x) => listRow(x, tk)).join('')) : '') +
      sec('pl-ltoday', t("Aujourd'hui", 'Today'),
        counted.length ? nDone + '/' + counted.length : '',
        rest.map((x) => listRow(x, tk)).join(''),
        tops.length ? t('Rien d\'autre pour aujourd\'hui.', 'Nothing else today.')
          : t('Rien pour aujourd\'hui.', 'Nothing today.')) + hint +
      (tomorrow.length ? sec('pl-ltomorrow', t('Demain', 'Tomorrow'), '',
        tomorrow.map((x) => listRow(x, tm)).join('')) : '') +
      (later.length || D.someday.length ? sec('pl-llater', t('Plus tard', 'Later'), '',
        later.map((p) => listRow(p[1], p[0], { date: true })).join('') +
        D.someday.map((x) => listRow(x, 'someday')).join('')) : '') +
      (todo.some((x) => x.start == null) ? '<p class="pl-fine pl-lnote">' +
        t('Une tâche sans heure non faite passe au lendemain.',
          'An undone task without a time moves to the next day.') + '</p>' : '') +
      (counted.length ? '<div class="pl-export-row">' + btn('export',
        t('Exporter ma journée', 'Export my day'), ICO.share, 'pl-btn-ghost') + '</div>' : '');
  }

  function quickAdd(form, plain) {
    const inp = form.elements.q;
    const raw = inp.value.trim().slice(0, 80);
    if (!raw) { inp.focus(); return; }
    const base = form.dataset.k || ui.quick || 'today';
    const w = ui.raw ? null : readWhen(raw);
    const k = placeOf(w, base);
    /* « contrôle de maths vendredi » : on propose le programme de revision */
    const ex = !plain && w && k && k > todayKey() ? examIn(w) : null;
    if (ex) {
      EX().form({ kind: ex.kind, subj: ex.subj, date: k,
        done: () => { inp.value = ''; const f = root().querySelector('.pl-quick'); if (f) { f.elements.q.value = ''; quickRead(f); } },
        plain: () => { const f = root().querySelector('.pl-quick'); if (f) { f.elements.q.value = raw; quickAdd(f, true); } } });
      inp.blur();
      return;
    }
    const x = { id: uid('tk'), title: w ? w.title : raw, cat: 'prod', done: false, struck: false };
    if (!k) {
      D.someday.unshift(x);
    } else {
      x.start = w ? w.start : null;
      x.end = w ? w.end : null;
      (D.agenda[k] || (D.agenda[k] = [])).push(x);
    }
    save();
    vib(8);
    inp.value = '';
    ui.raw = false;
    ui.fresh = x.id;
    ui.said = w ? whenLabel(k, w) : '';
    ui.focusQuick = true;
    renderFlip();
  }

  /* trouver une tache de la liste : [liste, tache] */
  function listFind(k, id) {
    const l = k === 'someday' ? D.someday : (D.agenda[k] || []);
    return [l, l.find((y) => y.id === id) || null];
  }

  function listTick(k, id) {
    const f = listFind(k, id);
    const x = f[1];
    if (!x) return;
    if (k === 'someday') {
      /* fait depuis « plus tard » : rangee dans la journee */
      f[0].splice(f[0].indexOf(x), 1);
      x.start = null;
      x.end = null;
      (D.agenda[todayKey()] || (D.agenda[todayKey()] = [])).push(x);
      k = todayKey();
    }
    setTaskDone(k, x, !x.done);
    save();
    if (x.done) vib(8);
    /* la coche d'abord, puis la ligne glisse a sa nouvelle place */
    const li = calm() ? null : root().querySelector('.pl-li[data-id="' + id + '"]');
    if (!li) { render(); return; }
    const c = li.querySelector('.pl-chk');
    li.classList.toggle('is-done', x.done);
    c.setAttribute('aria-pressed', x.done);
    c.classList.add('pop');
    clearTimeout(ui.tickT);
    ui.tickT = setTimeout(renderFlip, 380);
  }

  /* fait / pas fait : la date du jour est notee (la serie la compte) */
  function setTaskDone(k, x, on) {
    x.done = on;
    if (on) {
      x.struck = false;
      x.doneOn = todayKey();
      setTimeout(() => document.dispatchEvent(new CustomEvent('justdo:action',
        { detail: { kind: 'plan', date: todayKey() } })), 0);
    } else {
      delete x.doneOn;
    }
    /* meme tache dans Focus : cochee / decochee aussi */
    if (window.pomoRefDone) {
      try { window.pomoRefDone(x.id, on); } catch (e) { /* */ }
    }
  }

  function listTop(k, id) {
    const x = listFind(k, id)[1];
    if (!x) return;
    if (!x.top) {
      const n = (D.agenda[k] || []).filter((y) => y.top && !y.struck).length;
      if (n >= TOP_MAX) {
        toast(t('3 au maximum : retire d\'abord une étoile.',
          '3 at most: remove a star first.'));
        return;
      }
      x.top = true;
    } else {
      delete x.top;
    }
    save();
    vib(6);
    renderFlip();
  }

  /* tache « plus tard » : titre, date (vide = reste plus tard), type */
  function openSomeday(id) {
    const f = listFind('someday', id);
    const x = f[1];
    if (!x) return;
    openDlg('<div class="dlg-head"><h3>' + t('Plus tard', 'Later') + '</h3></div>' +
      '<label class="pl-flab">' + t('Quoi ?', 'What?') + '</label>' +
      '<input class="pl-input pl-wide" name="title" maxlength="120" required value="' +
      esc(x.title) + '">' +
      '<label class="pl-flab">' + t('Quand ? (vide = plus tard)', 'When? (empty = later)') +
      '</label><input class="pl-input pl-wide" type="date" name="date" value="">' +
      '<label class="pl-flab">' + t('Type', 'Type') + '</label>' + catChips(x.cat, 'cat') +
      '<div class="dlg-actions"><button type="button" class="ghost danger" data-x="del">' +
      t('Supprimer', 'Delete') + '</button><span class="sp"></span>' +
      '<button type="button" class="ghost" data-x="cancel">' + t('Annuler', 'Cancel') +
      '</button><button type="submit" class="primary">' + t('Enregistrer', 'Save') +
      '</button></div>', (dlg) => {
      const fm = dlg.querySelector('form');
      dlg.querySelector('[data-x="cancel"]').onclick = () => dlg.close();
      dlg.querySelector('[data-x="del"]').onclick = () => {
        const i = f[0].indexOf(x);
        if (i >= 0) f[0].splice(i, 1);
        D.deleted[x.id] = Date.now();
        save();
        dlg.close();
        render();
        toast(t('Tâche supprimée', 'Task deleted'), t('Annuler', 'Undo'), () => {
          D.someday.splice(Math.max(0, i), 0, x);
          delete D.deleted[x.id];
          save();
          render();
        });
      };
      fm.onsubmit = (e) => {
        e.preventDefault();
        const title = fm.elements.title.value.trim();
        if (!title) return;
        x.title = title.slice(0, 120);
        x.cat = (fm.querySelector('input[name="cat"]:checked') || {}).value || x.cat;
        const d = fm.elements.date.value;
        if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
          f[0].splice(f[0].indexOf(x), 1);
          x.start = null;
          x.end = null;
          (D.agenda[d] || (D.agenda[d] = [])).push(x);
          toast(t('Programmée pour le ', 'Scheduled for ') + fmtShort(fromKey(d)));
        }
        save();
        dlg.close();
        render();
      };
    });
  }

  /* premier lancement : liste ou planning ? */
  function chooseHtml() {
    const card = (v, ico, title, sub) => '<button type="button" class="pl-big pl-choice" ' +
      'data-act="mode" data-v="' + v + '">' + ico + '<span><b>' + title + '</b><small>' +
      sub + '</small></span></button>';
    return headHtml(t('Planifier la discipline', 'Plan your discipline'),
      t('Comment tu veux t\'organiser ? Tu pourras changer à tout moment.',
        'How do you want to get organised? You can switch any time.'), tutoBtn()) +
      '<section class="pl-hero"><div class="pl-hero-glow" aria-hidden="true"></div>' +
      '<div class="pl-hero-acts pl-choices">' +
      card('list', ICO.check, t('Une liste de choses à faire', 'A to-do list'),
        t('Simple : tu notes, tu coches. Les 3 importantes en haut.',
          'Simple: write it, tick it. Your top 3 first.')) +
      card('plan', ICO.cal, t('Un planning heure par heure', 'An hour-by-hour schedule'),
        t('Ton emploi du temps devient une journée complète, du réveil au coucher.',
          'Your timetable becomes a full day, from waking up to bedtime.')) +
      '</div></section>';
  }


  /* ---------- « Exporter ma journée » : données pour export.js ---------- */
  function exportDay() {
    const list = D.mode === 'list';
    const date = !list && D.view === 'day' ? ui.cursor : day0();
    const k = dkey(date);
    let lab = '';
    try {
      lab = date.toLocaleDateString(isEN() ? 'en-GB' : 'fr-FR',
        { weekday: 'long', day: 'numeric', month: 'long' });
      lab = lab.charAt(0).toUpperCase() + lab.slice(1);
    } catch (e) { lab = k; }
    const items = [];
    if (list) {
      carryOver();
      const a = (D.agenda[k] || []).filter((x) => !x.struck);
      a.filter((x) => x.top).concat(a.filter((x) => !x.top)).forEach((x) => {
        items.push({ time: '', title: x.title, color: TYPE_COL.task || '#9aa4ff',
          done: !!x.done, top: !!x.top });
      });
      const n = items.filter((x) => x.done).length;
      return { key: k, title: t('Ma journée', 'My day'), date: lab,
        done: n, total: items.length, items: items };
    }
    const timed = [];
    slotsOn(date).forEach((s) => {
      if (s.gen && isWakeSlot(s)) return;
      const u = unitsOf(s);
      const sub = [];
      if (s.type !== 'school') sub.push(typeLabel(s.type));
      if (s.room) sub.push(s.room);
      if (s.items && s.items.length) sub.push(u.filter((x) => isDone(k, x)).length + '/' + u.length);
      timed.push({ start: s.start, time: toHHMM(s.start) + (s.end > s.start ? '–' + toHHMM(s.end) : ''),
        title: s.title || typeLabel(s.type), sub: sub.join(' · '), color: colOf(s),
        done: u.length ? u.every((x) => isDone(k, x)) : null });
    });
    const loose = [];
    tasksOn(date).forEach((x) => {
      if (x.struck) return;
      const it = { start: x.start, time: x.start != null ? toHHMM(x.start) : '',
        title: x.title, sub: typeLabel('task'), color: colOf(Object.assign({ type: 'task' }, x)),
        done: !!x.done };
      (x.start != null ? timed : loose).push(it);
    });
    timed.sort((a, b) => a.start - b.start);
    const pr = progress(date);
    return { key: k, title: t('Ma journée', 'My day'), date: lab,
      done: pr.done, total: pr.total, items: timed.concat(loose) };
  }

  function render() {
    const r = root();
    if (!r) return;
    const sc = screenNow();
    let h = '';
    if (sc === 'start') h = startHtml();
    else if (sc === 'list') h = listHtml();
    else if (sc === 'choose') h = chooseHtml();
    else if (sc === 'scan') h = scanHtml();
    else if (sc === 'review') h = reviewHtml();
    else if (sc === 'rhythm') h = rhythmHtml();
    else h = boardHtml();
    /* bascule Liste / Planning en haut du planning */
    if (sc === 'start') {
      h = h.replace('<div class="pl-head-act">', '<div class="pl-head-act">' + modeSwitch());
    }
    const q0 = r.querySelector('.pl-quick input');
    const typed = q0 ? q0.value : '';
    const focus = ui.focusQuick || (typed && document.activeElement === q0);
    clearTimeout(ui.tickT);
    r.innerHTML = '<div class="pl-wrap pl-sc-' + sc + '">' + h + '</div>';
    const q = r.querySelector('.pl-quick input');
    if (q) {
      if (typed) { q.value = typed; quickRead(q.form); }
      if (focus) q.focus({ preventScroll: true });
      if (ui.said) quickChip(q.form, ICO.check + '<span>' + esc(ui.said) + '</span>', 'ok');
    }
    ui.focusQuick = false;
    ui.said = '';
    ui.fresh = null;
    if (sc === 'rhythm') bindRhythm(r);
    if (sc === 'review' && ui.grid.view !== 'list') mountGrid(r);
    if (sc === 'board') afterBoard(r);
    ui.lastView = sc === 'board' ? D.view : sc;
  }

  const headHtml = (title, sub, actions) =>
    '<header class="pl-head"><div class="pl-head-tx"><h2>' + title +
    '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' +
    '<div class="pl-head-act">' + (actions || '') + '</div></header>';

  const btn = (act, label, ico, cls, extra) => '<button type="button" ' +
    'class="pl-btn ' + (cls || '') + '" data-act="' + act + '"' +
    (extra || '') + '>' + (ico || '') + '<span>' + label + '</span></button>';

  const tutoBtn = () => '<a class="pl-btn pl-btn-gold" href="tuto.html?lang=' +
    (isEN() ? 'en' : 'fr') + '">' + ICO.play + '<span>' +
    t('Tuto', 'Tutorial') + '</span></a>';

  /* ---------- Ecran d'accueil : donner son emploi du temps ---------- */
  function startHtml() {
    return headHtml(t('Planifier la discipline', 'Plan your discipline'),
      t('Ton emploi du temps devient un vrai plan : de ton réveil à ton ' +
        'coucher, avec tes cours, ton sport et tes révisions.',
        'Your timetable becomes a real plan: from waking up to bedtime, ' +
        'with your classes, workouts and study time.'), tutoBtn()) +
      '<section class="pl-hero">' +
      '<div class="pl-hero-glow" aria-hidden="true"></div>' +
      '<div class="pl-hero-ico">' + ICO.cal + '</div>' +
      '<h3>' + t('Donne ton emploi du temps', 'Give us your timetable') + '</h3>' +
      '<p>' + t("Prends-le en photo, ou construis-le en touchant les cases. " +
        "Tu vérifies, et c'est parti.", 'Snap a photo, or build it by tapping ' +
        'the cells. You check it, and you are set.') + '</p>' +
      '<div class="pl-hero-acts">' +
      '<label class="pl-shoot"><span class="pl-shoot-ico">' + ICO.cam +
      '</span><span class="pl-shoot-txt"><b>' +
      t('Prendre mon emploi du temps en photo', 'Snap my timetable') +
      '</b><small>' + t("L'app repère tes cours toute seule",
        'The app finds your classes by itself') + '</small></span>' +
      '<input type="file" accept="image/*" capture="environment" ' +
      'data-in="photo" hidden></label>' +
      '<p class="pl-or">' + t('ou', 'or') + '</p>' +
      '<button type="button" class="pl-big pl-big-grid" data-act="manual">' + ICO.grid +
      '<span><b>' + t('Construire avec des blocs', 'Build it with blocks') + '</b><small>' +
      t('Touche tes heures de cours · 1 minute',
        'Tap your class hours · 1 minute') + '</small></span></button>' +
      '</div>' +
      '<label class="pl-big">' + ICO.img + '<span><b>' +
      t('Importer une image', 'Import an image') + '</b><small>' +
      t('Capture, PDF converti...', 'Screenshot, scan...') + '</small></span>' +
      '<input type="file" accept="image/*" data-in="photo" hidden></label>' +
      '<label class="pl-big">' + ICO.file + '<span><b>' +
      t('Fichier .ics', '.ics file') + '</b><small>' +
      t('Export Pronote / ENT', 'School calendar export') + '</small></span>' +
      '<input type="file" accept=".ics,text/calendar" data-in="ics" hidden>' +
      '</label>' +
      '<button type="button" class="pl-link" data-act="noclass">' +
      t("Je n'ai pas cours / passer cette étape",
        "I have no classes / skip this step") + '</button>' +
      '<p class="pl-fine">' + t('La photo est lue sur ton téléphone : elle ' +
        "n'est envoyée nulle part. Il faut juste une connexion la première " +
        'fois.', 'The photo is read on your phone and never uploaded. ' +
        'An internet connection is needed the first time.') + '</p>' +
      '</section>';
  }

  /* ---------- Lecture de la photo en cours ---------- */
  function scanHtml() {
    const s = ui.scan || { pct: 0, msg: '' };
    if (s.err) {
      return headHtml(t('Lecture impossible', 'Could not read it'), '', '') +
        '<section class="pl-hero pl-scan">' +
        '<p class="pl-scan-err">' + esc(s.err) + '</p>' +
        '<div class="pl-row-act">' +
        btn('manual', t('Saisir à la main', 'Enter by hand'), ICO.pen,
          'pl-btn-primary') +
        btn('restart', t('Réessayer', 'Try again'), ICO.cam, '') +
        '</div></section>';
    }
    return headHtml(t('Lecture de ton emploi du temps', 'Reading your timetable'),
      t('Ne ferme pas la page, ça prend quelques secondes.',
        "Don't close the page, it takes a few seconds."), '') +
      '<section class="pl-hero pl-scan">' +
      '<div class="pl-scan-orb" aria-hidden="true"><i></i><i></i><i></i></div>' +
      '<div class="pl-scan-bar"><i style="transform:scaleX(' +
      (Math.max(.03, s.pct || 0)).toFixed(3) + ')"></i></div>' +
      '<p class="pl-scan-msg" aria-live="polite">' + esc(s.msg || '') + '</p>' +
      '</section>';
  }

  /* ---------- Verification / edition de l'emploi du temps ----------
     Par defaut : la grille (grille.js, chargee a la demande), ou l'on
     pose ses matieres en touchant ou en glissant sur les cases.
     Vue liste : l'ancien ecran, colonne par jour. */
  const nCours = (n) => n + ' ' + (n > 1 ? t('cours', 'classes') : t('cours', 'class'));
  function reviewHtml() {
    return ui.grid.view === 'list' ? reviewListHtml() : reviewGridHtml();
  }

  function reviewSrc(dr) {
    return dr.source === 'photo'
      ? t('Lu sur ta photo : vérifie et corrige directement dans la grille. Les cours ' +
        'en pointillés sont incertains.', 'Read from your photo: check and fix it right ' +
        'in the grid. Dashed classes are uncertain.')
      : dr.source === 'ics'
        ? t('Importé depuis ton fichier. Corrige si besoin.',
          'Imported from your file. Fix anything if needed.')
        : t('Seuls tes horaires comptent : marque quand tu as cours.',
          'Only your hours matter: mark when you have class.');
  }

  function reviewGridHtml() {
    const dr = ui.draft || { classes: [] };
    const n = dr.classes.length;
    return headHtml(t('Ton emploi du temps', 'Your timetable'), reviewSrc(dr),
      (hasRoutine() ? btn('cancelReview', t('Annuler', 'Cancel'), '', '') : '') +
      btn('saveReview', n ? t("C'est bon", 'Looks good') : t('Continuer', 'Continue'),
        ICO.check, 'pl-btn-primary pl-rv-ok')) +
      '<div class="gr-host"><div class="gr-wait" aria-hidden="true"></div></div>' +
      '<div class="gr-foot"><b class="gr-count">' + nCours(n) + '</b>' +
      '<button type="button" class="pl-link gr-clear" data-act="clearDraft"' +
      (n ? '' : ' hidden') + '>' + t('Tout effacer', 'Clear all') + '</button>' +
      '<label class="pl-link">' + t('Remplir avec une photo', 'Fill from a photo') +
      '<input type="file" accept="image/*" data-in="photo" hidden></label>' +
      '<label class="pl-link">' + t('Importer .ics', 'Import .ics') +
      '<input type="file" accept=".ics,text/calendar" data-in="ics" hidden></label>' +
      '<button type="button" class="pl-link" data-act="gridView" data-v="list">' +
      t('Voir en liste', 'List view') + '</button></div>';
  }

  /* la grille a change : compteur, bouton et « Tout effacer » a jour */
  function gridChanged() {
    const r = root();
    if (!r || !ui.draft) return;
    const n = ui.draft.classes.length;
    const c = r.querySelector('.gr-count');
    if (c) c.textContent = nCours(n);
    const cl = r.querySelector('.gr-clear');
    if (cl) cl.hidden = !n;
    const ok = r.querySelector('.pl-rv-ok span');
    if (ok) ok.textContent = n ? t("C'est bon", 'Looks good') : t('Continuer', 'Continue');
  }

  let grLoading = null;
  function loadGrille() {
    if (window.JustDoGrille) return Promise.resolve(window.JustDoGrille);
    if (grLoading) return grLoading;
    const css = new Promise((res) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = 'grille.css?v=1.8.0';
      l.onload = res;
      l.onerror = res;
      document.head.appendChild(l);
    });
    const js = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'grille.js?v=1.8.0';
      s.onload = () => (window.JustDoGrille ? res(window.JustDoGrille) : rej(new Error('grille')));
      s.onerror = () => rej(new Error('grille'));
      document.head.appendChild(s);
    });
    grLoading = Promise.all([js, css]).then((a) => a[0]);
    grLoading.catch(() => { grLoading = null; });
    return grLoading;
  }

  function mountGrid(r) {
    const host = r.querySelector('.gr-host');
    if (!host || !ui.draft) return;
    const go = (G) => {
      if (!host.isConnected || !ui.draft) return;
      G.mount(host, {
        draft: ui.draft, state: ui.grid, t: t, isEN: isEN, subjectColor: subjectColor,
        shortDays: shortDays, toHHMM: toHHMM, toMin: toMin, esc: esc, uid: uid,
        vib: vib, openDlg: openDlg, openClass: (id) => openClass(id), onChange: gridChanged
      });
    };
    if (window.JustDoGrille) { go(window.JustDoGrille); return; }
    const ld = loadGrille();
    if (window.JustDoLoader) window.JustDoLoader.track(ld);
    ld.then(go).catch(() => {
      ui.grid.view = 'list';
      render();
    });
  }

  function reviewListHtml() {
    const dr = ui.draft || { classes: [] };
    const names = shortDays();
    const n = dr.classes.length;
    const hasWeekend = dr.classes.some((c) => c.day >= 5);
    const days = hasWeekend ? 7 : 6;
    let cols = '';
    for (let d = 0; d < days; d++) {
      const list = dr.classes.filter((c) => c.day === d).sort(byStart);
      cols += '<div class="pl-rv-col"><div class="pl-rv-day">' + names[d] +
        '</div>' + list.map((c) => '<button type="button" class="pl-rv-cls' +
          (c.guess ? ' is-guess' : '') + '" data-act="editClass" data-id="' +
          esc(c.id) + '" style="--c:' + esc(c.color || subjectColor(c.subject)) +
          '"><b>' + esc(c.subject || '?') + '</b><span>' + toHHMM(c.start) +
          ' – ' + toHHMM(c.end) + (c.week ? ' · ' + t('Sem. ', 'Wk ') + c.week : '') +
          '</span>' + (c.room ? '<small>' + esc(c.room) + '</small>' : '') +
          '</button>').join('') +
        '<button type="button" class="pl-rv-add" data-act="addClass" ' +
        'data-day="' + d + '" aria-label="' + t('Ajouter un cours', 'Add a class') +
        '">' + ICO.plus + '</button></div>';
    }
    const src = dr.source === 'photo'
      ? t('Lu sur ta photo : vérifie chaque cours. Les cases en pointillés ' +
        'sont incertaines.', 'Read from your photo: check every class. ' +
        'Dashed cards are uncertain.')
      : dr.source === 'ics'
        ? t('Importé depuis ton fichier. Corrige si besoin.',
          'Imported from your file. Fix anything if needed.')
        : t('Touche + sous un jour pour ajouter un cours.',
          'Tap + under a day to add a class.');
    return headHtml(t('Ton emploi du temps', 'Your timetable'), src,
      (hasRoutine() ? btn('cancelReview', t('Annuler', 'Cancel'), '', '') : '') +
      btn('saveReview', n ? t("C'est bon", 'Looks good') : t('Continuer', 'Continue'),
        ICO.check, 'pl-btn-primary')) +
      '<div class="pl-rv-meta"><span>' + n + ' ' +
      (n > 1 ? t('cours', 'classes') : t('cours', 'class')) + '</span>' +
      (n ? '<button type="button" class="pl-link" data-act="clearDraft">' +
        t('Tout effacer', 'Clear all') + '</button>' : '') +
      '<label class="pl-shoot sm">' + ICO.cam + '<b>' +
      t('Reprendre en photo', 'Retake photo') + '</b>' +
      '<input type="file" accept="image/*" capture="environment" ' +
      'data-in="photo" hidden></label>' +
      '<label class="pl-link">' + t('Importer une image', 'Import an image') +
      '<input type="file" accept="image/*" data-in="photo" hidden></label>' +
      '<label class="pl-link">' + t('Importer .ics', 'Import .ics') +
      '<input type="file" accept=".ics,text/calendar" data-in="ics" hidden></label>' +
      '<button type="button" class="pl-link" data-act="gridView" data-v="grid">' +
      t('Voir en grille', 'Grid view') + '</button>' +
      '</div><div class="pl-rv" data-noswipe style="--cols:' + days + '">' +
      cols + '</div>';
  }

  /* ---------- Rythme : reveil, repas, sport, loisirs, concentration ---- */
  const opt = (v, label, sel) => '<option value="' + v + '"' +
    (sel ? ' selected' : '') + '>' + label + '</option>';
  const timeIn = (attrs, v) => '<input type="time" class="pl-input" ' +
    attrs + ' value="' + esc(v) + '">';
  const row = (label, inner) => '<div class="pl-field"><label>' + label +
    '</label>' + inner + '</div>';
  const card = (n, title, sub, body) => '<section class="pl-card">' +
    '<h3><span class="pl-num">' + n + '</span>' + title + '</h3>' +
    (sub ? '<p class="pl-card-sub">' + sub + '</p>' : '') + body + '</section>';

  function sportHtml(cfg, names) {
    const durs = [45, 60, 90, 120];
    cfg.fixedSport.forEach((fs) => {
      const m = Number(fs.duration);
      if (fs.enabled && m > 0 && durs.indexOf(m) < 0) durs.push(m);
    });
    durs.sort((a, b) => a - b);
    if (cfg.sportMode !== 'fixed') {
      return row(t('Séances par semaine', 'Workouts per week'),
        '<select class="pl-input" data-cfg="sportCount" data-num>' +
        [0, 1, 2, 3, 4, 5, 6, 7].map((n) => opt(n, String(n),
          Number(cfg.sportCount) === n)).join('') + '</select>') +
        row(t("Durée d'une séance", 'Workout length'),
          '<select class="pl-input" data-cfg="sportDur" data-num>' +
          durs.map((m) => opt(m, m + ' min', Number(cfg.sportDur) === m))
            .join('') + '</select>');
    }
    let h = '<div class="pl-fixed">';
    for (let s = 0; s < 7; s++) {
      const fs = cfg.fixedSport[s];
      h += '<div class="pl-fixed-row"><label class="pl-check"><input ' +
        'type="checkbox" data-fs="' + s + '" data-f="enabled"' +
        (fs.enabled ? ' checked' : '') + '><span>' + names[s].slice(0, 3) +
        '</span></label>' + (fs.enabled
        ? timeIn('data-fs="' + s + '" data-f="start"', fs.start) +
          '<select class="pl-input" data-fs="' + s + '" data-f="duration">' +
          durs.map((m) => opt(m, m + ' min', Number(fs.duration) === m))
            .join('') + '</select>'
        : '<span class="pl-mut">' + t('Repos', 'Rest') + '</span>') + '</div>';
    }
    return h + '</div>';
  }

  function rhythmHtml() {
    const cfg = D.config;
    const names = daysList();
    const hob = cfg.hobbies.map((hb, i) => '<div class="pl-hob">' +
      '<select class="pl-input" data-hb="' + i + '" data-f="day">' +
      names.map((nm, d) => opt(d, nm.slice(0, 3), Number(hb.day) === d))
        .join('') + '</select><input type="text" class="pl-input pl-grow" ' +
      'maxlength="60" data-hb="' + i + '" data-f="title" value="' +
      esc(hb.title) + '">' + timeIn('data-hb="' + i + '" data-f="start"', hb.start) +
      timeIn('data-hb="' + i + '" data-f="end"', hb.end) +
      '<button type="button" class="pl-icon-btn" data-act="hbDel" data-i="' + i +
      '" aria-label="' + t('Retirer', 'Remove') + '">' + ICO.trash + '</button></div>')
      .join('');
    const presets = PRESETS.map((p) => '<button type="button" class="pl-pill" ' +
      'data-act="hbPreset" data-p="' + esc(t(p[0], p[3])) + '">' +
      t(p[1], p[2]) + '</button>').join('');
    const hasAB = hasTT() && D.timetable.classes.some((c) => c.week);
    const curWk = weekLetter(day0());

    const c1 = card(1, t('Ton rythme', 'Your rhythm'),
      t('Les heures changent tout de suite sur toute ta semaine. Ton sommeil ' +
        'est protégé : rien ne se place dans la dernière heure avant le coucher.',
        'Times change right away for your whole week. Your sleep is protected: ' +
        'nothing is placed in the last hour before bedtime.'),
      row(t('Réveil', 'Wake up'), timeIn('data-cfg="wake"', cfg.wake)) +
      row(t('Dîner', 'Dinner'), timeIn('data-cfg="dinner"', cfg.dinner)) +
      row(t('Coucher', 'Bedtime'), timeIn('data-cfg="sleep"', cfg.sleep)) +
      row(t('Trajet maison ↔ cours', 'Commute to school'),
        '<select class="pl-input" data-cfg="travel" data-num>' +
        [0, 10, 15, 20, 30, 45, 60].map((m) => opt(m, m ? m + ' min' :
          t('Aucun', 'None'), Number(cfg.travel) === m)).join('') +
        '</select>') +
      (hasAB ? row(t('Cette semaine est une semaine', 'This week is week'),
        '<select class="pl-input" data-act-change="abNow">' +
        opt('A', 'A', curWk === 'A') + opt('B', 'B', curWk === 'B') +
        '</select>') : ''));
    const c2 = card(2, t('Sport', 'Workouts'),
      t("Placé automatiquement les jours où tu as le moins cours, ou à " +
        'heures fixes.', 'Placed on your lightest days, or at fixed times.'),
      '<div class="pl-seg2"><button type="button" data-act="sportMode" ' +
      'data-v="auto" class="' + (cfg.sportMode !== 'fixed' ? 'on' : '') + '">' +
      t('Automatique', 'Automatic') + '</button><button type="button" ' +
      'data-act="sportMode" data-v="fixed" class="' +
      (cfg.sportMode === 'fixed' ? 'on' : '') + '">' +
      t('Heures fixes', 'Fixed times') + '</button></div>' +
      sportHtml(cfg, names));
    const c3 = card(3, t('Loisirs', 'Free time'),
      t('Tes moments à toi sont bloqués : rien ne les écrase.',
        'Your own time is locked: nothing overrides it.'),
      '<div class="pl-pills">' + presets + '</div>' + hob +
      btn('hbAdd', t('Ajouter un loisir', 'Add free time'), ICO.plus,
        'pl-btn-ghost pl-wide'));
    const c4 = card(4, t('Révisions et travail perso', 'Study blocks'),
      t("L'app propose des plages dans tes trous. Tu écris ensuite ce que " +
        'tu y fais.', 'The app suggests blocks in your free gaps. Then you ' +
        'write what you do in them.'),
      row(t('Plages par jour (max)', 'Blocks per day (max)'),
        '<select class="pl-input" data-cfg="focusMax" data-num>' +
        [0, 1, 2, 3, 4].map((n) => opt(n, String(n),
          Number(cfg.focusMax) === n)).join('') + '</select>') +
      row(t('Durée', 'Length'), '<select class="pl-input" data-cfg="focusDur" ' +
        'data-num>' + [0, 45, 60, 90].map((m) => opt(m, m ? m + ' min' :
        'Auto', Number(cfg.focusDur) === m)).join('') + '</select>'));

    const today = todayKey();
    const next = holiList().filter((h) => h.e >= today);
    const zones = [['', t('Choisir…', 'Choose…')]].concat(HOLI_ZONES.map((z) =>
      [z, z]), [['none', t('Aucune (hors France)', 'None (not in France)')]]);
    const c5 = '<section class="pl-card" id="pl-holi-card">' +
      '<h3><span class="pl-num">5</span>' + t('Vacances', 'Holidays') + '</h3>' +
      '<p class="pl-card-sub">' + t('Pendant les vacances, tes cours et tes ' +
        "trajets disparaissent. Le reste de ta journée type est gardé.",
        'During holidays, your classes and commutes disappear. The rest of ' +
        'your typical day stays.') + '</p>' +
      row(t('Zone scolaire', 'School zone'), '<select class="pl-input" ' +
        'data-cfg="holiZone">' + zones.map((z) => opt(esc(z[0]), esc(z[1]),
        D.config.holiZone === z[0])).join('') + '</select>') +
      (next.length ? '<ul class="pl-holi-list">' + next.slice(0, 6).map((h) =>
        '<li><b>' + esc(h.title) + '</b><span>' + esc(fmtShort(fromKey(h.s))) +
        (h.e !== h.s ? ' – ' + esc(fmtShort(fromKey(h.e))) : '') + '</span>' +
        (h.id ? '<button type="button" class="pl-icon-btn" data-act="holDel" ' +
          'data-id="' + esc(h.id) + '" aria-label="' + t('Retirer', 'Remove') +
          '">' + ICO.trash + '</button>' : '') + '</li>').join('') + '</ul>'
        : '') +
      '<div class="pl-holi-add"><input type="text" class="pl-input pl-grow" ' +
      'maxlength="60" data-hol="title" placeholder="' +
      t('Autres vacances (stage, voyage…)', 'Other break (trip, internship…)') +
      '"><input type="date" class="pl-input" data-hol="s" aria-label="' +
      t('Du', 'From') + '"><input type="date" class="pl-input" data-hol="e" ' +
      'aria-label="' + t('Au', 'To') + '"></div>' +
      btn('holAdd', t('Ajouter ces vacances', 'Add this break'), ICO.plus,
        'pl-btn-ghost pl-wide') + '</section>';

    /* premiere fois : quatre heures a verifier, et sa semaine est la. Le
       reste est deja regle, a changer si on veut. */
    if (!hasRoutine()) {
      return headHtml(t('Ta journée type', 'Your typical day'),
        t('Vérifie ces heures, l\'app construit ta semaine autour.',
          'Check these times, the app builds your week around them.'), '') +
        '<div class="pl-cards pl-one">' + c1 + '</div>' +
        btn('generate', t('Créer ma semaine', 'Build my week'), ICO.spark,
          'pl-btn-primary pl-go') +
        '<details class="pl-more"' + (ui.more ? ' open' : '') + '><summary>' + ICO.tune +
        '<span><b>' + t('Sport, loisirs, révisions, vacances', 'Workouts, free time, study, ' +
          'holidays') + '</b><small>' + t('Déjà réglés. Change-les maintenant ou plus tard.',
          'Already set. Change them now or later.') + '</small></span></summary>' +
        '<div class="pl-cards">' + c2 + c3 + c4 + c5 + '</div></details>';
    }
    return headHtml(t('Ta journée type', 'Your typical day'),
      t("Quelques réglages, et l'app construit ta semaine autour de tes cours.",
        'A few settings, and the app builds your week around your classes.'),
      btn('back', t('Retour', 'Back'), '', '') +
      btn('generate', t('Refaire ma semaine', 'Rebuild my week'), ICO.spark, 'pl-btn-primary')) +
      '<div class="pl-cards">' + c1 + c2 + c3 + c4 + c5 + '</div>';
  }

  /* ---------- Tableau : barre + vue ---------- */
  function navLabel() {
    const c = ui.cursor;
    if (D.view === 'day') {
      const k = dkey(c);
      const tk = todayKey();
      if (k === tk) return t("Aujourd'hui", 'Today');
      if (k === dkey(addD(day0(), 1))) return t('Demain', 'Tomorrow');
      if (k === dkey(addD(day0(), -1))) return t('Hier', 'Yesterday');
      return cap(c.toLocaleDateString(loc(),
        { weekday: 'short', day: 'numeric', month: 'short' }));
    }
    if (D.view === 'week') {
      const a = weekStart(c);
      const b = addD(a, 6);
      return fmtShort(a) + ' – ' + fmtShort(b);
    }
    return cap(c.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }));
  }

  function isCurrentPeriod() {
    const c = ui.cursor;
    const n = day0();
    if (D.view === 'day') return dkey(c) === dkey(n);
    if (D.view === 'week') return dkey(weekStart(c)) === dkey(weekStart(n));
    return c.getMonth() === n.getMonth() && c.getFullYear() === n.getFullYear();
  }

  /* La semaine en 7 touches : n'importe quel jour en un geste. Un point =
     il reste des taches ; vert = tout est fait ; orange = un examen. */
  function stripHtml() {
    const a = weekStart(ui.cursor);
    const tk = todayKey();
    const sel = dkey(ui.cursor);
    const arrow = (act, lab, ico) => '<button type="button" class="pl-strip-a" data-act="' +
      act + '" aria-label="' + lab + '">' + ico + '</button>';
    let h = '';
    for (let i = 0; i < 7; i++) {
      const d = addD(a, i);
      const k = dkey(d);
      const ts = tasksOn(d).filter((x) => !x.struck);
      const pr = k <= tk ? progress(d) : null;
      const ex = examsOn(k);
      const mark = ex.length ? 'ex' : pr && pr.total && pr.done === pr.total ? 'ok'
        : ts.some((x) => !x.done) ? 'td' : '';
      h += '<button type="button" class="pl-sd' + (k === tk ? ' is-today' : '') +
        (k === sel ? ' on' : '') + (k < tk ? ' is-past' : '') + '" data-act="pick" data-k="' +
        k + '" aria-pressed="' + (k === sel) + '" aria-label="' + esc(cap(fmtLong(d)) +
        (ex.length ? ', ' + ex.map((x) => x.name).join(', ') : '')) + '"><small>' +
        shortDays()[i].charAt(0) + '</small><b>' + d.getDate() + '</b><i class="' + mark +
        '"></i></button>';
    }
    return '<div class="pl-strip">' + arrow('weekPrev', t('Semaine précédente',
      'Previous week'), ICO.left) + h + arrow('weekNext', t('Semaine suivante',
      'Next week'), ICO.right) + '</div>';
  }

  /* examens (examen.js) : absents si le fichier n'est pas encore charge */
  const EX = () => window.JustDoExam || null;
  const examsOn = (k) => (EX() ? EX().on(k) : []);
  const examRow = (k) => (EX() ? EX().rowHtml(k) : '');

  function boardHtml() {
    const today = day0();
    const pr = progress(today);
    const pct = pr.total ? Math.round(pr.done / pr.total * 100) : 0;
    const day = D.view === 'day';
    const pill = '<div class="pl-pill-prog" title="' +
      t('Validés aujourd\'hui', 'Done today') + '"><i style="--p:' + pct +
      '"></i><span><b>' + pr.done + '/' + pr.total + '</b></span></div>';
    return headHtml(t('Planifier la discipline', 'Plan your discipline'), '', viewSwitch()) +
      (day ? stripHtml()
        : '<div class="pl-nav"><button type="button" class="pl-icon-btn" ' +
          'data-act="prev" aria-label="' + t('Précédent', 'Previous') + '">' +
          ICO.left + '</button><span class="pl-nav-lab">' + esc(navLabel()) +
          '</span><button type="button" class="pl-icon-btn" data-act="next" ' +
          'aria-label="' + t('Suivant', 'Next') + '">' + ICO.right + '</button>' +
          (isCurrentPeriod() ? pill : '<button type="button" class="pl-today" ' +
            'data-act="today">' + t("Aujourd'hui", 'Today') + '</button>') + '</div>') +
      '<div class="pl-view pl-in-' + ui.dir + '" data-noswipe>' +
      (D.view === 'week' ? weekHtml() : D.view === 'month' ? monthHtml() :
        dayHtml()) + '</div>' +
      '<div class="pl-tools">' +
      (day ? '' : btn('addTask', t('Ajouter une tâche', 'Add a task'), ICO.plus,
        'pl-btn-primary') + (EX() ? btn('exam', t('J\'ai un examen', 'I have an exam'),
        ICO.exam, 'pl-btn-ghost') : '')) +
      btn('export', t('Exporter ma journée', 'Export my day'), ICO.share, 'pl-btn-ghost') +
      '<details class="pl-set"' + (ui.tools ? ' open' : '') + '><summary>' + ICO.tune +
      '<span>' + t('Réglages du planning', 'Schedule settings') + '</span>' + ICO.right +
      '</summary><div class="pl-set-g">' +
      btn('rhythm', t('Ma journée type', 'My typical day'), ICO.tune, 'pl-btn-ghost') +
      btn('editTT', t('Emploi du temps', 'Timetable'), ICO.cal, 'pl-btn-ghost') +
      '<label class="pl-btn pl-btn-ghost" title="' + t('Prendre mon emploi du ' +
        'temps en photo', 'Snap my timetable') + '">' + ICO.cam + '<span>' +
      t('Photo EDT', 'Snap timetable') + '</span><input type="file" ' +
      'accept="image/*" capture="environment" data-in="photo" hidden></label>' +
      btn('ics', t('Vers mon agenda', 'To my calendar'), ICO.bell, 'pl-btn-ghost',
        ' title="' + t('Ton calendrier te prévient 10 min avant chaque créneau',
          'Your calendar alerts you 10 min before each slot') + '"') +
      btn('repropose', t('Re-proposer les plages', 'Re-suggest blocks'),
        ICO.spark, 'pl-btn-ghost') + tutoBtn() + '</div></details></div>';
  }

  /* ---------- Vue Jour ----------
     De haut en bas : ce qui se passe maintenant, ce qu'il y a a faire, puis
     la suite de la journee. Ce qui est passe se replie en un bouton. */
  function typeLabel(type) {
    return {
      school: t('Cours', 'Class'), prod: t('Travail perso', 'Study'),
      sport: t('Sport', 'Workout'), hobby: t('Loisir', 'Free time'),
      meal: t('Repas', 'Meal'), sleep: t('Routine', 'Routine'),
      travel: t('Trajet', 'Commute'), task: t('Tâche', 'Task')
    }[type] || '';
  }
  const colOf = (s) => s.color || TYPE_COL[s.type] || '#9aa4ff';

  /* Bouton Focus : lance le Pomodoro sur ce creneau ou cette tache
     (seulement aujourd'hui, et pas une fois l'heure passee) */
  function focusBtn(title, color, mins, ref, mini) {
    if (typeof window.pomoFocus !== 'function') return '';
    return '<button type="button" class="pl-focus' + (mini ? ' mini' : '') + '" data-act="focus" ' +
      (ref ? 'data-ref="' + esc(ref) + '" ' : '') + (mini ? 'data-mini ' : '') +
      'data-title="' + esc(title) + '" data-c="' + esc(color) + '" ' +
      'data-m="' + (mins || 0) + '" aria-label="' +
      (mini ? t('Juste 5 minutes : ', 'Just 5 minutes: ')
        : t('Lancer un Pomodoro : ', 'Start a Pomodoro: ')) + esc(title) + '">' +
      ICO.play + '<span>' + (mini ? '5 min' : 'Focus') + '</span></button>';
  }

  function taskRow(x, k) {
    return '<li class="pl-task' + (x.done ? ' is-done' : '') +
      (x.struck ? ' is-struck' : '') + '" style="--c:' +
      (TYPE_COL[x.cat] || TYPE_COL.task) + '">' +
      '<button type="button" class="pl-chk" data-act="taskDone" data-k="' + k +
      '" data-id="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" ' +
      'aria-label="' + t('Fait', 'Done') + '">' + ICO.check + '</button>' +
      '<button type="button" class="pl-task-main" data-act="taskEdit" data-k="' +
      k + '" data-id="' + esc(x.id) + '"><span class="pl-task-t">' +
      esc(x.title) + '</span>' + (x.start != null
        ? '<span class="pl-task-h' + (k === todayKey() && !x.done && !x.struck &&
          taskEnd(x) <= nowMin() ? ' is-late' : '') + '">' + ICO.clock + toHHMM(x.start) +
          (x.end != null && x.end > x.start ? ' – ' + toHHMM(x.end) : '') +
          '</span>' : '') + (EX() && EX().subOf(x) ? '<span class="pl-task-h">' +
          esc(EX().subOf(x)) + '</span>' : '') + '</button>' +
      (k === todayKey() && !x.done && !x.struck
        ? focusBtn(x.title, TYPE_COL[x.cat] || TYPE_COL.task,
          x.end != null && x.start != null ? x.end - x.start : 0, k + '|' + x.id)
        : '') +
      '<button type="button" class="pl-icon-btn pl-strike" data-act="taskStrike" ' +
      'data-k="' + k + '" data-id="' + esc(x.id) + '" aria-pressed="' +
      !!x.struck + '" aria-label="' + t('Barrer', 'Strike out') + '" title="' +
      t('Barrer (abandonné)', 'Strike out (dropped)') + '">' + ICO.strike +
      '</button></li>';
  }

  const slotDone = (s, k) => {
    if (s.task) return !!s.task.done;
    const u = unitsOf(s);
    return u.length > 0 && u.every((x) => isDone(k, x));
  };
  /* « 1h30 · B12 » : ce que le titre ne dit pas deja */
  function slotSub(s) {
    const a = [];
    if (s.type !== 'school' && s.type !== 'task' && !s.gen && s.title &&
      s.title !== typeLabel(s.type)) a.push(typeLabel(s.type));
    if (!s.open && s.end > s.start && !(s.gen && isBedSlot(s))) a.push(fmtDur(s.end - s.start));
    if (s.room) a.push(esc(s.room));
    if (s.week) a.push(t('Sem. ', 'Wk ') + s.week);
    if (s.src === 'once') a.push(t('ce jour', 'this day'));
    const ex = s.task && EX() ? EX().subOf(s.task) : '';
    if (ex) a.push(esc(ex));
    return a.join(' · ');
  }
  const slotItems = (s, k, future) => (s.items && s.items.length
    ? '<ul class="pl-items">' + s.items.map((it, i) => {
      const u = s.id + '#' + i;
      const on = isDone(k, u);
      return '<li class="' + (on ? 'is-done' : '') + '"><button type="button" ' +
        'class="pl-chk sm" data-act="tick" data-k="' + k + '" data-u="' +
        esc(u) + '" aria-pressed="' + on + '"' + (future ? ' disabled' : '') +
        ' aria-label="' + esc(it) + '">' + ICO.check + '</button><span>' + esc(it) +
        '</span></li>';
    }).join('') + '</ul>' : '');
  /* attributs de la coche : creneau ou tache */
  const tickAttr = (s, k, future) => (s.task
    ? 'data-act="taskDone" data-k="' + k + '" data-id="' + esc(s.id) + '"'
    : 'data-act="tick" data-k="' + k + '" data-u="' + esc(unitsOf(s)[0]) + '"' +
      (future ? ' disabled' : '')) + ' aria-pressed="' + slotDone(s, k) + '"';
  const canTick = (s) => !!s.task || (unitsOf(s).length > 0 && !(s.items && s.items.length));
  const openAttr = (s, k) => 'data-act="' + (s.task ? 'taskEdit' : 'slot') + '" data-k="' + k +
    '" data-id="' + esc(s.id) + '"';
  const canFocus = (s, k, past) => (s.type === 'prod' || s.type === 'task') && !past &&
    k === todayKey() && !slotDone(s, k) && !(s.task && s.task.struck);
  const refOf = (s, k) => (s.task ? k + '|' + s.id : '');
  /* un conseil a la fois : ecrire quoi faire, ou se preparer a la flemme */
  const tipHtml = (s) => '<span class="pl-ev-if add">+ ' + (isAuto(s)
    ? t('Écris ce que tu vas y faire', 'Write what you will do')
    : t('Un plan contre la flemme', 'A plan for lazy moments')) + '</span>';

  function slotRow(s, k, state) {
    const done = slotDone(s, k);
    const dur = Math.max(0, s.end - s.start);
    const soft = s.type === 'sleep' || s.type === 'meal' || s.type === 'travel';
    const sub = slotSub(s);
    const bed = s.gen && isBedSlot(s);
    return '<li class="pl-ev t-' + s.type + (done ? ' is-done' : '') + (soft ? ' is-soft' : '') +
      (state.past ? ' is-past' : '') + (s.type === 'school' ? ' is-class' : '') +
      (s.task && s.task.struck ? ' is-struck' : '') +
      '" style="--c:' + colOf(s) + ';--h:' + (soft ? 36 : 46 + Math.round(Math.min(180, dur) / 9)) +
      'px" data-s="' + s.start + '" data-e="' + (bed ? s.start : s.end) + '">' +
      '<div class="pl-ev-time"><b>' + toHHMM(s.start) + '</b>' +
      (soft || s.open ? '' : '<span>' + toHHMM(s.end) + '</span>') + '</div>' +
      '<div class="pl-ev-card"><button type="button" class="pl-ev-main" ' + openAttr(s, k) + '>' +
      '<span class="pl-ev-title">' + esc(s.title || typeLabel(s.type)) + '</span>' +
      (sub ? '<span class="pl-ev-sub">' + sub + '</span>' : '') +
      (s.ifThen ? '<span class="pl-ev-if"><b>' + t('Ton plan :', 'Your plan:') + '</b> ' +
        esc(s.ifThen) + '</span>' : state.hint ? tipHtml(s) : '') + '</button>' +
      (canFocus(s, k, state.past)
        ? focusBtn(s.task ? s.title : focusTitleOf(s, k), colOf(s), s.open ? 0 : dur, refOf(s, k)) : '') +
      (canTick(s) ? '<button type="button" class="pl-chk" ' + tickAttr(s, k, state.future) +
        ' aria-label="' + t('Fait', 'Done') + '">' + ICO.check + '</button>' : '') +
      slotItems(s, k, state.future) + '</div></li>';
  }

  /* titre envoye au Pomodoro : la premiere tache non cochee du creneau,
     sinon le titre du creneau */
  function focusTitleOf(s, k) {
    if (s.items && s.items.length) {
      for (let i = 0; i < s.items.length; i++) {
        if (!isDone(k, s.id + '#' + i)) return s.items[i];
      }
    }
    return s.title || typeLabel(s.type);
  }

  /* ---------- Le moment qui correspond a l'heure exacte ---------- */
  function currentMoment(slots, nm) {
    /* une tache faite ou barree n'est plus « maintenant » */
    const L = slots.filter((s) => !s.task || !(s.task.done || s.task.struck));
    if (!L.length) return null;
    const cur = L.filter((s) => nm >= s.start && nm < s.end)
      .sort((a, b) => (b.task ? 1 : 0) - (a.task ? 1 : 0) ||
        (a.end - a.start) - (b.end - b.start))[0];
    if (cur) return { kind: 'slot', s: cur };
    const next = L.find((s) => s.start > nm) || null;
    if (nm < L[0].start) return { kind: 'before', next: next };
    if (!next) return { kind: 'after', next: null };
    return { kind: 'free', next: next };
  }

  /* textes qui changent avec l'heure (tickNow les remet a jour seuls) */
  function nowText(m, nm) {
    const left = (n) => t('encore ', '') + fmtDur(n) + t('', ' left');
    if (m.kind === 'slot') {
      const s = m.s;
      return s.open ? { left: '', p: Math.min(100, Math.round((nm - s.start) / 0.6)) }
        : { left: left(s.end - nm),
          p: Math.round((nm - s.start) / Math.max(1, s.end - s.start) * 100) };
    }
    if (m.kind === 'free') return { left: left(m.next.start - nm), p: 0 };
    if (m.kind === 'before' && m.next) {
      return { left: t('dans ', 'in ') + fmtDur(m.next.start - nm), p: 0 };
    }
    return { left: '', p: 0 };
  }
  /* change quand la journee doit etre redessinee, pas a chaque minute */
  function daySig(flow, nm) {
    const m = currentMoment(flow, nm);
    return [todayKey(), m ? m.kind : '', m && m.s ? m.s.id : m && m.next ? m.next.id : '',
      flow.filter((s) => s.end <= nm).length].join('|');
  }

  const evName = (s) => s.title || typeLabel(s.type);
  function nowHtml(m, nm, k, flow, tip) {
    const x = nowText(m, nm);
    const s = m.kind === 'slot' ? m.s : null;
    const nx = s ? flow.find((y) => y.start >= s.end && y !== s &&
      !(y.task && (y.task.done || y.task.struck))) : m.next;
    const wrap = (cls, inner) => '<section class="pl-now k-' + m.kind + (cls || '') +
      '" style="--c:' + (s ? colOf(s) : '#9aa4ff') + '">' + inner + '</section>';
    const top = (lab) => '<div class="pl-now-top"><span class="pl-now-lab"><i class="pl-live" ' +
      'aria-hidden="true"></i>' + lab + '</span><span class="pl-now-left">' + esc(x.left) +
      '</span></div>';

    if (s) {
      const done = slotDone(s, k);
      const how = s.task && EX() ? EX().howOf(s.task) : '';
      const sub = slotSub(s);
      const go = canFocus(s, k, false) ? focusBtn(s.task ? s.title : focusTitleOf(s, k), colOf(s),
        s.open ? 0 : s.end - s.start, refOf(s, k)) : '';
      const tick = canTick(s) ? '<button type="button" class="pl-now-ok" ' + tickAttr(s, k, false) +
        '>' + ICO.check + '<span>' + (done ? t('Fait', 'Done') : t('C\'est fait', 'Mark done')) +
        '</span></button>' : '';
      return wrap(done ? ' is-done' : '', top(t('Maintenant', 'Now')) +
        '<button type="button" class="pl-now-main" ' + openAttr(s, k) + '><b>' + esc(evName(s)) +
        '</b><span>' + toHHMM(s.start) + (s.open ? '' : ' – ' + toHHMM(s.end)) +
        (sub ? ' · ' + sub : '') + '</span>' +
        (how ? '<span class="pl-now-how">' + esc(how) + '</span>' : '') +
        (s.ifThen ? '<span class="pl-ev-if"><b>' + t('Ton plan :', 'Your plan:') + '</b> ' +
          esc(s.ifThen) + '</span>' : tip === s ? tipHtml(s) : '') + '</button>' +
        slotItems(s, k, false) +
        '<div class="pl-ev-now" aria-hidden="true"><i style="transform:scaleX(' +
        (x.p / 100).toFixed(3) + ')"></i></div>' +
        (go || tick ? '<div class="pl-now-acts">' + go + tick + '</div>' : '') +
        (nx ? '<p class="pl-now-next">' + t('Ensuite', 'Next') + ' · <b>' + esc(evName(nx)) +
          '</b> ' + t('à', 'at') + ' ' + toHHMM(nx.start) + '</p>' : ''));
    }
    if (m.kind === 'free') {
      return wrap('', top(t('Temps libre', 'Free time')) + '<p class="pl-now-next">' +
        t('Ensuite', 'Next') + ' · <b>' + esc(evName(nx)) + '</b> ' + t('à', 'at') + ' ' +
        toHHMM(nx.start) + '</p>' + (nx.start - nm >= 20
        ? '<button type="button" class="pl-link pl-now-add" data-act="addAt" data-k="' + k +
          '" data-s="' + Math.ceil(nm / 5) * 5 + '" data-e="' + nx.start + '">' + ICO.plus +
          '<span>' + t('Y mettre quelque chose', 'Put something here') + '</span></button>' : ''));
    }
    if (m.kind === 'before') {
      return nx ? wrap('', top(esc(evName(nx)) + ' ' + t('à', 'at') + ' ' + toHHMM(nx.start))) : '';
    }
    /* la journee est finie : ce qui attend demain, en un toucher */
    const d1 = addD(fromKey(k), 1);
    const F1 = flowOn(d1).filter((y) => !(y.gen && y.type === 'sleep') && y.type !== 'meal');
    const f1 = F1.find((y) => !isAuto(y)) || F1[0];
    return wrap('', top(t('Journée terminée', 'Day done')) + (f1
      ? '<button type="button" class="pl-now-main" data-act="openDay" data-k="' + dkey(d1) +
        '"><span>' + t('Demain, ça commence par', 'Tomorrow starts with') + ' <b class="in">' +
        esc(evName(f1)) + '</b> ' + t('à', 'at') + ' ' + toHHMM(f1.start) + '</span></button>' : ''));
  }

  /* ---------- Vacances : bandeau du jour et choix de la zone ---------- */
  const fmtDay = (k) => fromKey(k).toLocaleDateString(loc(),
    { weekday: 'short', day: 'numeric', month: 'long' });
  function holiBanner(h, k) {
    const last = h.e === k;
    return '<div class="pl-holi">' + ICO.sun + '<div><b>' + esc(h.title) +
      '</b><span>' + (last ? t('Dernier jour', 'Last day')
        : t("Jusqu'au ", 'Until ') + esc(fmtDay(h.e))) + ' · ' +
      t('pas de cours ce jour', 'no classes this day') + '</span></div>' +
      '<button type="button" class="pl-link" data-act="holSettings">' +
      t('Régler', 'Settings') + '</button></div>';
  }
  /* une seule fois : la zone, pour que les cours s'arretent pendant les
     vacances (sinon on les affichait comme si de rien n'etait) */
  function holiAskHtml() {
    if (D.config.holiZone || !hasTT() || ui.holiLater) return '';
    const z = (v, label) => '<button type="button" class="pl-pill" ' +
      'data-act="holZone" data-v="' + esc(v) + '">' + label + '</button>';
    return '<section class="pl-holi-ask">' +
      '<h4>' + ICO.sun + t('Vacances scolaires', 'School holidays') + '</h4>' +
      '<p>' + t('Choisis ta zone : pendant les vacances, tes cours ' +
        'disparaissent tout seuls de ton planning.', 'Pick your zone: during ' +
        'school holidays, your classes disappear from your plan by themselves.') +
      '</p><div class="pl-pills">' + z('Zone A', 'Zone A') + z('Zone B', 'Zone B') +
      z('Zone C', 'Zone C') + z('Corse', 'Corse') +
      '<button type="button" class="pl-pill" data-act="holSettings">' +
      t('Autre / outre-mer', 'Other') + '</button>' +
      z('none', t('Pas en France', 'Not in France')) + '</div>' +
      '<details class="pl-holi-help"><summary>' + t('Je ne connais pas ma zone',
        "I don't know my zone") + '</summary><p><b>A</b> : Besançon, ' +
      'Bordeaux, Clermont-Ferrand, Dijon, Grenoble, Limoges, Lyon, Poitiers' +
      '<br><b>B</b> : Aix-Marseille, Amiens, Lille, Nancy-Metz, Nantes, ' +
      'Nice, Normandie, Orléans-Tours, Reims, Rennes, Strasbourg' +
      '<br><b>C</b> : Créteil, Montpellier, Paris, Toulouse, Versailles</p>' +
      '</details><button type="button" class="pl-link" data-act="holLater">' +
      t('Plus tard', 'Later') + '</button></section>';
  }

  function dayHtml() {
    const date = ui.cursor;
    const k = dkey(date);
    const tk = todayKey();
    const isToday = k === tk;
    const future = k > tk;
    const slots = slotsOn(date);
    const flow = flowOn(date, slots);
    const tasks = tasksOn(date);
    const pr = progress(date, slots);
    const nm = isToday ? nowMin() : -1;
    const mom = isToday ? currentMoment(flow, nm) : null;
    const cur = mom && mom.kind === 'slot' ? mom.s : null;

    /* l'heure est passee mais la tache n'est pas faite : elle remonte dans
       « A faire » au lieu de rester perdue plus haut */
    const isLate = (s) => isToday && s.task && !s.task.done && !s.task.struck &&
      s.end <= nm && s !== cur;
    const late = flow.filter(isLate).map((s) => s.task);
    const todo = late.concat(tasks.filter((x) => x.start == null));
    const gone = isToday ? flow.filter((s) => s !== cur && !isLate(s) &&
      (s.end <= nm || (s.task && s.task.done && s.start <= nm))) : [];
    const rest = flow.filter((s) => s !== cur && !isLate(s) && gone.indexOf(s) < 0);
    /* les conseils : une seule fois, sur le prochain moment de travail */
    const tip = k < tk ? null : (cur ? [cur] : []).concat(rest).find((s) => s.type === 'prod' &&
      !s.ifThen && !slotDone(s, k)) || null;

    /* trous libres : entre la fin d'un creneau et le debut du suivant */
    let cursor = cur ? cur.end : null;
    const row = (s, past) => {
      let h = '';
      if (!past && k >= tk && cursor != null && s.start - cursor >= 30) {
        h += '<li class="pl-gap"><button type="button" data-act="addAt" ' +
          'data-k="' + k + '" data-s="' + cursor + '" data-e="' + s.start + '">' +
          '<span>' + fmtDur(s.start - cursor) + ' ' + t('de libre', 'free') + '</span>' +
          ICO.plus + '</button></li>';
      }
      if (!past) cursor = Math.max(cursor == null ? 0 : cursor, s.end);
      return h + slotRow(s, k, { past: past || k < tk, future: future, hint: s === tip });
    };
    const open = ui.past === k;
    const list = (open ? gone.map((s) => row(s, true)).join('') : '') +
      rest.map((s) => row(s, false)).join('');
    const toTick = gone.filter((s) => !s.task && canTick(s) && !slotDone(s, k)).length;
    const pastBtn = gone.length ? '<button type="button" class="pl-past" data-act="past" ' +
      'aria-expanded="' + open + '">' + t('Plus tôt', 'Earlier') + ' · ' + (toTick
      ? toTick + ' ' + t('à cocher', 'to tick') : gone.length) + ICO.right + '</button>' : '';

    const nClass = slots.filter((s) => s.type === 'school').length;
    const nTask = tasks.filter((x) => !x.struck).length;
    const hol = holidayOf(k);
    const info = [nClass ? nClass + ' ' + t('cours', nClass > 1 ? 'classes' : 'class')
      : hol ? t('Vacances', 'Holidays') : t('Pas de cours', 'No classes')];
    if (nTask) info.push(nTask + ' ' + (nTask > 1 ? t('tâches', 'tasks') : t('tâche', 'task')));
    const pct = pr.total ? Math.round(pr.done / pr.total * 100) : 0;

    return '<div class="pl-day' + (isToday ? ' is-today' : '') + '" data-sig="' +
      esc(isToday ? daySig(flow, nm) : '') + '">' + holiAskHtml() +
      (hol ? holiBanner(hol, k) : '') + (EX() ? EX().dayHtml(k) : '') +
      '<div class="pl-day-head"><div><h3>' + esc(cap(fmtLong(date))) + '</h3><p>' +
      info.join(' · ') + '</p></div>' + (isToday ? '' : '<button type="button" class="pl-today" ' +
        'data-act="today">' + t("Aujourd'hui", 'Today') + '</button>') +
      (pr.total && !future ? '<div class="pl-ring" style="--p:' + pct + '" title="' +
        t('Faits ce jour', 'Done this day') + '"><b>' + pr.done + '/' + pr.total + '</b></div>' : '') +
      '</div><div class="pl-side">' + (mom ? nowHtml(mom, nm, k, flow, tip) : '') +
      /* un jour passe sans tache : rien a montrer */
      (!todo.length && k < tk ? '' : '<section class="pl-todo is-day">' +
        (todo.length ? '<div class="pl-todo-head"><h4>' + t('À faire', 'To do') + '</h4></div>' +
          '<ul class="pl-tasks">' + todo.map((x) => taskRow(x, k)).join('') + '</ul>' : '') +
        (k < tk ? '' : quickForm(k) + examRow(k)) + '</section>') +
      '</div><section class="pl-flow">' + (isToday && (rest.length || gone.length)
        ? '<div class="pl-todo-head"><h4>' + (rest.length ? t('La suite', 'Coming up') : '') +
          '</h4>' + pastBtn + '</div>' : '') +
      (flow.length ? (list ? '<ol class="pl-tl">' + list + '</ol>' : '')
        : '<p class="pl-empty">' + t('Aucun créneau ce jour.', 'No slots this day.') + '</p>') +
      '</section></div>';
  }

  /* ---------- Vue Semaine ---------- */
  function weekList(slots, k, isToday) {
    const nm = nowMin();
    const mom = isToday ? currentMoment(slots, nm) : null;
    let lineDone = !mom || mom.kind === 'slot';
    let h = '';
    slots.forEach((s) => {
      if (!lineDone && s.start > nm) { h += weekNow(nm); lineDone = true; }
      const on = !!(mom && mom.kind === 'slot' && mom.s === s);
      h += '<button type="button" class="pl-wev t-' + s.type +
        (on ? ' is-now' : '') + (isToday && nm >= s.end ? ' is-past' : '') +
        '" style="--c:' + colOf(s) + '" data-act="slot" data-k="' + k +
        '" data-id="' + esc(s.id) + '">' + '<span>' + toHHMM(s.start) +
        (on ? ' · ' + t('maintenant', 'now') : '') + '</span><b>' +
        esc(s.title || typeLabel(s.type)) + '</b></button>';
    });
    if (!lineDone) h += weekNow(nm);
    return h;
  }
  const weekNow = (nm) => '<div class="pl-wnow" aria-hidden="true"><span>' +
    toHHMM(nm) + '</span><i></i></div>';
  /* semaine : on redessine seulement si le creneau en cours a change */
  function weekNowTick(r) {
    const col = r.querySelector('.pl-wcol.is-today .pl-wlist');
    if (!col) return;
    const slots = slotsOn(day0()).filter((s) => !(s.type === 'sleep' && s.gen));
    col.innerHTML = weekList(slots, todayKey(), true);
  }

  function weekHtml() {
    const a = weekStart(ui.cursor);
    const tk = todayKey();
    const names = shortDays();
    let h = '<div class="pl-week">';
    for (let i = 0; i < 7; i++) {
      const d = addD(a, i);
      const k = dkey(d);
      const slots = slotsOn(d).filter((s) => !(s.type === 'sleep' && s.gen));
      const tasks = tasksOn(d).filter((x) => !x.struck);
      const pr = progress(d);
      const pct = pr.total ? Math.round(pr.done / pr.total * 100) : 0;
      const hol = holidayOf(k);
      h += '<div class="pl-wcol' + (k === tk ? ' is-today' : '') +
        (hol ? ' is-holi' : '') + '">' +
        '<button type="button" class="pl-wcol-head" data-act="openDay" ' +
        'data-k="' + k + '"' + (hol ? ' title="' + esc(hol.title) + '"' : '') +
        '><span>' + names[i] + '</span><b>' + d.getDate() +
        '</b>' + (hol ? '<em>' + t('Vac.', 'Hol.') + '</em>' : '') +
        '<i class="pl-wbar"><i style="transform:scaleX(' + (pct / 100) +
        ')"></i></i></button>' +
        examsOn(k).map((x) => '<button type="button" class="pl-wex" data-act="exam" data-id="' +
          esc(x.id) + '">' + esc(x.name) + '</button>').join('') +
        (tasks.length ? '<button type="button" class="pl-wtasks" ' +
          'data-act="openDay" data-k="' + k + '">' + tasks.filter((x) => x.done)
          .length + '/' + tasks.length + ' ' + t('tâches', 'tasks') + '</button>'
          : '') +
        '<div class="pl-wlist">' + weekList(slots, k, k === tk) + '</div>' +
        '<button type="button" class="pl-wadd" data-act="addTask" data-k="' + k +
        '" aria-label="' + t('Ajouter une tâche', 'Add a task') + '">' +
        ICO.plus + '</button></div>';
    }
    return h + '</div>';
  }

  /* ---------- Vue Mois ---------- */
  function monthHtml() {
    const c = ui.cursor;
    const first = day0(new Date(c.getFullYear(), c.getMonth(), 1));
    const start = addD(first, -dow(first));
    const tk = todayKey();
    const month = c.getMonth();
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = addD(start, i);
      if (i >= 35 && d.getMonth() !== month) break;
      const k = dkey(d);
      const inM = d.getMonth() === month;
      const slots = slotsOn(d);
      const nCls = slots.filter((s) => s.type === 'school').length;
      const tasks = tasksOn(d).filter((x) => !x.struck);
      const nDone = tasks.filter((x) => x.done).length;
      const pr = progress(d, slots);
      const pct = pr.total ? pr.done / pr.total : 0;
      cells += '<button type="button" class="pl-mcell' + (inM ? '' : ' is-out') +
        (holidayOf(k) ? ' is-holi' : '') +
        (k === tk ? ' is-today' : '') + (k < tk ? ' is-past' : '') +
        '" data-act="openDay" data-k="' + k + '" aria-label="' +
        esc(fmtLong(d)) + '"><b>' + d.getDate() + '</b><span class="pl-dots">' +
        (examsOn(k).length ? '<i class="d-ex"></i>' : '') +
        (nCls ? '<i class="d-cls"></i>' : '') +
        (tasks.length > nDone ? '<i class="d-todo"></i>' : '') +
        (nDone ? '<i class="d-done"></i>' : '') + '</span>' +
        (tasks.length ? '<small>' + tasks.length + '</small>' : '') +
        (k <= tk && pr.total ? '<i class="pl-mbar" style="transform:scaleX(' +
          pct.toFixed(2) + ')"></i>' : '') + '</button>';
    }
    /* taches a venir (depuis aujourd'hui, sur le mois affiche) */
    const up = [];
    Object.keys(D.agenda).sort().forEach((k) => {
      if (k < tk) return;
      const d = fromKey(k);
      if (d.getMonth() !== month || d.getFullYear() !== c.getFullYear()) return;
      D.agenda[k].forEach((x) => { if (!x.done && !x.struck) up.push([k, x]); });
    });
    return '<div class="pl-month"><div class="pl-mhead">' +
      shortDays().map((n) => '<span>' + n + '</span>').join('') + '</div>' +
      '<div class="pl-mgrid">' + cells + '</div>' +
      '<div class="pl-legend">' + (holiOn() || D.config.holiCustom.length
        ? '<span><i class="d-holi"></i>' + t('Vacances', 'Holidays') + '</span>'
        : '') + (EX() && EX().list().length ? '<span><i class="d-ex"></i>' +
        t('Examen', 'Exam') + '</span>' : '') +
      '<span><i class="d-cls"></i>' + t('Cours', 'Classes') +
      '</span><span><i class="d-todo"></i>' + t('À faire', 'To do') +
      '</span><span><i class="d-done"></i>' + t('Fait', 'Done') + '</span></div>' +
      '</div><section class="pl-todo pl-up"><div class="pl-todo-head"><h4>' +
      t('À venir ce mois-ci', 'Coming up this month') + '</h4></div>' +
      (up.length ? '<ul class="pl-tasks">' + up.slice(0, 30).map((p) =>
        '<li class="pl-task pl-uptask" style="--c:' +
        (TYPE_COL[p[1].cat] || TYPE_COL.task) + '"><button type="button" ' +
        'class="pl-task-main" data-act="openDay" data-k="' + p[0] + '">' +
        '<span class="pl-task-d">' + esc(fmtShort(fromKey(p[0]))) + '</span>' +
        '<span class="pl-task-t">' + esc(p[1].title) + '</span></button></li>')
        .join('') + '</ul>'
        : '<p class="pl-empty">' + t('Aucune tâche programmée. Touche un jour ' +
          'pour en ajouter.', 'No tasks scheduled. Tap a day to add one.') +
          '</p>') + '</section>';
  }

  /* apres le rendu du tableau : faire defiler jusqu'au creneau en cours */
  function afterBoard(r) {
    /* cocher une case ne rejoue plus l'entree de toute la journee */
    ui.dir = 'n';
    const set = r.querySelector('.pl-set');
    if (set) set.addEventListener('toggle', () => { ui.tools = set.open; });
    if (D.view === 'week') {
      const td = r.querySelector('.pl-wcol.is-today');
      const box = r.querySelector('.pl-week');
      if (td && box && box.scrollWidth > box.clientWidth) {
        box.scrollLeft = Math.max(0, td.offsetLeft - 8);
      }
    }
  }

  /* toutes les 30 s : le temps qui reste, sans tout redessiner */
  function tickNow() {
    const r = root();
    if (!r || r.classList.contains('hidden') || r.offsetParent === null) return;
    if (screenNow() !== 'board') return;
    if (D.view === 'week') { weekNowTick(r); return; }
    if (D.view !== 'day') return;
    const day = r.querySelector('.pl-day.is-today');
    if (!day) return;
    /* minuit passe, l'app restee ouverte : on suit le nouveau jour */
    if (dkey(ui.cursor) !== todayKey()) {
      ui.cursor = day0();
      render();
      return;
    }
    const nm = nowMin();
    const flow = flowOn(ui.cursor);
    if (day.getAttribute('data-sig') !== daySig(flow, nm)) { render(); return; }
    const now = r.querySelector('.pl-now');
    const mom = now && currentMoment(flow, nm);
    if (!mom) return;
    const x = nowText(mom, nm);
    const lf = now.querySelector('.pl-now-left');
    if (lf) lf.textContent = x.left;
    const b = now.querySelector('.pl-ev-now i');
    if (b) b.style.transform = 'scaleX(' + (x.p / 100).toFixed(3) + ')';
  }



  /* =====================================================================
     5. FENETRES (dialog natif : Echap, retour Android, feuille mobile)
     ===================================================================== */
  function openDlg(html, bind) {
    const dlg = document.createElement('dialog');
    dlg.className = 'pl-dlg';
    dlg.innerHTML = '<form method="dialog" class="dlg-in">' + html + '</form>';
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => {
      setTimeout(() => { if (dlg.parentNode) dlg.parentNode.removeChild(dlg); }, 50);
    });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    bind(dlg);
    dlg.showModal();
    return dlg;
  }

  const CATS = () => [
    ['prod', t('Travail', 'Study')], ['sport', t('Sport', 'Workout')],
    ['hobby', t('Perso', 'Personal')], ['task', t('Autre', 'Other')]
  ];

  function catChips(cur, name) {
    return '<div class="pl-cats">' + CATS().map((c) => '<label class="pl-cat" ' +
      'style="--c:' + TYPE_COL[c[0]] + '"><input type="radio" name="' + name +
      '" value="' + c[0] + '"' + (c[0] === cur ? ' checked' : '') + '><span>' +
      c[1] + '</span></label>').join('') + '</div>';
  }

  /* taches d'une meme serie, a partir d'un jour donne */
  function repFrom(rid, fromK) {
    const out = [];
    Object.keys(D.agenda).sort().forEach((dk) => {
      if (dk < fromK) return;
      (D.agenda[dk] || []).forEach((x) => { if (x.rep === rid) out.push([dk, x]); });
    });
    return out;
  }

  /* ---------- Tache de l'agenda (ajout / edition) ---------- */
  function openTask(k, id, preset) {
    const list = D.agenda[k] || [];
    const cur = id ? list.find((x) => x.id === id) : null;
    const x = cur || Object.assign({
      title: '', start: null, end: null, cat: 'prod'
    }, preset || {});
    const timed = x.start != null;
    openDlg('<div class="dlg-head"><h3>' + (cur ? t('Modifier la tâche',
      'Edit task') : t('Nouvelle tâche', 'New task')) + '</h3></div>' +
      '<label class="pl-flab">' + t('Quoi ?', 'What?') + '</label>' +
      '<input class="pl-input pl-wide" name="title" maxlength="80" required ' +
      'placeholder="' + t('Ex. : Exercices de maths p. 42', 'E.g. Maths exercises p. 42') +
      '" value="' + esc(x.title) + '">' +
      '<label class="pl-flab">' + t('Quand ?', 'When?') + '</label>' +
      '<input class="pl-input pl-wide" type="date" name="date" value="' + k + '">' +
      '<label class="pl-check pl-timed"><input type="checkbox" name="timed"' +
      (timed ? ' checked' : '') + '><span>' + t('À une heure précise',
        'At a set time') + '</span></label>' +
      '<div class="pl-times"' + (timed ? '' : ' hidden') + '>' +
      timeIn('name="start"', toHHMM(timed ? x.start : 17 * 60)) +
      '<span>→</span>' + timeIn('name="end"', toHHMM(timed && x.end != null ?
        x.end : (timed ? x.start + 60 : 18 * 60))) + '</div>' +
      '<label class="pl-check pl-weekly"' + (cur ? ' hidden' : '') + '>' +
      '<input type="checkbox" name="weekly"><span>' + t('Chaque semaine ' +
        '(ajoute un créneau à ta journée type)', 'Every week (adds a slot to ' +
        'your typical day)') + '</span></label>' +
      (cur ? '' : '<label class="pl-check pl-daily"><input type="checkbox" ' +
        'name="daily"><span>' + t("Tous les jours, jusqu'au…", 'Every day, until…') +
        '</span></label><div class="pl-until" hidden><input class="pl-input ' +
        'pl-wide" type="date" name="until" value="' + dkey(addD(fromKey(k), 6)) +
        '"><small class="pl-mut">' + t('Une tâche par jour, 3 mois maximum.',
          'One task per day, 3 months max.') + '</small></div>') +
      '<label class="pl-flab">' + t('Type', 'Type') + '</label>' +
      catChips(x.cat || 'prod', 'cat') +
      (cur && cur.rep && repFrom(cur.rep, k).length > 1
        ? '<div class="pl-repbox"><span>' + t('Tâche répétée : encore ',
          'Repeated task: ') + repFrom(cur.rep, k).length + t(' jours à partir ' +
          "d'ici.", ' days from here.') + '</span><button type="button" ' +
          'class="ghost danger" data-x="delrep">' + t('Supprimer ces ',
            'Delete these ') + repFrom(cur.rep, k).length + t(' jours', ' days') +
          '</button></div>' : '') +
      '<div class="dlg-actions">' +
      (cur ? '<button type="button" class="ghost danger" data-x="del">' +
        t('Supprimer', 'Delete') + '</button><button type="button" class="ghost" ' +
        'data-x="strike">' + (cur.struck ? t('Rétablir', 'Restore') : t('Barrer', 'Strike out')) +
        '</button>' : '') +
      '<span class="sp"></span><button type="button" class="ghost" data-x="cancel">' +
      t('Annuler', 'Cancel') + '</button><button type="submit" class="primary" ' +
      'value="ok">' + t('Enregistrer', 'Save') + '</button></div>', (dlg) => {
      const f = dlg.querySelector('form');
      const timedEl = f.elements.timed;
      const weekly = dlg.querySelector('.pl-weekly');
      const syncTimed = () => {
        dlg.querySelector('.pl-times').hidden = !timedEl.checked;
        if (!cur) weekly.hidden = !timedEl.checked;
        if (!timedEl.checked) f.elements.weekly.checked = false;
      };
      timedEl.onchange = syncTimed;
      syncTimed();
      const dailyEl = f.elements.daily;
      if (dailyEl) {
        dailyEl.onchange = () => {
          dlg.querySelector('.pl-until').hidden = !dailyEl.checked;
          if (dailyEl.checked) f.elements.weekly.checked = false;
        };
        f.elements.weekly.addEventListener('change', () => {
          if (f.elements.weekly.checked) {
            dailyEl.checked = false;
            dlg.querySelector('.pl-until').hidden = true;
          }
        });
      }
      const delRep = dlg.querySelector('[data-x="delrep"]');
      if (delRep) {
        delRep.onclick = () => {
          const gone = repFrom(cur.rep, k);
          gone.forEach((p) => {
            const l = D.agenda[p[0]] || [];
            const i = l.indexOf(p[1]);
            if (i >= 0) l.splice(i, 1);
            if (!l.length) delete D.agenda[p[0]];
            D.deleted[p[1].id] = Date.now();
          });
          save();
          dlg.close();
          render();
          toast(gone.length + t(' tâches supprimées', ' tasks deleted'),
            t('Annuler', 'Undo'), () => {
              gone.forEach((p) => {
                (D.agenda[p[0]] || (D.agenda[p[0]] = [])).push(p[1]);
                delete D.deleted[p[1].id];
              });
              save();
              render();
            });
        };
      }
      dlg.querySelector('[data-x="cancel"]').onclick = () => dlg.close();
      const strike = dlg.querySelector('[data-x="strike"]');
      if (strike) {
        strike.onclick = () => {
          cur.struck = !cur.struck;
          if (cur.struck) setTaskDone(k, cur, false);
          save();
          dlg.close();
          render();
        };
      }
      const del = dlg.querySelector('[data-x="del"]');
      if (del) {
        del.onclick = () => {
          const i = list.indexOf(cur);
          if (i >= 0) list.splice(i, 1);
          if (!list.length) delete D.agenda[k];
          D.deleted[cur.id] = Date.now();
          save();
          dlg.close();
          render();
          toast(t('Tâche supprimée', 'Task deleted'), t('Annuler', 'Undo'), () => {
            (D.agenda[k] || (D.agenda[k] = [])).push(cur);
            delete D.deleted[cur.id];
            save();
            render();
          });
        };
      }
      f.onsubmit = (e) => {
        e.preventDefault();
        const title = f.elements.title.value.trim();
        if (!title) { f.elements.title.focus(); return; }
        const nk = /^\d{4}-\d{2}-\d{2}$/.test(f.elements.date.value)
          ? f.elements.date.value : k;
        const cat = (f.querySelector('input[name="cat"]:checked') || {}).value ||
          'prod';
        let s = null;
        let en = null;
        if (timedEl.checked) {
          s = toMin(f.elements.start.value);
          en = toMin(f.elements.end.value);
          if (en <= s) en = s + 30;
        }
        if (!cur && f.elements.weekly.checked && s != null &&
            D.config.sportMode === 'fixed' && isPlainSport({ type: cat, title: title })) {
          const fs = D.config.fixedSport[dow(fromKey(nk))];
          fs.enabled = true;
          fs.start = toHHMM(s);
          fs.duration = Math.max(15, en - s);
          applyRhythm('sport');
        } else if (!cur && f.elements.weekly.checked && s != null) {
          if (!D.routine) D.routine = emptyWeek();
          const d = dow(fromKey(nk));
          D.routine[d].push({
            id: uid(), type: cat === 'task' ? 'task' : cat, title: title,
            start: s, end: en, user: true
          });
          D.routine[d].sort(byStart);
        } else {
          const until = !cur && f.elements.daily && f.elements.daily.checked &&
            /^\d{4}-\d{2}-\d{2}$/.test(f.elements.until.value)
            ? f.elements.until.value : null;
          if (until && until > nk) {
            /* une tache par jour, de la date choisie jusqu'a la fin */
            const rid = uid('rp');
            let d = fromKey(nk);
            let n = 0;
            while (dkey(d) <= until && n < 92) {
              (D.agenda[dkey(d)] || (D.agenda[dkey(d)] = [])).push({
                id: uid('tk'), done: false, struck: false, title: title,
                start: s, end: en, cat: cat, rep: rid
              });
              d = addD(d, 1);
              n++;
            }
            save();
            dlg.close();
            render();
            toast(n + t(' jours programmés', ' days scheduled'));
            return;
          }
          const obj = cur || { id: uid('tk'), done: false, struck: false };
          obj.title = title;
          obj.start = s;
          obj.end = en;
          obj.cat = cat;
          if (cur && nk !== k) {
            list.splice(list.indexOf(cur), 1);
            if (!list.length) delete D.agenda[k];
          }
          if (!cur || nk !== k) (D.agenda[nk] || (D.agenda[nk] = [])).push(obj);
        }
        save();
        dlg.close();
        if (!cur && nk !== dkey(ui.cursor) && D.view === 'day') {
          ui.cursor = fromKey(nk);
        }
        render();
        if (!cur) {
          vib(10);
          toast(t('Tâche programmée pour le ', 'Task scheduled for ') +
            fmtShort(fromKey(nk)));
        }
      };
    });
  }

  /* ---------- Creneau (cours / routine / ponctuel) ---------- */
  function findSlot(k, id) {
    return slotsOn(fromKey(k), true).find((s) => s.id === id) || null;
  }

  function openSlot(k, id) {
    const s = findSlot(k, id);
    if (!s) return;
    const isClass = s.src === 'class';
    const dateLab = fmtShort(fromKey(k));
    /* reveil, diner, coucher : des habitudes de tous les jours */
    const daily = s.src === 'routine' && (isWakeSlot(s) || isBedSlot(s) || isDinnerSlot(s));
    const scope0 = s.src === 'once' ? 'day' : daily ? 'all' : 'week';
    const dn = daysList()[dow(fromKey(k))].toLowerCase();
    const everyDow = isEN() ? 'Every ' + daysList()[dow(fromKey(k))]
      : 'Tous les ' + dn + 's';
    const items = (s.items || []).join('\n');
    const types = [['prod', t('Travail perso', 'Study')], ['sport', t('Sport', 'Workout')],
      ['hobby', t('Loisir', 'Free time')], ['meal', t('Repas', 'Meal')],
      ['sleep', t('Routine', 'Routine')], ['travel', t('Trajet', 'Commute')],
      ['task', t('Tâche', 'Task')], ['school', t('Cours', 'Class')]];
    openDlg('<div class="dlg-head"><h3>' + esc(s.title || typeLabel(s.type)) +
      '</h3><span>' + esc(dateLab) + '</span></div>' +
      '<label class="pl-flab">' + (isClass ? t('Matière', 'Subject') :
        t('Titre', 'Title')) + '</label>' +
      '<input class="pl-input pl-wide" name="title" maxlength="80" value="' +
      esc(s.title) + '">' +
      (isClass ? '<label class="pl-flab">' + t('Salle', 'Room') + '</label>' +
        '<input class="pl-input pl-wide" name="room" maxlength="40" value="' +
        esc(s.room || '') + '">'
        : '<label class="pl-flab">' + t('Type', 'Type') + '</label>' +
          '<select class="pl-input pl-wide" name="type">' + types.map((x) =>
            opt(x[0], x[1], x[0] === s.type)).join('') + '</select>') +
      '<label class="pl-flab">' + t('Horaires', 'Time') + '</label>' +
      '<div class="pl-times">' + timeIn('name="start"', toHHMM(s.start)) +
      '<span>→</span>' + timeIn('name="end"', toHHMM(s.end)) + '</div>' +
      (isClass ? '' : '<label class="pl-flab">' + t('Tâches dans ce créneau ' +
        '(une par ligne)', 'Tasks in this slot (one per line)') + '</label>' +
        '<textarea class="pl-input pl-wide" name="items" rows="3" placeholder="' +
        t('Ex. : Fiche histoire\nExos physique', 'E.g. History notes\nPhysics') +
        '">' + esc(items) + '</textarea>') +
      '<label class="pl-flab">' + t('Ton plan contre la flemme : si… alors… (facultatif)',
        'Your plan for lazy moments: if… then… (optional)') +
      '</label><input class="pl-input pl-wide" name="ifThen" maxlength="160" value="' +
      esc(s.ifThen || '') + '" placeholder="' +
      esc(t('Si je rentre à 18 h, alors je fais 25 min avant mon téléphone',
        'If I get home at 6 pm, then I do 25 min before my phone')) + '">' +
      '<p class="pl-hint">' + t('Décide maintenant ce que tu feras, et quand. ' +
        'Tu le retrouveras sur l\'accueil au bon moment.',
      'Decide now what you will do, and when. You will see it on Today at the right time.') +
      '</p>' +
      '<div class="pl-scope">' + (s.src === 'once' ? '' :
        '<label class="pl-cat"><input type="radio" name="scope" value="week"' +
        (scope0 === 'week' ? ' checked' : '') + '><span>' + everyDow + '</span></label>' +
        (isClass ? '' : '<label class="pl-cat"><input type="radio" name="scope" ' +
          'value="all"' + (scope0 === 'all' ? ' checked' : '') + '><span>' +
          t('Tous les jours', 'Every day') + '</span></label>')) +
      '<label class="pl-cat"><input type="radio" name="scope" value="day"' +
      (scope0 === 'day' ? ' checked' : '') + '><span>' +
      t('Ce jour seulement', 'This day only') + '</span></label></div>' +
      '<div class="dlg-actions pl-dlg-acts">' +
      '<button type="button" class="ghost danger" data-x="del">' +
      (isClass ? t('Pas cours ce jour', 'No class this day') :
        t('Retirer', 'Remove')) + '</button>' +
      '<span class="sp"></span><button type="button" class="ghost" ' +
      'data-x="cancel">' + t('Annuler', 'Cancel') + '</button>' +
      '<button type="submit" class="primary">' + t('Enregistrer', 'Save') +
      '</button></div>', (dlg) => {
      const f = dlg.querySelector('form');
      dlg.querySelector('[data-x="cancel"]').onclick = () => dlg.close();
      dlg.querySelector('[data-x="del"]').onclick = () => {
        const scope = (f.querySelector('input[name="scope"]:checked') || {}).value;
        dlg.close();
        removeSlot(k, s, isClass ? 'day' : scope);
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        const scope = (f.querySelector('input[name="scope"]:checked') || {}).value ||
          'day';
        let st = toMin(f.elements.start.value);
        let en = toMin(f.elements.end.value);
        if (en <= st && s.type !== 'sleep') en = st + 30;
        if (s.type === 'sleep' && s.end > 1440 && en < st) en += 1440;
        const patch = {
          title: f.elements.title.value.trim() || s.title, start: st, end: en,
          ifThen: f.elements.ifThen.value.trim().slice(0, 160)
        };
        if (!isClass) {
          patch.type = f.elements.type.value;
          const its = f.elements.items.value.split('\n').map((x) => x.trim())
            .filter(Boolean).slice(0, 30);
          patch.items = its;
        } else {
          patch.room = f.elements.room.value.trim();
        }
        updateSlot(k, s, patch, scope);
        dlg.close();
      };
    });
  }

  /* une proposition modifiee ou retiree ne doit pas revenir quand la
     semaine est refaite */
  function forgetGen(d, it) {
    if (it.gen && !it.user) D.removed[genKey(d, it)] = Date.now();
  }
  /* sport fixe ou loisir retire de la semaine : la journee type suit */
  function dropFromRhythm(d, it) {
    if (!it.gen || it.user) return;
    const cfg = D.config;
    if (it.type === 'sport' && cfg.sportMode === 'fixed' && cfg.fixedSport[d]) {
      cfg.fixedSport[d].enabled = false;
      delete D.removed[genKey(d, it)];
    } else if (it.type === 'hobby') {
      const i = cfg.hobbies.findIndex((hb) => parseInt(hb.day, 10) === d &&
        (hb.title || t('Loisir', 'Hobby')) === it.title);
      if (i >= 0) {
        cfg.hobbies.splice(i, 1);
        delete D.removed[genKey(d, it)];
      }
    }
  }
  const sameSlot = (a, b) => a.type === b.type && a.title === b.title;

  function updateSlot(k, s, patch, scope) {
    /* sport a heures fixes deplace pour toutes les semaines : c'est la
       journee type qui change, pour que les deux restent d'accord */
    if (s.src === 'routine' && (scope === 'all' || scope === 'week') &&
        D.config.sportMode === 'fixed' && isPlainSport(s) &&
        patch.type === 'sport' && patch.title === s.title &&
        !(patch.items && patch.items.length) && !patch.ifThen) {
      const d0 = dow(fromKey(k));
      const st = toHHMM(patch.start);
      const dur = Math.max(15, patch.end - patch.start);
      D.config.fixedSport.forEach((fs, d) => {
        if (d === d0 || (scope === 'all' && fs.enabled)) {
          fs.enabled = true;
          fs.start = st;
          fs.duration = dur;
        }
      });
      applyRhythm('sport');
      render();
      return;
    }
    if (s.src === 'once') {
      const o = ovw(k);
      const it = o.add.find((x) => x.id === s.id);
      if (it) Object.assign(it, patch);
    } else if (scope === 'all' && s.src === 'routine') {
      const daily = isWakeSlot(s) ? 'wake' : isBedSlot(s) ? 'sleep'
        : isDinnerSlot(s) ? 'dinner' : '';
      const plain = patch.title === s.title && patch.type === s.type &&
        !(patch.items && patch.items.length) && !patch.ifThen;
      if (daily && plain && s.gen && !s.user) {
        /* reveil / diner / coucher pour tous les jours = la journee type */
        const old = D.config[daily];
        const nv = toHHMM(patch.start);
        D.config[daily] = nv;
        if (daily === 'dinner') D.config.dinnerDur = Math.max(15, patch.end - patch.start);
        if (old !== nv) applyTime(daily, old, nv);
        applyRhythm();
        render();
        return;
      }
      D.routine.forEach((list, d) => {
        list.forEach((it) => {
          if (!sameSlot(it, s)) return;
          forgetGen(d, it);
          const p2 = Object.assign({}, patch);
          if (it.id !== s.id && !(patch.items && patch.items.length)) delete p2.items;
          Object.assign(it, p2);
          it.user = true;
          delete it.gen;
          if (it.items && it.items.length) delete it.auto;
        });
        list.sort(byStart);
      });
    } else if (scope === 'week') {
      if (s.src === 'class') {
        const c = D.timetable.classes.find((x) => 'c:' + x.id === s.id);
        if (c) {
          c.subject = patch.title;
          c.room = patch.room || '';
          c.start = patch.start;
          c.end = patch.end;
          c.ifThen = patch.ifThen || '';
        }
      } else {
        const d = dow(fromKey(k));
        const it = D.routine[d].find((x) => x.id === s.id);
        if (it) {
          forgetGen(d, it);
          Object.assign(it, patch);
          it.user = true;
          delete it.gen;
          if (it.items && it.items.length) delete it.auto;
          D.routine[d].sort(byStart);
        }
      }
    } else {
      /* ce jour seulement : on masque l'original et on ajoute une copie */
      const o = ovw(k);
      if (o.skip.indexOf(s.id) < 0) o.skip.push(s.id);
      const copy = {
        id: uid(), type: patch.type || s.type, title: patch.title,
        start: patch.start, end: patch.end, from: s.id
      };
      if (patch.items) copy.items = patch.items;
      if (patch.ifThen) copy.ifThen = patch.ifThen;
      if (s.src === 'class') {
        copy.room = patch.room || '';
        copy.color = s.color;
      }
      o.add.push(copy);
    }
    save();
    render();
  }

  function removeSlot(k, s, scope) {
    const snapshot = JSON.stringify(D);
    if (s.src === 'once') {
      const o = ovw(k);
      o.add = o.add.filter((x) => x.id !== s.id);
    } else if (scope === 'all' && s.src === 'routine') {
      D.routine.forEach((list, d) => {
        D.routine[d] = list.filter((x) => {
          if (!sameSlot(x, s)) return true;
          forgetGen(d, x);
          dropFromRhythm(d, x);
          return false;
        });
      });
    } else if (scope === 'week' && s.src === 'routine') {
      const d = dow(fromKey(k));
      D.routine[d] = D.routine[d].filter((x) => {
        if (x.id !== s.id) return true;
        forgetGen(d, x);
        dropFromRhythm(d, x);
        return false;
      });
    } else {
      const o = ovw(k);
      if (o.skip.indexOf(s.id) < 0) o.skip.push(s.id);
    }
    save();
    render();
    toast(s.src === 'class' ? t('Cours retiré pour ce jour', 'Class removed for this day')
      : t('Créneau retiré', 'Slot removed'), t('Annuler', 'Undo'), () => {
      D = normalize(JSON.parse(snapshot));
      save();
      render();
    });
  }

  /* ---------- Cours dans l'ecran de verification ---------- */
  function openClass(id, day) {
    const dr = ui.draft;
    const cur = id ? dr.classes.find((c) => c.id === id) : null;
    const last = dr.classes.filter((c) => c.day === day).sort(byStart).pop();
    const c = cur || {
      day: day, subject: '', room: '', week: null,
      start: last ? last.end : 8 * 60, end: (last ? last.end : 8 * 60) + 60
    };
    const names = daysList();
    const subjects = Array.from(new Set(dr.classes.map((x) => x.subject)
      .filter(Boolean))).slice(0, 20);
    openDlg('<div class="dlg-head"><h3>' + (cur ? t('Modifier le cours',
      'Edit class') : t('Ajouter un cours', 'Add a class')) + '</h3></div>' +
      '<label class="pl-flab">' + t('Matière', 'Subject') + '</label>' +
      '<input class="pl-input pl-wide" name="subject" maxlength="60" required ' +
      'list="pl-subjects" value="' + esc(c.subject) + '"><datalist id="pl-subjects">' +
      subjects.map((x) => '<option value="' + esc(x) + '">').join('') +
      '</datalist>' +
      '<label class="pl-flab">' + t('Salle (facultatif)', 'Room (optional)') +
      '</label><input class="pl-input pl-wide" name="room" maxlength="40" value="' +
      esc(c.room) + '">' +
      '<label class="pl-flab">' + t('Jour et horaires', 'Day and time') + '</label>' +
      '<div class="pl-times"><select class="pl-input" name="day">' +
      names.map((n, i) => opt(i, n, i === c.day)).join('') + '</select>' +
      timeIn('name="start"', toHHMM(c.start)) + '<span>→</span>' +
      timeIn('name="end"', toHHMM(c.end)) + '</div>' +
      '<label class="pl-flab">' + t('Semaines', 'Weeks') + '</label>' +
      '<div class="pl-scope">' + [['', t('Toutes', 'All')], ['A', 'A'], ['B', 'B']]
        .map((w) => '<label class="pl-cat"><input type="radio" name="week" value="' +
          w[0] + '"' + ((c.week || '') === w[0] ? ' checked' : '') + '><span>' +
          w[1] + '</span></label>').join('') + '</div>' +
      (cur ? '<label class="pl-flab">' + t('Dupliquer sur', 'Copy to') + '</label>' +
        '<div class="pl-scope">' + shortDays().map((n, i) => i === c.day ? '' :
          '<label class="pl-cat"><input type="checkbox" name="dup" value="' + i +
          '"><span>' + n + '</span></label>').join('') + '</div>' : '') +
      '<div class="dlg-actions">' + (cur ? '<button type="button" class="ghost ' +
        'danger" data-x="del">' + t('Supprimer', 'Delete') + '</button>' : '') +
      '<span class="sp"></span><button type="button" class="ghost" data-x="cancel">' +
      t('Annuler', 'Cancel') + '</button><button type="submit" class="primary">' +
      t('Enregistrer', 'Save') + '</button></div>', (dlg) => {
      const f = dlg.querySelector('form');
      dlg.querySelector('[data-x="cancel"]').onclick = () => dlg.close();
      const del = dlg.querySelector('[data-x="del"]');
      if (del) {
        del.onclick = () => {
          dr.classes = dr.classes.filter((x) => x !== cur);
          dlg.close();
          render();
        };
      }
      f.onsubmit = (e) => {
        e.preventDefault();
        const subject = f.elements.subject.value.trim();
        if (!subject) return;
        const st = toMin(f.elements.start.value);
        let en = toMin(f.elements.end.value);
        if (en <= st) en = st + 55;
        const wk = (f.querySelector('input[name="week"]:checked') || {}).value || null;
        const obj = cur || { id: uid('c') };
        Object.assign(obj, {
          subject: subject, room: f.elements.room.value.trim(),
          day: parseInt(f.elements.day.value, 10), start: st, end: en,
          week: wk || null, color: subjectColor(subject)
        });
        delete obj.guess;
        if (!cur) dr.classes.push(obj);
        f.querySelectorAll('input[name="dup"]:checked').forEach((b) => {
          dr.classes.push(Object.assign({}, obj, {
            id: uid('c'), day: parseInt(b.value, 10)
          }));
        });
        dlg.close();
        render();
      };
    });
  }



  /* =====================================================================
     6. IMPORT de l'emploi du temps (edt.js charge a la demande)
     ===================================================================== */
  let edtLoading = null;
  function loadEDT() {
    if (window.JustDoEDT) return Promise.resolve(window.JustDoEDT);
    if (edtLoading) return edtLoading;
    edtLoading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'edt.js?v=1.5.0';
      s.onload = () => (window.JustDoEDT ? res(window.JustDoEDT) : rej(new Error('edt')));
      s.onerror = () => { edtLoading = null; rej(new Error('edt')); };
      document.head.appendChild(s);
    });
    return edtLoading;
  }

  function startDraft(classes, source, periods) {
    ui.draft = {
      source: source,
      classes: (classes || []).map((c) => Object.assign({
        id: uid('c'), color: subjectColor(c.subject)
      }, c))
    };
    /* photo ou fichier : les lignes de la grille suivent les nouveaux cours */
    if (periods && periods.length) ui.draft.periods = periods.map((x) => ({ s: x.s, e: x.e }));
    ui.grid.hist = [];
    ui.grid.brush = null;
    ui.screen = 'review';
    render();
    window.scrollTo(0, 0);
  }

  function onPhoto(file) {
    if (!file) return;
    ui.scan = { pct: 0, msg: t('Préparation de la photo...', 'Preparing the photo...') };
    ui.screen = 'scan';
    render();
    window.scrollTo(0, 0);
    let last = 0;
    loadEDT().then((E) => E.fromImage(file, (pct, msg) => {
      ui.scan.pct = pct;
      ui.scan.msg = msg;
      const now = Date.now();
      if (now - last < 120) return;
      last = now;
      const bar = root() && root().querySelector('.pl-scan-bar i');
      const m = root() && root().querySelector('.pl-scan-msg');
      if (bar) bar.style.transform = 'scaleX(' + Math.max(.03, pct).toFixed(3) + ')';
      if (m) m.textContent = msg;
    }, isEN() ? 'en' : 'fr')).then((res) => {
      if (!res.classes.length) {
        ui.scan = { err: t("Je n'ai trouvé aucun cours sur cette image. " +
          'Essaie une photo bien droite, nette et bien éclairée, ou saisis ' +
          'ton emploi du temps à la main.', 'No classes found on this ' +
          'image. Try a straight, sharp, well-lit photo, or enter your ' +
          'timetable by hand.') };
        render();
        return;
      }
      vib([12, 40, 12]);
      startDraft(res.classes, 'photo');
    }).catch((err) => {
      ui.scan = { err: err && err.message === 'offline'
        ? t('Pas de connexion : la lecture de photo a besoin d\'internet ' +
          'la première fois.', 'No connection: photo reading needs the ' +
          'internet the first time.')
        : t('La lecture a échoué. Réessaie avec une autre photo, ou saisis ' +
          'tes cours à la main.', 'Reading failed. Try another photo, or ' +
          'enter your classes by hand.') };
      render();
    });
  }

  function onICS(file) {
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      const ld = loadEDT();
      if (window.JustDoLoader) window.JustDoLoader.track(ld);
      ld.then((E) => {
        const res = E.fromICS(String(rd.result || ''));
        if (!res.classes.length) {
          toast(t('Aucun cours trouvé dans ce fichier.', 'No classes found in this file.'));
          return;
        }
        if (res.abEven) D.config.abEven = res.abEven;
        startDraft(res.classes, 'ics');
      }).catch(() => toast(t('Fichier illisible.', 'Unreadable file.')));
    };
    rd.readAsText(file);
  }

  function saveReview() {
    const classes = (ui.draft ? ui.draft.classes : []).map((c) => ({
      id: c.id, day: c.day, start: c.start, end: c.end, subject: c.subject,
      room: c.room || '', color: c.color || subjectColor(c.subject),
      week: c.week || null, ifThen: c.ifThen || ''
    }));
    D.timetable = classes.length
      ? { classes: classes, source: ui.draft.source || 'manual', updated: Date.now() }
      : null;
    if (D.timetable && Array.isArray(ui.draft.periods) && ui.draft.periods.length) {
      D.timetable.periods = ui.draft.periods.map((x) => ({ s: x.s, e: x.e }));
    }
    const first = !hasRoutine();
    ui.draft = null;
    if (first) {
      ui.screen = 'rhythm';
    } else {
      /* les cours ont change : on replace les propositions autour */
      rebuildRoutine();
      ui.screen = null;
      toast(t('Emploi du temps enregistré, ta semaine a été réajustée.',
        'Timetable saved, your week was adjusted.'));
    }
    save();
    render();
    window.scrollTo(0, 0);
    if (window.JustDoSucces) setTimeout(window.JustDoSucces.check, 400);
  }



  /* =====================================================================
     7. EVENEMENTS (une seule delegation sur la page)
     ===================================================================== */
  const vib = (n) => {
    try { if (navigator.vibrate) navigator.vibrate(n); } catch (e) { /* */ }
  };

  function go(delta) {
    const c = ui.cursor;
    if (D.view === 'day') ui.cursor = addD(c, delta);
    else if (D.view === 'week') ui.cursor = addD(c, 7 * delta);
    else ui.cursor = day0(new Date(c.getFullYear(), c.getMonth() + delta, 1));
    ui.dir = delta > 0 ? 'r' : 'l';
    render();
  }

  function onClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el || !root().contains(el)) return;
    const a = el.getAttribute('data-act');
    const k = el.getAttribute('data-k');
    const id = el.getAttribute('data-id');
    switch (a) {
      case 'export': {
        if (window.JustDoExport) window.JustDoExport.day(exportDay());
        return;
      }
      case 'view': {
        const v = el.getAttribute('data-v');
        if (v === D.view) return;
        const order = ['day', 'week', 'month'];
        ui.dir = order.indexOf(v) > order.indexOf(D.view) ? 'r' : 'l';
        D.view = v;
        save();
        render();
        break;
      }
      case 'prev': go(-1); break;
      case 'next': go(1); break;
      case 'pick':
        if (k === dkey(ui.cursor)) return;
        ui.dir = k > dkey(ui.cursor) ? 'r' : 'l';
        ui.cursor = fromKey(k);
        render();
        break;
      case 'weekPrev': case 'weekNext': {
        const n = a === 'weekNext' ? 7 : -7;
        ui.dir = n > 0 ? 'r' : 'l';
        ui.cursor = addD(ui.cursor, n);
        render();
        break;
      }
      case 'past':
        ui.past = ui.past === dkey(ui.cursor) ? '' : dkey(ui.cursor);
        render();
        break;
      case 'quickMore': {
        /* ce qui est deja ecrit part dans la fenetre complete */
        const q = el.closest('form').elements.q;
        const w = readWhen(q.value);
        const v = q.value.trim();
        q.value = '';
        openTask(w && w.date ? w.date : dkey(ui.cursor), null, v
          ? { title: w ? w.title : v, start: w ? w.start : null, end: w ? w.end : null } : null);
        break;
      }
      case 'exam': if (EX()) EX().open(id || null); break;
      case 'today':
        ui.dir = dkey(ui.cursor) > todayKey() ? 'l' : 'r';
        ui.cursor = day0();
        render();
        break;
      case 'openDay':
        ui.cursor = fromKey(k);
        ui.dir = 'u';
        D.view = 'day';
        save();
        render();
        window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
        break;
      case 'tick': {
        if (el.disabled) return;
        const u = el.getAttribute('data-u');
        const on = !isDone(k, u);
        setDone(k, u, on);
        save();
        if (on) vib(8);
        render();
        popAt(u, k);
        break;
      }
      case 'taskDone': {
        const x = (D.agenda[k] || []).find((y) => y.id === id);
        if (!x) return;
        setTaskDone(k, x, !x.done);
        save();
        if (x.done) vib(8);
        render();
        popTask(id);
        break;
      }
      case 'taskStrike': {
        const x = (D.agenda[k] || []).find((y) => y.id === id);
        if (!x) return;
        x.struck = !x.struck;
        if (x.struck) x.done = false;
        save();
        render();
        break;
      }
      case 'taskEdit': openTask(k, id); break;
      case 'mode': {
        const v = el.getAttribute('data-v') === 'list' ? 'list' : 'plan';
        D.mode = v;
        if (el.getAttribute('data-view')) D.view = el.getAttribute('data-view');
        ui.screen = null;
        save();
        document.dispatchEvent(new CustomEvent('justdo:planmode', { detail: { mode: v } }));
        render();
        window.scrollTo(0, 0);
        break;
      }
      case 'quickWhen':
        ui.quick = el.getAttribute('data-v');
        root().querySelectorAll('.pl-quick-when button').forEach((b) => {
          const on = b === el;
          b.classList.toggle('on', on);
          b.setAttribute('aria-checked', on);
        });
        {
          const q = root().querySelector('.pl-quick input');
          if (q) { quickRead(q.form); q.focus(); }
        }
        break;
      case 'quickRaw': {
        const f = el.closest('form');
        ui.raw = true;
        quickRead(f);
        f.elements.q.focus();
        break;
      }
      case 'quickEx': {
        const f = root().querySelector('.pl-quick');
        f.elements.q.value = el.textContent;
        ui.raw = false;
        quickRead(f);
        f.elements.q.focus();
        break;
      }
      case 'lTick': listTick(k, id); break;
      case 'lTop': listTop(k, id); break;
      case 'sdEdit': openSomeday(id); break;
      case 'addTask':
        openTask(k || (D.view === 'day' ? dkey(ui.cursor)
          : (dkey(ui.cursor) < todayKey() ? todayKey() : dkey(ui.cursor))));
        break;
      case 'addAt': {
        const s = +el.getAttribute('data-s');
        const en = +el.getAttribute('data-e');
        openTask(k, null, { start: s, end: Math.min(en, s + 60) });
        break;
      }
      case 'slot': openSlot(k, id); break;
      case 'focus': {
        const mins = +el.getAttribute('data-m') || 0;
        vib(8);
        window.pomoFocus({
          title: el.getAttribute('data-title'),
          color: el.getAttribute('data-c'),
          est: mins ? Math.max(1, Math.round(mins / 30)) : 1,
          ref: el.getAttribute('data-ref') || '',
          mini: el.hasAttribute('data-mini')
        });
        break;
      }
      case 'ics': exportICS(); break;
      case 'editTT':
        ui.draft = {
          source: D.timetable ? D.timetable.source : 'manual',
          classes: D.timetable ? D.timetable.classes.map((c) => Object.assign({}, c)) : []
        };
        if (D.timetable && D.timetable.periods) {
          ui.draft.periods = D.timetable.periods.map((x) => ({ s: x.s, e: x.e }));
        }
        ui.grid.hist = [];
        ui.grid.brush = null;
        ui.screen = 'review';
        render();
        window.scrollTo(0, 0);
        break;
      case 'rhythm':
        ui.screen = 'rhythm';
        render();
        window.scrollTo(0, 0);
        break;
      case 'repropose':
        reproposeFocus();
        save();
        render();
        toast(t('Plages de concentration replacées.', 'Focus blocks re-suggested.'));
        break;
      case 'manual':
        ui.grid.view = 'grid';
        startDraft(ui.draft ? ui.draft.classes : [], 'manual',
          ui.draft ? ui.draft.periods : null);
        break;
      case 'gridView':
        ui.grid.view = el.getAttribute('data-v') === 'list' ? 'list' : 'grid';
        render();
        break;
      case 'noclass':
        D.timetable = null;
        ui.screen = 'rhythm';
        render();
        break;
      case 'restart':
        ui.scan = null;
        ui.screen = hasRoutine() ? 'review' : 'start';
        if (!ui.draft) ui.draft = { source: 'manual', classes: [] };
        render();
        break;
      case 'editClass': openClass(id); break;
      case 'addClass': openClass(null, parseInt(el.getAttribute('data-day'), 10)); break;
      case 'clearDraft':
        if (ui.draft) {
          /* « Annuler » de la grille peut tout remettre */
          ui.grid.hist.push(JSON.stringify({ c: ui.draft.classes, p: ui.draft.periods || [] }));
          ui.draft.classes = [];
        }
        render();
        break;
      case 'saveReview': saveReview(); break;
      case 'cancelReview':
        ui.draft = null;
        ui.screen = null;
        render();
        break;
      case 'back':
        ui.screen = null;
        render();
        break;
      case 'holZone':
        D.config.holiZone = el.getAttribute('data-v');
        save();
        refreshHolidays(true);
        render();
        toast(D.config.holiZone === 'none'
          ? t('Compris : pas de vacances scolaires.', 'Got it: no school holidays.')
          : t('Vacances activées : tes cours se mettent en pause pendant les ' +
            'vacances.', 'Holidays on: your classes pause during school ' +
            'holidays.'));
        break;
      case 'holLater':
        ui.holiLater = true;
        render();
        break;
      case 'holSettings':
        ui.screen = 'rhythm';
        render();
        setTimeout(() => {
          const c = document.getElementById('pl-holi-card');
          if (c) c.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
        }, 60);
        break;
      case 'holAdd': {
        const card = el.closest('.pl-card');
        const v = (n) => (card.querySelector('[data-hol="' + n + '"]') || {}).value || '';
        const hs = v('s');
        const he = v('e') || hs;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(hs) || !/^\d{4}-\d{2}-\d{2}$/.test(he)) {
          toast(t('Choisis les dates de début et de fin.', 'Pick a start and end date.'));
          return;
        }
        D.config.holiCustom.push({
          id: uid('hv'), s: hs < he ? hs : he, e: hs < he ? he : hs,
          title: v('title').trim().slice(0, 60)
        });
        save();
        render();
        toast(t('Vacances ajoutées : pas de cours ces jours-là.',
          'Break added: no classes on those days.'));
        break;
      }
      case 'holDel':
        D.config.holiCustom = D.config.holiCustom.filter((h) => h.id !== id);
        save();
        render();
        break;
      case 'sportMode':
        if (D.config.sportMode === el.getAttribute('data-v')) return;
        D.config.sportMode = el.getAttribute('data-v');
        applyRhythm('sport');
        render();
        break;
      case 'hbDel':
        D.config.hobbies.splice(parseInt(el.getAttribute('data-i'), 10), 1);
        applyRhythm();
        render();
        break;
      case 'hbAdd':
        D.config.hobbies.push({
          day: 5, title: t('Loisir', 'Free time'), start: '15:00', end: '17:00'
        });
        applyRhythm('hobby');
        render();
        break;
      case 'hbPreset': {
        const p = el.getAttribute('data-p').split('|');
        D.config.hobbies.push({
          title: p[0], day: parseInt(p[1], 10), start: p[2], end: p[3]
        });
        applyRhythm('hobby');
        render();
        break;
      }
      case 'generate': {
        const first = !hasRoutine();
        const run = () => {
          rebuildRoutine(true);
          ui.screen = null;
          ui.cursor = day0();
          D.view = 'day';
          save();
          ui.dir = 'u';
          render();
          window.scrollTo(0, 0);
          vib([10, 50, 10]);
          toast(first ? t('Ta semaine est prête. Touche un créneau pour le ' +
            'modifier.', 'Your week is ready. Tap a slot to edit it.')
            : t('Semaine refaite. Tes créneaux perso sont gardés.',
              'Week rebuilt. Your own slots were kept.'));
        };
        if (first) run();
        else if (el.classList.contains('is-warn')) run();
        else {
          el.classList.add('is-warn');
          const sp = el.querySelector('span');
          const old = sp.textContent;
          sp.textContent = t('Confirmer ?', 'Confirm?');
          setTimeout(() => {
            el.classList.remove('is-warn');
            sp.textContent = old;
          }, 3500);
        }
        break;
      }
      default: break;
    }
  }

  /* petit rebond sur la case cochee (transform seulement) */
  function popAt(u, k) {
    if (calm()) return;
    const b = root().querySelector('.pl-chk[data-u="' + CSS.escape(u) + '"][data-k="' +
      k + '"]');
    if (b && b.getAttribute('aria-pressed') === 'true') b.classList.add('pop');
  }
  function popTask(id) {
    if (calm()) return;
    const b = root().querySelector('.pl-chk[data-act="taskDone"][data-id="' +
      CSS.escape(id) + '"]');
    if (b && b.getAttribute('aria-pressed') === 'true') b.classList.add('pop');
  }

  function onChange(e) {
    const el = e.target;
    const r = root();
    if (!r.contains(el)) return;
    if (el.matches('input[type="file"][data-in]')) {
      const f = el.files && el.files[0];
      if (el.getAttribute('data-in') === 'ics') onICS(f);
      else onPhoto(f);
      el.value = '';
      return;
    }
    if (el.getAttribute('data-cfg') === 'holiZone') {
      D.config.holiZone = el.value;
      save();
      refreshHolidays(true);
      render();
      return;
    }
    if (el.hasAttribute('data-cfg')) {
      const key = el.getAttribute('data-cfg');
      if (el.type === 'time' && !/^\d{2}:\d{2}$/.test(el.value)) {
        el.value = D.config[key];
        return;
      }
      const old = D.config[key];
      D.config[key] = el.hasAttribute('data-num') ? parseInt(el.value, 10) : el.value;
      if (String(old) === String(D.config[key])) return;
      if (el.type === 'time') applyTime(key, old, el.value);
      applyRhythm(key === 'sportCount' || key === 'sportDur' ? 'sport' : '');
      return;
    }
    if (el.getAttribute('data-act-change') === 'abNow') {
      const even = weekNo(day0()) % 2 === 0;
      D.config.abEven = (el.value === 'A') === even ? 'A' : 'B';
      save();
      return;
    }
    if (el.hasAttribute('data-fs')) {
      const i = parseInt(el.getAttribute('data-fs'), 10);
      const f = el.getAttribute('data-f');
      const fs = D.config.fixedSport[i];
      if (!fs) return;
      if (el.type === 'checkbox') {
        fs[f] = el.checked;
        applyRhythm('sport');
        render();
        return;
      }
      if (el.type === 'time' && !/^\d{2}:\d{2}$/.test(el.value)) {
        el.value = fs[f];
        return;
      }
      fs[f] = f === 'duration' ? parseInt(el.value, 10) : el.value;
      applyRhythm('sport');
      return;
    }
    if (el.hasAttribute('data-hb')) {
      const i = parseInt(el.getAttribute('data-hb'), 10);
      const f = el.getAttribute('data-f');
      const hb = D.config.hobbies[i];
      if (!hb) return;
      if (el.type === 'time' && !/^\d{2}:\d{2}$/.test(el.value)) {
        el.value = hb[f];
        return;
      }
      if (f === 'title' && !el.value.trim()) {
        el.value = hb.title;
        return;
      }
      hb[f] = f === 'day' ? parseInt(el.value, 10) : (f === 'title' ? el.value.trim() : el.value);
      applyRhythm('hobby');
    }
  }
  /* tout passe par onChange / onClick ; ici, juste les reglages deplies */
  function bindRhythm(r) {
    const d = r.querySelector('.pl-more');
    if (d) d.addEventListener('toggle', () => { ui.more = d.open; });
  }

  /* glisser gauche / droite sur la vue : jour / semaine / mois suivant */
  let sw = null;
  function onTouchStart(e) {
    if (screenNow() !== 'board' || e.touches.length !== 1) { sw = null; return; }
    const strip = !!e.target.closest('.pl-strip');
    const v = strip || e.target.closest('.pl-view');
    if (!v || e.target.closest('.pl-week, input, textarea, select')) { sw = null; return; }
    sw = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), strip: strip };
  }
  function onTouchEnd(e) {
    if (!sw) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - sw.x;
    const dy = p.clientY - sw.y;
    const dt = Date.now() - sw.t;
    const n = sw.strip ? 7 : 1;
    sw = null;
    if (dt > 600 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    vib(6);
    go(dx < 0 ? n : -n);
  }



  /* ---------- Rappels : export .ics ----------
     Pas de serveur pour les notifications : on donne les 14 prochains
     jours au calendrier du telephone, qui sonne avant chaque creneau.
     Les UID sont stables : reimporter met a jour au lieu de doubler
     (sur les calendriers qui le gerent). */
  const ICS_DAYS = 14;
  function icsEsc(v) {
    return String(v).replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function icsFold(line) {
    const out = [];
    let cur = '';
    let n = 0;
    for (const ch of line) {
      const b = new TextEncoder().encode(ch).length;
      if (n + b > 73) { out.push(cur); cur = ' '; n = 1; }
      cur += ch;
      n += b;
    }
    out.push(cur);
    return out.join('\r\n');
  }
  const icsTime = (d, min) => dkey(d).replace(/-/g, '') + 'T' +
    pad(Math.floor(min / 60) % 24) + pad(min % 60) + '00';
  function icsEvent(d, uid, title, start, end, desc, before) {
    const endD = end >= 1440 ? addD(d, 1) : d;
    const stamp = new Date().toISOString().replace(/[-:]/g, '')
      .replace(/\.\d+/, '');
    return [
      'BEGIN:VEVENT',
      'UID:' + uid + '-' + dkey(d) + '@justdo',
      'DTSTAMP:' + stamp,
      'DTSTART:' + icsTime(d, start),
      'DTEND:' + icsTime(endD, end % 1440),
      'SUMMARY:' + icsEsc(title),
      desc ? 'DESCRIPTION:' + icsEsc(desc) : '',
      'BEGIN:VALARM', 'ACTION:DISPLAY',
      'DESCRIPTION:' + icsEsc(title),
      'TRIGGER:-PT' + before + 'M', 'END:VALARM',
      'END:VEVENT'
    ].filter(Boolean);
  }
  function buildICS() {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0',
      'PRODID:-//Just do//Planifier//FR', 'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH', 'X-WR-CALNAME:Just do'];
    const today = day0();
    const nm = nowMin();
    let n = 0;
    for (let i = 0; i < ICS_DAYS; i++) {
      const d = addD(today, i);
      const k = dkey(d);
      slotsOn(d).forEach((s) => {
        if (s.type === 'meal' || s.type === 'travel') return;
        const isBed = s.gen && isBedSlot(s);
        if (s.type === 'sleep' && !isBed) return;
        if (i === 0 && s.start <= nm) return;
        const title = isBed ? t('Coucher', 'Bedtime')
          : (s.title || typeLabel(s.type));
        const desc = [typeLabel(s.type), s.room || '',
          s.items && s.items.length ? s.items.join(' / ') : '']
          .filter(Boolean).join(' · ');
        lines.push.apply(lines, icsEvent(d, s.id, title, s.start,
          Math.max(s.end, s.start + 5), desc, isBed ? 30 : 10));
        n++;
      });
      tasksOn(d).forEach((x) => {
        if (x.start == null || x.done || x.struck) return;
        if (i === 0 && x.start <= nm) return;
        const end = x.end != null && x.end > x.start ? x.end : x.start + 30;
        lines.push.apply(lines, icsEvent(d, x.id, x.title, x.start, end,
          t('Tâche', 'Task'), 10));
        n++;
      });
    }
    lines.push('END:VCALENDAR');
    return { text: lines.map(icsFold).join('\r\n') + '\r\n', count: n };
  }
  function exportICS() {
    const r = buildICS();
    if (!r.count) {
      toast(t('Rien à rappeler sur les 14 prochains jours.',
        'Nothing to remind you of in the next 14 days.'));
      return;
    }
    const blob = new Blob([r.text], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'just-do-rappels.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast(r.count + t(' créneaux exportés. Ouvre le fichier pour les ' +
      'ajouter à ton calendrier : il te préviendra 10 min avant.',
    ' slots exported. Open the file to add them to your calendar: ' +
      'it will alert you 10 min before.'));
  }

  /* =====================================================================
     8. MESSAGES
     ===================================================================== */
  /* le message du bas est commun a toute l'app (app.js) */
  function toast(msg, label, fn) { window.jdToast(msg, label, fn); }



  /* =====================================================================
     9. DEMARRAGE
     ===================================================================== */
  function show() {
    const r = root();
    if (!r) return;
    r.style.display = '';
    /* nouvelle visite : on revient sur aujourd'hui */
    if (!ui.screen) ui.cursor = day0();
    ui.dir = 'u';
    ui.past = '';
    render();
  }

  function openPlanView() {
    if (window.setView) {
      window.setView('plan');
      return;
    }
    document.querySelectorAll('main > [id$="-view"]').forEach((el) => {
      el.classList.toggle('hidden', el.id !== 'plan-view');
    });
    show();
  }

  function ensureNav() {
    let b = document.getElementById('nav-plan');
    if (!b) {
      const set = document.getElementById('nav-settings');
      if (!set || !set.parentNode) return;
      b = document.createElement('button');
      b.className = 'nav-item';
      b.id = 'nav-plan';
      b.setAttribute('data-view', 'plan');
      set.parentNode.insertBefore(b, set);
    }
    if (b.onclick !== openPlanView) b.onclick = openPlanView;
  }

  /* au lancement (et apres la synchro) : sport remis d'accord avec la
     journee type, calendrier des vacances a jour. Ecrit sans changer la
     date de modification, comme loadData. */
  function repairOnLoad() {
    try {
      if (repairSport()) localStorage.setItem(STORAGE_KEY, JSON.stringify(D));
    } catch (e) { /* on garde la semaine telle quelle */ }
    refreshHolidays(false);
  }

  /* appele par compte.js apres une fusion avec le cloud */
  window.planReload = function () {
    D = loadData();
    repairOnLoad();
    if (EX()) EX().reload();
    const r = root();
    if (r && !r.classList.contains('hidden') && r.style.display !== 'none') render();
  };

  /* lecture seule pour l'accueil : resume du jour */
  window.JustDoPlan = {
    /* examen.js travaille sur les memes donnees, avec les memes outils */
    core: {
      get D() { return D; },
      save: save, saveQuiet: saveQuiet, setTaskDone: setTaskDone, slotsOn: slotsOn, taskEnd: taskEnd, isAuto: isAuto,
      hasRoutine: hasRoutine, openDlg: openDlg, toast: toast, vib: vib, ICO: ICO,
      t: t, isEN: isEN, esc: esc, cap: cap, uid: uid, dkey: dkey, fromKey: fromKey, addD: addD,
      day0: day0, todayKey: todayKey, nowMin: nowMin, toMin: toMin, toHHMM: toHHMM, fmtShort: fmtShort,
      colOf: (x) => TYPE_COL[x.cat] || TYPE_COL.task,
      render: () => {
        const r = root();
        if (r && !r.classList.contains('hidden') && r.style.display !== 'none') render();
      }
    },
    readWhen: readWhen,
    /* raccourcis (raccourcis.js) : ajouter une tâche tout de suite */
    addTask: function () {
      /* Planifier jamais ouvert : on demande une tâche, donc la liste */
      if (!D.mode && !hasRoutine()) {
        D.mode = 'list';
        save();
        document.dispatchEvent(new CustomEvent('justdo:planmode', { detail: { mode: 'list' } }));
      }
      if (D.mode === 'list') {
        ui.screen = null;
        ui.focusQuick = true;
        render();
        return;
      }
      if (hasRoutine()) openTask(todayKey(), null);
    },
    /* Focus : tache finie la-bas, cochee ici (ref = « date|id ») */
    checkRef: function (ref) {
      const p = String(ref || '').split('|');
      if (p.length !== 2) return;
      const x = (D.agenda[p[0]] || []).find((y) => y.id === p[1]) ||
        Object.keys(D.agenda).reduce((f, dk) => f ||
          D.agenda[dk].find((y) => y.id === p[1]), null);
      if (!x || x.done) return;
      setTaskDone(p[0], x, true);
      save();
      const r = root();
      if (r && !r.classList.contains('hidden')) render();
    },
    /* taches du jour a faire, pour Focus (mode Liste seulement) */
    todayTasks: function () {
      if (D.mode !== 'list') return null;
      carryOver();
      const k = todayKey();
      const a = (D.agenda[k] || []).filter((x) => !x.done && !x.struck);
      return a.filter((x) => x.top).concat(a.filter((x) => !x.top))
        .map((x) => ({ id: x.id, title: x.title, ref: k + '|' + x.id }));
    },
    /* tache creee dans Focus : ajoutee a la liste du jour (mode Liste) */
    addToday: function (title) {
      if (D.mode !== 'list') return '';
      const k = todayKey();
      const x = { id: uid('tk'), title: String(title).slice(0, 80), start: null,
        end: null, cat: 'prod', done: false, struck: false };
      (D.agenda[k] || (D.agenda[k] = [])).push(x);
      save();
      return k + '|' + x.id;
    },
    /* resume de la liste du jour (accueil, mode Liste) */
    list: function () {
      if (D.mode !== 'list') return null;
      carryOver();
      const a = (D.agenda[todayKey()] || []).filter((x) => !x.struck);
      const next = a.find((x) => x.top && !x.done) || a.find((x) => !x.done) || null;
      return { total: a.length, done: a.filter((x) => x.done).length,
        next: next ? next.title : null };
    },
    today: function () {
      if (!hasRoutine() || D.mode === 'list') return null;
      const d = day0();
      const slots = slotsOn(d);
      const nm = nowMin();
      const next = slots.find((s) => s.end > nm && s.type !== 'sleep') || null;
      return {
        progress: progress(d, slots), tasks: tasksOn(d).length,
        next: next ? { title: next.title, start: toHHMM(next.start) } : null
      };
    },
    /* moment present pour l'accueil : creneau en cours ou prochain */
    now: function () {
      if (!hasRoutine() || D.mode === 'list') return null;
      const d = day0();
      const k = dkey(d);
      const slots = flowOn(d).filter((s) => !(s.gen && isWakeSlot(s)));
      const nm = nowMin();
      const m = currentMoment(slots, nm);
      if (!m) return null;
      const s = m.kind === 'slot' ? m.s : m.next;
      const pack = (x) => x ? {
        title: x.title || typeLabel(x.type), type: x.type,
        typeLabel: typeLabel(x.type), color: colOf(x),
        start: toHHMM(x.start), end: toHHMM(x.end),
        startMin: x.start, endMin: x.end,
        focus: (x.type === 'prod' || x.type === 'task') && !slotDone(x, k)
          ? (x.task ? x.title : focusTitleOf(x, k)) : null,
        mins: x.end - x.start, ifThen: x.ifThen || '', id: x.id,
        ref: refOf(x, k), task: !!x.task
      } : null;
      return {
        kind: m.kind, nowMin: nm, slot: pack(s),
        after: m.kind === 'slot' ? pack(slots.find((x) => x.start >= m.s.end &&
          x !== m.s && !(x.task && (x.task.done || x.task.struck))) || null) : null,
        progress: progress(d, slotsOn(d))
      };
    },
    /* ouvre le creneau du jour sur le champ « Si… alors… » (accueil) */
    editIf: function (id) {
      if (window.setView) window.setView('plan');
      setTimeout(() => {
        openSlot(todayKey(), id);
        setTimeout(() => {
          const f = document.querySelector('dialog[open] input[name="ifThen"]');
          if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); }
        }, 120);
      }, 380);
    },
    /* progression d'un jour passe (bilan de la semaine) */
    dayProgress: function (key) {
      if (!hasRoutine()) return null;
      const d = fromKey(key);
      return progress(d, slotsOn(d));
    }
  };

  function init() {
    const main = document.querySelector('main');
    let r = root();
    if (!r && main) {
      r = document.createElement('section');
      r.id = 'plan-view';
      r.className = 'hidden';
      main.appendChild(r);
    }
    if (!r) return;
    window.planShow = show;
    ensureNav();
    r.addEventListener('click', onClick);
    r.addEventListener('change', onChange);
    r.addEventListener('submit', (e) => {
      const f = e.target.closest('form[data-form="quick"]');
      if (!f) return;
      e.preventDefault();
      quickAdd(f);
    });
    r.addEventListener('input', (e) => {
      if (e.target.name === 'q' && e.target.form) quickRead(e.target.form);
    });
    r.addEventListener('touchstart', onTouchStart, { passive: true });
    r.addEventListener('touchend', onTouchEnd, { passive: true });
    r.addEventListener('animationend', (e) => {
      if (e.target.classList && e.target.classList.contains('pop')) {
        e.target.classList.remove('pop');
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) tickNow();
    });
    setInterval(tickNow, 30000);
  }

  repairOnLoad();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/* fin de planning.js */
