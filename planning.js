/* Just do - planning.js v1.13.0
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
    exam: svg('<path d="M12 4.5L2.5 9 12 13.5 21.5 9z"/>' +
      '<path d="M6.5 11v5c3 2.4 8 2.4 11 0v-5M21.5 9v5"/>'),
    cards: svg('<rect x="8" y="3" width="13" height="15" rx="2.5"/>' +
      '<path d="M16 21H5.5A2.5 2.5 0 0 1 3 18.5V8"/>'),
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
      fixedSport: fixedSport, focusMax: 2, focusDur: 0, abEven: 'A',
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

  /* ---------- Controles et examens (voir 4d) ----------
     { id, kind: 'test' (controle) ou 'exam', form: '', 'partiel' ou 'oral'
       (quel examen), subject, chap: [chapitres], topic (les memes sur une
       ligne, pour les versions d'avant la v1.11.0), date, start, end (null :
       sans heure), offs: [7, 3, 1] (jours avant), dur (minutes d'une
       revision), res: '', 'ok', 'mid' ou 'ko' (comment ca s'est passe), ts } */
  const EX_DEF = {
    test: { offs: [7, 3, 1], dur: 45 },
    partiel: { offs: [21, 14, 7, 5, 3, 1], dur: 45 },
    oral: { offs: [14, 7, 5, 3, 1], dur: 45 },
    exam: { offs: [21, 14, 7, 3, 1], dur: 60 }
  };
  /* 'test', 'partiel', 'oral' ou 'exam' */
  const exForm = (e) => (e.kind === 'exam' ? e.form || 'exam' : 'test');
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  function fixExam(x) {
    if (!x || typeof x !== 'object' || !/^ex_[a-z0-9]+$/.test(x.id || '') ||
        !DATE_RE.test(x.date || '')) return null;
    const subject = String(x.subject || '').trim().slice(0, 60);
    if (!subject) return null;
    const kind = x.kind === 'exam' ? 'exam' : 'test';
    const form = kind === 'exam' && (x.form === 'partiel' || x.form === 'oral') ? x.form : '';
    const def = EX_DEF[form || kind];
    const min = (v) => (v == null || !isFinite(v) ? null
      : Math.max(0, Math.min(1439, Math.round(Number(v)))));
    const start = min(x.start);
    let end = start == null ? null : min(x.end);
    if (start != null && (end == null || end <= start)) end = Math.min(1439, start + 60);
    const offs = {};
    (Array.isArray(x.offs) ? x.offs : def.offs).forEach((n) => {
      const v = Math.round(Number(n));
      if (v >= 1 && v <= 60) offs[v] = true;
    });
    const chap = (Array.isArray(x.chap) ? x.chap : String(x.topic || '').split(/,\s+/))
      .map((c) => String(c).trim().slice(0, 60)).filter(Boolean).slice(0, 20);
    return {
      id: x.id, kind: kind, form: form, subject: subject,
      chap: chap, topic: chap.join(', ').slice(0, 80), date: x.date,
      start: start, end: end,
      offs: Object.keys(offs).map(Number).sort((a, b) => b - a),
      dur: Math.max(15, Math.min(180, Math.round(Number(x.dur)) || def.dur)),
      res: ['ok', 'mid', 'ko'].indexOf(x.res) >= 0 ? x.res : '',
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
    /* lu avec les memes regles des deux cotes : un controle note avec une
       version d'avant (sans chapitres) ne compte pas comme modifie */
    const sigEx = (v) => {
      const x = fixExam(v) || v;
      return JSON.stringify([x.kind, x.form, x.subject, x.chap, x.date, n0(x.start),
        n0(x.end), x.offs, x.dur, x.res]);
    };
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
    if (idees) idees.oublie();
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

  /* Rangement automatique (tache reportee, seance replacee) : ecrit sans
     changer aucune date. Chaque appareil fait le meme de son cote ; avec une
     date neuve, un appareil reste longtemps eteint passerait devant le
     Cloud. */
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

  /* Des plages qu'on tiendra vraiment (v1.14.0) : jamais avant le premier
     cours, une seule apres une journee de 7 h de cours, deux au plus apres
     4 h. D'abord apres les cours, puis dans un trou entre deux cours ; sans
     cours, une dans chaque moment libre. Le soir, seulement s'il n'y a rien
     d'autre ce jour-la (ou si on en veut plus de deux). Avant, jusqu'a trois
     plages vides par jour, des 7 h du matin. */
  function proposeBlocks(slots, cfg, maxNew, classes) {
    const cls = classes || [];
    const load = cls.reduce((n, c) => n + (c.end - c.start) * (c.week ? 0.5 : 1), 0);
    const max = Math.min(maxNew, load >= 420 ? 1 : load >= 240 ? 2 : 4);
    if (max <= 0) return [];
    const wakeM = toMin(cfg.wake);
    let sleepM = toMin(cfg.sleep);
    if (sleepM <= wakeM) sleepM += 1440;
    const limit = sleepM - 60;
    const forced = parseInt(cfg.focusDur, 10) || 0;
    const first = cls.length ? Math.min.apply(null, cls.map((c) => c.start)) : 0;
    const last = cls.length ? Math.max.apply(null, cls.map((c) => c.end)) : 0;
    const gaps = [];
    let cursor = first || Math.max(wakeM + 60, Math.min(570, wakeM + 180));
    const gap = (e) => {
      const s = cursor;
      if (e - s < 45) return;
      const eve = s >= 1170;
      gaps.push({ p: s, e: e, eve: eve, rank: !cls.length ? (eve ? 1 : 0) : s >= last ? (eve ? 2 : 0) : 1 });
    };
    slots.slice().sort(byStart).forEach((s) => {
      gap(Math.min(s.start, limit));
      cursor = Math.max(cursor, s.end + 15);
    });
    gap(limit);
    gaps.sort((a, b) => a.rank - b.rank || a.p - b.p);
    /* une plage par moment libre, puis une deuxieme dans les plus longs */
    const out = [];
    for (let turn = 0; turn < 3; turn++) {
      gaps.forEach((g) => {
        const room = g.e - g.p;
        if (out.length >= max || room < 45 || (forced && room < forced)) return;
        if (g.eve && out.length && maxNew < 3) return;
        const dur = forced || (room >= 95 ? 90 : Math.min(room, 60));
        out.push({ start: g.p, end: g.p + dur });
        g.p += dur + 25;
      });
    }
    return out.sort(byStart);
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
      /* une plage retiree a la main ne revient pas un peu plus loin */
      const off = Object.keys(gone).map((x) => x.split('|'))
        .filter((x) => +x[0] === pd && x[1] === 'prod').map((x) => +x[3]);
      proposeBlocks(busy[pd], cfg, maxN, classesOfDow(pd, classes)).forEach((b) => {
        if (off.some((s) => Math.abs(s - b.start) < 60)) return;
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
      const old = D.routine[d].filter((s) => s.auto && !s.user);
      const busy = kept.concat(classesOfDow(d));
      const maxN = Math.min(4, Math.max(0, parseInt(D.config.focusMax, 10) || 0));
      proposeBlocks(busy, D.config, maxN, classesOfDow(d)).forEach((b) => {
        const had = old.find((s) => s.start === b.start);
        kept.push({
          id: had ? had.id : uid(), type: 'prod', title: focusTitle(), start: b.start,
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
     raw : avec leurs vraies heures, sans laisser la place aux taches */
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
    out.sort(byStart);
    return raw ? out : withIdeas(fitBlocks(out, k), date, k);
  }

  /* ---------- Quoi faire dans une plage vide (plan-idees.js) ---------- */
  const IDEA_DAYS = 14;    /* plus loin, on ne propose rien */
  let idees = null;
  function ideas() {
    if (!idees && window.JustDoIdees) {
      idees = window.JustDoIdees.create({
        t: t, esc: esc, toHHMM: toHHMM, fmtDur: fmtDur, dkey: dkey, addD: addD, day0: day0,
        todayKey: todayKey, nowMin: nowMin, daysTo: daysTo, inDays: inDays, same: sameSubject,
        slotsOn: (d) => slotsOn(d, true), tasksOn: tasksOn, isEmpty: isEmpty, taskCol: taskCol,
        exams: examsUp, examOf: exOf, exCol: exCol, revTitle: revTitle, revId: revId, seances: revsOf,
        exKind: (e) => exKind(e).toLowerCase(),
        /* « lundi », et « lundi 18 janvier » a partir d'une semaine */
        dayName: (d) => (daysTo(todayKey(), dkey(d)) >= 7 ? fmtLong(d)
          : isEN() ? daysList()[dow(d)] : daysList()[dow(d)].toLowerCase())
      });
    }
    return idees;
  }
  /* plage proposee par l'app, dont personne n'a encore rien fait */
  function isEmpty(s) {
    return isAuto(s) && s.src === 'routine' && !!genName('prod', s.title);
  }
  function withIdeas(slots, date, k) {
    if (k < todayKey() || daysTo(todayKey(), k) > IDEA_DAYS || !ideas() || !slots.some(isEmpty)) return slots;
    const open = slots.filter((s) => !isDone(k, s.id));
    const m = ideas().pour(date, open);
    if (m) slots.forEach((s) => { if (m[s.id]) s.idea = m[s.id]; });
    return slots;
  }

  /* La plage prend le nom de ce qu'on y fait, ce jour-la seulement. Une tache
     sans heure, elle, prend l'heure de la plage ; pour un controle, c'est une
     seance de revision comme les autres. Rend ce qu'elle devient : { task }
     ou { id }. */
  function fillBlock(k, s, idea) {
    let x = idea.ref && (D.agenda[k] || []).find((y) => k + '|' + y.id === idea.ref);
    const e = !x && idea.ref && idea.exam ? exById(idea.exam) : null;
    let id = '';
    if (e) {
      const n = daysTo(k, e.date);
      x = { id: revId(e, n), title: revTitle(e), cat: 'prod', done: false, struck: false, start: null };
      addTaskOn(k, x);
      if (e.offs.indexOf(n) < 0) e.offs = e.offs.concat(n).sort((a, b) => b - a);
    }
    if (x && x.start == null) {
      x.start = s.start;
      x.end = s.end;
      /* elle avait deja ete remplie autrement */
      if (s.src === 'once') ovw(k).add = ovw(k).add.filter((y) => y.id !== s.id);
    } else {
      const o = ovw(k);
      const had = s.src === 'once' ? o.add.find((y) => y.id === s.id) : null;
      const c = had || { id: uid(), type: 'prod', start: s.start, end: s.end, from: s.id };
      c.title = String(idea.title).slice(0, 80);
      if (idea.color) c.color = idea.color; else delete c.color;
      if (!had) {
        if (s.ifThen) c.ifThen = s.ifThen;
        if (o.skip.indexOf(s.id) < 0) o.skip.push(s.id);
        o.add.push(c);
      }
      id = c.id;
    }
    save();
    return id ? { id: id } : { task: x };
  }
  /* coche un creneau ; une plage vide garde le nom de ce qu'on y a fait */
  function tickSlot(k, s) {
    const f = s.idea ? fillBlock(k, s, s.idea) : { id: s.id };
    if (f.task) setTaskDone(k, f.task, true);
    else setDone(k, f.id, true);
    save();
    return f;
  }

  /* Un focus vient de partir (ou de finir) : la plage vide en cours est pour
     lui ; sinon, la prochaine qui proposait justement ce travail. */
  const lowT = (s) => String(s || '').trim().toLowerCase();
  function takeBlock(title, color, after) {
    if (!title || !hasRoutine() || D.mode === 'list' || !ideas()) return;
    const k = todayKey();
    const nm = nowMin();
    const free = slotsOn(day0()).filter((s) => isEmpty(s) && !isDone(k, s.id));
    const same = (s) => !!s.idea && lowT(s.idea.title) === lowT(title);
    const s = free.find((y) => nm >= y.start + (after ? 5 : 0) && nm < y.end) ||
      (after ? null : free.find((y) => y.start > nm && same(y)));
    if (!s) return;
    const x = (D.agenda[k] || []).find((y) => y.start == null && !y.done && !y.struck &&
      lowT(y.title) === lowT(title));
    fillBlock(k, s, same(s) ? s.idea : { title: title, color: x ? '' : color,
      ref: x ? k + '|' + x.id : '' });
  }
  /* autant de focus que prevu : le creneau, ou la seance de revision, se
     coche tout seul. Une tache, non : on a pu y travailler sans la finir. */
  function creditSlots(title) {
    if (!title || !hasRoutine() || D.mode === 'list' || !ideas()) return;
    const k = todayKey();
    const flow = flowOn(day0());
    const T = ideas().temps(k, flow);
    const s = flow.find((y) => (y.task ? exOf(y.task) && !y.task.struck
      : y.type === 'prod' && !(y.items && y.items.length)) && !slotDone(y, k) &&
      T[y.id] && T[y.id].on >= T[y.id].n && ideas().noms(y).indexOf(lowT(title)) >= 0);
    if (!s) return;
    if (s.task) { setTaskDone(k, s.task, true); save(); } else tickSlot(k, s);
    const say = () => toast(evName(s) + t(' : fait comme prévu, c\'est coché dans ton planning.',
      ': done as planned, ticked in your schedule.'));
    if (window.JustDoAfter) window.JustDoAfter(say, 1800); else say();
  }
  function onPomo(e) {
    const d = e.detail || {};
    const P = d.type === 'start' && window.JustDoPomo ? window.JustDoPomo.get() : null;
    if (P && P.mode === 'focus') takeBlock(P.subj, P.color, false);
    else if (d.type === 'done' && d.wasFocus) {
      takeBlock(d.subj, '', true);
      if (!d.silent) creditSlots(d.subj);
    }
    const r = root();
    if (r && !r.classList.contains('hidden') && screenNow() === 'board') render();
  }

  const tasksOn = (date) => D.agenda[dkey(date)] || [];
  /* « maths 17h » n'a pas d'heure de fin : on compte une heure */
  const taskEnd = (x) => (x.end != null && x.end > x.start ? x.end : x.start + 60);
  const isAuto = (s) => s.type === 'prod' && s.auto && !(s.items && s.items.length);

  /* Une « plage de concentration » proposee par l'app laisse sa place aux
     taches et aux controles a heure fixe poses dedans (sinon les deux
     s'affichaient l'un sur l'autre, avec deux rappels). S'il reste au moins
     30 minutes, elle garde le reste. */
  function fitBlocks(slots, k) {
    const tk = (D.agenda[k] || []).filter((x) => x.start != null && !x.struck)
      .map((x) => ({ start: x.start, end: taskEnd(x) }))
      .concat(examsOn(k).filter((e) => e.start != null),
        slots.filter((s) => s.src === 'once' && s.type === 'prod' && s.from));
    if (!tk.length) return slots;
    const out = [];
    slots.forEach((s) => {
      const hit = isAuto(s) && !(D.done[k] && D.done[k][s.id])
        ? tk.filter((x) => overlaps(x.start, x.end, s.start, s.end)) : [];
      if (!hit.length) { out.push(s); return; }
      const left = freeIn(s.start, s.end, hit).filter((g) => g[1] - g[0] >= 30)
        .sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]) || a[0] - b[0])[0];
      if (left) out.push(Object.assign({}, s, { start: left[0], end: left[1] }));
    });
    return out.sort(byStart);
  }

  /* tout ce qui a une heure ce jour-la, dans l'ordre : les creneaux, les
     taches a heure fixe et les controles qui ne tombent pas sur un cours */
  function flowOn(date, slots) {
    const out = (slots || slotsOn(date)).slice();
    let raw = null;
    tasksOn(date).forEach((x) => {
      if (x.start == null) return;
      const ev = {
        id: x.id, src: 'task', task: x, type: TYPE_COL[x.cat] ? x.cat : 'task',
        title: x.title, start: x.start, end: taskEnd(x),
        open: !(x.end != null && x.end > x.start), color: taskCol(x), ifThen: ''
      };
      /* elle prend toute la place d'une plage qui avait un « si… alors… » :
         ton plan reste affiche */
      if (!x.struck) {
        raw = raw || slotsOn(date, true);
        const b = raw.find((s) => isAuto(s) && s.ifThen &&
          overlaps(s.start, s.end, ev.start, ev.end));
        if (b && !out.some((s) => s.id === b.id)) ev.ifThen = b.ifThen;
      }
      out.push(ev);
    });
    examsOn(dkey(date)).forEach((e) => {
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
      /* « 2-3pm », « 2pm-3:30pm », « 11am to 1pm » */
      ok = cut('(?:from )?(\\d{1,2})(?::(\\d{2}))? ?(am|pm)? ?(?:-|–|to) ?' +
        '(\\d{1,2})(?::(\\d{2}))? ?(am|pm)', (r, before) =>
        span([pm(r[0], r[2] || r[5]), r[1], pm(r[3], r[5]), r[4]], before)) ||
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
  const examIn = (w) => (w ? exFromText(w.title) : null);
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
    const what = revWhat(x, 2);
    if (what) meta.push(esc(meta.length ? what : cap(what)));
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
      esc(x.title) + '</span>' + exBadge(x, k) + (meta.length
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
        /* un controle : seulement sa prochaine seance */
        const ex = exOf(x) ? exIdOf(x) : '';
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
      exBar() + remBannerHtml();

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
      '<div class="pl-export-row">' + remindBtn() + (counted.length ? btn('export',
        t('Exporter ma journée', 'Export my day'), ICO.share, 'pl-btn-ghost') : '') + '</div>';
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
      const line = () => root().querySelector('.pl-quick');
      openExam({ kind: ex.kind, subj: ex.subj, date: k, start: w.start, end: w.end,
        done: () => {
          const f = line();
          if (f) { f.elements.q.value = ''; quickRead(f); }
        },
        plain: () => {
          const f = line();
          if (f) { f.elements.q.value = raw; quickAdd(f, true); }
        } });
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
        title: s.exam ? exName(s.exam) : evName(s),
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
      '<label class="pl-big pl-big-file">' + ICO.file + '<span><b>' +
      t('Importer un fichier', 'Import a file') + '</b><small>' +
      t('PDF de Pronote, capture d\'écran ou .ics',
        'PDF, screenshot or .ics calendar') + '</small></span>' + fileIn() +
      '</label></div>' +
      '<button type="button" class="pl-link" data-act="noclass">' +
      t("Je n'ai pas cours / passer cette étape",
        "I have no classes / skip this step") + '</button>' +
      '<p class="pl-fine">' + t('Tout est lu sur ton appareil : ton fichier ' +
        "n'est envoyé nulle part. Il faut juste une connexion pour lire une " +
        'photo ou un PDF.', 'Everything is read on your device: your file is ' +
        'never uploaded. Reading a photo or a PDF just needs a connection.') + '</p>' +
      '</section>';
  }

  /* image, PDF ou calendrier : edt.js reconnait le fichier a son contenu.
     Pas de filtre « accept » : beaucoup de telephones grisent les .ics */
  const fileIn = () => '<input type="file" data-in="file" hidden>';

  /* ---------- Lecture de la photo en cours ---------- */
  function scanHtml() {
    const s = ui.scan || { pct: 0, msg: '' };
    if (s.pages) {
      return headHtml(t('Quelle page ?', 'Which page?'),
        t('Ton PDF en contient plusieurs. Touche celle de ton emploi du temps.',
          'Your PDF has several. Tap the one with your timetable.'),
        btn('restart', t('Annuler', 'Cancel'), '', '')) +
        '<section class="pl-pages">' + s.pages.map((p, i) => '<button type="button" ' +
          'data-act="pdfPage" data-i="' + i + '"><img alt="" src="' + p.url + '"><b>' +
          t('Page ', 'Page ') + p.n + '</b></button>').join('') + '</section>';
    }
    if (s.err) {
      return headHtml(t('Lecture impossible', 'Could not read it'), '', '') +
        '<section class="pl-hero pl-scan">' +
        '<p class="pl-scan-err">' + esc(s.err) + '</p>' +
        '<div class="pl-row-act">' +
        btn('manual', t('Saisir à la main', 'Enter by hand'), ICO.pen,
          'pl-btn-primary') +
        '<label class="pl-btn">' + ICO.file + '<span>' +
        t('Autre fichier', 'Another file') + '</span>' + fileIn() + '</label>' +
        btn('restart', t('Retour', 'Back'), '', '') +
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
        ? t('Importé depuis ton calendrier. Corrige si besoin.',
          'Imported from your calendar. Fix anything if needed.')
      : dr.source === 'pdf'
        ? t('Lu dans ton PDF. Vérifie, et corrige si besoin.',
          'Read from your PDF. Check it, and fix anything if needed.')
        : t('Touche les cases de tes heures de cours. La matière est facultative.',
          'Tap the cells of your class hours. The subject is optional.');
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
      '<label class="pl-link">' + t('Importer une image, un PDF ou un .ics',
        'Import an image, a PDF or an .ics') + fileIn() + '</label>' +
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
      l.href = 'grille.css?v=1.13.0';
      l.onload = res;
      l.onerror = res;
      document.head.appendChild(l);
    });
    const js = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'grille.js?v=1.13.0';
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
        ? t('Importé depuis ton calendrier. Corrige si besoin.',
          'Imported from your calendar. Fix anything if needed.')
      : dr.source === 'pdf'
        ? t('Lu dans ton PDF. Vérifie, et corrige si besoin.',
          'Read from your PDF. Check it, and fix anything if needed.')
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
      '<label class="pl-link">' + t('Importer une image, un PDF ou un .ics',
        'Import an image, a PDF or an .ics') + fileIn() + '</label>' +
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
        (ex.length ? ', ' + ex.map(exName).join(', ') : '')) + '"><small>' +
        shortDays()[i].charAt(0) + '</small><b>' + d.getDate() + '</b><i class="' + mark +
        '"></i></button>';
    }
    return '<div class="pl-strip">' + arrow('weekPrev', t('Semaine précédente',
      'Previous week'), ICO.left) + h + arrow('weekNext', t('Semaine suivante',
      'Next week'), ICO.right) + '</div>';
  }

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
      (D.view === 'month' ? '' : lightHtml()) +
      '<div class="pl-view pl-in-' + ui.dir + '" data-noswipe>' +
      (D.view === 'week' ? weekHtml() : D.view === 'month' ? monthHtml() :
        dayHtml()) + '</div>' +
      '<div class="pl-tools">' +
      (day ? '' : btn('addTask', t('Ajouter une tâche', 'Add a task'), ICO.plus,
        'pl-btn-primary') + btn('exAdd', t('J\'ai un contrôle', 'I have a test'),
        ICO.exam, 'pl-btn-ghost')) + remindBtn() +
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
      '<label class="pl-btn pl-btn-ghost">' + ICO.file + '<span>' +
      t('Importer un EDT', 'Import timetable') + '</span>' + fileIn() + '</label>' +
      btn('ics', t('Ajouter à mon agenda', 'Add to my calendar'), ICO.calAdd,
        'pl-btn-ghost', ' title="' + t('Ton calendrier te prévient 10 min avant chaque créneau',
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
  const colOf = (s) => s.color || (s.idea && s.idea.color) || TYPE_COL[s.type] || '#9aa4ff';

  /* Bouton Focus : lance le Pomodoro sur ce creneau ou cette tache
     (seulement aujourd'hui, et pas une fois l'heure passee) */
  /* le bouton d'un creneau : le Pomodoro, ou les cartes si c'est l'idee */
  function slotFocus(s, k) {
    if (s.idea && s.idea.kind === 'cards') {
      return '<button type="button" class="pl-focus" data-fcx-a="tout">' + ICO.play + '<span>' +
        t('Réviser', 'Review') + '</span></button>';
    }
    return focusBtn(s.task ? s.title : focusTitleOf(s, k), colOf(s), s.open ? 0 : s.end - s.start, refOf(s, k));
  }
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
      (x.struck ? ' is-struck' : '') + '" style="--c:' + taskCol(x) + '">' +
      '<button type="button" class="pl-chk" data-act="taskDone" data-k="' + k +
      '" data-id="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" ' +
      'aria-label="' + t('Fait', 'Done') + '">' + ICO.check + '</button>' +
      '<button type="button" class="pl-task-main" data-act="taskEdit" data-k="' +
      k + '" data-id="' + esc(x.id) + '"><span class="pl-task-t">' +
      esc(x.title) + '</span>' + exBadge(x, k) + (x.start != null
        ? '<span class="pl-task-h' + (k === todayKey() && !x.done && !x.struck &&
          taskEnd(x) <= nowMin() ? ' is-late' : '') + '">' + ICO.clock + toHHMM(x.start) +
          (x.end != null && x.end > x.start ? ' – ' + toHHMM(x.end) : '') +
          '</span>' : '') + (revWhat(x) ? '<span class="pl-task-h">' + esc(cap(revWhat(x))) +
          '</span>' : '') + '</button>' +
      (k === todayKey() && !x.done && !x.struck
        ? focusBtn(x.title, taskCol(x),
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
    const fill = s.src === 'once' && s.type === 'prod' && !!s.from;
    if (s.idea) a.push(esc(s.idea.why));
    if (s.type !== 'school' && s.type !== 'task' && !s.task && !s.gen && !fill && s.title &&
      s.title !== typeLabel(s.type)) a.push(typeLabel(s.type));
    if (!s.open && s.end > s.start && !(s.gen && isBedSlot(s))) a.push(fmtDur(s.end - s.start));
    if (s.room) a.push(esc(s.room));
    if (s.week) a.push(t('Sem. ', 'Wk ') + s.week);
    if (s.src === 'once' && !fill) a.push(t('ce jour', 'this day'));
    if (s.src === 'exam' && s.exam.topic) a.push(esc(s.exam.topic));
    if (s.task && revWhat(s.task)) a.push(esc(revWhat(s.task)));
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
  const openAttr = (s, k) => 'data-act="' + (s.task ? 'taskEdit'
    : s.src === 'exam' ? 'exOpen' : 'slot') + '" data-k="' + k + '" data-id="' +
    esc(s.src === 'exam' ? s.exam.id : s.id) + '"';
  const canFocus = (s, k, past) => (s.task ? s.type !== 'sport'
    : s.type === 'prod' || s.type === 'task') && !past &&
    k === todayKey() && !slotDone(s, k) && !(s.task && s.task.struck);
  const refOf = (s, k) => (s.task ? k + '|' + s.id : (s.idea && s.idea.ref) || '');
  /* pomodoros d'une duree : 90 min = 3 */
  const estOf = (mins) => (!mins ? 1 : ideas() ? ideas().but(mins).n : Math.max(1, Math.round(mins / 30)));
  /* un conseil a la fois : ecrire quoi faire, ou se preparer a la flemme */
  const tipHtml = (s) => '<span class="pl-ev-if add">+ ' + (s.idea
    ? t('Y faire autre chose', 'Do something else') : isAuto(s)
    ? t('Écris ce que tu vas y faire', 'Write what you will do')
    : t('Un plan contre la flemme', 'A plan for lazy moments')) + '</span>';

  function slotRow(s, k, state) {
    const done = slotDone(s, k);
    const dur = Math.max(0, s.end - s.start);
    const soft = s.type === 'sleep' || s.type === 'meal' || s.type === 'travel';
    const sub = slotSub(s, k);
    const bed = s.gen && isBedSlot(s);
    return '<li class="pl-ev t-' + s.type + (done ? ' is-done' : '') + (soft ? ' is-soft' : '') +
      (state.past ? ' is-past' : '') + (s.type === 'school' ? ' is-class' : '') +
      (s.task ? ' is-task' : '') + (s.exam ? ' is-exam' : '') + (s.idea ? ' is-idea' : '') +
      (s.task && s.task.struck ? ' is-struck' : '') +
      '" style="--c:' + colOf(s) + ';--h:' + (soft ? 36 : 46 + Math.round(Math.min(180, dur) / 9)) +
      'px" data-s="' + s.start + '" data-e="' + (bed ? s.start : s.end) + '">' +
      '<div class="pl-ev-time"><b>' + toHHMM(s.start) + '</b>' +
      (soft || s.open ? '' : '<span>' + toHHMM(s.end) + '</span>') + '</div>' +
      '<div class="pl-ev-card"><button type="button" class="pl-ev-main" ' + openAttr(s, k) + '>' +
      '<span class="pl-ev-title">' + esc(evName(s)) + '</span>' + exMark(s, k) +
      (sub ? '<span class="pl-ev-sub">' + sub + '</span>' : '') +
      (state.T && ideas() ? ideas().points(state.T[s.id], k === todayKey() && !state.past && !done &&
        !(s.idea && s.idea.kind === 'cards')) : '') +
      (s.ifThen ? '<span class="pl-ev-if"><b>' + t('Ton plan :', 'Your plan:') + '</b> ' +
        esc(s.ifThen) + '</span>' : state.hint ? tipHtml(s) : '') + '</button>' +
      (canFocus(s, k, state.past) ? slotFocus(s, k) : '') +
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
    return evName(s);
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

  const evName = (s) => (s.idea ? s.idea.title : s.title || typeLabel(s.type));
  function nowHtml(m, nm, k, flow, tip, T) {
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
      const how = s.task ? revHow(s.task) : '';
      const sub = slotSub(s);
      /* un Focus tourne deja : on y retourne au lieu d'en relancer un */
      const run = typeof window.pomoFocusOn === 'function' && window.pomoFocusOn();
      const go = !canFocus(s, k, false) ? '' : run
        ? '<button type="button" class="pl-focus" data-act="pomo">' + ICO.clock + '<span>' +
          t('Voir le minuteur', 'See the timer') + '</span></button>'
        : slotFocus(s, k);
      const tick = canTick(s) ? '<button type="button" class="pl-now-ok" ' + tickAttr(s, k, false) +
        '>' + ICO.check + '<span>' + (done ? t('Fait', 'Done') : t('C\'est fait', 'Mark done')) +
        '</span></button>' : '';
      return wrap(done ? ' is-done' : '', top(t('Maintenant', 'Now')) +
        '<button type="button" class="pl-now-main" ' + openAttr(s, k) + '><b>' + esc(evName(s)) +
        '</b>' + exMark(s, k) + '<span>' + toHHMM(s.start) +
        (s.open ? '' : ' – ' + toHHMM(s.end)) + (sub ? ' · ' + sub : '') + '</span>' +
        (T && ideas() ? ideas().points(T[s.id], !(s.idea && s.idea.kind === 'cards')) : '') +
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

  /* cartes a reviser aujourd'hui : avec ce qu'il y a a faire */
  function cardsRow(n) {
    return '<li class="pl-task pl-fcs" style="--c:#9aa4ff"><span class="pl-fcs-i" aria-hidden="true">' +
      ICO.cards + '</span><button type="button" class="pl-task-main" data-fcx-a="tout"><span class="pl-task-t">' +
      n + ' ' + (n > 1 ? t('cartes à réviser', 'cards to review') : t('carte à réviser', 'card to review')) +
      '</span></button><button type="button" class="pl-focus" data-fcx-a="tout">' + ICO.play + '<span>' +
      t('Réviser', 'Review') + '</span></button></li>';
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
    const T = ideas() ? ideas().temps(k, flow) : null;
    const mins = window.JustDoIdees ? window.JustDoIdees.minutes(k) : 0;
    const cards = isToday && window.JustDoEtudes ? window.JustDoEtudes.reste() : 0;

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
      !s.task && !s.ifThen && !slotDone(s, k)) || null;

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
      return h + slotRow(s, k, { past: past || k < tk, future: future, hint: s === tip, T: T });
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
    if (mins) info.push('<b>' + fmtDur(mins) + '</b>' + t(' de focus', ' of focus'));
    const pct = pr.total ? Math.round(pr.done / pr.total * 100) : 0;

    return '<div class="pl-day' + (isToday ? ' is-today' : '') + '" data-sig="' +
      esc(isToday ? daySig(flow, nm) : '') + '">' + holiAskHtml() +
      (hol ? holiBanner(hol, k) : '') + exDayHtml(k) +
      '<div class="pl-day-head"><div><h3>' + esc(cap(fmtLong(date))) + '</h3><p>' +
      info.join(' · ') + '</p></div>' + (isToday ? '' : '<button type="button" class="pl-today" ' +
        'data-act="today">' + t("Aujourd'hui", 'Today') + '</button>') +
      (pr.total && !future ? '<div class="pl-ring" style="--p:' + pct + '" title="' +
        t('Faits ce jour', 'Done this day') + '"><b>' + pr.done + '/' + pr.total + '</b></div>' : '') +
      '</div><div class="pl-side">' + (mom ? nowHtml(mom, nm, k, flow, tip, T) : '') +
      (isToday ? remBannerHtml() : '') +
      /* un jour passe sans tache : rien a montrer */
      (!todo.length && k < tk ? '' : '<section class="pl-todo is-day">' +
        (todo.length || cards ? '<div class="pl-todo-head"><h4>' + t('À faire', 'To do') + '</h4></div>' +
          '<ul class="pl-tasks">' + (cards ? cardsRow(cards) : '') +
          todo.map((x) => taskRow(x, k)).join('') + '</ul>' : '') +
        (k < tk ? '' : quickForm(k) + exBar()) + '</section>') +
      '</div><section class="pl-flow">' + (isToday && (rest.length || gone.length)
        ? '<div class="pl-todo-head"><h4>' + (rest.length ? t('La suite', 'Coming up') : '') +
          '</h4>' + pastBtn + '</div>' : '') +
      (flow.length ? (list ? '<ol class="pl-tl">' + list + '</ol>' : '')
        : '<p class="pl-empty">' + t('Aucun créneau ce jour.', 'No slots this day.') + '</p>') +
      '</section></div>';
  }

  /* ---------- Vue Semaine : la mise en page est dans plan-semaine.js ---------- */
  /* ce que montre une colonne : ni coucher ni reveil, ni tache barree */
  const weekFlow = (d) => flowOn(d).filter((s) => !(s.type === 'sleep' && s.gen) &&
    !(s.task && s.task.struck));
  const weekSig = () => dkey(weekStart(ui.cursor)) + '|' + daySig(weekFlow(day0()), nowMin());

  function weekHtml() {
    const S = window.JustDoSemaine;
    if (!S) return '';
    const a = weekStart(ui.cursor);
    const tk = todayKey();
    const names = shortDays();
    const nm = nowMin();
    const days = names.map((name, i) => {
      const d = addD(a, i);
      const k = dkey(d);
      const flow = weekFlow(d);
      const mom = k === tk ? currentMoment(flow, nm) : null;
      const T = ideas() && k <= tk ? ideas().temps(k, flow) : {};
      const tasks = tasksOn(d).filter((x) => !x.struck);
      const pr = progress(d);
      const hol = holidayOf(k);
      return {
        k: k, name: name, num: d.getDate(), label: fmtLong(d), today: k === tk, past: k < tk,
        holi: hol ? hol.title : '', pct: (pr.total ? pr.done / pr.total : 0).toFixed(3),
        chips: examsOn(k).map((e) => '<button type="button" class="pl-wexam" style="--c:' +
          exCol(e) + '" data-act="exOpen" data-id="' + esc(e.id) + '" title="' + esc(exName(e)) + '">' +
          ICO.exam + '<span>' + esc(exName(e)) + '</span></button>').concat(tasks.length
          ? ['<button type="button" class="pl-wtasks" data-act="openDay" data-k="' + k + '">' +
            tasks.filter((x) => x.done).length + '/' + tasks.length + ' ' +
            t(tasks.length > 1 ? 'tâches' : 'tâche', tasks.length > 1 ? 'tasks' : 'task') + '</button>'] : []),
        ev: flow.map((s) => {
          const done = slotDone(s, k);
          const name = s.exam ? exName(s.exam) : evName(s);
          const at = toHHMM(s.start) + (s.open ? '' : ' – ' + toHHMM(s.end));
          const f = T[s.id] && T[s.id].min ? fmtDur(T[s.id].min) + t(' de focus', ' of focus') : '';
          return {
            s: s.start, e: Math.max(s.end, s.start + 15), color: colOf(s), attr: openAttr(s, k),
            title: isEmpty(s) && !s.idea ? t('Focus', 'Focus') : name,
            sub: [f || toHHMM(s.start), s.room].filter(Boolean).join(' · '),
            label: [name, at, s.idea ? s.idea.why : '', s.room, f, done ? t('fait', 'done') : '']
              .filter(Boolean).join(', '),
            cls: 't-' + s.type + (isEmpty(s) ? ' is-empty' : '') + (s.task ? ' is-task' : '') +
              (done ? ' is-done' : '') + (s.exam ? ' is-exam' : '') +
              (mom && mom.kind === 'slot' && mom.s === s ? ' is-now' : '') +
              (k === tk && nm >= s.end ? ' is-past' : '')
          };
        })
      };
    });
    ui.wkSig = weekSig();
    return S.html({ days: days, now: days.some((d) => d.today) ? nm : -1, t: t, esc: esc,
      hhmm: toHHMM, en: isEN(), plus: ICO.plus });
  }

  /* Semaine d'avant la v1.14.0 : jusqu'a trois plages vides par jour, parfois
     avant le premier cours. On propose une fois d'en garder moins. */
  function heavy() {
    if (D.config.light || !D.routine) return 0;
    let n = 0;
    let many = false;
    D.routine.forEach((list, d) => {
      const cls = classesOfDow(d);
      const first = cls.length ? Math.min.apply(null, cls.map((c) => c.start)) : 0;
      const L = list.filter((s) => isAuto(s) && !s.user && genName('prod', s.title));
      n += L.length;
      if (L.length > 2 || L.some((s) => s.start < first)) many = true;
    });
    return many && n >= 7 ? n : 0;
  }
  function lightHtml() {
    const n = heavy();
    return !n ? '' : '<section class="pl-light"><div><b>' + t('Ta semaine a ' + n + ' plages de concentration',
      'Your week has ' + n + ' focus blocks') + '</b><p>' + t('C\'est beaucoup, et la plupart restent vides. ' +
        'Garde les plus utiles : une ou deux par jour, après les cours. Tes propres créneaux ne bougent pas.',
      'That is a lot, and most stay empty. Keep the most useful ones: one or two a day, after classes. ' +
        'Your own slots do not move.') + '</p></div><div class="pl-light-a">' +
      '<button type="button" class="pl-btn pl-btn-primary" data-act="light"><span>' +
      t('Alléger ma semaine', 'Lighten my week') + '</span></button><button type="button" class="pl-link" ' +
      'data-act="lightNo">' + t('Garder comme ça', 'Keep it as is') + '</button></div></section>';
  }
  function lighten() {
    const was = heavy();
    const snapshot = JSON.stringify(D);
    D.config.focusMax = Math.min(2, parseInt(D.config.focusMax, 10) || 0);
    D.config.light = 1;
    reproposeFocus();
    save();
    render();
    const n = D.routine.reduce((m, l) => m + l.filter((s) => isAuto(s) && !s.user).length, 0);
    toast(n + t(' plages au lieu de ', ' blocks instead of ') + was + '.', t('Annuler', 'Undo'), () => {
      D = normalize(JSON.parse(snapshot));
      D.config.light = 1;
      save();
      render();
    }, 9000);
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
        if (!x.done && !x.struck) up.push([k, x.title, taskCol(x), 1, revWhat(x, 1)]);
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
        '<span class="pl-task-t">' + esc(p[1]) + (p[4] ? '<small>' + esc(cap(p[4])) +
          '</small>' : '') + '</span></button></li>')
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
      const key = dkey(weekStart(ui.cursor));
      if (box && ui.wk && ui.wk.k === key) box.scrollLeft = ui.wk.x;
      else if (td && box && box.scrollWidth > box.clientWidth) {
        box.scrollLeft = Math.max(0, td.offsetLeft - box.querySelector('.pl-waxis').offsetWidth - 6);
      }
      ui.wk = box ? { k: key, x: box.scrollLeft } : null;
      if (box) box.addEventListener('scroll', () => { ui.wk = { k: key, x: box.scrollLeft }; }, { passive: true });
    } else ui.wk = null;
  }

  /* toutes les 30 s : le temps qui reste, sans tout redessiner */
  function tickNow() {
    const r = root();
    if (!r || r.classList.contains('hidden') || r.offsetParent === null) return;
    if (screenNow() !== 'board') return;
    if (D.view === 'week') {
      const box = r.querySelector('.pl-week');
      if (!box) return;
      if (ui.wkSig !== weekSig()) render();
      else window.JustDoSemaine.tick(box, nowMin(), toHHMM);
      return;
    }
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
    const pm = now.querySelector('.pl-pom');
    if (pm && mom.s) pm.outerHTML = ideas().points(ideas().temps(todayKey(), flow)[mom.s.id], true);
  }



  /* =====================================================================
     4d. CONTROLES ET EXAMENS
     L'eleve note la matiere et la date ; l'app place les seances de
     revision les jours d'avant, dans les vrais trous, avec quoi faire a
     chaque fois. Elles sont dans l'agenda (id « rv_<controle>_<jours
     avant> ») : elles se cochent, se deplacent, previennent et se
     synchronisent comme les autres taches. Le lien avec le controle est dans
     leur id : une version plus ancienne de l'app ne le perd pas. Une seance
     manquee est replacee toute seule avant le controle (catchUp).
     ===================================================================== */
  const EX_OFFS = [21, 14, 7, 5, 3, 2, 1];
  const EX_DURS = [30, 45, 60, 90];
  /* sur combien de jours on etale quand le nombre de seances change */
  const EX_SPAN = { test: 12, partiel: 28, oral: 21, exam: 60 };
  const EX_MAX = 24;
  const EX_KINDS = () => [['test', t('Contrôle', 'Test'), '#ffb86b'],
    ['partiel', t('Partiel', 'Final'), '#6fa8ff'], ['oral', t('Oral', 'Oral'), '#c58bff'],
    ['exam', t('Bac, concours', 'Big exam'), '#ff6b6f']];
  const EX_ALIAS = { test: 'test', controle: 'test', partiel: 'partiel', oral: 'oral',
    exam: 'exam', concours: 'exam' };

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
  const liveRevs = (e) => revsOf(e).filter((p) => !p[1].struck);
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
     d'abord), puis celles des autres controles. « Cours » (heures marquees
     sans la matiere, grille.js) n'en est pas une. */
  function subjectNames() {
    const all = [];
    const add = (name, min) => {
      const s = String(name || '').trim();
      if (/^(?:cours|class|classe|lesson)$/i.test(s)) return;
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
      /^(?:(?:contr[ôo]le|interro(?:gation)?|examen|[ée]valuation|test|partiel|oral|colle|kh[ôo]lle)\s+(?:de\s+|en\s+|d['’]\s*)|dst?\s+(?:de\s+|d['’]\s*)?)(?=\S)/i, '');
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

  /* ---------- Quoi faire a chaque seance ----------
     D'abord sortir le cours de sa tete, puis des exercices, puis un sujet
     en entier, et a la fin seulement ses erreurs. Rien n'est enregistre :
     tout vient du rang de la seance (une seance deplacee suit). */
  const EX_LAB = (oral, k) => (oral ? {
    mem: t('à voix haute, sans notes', 'out loud, no notes'),
    exo: t('répondre aux questions pièges', 'answer the tricky questions'),
    sujet: t('passer l\'oral en entier', 'run the whole oral'),
    err: t('les passages qui accrochent', 'the parts that trip you up')
  } : {
    mem: t('refaire le cours de mémoire', 'rewrite the lesson from memory'),
    exo: t('exercices, cours fermé', 'exercises, notes closed'),
    sujet: t('un sujet en temps réel', 'a full paper, timed'),
    err: t('relire tes erreurs', 'go over your mistakes')
  })[k];
  const EX_HOW = (oral, k) => (oral ? {
    mem: t('Debout, notes retournées. Quand tu bloques, regarde, puis recommence la phrase.',
      'Stand up, notes face down. When you get stuck, look, then say the sentence again.'),
    exo: t('Écris 5 questions qu\'on pourrait te poser. Réponds à voix haute, en 1 minute chacune.',
      'Write 5 questions they could ask. Answer out loud, 1 minute each.'),
    sujet: t('Devant quelqu\'un, ou ton téléphone qui filme. Chrono lancé, sans t\'arrêter.',
      'In front of someone, or your phone filming. Timer on, no stopping.'),
    err: t('Juste le début, la fin et les passages ratés. Puis tu poses tout.',
      'Just the opening, the ending and the parts you missed. Then put it all away.')
  } : {
    mem: t('Ferme le cours et écris tout ce dont tu te souviens. Ensuite seulement, ouvre-le et ' +
      'note ce qui manque.', 'Close your notes and write down everything you remember. Only ' +
      'then open them and note what is missing.'),
    exo: t('Bloqué plus de 5 minutes ? Regarde la correction, ferme-la, refais l\'exercice.',
      'Stuck for more than 5 minutes? Look at the answer, close it, do the exercise again.'),
    sujet: t('Un ancien sujet, le chrono, ton téléphone dans une autre pièce. Corrige-toi ' +
      'juste après.', 'A past paper, a timer, your phone in another room. Mark it right after.'),
    err: t('Seulement ce que tu as raté ces derniers jours. Rien de nouveau ce soir, et ' +
      'couche-toi à l\'heure.', 'Only what you got wrong these last days. Nothing new tonight, ' +
      'and go to bed on time.')
  })[k];

  /* les n seances dans l'ordre : [{ k (quoi), c (chapitres) }] */
  function stepsOf(chap, n) {
    if (n <= 1) return [{ k: 'mem', c: chap.slice(0, 3).join(', ') }];
    const err = n >= 3 ? 1 : 0;
    const suj = n >= 12 ? 3 : n >= 8 ? 2 : n >= 4 ? 1 : 0;
    const rest = n - err - suj;
    const learn = Math.max(1, Math.ceil(rest / 2));
    /* plus de chapitres que de seances : on les regroupe */
    const group = (i, of) => {
      if (!chap.length) return '';
      if (chap.length <= of) return chap[i % chap.length];
      return chap.filter((_, j) => Math.floor(j * of / chap.length) === i % of).join(', ');
    };
    const out = [];
    for (let i = 0; i < rest; i++) {
      out.push(i < learn ? { k: 'mem', c: group(i, learn) }
        : { k: 'exo', c: group(i - learn, Math.max(1, rest - learn)) });
    }
    for (let i = 0; i < suj; i++) out.push({ k: 'sujet', c: '' });
    if (err) out.push({ k: 'err', c: '' });
    return out;
  }
  /* ou en est cette seance : { e, i (rang), n (combien), k, c } */
  function stepOf(x) {
    const e = exOf(x);
    if (!e) return null;
    const L = liveRevs(e);
    const i = L.findIndex((p) => p[1].id === x.id);
    if (i < 0) return null;
    return Object.assign({ e: e, i: i, n: L.length }, stepsOf(e.chap, L.length)[i]);
  }
  const isOral = (e) => e.form === 'oral';
  /* « refaire le cours de mémoire · Dérivées · séance 2 sur 5 ». Un seul
     chapitre : il est deja dans le titre de la tache. Moins de place :
     only = 1, quoi faire ; only = 2, avec les chapitres. */
  function revWhat(x, only) {
    const s = stepOf(x);
    if (!s) return '';
    const a = [EX_LAB(isOral(s.e), s.k)];
    if (only !== 1 && s.c && s.e.chap.length > 1) a.push(s.c);
    if (!only) a.push(t('séance ' + (s.i + 1) + ' sur ' + s.n, 'session ' + (s.i + 1) + ' of ' + s.n));
    return a.join(' · ');
  }
  function revHow(x) {
    const s = stepOf(x);
    return s ? EX_HOW(isOral(s.e), s.k) : '';
  }
  /* « relire tes erreurs » : 30 minutes suffisent */
  function revDur(x) {
    const s = stepOf(x);
    return !s ? 45 : s.k === 'err' ? Math.min(s.e.dur, 30) : s.e.dur;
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
    return { test: t('Contrôle', 'Test'), partiel: t('Partiel', 'Final'),
      oral: t('Oral', 'Oral'), exam: t('Examen', 'Exam') }[exForm(e)];
  }
  /* la matiere dit deja tout : « Bac blanc », « Grand oral », « Partiels » */
  const OWN_NAME = /^(?:(?:gros|petit|grand|mock|final|big|midterm)\s+)?(?:bac|brevet|concours|oral|partiels?|contr[ôo]les?|examens?|[ée]preuves?|exams?|finals?|midterms?|tests?)(?:\s|$)/i;
  const deOf = (s) => (/^[aeiouhàâäéèêëîïôöûüœæ]/i.test(s) ? 'd\'' : 'de ') + s;
  /* « Contrôle de Maths », « Oral d'Anglais », « Examen : Bac blanc » */
  function exName(e) {
    if (exForm(e) === 'exam') return t('Examen\u00a0: ', 'Exam: ') + e.subject;
    if (OWN_NAME.test(e.subject)) return e.subject;
    return isEN() ? e.subject + ' ' + exKind(e).toLowerCase() : exKind(e) + ' ' + deOf(e.subject);
  }
  /* compte a rebours : « Bac blanc » suffit */
  function exShort(e) { return OWN_NAME.test(e.subject) ? e.subject : exName(e); }
  /* dans une phrase : « contrôle de maths », « examen de droit » ; « SVT »
     reste « SVT » */
  const low = (s) => (/^[A-ZÀ-Ý0-9]{2,}(?:\s|$)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
  function exPhrase(e) {
    if (OWN_NAME.test(e.subject)) return low(e.subject);
    return isEN() ? low(e.subject) + ' ' + exKind(e).toLowerCase()
      : exKind(e).toLowerCase() + ' ' + deOf(low(e.subject));
  }
  /* « ce contrôle de maths », « cet oral d'anglais », « ces partiels » */
  function thisOne(e) {
    const s = exPhrase(e);
    return (/^(?:partiels|contr[ôo]les|examens|[ée]preuves)(?:\s|$)/i.test(s) ? 'ces '
      : /^[ée]preuve/i.test(s) ? 'cette ' : /^[aeiouéèê]/i.test(s) ? 'cet ' : 'ce ') + s;
  }
  /* un seul chapitre : dans le titre ; plusieurs : dans le detail */
  function revTitle(e, topic) {
    const c = topic != null ? topic : e.chap.length === 1 ? e.chap[0] : '';
    return (t('Révision ', '') + e.subject + t('', ' revision') +
      (c ? t('\u00a0: ', ': ') + c : '')).slice(0, 80);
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
  /* rappel : « contrôle dans 3 jours · exercices, cours fermé » */
  function revInfo(x, k) {
    return [exNote(x, k), revWhat(x, 1)].filter(Boolean).join(' · ');
  }
  function exBadge(x, k) {
    const e = exOf(x);
    const n = e && k !== 'someday' ? daysTo(k, e.date) : -1;
    return n < 0 ? '' : '<span class="pl-task-x" title="' + esc(exName(e) + ', ' +
      fmtLong(fromKey(e.date))) + '">' + dMinus(n) + '</span>';
  }
  /* dans la frise : le cours du controle l'annonce, une revision dit
     combien de jours il reste */
  function exMark(s, k) {
    if (s.task) return exBadge(s.task, k);
    return !s.exam || s.src === 'exam' ? '' : '<span class="pl-ev-ex">' + ICO.exam +
      esc(exKind(s.exam) + (s.exam.topic ? ' · ' + s.exam.topic : '')) + '</span>';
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
    const rv = liveRevs(e);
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
    return { n: n, rv: rv, done: done, miss: miss, text: txt };
  }

  /* ---------- « contrôle de maths vendredi » ----------
     Reconnu dans la ligne d'ajout. « Réviser le contrôle… » est une tache,
     pas un controle. */
  const EX_WORDS = [
    [/^(?:contr[ôo]le|dst?|interro(?:gation)?|[ée]val(?:uation)?|test|quiz)$/i, 'test'],
    [/^(?:partiels?|midterms?|finals?)$/i, 'partiel'], [/^(?:oral|colle|kh[ôo]lle)$/i, 'oral'],
    [/^(?:examens?|exams?|bac|brevet|concours)$/i, 'exam']];
  function exFromText(title) {
    const kindOf = (w) => (EX_WORDS.find((x) => x[0].test(w)) || [])[1] || null;
    const w = String(title || '').trim().split(/\s+/);
    let n = 0;
    while (n < 2 && /^(?:mon|ma|le|un|une|gros|petit|grand|my|the|a|an|big)$/i.test(w[n] || '')) n++;
    let kind = kindOf(w[n] || '');
    let rest = kind ? w.slice(n + 1).join(' ').replace(/^(?:de |d['’]|du |des |en |of |in )/i, '') : '';
    if (!kind && w.length >= 2 && w.length <= 5) {
      /* « maths test », « SVT contrôle » */
      kind = /^(?:r[ée]viser|revoir|faire|pr[ée]parer|apprendre|rendre|relire|corriger|finir|passer|revise|study|prepare|do|take|finish|review|mark)$/i
        .test(w[0]) ? null : kindOf(w[w.length - 1]);
      rest = w.slice(0, -1).join(' ');
    }
    if (!kind || rest.length > 40) return null;
    if (/^(?:bac|brevet|concours)$/i.test(w[n] || '')) rest = w.slice(n).join(' ');
    return { kind: kind, subj: cap(rest) };
  }

  /* ---------- Affichage ---------- */
  /* barre des controles a venir (jour et liste) : un toucher ouvre la fiche */
  function exBar() {
    const L = examsUp();
    return '<div class="pl-exbar" data-noswipe>' + L.map((e) => {
      const st = exState(e);
      const lab = exName(e) + ', ' + inDays(st.n) + (st.text ? '. ' + st.text : '');
      return '<button type="button" class="pl-exc' + (st.n <= 3 ? ' near' : '') + '" style="--c:' +
        exCol(e) + '" data-act="exOpen" data-id="' + esc(e.id) + '" aria-label="' + esc(lab) +
        '" title="' + esc(lab) + '"><b>' + dMinus(st.n) + '</b><span>' + esc(e.subject) + '</span>' +
        (st.rv.length ? '<small>' + st.done + '/' + st.rv.length + '</small>' : '') + '</button>';
    }).join('') + '<button type="button" class="pl-exadd" data-act="exAdd" title="' +
      esc(t('Tes révisions se placent toutes seules les jours d\'avant', 'Your study sessions are ' +
        'placed by themselves on the days before')) + '">' + ICO.exam + '<span>' + (L.length
      ? t('Un autre', 'Another') : t('J\'ai un contrôle', 'I have a test')) + '</span></button></div>';
  }
  const EX_RES = () => [['ok', t('Bien', 'Well')], ['mid', t('Moyen', 'So-so')],
    ['ko', t('Raté', 'Badly')]];
  /* le jour du controle, en haut de la journee */
  function exDayHtml(k) {
    const n = daysTo(todayKey(), k);
    return examsOn(k).map((e) => '<button type="button" class="pl-exday" style="--c:' + exCol(e) +
      '" data-act="exOpen" data-id="' + esc(e.id) + '">' + ICO.exam + '<span class="pl-exday-t"><b>' +
      esc(exName(e)) + '</b>' + (e.topic ? '<small>' + esc(e.topic) + '</small>' : '') +
      '</span><em>' + esc([n >= 0 ? inDays(n) : (EX_RES().find((r) => r[0] === e.res) || [])[1],
      e.start != null ? toHHMM(e.start) : ''].filter(Boolean).join(' · ')) + '</em></button>').join('');
  }
  /* tout ce qui montre les controles se met a jour : planning (s'il est a
     l'ecran), compte a rebours et accueil */
  function exRefresh() {
    const r = root();
    if (r && !r.classList.contains('hidden') && r.style.display !== 'none') render();
    if (window.JustDoRebours) window.JustDoRebours.paint();
    document.dispatchEvent(new CustomEvent('justdo:exam'));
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
    const blocks = slots.filter(isAuto);
    const work = tasksOn(date).filter((x) => x.start != null && !x.struck &&
      !(skip && skip(x))).map((x) => ({ start: x.start, end: taskEnd(x) }));
    const busy = slots.filter((s) => !isAuto(s)).concat(work,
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
    const place = (k, dur) => (timed ? findPlace(fromKey(k), dur || e.dur, mine) : null);
    const push = (n, k, p) => out.push({ n: n, k: k, start: p ? p.start : null,
      end: p ? p.end : null });
    const todayOk = timed ? !!place(dayOf(left)) : nowMin() < bedMin() - 60;
    const want = e.offs.filter((n) => !isDoneOff[revId(e, n)]);
    const late = want.filter((n) => n > left || (n === left && !todayOk && left > 1));
    const ok = want.filter((n) => late.indexOf(n) < 0);
    /* la derniere sert a relire ses erreurs : plus courte */
    const last = Object.keys(isDoneOff).length + ok.length + (late.length ? 1 : 0) >= 3 &&
      ok.length ? Math.min.apply(null, ok) : 0;
    ok.forEach((n) => { used[dayOf(n)] = true; });
    ok.forEach((n) => {
      const dur = n === last ? Math.min(e.dur, 30) : e.dur;
      let k = dayOf(n);
      let p = place(k, dur);
      if (timed && !p) {
        [n + 1, n - 1].some((m) => {
          const q = m >= 1 && m <= left && !used[dayOf(m)] ? place(dayOf(m), dur) : null;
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

  /* n seances etalees jusqu'a la veille, une par jour au plus, les faites
     comprises : les « jours avant » de chacune. left : jours restants. */
  function spreadOffs(e, n, left) {
    const had = {};
    revsOf(e).forEach((p) => {
      if (p[1].done) had[Number(/_(\d+)$/.exec(p[1].id)[1])] = true;
    });
    const out = Object.keys(had).map(Number);
    const days = [];
    for (let i = Math.min(left > 0 ? left : 99, EX_SPAN[exForm(e)]); i >= 1; i--) {
      if (!had[i]) days.push(i);
    }
    const m = Math.max(0, Math.min(n - out.length, days.length));
    for (let i = 0; i < m; i++) {
      out.push(days[m === 1 ? days.length - 1 : Math.round(i * (days.length - 1) / (m - 1))]);
    }
    return out.sort((a, b) => b - a);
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
    /* pas encore de planning : les seances vont dans la liste, sinon on ne
       les verrait nulle part */
    const toList = D.mode !== 'list' && !hasRoutine();
    if (toList) D.mode = 'list';
    const live = exById(e.id);
    /* titres donnes par l'app (ceux d'avant la v1.11.0 aussi) : ils suivent ;
       un titre change a la main reste */
    const auto = live ? [revTitle(live), revTitle(live, live.topic)] : [];
    if (live) Object.assign(live, e);
    else D.exams.push(e);
    const plan = redo ? planRevs(e) : [];
    const old = {};
    revsOf(e).forEach((p) => {
      const x = p[1];
      if (auto.indexOf(x.title) >= 0) x.title = revTitle(e);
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
    if (toList) {
      document.dispatchEvent(new CustomEvent('justdo:planmode', { detail: { mode: 'list' } }));
    }
    exRefresh();
    vib(10);
    if (window.JustDoSucces) setTimeout(window.JustDoSucces.check, 400);
    const n = plan.length;
    const timed = n && timedMode();
    const placed = n + t(n > 1 ? ' révisions placées' : ' révision placée',
      n > 1 ? ' sessions planned' : ' session planned') + (timed ? (n > 1
      ? t(', la première ', ', the first one ') : ' ') + whenTxt(plan[0].k, plan[0].start) : '');
    toast(live ? (n ? t('Enregistré\u00a0: ', 'Saved: ') + placed : t('Enregistré', 'Saved'))
      : exName(e) + (n ? t('\u00a0: ', ': ') + placed : t(' noté', ' added')),
    timed ? t('Voir', 'View') : '', () => seeDay(plan[0].k));
  }
  /* ouvre le planning sur un jour, d'ou que l'on soit */
  function seeDay(k) {
    const r = root();
    if (window.setView && (!r || r.classList.contains('hidden'))) window.setView('plan');
    ui.screen = null;
    ui.cursor = fromKey(k);
    ui.dir = 'u';
    D.view = 'day';
    save();
    render();
    window.scrollTo(0, 0);
  }

  function removeExam(id) {
    const e = exById(id);
    if (!e) return;
    const gone = revsOf(e).filter((p) => !p[1].done);
    gone.forEach((p) => dropTask(p[0], p[1]));
    D.exams = D.exams.filter((x) => x.id !== id);
    save();
    exRefresh();
    toast(exName(e) + (gone.length ? t(' supprimé, avec ses révisions', ' deleted, with its sessions')
      : t(' supprimé', ' deleted')), t('Annuler', 'Undo'), () => {
      if (!exById(id)) D.exams.push(e);
      delete D.deleted[id];
      gone.forEach((p) => addTaskOn(p[0], p[1]));
      save();
      exRefresh();
    });
  }

  /* premier jour qui a de la place avant le controle, de preference sans
     autre revision pour lui ; jamais plus de max ce jour-la */
  function nextPlace(e, x, max) {
    const left = daysTo(todayKey(), e.date);
    const taken = {};
    revsOf(e).forEach((p) => {
      if (p[1] !== x && !p[1].struck && !revMissed(p[0], p[1])) taken[p[0]] = (taken[p[0]] || 0) + 1;
    });
    const dur = x.start != null && x.end > x.start ? x.end - x.start : revDur(x);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < left; i++) {
        const k = dkey(addD(day0(), i));
        if ((taken[k] || 0) >= (pass ? max || 99 : 1)) continue;
        if (!timedMode()) return { k: k, start: null, end: null };
        const p = findPlace(fromKey(k), dur, (y) => y === x);
        if (p) return { k: k, start: p.start, end: p.end };
      }
    }
    return max ? null : { k: todayKey(), start: null, end: null };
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
    exRefresh();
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
      exRefresh();
    });
  }

  /* Rattrapage : une seance pas faite un jour passe est replacee toute seule
     au premier moment libre avant le controle (deux par jour au plus ; sinon
     elle reste a sa place, « manquée »). En mode Liste, carryOver s'en
     charge. Aucune date de modification ne change (saveQuiet) : la version
     la plus recente du compte garde la priorite. */
  function catchUp() {
    const moved = [];
    if (!timedMode()) return moved;
    const tk = todayKey();
    examsUp().forEach((e) => {
      if (e.date <= tk) return;
      liveRevs(e).filter((p) => p[0] < tk && !p[1].done).forEach((p) => {
        const to = nextPlace(e, p[1], 2);
        if (!to) return;
        dropTask(p[0], p[1]);
        p[1].start = to.start;
        p[1].end = to.end;
        addTaskOn(to.k, p[1]);
        moved.push({ e: e, k: to.k, start: to.start });
      });
    });
    if (moved.length) saveQuiet();
    return moved;
  }
  /* une fois par jour (au lancement, au retour dans l'app, apres la
     synchro), jamais avant la premiere synchro ; un seul message */
  let exDay = '';
  let exSaid = '';
  function wakeExams(again) {
    const tk = todayKey();
    if (window.JustDoSyncPending || (!again && exDay === tk)) return;
    exDay = tk;
    const m = catchUp();
    if (!m.length) return;
    exRefresh();
    if (exSaid === tk) return;
    exSaid = tk;
    const same = m.every((x) => x.e === m[0].e);
    const msg = m.length === 1
      ? t('Séance manquée pour ton ' + exPhrase(m[0].e) + '\u00a0: replacée ',
        'Missed session for your ' + exPhrase(m[0].e) + ': moved to ') + whenTxt(m[0].k, m[0].start) + '.'
      : m.length + (same ? t(' séances manquées, replacées avant ton ', ' missed sessions, moved ' +
        'before your ') + exPhrase(m[0].e) : t(' séances manquées, replacées avant tes contrôles',
        ' missed sessions, moved before your tests')) + '.';
    setTimeout(function say() {
      if (document.getElementById('boot')) { setTimeout(say, 400); return; }
      toast(msg, t('Voir', 'View'), () => seeDay(m[0].k), 9000);
    }, 1600);
  }

  /* Passage au planning ou nouvel emploi du temps : les revisions a venir
     sans heure, ou qui tombent maintenant sur un cours, trouvent une place
     dans leur journee. Renvoie leur nombre. */
  function placeLoose() {
    if (!timedMode()) return 0;
    const tk = todayKey();
    let n = 0;
    examsUp().forEach((e) => liveRevs(e).forEach((p) => {
      const x = p[1];
      if (p[0] < tk || x.done) return;
      const d = fromKey(p[0]);
      if (x.start != null && !slotsOn(d, true).some((s) => s.type === 'school' &&
          overlaps(s.start, s.end, x.start, taskEnd(x)))) return;
      const to = findPlace(d, revDur(x), (y) => y === x);
      x.start = to ? to.start : null;
      x.end = to ? to.end : null;
      if (to) n++;
    }));
    return n;
  }

  /* ---------- Fenetre « Contrôle ou examen » ----------
     o : { id (modifier), kind, subj, date, start, end (valeurs de depart),
     done (apres l'enregistrement), plain (« Juste le noter ») } */
  function openExam(o) {
    o = o || {};
    const cur = exById(o.id);
    const tk = todayKey();
    const kind0 = EX_ALIAS[o.kind] || 'test';
    const e = cur ? JSON.parse(JSON.stringify(cur)) : {
      id: uid('ex'), kind: kind0 === 'test' ? 'test' : 'exam',
      form: kind0 === 'partiel' || kind0 === 'oral' ? kind0 : '',
      subject: cleanSubject(o.subj), topic: '', chap: [], res: '',
      date: DATE_RE.test(o.date || '') && o.date >= tk ? o.date : '',
      start: null, end: null, offs: EX_DEF[kind0].offs.slice(), dur: EX_DEF[kind0].dur
    };
    if (!cur && o.start != null) {
      e.start = o.start;
      e.end = o.end != null ? o.end : Math.min(1439, o.start + 60);
    }
    const subs = subjectNames();
    const durs = EX_DURS.concat(EX_DURS.indexOf(e.dur) < 0 ? [e.dur] : [])
      .sort((a, b) => a - b);
    const clsOf = () => (e.date && e.subject ? classFor(e.subject, e.date) : null);
    /* l'heure suit le cours de ce jour ; les jours et la duree suivent le
       type et les chapitres, tant qu'on ne les a pas changes a la main */
    const c0 = cur ? clsOf() : null;
    let autoTime = !cur ? o.start == null : (c0 ? cur.start === c0.start && cur.end === c0.end
      : cur.start == null);
    let autoOffs = !cur;
    let autoDur = !cur;
    let pool = e.offs.slice();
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
      '<div class="pl-cats pl-exkinds">' + EX_KINDS().map((x) =>
        chip('radio', 'kind', x[0], x[1], x[0] === exForm(e), x[2])).join('') + '</div>' +
      '<label class="pl-flab" for="pl-exs">' + t('Matière', 'Subject') + '</label>' +
      '<input class="pl-input pl-wide" id="pl-exs" name="subject" maxlength="60" required ' +
      'autocomplete="off" placeholder="' + t('Ex. : Maths', 'E.g. Maths') + '" value="' +
      esc(e.subject) + '">' +
      (subs.length ? '<div class="pl-exrow" data-x="subs">' + subs.map((s) =>
        '<button type="button" class="pl-pill" data-sub="' + esc(s) + '">' + esc(s) +
        '</button>').join('') + '</div>' : '') +
      '<label class="pl-flab" for="pl-exd">' + t('Quand ?', 'When?') + '</label>' +
      '<input class="pl-input pl-wide" id="pl-exd" type="date" name="date" required min="' +
      (cur && cur.date < tk ? cur.date : tk) + '" value="' + e.date + '">' +
      '<div class="pl-exrow" data-x="next" hidden></div>' +
      '<p class="pl-hint" data-x="when"></p>' +
      '<div class="pl-extime"><label class="pl-check"><input type="checkbox" name="timed">' +
      '<span>' + t('À une heure précise', 'At a set time') + '</span></label>' +
      '<div class="pl-times" data-x="times">' + timeIn('name="start"', '') +
      '<span>→</span>' + timeIn('name="end"', '') + '</div></div>' +
      '<label class="pl-flab" for="pl-ext">' + t('Ce qui peut tomber (facultatif)',
        'What it covers (optional)') + '</label><textarea class="pl-input pl-wide" id="pl-ext" ' +
      'name="topic" rows="2" autocomplete="off" placeholder="' + t('Un chapitre par ligne',
        'One topic per line') + '">' + esc(e.chap.join('\n')) + '</textarea>' +
      '<section class="pl-explan"><div class="pl-todo-head"><h4>' +
      t('Ton programme', 'Your programme') + '</h4><button type="button" class="pl-mini" ' +
      'data-x="redo" hidden>' + t('Replacer', 'Reschedule') + '</button></div>' +
      '<div class="ex-row"><span>' + t('Séances', 'Sessions') + '</span><div class="ex-step">' +
      '<button type="button" data-n="-1" aria-label="' + t('Une de moins', 'One less') +
      '">−</button><b data-x="n" aria-live="polite"></b><button type="button" data-n="1" ' +
      'aria-label="' + t('Une de plus', 'One more') + '">+</button></div></div>' +
      '<div class="ex-row"><span>' + t('Durée', 'Length') + '</span><div class="pl-cats pl-exoffs">' +
      durs.map((n) => chip('radio', 'dur', n, fmtDur(n), n === e.dur)).join('') + '</div></div>' +
      '<ul data-x="plan" aria-live="polite"></ul>' +
      '<details><summary>' + t('Choisir les jours', 'Pick the days') +
      '</summary><div class="pl-cats pl-exoffs" data-x="offs"></div></details></section>' +
      '<div class="dlg-actions">' + (o.plain ? '<button type="button" class="ghost" ' +
        'data-x="plain">' + t('Juste le noter', 'Just note it') + '</button>' : '') +
      '<span class="sp"></span><button type="button" class="ghost" data-x="cancel">' +
      t('Annuler', 'Cancel') + '</button><button type="submit" class="primary">' +
      (cur || o.plain ? t('Enregistrer', 'Save') : timedMode()
        ? t('Mettre au planning', 'Add to schedule')
        : t('Mettre dans ma liste', 'Add to my list')) + '</button></div>', (dlg) => {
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
      /* jours restants avant le controle (0 : pas encore de date) */
      const left = () => (e.date ? daysTo(tk, e.date) : 0);
      let rows = [];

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
          : r.left > 0 ? r.left + t(' jours avant', ' days before') : '') + '</small><i>' +
        esc(cap(EX_LAB(isOral(e), r.step.k)) + (r.step.c ? ' · ' + r.step.c : '')) + '</i></li>';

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
        rows = (cur ? liveRevs(cur) : []).filter((p) => !again || p[1].done)
          .map((p) => ({ k: p[0], start: p[1].start,
            end: p[1].start != null ? taskEnd(p[1]) : null, done: p[1].done,
            miss: n > 0 && revMissed(p[0], p[1]) }))
          .concat(again && n > 0 ? planRevs(e) : [])
          .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : (a.start || 0) - (b.start || 0)));
        const steps = stepsOf(e.chap, rows.length);
        rows.forEach((r, i) => {
          r.left = e.date ? daysTo(r.k, e.date) : 0;
          r.step = steps[i];
        });
        q('redo').hidden = !cur || again || n < 1;
        put('plan', rows.length ? rows.map(planRow).join('') : '<li class="pl-empty">' +
          (!e.date ? t('Choisis la date pour voir tes séances.', 'Pick the date to see ' +
            'your sessions.') : n < 0 ? t('Ce jour est passé.', 'This day is over.')
            : n < 1 ? t('C\'est aujourd\'hui : plus de jour pour réviser ' +
            'avant.', 'It\'s today: no day left to study before.')
            : t('Aucune : choisis au moins un jour.', 'None: pick at least one day.')) +
          '</li>');
        /* nombre de seances : une par jour au plus, jamais moins que les faites */
        const has = n > 0 || (cur && n < 0) ? rows.length : e.offs.length;
        const made = rows.filter((r) => r.done).length;
        q('n').textContent = has;
        const minus = f.querySelector('[data-n="-1"]');
        const plus = f.querySelector('[data-n="1"]');
        minus.disabled = has <= Math.max(1, made) || n === 0;
        plus.disabled = n === 0 || (cur && n < 0) || has >= EX_MAX ||
          has >= spreadOffs(e, EX_MAX, left()).length || (n > 0 && !autoOffs && has < e.offs.length);
        /* jours en puces : les habituels, plus ceux du programme */
        const L = EX_OFFS.concat(pool.filter((x) => EX_OFFS.indexOf(x) < 0))
          .sort((a, b) => b - a);
        put('offs', L.map((x) => chip('checkbox', 'off', x, dMinus(x), false)).join(''));
        f.querySelectorAll('input[name="off"]').forEach((c) => {
          c.checked = e.offs.indexOf(+c.value) >= 0;
        });
        f.querySelectorAll('input[name="dur"]').forEach((c) => { c.checked = +c.value === e.dur; });
      };

      const read = (ev) => {
        const name = ev && ev.target ? ev.target.name : '';
        const key = el.kind.value;
        e.kind = key === 'test' ? 'test' : 'exam';
        e.form = key === 'partiel' || key === 'oral' ? key : '';
        e.chap = el.topic.value.split('\n').map((s) => s.trim().slice(0, 60)).filter(Boolean).slice(0, 20);
        e.topic = e.chap.join(', ').slice(0, 80);
        e.subject = cleanSubject(el.subject.value);
        e.date = DATE_RE.test(el.date.value) ? el.date.value : '';
        if (name === 'off') {
          autoOffs = false;
          e.offs = Array.from(f.querySelectorAll('input[name="off"]:checked'))
            .map((c) => +c.value).sort((a, b) => b - a);
        }
        if (name === 'dur') {
          autoDur = false;
          e.dur = +el.dur.value || e.dur;
        }
        const def = EX_DEF[exForm(e)];
        if (autoDur) e.dur = def.dur;
        if (autoOffs) {
          /* beaucoup de chapitres : plus de seances */
          const n = Math.max(def.offs.length, Math.min(e.chap.length + 2, def.offs.length * 2));
          e.offs = n > def.offs.length ? spreadOffs(e, n, left()) : def.offs.slice();
          pool = e.offs.slice();
        }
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
        } else if (b.dataset.n) {
          autoOffs = false;
          e.offs = spreadOffs(e, (left() > 0 ? rows.length : e.offs.length) + Number(b.dataset.n), left());
          pool = e.offs.slice();
          vib(5);
          paint();
        }
      });
      q('redo').onclick = () => { force = true; paint(); };
      q('cancel').onclick = () => dlg.close();
      if (o.plain) q('plain').onclick = () => { dlg.close(); o.plain(); };
      f.onsubmit = (ev) => {
        ev.preventDefault();
        read();
        if (!e.subject || !e.date) return;
        const again = redo();
        dlg.close();
        saveExam(e, again);
        if (o.done) o.done();
      };
      showTime();
      read();
      shown = paint;
    });
    /* fenetre ouverte : les puces choisies peuvent etre amenees a l'ecran */
    shown();
  }

  /* ---------- Fiche « où j'en suis » ---------- */
  function openSheet(id) {
    if (!exById(id)) return;
    const html = () => {
      const e = exById(id);
      const n = daysTo(todayKey(), e.date);
      const L = liveRevs(e);
      const steps = stepsOf(e.chap, L.length);
      const made = L.filter((p) => p[1].done).length;
      const next = n >= 0 ? L.find((p) => !p[1].done) : null;
      const miss = n > 0 && L.some((p) => revMissed(p[0], p[1]));
      return '<div class="dlg-head"><h3>' + esc(exName(e)) + '</h3><span>' +
        esc(cap(fmtLong(fromKey(e.date))) + (e.start != null ? t(' à ', ' at ') + toHHMM(e.start) : '') +
        (n >= 0 ? ', ' + inDays(n) : '')) + '</span></div>' +
        (e.topic ? '<p class="ex-topic">' + esc(e.chap.join(' · ')) + '</p>' : '') +
        (n < 0 ? '<p class="ex-sum">' + t('Comment ça s\'est passé ?', 'How did it go?') + '</p>' +
          resHtml(e) : '') +
        '<div class="ex-bar"><i style="transform:scaleX(' + (L.length ? made / L.length : 0).toFixed(3) +
        ')"></i></div><div class="ex-sumrow"><p class="ex-sum">' + (!L.length
        ? t('Aucune séance prévue.', 'No session planned.') : made === L.length
          ? t('Toutes les séances sont faites. Tu as fait ta part.', 'All sessions done. You did your part.')
          : t(made + (made > 1 ? ' séances faites sur ' : ' séance faite sur ') + L.length,
            made + ' of ' + L.length + ' sessions done')) + '</p>' + (miss
        ? '<button type="button" class="pl-mini" data-x="redo">' + t('Replacer', 'Reschedule') + '</button>'
        : '') + '</div><ol class="ex-list">' + L.map((p, i) => {
        const x = p[1];
        const on = p === next;
        return '<li class="' + (x.done ? 'is-done' : '') + (on ? ' is-next' : '') + '">' +
          '<button type="button" class="pl-chk" data-tick="' + esc(x.id) + '" aria-pressed="' + !!x.done +
          '" aria-label="' + t('Fait', 'Done') + '">' + ICO.check + '</button><div><b>' +
          esc(cap(EX_LAB(isOral(e), steps[i].k))) + '</b><span>' + esc([cap(fromKey(p[0])
          .toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' })),
          x.start != null ? toHHMM(x.start) : '', steps[i].c].filter(Boolean).join(' · ')) +
          (n > 0 && revMissed(p[0], x) ? ' · <em>' + t('manquée', 'missed') + '</em>' : '') + '</span>' +
          (on ? '<p>' + esc(EX_HOW(isOral(e), steps[i].k)) + '</p><button type="button" class="ex-go" ' +
            'data-go="' + esc(x.id) + '">' + ICO.play + '<span>' + t('Commencer cette séance',
            'Start this session') + '</span></button>' : '') + '</div></li>';
      }).join('') + '</ol>' + (window.JustDoEtudes ? window.JustDoEtudes.fiche(id) : '') +
        '<div class="dlg-actions"><button type="button" class="ghost danger" ' +
        'data-x="del">' + t('Supprimer', 'Delete') + '</button><span class="sp"></span>' +
        '<button type="button" class="ghost" data-x="edit">' + t('Modifier', 'Edit') + '</button>' +
        '<button type="button" class="primary" data-x="ok">' + t('Fermer', 'Close') + '</button></div>';
    };
    openDlg(html(), (dlg) => {
      dlg.classList.add('pl-exdlg', 'ex-dlg');
      dlg.style.setProperty('--c', exCol(exById(id)));
      const f = dlg.querySelector('form');
      const again = (sel) => {
        if (!exById(id)) { dlg.close(); return; }
        f.innerHTML = html();
        const b = sel && f.querySelector(sel);
        if (b) b.focus({ preventScroll: true });
      };
      f.addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        const sid = b.dataset.tick || b.dataset.go;
        const act = b.dataset.x;
        if (sid) {
          const p = exById(id) && revsOf(exById(id)).find((y) => y[1].id === sid);
          if (!p) return;
          if (b.dataset.go) {
            dlg.close();
            startRev(p[0], p[1]);
            return;
          }
          setTaskDone(p[0], p[1], !p[1].done);
          save();
          if (p[1].done) vib(8);
          again('[data-tick="' + sid + '"]');
          exRefresh();
        } else if (b.dataset.exres) {
          /* la reponse est notee par le clic global (plus bas) */
          setTimeout(() => again('[data-exres="' + b.dataset.exres + '"]'), 0);
        } else if (act === 'redo') {
          redoRevs(id);
          again('');
        } else if (act) {
          dlg.close();
          if (act === 'edit') openExam({ id: id });
          if (act === 'del') removeExam(id);
        }
      });
    });
  }
  /* lance un Focus sur cette seance (cochee toute seule a la fin) */
  function startRev(k, x) {
    if (typeof window.pomoFocus !== 'function') return;
    const dur = x.start != null && x.end > x.start ? x.end - x.start : revDur(x);
    window.pomoFocus({ title: x.title, color: taskCol(x), est: estOf(dur),
      ref: k + '|' + x.id });
  }

  /* ---------- Apres le controle : comment ca s'est passe ---------- */
  function resHtml(e) {
    return '<div class="ex-res">' + EX_RES().map((r) => '<button type="button" data-exres="' + r[0] +
      '" data-id="' + esc(e.id) + '"' + (e.res === r[0] ? ' class="on" aria-pressed="true"' : '') + '>' +
      r[1] + '</button>').join('') + '</div>';
  }
  function setRes(id, v) {
    const e = exById(id);
    if (!e) return;
    e.res = v;
    const n = liveRevs(e).filter((p) => p[1].done).length;
    save();
    vib(8);
    exRefresh();
    toast(v === 'ok' ? (n ? t('Bien joué. ' + n + (n > 1 ? ' séances' : ' séance') +
      ' pour y arriver, garde le même rythme.', 'Nice. ' + n + (n > 1 ? ' sessions' : ' session') +
      ' to get there, keep the same pace.') : t('Bien joué.', 'Nice.'))
      : v === 'mid' ? t('Quand tu as la copie, note les 3 points perdus les plus bêtes. Ce sont les ' +
        'plus faciles à reprendre.', 'When you get your paper back, write down the 3 silliest marks ' +
        'you lost. Those are the easiest to win back.')
        : t('Ça arrive. Garde la copie : tes erreurs, c\'est ton programme pour la prochaine fois.',
          'It happens. Keep the paper: your mistakes are your programme for next time.'), '', null, 6500);
  }

  /* ---------- Accueil : une seule carte, seulement si elle sert ----------
     Le compte a rebours (rebours.js) montre deja « J-5 · Contrôle de Maths ».
     nowId : creneau deja montre dans « Maintenant ». */
  function homeHtml(nowId) {
    const tk = todayKey();
    const nm = nowMin();
    const over = (e) => e.date < tk || (e.date === tk && nm >= (e.end != null ? e.end : 1080));
    const day = examsUp().find((e) => e.date === tk && !over(e));
    if (day) {
      const n = liveRevs(day).filter((p) => p[1].done).length;
      return '<button type="button" class="ex-card is-day" style="--c:' + exCol(day) + '" data-exopen="' +
        esc(day.id) + '"><b class="ex-q">' + esc(cap(exPhrase(day)) + (day.start != null && nm < day.start
        ? t('\u00a0: aujourd\'hui à ', ': today at ') + toHHMM(day.start)
        : t('\u00a0: c\'est aujourd\'hui', ': it is today'))) + '</b><span>' + (n
        ? t('Tu as ' + n + (n > 1 ? ' séances' : ' séance') + ' derrière toi. Relis tes erreurs 10 ' +
          'minutes, puis range tout.', 'You have ' + n + (n > 1 ? ' sessions' : ' session') +
          ' behind you. Read your mistakes for 10 minutes, then put everything away.')
        : t('Relis l\'essentiel une fois, puis range tout. Commence par les questions que tu sais faire.',
          'Read the essentials once, then put everything away. Start with the questions you know.')) +
        '</span></button>';
    }
    const ask = D.exams.filter((e) => !e.res && over(e) && daysTo(e.date, tk) <= 7)
      .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (ask) {
      return '<div class="ex-card" style="--c:' + exCol(ask) + '"><b class="ex-q">' + esc(isEN()
        ? 'So, how did the ' + exPhrase(ask) + ' go?' : 'Alors, ' + thisOne(ask) + ' ?') + '</b>' +
        resHtml(ask) + '</div>';
    }
    let best = null;
    examsUp().forEach((e) => liveRevs(e).forEach((p) => {
      if (p[0] === tk && !p[1].done && (!best || (p[1].start || 0) < (best.x.start || 0))) best = { e: e, x: p[1] };
    }));
    if (!best || best.x.id === nowId) return '';
    const s = stepOf(best.x);
    return '<div class="ex-card is-go" style="--c:' + exCol(best.e) + '"><button type="button" class="ex-hit" ' +
      'data-exopen="' + esc(best.e.id) + '" aria-label="' + esc(exName(best.e)) + '"></button>' +
      '<span class="ex-j">' + dMinus(daysTo(tk, best.e.date)) + '</span><span class="ex-tx"><b>' +
      esc(cap(EX_LAB(isOral(best.e), s.k))) + '</b><small>' + esc([exShort(best.e), best.x.start != null
      ? toHHMM(best.x.start) : '', s.c].filter(Boolean).join(' · ')) + '</small></span>' +
      '<button type="button" class="ex-play" data-exgo="' + esc(best.x.id) + '" data-id="' + esc(best.e.id) +
      '" aria-label="' + t('Commencer', 'Start') + '">' + ICO.play + '</button></div>';
  }
  /* cartes de l'accueil et fiche : un seul ecouteur */
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-exopen],[data-exgo],[data-exres]');
    if (!b) return;
    if (b.dataset.exopen) openSheet(b.dataset.exopen);
    else if (b.dataset.exres) setRes(b.dataset.id, b.dataset.exres);
    else {
      const e = exById(b.dataset.id);
      const p = e && revsOf(e).find((y) => y[1].id === b.dataset.exgo);
      if (p) startRev(p[0], p[1]);
    }
  });

  window.JustDoExam = {
    /* sans numero : nouveau controle ; sinon, sa fiche */
    open: (id) => (id ? openSheet(id) : openExam()),
    form: openExam,
    fromText: exFromText,
    /* a venir, pour le compte a rebours : done/total = seances */
    list: () => examsUp().map((e) => {
      const st = exState(e);
      return { id: e.id, name: exShort(e), date: e.date, done: st.done, total: st.rv.length };
    }),
    /* a venir, pour les cartes de revision (cartes-etudes.js). n : jours
       restants ; over : c'est aujourd'hui, et il a deja commence */
    soon: () => examsUp().map((e) => ({ id: e.id, name: exShort(e), subj: e.subject, date: e.date,
      n: daysTo(todayKey(), e.date),
      over: e.date === todayKey() && nowMin() >= (e.start != null ? e.start : 1080) })),
    same: sameSubject,
    homeHtml: homeHtml
  };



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
        ICO.exam + '<span>' + esc(exName(exOf(x)) + ', ' + whenTxt(exOf(x).date,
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
    /* plage vide, ou deja remplie ce jour-la : les idees passent avant */
    const live = slotsOn(fromKey(k)).find((x) => x.id === id) || s;
    const fill = isEmpty(s) || (s.src === 'once' && s.type === 'prod' && !!s.from);
    const picks = fill && k >= todayKey() && ideas()
      ? ideas().choix(fromKey(k), evName(live)).filter((i) => i.kind !== 'cards') : [];
    const more = (h) => (picks.length ? '<details class="pl-other"><summary>' +
      t('Écrire autre chose, changer l\'heure…', 'Write something else, change the time…') +
      ICO.right + '</summary>' + h + '</details>' : h);
    openDlg('<div class="dlg-head"><h3>' + esc(evName(live)) +
      '</h3><span>' + esc(dateLab) + ' · ' + toHHMM(live.start) + ' – ' + toHHMM(live.end) + '</span></div>' +
      (isFocus(s) && k === todayKey() ? pomoBtnHtml('pl-pomo-go', 'data-x="pomo"') : '') +
      (picks.length ? '<p class="pl-flab">' + t('Tu y fais quoi ?', 'What will you do?') + '</p>' +
        '<div class="pl-picks">' + picks.map((i, n) => {
        const on = lowT(i.title) === lowT(evName(live));
        return '<button type="button" class="pl-pick' + (on ? ' on' : '') + '" data-pick="' + n +
          '" aria-pressed="' + on + '" style="--c:' + (i.color || '#9aa4ff') + '"><b>' + esc(i.title) +
          '</b><small>' + esc(i.why) + '</small></button>';
      }).join('') + '</div>' : '') +
      more('<label class="pl-flab">' + (isClass ? t('Matière', 'Subject') :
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
      t('Ce jour seulement', 'This day only') + '</span></label></div>') +
      '<div class="dlg-actions pl-dlg-acts">' +
      '<button type="button" class="ghost danger" data-x="del">' +
      (isClass ? t('Pas cours ce jour', 'No class this day') :
        t('Retirer', 'Remove')) + '</button>' +
      (picks.length ? '<button type="button" class="ghost danger" data-x="skip">' +
        t('Pas ce jour-là', 'Not this day') + '</button>' : '') +
      '<span class="sp"></span><button type="button" class="ghost" ' +
      'data-x="cancel">' + t('Annuler', 'Cancel') + '</button>' +
      '<button type="submit" class="primary">' + t('Enregistrer', 'Save') +
      '</button></div>', (dlg) => {
      const f = dlg.querySelector('form');
      dlg.querySelector('[data-x="cancel"]').onclick = () => dlg.close();
      const pg = dlg.querySelector('[data-x="pomo"]');
      if (pg) {
        pg.onclick = () => {
          dlg.close();
          /* un focus tourne deja : on va le voir */
          if (typeof window.pomoFocusOn === 'function' && window.pomoFocusOn()) startPomo();
          else focusKey(k + '|' + id + '|');
        };
      }
      dlg.querySelectorAll('[data-pick]').forEach((b) => {
        b.onclick = () => {
          dlg.close();
          vib(8);
          fillBlock(k, live, picks[+b.getAttribute('data-pick')]);
          render();
        };
      });
      const sk = dlg.querySelector('[data-x="skip"]');
      if (sk) sk.onclick = () => { dlg.close(); removeSlot(k, s, 'day'); };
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
      s.src = 'edt.js?v=1.13.0';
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

  /* une photo, une image, un PDF ou un .ics, par n'importe quel bouton */
  function onFile(file) {
    if (!file) return;
    const run = {}; /* un autre fichier choisi entre-temps : on oublie celui-ci */
    ui.scan = { pct: 0, msg: t('Ouverture du fichier...', 'Opening the file...'), run: run };
    ui.screen = 'scan';
    render();
    window.scrollTo(0, 0);
    let last = 0;
    const alive = () => ui.scan && ui.scan.run === run;
    const fail = (msg) => { ui.scan = { err: msg }; render(); };
    const choose = (pages) => new Promise((res) => {
      if (!alive()) return;
      ui.scan = { pct: .4, msg: '', run: run, pages: pages, pick: (i) => {
        ui.scan = { pct: .45, msg: '', run: run };
        render();
        res(i);
      } };
      render();
      window.scrollTo(0, 0);
    });
    loadEDT().catch(() => { throw new Error('offline'); }).then((E) => E.fromFile(file, (pct, msg) => {
      if (!alive()) return;
      ui.scan.pct = pct;
      ui.scan.msg = msg;
      const now = Date.now();
      if (now - last < 120) return;
      last = now;
      const bar = root() && root().querySelector('.pl-scan-bar i');
      const m = root() && root().querySelector('.pl-scan-msg');
      if (bar) bar.style.transform = 'scaleX(' + Math.max(.03, pct).toFixed(3) + ')';
      if (m) m.textContent = msg;
    }, isEN() ? 'en' : 'fr', choose)).then((res) => {
      if (!alive()) return;
      if (!res.classes.length) {
        fail(res.kind === 'ics'
          ? t('Ton calendrier est lisible, mais il ne contient aucun cours. Vérifie ' +
            'que tu as exporté ton emploi du temps, et pas seulement tes devoirs.',
            'Your calendar can be read, but it has no classes. Check that you ' +
            'exported your timetable, not just your homework.')
          : res.kind === 'pdf'
            ? t("Je n'ai trouvé aucun cours dans ce PDF. Il faut la page qui montre " +
              'la semaine, avec les jours en haut et les heures à gauche.',
              'No classes found in this PDF. It needs the page showing the week, ' +
              'with days on top and times on the left.')
            : t("Je n'ai trouvé aucun cours sur cette image. " +
              'Essaie une image bien droite et nette, avec les jours et les heures ' +
              'visibles, ou envoie le PDF.', 'No classes found on this image. Try a ' +
              'straight, sharp one with days and times visible, or send the PDF.'));
        return;
      }
      if (res.abEven) D.config.abEven = res.abEven;
      vib([12, 40, 12]);
      startDraft(res.classes, res.kind);
    }).catch((err) => {
      if (!alive()) return;
      const e = err && err.message;
      fail(e === 'offline'
        ? t('Pas de connexion : lire une photo ou un PDF demande Internet. Un ' +
          'fichier .ics marche sans.', 'No connection: reading a photo or a PDF ' +
          'needs the internet. An .ics file works without it.')
        : e === 'password'
          ? t('Ce PDF est protégé par un mot de passe. Ouvre-le, puis envoie une ' +
            "capture d'écran.", 'This PDF is password protected. Open it, then ' +
            'send a screenshot.')
          : e === 'pdf'
            ? t('Ce PDF est abîmé ou incomplet. Télécharge-le à nouveau, ou envoie ' +
              "une capture d'écran.", 'This PDF is damaged or incomplete. Download ' +
              'it again, or send a screenshot.')
            : e === 'small'
              ? t("Cette image est trop petite : les lettres sont illisibles. Envoie la " +
                "capture d'origine (pas celle passée par une messagerie), ou le PDF.",
                'This image is too small: the letters cannot be read. Send the ' +
                'original screenshot (not one sent through a chat app), or the PDF.')
            : e === 'ics'
              ? t('Ce fichier .ics ne contient pas de calendrier. Exporte-le à nouveau ' +
                'depuis Pronote ou ton ENT.', 'This .ics file has no calendar in it. ' +
                'Export it again from your school website.')
              : e === 'format'
                ? t("Je ne sais pas lire ce type de fichier. Envoie une image (photo, " +
                  "capture d'écran), un PDF ou un fichier .ics.", 'I cannot read this ' +
                  'type of file. Send an image, a PDF or an .ics file.')
                : t('La lecture a échoué. Essaie avec un autre fichier, ou saisis ' +
                  'tes cours à la main.', 'Reading failed. Try another file, or ' +
                  'enter your classes by hand.'));
    });
  }

  /* en vacances, les cours ne se voient pas : dire qu'ils sont bien la, et
     quand ils reviennent. '' hors vacances. */
  function pauseMsg() {
    const L = hasTT() ? D.timetable.classes : [];
    if (!L.length || !holidayOf(day0())) return '';
    for (let i = 1; i < 120; i++) {
      const d = addD(day0(), i);
      const w = (d.getDay() + 6) % 7;
      const wl = weekLetter(d);
      if (holidayOf(d) || !L.some((c) => c.day === w && (!c.week || c.week === wl))) continue;
      const n = L.length;
      return t('C\'est les vacances : tes ' + n + ' cours sont bien enregistrés, ils ' +
        'reviennent dans ton planning ' + fmtLong(d) + '.', 'It is the holidays: your ' +
        n + ' classes are saved and come back to your plan on ' + fmtLong(d) + '.');
    }
    return '';
  }

  function saveReview() {
    const classes = (ui.draft ? ui.draft.classes : []).map((c) => ({
      id: c.id, day: c.day, start: c.start, end: c.end, subject: c.subject,
      room: c.room || '', color: c.color || subjectColor(c.subject),
      week: c.week || null, ifThen: c.ifThen || ''
    }));
    const hadAB = hasTT() && D.timetable.classes.some((c) => c.week);
    D.timetable = classes.length
      ? { classes: classes, source: ui.draft.source || 'manual', updated: Date.now() }
      : null;
    if (D.timetable && Array.isArray(ui.draft.periods) && ui.draft.periods.length) {
      D.timetable.periods = ui.draft.periods.map((x) => ({ s: x.s, e: x.e }));
    }
    const first = !hasRoutine();
    /* semaines A et B lues sur une image : il faut dire laquelle est en cours */
    const askAB = ui.draft.source !== 'ics' && !hadAB && classes.some((c) => c.week);
    ui.draft = null;
    if (first || askAB) {
      ui.screen = 'rhythm';
    } else {
      /* les cours ont change : on replace les propositions autour */
      rebuildRoutine();
      placeLoose();
      ui.screen = null;
      const pause = pauseMsg();
      toast(pause || t('Emploi du temps enregistré, ta semaine a été réajustée.',
        'Timetable saved, your week was adjusted.'), null, null, pause ? 9000 : 0);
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
        const s = on ? slotsOn(fromKey(k)).find((y) => y.id === u && y.idea) : null;
        const f = s ? tickSlot(k, s) : { id: u };
        if (!s) { setDone(k, u, on); save(); }
        if (on) vib(8);
        render();
        if (f.task) popTask(f.task.id); else popAt(f.id, k);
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
        openExam({ date: D.mode !== 'list' && D.view === 'day' &&
          dkey(ui.cursor) > todayKey() ? dkey(ui.cursor) : '' });
        break;
      case 'exOpen': openSheet(id); break;
      case 'mode': {
        const v = el.getAttribute('data-v') === 'list' ? 'list' : 'plan';
        D.mode = v;
        if (el.getAttribute('data-view')) D.view = el.getAttribute('data-view');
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
          est: estOf(mins),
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
      case 'light': lighten(); break;
      case 'lightNo':
        D.config.light = 1;
        save();
        render();
        break;
      case 'repropose':
        reproposeFocus();
        save();
        render();
        toast(t('Plages de concentration replacées.', 'Focus blocks re-suggested.'));
        break;
      case 'pdfPage':
        if (ui.scan && ui.scan.pick) ui.scan.pick(+el.getAttribute('data-i') || 0);
        break;
      case 'manual': {
        ui.grid.view = 'grid';
        /* apres un import rate, on repart des cours deja enregistres */
        const from = ui.draft || D.timetable || { classes: [] };
        startDraft(from.classes, 'manual', from.periods);
        break;
      }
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
        /* rien n'a ete lu : on revient ou on etait, sans toucher aux cours */
        ui.scan = null;
        ui.screen = ui.draft && ui.draft.classes.length ? 'review' : hasRoutine() ? null : 'start';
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
          : pauseMsg() || t('Vacances activées : tes cours se mettent en pause pendant les ' +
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
          D.config.light = 1;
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
          const pause = first ? pauseMsg() : '';
          toast(pause || (first ? t('Ta semaine est prête. Touche un créneau pour le ' +
            'modifier.', 'Your week is ready. Tap a slot to edit it.')
            : t('Semaine refaite. Tes créneaux perso sont gardés.',
              'Week rebuilt. Your own slots were kept.')), null, null, pause ? 9000 : 0);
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
      onFile(f);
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
        lines.push.apply(lines, icsEvent(d, x.id, x.title, x.start, taskEnd(x),
          exOf(x) ? cap(revInfo(x, k)) : t('Tâche', 'Task'), 10));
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
  /* le meme message partout dans l'app (app.js), un seul a la fois */
  function toast(msg, label, fn, ms) { window.jdToast(msg, label, fn, ms); }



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
          /* une plage remplie garde la cle d'avant : pas de deuxieme rappel */
          key: k + '|' + (s.type === 'prod' && s.from ? s.from : s.id) + '|' + s.start,
          start: s.start, end: s.end,
          title: s.exam ? exName(s.exam) : (s.idea && s.idea.kind === 'subj' ? 'Focus : ' : '') + evName(s),
          room: s.room || (s.idea ? s.idea.why : ''), kind: remKind(s.type), focus: isFocus(s)
        });
      });
    }
    tasksOn(date).forEach((x) => {
      if (x.start == null || x.done || x.struck) return;
      out.push({
        key: k + '|' + x.id + '|' + x.start, start: x.start, end: x.end,
        /* « Révision Maths », puis « contrôle dans 3 jours · exercices, cours
           fermé » apres l'heure */
        title: x.title, room: revInfo(x, k),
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
    const put = {};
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
        at.push([s.start, toHHMM(s.start) + ' ' + evName(s)]);
        if (s.idea && s.idea.ref) put[s.idea.ref] = true;
      });
    }
    const left = tasksOn(date).filter((x) => !x.done && !x.struck);
    left.forEach((x) => {
      if (x.start != null) at.push([x.start, toHHMM(x.start) + ' ' + x.title]);
    });
    /* une tache proposee dans une plage a deja son heure */
    let todo = left.filter((x) => x.start == null && !put[k + '|' + x.id]);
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
    const el = document.querySelector('.jd-toast:not(.out)');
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

  /* les cartes du jour (cartes-etudes.js ecoute ce bouton partout) */
  function reviewCards() {
    const b = document.createElement('button');
    b.hidden = true;
    b.dataset.fcxA = 'tout';
    document.body.appendChild(b);
    b.click();
    b.remove();
  }

  /* « Lancer un Pomodoro » d'un rappel : sur ce creneau ou cette tache */
  function focusKey(key) {
    const p = String(key || '').split('|');
    const k = p[0];
    const id = p.slice(1, -1).join('|');
    if (id && /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof window.pomoFocus === 'function') {
      const s = slotsOn(fromKey(k)).find((x) => x.id === id || (x.type === 'prod' && x.from === id));
      if (s && s.idea && s.idea.kind === 'cards') { reviewCards(); return; }
      const x = s || (D.agenda[k] || []).find((y) => y.id === id);
      if (x) {
        const mins = x.end != null && x.start != null ? x.end - x.start : 0;
        window.pomoFocus({
          title: s ? focusTitleOf(s, k) : x.title,
          color: s ? colOf(s) : taskCol(x),
          est: estOf(mins),
          ref: s ? refOf(s, k) : k + '|' + x.id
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
    wakeExams(true);
    pushPlan();
    const r = root();
    if (r && !r.classList.contains('hidden') && r.style.display !== 'none') {
      const a = document.activeElement;
      if (a && a.closest && a.closest('.pl-quick')) ui.focusQuick = true;
      render();
    }
  };

  /* le creneau de travail en cours, sinon le prochain de la journee */
  function workSlot() {
    const d = day0();
    const k = dkey(d);
    const nm = nowMin();
    const flow = flowOn(d).filter((s) => !(s.task && s.task.struck));
    const L = flow.filter((s) => canFocus(s, k, s.end <= nm));
    const cur = L.find((s) => s.start <= nm);
    return { s: cur || L[0] || null, now: !!cur, flow: flow };
  }

  /* lecture seule pour l'accueil : resume du jour */
  window.JustDoPlan = {
    /* rappels (notif.js) : reglage de cet appareil, fenetre, liste a envoyer */
    remindCfg: remindCfg,
    setRemind: setRemind,
    openRemind: openRemind,
    pushPlan: function () { pushPlan(); },
    /* « maths demain 17h » : le jour et l'heure compris dans un texte */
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
      const next = flowOn(d).find((s) => s.end > nm && s.type !== 'sleep' &&
        !(s.task && (s.task.done || s.task.struck))) || null;
      return {
        progress: progress(d, slots), tasks: tasksOn(d).length,
        next: next ? { title: evName(next), start: toHHMM(next.start) } : null
      };
    },
    /* moment present pour l'accueil : creneau en cours ou prochain */
    now: function () {
      if (!hasRoutine() || D.mode === 'list') return null;
      const d = day0();
      const k = dkey(d);
      const slots = flowOn(d).filter((s) => !(s.gen && isWakeSlot(s)) &&
        !(s.task && s.task.struck));
      const nm = nowMin();
      const m = currentMoment(slots, nm);
      if (!m) return null;
      const s = m.kind === 'slot' ? m.s : m.next;
      const pack = (x) => x ? {
        title: evName(x), type: x.type, why: x.idea ? x.idea.why : '',
        typeLabel: typeLabel(x.type), color: colOf(x),
        start: toHHMM(x.start), end: toHHMM(x.end),
        startMin: x.start, endMin: x.end,
        focus: canFocus(x, k, false) && !(x.idea && x.idea.kind === 'cards')
          ? (x.task ? x.title : focusTitleOf(x, k)) : null,
        mins: x.open ? 0 : x.end - x.start, ifThen: x.ifThen || '',
        id: x.src === 'exam' ? '' : x.id,
        /* tache : Focus la cochera a la fin (« date|id ») */
        ref: refOf(x, k), task: !!x.task
      } : null;
      return {
        kind: m.kind, nowMin: nm, slot: pack(s),
        after: m.kind === 'slot' ? pack(slots.find((x) => x.start >= m.s.end &&
          x !== m.s && !(x.task && (x.task.done || x.task.struck))) || null) : null,
        progress: progress(d, slotsOn(d))
      };
    },
    /* Focus (plan-idees.js) : le creneau de travail en cours, ou le prochain */
    work: function () {
      if (!hasRoutine() || D.mode === 'list' || !ideas()) return null;
      const w = workSlot();
      const s = w.s;
      const nm = nowMin();
      const nx = w.flow.find((y) => y.start > nm && y !== s && y.type !== 'sleep' && y.type !== 'travel' &&
        !(y.task && y.task.done));
      if (!s && !nx) return null;
      const before = !!(s && nx && !w.now && nx.start < s.start);
      return {
        now: w.now, slot: s ? { title: evName(s), why: s.idea ? s.idea.why : '', color: colOf(s),
          start: toHHMM(s.start), end: toHHMM(s.end) } : null,
        after: nx ? { title: nx.exam ? exName(nx.exam) : evName(nx), start: toHHMM(nx.start) } : null,
        dots: s ? ideas().points(ideas().temps(todayKey(), w.flow)[s.id],
          !(s.idea && s.idea.kind === 'cards')) : '',
        lang: { now: t('Maintenant', 'Now'), until: t('jusqu\'à ', 'until '),
          next: t('Prochain créneau', 'Next slot'), go: t('Lancer', 'Start'),
          early: t('Commencer', 'Start now'), on: t('En cours', 'Running'),
          then: before ? t('Avant :', 'Before:') : t('Ensuite :', 'Next:'), at: t('à', 'at') }
      };
    },
    startWork: function () {
      const s = workSlot().s;
      if (!s || typeof window.pomoFocus !== 'function') return;
      if (s.idea && s.idea.kind === 'cards') { reviewCards(); return; }
      const k = todayKey();
      vib(8);
      window.pomoFocus({ title: s.task ? s.title : focusTitleOf(s, k), color: colOf(s),
        est: estOf(s.open ? 0 : s.end - s.start), ref: refOf(s, k) });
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
      if (document.hidden) return;
      tickNow();
      wakeExams();
    });
    setInterval(() => { tickNow(); wakeExams(); }, 30000);
    document.addEventListener('justdo:pomo', onPomo);
    /* cartes revisees depuis ici : le nombre qui reste change */
    document.addEventListener('justdo:cartes', () => {
      if (!r.classList.contains('hidden') && screenNow() === 'board' && D.view === 'day' &&
        !document.querySelector('dialog[open]')) render();
    });
    /* seances manquees : replacees une fois le planning a jour */
    if (window.JustDoSyncPending) {
      document.addEventListener('justdo:synced', () => wakeExams(), { once: true });
    } else setTimeout(() => wakeExams(), 0);
  }

  repairOnLoad();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/* fin de planning.js */
