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
      '<path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>')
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
    return c;
  }

  const emptyWeek = () => [[], [], [], [], [], [], []];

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
      view: 'day'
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
    /* synchro : taches supprimees et coches changees, avec leur date */
    o.removed = keepRecent(p.removed);
    o.doneTs = keepRecent(p.doneTs);
    o.view = ['day', 'week', 'month'].indexOf(p.view) >= 0 ? p.view : 'day';
    return o;
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return blankData();
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return blankData();
      if (p.version !== 2) {
        const m = migrateV1(p);
        /* Date de la derniere vraie modification (ts de la v1.3.0), pas
           celle de la conversion : sinon la vieille copie d'un appareil
           mis a jour plus tard passerait pour la plus recente a la synchro
           et ecraserait le planning deja au nouveau format. */
        m.updated = Number(p.ts) || 1;
        const n = normalize(m);
        /* migration ecrite tout de suite : elle ne se refait jamais */
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(n)); }
        catch (e) { /* plein */ }
        return n;
      }
      return normalize(p);
    } catch (e) {
      return blankData();
    }
  }

  let D = loadData();

  /* Date chaque changement pour la synchro entre appareils (compte.js) :
     tache ajoutee ou modifiee (ts), tache supprimee (removed), creneau
     coche ou decoche (doneTs). La modification la plus recente gagne. */
  function stampChanges() {
    let old = null;
    try { old = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); }
    catch (e) { old = null; }
    if (!old || old.version !== 2) old = {};
    const now = Date.now();
    const sig = (x, k) => JSON.stringify([k, x.title, x.start, x.end, x.cat,
      !!x.done, !!x.struck]);
    const prev = {};
    Object.keys(old.agenda || {}).forEach((k) => {
      (old.agenda[k] || []).forEach((x) => {
        if (x && x.id) prev[x.id] = sig(x, k);
      });
    });
    const seen = {};
    Object.keys(D.agenda).forEach((k) => {
      D.agenda[k].forEach((x) => {
        seen[x.id] = true;
        if (!x.ts || prev[x.id] !== sig(x, k)) x.ts = now;
      });
    });
    D.removed = D.removed || {};
    Object.keys(prev).forEach((id) => { if (!seen[id]) D.removed[id] = now; });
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

  /* Routine complete : on garde les creneaux crees par l'eleve (user),
     on regenere le reste autour des cours. */
  function generateRoutine(cfg, classes, keep) {
    const week = emptyWeek();
    const wakeM = toMin(cfg.wake);
    let sleepM = toMin(cfg.sleep);
    if (sleepM <= wakeM) sleepM += 1440;
    const dinM = toMin(cfg.dinner);
    const dinEnd = dinM + (parseInt(cfg.dinnerDur, 10) || 45);
    const travel = parseInt(cfg.travel, 10) || 0;
    const busy = emptyWeek();
    const classMin = [0, 0, 0, 0, 0, 0, 0];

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
    const add = (d, type, title, start, end, extra) => {
      const s = Object.assign({
        id: uid(), type: type, title: title, start: start, end: end, gen: true
      }, extra || {});
      week[d].push(s);
      busy[d].push(s);
    };
    const hasType = (d, type) => week[d].some((s) => s.user && s.type === type);

    for (let d = 0; d < 7; d++) {
      const cl = classesOfDow(d, classes);
      if (!hasType(d, 'sleep')) {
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
      if (!hasType(d, 'meal')) {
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
        if (dinEnd > dinM && isFree(busy[d], dinM, dinEnd)) {
          add(d, 'meal', t('Dîner & déconnexion', 'Dinner & unwind'),
            dinM, dinEnd);
        }
      }
      add(d, 'sleep', t('Coucher', 'Bedtime'), sleepM, sleepM + 60);
    }

    (cfg.hobbies || []).forEach((hb) => {
      const hd = parseInt(hb.day, 10);
      const hs = toMin(hb.start);
      const he = toMin(hb.end);
      if (hd >= 0 && hd < 7 && he > hs && isFree(busy[hd], hs, he)) {
        add(hd, 'hobby', hb.title || t('Loisir', 'Hobby'), hs, he);
      }
    });

    const sDur = parseInt(cfg.sportDur, 10) || 60;
    if (cfg.sportMode === 'fixed') {
      for (let fd = 0; fd < 7; fd++) {
        const fs = cfg.fixedSport[fd];
        if (fs && fs.enabled) {
          const st = toMin(fs.start);
          const dr = parseInt(fs.duration, 10) || 60;
          if (isFree(busy[fd], st, st + dr)) {
            add(fd, 'sport', t('Sport', 'Workout'), st, st + dr);
          }
        }
      }
    } else {
      const target = Math.min(7, Math.max(0, parseInt(cfg.sportCount, 10) || 0));
      const ranked = [0, 1, 2, 3, 4, 5, 6].sort((a, b) =>
        (classMin[a] - (a >= 5 ? 60 : 0)) - (classMin[b] - (b >= 5 ? 60 : 0)));
      /* on evite deux jours de sport colles quand c'est possible */
      const order = [];
      ranked.forEach((d) => { if (order.length < 7) order.push(d); });
      let placed = 0;
      const used = [];
      const tryDay = (di, spread) => {
        if (used.indexOf(di) >= 0) return false;
        if (spread && used.some((u) => Math.abs(u - di) === 1)) return false;
        const cl = classesOfDow(di, classes);
        const last = cl.length ? Math.max.apply(null, cl.map((c) => c.end)) : 0;
        const cands = cl.length
          ? [last + travel + 30, 1050, 1080, wakeM + 30]
          : [630, 960, 1020, 540];
        for (let c = 0; c < cands.length; c++) {
          const cs = Math.round(cands[c] / 15) * 15;
          const ce = cs + sDur;
          if (cs >= wakeM + 30 && ce <= sleepM - 45 && isFree(busy[di], cs, ce)) {
            add(di, 'sport', t('Sport', 'Workout'), cs, ce);
            used.push(di);
            return true;
          }
        }
        return false;
      };
      for (let r = 0; r < order.length && placed < target; r++) {
        if (tryDay(order[r], true)) placed++;
      }
      for (let r = 0; r < order.length && placed < target; r++) {
        if (tryDay(order[r], false)) placed++;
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

  /* routine complete (garde les creneaux de l'eleve) */
  function rebuildRoutine() {
    const keep = D.routine
      ? D.routine.map((l) => l.filter((s) => s.user))
      : null;
    D.routine = generateRoutine(D.config,
      D.timetable ? D.timetable.classes : [], keep);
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
  function slotsOn(date) {
    const k = dkey(date);
    const d = dow(date);
    const o = ov(k);
    const out = [];
    const wl = weekLetter(date);
    if (D.timetable) {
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
        out.push(Object.assign({ src: 'routine' }, s));
      });
    }
    o.add.forEach((s) => out.push(Object.assign({ src: 'once' }, s)));
    return out.sort(byStart);
  }

  const tasksOn = (date) => D.agenda[dkey(date)] || [];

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

  function render() {
    const r = root();
    if (!r) return;
    const sc = screenNow();
    let h = '';
    if (sc === 'start') h = startHtml();
    else if (sc === 'scan') h = scanHtml();
    else if (sc === 'review') h = reviewHtml();
    else if (sc === 'rhythm') h = rhythmHtml();
    else h = boardHtml();
    r.innerHTML = '<div class="pl-wrap pl-sc-' + sc + '">' + h + '</div>';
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
      t('Ton sommeil est protégé : rien ne se place dans la dernière heure ' +
        'avant le coucher.', 'Your sleep is protected: nothing is placed ' +
        'in the last hour before bedtime.'),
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

    return headHtml(t('Ta journée type', 'Your typical day'),
      t("Quelques réglages, et l'app construit ta semaine autour de tes cours.",
        'A few settings, and the app builds your week around your classes.'),
      (hasRoutine() ? btn('back', t('Annuler', 'Cancel'), '', '') : '') +
      (hasRoutine()
        ? btn('generate', t('Refaire ma semaine', 'Rebuild my week'), ICO.spark,
          'pl-btn-primary')
        : btn('generate', t('Créer ma semaine', 'Build my week'), ICO.spark,
          'pl-btn-primary'))) +
      '<div class="pl-cards">' + c1 + c2 + c3 + c4 + '</div>';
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
      pill + remindBtn() + tutoBtn()) +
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
      btn('addTask', t('Tâche', 'Task'), ICO.plus, 'pl-btn-primary') +
      btn('editTT', t('Mon emploi du temps', 'My timetable'), ICO.cal, '') +
      '<label class="pl-shoot sm" title="' + t('Prendre mon emploi du temps ' +
        'en photo', 'Snap my timetable') + '">' + ICO.cam + '<b>' +
      t('Photo EDT', 'Snap timetable') + '</b><input type="file" ' +
      'accept="image/*" capture="environment" data-in="photo" hidden></label>' +
      btn('rhythm', t('Ma journée type', 'My typical day'), ICO.tune, '') +
      btn('ics', t('Ajouter à mon agenda', 'Add to my calendar'), ICO.calAdd, '') +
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
  function focusBtn(title, color, mins) {
    if (typeof window.pomoFocus !== 'function') return '';
    return '<button type="button" class="pl-focus" data-act="focus" ' +
      'data-title="' + esc(title) + '" data-c="' + esc(color) + '" ' +
      'data-m="' + (mins || 0) + '" aria-label="' +
      t('Lancer un Pomodoro : ', 'Start a Pomodoro: ') + esc(title) + '">' +
      ICO.play + '<span>Focus</span></button>';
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
        ? '<span class="pl-task-h">' + ICO.clock + toHHMM(x.start) +
          (x.end != null && x.end > x.start ? ' – ' + toHHMM(x.end) : '') +
          '</span>' : '') + '</button>' +
      (k === todayKey() && !x.done && !x.struck &&
        !(x.end != null && x.end <= nowMin())
        ? focusBtn(x.title, TYPE_COL[x.cat] || TYPE_COL.task,
          x.end != null && x.start != null ? x.end - x.start : 0)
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
    const isBed = s.type === 'sleep' && s.gen && s.start >= toMin(D.config.sleep) - 1 &&
      s.end - s.start === 60;
    return '<li class="pl-ev t-' + s.type + (done ? ' is-done' : '') +
      (state.now ? ' is-now' : '') + (state.past ? ' is-past' : '') +
      (s.type === 'school' ? ' is-class' : '') + '" style="--c:' + colOf(s) +
      '" data-s="' + s.start + '" data-e="' + (isBed ? s.start : s.end) + '"' +
      (state.now ? ' data-now' : '') + '>' +
      '<div class="pl-ev-time"><b>' + toHHMM(s.start) + '</b>' +
      (isBed ? '' : '<span>' + toHHMM(s.end) + '</span>') + '</div>' +
      '<div class="pl-ev-card"><button type="button" class="pl-ev-main" ' +
      'data-act="slot" data-k="' + k + '" data-id="' + esc(s.id) + '">' +
      (state.now ? '<span class="pl-ev-badge"><i class="pl-live" ' +
        'aria-hidden="true"></i>' + t('Maintenant', 'Now') + '</span>' : '') +
      '<span class="pl-ev-title">' + esc(s.title || typeLabel(s.type)) +
      '</span><span class="pl-ev-sub">' + sub.join(' · ') + '</span>' +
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
    return '<div class="pl-nowgrp">' + nowBarHtml(m, nm) + pomoBtnHtml('pl-nowpomo') +
      '</div>';
  }

  const nowLine = (nm) => '<li class="pl-nowline" aria-hidden="true">' +
    '<span class="pl-nowline-t">' + toHHMM(nm) + '</span><i></i></li>';

  function dayHtml() {
    const date = ui.cursor;
    const k = dkey(date);
    const tk = todayKey();
    const isToday = k === tk;
    const future = k > tk;
    const slots = slotsOn(date);
    const tasks = tasksOn(date);
    const pr = progress(date, slots);
    const nm = isToday ? nowMin() : -1;
    const mom = isToday ? currentMoment(slots, nm) : null;
    let lineDone = !mom || mom.kind === 'slot';
    /* trous libres : entre la fin d'un creneau et le debut du suivant */
    let list = '';
    let cursor = null;
    slots.forEach((s) => {
      if (!lineDone && s.start > nm) { list += nowLine(nm); lineDone = true; }
      if (cursor != null && s.start - cursor >= 30) {
        list += '<li class="pl-gap"><button type="button" data-act="addAt" ' +
          'data-k="' + k + '" data-s="' + cursor + '" data-e="' + s.start + '">' +
          '<span>' + t('Libre', 'Free') + ' · ' + fmtDur(s.start - cursor) +
          '</span>' + ICO.plus + '</button></li>';
      }
      const now = !!(mom && mom.kind === 'slot' && mom.s === s);
      const past = (k < tk) || (isToday && nm >= s.end);
      list += slotRow(s, k, {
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

    return '<div class="pl-day">' +
      '<div class="pl-day-head"><div><span class="pl-day-kicker">' +
      (isToday ? t("Aujourd'hui", 'Today') : future ? t('À venir', 'Upcoming')
        : t('Passé', 'Past')) + '</span><h3>' + esc(cap(fmtLong(date))) +
      '</h3><p>' + (nClass ? nClass + ' ' + t('cours', nClass > 1 ? 'classes'
        : 'class') : t('Pas de cours', 'No classes')) + ' · ' + all.length +
      ' ' + (all.length > 1 ? t('tâches', 'tasks') : t('tâche', 'task')) +
      '</p></div><div class="pl-ring" style="--p:' + pct + '"><b>' + pct +
      '%</b></div></div>' +
      (mom ? nowBlockHtml(mom, nm) : '') +
      '<section class="pl-todo"><div class="pl-todo-head"><h4>' +
      t('À faire ce jour', 'To do this day') + '</h4>' +
      '<button type="button" class="pl-mini" data-act="addTask" data-k="' + k +
      '">' + ICO.plus + '<span>' + t('Ajouter', 'Add') + '</span></button></div>' +
      (all.length ? '<ul class="pl-tasks">' + all.map((x) => taskRow(x, k))
        .join('') + '</ul>'
        : '<p class="pl-empty">' + t('Rien de prévu. Programme une tâche, ' +
          'un devoir ou une révision pour ce jour.', 'Nothing planned. Add a ' +
          'task, homework or study session for this day.') + '</p>') +
      '</section>' +
      (slots.length ? '<ol class="pl-tl">' + list + '</ol>'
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
      h += '<div class="pl-wcol' + (k === tk ? ' is-today' : '') + '">' +
        '<button type="button" class="pl-wcol-head" data-act="openDay" ' +
        'data-k="' + k + '"><span>' + names[i] + '</span><b>' + d.getDate() +
        '</b><i class="pl-wbar"><i style="transform:scaleX(' + (pct / 100) +
        ')"></i></i></button>' +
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
        (k === tk ? ' is-today' : '') + (k < tk ? ' is-past' : '') +
        '" data-act="openDay" data-k="' + k + '" aria-label="' +
        esc(fmtLong(d)) + '"><b>' + d.getDate() + '</b><span class="pl-dots">' +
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
      '<div class="pl-legend"><span><i class="d-cls"></i>' + t('Cours', 'Classes') +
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
    const slots = slotsOn(ui.cursor);
    const mom = currentMoment(slots, nm);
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
      '<label class="pl-flab">' + t('Type', 'Type') + '</label>' +
      catChips(x.cat || 'prod', 'cat') +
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
      dlg.querySelector('[data-x="cancel"]').onclick = () => dlg.close();
      const del = dlg.querySelector('[data-x="del"]');
      if (del) {
        del.onclick = () => {
          const i = list.indexOf(cur);
          if (i >= 0) list.splice(i, 1);
          if (!list.length) delete D.agenda[k];
          save();
          dlg.close();
          render();
          toast(t('Tâche supprimée', 'Task deleted'), t('Annuler', 'Undo'), () => {
            (D.agenda[k] || (D.agenda[k] = [])).push(cur);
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
        if (!cur && f.elements.weekly.checked && s != null) {
          if (!D.routine) D.routine = emptyWeek();
          const d = dow(fromKey(nk));
          D.routine[d].push({
            id: uid(), type: cat === 'task' ? 'task' : cat, title: title,
            start: s, end: en, user: true
          });
          D.routine[d].sort(byStart);
        } else {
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
    return slotsOn(fromKey(k)).find((s) => s.id === id) || null;
  }

  function openSlot(k, id) {
    const s = findSlot(k, id);
    if (!s) return;
    const isClass = s.src === 'class';
    const dateLab = fmtShort(fromKey(k));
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
      '<div class="pl-scope"><label class="pl-cat"><input type="radio" ' +
      'name="scope" value="week"' + (s.src === 'once' ? ' disabled' : ' checked') +
      '><span>' + t('Chaque semaine', 'Every week') + '</span></label>' +
      '<label class="pl-cat"><input type="radio" name="scope" value="day"' +
      (s.src === 'once' ? ' checked' : '') + '><span>' +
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

  function updateSlot(k, s, patch, scope) {
    if (s.src === 'once') {
      const o = ovw(k);
      const it = o.add.find((x) => x.id === s.id);
      if (it) Object.assign(it, patch);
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
    } else if (scope === 'week' && s.src === 'routine') {
      const d = dow(fromKey(k));
      D.routine[d] = D.routine[d].filter((x) => x.id !== s.id);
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
      s.src = 'edt.js?v=1.6.0';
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
      week: c.week || null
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
        x.done = !x.done;
        if (x.done) x.struck = false;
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
      case 'pomo': startPomo(); break;
      case 'focus': {
        const mins = +el.getAttribute('data-m') || 0;
        vib(8);
        window.pomoFocus({
          title: el.getAttribute('data-title'),
          color: el.getAttribute('data-c'),
          est: mins ? Math.max(1, Math.round(mins / 30)) : 1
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
      case 'sportMode':
        D.config.sportMode = el.getAttribute('data-v');
        render();
        break;
      case 'hbDel':
        D.config.hobbies.splice(parseInt(el.getAttribute('data-i'), 10), 1);
        render();
        break;
      case 'hbAdd':
        D.config.hobbies.push({
          day: 5, title: t('Loisir', 'Free time'), start: '15:00', end: '17:00'
        });
        render();
        break;
      case 'hbPreset': {
        const p = el.getAttribute('data-p').split('|');
        D.config.hobbies.push({
          title: p[0], day: parseInt(p[1], 10), start: p[2], end: p[3]
        });
        render();
        break;
      }
      case 'generate': {
        const first = !hasRoutine();
        const run = () => {
          rebuildRoutine();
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
    if (el.hasAttribute('data-cfg')) {
      const key = el.getAttribute('data-cfg');
      D.config[key] = el.hasAttribute('data-num') ? parseInt(el.value, 10) : el.value;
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
      if (el.type === 'checkbox') {
        D.config.fixedSport[i][f] = el.checked;
        render();
      } else {
        D.config.fixedSport[i][f] = f === 'duration' ? parseInt(el.value, 10) : el.value;
      }
      return;
    }
    if (el.hasAttribute('data-hb')) {
      const i = parseInt(el.getAttribute('data-hb'), 10);
      const f = el.getAttribute('data-f');
      D.config.hobbies[i][f] = f === 'day' ? parseInt(el.value, 10) : el.value;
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
        const isBed = s.type === 'sleep' && s.gen &&
          s.start >= toMin(D.config.sleep) - 1;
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
     notifications depend du navigateur. Les rappels partent tant que
     l'appli est ouverte, meme en arriere-plan ; appli fermee, il
     faudrait un serveur d'envoi.
     ===================================================================== */
  const K_REM = 'justdo-plan-remind';
  const K_REM_LOG = 'justdo-plan-remind-log';
  const REM_KINDS = ['prod', 'sport', 'task', 'school', 'other'];
  const REM_LEADS = [0, 5, 10, 15];
  /* rappel manque (appli endormie) : on le donne encore 10 min apres */
  const REM_LATE = 10 * 60000;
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

  /* creneaux et taches a heure fixe d'une date */
  function remEvents(date) {
    const k = dkey(date);
    const out = [];
    slotsOn(date).forEach((s) => {
      out.push({
        key: k + '|' + s.id + '|' + s.start, start: s.start, end: s.end,
        title: s.title || typeLabel(s.type), room: s.room || '',
        kind: remKind(s.type), focus: isFocus(s)
      });
    });
    tasksOn(date).forEach((x) => {
      if (x.start == null || x.done || x.struck) return;
      out.push({
        key: k + '|' + x.id + '|' + x.start, start: x.start, end: x.end,
        title: x.title, room: '', kind: x.cat === 'hobby' ? 'other' : remKind(x.cat),
        focus: x.cat === 'prod'
      });
    });
    return out;
  }

  /* extra : rappels gardes pendant que l'onglet etait cache */
  function remCheck(extra) {
    const c = remindCfg();
    if (!c.on) return;
    const now = Date.now();
    const log = remLog();
    const today = day0();
    const due = Array.isArray(extra) ? extra.slice() : [];
    [today, addD(today, 1)].forEach((d) => {
      remEvents(d).forEach((ev) => {
        if (!c.kinds[ev.kind] || log[ev.key]) return;
        const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, ev.start)
          .getTime();
        const ring = at - c.lead * 60000;
        const endAt = ev.end != null && ev.end > ev.start
          ? at + (ev.end - ev.start) * 60000 : Infinity;
        if (now < ring || now > at + REM_LATE || now >= endAt) return;
        log[ev.key] = now;
        due.push({ ev: ev, at: at });
      });
    });
    if (!due.length) return;
    saveRemLog(log);
    remFire(due);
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
    const seen = document.visibilityState === 'visible' && document.hasFocus();
    if (!seen && notifOk()) {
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
      : t('Voir', 'View'), first.ev.focus ? startPomo : openPlanView, 12000);
    const el = document.querySelector('.pl-toast');
    if (el) el.classList.add('pl-toast-rem');
  }

  function remNotify(ev, body) {
    const opt = {
      body: body, icon: 'logo-square.png', tag: 'justdo-plan-' + ev.key,
      vibrate: [120, 60, 120], data: { justdo: 'plan', focus: !!ev.focus }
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

  function permText(perm) {
    if (perm === 'granted') {
      return t('Notifications autorisées : le rappel s\'affiche même si Just do ' +
        'est caché derrière une autre fenêtre.', 'Notifications are allowed: ' +
        'reminders show up even when Just do is behind another window.');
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
    const perm = 'Notification' in window ? Notification.permission : 'none';
    const kinds = [['prod', t('Travail perso', 'Study'), TYPE_COL.prod],
      ['sport', t('Sport', 'Workout'), TYPE_COL.sport],
      ['task', t('Tâches', 'Tasks'), TYPE_COL.task],
      ['school', t('Cours', 'Classes'), TYPE_COL.school],
      ['other', t('Le reste (repas, trajets, loisirs…)',
        'Everything else (meals, commutes, free time…)'), TYPE_COL.travel]];
    const leads = [[0, t('Au début du créneau', 'When it starts')],
      [5, t('5 min avant', '5 min before')], [10, t('10 min avant', '10 min before')],
      [15, t('15 min avant', '15 min before')]];
    openDlg('<div class="dlg-head"><h3>' + t('Rappels', 'Reminders') + '</h3><span>' +
      t('Réglage de cet appareil', 'Setting for this device') + '</span></div>' +
      '<label class="pl-check pl-rem-on"><input type="checkbox" name="on"' +
      (c.on ? ' checked' : '') + '><span>' + t('Me prévenir quand un créneau ' +
        'commence', 'Remind me when a time slot starts') + '</span></label>' +
      '<div class="pl-rem-opts">' +
      '<label class="pl-flab">' + t('Quand', 'When') + '</label>' +
      '<select class="pl-input pl-wide" name="lead">' + leads.map((x) =>
        opt(String(x[0]), x[1], x[0] === c.lead)).join('') + '</select>' +
      '<label class="pl-flab">' + t('Pour quels créneaux', 'For which slots') +
      '</label><div class="pl-cats">' + kinds.map((x) => '<label class="pl-cat" ' +
        'style="--c:' + x[2] + '"><input type="checkbox" name="k-' + x[0] + '"' +
        (c.kinds[x[0]] ? ' checked' : '') + '><span>' + esc(x[1]) + '</span></label>')
        .join('') + '</div></div>' +
      '<p class="pl-rem-note" data-perm="' + perm + '">' + permText(perm) + '</p>' +
      '<p class="pl-rem-note">' + t('Les rappels partent tant que Just do est ' +
        'ouvert, même en arrière-plan. Si tu fermes l\'appli, ils ne peuvent pas ' +
        'partir.', 'Reminders work while Just do is open, even in the background. ' +
        'If you close the app, they cannot be sent.') + '</p>' +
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
      dlg.querySelector('[data-x="test"]').onclick = () => {
        askNotifPerm(() => {
          const out = dlg.querySelector('.pl-rem-test');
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
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        const n = { on: f.elements.on.checked, lead: +f.elements.lead.value || 0,
          kinds: {} };
        REM_KINDS.forEach((x) => { n.kinds[x] = !!f.elements['k-' + x].checked; });
        try { localStorage.setItem(K_REM, JSON.stringify(n)); } catch (er) { /* */ }
        const done = () => {
          dlg.close();
          render();
          toast(n.on ? t('Rappels activés sur cet appareil.',
            'Reminders are on for this device.')
            : t('Rappels désactivés.', 'Reminders are off.'));
          /* le message « actives » d'abord, puis les rappels deja dus */
          setTimeout(remCheck, 2600);
        };
        if (n.on) askNotifPerm(done);
        else done();
      };
    });
  }

  function remStart() {
    clearInterval(remTimer);
    remTimer = setInterval(remCheck, 20000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      const late = (remPending || []).filter((x) => Date.now() < x.at + REM_LATE);
      remPending = null;
      remCheck(late);
    });
    setTimeout(remCheck, 1500);
    /* clic sur une notification de rappel (voir sw.js) */
    const sw = navigator.serviceWorker;
    if (sw && sw.addEventListener) {
      sw.addEventListener('message', (e) => {
        const m = e.data;
        if (!m || m.type !== 'justdo-notif' || m.kind !== 'plan') return;
        if (m.action === 'pomo') startPomo();
        else openPlanView();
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

  /* appele par compte.js apres une fusion avec le cloud */
  window.planReload = function () {
    D = loadData();
    const r = root();
    if (r && !r.classList.contains('hidden') && r.style.display !== 'none') render();
  };

  /* lecture seule pour l'accueil : resume du jour */
  window.JustDoPlan = {
    today: function () {
      if (!hasRoutine()) return null;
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
      if (!hasRoutine()) return null;
      const d = day0();
      const k = dkey(d);
      const slots = slotsOn(d).filter((s) => !(s.type === 'sleep' && s.gen &&
        s.start < toMin(D.config.sleep) - 1));
      const nm = nowMin();
      const m = currentMoment(slots, nm);
      if (!m) return null;
      const s = m.kind === 'slot' ? m.s : m.next;
      const pack = (x) => x ? {
        title: x.title || typeLabel(x.type), type: x.type,
        typeLabel: typeLabel(x.type), color: colOf(x),
        start: toHHMM(x.start), end: toHHMM(x.end),
        startMin: x.start, endMin: x.end,
        focus: (x.type === 'prod' || x.type === 'task') &&
          !unitsOf(x).every((u) => isDone(k, u)) ? focusTitleOf(x, k) : null,
        mins: x.end - x.start, ifThen: x.ifThen || '', id: x.id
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/* fin de planning.js */
