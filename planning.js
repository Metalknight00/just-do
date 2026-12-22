/* Just do - planning.js v1.10.0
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
    play: svg('<path d="M8 5.5v13l10.5-6.5z"/>'),
    calAdd: svg('<rect x="3.5" y="5" width="17" height="15" rx="3"/>' +
      '<path d="M3.5 10h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5"/>'),
    spark: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5' +
      'M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>'),
    cal: svg('<rect x="3.5" y="5" width="17" height="15" rx="3"/>' +
      '<path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    tune: svg('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/>' +
      '<circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
    trash: svg('<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    back: svg('<path d="M10 6l-6 6 6 6M4 12h16"/>'),
    bell: svg('<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14z"/>' +
      '<path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>'),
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
  /* noms des creneaux que l'app propose : [francais, anglais] */
  const GEN_NAMES = {
    prod: [['Plage de concentration', 'Focus block']],
    sleep: [['Réveil & routine du matin', 'Wake up & morning routine'],
      ['Coucher', 'Bedtime']],
    meal: [['Déjeuner', 'Lunch'], ['Dîner & déconnexion', 'Dinner & unwind']],
    travel: [['Trajet', 'Commute'], ['Trajet retour', 'Commute home']],
    sport: [['Sport', 'Workout']]
  };
  /* le nom francais d'une proposition, quelle que soit la langue ou elle a
     ete faite ; vide si le titre est a l'eleve */
  function genName(type, title) {
    const p = (GEN_NAMES[type] || []).find((x) => x.indexOf(title) >= 0);
    return p ? p[0] : '';
  }
  const slotName = (type, title) => genName(type, title) || title;
  /* cle d'un creneau propose par l'app : sert a garder son id quand la
     semaine est refaite (coches et jours masques conserves) et a ne pas
     faire revenir ce que l'eleve a retire de sa semaine */
  const genKey = (d, s) => d + '|' + s.type + '|' + slotName(s.type, s.title) +
    (s.type === 'prod' ? '|' + s.start : '');
  /* id d'un creneau propose : le meme sur tous les appareils qui font la
     meme semaine (coches et rappels se retrouvent apres la synchro) */
  function genId(d, type, title, start) {
    const s = d + '|' + type + '|' + title + '|' + start;
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return 'sg_' + d + h.toString(36);
  }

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
    out.wk = 0;
    return out;
  }

  /* ---------- Controles et examens (voir 4c) ----------
     { id, kind: 'test' (controle) ou 'exam', subject, topic (chapitre), date,
       start, end (null : sans heure), offs: [7, 3, 1] (jours avant), dur
       (minutes d'une revision), ts } */
  const EX_DEF = {
    test: { offs: [7, 3, 1], dur: 45 },
    exam: { offs: [21, 14, 7, 3, 1], dur: 60 }
  };
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  function fixExam(x) {
    if (!x || typeof x !== 'object' || !/^ex_[a-z0-9]+$/.test(x.id || '') ||
        !DATE_RE.test(x.date || '')) return null;
    const subject = String(x.subject || '').trim().slice(0, 60);
    if (!subject) return null;
    const kind = x.kind === 'exam' ? 'exam' : 'test';
    const min = (v) => (v == null || !isFinite(v) ? null
      : Math.max(0, Math.min(1439, Math.round(Number(v)))));
    const start = min(x.start);
    let end = start == null ? null : min(x.end);
    if (start != null && (end == null || end <= start)) end = Math.min(1439, start + 60);
    const offs = {};
    (Array.isArray(x.offs) ? x.offs : EX_DEF[kind].offs).forEach((n) => {
      const v = Math.round(Number(n));
      if (v >= 1 && v <= 60) offs[v] = true;
    });
    return {
      id: x.id, kind: kind, subject: subject,
      topic: String(x.topic || '').trim().slice(0, 80), date: x.date,
      start: start, end: end,
      offs: Object.keys(offs).map(Number).sort((a, b) => b - a),
      dur: Math.max(15, Math.min(180, Math.round(Number(x.dur)) || EX_DEF[kind].dur)),
      ts: Number(x.ts) || 0
    };
  }

  function blankData() {
    return {
      version: 2, updated: Date.now(), config: defaultConfig(),
      timetable: null, routine: null, agenda: {}, overrides: {}, done: {},
      deleted: {}, removed: {}, view: 'day',
      /* 'list' (liste de taches) ou 'plan' (planning heure par heure) ;
         null = pas encore choisi */
      mode: null,
      /* taches « plus tard », sans date */
      someday: [],
      /* controles et examens ; leurs revisions sont dans l'agenda */
      exams: [],
      /* 1 : semaine lue avec les regles de la v1.8.0 (voir adoptWeek). Une
         version plus ancienne enleve ce repere quand elle enregistre. */
      wk: 1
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

  /* { cle: date } : garde les dates valides de moins de 400 jours */
  function keepRecent(m) {
    const out = {};
    const old = Date.now() - 400 * 86400000;
    if (m && typeof m === 'object') {
      Object.keys(m).forEach((k) => {
        const v = Number(m[k]) || 0;
        if (v > old) out[k] = v;
      });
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
        doneOn: /^\d{4}-\d{2}-\d{2}$/.test(x.doneOn || '') ? x.doneOn : undefined,
        ts: Number(x.ts) || 0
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
    /* synchro : taches supprimees { id: date }, propositions retirees de la
       semaine { cle: date } (genKey) et coches changees, avec leur date.
       Jusqu'a la v1.7.0, « removed » gardait les taches supprimees : ses
       cles sans « | » sont des identifiants de taches. */
    o.deleted = keepRecent(p.deleted);
    const rm = keepRecent(p.removed);
    Object.keys(rm).forEach((x) => {
      if (x.indexOf('|') >= 0) o.removed[x] = rm[x];
      else o.deleted[x] = Math.max(o.deleted[x] || 0, rm[x]);
    });
    o.doneTs = keepRecent(p.doneTs);
    o.view = ['day', 'week', 'month'].indexOf(p.view) >= 0 ? p.view : 'day';
    o.mode = p.mode === 'list' || p.mode === 'plan' ? p.mode : null;
    o.wk = p.wk === 1 ? 1 : 0;
    o.someday = (Array.isArray(p.someday) ? p.someday : [])
      .filter((x) => x && x.title &&
        !(o.deleted[x.id] && o.deleted[x.id] >= (Number(x.ts) || 0)))
      .slice(0, 300)
      .map((x) => ({
        id: x.id || uid('tk'), title: String(x.title).slice(0, 120),
        cat: x.cat || 'prod', done: false, struck: false,
        ts: Number(x.ts) || 0
      }));
    /* comme l'agenda : on garde 60 jours de passe */
    const lim = dkey(addD(day0(), -60));
    o.exams = (Array.isArray(p.exams) ? p.exams : []).map(fixExam)
      .filter((x) => x && x.date >= lim).slice(0, 100);
    return o;
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return blankData();
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return blankData();
      const old = p.version !== 2;
      let src = p;
      if (old) {
        src = migrateV1(p);
        /* Date de la derniere vraie modification (ts de la v1.3.0), pas
           celle de la conversion : sinon la vieille copie d'un appareil
           mis a jour plus tard passerait pour la plus recente a la synchro
           et ecraserait le planning deja au nouveau format. */
        src.updated = Number(p.ts) || 1;
      }
      const n = normalize(src);
      /* migration ou heures de la journee type reparees : ecrit tout de
         suite (sans changer la date de modification, pour ne pas passer
         devant une version plus recente dans le cloud) */
      if (syncTypicalTimes(n) || old) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(n)); }
        catch (e) { /* plein */ }
      }
      return n;
    } catch (e) {
      return blankData();
    }
  }

  let D = loadData();

  /* Date chaque changement pour la synchro entre appareils (compte.js) :
     tache ajoutee ou modifiee (ts), tache supprimee (deleted), creneau
     coche ou decoche (doneTs). La modification la plus recente gagne.
     Les taches « plus tard » (someday) comptent comme un jour a part ; les
     controles (exams) suivent la meme regle. */
  function stampChanges() {
    let old = null;
    try { old = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); }
    catch (e) { old = null; }
    if (!old || old.version !== 2) old = {};
    const now = Date.now();
    const n0 = (v) => (v == null ? null : v);
    const sig = (x, k) => JSON.stringify([k, x.title, n0(x.start), n0(x.end),
      x.cat || 'prod', !!x.done, !!x.struck, !!x.top, x.rep || '', x.doneOn || '']);
    const each = (p, fn) => {
      Object.keys(p.agenda || {}).forEach((k) => {
        (p.agenda[k] || []).forEach((x) => { if (x && x.id) fn(x, k); });
      });
      (Array.isArray(p.someday) ? p.someday : []).forEach((x) => {
        if (x && x.id) fn(x, 'someday');
      });
    };
    const prev = {};
    each(old, (x, k) => { prev[x.id] = sig(x, k); });
    const seen = {};
    each(D, (x, k) => {
      seen[x.id] = true;
      if (!x.ts || prev[x.id] !== sig(x, k)) x.ts = now;
    });
    Object.keys(prev).forEach((id) => { if (!seen[id]) D.deleted[id] = now; });
    const sigEx = (x) => JSON.stringify([x.kind, x.subject, x.topic || '', x.date,
      n0(x.start), n0(x.end), x.offs, x.dur]);
    const prevEx = {};
    (Array.isArray(old.exams) ? old.exams : []).forEach((x) => {
      if (x && x.id) prevEx[x.id] = sigEx(x);
    });
    D.exams.forEach((x) => {
      if (!x.ts || prevEx[x.id] !== sigEx(x)) x.ts = now;
      delete prevEx[x.id];
    });
    Object.keys(prevEx).forEach((id) => { D.deleted[id] = now; });
    D.doneTs = D.doneTs || {};
    const od = old.done || {};
    const keys = {};
    [od, D.done].forEach((m) => Object.keys(m || {}).forEach((k) =>
      Object.keys(m[k] || {}).forEach((u) => { keys[k + '|' + u] = [k, u]; })));
    Object.keys(keys).forEach((kk) => {
      const k = keys[kk][0], u = keys[kk][1];
      if (!!(od[k] && od[k][u]) !== !!(D.done[k] && D.done[k][u])) D.doneTs[kk] = now;
    });
  }

  function save() {
    stampChanges();
    D.updated = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(D));
      if (window.JustDoAuth && window.JustDoAuth.pushCloud) {
        window.JustDoAuth.pushCloud();
      }
    } catch (e) { /* stockage plein ou bloque */ }
    pushPlan();
  }

  /* Rangement automatique (taches reportees) : ecrit sans changer aucune
     date. Chaque appareil fait le meme de son cote ; avec une date neuve,
     un appareil reste longtemps eteint passerait devant le Cloud. */
  function saveQuiet() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(D)); }
    catch (e) { /* plein */ }
    pushPlan();
  }

  /* etat de l'interface (non sauvegarde) */
  const ui = {
    screen: null,        /* null = calcule ; 'start','review','rhythm','scan' */
    cursor: day0(),      /* date affichee */
    draft: null,         /* emploi du temps en cours de verification */
    scan: null,          /* { pct, msg, err } pendant la lecture photo */
    lastView: null,
    dir: 'u'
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
       meme nom (sauf un second « Sport » sans contenu : une seance de plus) ;
       un creneau retire de la semaine ne revient pas */
    const add = (d, type, title, start, end, extra) => {
      const s = Object.assign({
        id: genId(d, type, slotName(type, title), start), type: type, title: title,
        start: start, end: end, gen: true
      }, extra || {});
      if (gone[genKey(d, s)]) return false;
      if (type !== 'prod' && week[d].some((x) => x.user && x.type === type &&
          slotName(type, x.title) === slotName(type, title) &&
          !isPlainSport(x))) return false;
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
        if (i < 0) {
          i = pool.findIndex((o) => o.type === s.type &&
            slotName(o.type, o.title) === slotName(s.type, s.title));
        }
        if (i < 0) return;
        s.id = pool[i].id;
        pool.splice(i, 1);
      });
      /* jamais deux creneaux du meme jour avec le meme id */
      const used = {};
      week[d].forEach((s) => {
        if (used[s.id]) s.id = uid();
        used[s.id] = true;
      });
    }
  }

  /* creneau « Sport » sans contenu particulier : c'est celui de la
     journee type, pas une activite a part (« Foot », « Piscine »...) */
  const isPlainSport = (s) => s.type === 'sport' && !!genName('sport', s.title) &&
    !(s.items && s.items.length) && !s.ifThen;

  /* Creneau ecrit par l'eleve : titre, contenu ou « Si… alors… » a lui, ou
     sans marque (tres ancienne version). On ne le refait jamais. */
  const isMine = (s) => !!s.user || !(s.gen || s.auto) || !!s.ifThen ||
    !!(s.items && s.items.length) ||
    (!!GEN_NAMES[s.type] && !genName(s.type, s.title));
  /* meme role dans la journee, quelle que soit la langue du titre */
  const sameRole = (a, b) => a.type === b.type && (
    a.type === 'prod' ? overlaps(a.start, a.end, b.start, b.end)
      : a.type === 'sleep' ? isWakeSlot(a) === isWakeSlot(b)
        : a.type === 'meal' ? isDinnerSlot(a) === isDinnerSlot(b)
          : a.type === 'travel' ? Math.abs(a.start - b.start) < 60
            : slotName(a.type, a.title) === slotName(b.type, b.title));

  /* Nombre de seances par semaine : une seance retiree, c'est une de moins.
     Sinon elle reviendrait un autre jour des que la semaine est refaite. */
  const sportDays = (w) => w.filter((l) => l.some((s) => s.type === 'sport')).length;
  function fewerSport() {
    if (D.config.sportMode === 'fixed' || !D.routine) return;
    D.config.sportCount = Math.min(parseInt(D.config.sportCount, 10) || 0,
      sportDays(D.routine));
  }

  /* Semaine ecrite par une version d'avant la v1.8.0 : a la mise a jour, le
     planning qu'on voit ne change pas. Avant, « Refaire ma semaine » etait
     le seul moment ou les propositions revenaient ; maintenant la semaine
     suit chaque changement de la journee type. On note donc ce qui est a
     l'eleve :
     1. ses creneaux (titre, contenu...) ne sont jamais refaits ;
     2. sport a heures fixes : un « Sport » deplace a la main donne son heure
        a la journee type. Un « Sport » propose reste a une ancienne heure
        prend celle de la journee type, si la place est libre ;
     3. une proposition retiree ne revient pas toute seule. La journee type,
        elle, n'est pas touchee : changer un loisir ou le sport la-bas la
        fait revenir. */
  function adoptWeek() {
    D.wk = 1;
    if (!D.routine) return;
    D.routine.forEach((list) => list.forEach((s) => {
      if (!isMine(s)) return;
      s.user = true;
      delete s.gen;
      if (s.items && s.items.length) delete s.auto;
    }));
    if (D.config.sportMode === 'fixed') D.routine.forEach(adoptSport);
    const now = Date.now();
    const full = generateRoutine(D.config, D.timetable ? D.timetable.classes : [],
      D.routine.map((l) => l.filter((s) => s.user)), {});
    full.forEach((list, d) => list.forEach((s) => {
      if (s.user || D.routine[d].some((x) => sameRole(x, s))) return;
      D.removed[genKey(d, s)] = now;
    }));
    if (sportDays(D.routine) < sportDays(full)) fewerSport();
  }
  function adoptSport(list, d) {
    const fs = D.config.fixedSport[d];
    const mine = list.filter(isPlainSport);
    if (!fs || mine.length !== 1) return;
    const s = mine[0];
    if (s.user) {
      fs.enabled = true;
      fs.start = toHHMM(s.start);
      fs.duration = Math.max(15, s.end - s.start);
      delete s.user;
      s.gen = true;
      return;
    }
    if (!fs.enabled) return;
    const st = toMin(fs.start);
    const en = st + (parseInt(fs.duration, 10) || 60);
    if (s.start === st && s.end === en) return;
    const idea = (x) => x.auto && !x.user;
    if (!isFree(list.filter((x) => x !== s && !idea(x)).concat(classesOfDow(d)),
      st, en)) return;
    s.start = st;
    s.end = en;
    D.routine[d] = list.filter((x) => !(idea(x) &&
      overlaps(x.start, x.end, st, en))).sort(byStart);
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
    regenWeek(D, fresh);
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
      pushPlan();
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

  /* tous les creneaux d'une date : cours + routine + ajouts ponctuels.
     raw : sans tenir compte des revisions (voir makeRoom) */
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
    /* controle pendant un cours de la matiere : le cours l'annonce */
    if (D.exams.length) {
      examsOn(k).forEach((e) => {
        const c = e.start == null ? null : out.find((s) => s.type === 'school' &&
          !s.exam && overlaps(s.start, s.end, e.start, e.end) &&
          sameSubject(s.title, e.subject));
        if (c) c.exam = e;
      });
    }
    return (raw ? out : makeRoom(out, k)).sort(byStart);
  }

  const tasksOn = (date) => D.agenda[dkey(date)] || [];

  /* plage de concentration proposee par l'app, ou rien n'est encore ecrit */
  function isOpenBlock(s) {
    return s.type === 'prod' && !!s.auto && !(s.items && s.items.length);
  }
  function taskEnd(x) {
    return x.end != null && x.end > x.start ? x.end : x.start + 30;
  }
  /* Une revision (4c) prend la place de la plage de concentration vide ou
     elle tombe : la plage garde ce qui reste (30 min au moins), sinon elle
     disparait ce jour-la. Un seul rappel, pas deux a la meme heure. */
  function makeRoom(list, k) {
    const rv = (D.agenda[k] || []).filter((x) => x.start != null && !x.struck && exIdOf(x))
      .sort(byStart);
    if (!rv.length) return list;
    return list.filter((s) => {
      if (!isOpenBlock(s)) return true;
      const hit = rv.filter((x) => overlaps(x.start, taskEnd(x), s.start, s.end));
      if (!hit.length) return true;
      const left = freeIn(s.start, s.end, hit.map((x) => ({ start: x.start, end: taskEnd(x) })))
        .filter((g) => g[1] - g[0] >= 30)
        .sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]) || a[0] - b[0])[0];
      if (!left) return false;
      s.start = left[0];
      s.end = left[1];
      return true;
    });
  }

  /* tout ce qui a une heure ce jour-la, pour la frise : les creneaux, les
     taches a heure fixe et les controles qui ne tombent pas sur un cours */
  function timelineOn(date) {
    const k = dkey(date);
    const out = slotsOn(date);
    tasksOn(date).forEach((x) => {
      if (x.start == null || x.struck) return;
      const ev = {
        id: 't:' + x.id, src: 'task', task: x, title: x.title,
        type: TYPE_COL[x.cat] ? x.cat : 'task', color: taskCol(x),
        start: x.start, end: taskEnd(x), ifThen: ''
      };
      /* la revision remplace une plage qui avait un « Si… alors… » */
      if (exIdOf(x)) {
        const b = slotsOn(date, true).find((s) => isOpenBlock(s) && s.ifThen &&
          overlaps(s.start, s.end, ev.start, ev.end));
        if (b && !out.some((s) => s.id === b.id)) ev.ifThen = b.ifThen;
      }
      out.push(ev);
    });
    examsOn(k).forEach((e) => {
      if (e.start == null || out.some((s) => s.exam === e)) return;
      out.push({
        id: 'x:' + e.id, src: 'exam', exam: e, type: 'school', title: exName(e),
        color: exCol(e), start: e.start, end: e.end, room: '', ifThen: ''
      });
    });
    return out.sort(byStart);
  }

  function unitsOf(s) {
    if (!TICK[s.type]) return [];
    if (s.items && s.items.length) return s.items.map((_, i) => s.id + '#' + i);
    return [s.id];
  }
  const isDone = (k, u) => !!(D.done[k] && D.done[k][u]);
  function setDone(k, u, on) {
    if (on) {
      if (!D.done[k]) D.done[k] = {};
      D.done[k][u] = true;
      setTimeout(() => document.dispatchEvent(new CustomEvent('justdo:action',
        { detail: { kind: 'plan', date: k } })), 0);
    } else if (D.done[k]) {
      delete D.done[k][u];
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
     4b. LISTE : une to-do list pour ceux qui ne veulent pas de planning
     heure par heure. Memes taches que le Planifier (D.agenda), plus
     D.someday (« plus tard », sans date).
     ===================================================================== */
  const TOP_MAX = 3;
  const ICO_STAR = svg('<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8' +
    '-4.2-4.1 5.8-.8z"/>');

  /* Une tache sans heure, ni faite ni barree, d'un jour passe passe a
     aujourd'hui (« reportee »). Les taches a heure fixe et les taches
     repetees chaque jour restent ou elles sont. Une revision manquee passe
     toujours a aujourd'hui, jusqu'a la veille du controle. */
  /* une tache pas faite passe-t-elle au jour k ? Une revision : seulement
     avant le controle, et si ce jour-la n'en a pas deja une pour lui */
  function carries(x, k) {
    if (x.done || x.struck || x.rep) return false;
    const e = exOf(x);
    if (!e) return x.start == null;
    return e.date > k && !(D.agenda[k] || []).some((y) => y !== x && !y.done &&
      !y.struck && exIdOf(y) === e.id);
  }
  function carryOver() {
    const tk = todayKey();
    const lim = dkey(addD(day0(), -30));
    let moved = 0;
    Object.keys(D.agenda).forEach((k) => {
      if (k >= tk || k < lim) return;
      const keep = [];
      D.agenda[k].forEach((x) => {
        if (carries(x, tk)) {
          x.start = null;
          x.end = null;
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
    const col = taskCol(x);
    const meta = [];
    if (x.start != null) {
      meta.push(ICO.clock + toHHMM(x.start) +
        (x.end != null && x.end > x.start ? ' – ' + toHHMM(x.end) : ''));
    }
    if (opt && opt.date) meta.push(esc(cap(fmtShort(fromKey(k)))));
    if (x.late && !x.done) meta.push('<i class="pl-late">' + esc(lateTxt(x.late)) + '</i>');
    const sd = k === 'someday';
    return '<li class="pl-task pl-li' + (x.done ? ' is-done' : '') +
      (x.struck ? ' is-struck' : '') + (x.top ? ' is-top' : '') +
      '" style="--c:' + col + '">' +
      '<button type="button" class="pl-chk" data-act="lTick" data-k="' + k +
      '" data-id="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" aria-label="' +
      t('Fait', 'Done') + '">' + ICO.check + '</button>' +
      '<button type="button" class="pl-task-main" data-act="' + (sd ? 'sdEdit' : 'taskEdit') +
      '" data-k="' + k + '" data-id="' + esc(x.id) + '"><span class="pl-task-t">' +
      esc(x.title) + '</span>' + exBadge(x, k) + (meta.length
        ? '<span class="pl-task-h">' + meta.join(' · ') + '</span>' : '') + '</button>' +
      (today && !x.done && !x.struck
        ? focusBtn(x.title, col, x.end != null && x.start != null ? x.end - x.start : 0,
          k + '|' + x.id) : '') +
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

  function listHtml() {
    carryOver();
    const tk = todayKey();
    const tm = dkey(addD(day0(), 1));
    const today = D.agenda[tk] || [];
    const tops = sortList(today.filter((x) => x.top && !x.struck));
    const rest = sortList(today.filter((x) => !(x.top && !x.struck)));
    const tomorrow = sortList(D.agenda[tm] || []);
    const later = [];
    const lim = dkey(addD(day0(), 90));
    Object.keys(D.agenda).sort().forEach((k) => {
      if (k <= tm || k > lim) return;
      D.agenda[k].forEach((x) => { if (!x.done && !x.struck) later.push([k, x]); });
    });
    const counted = today.filter((x) => !x.struck);
    const nDone = counted.filter((x) => x.done).length;
    const pct = counted.length ? Math.round(nDone / counted.length * 100) : 0;
    const where = ui.quick || 'today';
    const sec = (cls, title, count, body, empty) => '<section class="pl-todo pl-lsec ' +
      cls + '"><div class="pl-todo-head"><h4>' + title + '</h4>' +
      (count ? '<span class="pl-lcount">' + count + '</span>' : '') + '</div>' +
      (body ? '<ul class="pl-tasks">' + body + '</ul>'
        : '<p class="pl-empty">' + empty + '</p>') + '</section>';

    return headHtml(t('Tâches pour aujourd\'hui', 'Tasks for today'), '',
      modeSwitch() + '<div class="pl-ring" style="--p:' + pct + '" title="' +
      t('Faites aujourd\'hui', 'Done today') + '"><b>' + pct + '%</b></div>') +
      '<form class="pl-quick" data-form="quick" autocomplete="off">' +
      '<input class="pl-input pl-grow" name="q" maxlength="80" enterkeyhint="done" ' +
      'placeholder="' + esc(t('Ajouter une tâche…', 'Add a task…')) + '" aria-label="' +
      esc(t('Nouvelle tâche', 'New task')) + '">' +
      '<button type="submit" class="pl-btn pl-btn-primary pl-quick-go" aria-label="' +
      t('Ajouter', 'Add') + '">' + ICO.plus + '</button>' +
      '<div class="pl-quick-when" role="radiogroup">' +
      [['today', t("Aujourd'hui", 'Today')], ['tomorrow', t('Demain', 'Tomorrow')],
        ['later', t('Plus tard', 'Later')]].map((w) => '<button type="button" ' +
        'data-act="quickWhen" data-v="' + w[0] + '" role="radio" aria-checked="' +
        (where === w[0]) + '" class="' + (where === w[0] ? 'on' : '') + '">' + w[1] +
        '</button>').join('') + '</div></form>' + remBannerHtml() +
      sec('pl-ltop', ICO_STAR + t('Les 3 importantes', 'Top 3'),
        tops.length ? tops.length + '/' + TOP_MAX : '',
        tops.map((x) => listRow(x, tk)).join(''),
        t('Touche l\'étoile d\'une tâche d\'aujourd\'hui : ce que tu dois faire ' +
          'en premier.', 'Tap the star on one of today\'s tasks: what you must do first.')) +
      sec('pl-ltoday', t("Aujourd'hui", 'Today'),
        counted.length ? nDone + '/' + counted.length : '',
        rest.map((x) => listRow(x, tk)).join(''),
        tops.length ? t('Rien d\'autre pour aujourd\'hui.', 'Nothing else today.')
          : t('Rien pour aujourd\'hui. Écris ta première tâche au-dessus.',
            'Nothing today. Write your first task above.')) + examsHtml() +
      sec('pl-ltomorrow', t('Demain', 'Tomorrow'), '',
        tomorrow.map((x) => listRow(x, tm)).join(''),
        t('Rien de prévu.', 'Nothing planned.')) +
      sec('pl-llater', t('Plus tard', 'Later'), '',
        later.map((p) => listRow(p[1], p[0], { date: true })).join('') +
        D.someday.map((x) => listRow(x, 'someday')).join(''),
        t('Les idées et les choses sans date vont ici.',
          'Ideas and undated things go here.')) +
      '<p class="pl-fine pl-lnote">' + t('Une tâche sans heure non faite passe ' +
        'au lendemain.', 'An undone task without a time moves to the next day.') +
      '</p>' + '<div class="pl-export-row">' + remindBtn() +
      btn('export', t('Exporter ma journée', 'Export my day'), ICO.share, 'pl-btn-ghost') + '</div>';
  }

  function quickAdd(form) {
    const inp = form.elements.q;
    const title = inp.value.trim().slice(0, 80);
    if (!title) { inp.focus(); return; }
    const where = ui.quick || 'today';
    const x = { id: uid('tk'), title: title, cat: 'prod', done: false, struck: false };
    if (where === 'later') {
      D.someday.unshift(x);
    } else {
      const k = where === 'tomorrow' ? dkey(addD(day0(), 1)) : todayKey();
      x.start = null;
      x.end = null;
      (D.agenda[k] || (D.agenda[k] = [])).push(x);
    }
    save();
    vib(8);
    ui.focusQuick = true;
    render();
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
    render();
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
    render();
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
        done: n, total: items.length, items: examsOn(k).map(exItem).concat(items) };
    }
    const timed = [];
    const seen = {};
    slotsOn(date).forEach((s) => {
      if (s.gen && isWakeSlot(s)) return;
      if (s.exam) seen[s.exam.id] = true;
      const u = unitsOf(s);
      const sub = [];
      if (s.type !== 'school') sub.push(typeLabel(s.type));
      if (s.exam && s.exam.topic) sub.push(s.exam.topic);
      if (s.room) sub.push(s.room);
      if (s.items && s.items.length) sub.push(u.filter((x) => isDone(k, x)).length + '/' + u.length);
      timed.push({ start: s.start, time: toHHMM(s.start) + (s.end > s.start ? '–' + toHHMM(s.end) : ''),
        title: s.exam ? exName(s.exam) : s.title || typeLabel(s.type),
        sub: sub.join(' · '), color: colOf(s),
        done: u.length ? u.every((x) => isDone(k, x)) : null });
    });
    const loose = [];
    const exams = [];
    examsOn(k).filter((e) => !seen[e.id]).forEach((e) =>
      (e.start != null ? timed : exams).push(exItem(e)));
    tasksOn(date).forEach((x) => {
      if (x.struck) return;
      const it = { start: x.start, time: x.start != null ? toHHMM(x.start) : '',
        title: x.title, sub: exNote(x, k) ? cap(exNote(x, k)) : typeLabel('task'),
        color: exOf(x) ? taskCol(x) : colOf(Object.assign({ type: 'task' }, x)),
        done: !!x.done };
      (x.start != null ? timed : loose).push(it);
    });
    timed.sort((a, b) => a.start - b.start);
    const pr = progress(date);
    return { key: k, title: t('Ma journée', 'My day'), date: lab,
      done: pr.done, total: pr.total, items: exams.concat(timed, loose) };
  }
  function exItem(e) {
    return { start: e.start, time: e.start != null ? toHHMM(e.start) + '–' + toHHMM(e.end) : '',
      title: exName(e), sub: e.topic, color: exCol(e), done: null };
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
    if (sc === 'board' || sc === 'start') {
      h = h.replace('<div class="pl-head-act">', '<div class="pl-head-act">' + modeSwitch());
    }
    r.innerHTML = '<div class="pl-wrap pl-sc-' + sc + '">' + h + '</div>';
    if (sc === 'list' && ui.focusQuick) {
      ui.focusQuick = false;
      const q = r.querySelector('.pl-quick input');
      if (q) q.focus({ preventScroll: true });
    }
    if (sc === 'rhythm') bindRhythm(r);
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
      '<p>' + t("Prends-le en photo : l'app repère tes cours. Tu vérifies, " +
        "et c'est parti.", 'Snap a photo: the app finds your classes. ' +
        'You check them, and you are set.') + '</p>' +
      '<div class="pl-hero-acts">' +
      '<label class="pl-shoot"><span class="pl-shoot-ico">' + ICO.cam +
      '</span><span class="pl-shoot-txt"><b>' +
      t('Prendre mon emploi du temps en photo', 'Snap my timetable') +
      '</b><small>' + t("L'app repère tes cours toute seule",
        'The app finds your classes by itself') + '</small></span>' +
      '<input type="file" accept="image/*" capture="environment" ' +
      'data-in="photo" hidden></label>' +
      '<p class="pl-or">' + t('ou', 'or') + '</p>' +
      '<label class="pl-big">' + ICO.img + '<span><b>' +
      t('Importer une image', 'Import an image') + '</b><small>' +
      t('Capture, PDF converti...', 'Screenshot, scan...') + '</small></span>' +
      '<input type="file" accept="image/*" data-in="photo" hidden></label>' +
      '<label class="pl-big">' + ICO.file + '<span><b>' +
      t('Fichier .ics', '.ics file') + '</b><small>' +
      t('Export Pronote / ENT', 'School calendar export') + '</small></span>' +
      '<input type="file" accept=".ics,text/calendar" data-in="ics" hidden>' +
      '</label>' +
      '<button type="button" class="pl-big" data-act="manual">' + ICO.pen +
      '<span><b>' + t('Saisir à la main', 'Enter by hand') + '</b><small>' +
      t('2 minutes', '2 minutes') + '</small></span></button>' +
      '</div>' +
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

  /* ---------- Verification / edition de l'emploi du temps ---------- */
  function reviewHtml() {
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

    return headHtml(t('Ta journée type', 'Your typical day'),
      t("Quelques réglages, et l'app construit ta semaine autour de tes cours.",
        'A few settings, and the app builds your week around your classes.'),
      (hasRoutine() ? btn('back', t('Retour', 'Back'), '', '') : '') +
      (hasRoutine()
        ? btn('generate', t('Refaire ma semaine', 'Rebuild my week'), ICO.spark,
          'pl-btn-primary')
        : btn('generate', t('Créer ma semaine', 'Build my week'), ICO.spark,
          'pl-btn-primary'))) +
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

  function boardHtml() {
    const today = day0();
    const pr = progress(today);
    const pct = pr.total ? Math.round(pr.done / pr.total * 100) : 0;
    const vi = ['day', 'week', 'month'].indexOf(D.view);
    const pill = '<div class="pl-pill-prog" title="' +
      t('Validés aujourd\'hui', 'Done today') + '"><i style="--p:' + pct +
      '"></i><span><b>' + pr.done + '/' + pr.total + '</b> ' +
      t("aujourd'hui", 'today') + '</span></div>';
    return headHtml(t('Planifier la discipline', 'Plan your discipline'), '',
      (D.view === 'day' ? '' : pill) + remindBtn() + tutoBtn()) +
      '<div class="pl-bar">' +
      '<div class="pl-seg3" style="--i:' + vi + '" role="tablist">' +
      '<i class="pl-seg3-ind" aria-hidden="true"></i>' +
      ['day', 'week', 'month'].map((v, i) => '<button type="button" ' +
        'role="tab" data-act="view" data-v="' + v + '" aria-selected="' +
        (i === vi) + '" class="' + (i === vi ? 'on' : '') + '">' +
        [t('Jour', 'Day'), t('Semaine', 'Week'), t('Mois', 'Month')][i] +
        '</button>').join('') + '</div>' +
      '<div class="pl-nav"><button type="button" class="pl-icon-btn" ' +
      'data-act="prev" aria-label="' + t('Précédent', 'Previous') + '">' +
      ICO.left + '</button><span class="pl-nav-lab">' + esc(navLabel()) +
      '</span><button type="button" class="pl-icon-btn" data-act="next" ' +
      'aria-label="' + t('Suivant', 'Next') + '">' + ICO.right + '</button>' +
      (isCurrentPeriod() ? '' : '<button type="button" class="pl-today" ' +
        'data-act="today">' + t("Aujourd'hui", 'Today') + '</button>') +
      '</div></div>' +
      '<div class="pl-view pl-in-' + ui.dir + '" data-noswipe>' +
      (D.view === 'week' ? weekHtml() : D.view === 'month' ? monthHtml() :
        dayHtml()) + '</div>' +
      '<div class="pl-tools">' +
      btn('addTask', t('Ajouter une tâche', 'Add a task'), ICO.plus, 'pl-btn-primary') +
      btn('exAdd', t('Ajouter un contrôle', 'Add a test'), ICO_EXAM, 'pl-btn-gold') +
      btn('export', t('Exporter ma journée', 'Export my day'), ICO.share, 'pl-btn-ghost') +
      '<p class="pl-tools-lab">' + t('Réglages', 'Settings') + '</p>' +
      btn('rhythm', t('Ma journée type', 'My typical day'), ICO.tune, 'pl-btn-ghost') +
      btn('editTT', t('Emploi du temps', 'Timetable'), ICO.cal, 'pl-btn-ghost') +
      '<label class="pl-btn pl-btn-ghost" title="' + t('Prendre mon emploi du ' +
        'temps en photo', 'Snap my timetable') + '">' + ICO.cam + '<span>' +
      t('Photo EDT', 'Snap timetable') + '</span><input type="file" ' +
      'accept="image/*" capture="environment" data-in="photo" hidden></label>' +
      btn('ics', t('Ajouter à mon agenda', 'Add to my calendar'), ICO.calAdd,
        'pl-btn-ghost') +
      btn('repropose', t('Re-proposer les plages', 'Re-suggest blocks'),
        ICO.spark, 'pl-btn-ghost') +
      '</div>';
  }

  /* ---------- Vue Jour : frise du reveil au coucher ---------- */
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
  function focusBtn(title, color, mins, ref) {
    if (typeof window.pomoFocus !== 'function') return '';
    return '<button type="button" class="pl-focus" data-act="focus" ' +
      (ref ? 'data-ref="' + esc(ref) + '" ' : '') +
      'data-title="' + esc(title) + '" data-c="' + esc(color) + '" ' +
      'data-m="' + (mins || 0) + '" aria-label="' +
      t('Lancer un Pomodoro : ', 'Start a Pomodoro: ') + esc(title) + '">' +
      ICO.play + '<span>Focus</span></button>';
  }

  function taskRow(x, k) {
    return '<li class="pl-task' + (x.done ? ' is-done' : '') +
      (x.struck ? ' is-struck' : '') + '" style="--c:' + taskCol(x) + '">' +
      '<button type="button" class="pl-chk" data-act="taskDone" data-k="' + k +
      '" data-id="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" ' +
      'aria-label="' + t('Fait', 'Done') + '">' + ICO.check + '</button>' +
      '<button type="button" class="pl-task-main" data-act="taskEdit" data-k="' +
      k + '" data-id="' + esc(x.id) + '"><span class="pl-task-t">' +
      esc(x.title) + '</span>' + exBadge(x, k) + (x.start != null
        ? '<span class="pl-task-h">' + ICO.clock + toHHMM(x.start) +
          (x.end != null && x.end > x.start ? ' – ' + toHHMM(x.end) : '') +
          '</span>' : '') + '</button>' +
      (k === todayKey() && !x.done && !x.struck &&
        !(x.end != null && x.end <= nowMin())
        ? focusBtn(x.title, taskCol(x),
          x.end != null && x.start != null ? x.end - x.start : 0, k + '|' + x.id)
        : '') +
      '<button type="button" class="pl-icon-btn pl-strike" data-act="taskStrike" ' +
      'data-k="' + k + '" data-id="' + esc(x.id) + '" aria-pressed="' +
      !!x.struck + '" aria-label="' + t('Barrer', 'Strike out') + '" title="' +
      t('Barrer (abandonné)', 'Strike out (dropped)') + '">' + ICO.strike +
      '</button></li>';
  }

  function slotRow(s, k, state) {
    const units = unitsOf(s);
    const done = units.length && units.every((u) => isDone(k, u));
    const dur = Math.max(0, s.end - s.start);
    const future = state.future;
    const tick = units.length && !(s.items && s.items.length)
      ? '<button type="button" class="pl-chk" data-act="tick" data-k="' + k +
        '" data-u="' + esc(units[0]) + '" aria-pressed="' + !!done + '"' +
        (future ? ' disabled' : '') + ' aria-label="' + t('Fait', 'Done') +
        '">' + ICO.check + '</button>'
      : '';
    const items = s.items && s.items.length
      ? '<ul class="pl-items">' + s.items.map((it, i) => {
        const u = s.id + '#' + i;
        const on = isDone(k, u);
        return '<li class="' + (on ? 'is-done' : '') + '"><button type="button" ' +
          'class="pl-chk sm" data-act="tick" data-k="' + k + '" data-u="' +
          esc(u) + '" aria-pressed="' + on + '"' + (future ? ' disabled' : '') +
          '>' + ICO.check + '</button><span>' + esc(it) + '</span></li>';
      }).join('') + '</ul>'
      : '';
    const sub = [];
    if (s.type !== 'school') sub.push(typeLabel(s.type));
    if (s.room) sub.push(esc(s.room));
    if (s.type !== 'sleep' || s.start !== s.end) {
      if (dur && s.type !== 'sleep') sub.push(fmtDur(dur));
    }
    if (s.week) sub.push(t('Sem. ', 'Wk ') + s.week);
    if (s.src === 'once') sub.push(t('ce jour', 'this day'));
    if (s.auto && !(s.items && s.items.length)) {
      sub.push(t('touche pour écrire tes tâches', 'tap to add your tasks'));
    }
    const isBed = s.gen && isBedSlot(s) && s.end - s.start === 60;
    return '<li class="pl-ev t-' + s.type + (done ? ' is-done' : '') +
      (state.now ? ' is-now' : '') + (state.past ? ' is-past' : '') +
      (s.type === 'school' ? ' is-class' : '') + (s.exam ? ' is-exam' : '') +
      '" style="--c:' + colOf(s) +
      '" data-s="' + s.start + '" data-e="' + (isBed ? s.start : s.end) + '"' +
      (state.now ? ' data-now' : '') + '>' +
      '<div class="pl-ev-time"><b>' + toHHMM(s.start) + '</b>' +
      (isBed ? '' : '<span>' + toHHMM(s.end) + '</span>') + '</div>' +
      '<div class="pl-ev-card"><button type="button" class="pl-ev-main" ' +
      'data-act="slot" data-k="' + k + '" data-id="' + esc(s.id) + '">' +
      (state.now ? '<span class="pl-ev-badge"><i class="pl-live" ' +
        'aria-hidden="true"></i>' + t('Maintenant', 'Now') + '</span>' : '') +
      '<span class="pl-ev-title">' + esc(s.title || typeLabel(s.type)) +
      '</span>' + (s.exam ? '<span class="pl-ev-ex">' + ICO_EXAM + esc(exKind(s.exam) +
        (s.exam.topic ? ' · ' + s.exam.topic : '')) + '</span>' : '') +
      '<span class="pl-ev-sub">' + sub.join(' · ') + '</span>' +
      (s.ifThen ? '<span class="pl-ev-if"><b>' + t('Si… alors…', 'If… then…') + '</b> ' +
        esc(s.ifThen) + '</span>'
        : ((s.type === 'prod' || s.type === 'task' || s.type === 'school') && !state.past
          ? '<span class="pl-ev-if add">+ ' + t('Ajouter un « Si… alors… »', 'Add an "If… then…"') +
            '</span>' : '')) +
      '</button>' + tick +
      ((s.type === 'prod' || s.type === 'task') && !done && !state.past &&
        k === todayKey()
        ? focusBtn(focusTitleOf(s, k), colOf(s), dur) : '') + items +
      (state.now ? '<div class="pl-ev-now" aria-hidden="true"><i style="' +
        'transform:scaleX(' + state.ratio.toFixed(3) + ')"></i></div>' : '') +
      '</div></li>';
  }

  /* tache a heure fixe, ou controle hors des cours, a sa place dans la frise */
  function eventRow(s, k, state) {
    const x = s.task;
    const done = !!(x && x.done);
    const note = x ? exNote(x, k) : '';
    const sub = [note ? cap(note) : x ? t('Tâche', 'Task') : s.exam.topic,
      fmtDur(s.end - s.start)].filter(Boolean);
    return '<li class="pl-ev t-' + s.type + (x ? ' is-task' : ' is-class is-exam') +
      (done ? ' is-done' : '') + (state.now ? ' is-now' : '') +
      (state.past ? ' is-past' : '') + '" style="--c:' + s.color + '" data-s="' +
      s.start + '" data-e="' + s.end + '"' + (state.now ? ' data-now' : '') + '>' +
      '<div class="pl-ev-time"><b>' + toHHMM(s.start) + '</b><span>' + toHHMM(s.end) +
      '</span></div><div class="pl-ev-card"><button type="button" class="pl-ev-main" ' +
      'data-act="' + (x ? 'taskEdit' : 'exEdit') + '" data-k="' + k + '" data-id="' +
      esc(x ? x.id : s.exam.id) + '">' + (state.now ? '<span class="pl-ev-badge"><i ' +
        'class="pl-live" aria-hidden="true"></i>' + t('Maintenant', 'Now') + '</span>' : '') +
      '<span class="pl-ev-title">' + esc(s.title) + '</span><span class="pl-ev-sub">' +
      esc(sub.join(' · ')) + '</span>' + (s.ifThen ? '<span class="pl-ev-if"><b>' +
        t('Si… alors…', 'If… then…') + '</b> ' + esc(s.ifThen) + '</span>' : '') +
      '</button>' + (x ? '<button type="button" class="pl-chk" data-act="taskDone" ' +
        'data-k="' + k + '" data-id="' + esc(x.id) + '" aria-pressed="' + done +
        '" aria-label="' + t('Fait', 'Done') + '">' + ICO.check + '</button>' : '') +
      (x && !done && !state.past && k === todayKey() && s.type !== 'sport'
        ? focusBtn(x.title, s.color, s.end - s.start, k + '|' + x.id) : '') +
      (state.now ? '<div class="pl-ev-now" aria-hidden="true"><i style="' +
        'transform:scaleX(' + state.ratio.toFixed(3) + ')"></i></div>' : '') +
      '</div></li>';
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
    if (!slots.length) return null;
    const cur = slots.filter((s) => nm >= s.start && nm < s.end)
      .sort((a, b) => (a.end - a.start) - (b.end - b.start))[0];
    if (cur) return { kind: 'slot', s: cur };
    const next = slots.find((s) => s.start > nm) || null;
    if (nm < slots[0].start) return { kind: 'before', next: next };
    if (!next) return { kind: 'after', next: null };
    return { kind: 'free', next: next };
  }

  function nowText(m, nm) {
    if (!m) return { lab: '', title: '', sub: '', p: 0 };
    if (m.kind === 'slot') {
      const s = m.s;
      const left = s.end - nm;
      return {
        lab: t('En ce moment', 'Right now'),
        title: s.title || typeLabel(s.type),
        sub: (s.room ? s.room + ' · ' : '') + t('encore ', '') + fmtDur(left) +
          t('', ' left') + ' · ' + t("jusqu'à ", 'until ') + toHHMM(s.end),
        p: Math.round((nm - s.start) / Math.max(1, s.end - s.start) * 100)
      };
    }
    if (m.kind === 'free') {
      return {
        lab: t('En ce moment', 'Right now'),
        title: t('Temps libre', 'Free time'),
        sub: t('Ensuite : ', 'Next: ') + (m.next.title || typeLabel(m.next.type)) +
          t(' à ', ' at ') + toHHMM(m.next.start) + ' · ' + t('dans ', 'in ') +
          fmtDur(m.next.start - nm),
        p: 0
      };
    }
    if (m.kind === 'before') {
      return {
        lab: t('Ta journée commence', 'Your day starts'),
        title: t('Avant ton réveil', 'Before you wake up'),
        sub: (m.next ? (m.next.title || typeLabel(m.next.type)) + t(' à ', ' at ') +
          toHHMM(m.next.start) : ''),
        p: 0
      };
    }
    return {
      lab: t('Journée terminée', 'Day done'),
      title: t('Repos', 'Rest'),
      sub: t('Demain se prépare ce soir.', 'Tomorrow starts tonight.'),
      p: 100
    };
  }

  function nowBarHtml(m, nm) {
    const x = nowText(m, nm);
    return '<button type="button" class="pl-nowbar k-' + m.kind + '" ' +
      'data-act="goNow" style="--c:' + (m.kind === 'slot' ? colOf(m.s) : '#9aa4ff') +
      '"><span class="pl-nowbar-ring" style="--p:' + x.p + '"><b class="pl-nowbar-clock">' +
      toHHMM(nm) + '</b></span><span class="pl-nowbar-txt"><small>' +
      '<i class="pl-live" aria-hidden="true"></i>' + esc(x.lab) + '</small><b>' +
      esc(x.title) + '</b><span class="pl-nowbar-sub">' + esc(x.sub) +
      '</span></span>' + ICO.right + '</button>';
  }

  /* creneau de travail en cours : bouton « Lancer un Pomodoro » dessous */
  function nowBlockHtml(m, nm) {
    if (m.kind !== 'slot' || !isFocus(m.s)) return nowBarHtml(m, nm);
    const x = m.s.task;
    if (x && x.done) return nowBarHtml(m, nm);
    const on = typeof window.pomoFocusOn === 'function' && window.pomoFocusOn();
    /* tache : le Pomodoro porte son nom et la coche a la fin */
    return '<div class="pl-nowgrp">' + nowBarHtml(m, nm) + pomoBtnHtml('pl-nowpomo', x && !on
      ? 'data-act="focus" data-ref="' + esc(todayKey() + '|' + x.id) + '" data-title="' +
        esc(x.title) + '" data-c="' + m.s.color + '" data-m="' + (m.s.end - m.s.start) + '"'
      : '') + '</div>';
  }

  const nowLine = (nm) => '<li class="pl-nowline" aria-hidden="true">' +
    '<span class="pl-nowline-t">' + toHHMM(nm) + '</span><i></i></li>';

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
    const evs = timelineOn(date);
    const tasks = tasksOn(date);
    const pr = progress(date, slots);
    const nm = isToday ? nowMin() : -1;
    const mom = isToday ? currentMoment(evs, nm) : null;
    let lineDone = !mom || mom.kind === 'slot';
    /* trous libres : entre la fin d'un creneau et le debut du suivant */
    let list = '';
    let cursor = null;
    evs.forEach((s) => {
      if (!lineDone && s.start > nm) { list += nowLine(nm); lineDone = true; }
      if (cursor != null && s.start - cursor >= 30) {
        list += '<li class="pl-gap"><button type="button" data-act="addAt" ' +
          'data-k="' + k + '" data-s="' + cursor + '" data-e="' + s.start + '">' +
          '<span>' + t('Libre', 'Free') + ' · ' + fmtDur(s.start - cursor) +
          '</span>' + ICO.plus + '</button></li>';
      }
      const now = !!(mom && mom.kind === 'slot' && mom.s === s);
      const past = (k < tk) || (isToday && nm >= s.end);
      list += (s.src === 'task' || s.src === 'exam' ? eventRow : slotRow)(s, k, {
        now: now, past: past, future: future,
        ratio: now ? (nm - s.start) / Math.max(1, s.end - s.start) : 0
      });
      cursor = cursor == null ? s.end : Math.max(cursor, s.end);
    });
    if (!lineDone) list += nowLine(nm);

    const pct = pr.total ? Math.round(pr.done / pr.total * 100) : 0;
    const timed = tasks.filter((x) => x.start != null)
      .sort((a, b) => a.start - b.start);
    const untimed = tasks.filter((x) => x.start == null);
    const all = timed.concat(untimed);
    const nClass = slots.filter((s) => s.type === 'school').length;
    const hol = holidayOf(k);

    return '<div class="pl-day">' + holiAskHtml() + (hol ? holiBanner(hol, k) : '') +
      '<div class="pl-day-head"><div>' + (isToday ? ''
        : '<span class="pl-day-kicker">' + (future ? t('À venir', 'Upcoming')
          : t('Passé', 'Past')) + '</span>') + '<h3>' + esc(cap(fmtLong(date))) +
      '</h3><p>' + (nClass ? nClass + ' ' + t('cours', nClass > 1 ? 'classes'
        : 'class') : hol ? t('Vacances', 'Holidays') : t('Pas de cours',
        'No classes')) + ' · ' + all.length +
      ' ' + (all.length > 1 ? t('tâches', 'tasks') : t('tâche', 'task')) +
      '</p></div><div class="pl-ring" style="--p:' + pct + '"><b>' + pct +
      '%</b></div></div>' +
      (mom ? nowBlockHtml(mom, nm) : '') + (isToday ? remBannerHtml() : examsHtml(k)) +
      '<section class="pl-todo"><div class="pl-todo-head"><h4>' +
      t('À faire ce jour', 'To do this day') + '</h4>' +
      '<button type="button" class="pl-mini" data-act="addTask" data-k="' + k +
      '">' + ICO.plus + '<span>' + t('Ajouter', 'Add') + '</span></button></div>' +
      (all.length ? '<ul class="pl-tasks">' + all.map((x) => taskRow(x, k))
        .join('') + '</ul>'
        : '<p class="pl-empty">' + t('Rien de prévu. Programme une tâche, ' +
          'un devoir ou une révision pour ce jour.', 'Nothing planned. Add a ' +
          'task, homework or study session for this day.') + '</p>') +
      '</section>' + (isToday ? examsHtml() : '') +
      (evs.length ? '<ol class="pl-tl">' + list + '</ol>'
        : '<p class="pl-empty">' + t('Aucun créneau ce jour.', 'No slots this day.') +
          '</p>') + '</div>';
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
      const x = s.task;
      h += '<button type="button" class="pl-wev t-' + s.type +
        (x ? ' is-task' : '') + (x && x.done ? ' is-done' : '') +
        (s.exam ? ' is-exam' : '') +
        (on ? ' is-now' : '') + (isToday && nm >= s.end ? ' is-past' : '') +
        '" style="--c:' + colOf(s) + '" data-act="' + (x ? 'taskEdit'
        : s.src === 'exam' ? 'exEdit' : 'slot') + '" data-k="' + k +
        '" data-id="' + esc(x ? x.id : s.src === 'exam' ? s.exam.id : s.id) + '">' +
        '<span>' + toHHMM(s.start) +
        (on ? ' · ' + t('maintenant', 'now') : '') + '</span><b>' +
        esc(s.exam ? exName(s.exam) : s.title || typeLabel(s.type)) + '</b></button>';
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
    const slots = timelineOn(day0()).filter((s) => !(s.type === 'sleep' && s.gen));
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
      const slots = timelineOn(d).filter((s) => !(s.type === 'sleep' && s.gen));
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
        examsOn(k).map((e) => '<button type="button" class="pl-wexam" style="--c:' +
          exCol(e) + '" data-act="exEdit" data-id="' + esc(e.id) + '">' + ICO_EXAM +
          '<span>' + esc(exName(e)) + '</span></button>').join('') +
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
      const ex = examsOn(k);
      cells += '<button type="button" class="pl-mcell' + (inM ? '' : ' is-out') +
        (holidayOf(k) ? ' is-holi' : '') + (ex.length ? ' is-exam' : '') +
        (k === tk ? ' is-today' : '') + (k < tk ? ' is-past' : '') +
        '" data-act="openDay" data-k="' + k + '" aria-label="' +
        esc([fmtLong(d)].concat(ex.map(exName)).join(', ')) + '"><b>' + d.getDate() +
        '</b><span class="pl-dots">' + (ex.length ? '<i class="d-exam"></i>' : '') +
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
      D.agenda[k].forEach((x) => {
        if (!x.done && !x.struck) up.push([k, x.title, taskCol(x), 1]);
      });
    });
    examsUp().forEach((e) => {
      const d = fromKey(e.date);
      if (d.getMonth() !== month || d.getFullYear() !== c.getFullYear()) return;
      up.push([e.date, exName(e) + (e.topic ? ' · ' + e.topic : ''), exCol(e), 0]);
    });
    up.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[3] - b[3]));
    return '<div class="pl-month"><div class="pl-mhead">' +
      shortDays().map((n) => '<span>' + n + '</span>').join('') + '</div>' +
      '<div class="pl-mgrid">' + cells + '</div>' +
      '<div class="pl-legend">' + (holiOn() || D.config.holiCustom.length
        ? '<span><i class="d-holi"></i>' + t('Vacances', 'Holidays') + '</span>'
        : '') + (D.exams.length ? '<span><i class="d-exam"></i>' + t('Contrôle', 'Test') +
        '</span>' : '') + '<span><i class="d-cls"></i>' + t('Cours', 'Classes') +
      '</span><span><i class="d-todo"></i>' + t('À faire', 'To do') +
      '</span><span><i class="d-done"></i>' + t('Fait', 'Done') + '</span></div>' +
      '</div><section class="pl-todo pl-up"><div class="pl-todo-head"><h4>' +
      t('À venir ce mois-ci', 'Coming up this month') + '</h4></div>' +
      (up.length ? '<ul class="pl-tasks">' + up.slice(0, 30).map((p) =>
        '<li class="pl-task pl-uptask' + (p[3] ? '' : ' is-exam') + '" style="--c:' +
        p[2] + '"><button type="button" ' +
        'class="pl-task-main" data-act="openDay" data-k="' + p[0] + '">' +
        '<span class="pl-task-d">' + esc(fmtShort(fromKey(p[0]))) + '</span>' +
        '<span class="pl-task-t">' + esc(p[1]) + '</span></button></li>')
        .join('') + '</ul>'
        : '<p class="pl-empty">' + t('Aucune tâche programmée. Touche un jour ' +
          'pour en ajouter.', 'No tasks scheduled. Tap a day to add one.') +
          '</p>') + '</section>';
  }

  /* apres le rendu du tableau : faire defiler jusqu'au creneau en cours */
  function afterBoard(r) {
    ui.dir = 'u';
    if (D.view === 'day' && dkey(ui.cursor) === todayKey()) {
      if (ui.lastNowDay !== todayKey()) {
        ui.lastNowDay = todayKey();
        const now = r.querySelector('.pl-ev.is-now, .pl-nowline');
        if (now) {
          const b = now.getBoundingClientRect();
          if (b.top < 70 || b.bottom > window.innerHeight * .85) {
            requestAnimationFrame(() => scrollToNow(r));
          }
        }
      }
    }
    if (D.view === 'week') {
      const td = r.querySelector('.pl-wcol.is-today');
      const box = r.querySelector('.pl-week');
      if (td && box && box.scrollWidth > box.clientWidth) {
        box.scrollLeft = Math.max(0, td.offsetLeft - 8);
      }
    }
  }

  function scrollToNow(r) {
    const now = r.querySelector('.pl-ev.is-now, .pl-nowline');
    if (!now) return;
    const y = now.getBoundingClientRect().top + window.scrollY -
      window.innerHeight * .32;
    window.scrollTo({ top: Math.max(0, y), behavior: calm() ? 'auto' : 'smooth' });
  }

  /* toutes les 30 s : creneau en cours / passe sans tout redessiner */
  function tickNow() {
    const r = root();
    if (!r || r.classList.contains('hidden') || r.offsetParent === null) return;
    if (screenNow() !== 'board') return;
    if (D.view === 'week') { weekNowTick(r); return; }
    if (D.view !== 'day') return;
    if (dkey(ui.cursor) !== todayKey()) return;
    const nm = nowMin();
    const mom = currentMoment(timelineOn(ui.cursor), nm);
    const want = mom && mom.kind === 'slot' ? mom.s.start + '-' + mom.s.end : '';
    const el = r.querySelector('.pl-ev[data-now]');
    const have = el ? el.getAttribute('data-s') + '-' + el.getAttribute('data-e') : '';
    const bar = r.querySelector('.pl-nowbar');
    if (want !== have || !bar || (mom && !bar.classList.contains('k-' + mom.kind))) {
      render();
      return;
    }
    r.querySelectorAll('.pl-ev').forEach((ev) => {
      ev.classList.toggle('is-past', nm >= +ev.getAttribute('data-e'));
    });
    if (el) {
      const s = +el.getAttribute('data-s');
      const e = +el.getAttribute('data-e');
      const b = el.querySelector('.pl-ev-now i');
      if (b) b.style.transform = 'scaleX(' + ((nm - s) / Math.max(1, e - s)).toFixed(3) + ')';
    }
    const x = nowText(mom, nm);
    const q = (sel) => bar.querySelector(sel);
    q('.pl-nowbar-clock').textContent = toHHMM(nm);
    q('.pl-nowbar-sub').textContent = x.sub;
    q('.pl-nowbar-ring').style.setProperty('--p', x.p);
    const lt = r.querySelector('.pl-nowline-t');
    if (lt) lt.textContent = toHHMM(nm);
  }



  /* =====================================================================
     4c. CONTROLES ET EXAMENS
     L'eleve note la matiere et la date ; l'app place les revisions les jours
     d'avant. Elles sont dans l'agenda (id « rv_<controle>_<jours avant> ») :
     elles se cochent, se deplacent, previennent et se synchronisent comme
     les autres taches. Le lien avec le controle est dans leur id : une
     version plus ancienne de l'app ne le perd pas.
     ===================================================================== */
  const EX_OFFS = [21, 14, 7, 5, 3, 2, 1];
  const EX_DURS = [30, 45, 60, 90];
  const EX_SHOWN = 4;
  const ICO_EXAM = svg('<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.8V16' +
    'c0 1.2 2.6 2.5 5.5 2.5s5.5-1.3 5.5-2.5v-4.2M21.5 9.5V15"/>');

  /* ---------- Lecture ---------- */
  function exIdOf(x) {
    const m = /^rv_([a-z0-9]+)_\d+$/.exec((x && x.id) || '');
    return m ? 'ex_' + m[1] : '';
  }
  function exById(id) {
    return (id && D.exams.find((e) => e.id === id)) || null;
  }
  /* le controle que prepare cette tache ; null : tache ordinaire */
  function exOf(x) { return exById(exIdOf(x)); }
  function revId(e, n) { return 'rv_' + e.id.slice(3) + '_' + n; }
  function examsOn(k) { return D.exams.filter((e) => e.date === k); }
  function examsUp() {
    const tk = todayKey();
    return D.exams.filter((e) => e.date >= tk).sort((a, b) =>
      (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.start || 0) - (b.start || 0)));
  }
  function daysTo(a, b) { return Math.round((fromKey(b) - fromKey(a)) / 864e5); }
  /* revisions d'un controle, dans l'ordre : [[jour, tache]] */
  function revsOf(e) {
    const out = [];
    Object.keys(D.agenda).sort().forEach((k) => D.agenda[k].slice()
      .sort((a, b) => (a.start || 0) - (b.start || 0))
      .forEach((x) => { if (exIdOf(x) === e.id) out.push([k, x]); }));
    return out;
  }
  function revMissed(k, x) {
    const tk = todayKey();
    return !x.done && !x.struck && (k < tk || (k === tk && x.start != null &&
      D.mode !== 'list' && taskEnd(x) <= nowMin()));
  }

  /* mots d'une matiere, sans accents ni petits mots */
  const SMALL = /^(?:de|des|du|la|le|les|l|d|et|en|and|of|the|spe|specialite|opt|option|lv[abc123])$/;
  function wordsOf(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .split(/[^a-z0-9]+/).filter((w) => w && !SMALL.test(w));
  }
  /* 2 : meme matiere ; 1 : sans doute (« maths » et « Mathématiques »,
     « SVT » et « Sciences vie & terre ») ; 0 : non (« Enseignement moral »
     et « Enseignement scientifique ») */
  function sameSubject(a, b) {
    let x = wordsOf(a);
    let y = wordsOf(b);
    if (!x.length || !y.length) {
      return String(a).trim() && String(a).trim() === String(b).trim() ? 2 : 0;
    }
    if (x.join('') === y.join('')) return 2;
    if (x.length > y.length) [x, y] = [y, x];
    if (x.length === 1 && y.length > 1 && y.map((w) => w[0]).join('') === x[0]) return 1;
    const near = (v, w) => {
      const n = Math.min(4, v.length, w.length);
      return n >= 3 && v.slice(0, n) === w.slice(0, n);
    };
    return near(x[0], y[0]) && x.every((v) => y.some((w) => near(v, w))) ? 1 : 0;
  }
  /* son nom dans l'emploi du temps : le meme, sinon le plus proche (le plus
     present si plusieurs : « Maths » n'est pas « Maths expertes ») */
  function ttSubject(subject) {
    const min = {};
    let best = '';
    let top = 0;
    (D.timetable ? D.timetable.classes : []).forEach((c) => {
      const m = sameSubject(c.subject, subject);
      if (!m) return;
      min[c.subject] = (min[c.subject] || 0) + c.end - c.start;
      if (m * 1e5 + min[c.subject] <= top) return;
      top = m * 1e5 + min[c.subject];
      best = c.subject;
    });
    return best;
  }
  /* matieres proposees : celles de l'emploi du temps (les plus presentes
     d'abord), puis celles des autres controles */
  function subjectNames() {
    const all = [];
    const add = (name, min) => {
      const s = String(name || '').trim();
      const had = s && all.find((x) => sameSubject(x.name, s) === 2);
      if (had) had.min += min;
      else if (s) all.push({ name: s, min: min });
    };
    (D.timetable ? D.timetable.classes : []).forEach((c) => add(c.subject, c.end - c.start));
    D.exams.forEach((e) => add(e.subject, 0));
    return all.sort((a, b) => b.min - a.min).slice(0, 16).map((x) => x.name);
  }
  /* « ds de maths » devient « Maths », ecrit comme dans l'emploi du temps */
  function cleanSubject(v) {
    const s = String(v || '').trim().replace(/\s+/g, ' ').replace(
      /^(?:(?:contr[ôo]le|interro(?:gation)?|examen|[ée]valuation|test)\s+(?:de\s+|d['’]\s*)|dst?\s+(?:de\s+|d['’]\s*)?)(?=\S)/i, '');
    return (subjectNames().find((x) => sameSubject(x, s) === 2) || cap(s)).slice(0, 60);
  }
  /* cours de cette matiere ce jour-la */
  function classFor(subject, k) {
    const name = ttSubject(subject) || subject;
    return slotsOn(fromKey(k), true).find((s) => s.type === 'school' &&
      sameSubject(s.title, name) === 2) || null;
  }
  /* les prochains cours de la matiere : un controle tombe presque toujours
     pendant l'un d'eux */
  function nextClasses(subject, max) {
    const out = [];
    if (!hasTT() || !subject) return out;
    for (let i = 1; i <= 35 && out.length < max; i++) {
      const k = dkey(addD(day0(), i));
      const c = classFor(subject, k);
      if (c) out.push({ k: k, start: c.start });
    }
    return out;
  }

  /* ---------- Textes ---------- */
  function exCol(e) {
    const name = ttSubject(e.subject);
    const c = name && D.timetable.classes.find((x) => x.subject === name);
    return c ? c.color || subjectColor(name) : subjectColor(e.subject);
  }
  function taskCol(x) {
    const e = exOf(x);
    return e ? exCol(e) : TYPE_COL[x.cat] || TYPE_COL.task;
  }
  function exKind(e) {
    return e.kind === 'exam' ? t('Examen', 'Exam') : t('Contrôle', 'Test');
  }
  /* « Contrôle de Maths », « Contrôle d'Anglais », « Examen : Bac blanc » */
  function exName(e) {
    if (e.kind === 'exam') return t('Examen\u00a0: ', 'Exam: ') + e.subject;
    return isEN() ? e.subject + ' test' : 'Contrôle ' +
      (/^[aeiouhàâäéèêëîïôöûüœæ]/i.test(e.subject) ? 'd\'' : 'de ') + e.subject;
  }
  function revTitle(e) {
    return (t('Révision ', '') + e.subject + t('', ' revision') +
      (e.topic ? t('\u00a0: ', ': ') + e.topic : '')).slice(0, 80);
  }
  function inDays(n) {
    return n <= 0 ? t("aujourd'hui", 'today') : n === 1 ? t('demain', 'tomorrow')
      : t('dans ' + n + ' jours', 'in ' + n + ' days');
  }
  /* « J-3 », « Jour J » */
  function dMinus(n) { return n > 0 ? t('J-', 'D-') + n : t('Jour J', 'D-day'); }
  /* vu du jour de la revision (rappel, frise) : « contrôle dans 3 jours » */
  function exNote(x, k) {
    const e = exOf(x);
    const n = e ? daysTo(k, e.date) : -1;
    return n < 0 ? '' : exKind(e).toLowerCase() + ' ' + inDays(n);
  }
  function exBadge(x, k) {
    const e = exOf(x);
    const n = e && k !== 'someday' ? daysTo(k, e.date) : -1;
    return n < 0 ? '' : '<span class="pl-task-x" title="' + esc(exName(e) + ', ' +
      fmtLong(fromKey(e.date))) + '">' + dMinus(n) + '</span>';
  }
  /* « demain à 17:30 », « lun. 11 janvier » */
  function whenTxt(k, start) {
    const n = daysTo(todayKey(), k);
    /* la date ne se coupe pas en fin de ligne */
    return (n === 0 || n === 1 ? inDays(n) : fmtDay(k).replace(/ /g, '\u00a0')) +
      (start != null ? t(' à ', ' at ') + toHHMM(start) : '');
  }
  /* « Révisions 1/3 · prochaine : demain à 17:30 » */
  function exState(e) {
    const n = daysTo(todayKey(), e.date);
    const rv = revsOf(e).filter((p) => !p[1].struck);
    const miss = n > 0 ? rv.filter((p) => revMissed(p[0], p[1])).length : 0;
    const next = n > 0 ? rv.find((p) => !p[1].done && !revMissed(p[0], p[1])) : null;
    const done = rv.filter((p) => p[1].done).length;
    let txt = '';
    if (!rv.length) txt = n > 0 ? t('Aucune révision prévue', 'No session planned') : '';
    else {
      txt = t('Révisions ', 'Sessions ') + done + '/' + rv.length;
      if (miss) txt += ' · ' + miss + t(miss > 1 ? '\u00a0manquées' : '\u00a0manquée', '\u00a0missed');
      if (next) {
        txt += ' · ' + t('prochaine\u00a0: ', 'next: ') + whenTxt(next[0], next[1].start);
      }
    }
    return { n: n, rv: rv, miss: miss, text: txt };
  }

  /* ---------- Affichage ---------- */
  function exRow(e) {
    const st = exState(e);
    const n = st.n;
    const dots = st.rv.map((p) => '<i' + (p[1].done ? ' class="on"'
      : n > 0 && revMissed(p[0], p[1]) ? ' class="miss"' : '') + '></i>').join('');
    return '<li class="pl-ex' + (n >= 0 && n <= 3 ? ' is-soon' : '') +
      (n < 0 ? ' is-past' : '') + '" style="--c:' + exCol(e) + '">' +
      '<button type="button" class="pl-ex-main" data-act="exEdit" data-id="' +
      esc(e.id) + '"><span class="pl-ex-j">' + (n < 0 ? ICO.check : dMinus(n)) +
      '</span><span class="pl-ex-tx"><b>' + esc(e.subject) + (e.topic
        ? ' <em>' + esc(e.topic) + '</em>' : '') + '</b><small>' + exKind(e) + ' · ' +
      esc(whenTxt(e.date, e.start)) + '</small>' + (st.text
        ? '<span class="pl-ex-rv">' + (dots ? '<span class="pl-ex-dots" aria-hidden="true">' +
          dots + '</span>' : '') + esc(st.text) + '</span>' : '') + '</span></button>' +
      (st.miss ? '<button type="button" class="pl-mini pl-ex-redo" data-act="exRedo" ' +
        'data-id="' + esc(e.id) + '">' + t('Replacer', 'Reschedule') + '</button>' : '') +
      '</li>';
  }

  /* bloc « Contrôles et examens ». k (autre jour qu'aujourd'hui) : ceux de
     ce jour seulement, et rien s'il n'y en a pas */
  function examsHtml(k) {
    const day = !!k && k !== todayKey();
    const all = day ? examsOn(k) : examsUp();
    if (day && !all.length) return '';
    const list = day || ui.exAll ? all : all.slice(0, EX_SHOWN);
    return '<section class="pl-todo pl-exs"><div class="pl-todo-head"><h4>' + ICO_EXAM +
      t('Contrôles et examens', 'Tests and exams') + '</h4>' + (day ? ''
        : '<button type="button" class="pl-mini" data-act="exAdd">' + ICO.plus +
          '<span>' + t('Ajouter', 'Add') + '</span></button>') + '</div>' +
      (list.length ? '<ul class="pl-exl">' + list.map(exRow).join('') + '</ul>' +
        (list.length < all.length ? '<button type="button" class="pl-link" ' +
          'data-act="exAll">' + t('Tout voir', 'See all') + ' (' + all.length +
          ')</button>' : '')
        : '<p class="pl-empty">' + t('Note ton prochain contrôle : tes révisions se ' +
          'placent toutes seules les jours d\'avant.', 'Add your next test: your study ' +
          'sessions are placed by themselves on the days before.') + '</p>') +
      '</section>';
  }

  /* ---------- Trouver une place ---------- */
  /* moments libres entre deux heures : [[debut, fin]] */
  function freeIn(from, to, busy) {
    const out = [];
    let p = from;
    busy.slice().sort(byStart).forEach((b) => {
      if (b.end <= p || b.start >= to) return;
      if (b.start > p) out.push([p, b.start]);
      p = b.end;
    });
    if (to > p) out.push([p, to]);
    return out;
  }
  /* En mode Liste, une revision n'a pas d'heure : comme les autres taches,
     elle passe au lendemain tant qu'elle n'est pas faite. */
  function timedMode() { return D.mode !== 'list' && hasRoutine(); }
  function bedMin() {
    const w = toMin(D.config.wake);
    const s = toMin(D.config.sleep);
    return s <= w ? s + 1440 : s;
  }

  /* Ou placer une revision ce jour-la : dans une plage de concentration
     encore vide, sinon dans un trou libre, au plus pres du moment ideal
     (apres les cours ; 10 h s'il n'y en a pas). Jamais pendant un cours, le
     sport, un repas, un loisir ou une autre tache, ni dans la derniere heure
     avant le coucher. skip(x) : taches a ne pas compter (celles que l'on
     replace). null : pas de place. */
  function findPlace(date, dur, skip) {
    const k = dkey(date);
    let from = toMin(D.config.wake) + 30;
    const to = Math.min(bedMin() - 60, 1435);
    if (k === todayKey()) from = Math.max(from, Math.ceil((nowMin() + 10) / 5) * 5);
    const slots = slotsOn(date, true);
    const blocks = slots.filter(isOpenBlock);
    const work = tasksOn(date).filter((x) => x.start != null && !x.struck &&
      !(skip && skip(x))).map((x) => ({ start: x.start, end: taskEnd(x) }));
    const busy = slots.filter((s) => !isOpenBlock(s)).concat(work,
      examsOn(k).filter((e) => e.start != null));
    const cls = slots.filter((s) => s.type === 'school');
    const first = cls.length ? Math.min.apply(null, cls.map((s) => s.start)) : 0;
    const ideal = cls.length ? Math.max.apply(null, cls.map((s) => s.end)) +
      (parseInt(D.config.travel, 10) || 0) + 20 : 600;
    const lens = [dur].concat([45, 30].filter((n) => n < dur));
    for (let i = 0; i < lens.length; i++) {
      const len = lens[i];
      let best = null;
      const tryIn = (g, block) => {
        if (g[1] - g[0] < len || (!block && g[0] < first && g[1] <= first)) return;
        /* plage : a son debut ; trou libre : au plus pres du moment ideal */
        const s = block ? g[0] : Math.min(g[1] - len,
          Math.max(g[0], Math.ceil(ideal / 5) * 5));
        const cost = Math.abs(s - ideal) + (block ? 0 : 200) + (s < first ? 240 : 0) +
          (s >= 1260 ? 90 : 0) +
          (work.some((w) => overlaps(w.start - 10, w.end + 10, s, s + len)) ? 60 : 0);
        if (!best || cost < best.cost) best = { start: s, end: s + len, cost: cost };
      };
      blocks.forEach((b) => freeIn(Math.max(b.start, from), b.end, busy)
        .forEach((g) => tryIn(g, true)));
      freeIn(from, to, busy.concat(blocks).map((b) => ({ start: b.start, end: b.end + 15 })))
        .forEach((g) => tryIn(g, false));
      if (best) return { start: best.start, end: best.end };
    }
    return null;
  }

  /* Revisions a faire pour ce controle : [{ n (jours avant), k, start, end }].
     - journee pleine : la veille ou le lendemain si l'un des deux est libre,
       sinon une tache sans heure ;
     - jour deja passe : une seule seance de rattrapage, aujourd'hui, ou
       demain s'il est trop tard ce soir. */
  function planRevs(e) {
    const left = daysTo(todayKey(), e.date);
    const out = [];
    if (left < 1) return out;
    const timed = timedMode();
    const used = {};
    const isDoneOff = {};
    revsOf(e).forEach((p) => {
      if (!p[1].done) return;
      used[p[0]] = true;
      isDoneOff[p[1].id] = true;
    });
    const dayOf = (n) => dkey(addD(fromKey(e.date), -n));
    const mine = (x) => !x.done && exIdOf(x) === e.id;
    const place = (k) => (timed ? findPlace(fromKey(k), e.dur, mine) : null);
    const push = (n, k, p) => out.push({ n: n, k: k, start: p ? p.start : null,
      end: p ? p.end : null });
    const todayOk = timed ? !!place(dayOf(left)) : nowMin() < bedMin() - 60;
    const want = e.offs.filter((n) => !isDoneOff[revId(e, n)]);
    const late = want.filter((n) => n > left || (n === left && !todayOk && left > 1));
    const ok = want.filter((n) => late.indexOf(n) < 0);
    ok.forEach((n) => { used[dayOf(n)] = true; });
    ok.forEach((n) => {
      let k = dayOf(n);
      let p = place(k);
      if (timed && !p) {
        [n + 1, n - 1].some((m) => {
          const q = m >= 1 && m <= left && !used[dayOf(m)] ? place(dayOf(m)) : null;
          if (!q) return false;
          k = dayOf(m);
          p = q;
          used[k] = true;
          return true;
        });
      }
      push(n, k, p);
    });
    if (late.length) {
      [left, left - 1].some((m) => {
        if (m < 1 || used[dayOf(m)] || (m === left && !todayOk)) return false;
        const p = place(dayOf(m));
        if (timed && !p) return false;
        push(Math.min.apply(null, late), dayOf(m), p);
        return true;
      });
    }
    return out.sort((a, b) => (a.k < b.k ? -1 : 1));
  }

  function dropTask(k, x) {
    const l = D.agenda[k] || [];
    const i = l.indexOf(x);
    if (i >= 0) l.splice(i, 1);
    if (!l.length) delete D.agenda[k];
  }
  function addTaskOn(k, x) {
    (D.agenda[k] || (D.agenda[k] = [])).push(x);
    delete D.deleted[x.id];
  }

  /* ---------- Enregistrer, supprimer, replacer ---------- */
  /* redo : les revisions pas encore faites sont replacees */
  function saveExam(draft, redo) {
    const e = fixExam(draft);
    if (!e) return;
    const live = exById(e.id);
    const before = live ? revTitle(live) : '';
    if (live) Object.assign(live, e);
    else D.exams.push(e);
    const plan = redo ? planRevs(e) : [];
    const old = {};
    revsOf(e).forEach((p) => {
      const x = p[1];
      /* un titre change a la main reste */
      if (x.title === before) x.title = revTitle(e);
      if (!redo || x.done) return;
      old[x.id] = x;
      dropTask(p[0], x);
    });
    plan.forEach((p) => {
      const id = revId(e, p.n);
      const x = old[id] || { id: id, title: revTitle(e), cat: 'prod', done: false };
      x.start = p.start;
      x.end = p.end;
      x.struck = false;
      delete x.late;
      addTaskOn(p.k, x);
    });
    save();
    render();
    vib(10);
    const n = plan.length;
    const placed = n + t(n > 1 ? ' révisions placées' : ' révision placée',
      n > 1 ? ' sessions planned' : ' session planned');
    toast(live ? (redo && n ? t('Enregistré\u00a0: ', 'Saved: ') + placed
      : t('Enregistré', 'Saved')) : exName(e) + (n ? t('\u00a0: ', ': ') + placed
      : t(' noté', ' added')), n && timedMode() ? t('Voir', 'View') : '', () => {
      ui.cursor = fromKey(plan[0].k);
      ui.dir = 'u';
      D.view = 'day';
      save();
      render();
      window.scrollTo(0, 0);
    });
  }

  function removeExam(id) {
    const e = exById(id);
    if (!e) return;
    const gone = revsOf(e).filter((p) => !p[1].done);
    gone.forEach((p) => dropTask(p[0], p[1]));
    D.exams = D.exams.filter((x) => x.id !== id);
    save();
    render();
    toast(exName(e) + (gone.length ? t(' supprimé, avec ses révisions', ' deleted, with its sessions')
      : t(' supprimé', ' deleted')), t('Annuler', 'Undo'), () => {
      if (!exById(id)) D.exams.push(e);
      delete D.deleted[id];
      gone.forEach((p) => addTaskOn(p[0], p[1]));
      save();
      render();
    });
  }

  /* premier jour qui a de la place avant le controle, de preference sans
     autre revision pour lui */
  function nextPlace(e, x) {
    const left = daysTo(todayKey(), e.date);
    const taken = {};
    revsOf(e).forEach((p) => {
      if (p[1] !== x && !p[1].struck && !revMissed(p[0], p[1])) taken[p[0]] = true;
    });
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < left; i++) {
        const k = dkey(addD(day0(), i));
        if (!pass && taken[k]) continue;
        if (!timedMode()) return { k: k, start: null, end: null };
        const p = findPlace(fromKey(k), x.start != null && x.end > x.start
          ? x.end - x.start : e.dur, (y) => y === x);
        if (p) return { k: k, start: p.start, end: p.end };
      }
    }
    return { k: todayKey(), start: null, end: null };
  }
  function redoRevs(id) {
    const e = exById(id);
    if (!e || daysTo(todayKey(), e.date) < 1) return;
    const miss = revsOf(e).filter((p) => revMissed(p[0], p[1]))
      .map((p) => ({ x: p[1], k: p[0], start: p[1].start, end: p[1].end }));
    if (!miss.length) return;
    miss.forEach((m) => {
      m.to = nextPlace(e, m.x);
      dropTask(m.k, m.x);
      m.x.start = m.to.start;
      m.x.end = m.to.end;
      addTaskOn(m.to.k, m.x);
    });
    save();
    render();
    vib(8);
    toast(miss.length > 1 ? miss.length + t(' révisions replacées', ' sessions rescheduled')
      : t('Révision replacée\u00a0: ', 'Session rescheduled: ') +
        whenTxt(miss[0].to.k, miss[0].to.start), t('Annuler', 'Undo'), () => {
      miss.forEach((m) => {
        dropTask(m.to.k, m.x);
        m.x.start = m.start;
        m.x.end = m.end;
        addTaskOn(m.k, m.x);
      });
      save();
      render();
    });
  }

  /* Passage au planning ou nouvel emploi du temps : les revisions a venir
     sans heure, ou qui tombent maintenant sur un cours, trouvent une place
     dans leur journee. Renvoie leur nombre. */
  function placeLoose() {
    if (!timedMode()) return 0;
    const tk = todayKey();
    let n = 0;
    examsUp().forEach((e) => revsOf(e).forEach((p) => {
      const x = p[1];
      if (p[0] < tk || x.done || x.struck) return;
      const d = fromKey(p[0]);
      if (x.start != null && !slotsOn(d, true).some((s) => s.type === 'school' &&
          overlaps(s.start, s.end, x.start, taskEnd(x)))) return;
      const to = findPlace(d, e.dur, (y) => y === x);
      x.start = to ? to.start : null;
      x.end = to ? to.end : null;
      if (to) n++;
    }));
    return n;
  }

  /* ---------- Fenetre « Contrôle ou examen » ---------- */
  function openExam(id, date) {
    const cur = exById(id);
    const e = cur ? JSON.parse(JSON.stringify(cur)) : {
      id: uid('ex'), kind: 'test', subject: '', topic: '', date: date || '',
      start: null, end: null, offs: EX_DEF.test.offs.slice(), dur: EX_DEF.test.dur
    };
    const tk = todayKey();
    const subs = subjectNames();
    const offs = EX_OFFS.concat(e.offs.filter((n) => EX_OFFS.indexOf(n) < 0))
      .sort((a, b) => b - a);
    const durs = EX_DURS.concat(EX_DURS.indexOf(e.dur) < 0 ? [e.dur] : [])
      .sort((a, b) => a - b);
    const clsOf = () => (e.date && e.subject ? classFor(e.subject, e.date) : null);
    /* l'heure suit le cours de ce jour, et les jours de revision suivent le
       type, tant qu'on ne les a pas changes a la main */
    const c0 = cur ? clsOf() : null;
    let autoTime = !cur || (c0 ? cur.start === c0.start && cur.end === c0.end
      : cur.start == null);
    let autoDef = !cur;
    let force = false;
    let shown = null;
    const redo = () => force || !cur || e.date !== cur.date || e.dur !== cur.dur ||
      e.offs.join() !== cur.offs.join();
    const chip = (type, name, v, label, on, col) => '<label class="pl-cat"' +
      (col ? ' style="--c:' + col + '"' : '') + '><input type="' + type + '" name="' +
      name + '" value="' + v + '"' + (on ? ' checked' : '') + '><span>' + label +
      '</span></label>';

    openDlg('<div class="dlg-head"><h3>' + (cur ? esc(exName(cur))
      : t('Contrôle ou examen', 'Test or exam')) + '</h3></div>' +
      '<div class="pl-cats">' +
      chip('radio', 'kind', 'test', t('Contrôle', 'Test'), e.kind === 'test', '#ffb86b') +
      chip('radio', 'kind', 'exam', t('Examen', 'Exam'), e.kind === 'exam', '#ff6b6f') +
      '</div>' +
      '<label class="pl-flab" for="pl-exs">' + t('Matière', 'Subject') + '</label>' +
      '<input class="pl-input pl-wide" id="pl-exs" name="subject" maxlength="60" required ' +
      'autocomplete="off" placeholder="' + t('Ex. : Maths', 'E.g. Maths') + '" value="' +
      esc(e.subject) + '">' +
      (subs.length ? '<div class="pl-exrow" data-x="subs">' + subs.map((s) =>
        '<button type="button" class="pl-pill" data-sub="' + esc(s) + '">' + esc(s) +
        '</button>').join('') + '</div>' : '') +
      '<label class="pl-flab" for="pl-ext">' + t('Chapitre (facultatif)', 'Topic (optional)') +
      '</label><input class="pl-input pl-wide" id="pl-ext" name="topic" maxlength="80" ' +
      'autocomplete="off" placeholder="' + t('Ex. : Fonctions', 'E.g. Functions') +
      '" value="' + esc(e.topic) + '">' +
      '<label class="pl-flab" for="pl-exd">' + t('Quand ?', 'When?') + '</label>' +
      '<input class="pl-input pl-wide" id="pl-exd" type="date" name="date" required min="' +
      (cur && cur.date < tk ? cur.date : tk) + '" value="' + e.date + '">' +
      '<div class="pl-exrow" data-x="next" hidden></div>' +
      '<p class="pl-hint" data-x="when"></p>' +
      '<div class="pl-extime"><label class="pl-check"><input type="checkbox" name="timed">' +
      '<span>' + t('À une heure précise', 'At a set time') + '</span></label>' +
      '<div class="pl-times" data-x="times">' + timeIn('name="start"', '') +
      '<span>→</span>' + timeIn('name="end"', '') + '</div></div>' +
      '<section class="pl-explan"><div class="pl-todo-head"><h4>' +
      t('Tes révisions', 'Your sessions') + '</h4><button type="button" class="pl-mini" ' +
      'data-x="redo" hidden>' + t('Replacer', 'Reschedule') + '</button></div>' +
      '<ul data-x="plan" aria-live="polite"></ul>' +
      '<details><summary>' + t('Changer les jours ou la durée', 'Change the days or the length') +
      '</summary><label class="pl-flab">' + t('Combien de jours avant ?',
        'How many days before?') + '</label><div class="pl-cats pl-exoffs">' +
      offs.map((n) => chip('checkbox', 'off', n, dMinus(n), e.offs.indexOf(n) >= 0)).join('') +
      '</div><label class="pl-flab">' + t('Durée d\'une révision', 'Length of a session') +
      '</label><div class="pl-cats pl-exoffs">' +
      durs.map((n) => chip('radio', 'dur', n, fmtDur(n), n === e.dur)).join('') +
      '</div></details></section>' +
      '<div class="dlg-actions">' + (cur ? '<button type="button" class="ghost danger" ' +
        'data-x="del">' + t('Supprimer', 'Delete') + '</button>' : '') +
      '<span class="sp"></span><button type="button" class="ghost" data-x="cancel">' +
      t('Annuler', 'Cancel') + '</button><button type="submit" class="primary">' +
      t('Enregistrer', 'Save') + '</button></div>', (dlg) => {
      dlg.classList.add('pl-exdlg');
      const f = dlg.querySelector('form');
      const q = (x) => dlg.querySelector('[data-x="' + x + '"]');
      const el = f.elements;
      /* n'ecrit que ce qui change : une rangee garde son defilement */
      const last = {};
      const put = (x, h) => {
        if (last[x] === h) return;
        last[x] = h;
        q(x).innerHTML = h;
      };
      /* puce choisie : en couleur, et amenee dans la partie visible */
      const pick = (x, is) => {
        const row = q(x);
        let on = null;
        row.querySelectorAll('button').forEach((b) => {
          const y = is(b);
          b.classList.toggle('on', y);
          if (y && !on) on = b;
        });
        if (!on) return;
        const a = on.offsetLeft - row.offsetLeft, z = a + on.offsetWidth;
        if (a < row.scrollLeft || z > row.scrollLeft + row.clientWidth) {
          row.scrollLeft = a - (row.clientWidth - on.offsetWidth) / 2;
        }
      };

      const showTime = () => {
        el.timed.checked = e.start != null;
        q('times').hidden = e.start == null;
        if (e.start != null) {
          el.start.value = toHHMM(e.start);
          el.end.value = toHHMM(e.end);
        }
      };
      const planRow = (r) => '<li' + (r.done ? ' class="is-done"' : '') + '><b>' +
        esc(cap(fmtDay(r.k))) + '</b><span>' + (r.done ? t('faite', 'done')
        : r.start != null ? toHHMM(r.start) + ' – ' + toHHMM(r.end)
          : timedMode() ? t('sans heure', 'no set time') : '') + '</span>' +
        (r.miss ? '<em>' + t('manquée', 'missed') + '</em>' : '') + '<small>' +
        (r.left === 1 ? t('la veille', 'the day before')
          : r.left > 0 ? r.left + t(' jours avant', ' days before') : '') + '</small></li>';

      const paint = () => {
        if (q('subs')) pick('subs', (b) => sameSubject(b.dataset.sub, e.subject) === 2);
        const next = nextClasses(e.subject, 6);
        q('next').hidden = !next.length;
        put('next', next.length ? '<span>' + t('Prochains cours :', 'Next classes:') +
          '</span>' + next.map((c) => '<button type="button" class="pl-pill" data-day="' +
            c.k + '">' + esc(fromKey(c.k).toLocaleDateString(loc(), { weekday: 'short',
              day: 'numeric', month: 'short' })) + '</button>').join('') : '');
        pick('next', (b) => b.dataset.day === e.date);
        const n = e.date ? daysTo(tk, e.date) : -1;
        const hol = e.date ? holidayOf(e.date) : null;
        q('when').textContent = n < 0 ? '' : cap(fmtLong(fromKey(e.date))) + ', ' + inDays(n) +
          (hol ? t(' (pendant les vacances)', ' (during the holidays)') : '');
        q('when').hidden = n < 0;
        const again = redo();
        const rows = (cur ? revsOf(cur) : []).filter((p) => !p[1].struck &&
          (!again || p[1].done)).map((p) => ({ k: p[0], start: p[1].start,
          end: p[1].start != null ? taskEnd(p[1]) : null, done: p[1].done,
          miss: n > 0 && revMissed(p[0], p[1]) }))
          .concat(again && n > 0 ? planRevs(e) : [])
          .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : (a.start || 0) - (b.start || 0)));
        rows.forEach((r) => { r.left = e.date ? daysTo(r.k, e.date) : 0; });
        q('redo').hidden = !cur || again || n < 1;
        put('plan', rows.length ? rows.map(planRow).join('') : '<li class="pl-empty">' +
          (!e.date ? t('Choisis la date pour voir tes révisions.', 'Pick the date to see ' +
            'your sessions.') : n < 0 ? t('Ce jour est passé.', 'This day is over.')
            : n < 1 ? t('C\'est aujourd\'hui : plus de jour pour réviser ' +
            'avant.', 'It\'s today: no day left to study before.')
            : t('Aucune : choisis au moins un jour.', 'None: pick at least one day.')) +
          '</li>');
      };

      const read = (ev) => {
        const name = ev && ev.target ? ev.target.name : '';
        e.kind = el.kind.value === 'exam' ? 'exam' : 'test';
        if (name === 'kind' && autoDef) {
          e.offs = EX_DEF[e.kind].offs.slice();
          e.dur = EX_DEF[e.kind].dur;
          f.querySelectorAll('input[name="off"]').forEach((c) => {
            c.checked = e.offs.indexOf(+c.value) >= 0;
          });
          f.querySelectorAll('input[name="dur"]').forEach((c) => {
            c.checked = +c.value === e.dur;
          });
        }
        if (name === 'off' || name === 'dur') autoDef = false;
        e.offs = Array.from(f.querySelectorAll('input[name="off"]:checked'))
          .map((c) => +c.value).sort((a, b) => b - a);
        e.dur = +el.dur.value || e.dur;
        e.subject = cleanSubject(el.subject.value);
        e.topic = el.topic.value.trim();
        e.date = DATE_RE.test(el.date.value) ? el.date.value : '';
        if (name === 'timed') {
          autoTime = false;
          const c = clsOf();
          e.start = el.timed.checked ? (c ? c.start : 480) : null;
          e.end = el.timed.checked ? (c ? c.end : 540) : null;
          showTime();
        } else if (name === 'start' || name === 'end') {
          autoTime = false;
          e.start = toMin(el.start.value);
          e.end = toMin(el.end.value);
        } else if (autoTime) {
          const c = clsOf();
          if ((c ? c.start : null) !== e.start || (c ? c.end : null) !== e.end) {
            e.start = c ? c.start : null;
            e.end = c ? c.end : null;
            showTime();
          }
        }
        paint();
      };
      f.addEventListener('input', read);
      f.addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        if (b.dataset.sub) {
          el.subject.value = b.dataset.sub;
          read();
        } else if (b.dataset.day) {
          el.date.value = b.dataset.day;
          read();
        }
      });
      q('redo').onclick = () => { force = true; paint(); };
      q('cancel').onclick = () => dlg.close();
      if (cur) q('del').onclick = () => { dlg.close(); removeExam(cur.id); };
      f.onsubmit = (ev) => {
        ev.preventDefault();
        read();
        if (!e.subject || !e.date) return;
        const again = redo();
        dlg.close();
        saveExam(e, again);
      };
      showTime();
      read();
      shown = paint;
    });
    /* fenetre ouverte : les puces choisies peuvent etre amenees a l'ecran */
    shown();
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
      '" value="' + esc(x.title) + '">' + (exOf(x) ? '<p class="pl-hint pl-exfor">' +
        ICO_EXAM + '<span>' + esc(exName(exOf(x)) + ', ' + whenTxt(exOf(x).date,
        exOf(x).start)) + '</span></p>' : '') +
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
        t('Supprimer', 'Delete') + '</button>' : '') +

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
  /* avec ses vraies heures, meme si une revision prend une partie du creneau */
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
      (isFocus(s) && k === todayKey() ? pomoBtnHtml('pl-pomo-go', 'data-x="pomo"') : '') +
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
      '<label class="pl-flab">' + t('Si… alors… (facultatif)', 'If… then… (optional)') +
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
      const pg = dlg.querySelector('[data-x="pomo"]');
      if (pg) pg.onclick = () => { dlg.close(); startPomo(); };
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
      if (s.type === 'sport' && patch.type !== 'sport') fewerSport();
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
          if (s.type === 'sport' && it.type !== 'sport') fewerSport();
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
      if (s.type === 'sport') fewerSport();
    } else if (scope === 'week' && s.src === 'routine') {
      const d = dow(fromKey(k));
      D.routine[d] = D.routine[d].filter((x) => {
        if (x.id !== s.id) return true;
        forgetGen(d, x);
        dropFromRhythm(d, x);
        return false;
      });
      if (s.type === 'sport') fewerSport();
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
      s.src = 'edt.js?v=1.10.0';
      s.onload = () => (window.JustDoEDT ? res(window.JustDoEDT) : rej(new Error('edt')));
      s.onerror = () => { edtLoading = null; rej(new Error('edt')); };
      document.head.appendChild(s);
    });
    return edtLoading;
  }

  function startDraft(classes, source) {
    ui.draft = {
      source: source,
      classes: (classes || []).map((c) => Object.assign({
        id: uid('c'), color: subjectColor(c.subject)
      }, c))
    };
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
    const first = !hasRoutine();
    ui.draft = null;
    if (first) {
      ui.screen = 'rhythm';
    } else {
      /* les cours ont change : on replace les propositions autour */
      rebuildRoutine();
      placeLoose();
      ui.screen = null;
      toast(t('Emploi du temps enregistré, ta semaine a été réajustée.',
        'Timetable saved, your week was adjusted.'));
    }
    save();
    render();
    window.scrollTo(0, 0);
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
      case 'goNow': scrollToNow(root()); break;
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
      case 'exAdd':
        openExam(null, D.mode !== 'list' && D.view === 'day' &&
          dkey(ui.cursor) > todayKey() ? dkey(ui.cursor) : '');
        break;
      case 'exEdit': openExam(id); break;
      case 'exRedo': redoRevs(id); break;
      case 'exAll':
        ui.exAll = true;
        render();
        break;
      case 'mode': {
        const v = el.getAttribute('data-v') === 'list' ? 'list' : 'plan';
        D.mode = v;
        ui.screen = null;
        const n = placeLoose();
        if (n) {
          toast(n + t(n > 1 ? ' révisions placées dans ton planning'
            : ' révision placée dans ton planning', n > 1 ? ' sessions placed in your ' +
            'schedule' : ' session placed in your schedule'));
        }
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
        { const q = root().querySelector('.pl-quick input'); if (q) q.focus(); }
        break;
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
      case 'remind': openRemind(); break;
      case 'remOn': remTurnOn(el); break;
      case 'remLater':
        try { localStorage.setItem(K_REM_LATER, String(Date.now())); } catch (er) { /* */ }
        render();
        break;
      case 'pomo': startPomo(); break;
      case 'focus': {
        const mins = +el.getAttribute('data-m') || 0;
        vib(8);
        window.pomoFocus({
          title: el.getAttribute('data-title'),
          color: el.getAttribute('data-c'),
          est: mins ? Math.max(1, Math.round(mins / 30)) : 1,
          ref: el.getAttribute('data-ref') || ''
        });
        break;
      }
      case 'ics': exportICS(); break;
      case 'editTT':
        ui.draft = {
          source: D.timetable ? D.timetable.source : 'manual',
          classes: D.timetable ? D.timetable.classes.map((c) => Object.assign({}, c)) : []
        };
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
      case 'manual': startDraft(ui.draft ? ui.draft.classes : [], 'manual'); break;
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
        if (ui.draft) ui.draft.classes = [];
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
          placeLoose();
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
  function bindRhythm() { /* tout passe par onChange / onClick */ }

  /* glisser gauche / droite sur la vue : jour / semaine / mois suivant */
  let sw = null;
  function onTouchStart(e) {
    if (screenNow() !== 'board' || e.touches.length !== 1) { sw = null; return; }
    const v = e.target.closest('.pl-view');
    if (!v || e.target.closest('.pl-week, input, textarea, select')) { sw = null; return; }
    sw = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }
  function onTouchEnd(e) {
    if (!sw) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - sw.x;
    const dy = p.clientY - sw.y;
    const dt = Date.now() - sw.t;
    sw = null;
    if (dt > 600 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    vib(6);
    go(dx < 0 ? 1 : -1);
  }



  /* ---------- Export .ics ----------
     Pour qui prefere son calendrier aux notifications de Just do : les 14
     prochains jours, et le telephone sonne avant chaque creneau.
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
  /* evenement d'une journee entiere, rappel la veille a 18 h */
  function icsDay(d, uid, title, desc) {
    return [
      'BEGIN:VEVENT',
      'UID:' + uid + '-' + dkey(d) + '@justdo',
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''),
      'DTSTART;VALUE=DATE:' + dkey(d).replace(/-/g, ''),
      'DTEND;VALUE=DATE:' + dkey(addD(d, 1)).replace(/-/g, ''),
      'SUMMARY:' + icsEsc(title),
      desc ? 'DESCRIPTION:' + icsEsc(desc) : '',
      'BEGIN:VALARM', 'ACTION:DISPLAY',
      'DESCRIPTION:' + icsEsc(title),
      'TRIGGER:-PT6H', 'END:VALARM',
      'END:VEVENT'
    ].filter(Boolean);
  }
  function buildICS() {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0',
      'PRODID:-//Just do//Planifier//FR', 'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH', 'X-WR-CALNAME:Just do'];
    const today = day0();
    const nm = nowMin();
    const seen = {};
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
          : s.exam ? exName(s.exam) : (s.title || typeLabel(s.type));
        if (s.exam) seen[s.exam.id] = true;
        const desc = [typeLabel(s.type), s.room || '', s.exam ? s.exam.topic : '',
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
          exNote(x, k) ? cap(exNote(x, k)) : t('Tâche', 'Task'), 10));
        n++;
      });
    }
    /* les controles, meme au-dela de 14 jours, avec un rappel la veille */
    examsUp().forEach((e) => {
      if (seen[e.id] || (e.date === todayKey() && e.start != null && e.start <= nm)) return;
      const d = fromKey(e.date);
      lines.push.apply(lines, e.start != null
        ? icsEvent(d, e.id, exName(e), e.start, e.end, e.topic, 1440)
        : icsDay(d, e.id, exName(e), e.topic));
      n++;
    });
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
  let toastEl = null;
  let toastTimer = 0;
  function toast(msg, label, fn, ms) {
    if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
    clearTimeout(toastTimer);
    const el = document.createElement('div');
    el.className = 'pl-toast';
    el.setAttribute('role', 'status');
    const sp = document.createElement('span');
    sp.textContent = msg;
    el.appendChild(sp);
    const drop = () => {
      clearTimeout(toastTimer);
      el.classList.add('out');
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 240);
    };
    if (label && fn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => { drop(); fn(); };
      el.appendChild(b);
    }
    document.body.appendChild(el);
    toastEl = el;
    toastTimer = setTimeout(drop, ms || 5200);
  }



  /* =====================================================================
     8b. RAPPELS ET POMODORO
     Un rappel quand un creneau (ou une tache a heure fixe) commence.
     Reglage propre a cet appareil, non synchronise : la permission des
     notifications depend du navigateur.
     - Rappels actives (notif.js) : le serveur les envoie, meme appli
       fermee, d'apres la liste des 14 prochains jours (pushList).
     - Sinon, ou si l'envoi n'arrive pas : l'appli previent elle-meme tant
       qu'elle est ouverte, meme en arriere-plan (remCheck).
     ===================================================================== */
  const K_REM = 'justdo-plan-remind';
  const K_REM_LOG = 'justdo-plan-remind-log';
  const K_REM_LATER = 'justdo-plan-remind-later';
  const REM_KINDS = ['prod', 'sport', 'task', 'school', 'other'];
  const REM_LEADS = [0, 5, 10, 15];
  /* rappel manque (appli endormie) : on le donne encore 10 min apres */
  const REM_LATE = 10 * 60000;
  /* le serveur a 90 s pour prevenir avant que l'appli s'en charge */
  const REM_WAIT = 90000;
  const notif = () => window.JustDoNotif || null;
  const pushOn = () => !!(notif() && notif().on && notif().on());
  let remTimer = null;
  /* rappels arrives onglet cache, sans notification : montres au retour */
  let remPending = null;

  const isFocus = (s) => !!s && s.type === 'prod';
  const remKind = (type) =>
    (['prod', 'sport', 'task', 'school'].indexOf(type) >= 0 ? type : 'other');

  function remindCfg() {
    const c = { on: false, lead: 0,
      kinds: { prod: true, sport: true, task: true, school: false, other: false } };
    let r = null;
    try { r = JSON.parse(localStorage.getItem(K_REM) || 'null'); } catch (e) { r = null; }
    if (r && typeof r === 'object') {
      c.on = r.on === true;
      if (REM_LEADS.indexOf(r.lead) >= 0) c.lead = r.lead;
      if (r.kinds && typeof r.kinds === 'object') {
        REM_KINDS.forEach((x) => {
          if (typeof r.kinds[x] === 'boolean') c.kinds[x] = r.kinds[x];
        });
      }
    }
    return c;
  }

  function remLog() {
    try {
      const o = JSON.parse(localStorage.getItem(K_REM_LOG) || '{}');
      return o && typeof o === 'object' ? o : {};
    } catch (e) { return {}; }
  }
  function saveRemLog(o) {
    const lim = Date.now() - 2 * 86400000;
    Object.keys(o).forEach((x) => { if (!(o[x] > lim)) delete o[x]; });
    try { localStorage.setItem(K_REM_LOG, JSON.stringify(o)); } catch (e) { /* */ }
  }

  /* reglage des rappels du planning sur cet appareil */
  function setRemind(n) {
    try { localStorage.setItem(K_REM, JSON.stringify(n)); } catch (e) { /* */ }
    document.dispatchEvent(new CustomEvent('justdo:remind'));
    if (notif() && notif().changed) notif().changed();
  }

  /* creneaux et taches a heure fixe d'une date. En mode Liste, le planning
     heure par heure n'est pas affiche : il ne previent pas non plus. */
  function remEvents(date) {
    const k = dkey(date);
    const out = [];
    const told = {};
    if (D.mode !== 'list') {
      slotsOn(date).forEach((s) => {
        if (s.exam) told[s.exam.id] = true;
        const u = unitsOf(s);
        if (u.length && u.every((x) => isDone(k, x))) return;
        out.push({
          key: k + '|' + s.id + '|' + s.start, start: s.start, end: s.end,
          title: s.exam ? exName(s.exam) : s.title || typeLabel(s.type),
          room: s.room || '', kind: remKind(s.type), focus: isFocus(s)
        });
      });
    }
    tasksOn(date).forEach((x) => {
      if (x.start == null || x.done || x.struck) return;
      out.push({
        key: k + '|' + x.id + '|' + x.start, start: x.start, end: x.end,
        /* « Révision Maths », puis « contrôle dans 3 jours » apres l'heure */
        title: x.title, room: exNote(x, k),
        kind: x.cat === 'hobby' ? 'other' : remKind(x.cat),
        focus: x.cat === 'prod'
      });
    });
    /* controle hors des cours (bac blanc…) : prevenu comme un cours */
    examsOn(k).forEach((e) => {
      if (e.start == null || told[e.id]) return;
      out.push({
        key: k + '|' + e.id + '|' + e.start, start: e.start, end: e.end,
        title: exName(e), room: e.topic, kind: 'school', focus: false
      });
    });
    return out;
  }
  const minAt = (d, min) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, min).getTime();

  /* ---------- Envoi au serveur (notif.js) ----------
     Ce qu'il y a a faire dans les 14 jours, plus une ligne par jour : le
     programme du matin. L'heure qu'il est ne change rien a la liste : elle
     n'est renvoyee que si le planning a change (ou le lendemain). */
  const PUSH_DAYS = 14;
  const PUSH_MAX = 480;
  let pushT = null;
  let pushDay = '';

  /* « Contrôle de Maths à 10:00 », « Cours 08:00–17:00 · 17:30 Révision
     Anglais » puis « À faire : … » */
  function dayText(date) {
    const k = dkey(date);
    const tk = todayKey();
    const at = [];
    const cut = (a, n, sep) => a.slice(0, n).join(sep) +
      (a.length > n ? sep + '+' + (a.length - n) : '');
    if (D.mode !== 'list') {
      const slots = slotsOn(date);
      const cl = slots.filter((s) => s.type === 'school');
      if (cl.length) {
        at.push([cl[0].start, t('Cours ', 'Classes ') + toHHMM(cl[0].start) + '–' +
          toHHMM(Math.max.apply(null, cl.map((s) => s.end)))]);
      }
      slots.forEach((s) => {
        const u = unitsOf(s);
        if (!u.length || u.every((x) => isDone(k, x))) return;
        at.push([s.start, toHHMM(s.start) + ' ' + (s.title || typeLabel(s.type))]);
      });
    }
    const left = tasksOn(date).filter((x) => !x.done && !x.struck);
    left.forEach((x) => {
      if (x.start != null) at.push([x.start, toHHMM(x.start) + ' ' + x.title]);
    });
    let todo = left.filter((x) => x.start == null);
    /* mode Liste : ce qui n'est pas fait aujourd'hui passera au lendemain */
    if (D.mode === 'list' && k > tk) {
      todo = todo.concat((D.agenda[tk] || []).filter((x) => x.start == null &&
        carries(x, k)));
    }
    todo = todo.filter((x) => x.top).concat(todo.filter((x) => !x.top));
    const exams = examsOn(k).map((e) => exName(e) + (e.start != null
      ? t(' à ', ' at ') + toHHMM(e.start) : ''));
    return [cut(exams, 3, ', '), cut(at.sort((a, b) => a[0] - b[0]).map((x) => x[1]), 6, ' · '),
      todo.length ? t('À faire : ', 'To do: ') + cut(todo.map((x) => x.title), 4, ', ') : '']
      .filter(Boolean).join('\n').slice(0, 380);
  }

  function pushList() {
    const days = [];
    const ev = [];
    for (let i = 0; i < PUSH_DAYS; i++) {
      const d = addD(day0(), i);
      const txt = dayText(d);
      if (txt) days.push({ k: 'd|' + dkey(d), a: minAt(d, 0) / 1000, t: 'day', n: txt });
      remEvents(d).forEach((x) => {
        const e = { k: x.key, a: minAt(d, x.start) / 1000, t: x.kind,
          n: String(x.title).slice(0, 120) };
        if (x.end != null && x.end > x.start) e.e = minAt(d, x.end) / 1000;
        if (x.room) e.i = String(x.room).slice(0, 60);
        ev.push(e);
      });
    }
    return days.concat(ev.sort((a, b) => a.a - b.a).slice(0, PUSH_MAX - days.length));
  }

  /* apres chaque changement. now : l'appli passe en arriere-plan, envoyer
     tout de suite */
  function pushPlan(now) {
    const N = notif();
    if (!N || !N.plan || !N.wantsPlan() || window.JustDoSyncPending) return;
    clearTimeout(pushT);
    const go = () => { pushT = null; pushDay = todayKey(); N.plan(pushList(), now); };
    if (now) go();
    else pushT = setTimeout(go, 400);
  }

  /* Minuit passe, appli restee ouverte : le planning a pu changer sur un
     autre appareil. On relit le Cloud avant d'envoyer, sinon une ancienne
     liste remplacerait la bonne. */
  function newDayPlan() {
    pushDay = todayKey();
    const A = window.JustDoAuth;
    (A && A.user() && A.refresh ? A.refresh() : Promise.resolve())
      .then(() => pushPlan(), () => { /* au prochain retour dans l'appli */ });
  }

  /* ---------- Rappels donnes par l'appli ouverte ---------- */
  const pageSeen = () => document.visibilityState === 'visible' && document.hasFocus();

  /* ce qui vient de commencer et n'a pas encore ete rappele */
  function remDue(c) {
    const now = Date.now();
    const log = remLog();
    const out = [];
    [day0(), addD(day0(), 1)].forEach((d) => {
      remEvents(d).forEach((ev) => {
        if (!c.kinds[ev.kind] || log[ev.key]) return;
        const at = minAt(d, ev.start);
        const ring = at - c.lead * 60000;
        const endAt = ev.end != null && ev.end > ev.start
          ? at + (ev.end - ev.start) * 60000 : Infinity;
        if (now < ring || now > at + REM_LATE || now >= endAt) return;
        out.push({ ev: ev, at: at, ring: ring });
      });
    });
    return out;
  }
  function remMark(list) {
    const log = remLog();
    list.forEach((x) => { log[x.ev.key] = Date.now(); });
    saveRemLog(log);
  }

  /* extra : rappels gardes pendant que l'onglet etait cache */
  function remCheck(extra) {
    const c = remindCfg();
    if (!c.on) return;
    const kept = Array.isArray(extra) ? extra : [];
    const due = remDue(c);
    if (!due.length && !kept.length) return;
    if (!pushOn()) {
      remMark(due);
      remFire(kept.concat(due));
      return;
    }
    /* le serveur previent aussi : l'appli affiche son message si elle est
       sous les yeux, sinon elle ne prend le relais que s'il n'a rien envoye */
    notif().shown().then((sw) => {
      const log = remLog();
      const left = due.filter((x) => !log[x.ev.key]);
      remMark(left.filter((x) => sw[x.ev.key]));
      const miss = left.filter((x) => !sw[x.ev.key]);
      if (pageSeen()) {
        remMark(miss);
        if (miss.length || kept.length) remFire(kept.concat(miss));
        return;
      }
      const late = miss.filter((x) => Date.now() - x.ring >= REM_WAIT);
      if (!late.length) return;
      remMark(late);
      /* coche ou change entre-temps sur un autre appareil ? */
      const A = window.JustDoAuth;
      (A && A.user() && A.refresh ? A.refresh() : Promise.resolve()).catch(() => {})
        .then(() => {
          const still = {};
          [day0(), addD(day0(), 1)].forEach((d) =>
            remEvents(d).forEach((ev) => { still[ev.key] = true; }));
          const go = late.filter((x) => still[x.ev.key]);
          if (go.length) remFire(go);
        });
    });
  }

  function remBody(ev, at) {
    const now = Date.now();
    const mins = Math.round((at - now) / 60000);
    const when = mins >= 1 ? t('Dans ' + mins + ' min', 'In ' + mins + ' min')
      : (now - at < 90000 ? t("C'est l'heure", "It's time")
        : t('Depuis ' + toHHMM(ev.start), 'Since ' + toHHMM(ev.start)));
    const span = toHHMM(ev.start) + (ev.end != null && ev.end !== ev.start
      ? ' → ' + toHHMM(ev.end % 1440) : '');
    return when + ' · ' + span + (ev.room ? ' · ' + ev.room : '');
  }

  const notifOk = () => 'Notification' in window &&
    Notification.permission === 'granted';

  /* plusieurs rappels au meme moment : une notification chacun, mais un
     seul message dans l'appli (un nouveau message remplace le precedent) */
  function remFire(due) {
    due.sort((a, b) => a.at - b.at);
    if (!pageSeen() && notifOk()) {
      due.forEach((x) => remNotify(x.ev, remBody(x.ev, x.at)));
    } else if (document.visibilityState !== 'visible') {
      remPending = (remPending || []).concat(due);
    } else {
      remToast(due);
    }
    vib([120, 60, 120]);
  }

  function remToast(due) {
    const first = due.find((x) => x.ev.focus) || due[0];
    const more = due.length - 1;
    toast(first.ev.title + ' · ' + remBody(first.ev, first.at) + (more
      ? t(' (+' + more + (more > 1 ? ' autres rappels)' : ' autre rappel)'),
        ' (+' + more + (more > 1 ? ' more reminders)' : ' more reminder)'))
      : ''), first.ev.focus ? t('Lancer un Pomodoro', 'Start a Pomodoro')
      : t('Voir', 'View'), first.ev.focus ? () => focusKey(first.ev.key) : openPlanView, 12000);
    const el = document.querySelector('.pl-toast');
    if (el) el.classList.add('pl-toast-rem');
  }

  function remNotify(ev, body) {
    const opt = {
      body: body, icon: 'logo-square.png', tag: 'justdo-plan-' + ev.key,
      badge: 'badge.png', vibrate: [120, 60, 120],
      data: { justdo: 'plan', focus: !!ev.focus, key: ev.key, url: './#plan' }
    };
    const withAct = ev.focus ? Object.assign({ actions: [{ action: 'pomo',
      title: t('Lancer un Pomodoro', 'Start a Pomodoro') }] }, opt) : opt;
    const direct = () => {
      try {
        const n = new Notification(ev.title, opt);
        n.onclick = () => { window.focus(); n.close(); openPlanView(); };
      } catch (e) { /* */ }
    };
    /* Sur Android, seules les notifications du service worker passent ;
       les boutons d'action n'existent que la */
    const sw = navigator.serviceWorker;
    if (sw && sw.getRegistration) {
      sw.getRegistration().then((reg) => {
        if (reg && reg.showNotification) return reg.showNotification(ev.title, withAct);
        direct();
      }).catch(direct);
    } else {
      direct();
    }
  }

  function askNotifPerm(cb) {
    if (!('Notification' in window) || Notification.permission !== 'default') {
      cb();
      return;
    }
    let answered = false;
    const fin = () => { if (!answered) { answered = true; cb(); } };
    try {
      /* ancien Safari : rappel au lieu d'une promesse */
      const pr = Notification.requestPermission(fin);
      if (pr && pr.then) pr.then(fin, fin);
    } catch (e) { fin(); }
  }

  function startPomo() {
    if (typeof window.pomoStartFocus === 'function') window.pomoStartFocus();
    else if (window.setView) window.setView('pomo');
  }

  /* « Lancer un Pomodoro » d'un rappel : sur ce creneau ou cette tache */
  function focusKey(key) {
    const p = String(key || '').split('|');
    const k = p[0];
    const id = p.slice(1, -1).join('|');
    if (id && /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof window.pomoFocus === 'function') {
      const s = slotsOn(fromKey(k)).find((x) => x.id === id);
      const x = s || (D.agenda[k] || []).find((y) => y.id === id);
      if (x) {
        const mins = x.end != null && x.start != null ? x.end - x.start : 0;
        window.pomoFocus({
          title: s ? focusTitleOf(s, k) : x.title,
          color: s ? colOf(s) : TYPE_COL[x.cat] || TYPE_COL.task,
          est: mins ? Math.max(1, Math.round(mins / 30)) : 1,
          ref: s ? '' : k + '|' + x.id
        });
        return;
      }
    }
    startPomo();
  }
  /* appli ouverte par ce bouton (sw.js) : ./#focus=cle */
  function focusFromHash() {
    const m = /^#focus=(.*)$/.exec(window.location.hash || '');
    if (!m) return;
    let key = '';
    try {
      key = decodeURIComponent(m[1]);
      history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (e) { /* */ }
    focusKey(key);
  }

  function pomoBtnHtml(cls, extra) {
    const on = typeof window.pomoFocusOn === 'function' && window.pomoFocusOn();
    return '<button type="button" class="' + cls + '" ' + (extra || 'data-act="pomo"') +
      '>' + ICO.play + '<span>' + (on ? t('Pomodoro en cours : voir le minuteur',
      'Pomodoro running: see the timer') : t('Lancer un Pomodoro', 'Start a Pomodoro')) +
      '</span></button>';
  }

  function remindBtn() {
    const on = remindCfg().on;
    return '<button type="button" class="pl-btn pl-remind-btn' + (on ? ' on' : '') +
      '" data-act="remind" aria-pressed="' + on + '">' + ICO.bell + '<span>' +
      t('Rappels', 'Reminders') + '</span></button>';
  }

  /* Allume les rappels du planning. Rend { ok } si le serveur previendra
     (meme appli fermee), sinon { why } : pourquoi pas ici (guide de notif.js) */
  function remEnable(cfg) {
    setRemind(cfg);
    const N = notif();
    if (!N || !N.activate) return Promise.resolve({ ok: false, why: '' });
    if (N.on()) return Promise.resolve({ ok: true });
    /* le rappel du soir (serie) reste eteint si on ne l'a pas demande */
    const first = !localStorage.getItem('justdo-notif');
    return N.activate(first ? { hour: null } : null);
  }
  function remDone(x) {
    render();
    if (x.ok) {
      toast(t('Rappels activés sur cet appareil, même quand Just do est fermé.',
        'Reminders are on for this device, even when Just do is closed.'));
    } else {
      const N = notif();
      toast(t('Rappels activés, mais seulement quand Just do est ouvert.',
        'Reminders are on, but only while Just do is open.'),
      x.why ? t('Pourquoi ?', 'Why?') : '',
      x.why ? () => N.guide(x.why, () => remDone({ ok: true })) : null, 9000);
    }
    /* le message d'abord, puis les rappels deja dus */
    setTimeout(remCheck, 2600);
  }

  /* bandeau du planning tant que les rappels sont eteints (ou ne marchent
     que lorsque l'appli est ouverte) ; « Plus tard » le cache 14 jours */
  function remBannerHtml() {
    const N = notif();
    const c = remindCfg();
    if (!N || !N.activate || (c.on && N.on())) return '';
    if (D.mode === 'list' && !Object.keys(D.agenda).length) return '';
    if (N.blocker() === 'unsupported') return '';
    if (Date.now() - (parseInt(localStorage.getItem(K_REM_LATER), 10) || 0) <
      14 * 86400000) return '';
    return '<div class="pl-holi pl-rem-ban">' + ICO.bell + '<div><b>' + (c.on
      ? t('Rappels : seulement quand Just do est ouvert',
        'Reminders: only while Just do is open')
      : t('Être prévenu au bon moment', 'Get told at the right time')) +
      '</b><span>' + t('Une notification quand il est l\'heure, même quand ' +
        'Just do est fermé.', 'A notification when it\'s time, even when Just do ' +
        'is closed.') + '</span></div><div class="pl-rem-acts">' +
      '<button type="button" class="pl-btn pl-btn-primary" data-act="remOn">' +
      t('Activer', 'Turn on') + '</button><button type="button" class="pl-link" ' +
      'data-act="remLater">' + t('Plus tard', 'Later') + '</button></div></div>';
  }
  function remTurnOn(btnEl) {
    if (btnEl) btnEl.disabled = true;
    const c = remindCfg();
    c.on = true;
    remEnable(c).then((x) => {
      if (x.ok || !x.why) { remDone(x); return; }
      render();
      notif().guide(x.why, () => remDone({ ok: true }));
    });
  }

  function permText(perm) {
    if (perm === 'granted') {
      return t('Notifications autorisées sur cet appareil.',
        'Notifications are allowed on this device.');
    }
    if (perm === 'denied') {
      return t('Les notifications sont bloquées pour ce site : les rappels ' +
        's\'afficheront seulement dans l\'appli. Tu peux les autoriser dans les ' +
        'réglages du navigateur.', 'Notifications are blocked for this site: ' +
        'reminders will only show inside the app. You can allow them in your ' +
        'browser settings.');
    }
    if (perm === 'default') {
      return t('En enregistrant, ton navigateur te demandera d\'autoriser les ' +
        'notifications.', 'When you save, your browser will ask you to allow ' +
        'notifications.');
    }
    return t('Ce navigateur n\'affiche pas de notifications : les rappels ' +
      'apparaîtront seulement dans l\'appli. Sur iPhone, ajoute d\'abord Just do ' +
      'à l\'écran d\'accueil.', 'This browser cannot show notifications: ' +
      'reminders will only appear inside the app. On iPhone, add Just do to ' +
      'your home screen first.');
  }

  function openRemind() {
    const c = remindCfg();
    const N = notif();
    const perm = 'Notification' in window ? Notification.permission : 'none';
    const kinds = [['prod', t('Travail perso', 'Study'), TYPE_COL.prod],
      ['sport', t('Sport', 'Workout'), TYPE_COL.sport],
      ['task', t('Tâches', 'Tasks'), TYPE_COL.task],
      ['school', t('Cours et contrôles', 'Classes and tests'), TYPE_COL.school],
      ['other', t('Le reste (repas, trajets, loisirs…)',
        'Everything else (meals, commutes, free time…)'), TYPE_COL.travel]];
    const leads = [[0, t('Au début du créneau', 'When it starts')],
      [5, t('5 min avant', '5 min before')], [10, t('10 min avant', '10 min before')],
      [15, t('15 min avant', '15 min before')]];
    openDlg('<div class="dlg-head"><h3>' + t('Rappels', 'Reminders') + '</h3><span>' +
      t('Réglage de cet appareil', 'Setting for this device') + '</span></div>' +
      '<label class="pl-check pl-rem-on"><input type="checkbox" name="on"' +
      (c.on ? ' checked' : '') + '><span>' + t('Me dire ce que j\'ai à faire, au ' +
        'bon moment', 'Tell me what to do, at the right time') + '</span></label>' +
      '<div class="pl-rem-opts">' +
      '<label class="pl-flab">' + t('Quand', 'When') + '</label>' +
      '<select class="pl-input pl-wide" name="lead">' + leads.map((x) =>
        opt(String(x[0]), x[1], x[0] === c.lead)).join('') + '</select>' +
      '<label class="pl-flab">' + t('Pour quels créneaux', 'For which slots') +
      '</label><div class="pl-cats">' + kinds.map((x) => '<label class="pl-cat" ' +
        'style="--c:' + x[2] + '"><input type="checkbox" name="k-' + x[0] + '"' +
        (c.kinds[x[0]] ? ' checked' : '') + '><span>' + esc(x[1]) + '</span></label>')
        .join('') + '</div>' +
      (N && N.goalOpts ? '<label class="pl-flab">' + t('Programme du jour, le matin',
        'Your day, in the morning') + '</label><select class="pl-input pl-wide" ' +
        'name="goal">' + N.goalOpts() + '</select>' : '') + '</div>' +
      '<p class="pl-rem-note" data-perm="' + perm + '">' + permText(perm) + '</p>' +
      '<p class="pl-rem-note">' + t('Les rappels arrivent même quand Just do est ' +
        'fermé. Sur ordinateur, ton navigateur doit être ouvert, même réduit. Pour ' +
        'les avoir partout, active-les sur chaque appareil. Ouvre Just do au moins ' +
        'une fois toutes les deux semaines : ton planning reste à jour.',
      'Reminders arrive even when Just do is closed. On a computer, your browser ' +
        'must be running, even minimised. To get them everywhere, turn them on on ' +
        'each device. Open Just do at least once every two weeks to keep your ' +
        'schedule up to date.') + '</p>' +
      '<p class="pl-rem-test" role="status"></p>' +
      '<div class="dlg-actions pl-dlg-acts">' +
      '<button type="button" class="ghost" data-x="test">' + t('Essayer', 'Try it') +
      '</button><span class="sp"></span><button type="button" class="ghost" ' +
      'data-x="cancel">' + t('Annuler', 'Cancel') + '</button>' +
      '<button type="submit" class="primary">' + t('Enregistrer', 'Save') +
      '</button></div>', (dlg) => {
      const f = dlg.querySelector('form');
      const opts = dlg.querySelector('.pl-rem-opts');
      const syncOn = () => {
        const on = f.elements.on.checked;
        opts.classList.toggle('off', !on);
        opts.querySelectorAll('input, select').forEach((i) => { i.disabled = !on; });
      };
      f.elements.on.onchange = syncOn;
      syncOn();
      dlg.querySelector('[data-x="cancel"]').onclick = () => dlg.close();
      dlg.querySelector('[data-x="test"]').onclick = () => remTry(dlg);
      f.onsubmit = (e) => {
        e.preventDefault();
        const n = { on: f.elements.on.checked, lead: +f.elements.lead.value || 0,
          kinds: {} };
        REM_KINDS.forEach((x) => { n.kinds[x] = !!f.elements['k-' + x].checked; });
        const g = f.elements.goal ? f.elements.goal.value : '';
        const goal = g === 'off' ? null : +g;
        dlg.close();
        if (!n.on) {
          setRemind(n);
          render();
          toast(t('Rappels du planning désactivés.', 'Schedule reminders are off.'));
          return;
        }
        remEnable(n).then((x) => {
          if (g && N && N.goal() !== goal) N.set('goal', goal);
          remDone(x);
        });
      };
    });
  }

  /* bouton « Essayer » : une vraie notification envoyee par le serveur si
     les rappels sont actives ici, sinon un exemple donne par l'appli */
  function remTry(dlg) {
    const out = dlg.querySelector('.pl-rem-test');
    const N = notif();
    if (pushOn() && N.test) {
      const b = dlg.querySelector('[data-x="test"]');
      b.disabled = true;
      out.textContent = t('Envoi…', 'Sending…');
      N.test().then(() => {
        out.textContent = t('C\'est parti : la notification arrive dans moins ' +
          'd\'une minute, même si tu fermes Just do. ', 'On its way: the ' +
          'notification arrives in less than a minute, even if you close Just do. ') +
          N.testHint();
      }, () => {
        out.textContent = t('Impossible d\'envoyer le test pour l\'instant. ' +
          'Vérifie ta connexion et réessaie.', 'Could not send the test right now. ' +
          'Check your connection and try again.');
      }).then(() => { b.disabled = false; });
      return;
    }
    askNotifPerm(() => {
      const nm = nowMin();
      const ev = { key: 'test-' + Date.now(), start: nm, end: nm + 60,
        title: t('Exemple de rappel', 'Sample reminder'), room: '', kind: 'prod',
        focus: true };
      const note = dlg.querySelector('.pl-rem-note[data-perm]');
      const p2 = 'Notification' in window ? Notification.permission : 'none';
      if (note) {
        note.setAttribute('data-perm', p2);
        note.textContent = permText(p2);
      }
      if (notifOk()) {
        remNotify(ev, remBody(ev, Date.now()));
        out.textContent = t('Notification envoyée : regarde en haut ou dans le ' +
          'coin de ton écran.', 'Notification sent: look at the top or in the ' +
          'corner of your screen.');
      } else {
        out.textContent = t('Pas de notification possible ici : le rappel ' +
          's\'affichera en bas de l\'appli, comme ce message.', 'No notification ' +
          'possible here: the reminder will show at the bottom of the app, like ' +
          'this message.');
      }
      vib([120, 60, 120]);
    });
  }

  function remStart() {
    clearInterval(remTimer);
    remTimer = setInterval(() => {
      remCheck();
      if (pushDay && pushDay !== todayKey()) newDayPlan();
    }, 20000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (pushT) pushPlan(true);
        return;
      }
      pushPlan();
      const late = (remPending || []).filter((x) => Date.now() < x.at + REM_LATE);
      remPending = null;
      remCheck(late);
    });
    setTimeout(remCheck, 1500);
    /* ouverte par « Lancer un Pomodoro » : la bonne page tout de suite, le
       minuteur part une fois le planning a jour */
    if (/^#focus=/.test(window.location.hash || '') && window.setView) {
      setTimeout(() => window.setView('pomo'), 0);
    }
    /* le planning est a jour (apres la premiere synchro) : la liste part */
    const ready = () => { pushPlan(); focusFromHash(); };
    if (window.JustDoSyncPending) document.addEventListener('justdo:synced', ready, { once: true });
    else setTimeout(ready, 0);
    window.addEventListener('hashchange', focusFromHash);
    /* clic sur une notification de rappel, ou rappel recu (voir sw.js) */
    const sw = navigator.serviceWorker;
    if (sw && sw.addEventListener) {
      sw.addEventListener('message', (e) => {
        const m = e.data;
        if (!m || m.type !== 'justdo-notif') return;
        if (m.kind === 'due') remCheck();
        else if (m.kind === 'plan' && m.action === 'pomo') focusKey(m.key);
        else if (m.kind === 'plan') openPlanView();
      });
    }
  }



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
    ui.lastNowDay = null;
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

  /* au lancement (et apres la synchro) : semaine d'une ancienne version
     adoptee telle quelle, calendrier des vacances a jour. Ecrit sans changer
     la date de modification, comme loadData. */
  function repairOnLoad() {
    if (!D.wk) {
      const before = JSON.stringify(D);
      try {
        adoptWeek();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(D));
      } catch (e) {
        D = JSON.parse(before);         /* on garde la semaine telle quelle */
        D.wk = 1;
      }
    }
    refreshHolidays(false);
  }

  /* appele par compte.js apres une fusion avec le cloud */
  window.planReload = function () {
    D = loadData();
    repairOnLoad();
    pushPlan();
    const r = root();
    if (r && !r.classList.contains('hidden') && r.style.display !== 'none') {
      const a = document.activeElement;
      if (a && a.closest && a.closest('.pl-quick')) ui.focusQuick = true;
      render();
    }
  };

  /* lecture seule pour l'accueil : resume du jour */
  window.JustDoPlan = {
    /* rappels (notif.js) : reglage de cet appareil, fenetre, liste a envoyer */
    remindCfg: remindCfg,
    setRemind: setRemind,
    openRemind: openRemind,
    pushPlan: function () { pushPlan(); },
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
    /* prochain controle (accueil), s'il est dans les 3 semaines */
    exam: function () {
      const e = examsUp()[0];
      const st = e ? exState(e) : null;
      if (!st || st.n > 21) return null;
      return { days: st.n, tag: dMinus(st.n), name: exName(e), color: exCol(e),
        when: cap(whenTxt(e.date, e.start)), text: st.text };
    },
    today: function () {
      if (!hasRoutine() || D.mode === 'list') return null;
      const d = day0();
      const slots = slotsOn(d);
      const nm = nowMin();
      const next = timelineOn(d).find((s) => s.end > nm && s.type !== 'sleep') || null;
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
      const slots = timelineOn(d).filter((s) => !(s.gen && isWakeSlot(s)));
      const nm = nowMin();
      const m = currentMoment(slots, nm);
      if (!m) return null;
      const s = m.kind === 'slot' ? m.s : m.next;
      const pack = (x) => x ? {
        title: x.title || typeLabel(x.type), type: x.type,
        typeLabel: typeLabel(x.type), color: colOf(x),
        start: toHHMM(x.start), end: toHHMM(x.end),
        startMin: x.start, endMin: x.end,
        focus: x.task ? (x.task.done || x.type === 'sport' ? null : x.title)
          : (x.type === 'prod' || x.type === 'task') &&
          !unitsOf(x).every((u) => isDone(k, u)) ? focusTitleOf(x, k) : null,
        /* tache : Focus la cochera a la fin (« date|id ») */
        ref: x.task ? k + '|' + x.task.id : '',
        mins: x.end - x.start, ifThen: x.ifThen || '',
        id: x.task || x.src === 'exam' ? '' : x.id
      } : null;
      return {
        kind: m.kind, nowMin: nm, slot: pack(s),
        after: m.kind === 'slot' ? pack(slots.find((x) => x.start >= m.s.end &&
          x !== m.s) || null) : null,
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
    remStart();
    r.addEventListener('click', onClick);
    r.addEventListener('change', onChange);
    r.addEventListener('submit', (e) => {
      const f = e.target.closest('form[data-form="quick"]');
      if (!f) return;
      e.preventDefault();
      quickAdd(f);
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
