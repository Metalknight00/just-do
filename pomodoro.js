/* ==========================================================================
   Just do - Pomodoro (v0.7.0 Obsidian Deep Focus)
   ========================================================================== */
(function () {
  var KS = 'justdo-pomo-settings';
  var KT = 'justdo-pomo-tasks';
  var KDEL = 'justdo-pomo-deleted';
  var KST = 'justdo-pomo-state';

  var DEF = {
    a: 25, b: 50, short: 5, long: 15, every: 4,
    autoBreaks: false, autoPomos: false,
    autoCheck: false, bottom: true, sound: true,
    sndF: 'cloche', sndB: 'levelup'
  };

  var P = {
    fr: {
      focus: 'Focus', short: 'Pause courte', long: 'Pause longue',
      start: 'Démarrer', pause: 'Pause',
      reset: 'Réinitialiser', skip: 'Passer',
      cycle: 'Session', settings: 'Réglages',
      tasks: 'Tâches', actions: 'Actions',
      addTask: '+ Ajouter une tâche',
      titlePh: 'Que dois-tu accomplir ?',
      notePh: 'Ajouter une note (optionnel)...',
      estLab: 'Pomodoros estimés (terminés / objectif)',
      edit: 'Éditer', save: 'Enregistrer', cancel: 'Annuler',
      del: 'Supprimer', emptyTasks: 'Aucune tâche pour le moment.',
      clearDone: 'Supprimer les tâches terminées',
      unchkAll: 'Tout décocher',
      clearAll: 'Tout effacer',
      pomos: 'Pomos', finishAt: 'Fin estimée',
      cfgTitle: 'Réglages du Pomodoro',
      timers: 'Durées (minutes)',
      pomoA: 'Focus court', pomoB: 'Focus long',
      sBreak: 'Pause courte', lBreak: 'Pause longue',
      lEvery: 'Pause longue tous les (sessions)',
      auto: 'Automatisation',
      autoB: 'Démarrer les pauses automatiquement',
      autoP: 'Démarrer les pomodoros automatiquement',
      taskOpt: 'Gestion des tâches',
      autoC: 'Cocher la tâche quand ses pomodoros sont atteints',
      bot: 'Déplacer les tâches cochées en bas',
      snd: 'Signal sonore en fin de session',
      sons: 'Sonneries', sEndF: 'Fin du focus', sEndB: 'Fin de la pause',
      mine: 'Ma musique', mineNew: 'Ma musique (importer)…', change: 'Changer de musique',
      test: 'Écouter', sStop: 'Couper le son', prep: 'Préparation…',
      eBig: 'Fichier trop lourd (25 Mo max).', eRead: 'Ce fichier ne peut pas être lu.',
      mineNote: 'Ta musique reste sur cet appareil. Les 15 premières secondes jouent.',
      done: 'Fermer', chk: 'Cocher', close: 'Fermer',
      fromPlan: 'Planifier',
      fromList: 'De ta liste :',
      resume: 'Reprendre', goOn: 'Continuer',
      mini: 'Pas envie ? Fais juste 5 minutes',
      miniRun: 'Juste 5 minutes',
      miniQ: '5 minutes de faites. Tu continues ?',
      miniS: 'Encore {n} min et c\'est un pomodoro complet.',
      miniNo: 'J\'arrête là',
      kept: '{n} min gardées pour aujourd\'hui.',
      cut: 'Focus arrêté.',
      nextFoc: 'Celui-ci continue. Le prochain fera {n} min.',
      endF: 'Focus terminé. {n} min de pause ?', goBrk: 'Lancer la pause',
      endB: 'Pause finie.', goFoc: 'Lancer le focus',
      endM: '5 minutes de faites. Tu continues ?',
      lateF: 'Ton focus est allé au bout : {n} min comptées.',
      today: 'Aujourd\'hui :', pomo1: 'pomodoro', pomoN: 'pomodoros',
      cleared: 'Tâches effacées.', delOne: 'Tâche supprimée.', undo: 'Annuler'
    },
    en: {
      focus: 'Focus', short: 'Short break', long: 'Long break',
      start: 'Start', pause: 'Pause',
      reset: 'Reset', skip: 'Skip',
      cycle: 'Session', settings: 'Settings',
      tasks: 'Tasks', actions: 'Actions',
      addTask: '+ Add task',
      titlePh: 'What are you working on?',
      notePh: 'Add a note (optional)...',
      estLab: 'Estimated pomodoros (done / target)',
      edit: 'Edit', save: 'Save', cancel: 'Cancel',
      del: 'Delete', emptyTasks: 'No tasks yet.',
      clearDone: 'Clear completed tasks',
      unchkAll: 'Uncheck all',
      clearAll: 'Clear all',
      pomos: 'Pomos', finishAt: 'Finish at',
      cfgTitle: 'Pomodoro settings',
      timers: 'Timers (minutes)',
      pomoA: 'Short focus', pomoB: 'Long focus',
      sBreak: 'Short break', lBreak: 'Long break',
      lEvery: 'Long break interval (sessions)',
      auto: 'Automation',
      autoB: 'Auto-start breaks',
      autoP: 'Auto-start pomodoros',
      taskOpt: 'Task behavior',
      autoC: 'Auto-complete task when target is reached',
      bot: 'Move completed tasks to bottom',
      snd: 'Play sound when timer ends',
      sons: 'Sounds', sEndF: 'End of focus', sEndB: 'End of break',
      mine: 'My music', mineNew: 'My music (import)…', change: 'Change music',
      test: 'Play', sStop: 'Stop sound', prep: 'Preparing…',
      eBig: 'File too large (25 MB max).', eRead: 'This file cannot be read.',
      mineNote: 'Your music stays on this device. The first 15 seconds play.',
      done: 'Close', chk: 'Check', close: 'Close',
      fromPlan: 'Planner',
      fromList: 'From your list:',
      resume: 'Resume', goOn: 'Keep going',
      mini: 'Not feeling it? Just do 5 minutes',
      miniRun: 'Just 5 minutes',
      miniQ: '5 minutes done. Keep going?',
      miniS: '{n} more min and it\'s a full pomodoro.',
      miniNo: 'Stop here',
      kept: '{n} min saved for today.',
      cut: 'Focus stopped.',
      nextFoc: 'This one keeps going. The next will last {n} min.',
      endF: 'Focus done. {n} min break?', goBrk: 'Start the break',
      endB: 'Break\'s over.', goFoc: 'Start focus',
      endM: '5 minutes done. Keep going?',
      lateF: 'Your focus made it to the end: {n} min counted.',
      today: 'Today:', pomo1: 'pomodoro', pomoN: 'pomodoros',
      cleared: 'Tasks cleared.', delOne: 'Task deleted.', undo: 'Undo'
    }
  };

  function lg() { return (typeof lang === 'string' && P[lang]) ? lang : 'fr'; }
  function tr(k) { return P[lg()][k] || P.fr[k] || k; }

  function num(v, d, min, max) {
    var n = parseInt(v, 10);
    if (!Number.isFinite(n)) return d;
    return Math.max(min, Math.min(max, n));
  }

  var cfgP = loadS();
  var tasks = loadT();
  var st = loadSt();
  var tickId = null;
  var editId = null;
  var menuOpen = false;

  function loadS() {
    var r = store.get(KS, {}) || {};
    return {
      a: num(r.a, DEF.a, 1, 180),
      b: num(r.b, DEF.b, 1, 240),
      short: num(r.short, DEF.short, 1, 60),
      long: num(r.long, DEF.long, 1, 90),
      every: num(r.every, DEF.every, 1, 12),
      autoBreaks: !!r.autoBreaks,
      autoPomos: !!r.autoPomos,
      autoCheck: !!r.autoCheck,
      bottom: r.bottom !== undefined ? !!r.bottom : DEF.bottom,
      sound: r.sound !== undefined ? !!r.sound : DEF.sound,
      sndF: typeof r.sndF === 'string' ? r.sndF.slice(0, 20) : DEF.sndF,
      sndB: typeof r.sndB === 'string' ? r.sndB.slice(0, 20) : DEF.sndB
    };
  }
  function saveS() { store.set(KS, cfgP); }

  function loadT() {
    var a = store.get(KT, []);
    if (!Array.isArray(a)) return [];
    return a.filter(function (x) { return x && typeof x.txt === 'string'; })
      .map(function (x) {
        return {
          id: String(x.id || Math.random().toString(36).slice(2, 9)),
          txt: x.txt.slice(0, 140),
          note: typeof x.note === 'string' ? x.note.slice(0, 400) : '',
          est: num(x.est, 1, 1, 99),
          done: num(x.done, 0, 0, 999),
          checked: !!x.checked,
          /* lien vers la tache de la liste (Planifier) : « date|id » */
          ref: typeof x.ref === 'string' ? x.ref.slice(0, 60) : ''
        };
      });
  }
  /* Les ids supprimes sont notes dans KDEL ({ id: date }) : sans ca,
     la synchro cloud (union des deux listes) faisait revenir les taches
     supprimees au lancement suivant. */
  function saveT() {
    var prev = store.get(KT, []);
    if (Array.isArray(prev)) {
      var keep = {};
      tasks.forEach(function (x) { keep[x.id] = true; });
      var del = store.get(KDEL, {}) || {};
      var now = Date.now();
      var added = false;
      prev.forEach(function (x) {
        if (x && x.id && !keep[String(x.id)]) {
          del[String(x.id)] = now;
          added = true;
        }
      });
      if (added) store.set(KDEL, del);
    }
    store.set(KT, tasks);
  }

  function durSec(mode, preset) {
    var pr = preset || (st ? st.preset : 'a');
    if (mode === 'short') return cfgP.short * 60;
    if (mode === 'long') return cfgP.long * 60;
    return (pr === 'b' ? cfgP.b : cfgP.a) * 60;
  }

  function loadSt() {
    var r = store.get(KST, null) || {};
    var mode = ['focus', 'short', 'long'].includes(r.mode) ? r.mode : 'focus';
    var preset = r.preset === 'b' ? 'b' : 'a';
    var d = durSec(mode, preset);
    var rem = Number.isFinite(r.rem) && r.rem > 0 ? Math.min(r.rem, 86400) : d;
    var dur = Number.isFinite(r.dur) && r.dur >= 60 ? Math.min(r.dur, 86400) : d;
    return {
      mode: mode,
      preset: preset,
      rem: rem,
      /* duree de CETTE session : les reglages peuvent changer en route */
      dur: Math.max(dur, rem),
      cred: num(r.cred, 0, 0, 1440),       /* minutes deja comptees */
      mini: num(r.mini, 0, 0, 2),          /* « juste 5 min » : 1 en cours, 2 faites */
      restAt: Number.isFinite(r.restAt) ? r.restAt : 0,  /* depuis quand c'est en pause */
      run: !!r.run,
      endAt: Number.isFinite(r.endAt) ? r.endAt : null,
      doneCount: num(r.doneCount, 0, 0, 9999),
      activeId: typeof r.activeId === 'string' ? r.activeId : null,
      link: fixLink(r.link)
    };
  }
  function saveSt() { store.set(KST, st); pushTimer(); }

  /* Fin prevue envoyee au serveur : la notification « Pause ! » ou
     « Au travail » arrive meme si l'app est fermee (rappels actives). */
  var lastTimer = null;
  function pushTimer() {
    var N = window.JustDoNotif;
    if (!N || !N.timer) return;
    var on = !!(st.run && st.endAt);
    var sig = on ? st.endAt + '|' + st.mode : '';
    if (sig === lastTimer) return;
    lastTimer = sig;
    try { N.timer(on ? st.endAt + 3000 : null, st.mode === 'focus' ? 'focus' : 'brk'); } catch (e) {}
  }

  /* Lien avec un creneau du Planifier : sert a ranger les minutes
     de focus par matiere (titre du creneau) */
  function fixLink(l) {
    if (!l || typeof l !== 'object' || typeof l.title !== 'string') return null;
    return {
      title: l.title.slice(0, 80),
      color: /^#[0-9a-f]{6}$/i.test(l.color) ? l.color : null
    };
  }

  function fmt(sec) {
    var s = Math.max(0, Math.ceil(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return pad(m) + ':' + pad(r);
  }

  /* Sonnerie de fin : son choisi pour la fin du focus ou de la pause
     (sonneries.js : sons fabriques ou musique importee sur l'appareil) */
  var quiet = false;
  function beep(wasFocus) {
    if (quiet || !cfgP.sound || !window.JustDoSons) return;
    try {
      window.JustDoSons.play(wasFocus ? 'focus' : 'brk',
        wasFocus ? cfgP.sndF : cfgP.sndB, tr('sStop'));
    } catch (e) {}
  }

  function syncClock() {
    if (!st.run || !st.endAt) return;
    var left = (st.endAt - Date.now()) / 1000;
    /* retour dans l'app longtemps apres la fin : la notification a deja sonne */
    if (left <= 0) { quiet = left < -20; complete(false); quiet = false; }
    else st.rem = left;
  }

  function startLoop() {
    stopLoop();
    tickId = setInterval(function () {
      if (!st.run) return stopLoop();
      var left = (st.endAt - Date.now()) / 1000;
      if (left <= 0) complete(false);
      else {
        st.rem = left;
        paintTime();
      }
    }, 250);
  }

  function stopLoop() {
    if (tickId) { clearInterval(tickId); tickId = null; }
  }

  /* Signal pour focus.js (ambiance sonore, mode moine) */
  function emit(type, extra) {
    var d = { type: type, mode: st.mode, run: !!st.run };
    if (extra) Object.keys(extra).forEach(function (k) { d[k] = extra[k]; });
    setTimeout(function () {
      document.dispatchEvent(new CustomEvent('justdo:pomo', { detail: d }));
    }, 0);
  }
  window.JustDoPomo = {
    get: function () { return { run: !!st.run, mode: st.mode, endAt: st.endAt }; },
    toggle: function () { toggleRun(); },
    mini: function () { if (!st.run) startMini(); }
  };

  var MINI = 300;                 /* « Juste 5 minutes » */

  /* nouvelle session, a sa pleine duree */
  function fresh(mode) {
    st.mode = mode;
    st.dur = st.rem = durSec(mode);
    st.cred = 0;
    st.mini = 0;
    st.run = false;
    st.endAt = null;
  }
  function go() {
    st.run = true;
    st.endAt = Date.now() + st.rem * 1000;
    startLoop();
  }
  function tickRem() {
    if (st.run && st.endAt) st.rem = Math.max(0, (st.endAt - Date.now()) / 1000);
  }
  /* session entamee (en marche ou en pause) ? */
  function begun() { return st.run || st.dur - st.rem >= 5; }

  /* Focus interrompu (Passer, Reinitialiser, autre mode) : les minutes
     faites sont gardees. Seul un pomodoro entier donne ses points. */
  function bank(when) {
    if (st.mode !== 'focus') return 0;
    var min = Math.floor((st.dur - st.rem) / 60) - st.cred;
    if (min < 1) return 0;
    logTime(min, 0, when);
    st.cred += min;
    return min;
  }

  /* Un focus arrete en route se reprend d'un toucher, la ou il en etait */
  function snap() {
    var s = {};
    ['mode', 'preset', 'rem', 'dur', 'cred', 'mini', 'run', 'link', 'activeId']
      .forEach(function (k) { s[k] = st[k]; });
    return s;
  }
  function offerResume(s, got) {
    if (!window.jdToast || s.mode !== 'focus' || s.dur - s.rem < 10) return;
    window.jdToast(got ? tr('kept').replace('{n}', got) : tr('cut'), tr('resume'), function () {
      stopLoop();
      Object.keys(s).forEach(function (k) { st[k] = s[k]; });
      st.endAt = null;
      if (st.run) go();
      saveSt();
      render();
      emit(st.run ? 'start' : 'pause');
    });
  }

  /* rien touche depuis plus de 4 h (le lendemain, par exemple) : les
     minutes d'un focus reste en pause comptent pour CE jour-la, et on
     retombe sur un focus entier, pas sur la pause de la veille */
  function dropStale() {
    if (st.run || !st.restAt || Date.now() - st.restAt < 4 * 36e5) return;
    bank(st.restAt);
    if (begun() || st.mode !== 'focus') fresh('focus');
    st.restAt = 0;
    saveSt();
  }

  function toggleRun() {
    if (window.JustDoSons) window.JustDoSons.unlock();   /* geste : le son pourra jouer a la fin */
    syncClock();
    if (st.run) {
      st.rem = Math.max(1, Math.ceil((st.endAt - Date.now()) / 1000));
      st.run = false;
      st.endAt = null;
      st.restAt = Date.now();
      stopLoop();
    } else {
      if (st.rem <= 0) fresh(st.mode);
      if (st.mini === 2) st.mini = 0;    /* « Continuer » apres les 5 minutes */
      go();
    }
    saveSt();
    render();
    emit(st.run ? 'start' : 'pause');
  }

  function resetTimer() {
    tickRem();
    var got = bank();
    var s = snap();
    stopLoop();
    fresh(st.mode);
    saveSt();
    render();
    emit('reset');
    offerResume(s, got);
  }

  function switchMode(mode) {
    /* toucher le mode en cours ne tue plus la session */
    if (mode === st.mode && begun()) return;
    tickRem();
    var got = bank();
    var s = snap();
    stopLoop();
    fresh(mode);
    saveSt();
    render();
    emit('mode');
    offerResume(s, got);
  }

  function switchPreset(pr) {
    pr = pr === 'b' ? 'b' : 'a';
    if (pr === st.preset) return;
    st.preset = pr;
    var keep = st.mode === 'focus' && begun();
    if (st.mode === 'focus' && !keep) fresh('focus');
    saveSt();
    render();
    if (keep && window.jdToast) {
      window.jdToast(tr('nextFoc').replace('{n}', pr === 'b' ? cfgP.b : cfgP.a));
    }
  }

  /* Pas envie de s'y mettre : 5 minutes, pas une de plus. A la fin on
     propose d'aller jusqu'au bout du pomodoro. */
  function startMini() {
    if (window.JustDoSons) window.JustDoSons.unlock();
    tickRem();
    bank();
    stopLoop();
    fresh('focus');
    st.mini = 1;
    st.dur = st.rem = MINI;
    go();
    saveSt();
    render();
    emit('start');
  }
  function miniDone() {
    var when = st.endAt || Date.now();
    beep(true);
    logTime(MINI / 60, 0, when);
    fresh('focus');
    st.mini = 2;
    st.rem = st.dur - MINI;
    st.cred = MINI / 60;
    st.restAt = when;
    saveSt();
    render();
    emit('mini');
    try { if (navigator.vibrate) navigator.vibrate([30, 80, 30]); } catch (e) { /* */ }
    if (away()) tellAway(tr('endM'), tr('goOn'));
  }

  /* fin de session alors qu'on est sur un autre ecran : on le dit la */
  function away() {
    var v = $('#pomo-view');
    return !quiet && !document.hidden && v && v.classList.contains('hidden');
  }
  function tellAway(msg, label) {
    if (!window.jdToast) return;
    var ask = function () {
      if (st.run) return;
      window.jdToast(msg, label, function () { if (!st.run) toggleRun(); }, 9000);
    };
    /* la fete de la serie passe d'abord */
    if (window.JustDoAfter) window.JustDoAfter(ask, 1400); else ask();
  }

  function activeTask() {
    if (!tasks.length) return null;
    var found = tasks.find(function (x) { return x.id === st.activeId; });
    if (found) return found;
    var un = tasks.find(function (x) { return !x.checked; }) || tasks[0];
    st.activeId = un ? un.id : null;
    return un;
  }

  function sortTasks() {
    if (!cfgP.bottom) return;
    tasks.sort(function (a, b) {
      return (a.checked === b.checked) ? 0 : (a.checked ? 1 : -1);
    });
  }

  /* Statistiques (justdo-pomo-stats) : avant, rien n'etait ecrit, donc
     les sessions ne donnaient aucun point dans les Rangs.
     byDay = minutes par jour, history = sessions par jour (lu par
     rangs.js), bySubj = minutes par jour et par matiere */
  var KSTAT = 'justdo-pomo-stats';
  function dayKey(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' +
      pad(d.getDate());
  }
  /* Stats par appareil (v2) : avant, la synchro gardait le plus grand
     nombre de sessions par jour, donc 3 pomodoros sur le telephone et
     2 sur l'ordinateur le meme jour donnaient 3 au lieu de 5.
     Maintenant chaque appareil a son propre compte (dev[id]) et les
     champs lus par le reste de l'app (sessions, totalMinutes, history,
     byDay, bySubj) sont la somme : base (anciennes donnees) + appareils.
     Une copie a l'ancien format (vieille version de l'app) sert de
     plancher : on ne descend jamais en dessous de ce qu'elle montre. */
  var PS = (function () {
    var KDEV = 'justdo-device';
    function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
    function int(x) { return Math.max(0, parseInt(x, 10) || 0); }
    function devId() {
      var d = '';
      try { d = localStorage.getItem(KDEV) || ''; } catch (e) { d = ''; }
      if (!/^[a-z0-9]{6,20}$/.test(d)) {
        d = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        try { localStorage.setItem(KDEV, d); } catch (e) { /* plein */ }
      }
      return d;
    }
    function nums(m) {
      var o = {};
      Object.keys(obj(m)).forEach(function (k) { var v = int(m[k]); if (v) o[k] = v; });
      return o;
    }
    function subj(m) {
      var o = {};
      Object.keys(obj(m)).forEach(function (k) {
        var d = nums(m[k]);
        if (Object.keys(d).length) o[k] = d;
      });
      return o;
    }
    function maxMap(a, b) {
      var o = nums(b);
      Object.keys(obj(a)).forEach(function (k) { o[k] = Math.max(o[k] || 0, int(a[k])); });
      return o;
    }
    function maxSubj(a, b) {
      var o = subj(b);
      Object.keys(obj(a)).forEach(function (k) { o[k] = maxMap(a[k], o[k]); });
      return o;
    }
    function isV2(s) { return !!s && s.v === 2 && typeof s.base === 'object'; }
    function legacyBase(s) {
      s = obj(s);
      return {
        sessions: int(s.sessions), totalMinutes: int(s.totalMinutes),
        history: nums(s.history), byDay: nums(s.byDay), bySubj: subj(s.bySubj)
      };
    }
    function core(s) {
      if (!isV2(s)) return { base: legacyBase(s), dev: {} };
      var dev = {};
      Object.keys(obj(s.dev)).forEach(function (id) {
        var d = obj(s.dev[id]);
        dev[id] = { h: nums(d.h), m: nums(d.m), s: subj(d.s) };
      });
      return { base: legacyBase(s.base), dev: dev };
    }
    function derive(c) {
      var b = c.base;
      var out = {
        v: 2, base: b, dev: c.dev,
        sessions: b.sessions, totalMinutes: b.totalMinutes,
        history: Object.assign({}, b.history), byDay: Object.assign({}, b.byDay),
        bySubj: subj(b.bySubj)
      };
      Object.keys(c.dev).forEach(function (id) {
        var d = c.dev[id];
        Object.keys(d.h).forEach(function (k) {
          out.history[k] = (out.history[k] || 0) + d.h[k];
          out.sessions += d.h[k];
        });
        Object.keys(d.m).forEach(function (k) {
          out.byDay[k] = (out.byDay[k] || 0) + d.m[k];
          out.totalMinutes += d.m[k];
        });
        Object.keys(d.s).forEach(function (k) {
          var day = out.bySubj[k] || (out.bySubj[k] = {});
          Object.keys(d.s[k]).forEach(function (n) { day[n] = (day[n] || 0) + d.s[k][n]; });
        });
      });
      return out;
    }
    /* releve la base pour que le total ne soit jamais sous l'ancienne copie */
    function floor(c, old) {
      var L = legacyBase(old);
      var d = derive(c);
      var b = c.base;
      ['history', 'byDay'].forEach(function (f) {
        Object.keys(L[f]).forEach(function (k) {
          var diff = L[f][k] - (d[f][k] || 0);
          if (diff > 0) b[f][k] = (b[f][k] || 0) + diff;
        });
      });
      Object.keys(L.bySubj).forEach(function (k) {
        Object.keys(L.bySubj[k]).forEach(function (n) {
          var diff = L.bySubj[k][n] - ((d.bySubj[k] || {})[n] || 0);
          if (diff > 0) {
            var day = b.bySubj[k] || (b.bySubj[k] = {});
            day[n] = (day[n] || 0) + diff;
          }
        });
      });
      d = derive(c);
      if (L.sessions > d.sessions) b.sessions += L.sessions - d.sessions;
      if (L.totalMinutes > d.totalMinutes) b.totalMinutes += L.totalMinutes - d.totalMinutes;
      return c;
    }
    function add(s, day, min, sub, n) {
      var c = core(s);
      var id = devId();
      var d = c.dev[id] || (c.dev[id] = { h: {}, m: {}, s: {} });
      if (n) d.h[day] = (d.h[day] || 0) + n;
      d.m[day] = (d.m[day] || 0) + min;
      if (sub) {
        var x = d.s[day] || (d.s[day] = {});
        x[sub] = (x[sub] || 0) + min;
      }
      return derive(c);
    }
    function merge(a, b) {
      var A = isV2(a), B = isV2(b);
      var c;
      if (A && B) {
        var ca = core(a), cb = core(b);
        var dev = {};
        Object.keys(ca.dev).concat(Object.keys(cb.dev)).forEach(function (id) {
          var x = ca.dev[id] || { h: {}, m: {}, s: {} };
          var y = cb.dev[id] || { h: {}, m: {}, s: {} };
          dev[id] = { h: maxMap(x.h, y.h), m: maxMap(x.m, y.m), s: maxSubj(x.s, y.s) };
        });
        c = {
          base: {
            sessions: Math.max(ca.base.sessions, cb.base.sessions),
            totalMinutes: Math.max(ca.base.totalMinutes, cb.base.totalMinutes),
            history: maxMap(ca.base.history, cb.base.history),
            byDay: maxMap(ca.base.byDay, cb.base.byDay),
            bySubj: maxSubj(ca.base.bySubj, cb.base.bySubj)
          },
          dev: dev
        };
      } else {
        c = core(A ? a : B ? b : a);
        if (!A) floor(c, a);
        if (!B) floor(c, b);
      }
      return derive(c);
    }
    return { add: add, merge: merge };
  })();
  window.JustDoPomoStats = PS;

  /* n = pomodoros entiers (0 : seulement des minutes). « when » : l'heure
     de fin reelle, pas celle ou l'app est rouverte. */
  function logTime(min, n, when) {
    var k = dayKey(new Date(when || Date.now()));
    /* 5 minutes de focus dans la journee valident la serie (serie.js) */
    setTimeout(function () {
      var day = ((store.get(KSTAT, {}) || {}).byDay || {})[k] || 0;
      if (n || day >= 5) {
        document.dispatchEvent(new CustomEvent('justdo:action',
          { detail: { kind: n ? 'pomo' : 'minutes', date: k } }));
      }
    }, 0);
    var subj = st.link ? st.link.title : '';
    if (!subj) {
      var tk = activeTask();
      subj = tk ? tk.txt.slice(0, 80) : '';
    }
    store.set(KSTAT, PS.add(store.get(KSTAT, {}), k, min, subj, n));
  }

  function complete(silent) {
    stopLoop();
    var wasFocus = st.mode === 'focus';
    if (wasFocus && !silent && st.mini === 1) { miniDone(); return; }
    if (!silent) beep(wasFocus);
    var got = 0, s = null, auto;
    if (wasFocus) {
      if (silent) {
        /* « Passer » : les minutes restent, mais ce n'est pas un pomodoro */
        tickRem();
        got = bank();
        s = snap();
      } else {
        logTime(Math.max(0, Math.round(st.dur / 60) - st.cred), 1, st.endAt);
        st.doneCount += 1;
        var tk = activeTask();
        if (tk) {
          tk.done += 1;
          if (cfgP.autoCheck && tk.done >= tk.est) {
            tk.checked = true;
            doneRef(tk);
          }
          sortTasks();
          saveT();
        }
      }
      /* 50 / 15 : toujours 15 min de pause, comme c'est ecrit en haut */
      var isLong = st.preset === 'b' ||
        (!silent && (st.doneCount % cfgP.every) === 0);
      fresh(isLong ? 'long' : 'short');
      auto = cfgP.autoBreaks;
    } else {
      fresh('focus');
      auto = cfgP.autoPomos;
    }
    st.restAt = Date.now();
    if (auto && !silent) go();
    saveSt();
    render();
    emit('done', { wasFocus: wasFocus, silent: !!silent });
    if (s) offerResume(s, got);
    if (!silent && !st.run && away()) {
      if (wasFocus) tellAway(tr('endF').replace('{n}', Math.round(st.dur / 60)), tr('goBrk'));
      else tellAway(tr('endB'), tr('goFoc'));
    }
    /* fin d'un focus : le cadran fait une onde et affiche +1 */
    if (wasFocus && !silent) {
      var dial = document.querySelector('#pomo-view .pomo-dial') || document.querySelector('.pomo-dial');
      if (dial && !document.documentElement.classList.contains('perf-mode')) {
        var bu = document.createElement('div');
        bu.className = 'pomo-burst';
        bu.setAttribute('aria-hidden', 'true');
        bu.innerHTML = '<i></i><i></i><b>+1</b>';
        dial.appendChild(bu);
        setTimeout(function () { if (bu.parentNode) bu.parentNode.removeChild(bu); }, 1500);
      }
      try { if (navigator.vibrate) navigator.vibrate([30, 80, 30]); } catch (e) { /* ignore */ }
    }
  }

  /* Elements du minuteur gardes en memoire (refaits apres render) */
  var ui = null;
  function getUI() {
    if (ui && ui.pt && ui.pt.isConnected) return ui;
    ui = {
      pt: $('#pt'),
      pr: $('#pr'),
      pb: $('#pb'),
      pc: $('#pomo-view .pomo-card'),
      glow: $$('#pomo-view .pomo-ring-glow'),
      root: $('#pomo-view'),
      sec: -1,
      run: null
    };
    return ui;
  }

  /* Le temps restant se voit partout : sous l'icone Focus de la barre du
     bas, et dans le titre de l'onglet sur ordinateur */
  var TITLE = document.title;
  var tabSec = -2;
  function paintTab() {
    var sec = st.run ? Math.ceil(Math.max(0, st.rem)) : -1;
    /* tout premier lancement : la langue n'est pas encore choisie, c'est
       app.js qui ecrit les onglets juste apres */
    if (sec === tabSec || !lang) return;
    tabSec = sec;
    var b = $('#tabbar [data-go="pomo"]');
    var lab = b && b.querySelector('span');
    if (lab) lab.textContent = sec < 0 ? t('tabPomo') : fmt(sec);
    if (b) b.classList.toggle('tb-run', sec >= 0);
    document.title = sec < 0 ? TITLE : fmt(sec) + ' · ' + tr(st.mode) + ' · Just do';
  }

  function paintTime() {
    paintTab();
    if (document.hidden) return;
    var u = getUI();
    if (u.root && u.root.classList.contains('hidden')) return;
    var s = Math.max(0, st.rem);
    var shown = Math.ceil(s);
    var run = !!st.run;
    /* On ne repeint que quand la seconde affichee change */
    if (shown === u.sec && run === u.run) return;
    u.sec = shown;
    u.run = run;
    var tot = Math.max(1, st.dur);
    var ratio = Math.max(0, Math.min(1, s / tot));
    if (u.pt) u.pt.textContent = fmt(s);
    var off = (666.02 * (1 - ratio)).toFixed(2);
    if (u.pr) u.pr.style.strokeDashoffset = off;
    for (var g = 0; g < u.glow.length; g++) {
      u.glow[g].style.strokeDashoffset = off;
    }
    if (u.pb) u.pb.style.transform = 'scaleX(' + (1 - ratio).toFixed(4) + ')';
    if (u.pc) u.pc.classList.toggle('running', run);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    syncClock();
    dropStale();
    if (ui) ui.sec = -1;
    paintTime();
  });

  function editorHTML(tk) {
    var isNew = !tk;
    var title = isNew ? '' : tk.txt;
    var note = isNew ? '' : (tk.note || '');
    var est = isNew ? 1 : tk.est;
    var done = isNew ? 0 : tk.done;
    return '<div class="ped" id="p-ed">' +
      '<input type="text" class="ed-title" id="ed-txt" maxlength="140" ' +
        'placeholder="' + tr('titlePh') + '" value="' + escHTML(title) + '">' +
      '<div class="ed-row">' +
        '<span class="ed-lab">' + tr('estLab') + '</span>' +
        '<div class="ed-nums">' +
          (!isNew
            ? '<input type="number" class="num" id="ed-done" min="0" ' +
                'max="999" value="' + done + '"><span>/</span>'
            : '') +
          '<input type="number" class="num" id="ed-est" min="1" max="99" ' +
            'value="' + est + '">' +
          '<button type="button" class="step sm" data-ed="-1">&minus;</button>' +
          '<button type="button" class="step sm" data-ed="1">+</button>' +
        '</div>' +
      '</div>' +
      '<textarea class="ed-note" id="ed-note" maxlength="400" ' +
        'placeholder="' + tr('notePh') + '">' + escHTML(note) + '</textarea>' +
      '<div class="ed-actions">' +
        (!isNew
          ? '<button type="button" class="ghost danger" id="ed-del">' +
              tr('del') + '</button>'
          : '') +
        '<span class="sp"></span>' +
        '<button type="button" class="ghost" id="ed-can">' +
          tr('cancel') + '</button>' +
        '<button type="button" class="primary" id="ed-ok">' +
          tr('save') + '</button>' +
      '</div>' +
    '</div>';
  }

  function render() {
    var root = $('#pomo-view');
    if (!root) return;
    syncClock();
    if (st.run && !tickId) startLoop();

    var curTk = activeTask();
    var curLabel = st.mode !== 'focus' ? tr(st.mode)
      : curTk ? curTk.txt : tr(st.mini === 1 ? 'miniRun' : 'focus');

    var tkHtml = tasks.map(function (tk) {
      if (editId === tk.id) return editorHTML(tk);
      var act = curTk && tk.id === curTk.id;
      return '<div class="task' + (tk.checked ? ' done' : '') +
        (act ? ' active' : '') + '" data-id="' + tk.id + '">' +
        '<button class="chk" data-act="chk" aria-label="' + tr('chk') +
          '"></button>' +
        '<div class="t-body" data-act="sel">' +
          '<div class="t-title">' + escHTML(tk.txt) + '</div>' +
          (tk.note
            ? '<div class="t-note">' + escHTML(tk.note) + '</div>'
            : '') +
        '</div>' +
        '<div class="t-count">' + tk.done + ' / ' + tk.est + '</div>' +
        '<button class="t-edit" data-act="edit">' + tr('edit') + '</button>' +
      '</div>';
    }).join('');

    var totDone = 0, totEst = 0, remPomos = 0;
    tasks.forEach(function (tk) {
      totDone += tk.done;
      totEst += tk.est;
      if (!tk.checked) remPomos += Math.max(0, tk.est - tk.done);
    });
    var endDt = new Date(Date.now() + leftSec(remPomos) * 1000);
    var endStr = pad(endDt.getHours()) + ':' + pad(endDt.getMinutes());

    root.innerHTML =
      '<div class="pomo-wrap">' +
        '<div class="pomo-top">' +
          '<div class="pomo-tabs">' +
            '<button class="' + (st.preset === 'a' ? 'on' : '') +
              '" data-pr="a">' + cfgP.a + ' / ' + cfgP.short + ' min</button>' +
            '<button class="' + (st.preset === 'b' ? 'on' : '') +
              '" data-pr="b">' + cfgP.b + ' / ' + cfgP.long + ' min</button>' +
          '</div>' +
          '<span class="sp"></span>' +
          '<button class="ghost sm" id="p-cfg-btn">' +
            tr('settings') + '</button>' +
        '</div>' +

        '<div class="pomo-card' + (st.run ? ' running' : '') + '">' +
          '<div class="pomo-tabs">' +
            '<button class="' + (st.mode === 'focus' ? 'on' : '') +
              '" data-m="focus">' + tr('focus') + '</button>' +
            '<button class="' + (st.mode === 'short' ? 'on' : '') +
              '" data-m="short">' + tr('short') + '</button>' +
            '<button class="' + (st.mode === 'long' ? 'on' : '') +
              '" data-m="long">' + tr('long') + '</button>' +
          '</div>' +

          '<div class="pomo-dial">' +
            '<svg class="pomo-ring" viewBox="0 0 240 240" aria-hidden="true">' +
              '<circle class="pomo-ring-bg" cx="120" cy="120" r="106"/>' +
              '<circle class="pomo-ring-glow g1" cx="120" cy="120" ' +
                'r="106" stroke-dasharray="666.02" stroke-dashoffset="0"/>' +
              '<circle class="pomo-ring-glow g2" cx="120" cy="120" ' +
                'r="106" stroke-dasharray="666.02" stroke-dashoffset="0"/>' +
              '<circle class="pomo-ring-fg" id="pr" cx="120" cy="120" ' +
                'r="106" stroke-dasharray="666.02" stroke-dashoffset="0"/>' +
            '</svg>' +
            '<div class="pomo-time" id="pt">' + fmt(st.rem) + '</div>' +
          '</div>' +

          '<div class="pomo-bar"><i id="pb" style="transform:scaleX(0)"></i></div>' +
          (st.mini === 2 && !st.run ? '<div class="pomo-ask"><b>' + tr('miniQ') + '</b><span>' +
            tr('miniS').replace('{n}', Math.round(st.rem / 60)) + '</span></div>' : '') +

          '<div class="pomo-ctl">' +
            '<button class="ghost pomo-ico" id="p-reset" aria-label="' + tr('reset') +
              '" title="' + tr('reset') + '"><svg viewBox="0 0 24 24" aria-hidden="true">' +
              '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4.2h4.2"/></svg></button>' +
            '<button class="pomo-go" id="p-toggle">' +
              tr(st.run ? 'pause' : st.mini === 2 ? 'goOn' : begun() ? 'resume' : 'start') +
              '</button>' +
            '<button class="ghost pomo-ico" id="p-skip" aria-label="' + tr('skip') +
              '" title="' + tr('skip') + '"><svg viewBox="0 0 24 24" aria-hidden="true">' +
              '<path d="M6 5.5l9 6.5-9 6.5z"/><path d="M18.5 5.5v13"/></svg></button>' +
          '</div>' +
          (canMini() ? '<button type="button" class="pomo-mini" id="p-mini">' +
            tr('mini') + '</button>' : '') +
          (st.mini === 2 && !st.run ? '<button type="button" class="pomo-mini" id="p-mini-no">' +
            tr('miniNo') + '</button>' : '') +

          '<div class="pomo-cur">' +
            (st.mode === 'focus' ? '<span class="pomo-n">#' + (st.doneCount + 1) + '</span>' : '') +
            '<span>' + escHTML(curLabel) + '</span>' +
            (st.link && curTk && curTk.txt.toLowerCase() ===
              st.link.title.toLowerCase()
              ? '<span class="pomo-link" style="--c:' +
                (st.link.color || '#d4af5a') + '">' + tr('fromPlan') +
                '</span>'
              : '') +
          '</div>' +
          dayHTML() +
        '</div>' +

        '<div class="pomo-head">' +
          '<span>' + tr('tasks') + '</span>' +
          '<div class="menu-wrap">' +
            '<button class="ghost sm" id="p-menu-btn">' +
              tr('actions') +
              '<svg viewBox="0 0 24 24" width="12" height="12" ' +
                'aria-hidden="true" style="margin-left:4px;' +
                'vertical-align:-1px"><path d="M6 9l6 6 6-6" ' +
                'fill="none" stroke="currentColor" stroke-width="2.4" ' +
                'stroke-linecap="round" stroke-linejoin="round"/></svg>' +
              '</button>' +
            '<div class="menu' + (menuOpen ? '' : ' hidden') + '" id="p-menu">' +
              '<button id="p-clr-done">' + tr('clearDone') + '</button>' +
              '<button id="p-unchk-all">' + tr('unchkAll') + '</button>' +
              '<button id="p-clr-all">' + tr('clearAll') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        fromListHTML() +
        '<div id="p-list">' +
          (tkHtml || (editId === 'new' ? '' :
            '<div class="pomo-empty">' + tr('emptyTasks') + '</div>')) +
        '</div>' +

        (editId === 'new'
          ? editorHTML(null)
          : '<button class="pomo-add" id="p-add-btn">' +
              tr('addTask') + '</button>') +

        (tasks.length
          ? '<div class="pomo-foot">' +
              '<span>' + tr('pomos') + ' :<b>' + totDone + ' / ' +
                totEst + '</b></span>' +
              '<span>' + tr('finishAt') + ' :<b>' + endStr + '</b></span>' +
            '</div>'
          : '') +
      '</div>' +

      '<dialog id="pomo-dlg">' +
        '<div class="dlg-in">' +
          '<div class="dlg-head">' +
            '<h3>' + tr('cfgTitle') + '</h3>' +
            '<button class="ghost sq" id="p-dlg-x" ' +
              'aria-label="' + tr('close') + '">&times;</button>' +
          '</div>' +

          '<div class="set-sec">' + tr('timers') + '</div>' +
          '<label class="set-row"><span>' + tr('pomoA') + '</span>' +
            '<input type="number" class="num" id="ps-a" min="1" max="180" ' +
              'value="' + cfgP.a + '"></label>' +
          '<label class="set-row"><span>' + tr('pomoB') + '</span>' +
            '<input type="number" class="num" id="ps-b" min="1" max="240" ' +
              'value="' + cfgP.b + '"></label>' +
          '<label class="set-row"><span>' + tr('sBreak') + '</span>' +
            '<input type="number" class="num" id="ps-s" min="1" max="60" ' +
              'value="' + cfgP.short + '"></label>' +
          '<label class="set-row"><span>' + tr('lBreak') + '</span>' +
            '<input type="number" class="num" id="ps-l" min="1" max="90" ' +
              'value="' + cfgP.long + '"></label>' +
          '<label class="set-row"><span>' + tr('lEvery') + '</span>' +
            '<input type="number" class="num" id="ps-ev" min="1" max="12" ' +
              'value="' + cfgP.every + '"></label>' +

          '<div class="set-sec">' + tr('auto') + '</div>' +
          '<label class="set-row sw-row"><span>' + tr('autoB') + '</span>' +
            '<input type="checkbox" id="ps-ab"' +
              (cfgP.autoBreaks ? ' checked' : '') + '></label>' +
          '<label class="set-row sw-row"><span>' + tr('autoP') + '</span>' +
            '<input type="checkbox" id="ps-ap"' +
              (cfgP.autoPomos ? ' checked' : '') + '></label>' +

          '<div class="set-sec">' + tr('taskOpt') + '</div>' +
          '<label class="set-row sw-row"><span>' + tr('autoC') + '</span>' +
            '<input type="checkbox" id="ps-ac"' +
              (cfgP.autoCheck ? ' checked' : '') + '></label>' +
          '<label class="set-row sw-row"><span>' + tr('bot') + '</span>' +
            '<input type="checkbox" id="ps-bt"' +
              (cfgP.bottom ? ' checked' : '') + '></label>' +
          '<div class="set-sec">' + tr('sons') + '</div>' +
          '<label class="set-row sw-row"><span>' + tr('snd') + '</span>' +
            '<input type="checkbox" id="ps-sn"' +
              (cfgP.sound ? ' checked' : '') + '></label>' +
          sndRow('F') + sndRow('B') +
          '<p class="snd-note" id="ps-snd-note"' +
            (cfgP.sndF === 'mine' || cfgP.sndB === 'mine' ? '' : ' hidden') + '>' +
            tr('mineNote') + '</p>' +
          '<input type="file" id="ps-file" accept="audio/*" hidden>' +

          '<div class="dlg-actions">' +
            '<button class="primary" id="p-dlg-ok">' + tr('done') + '</button>' +
          '</div>' +
        '</div>' +
      '</dialog>';

    ui = null;
    paintTime();
    bind(root);
  }

  /* « Aujourd'hui : 1 h 15 · 3 pomodoros » : le travail fait se voit */
  function hm(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return h ? h + ' h' + (m ? ' ' + pad(m) : '') : m + ' min';
  }
  function dayHTML() {
    var s = store.get(KSTAT, {}) || {};
    var k = dayKey(new Date());
    var min = parseInt((s.byDay || {})[k], 10) || 0;
    var n = parseInt((s.history || {})[k], 10) || 0;
    if (!min) return '';
    return '<div class="pomo-day">' + tr('today') + ' <b>' + hm(min) + '</b>' +
      (n ? ' · ' + n + ' ' + tr(n > 1 ? 'pomoN' : 'pomo1') : '') + '</div>';
  }

  /* temps restant pour n pomodoros, pauses comprises */
  function leftSec(n) {
    var foc = durSec('focus'), c = st.doneCount;
    var sum = n && st.mode !== 'focus' ? st.rem : 0;
    for (var i = 0; i < n; i++) {
      sum += i === 0 && st.mode === 'focus' ? st.rem : foc;
      c += 1;
      if (i < n - 1) sum += durSec(st.preset === 'b' || c % cfgP.every === 0 ? 'long' : 'short');
    }
    return sum;
  }

  /* « Juste 5 minutes » : propose tant que rien n'est lance */
  function canMini() {
    return st.mode === 'focus' && !st.mini && !begun() && durSec('focus') >= 2 * MINI;
  }

  /* ligne « Fin du focus / Fin de la pause » : liste des sons + bouton Ecouter */
  function slotOf(k) { return k === 'F' ? 'focus' : 'brk'; }
  function mineLabel(k) {
    var n = window.JustDoSons ? window.JustDoSons.name(slotOf(k)) : '';
    return n ? tr('mine') + ' : ' + n : tr('mineNew');
  }
  function sndRow(k) {
    var S = window.JustDoSons;
    if (!S) return '';
    var v = S.valid(cfgP['snd' + k], slotOf(k));
    var opts = S.ORDER.map(function (id) {
      return '<option value="' + id + '"' + (v === id ? ' selected' : '') + '>' +
        escHTML(S.label(id, lg())) + '</option>';
    }).join('') +
      '<option value="mine"' + (v === 'mine' ? ' selected' : '') + '>' +
        escHTML(mineLabel(k)) + '</option>';
    return '<div class="set-row snd-row"><span>' + tr('sEnd' + k) + '</span>' +
        '<select class="snd-sel" id="ps-snd' + k + '" data-k="' + k + '" data-prev="' + v + '">' +
          opts + '</select>' +
        '<button type="button" class="snd-test" data-k="' + k + '" aria-label="' +
          tr('test') + '" title="' + tr('test') + '"><svg viewBox="0 0 24 24" aria-hidden="true">' +
          '<path d="M8 5.5v13l10.5-6.5z"/></svg></button>' +
      '</div>' +
      '<button type="button" class="snd-chg" id="ps-chg' + k + '" data-k="' + k + '"' +
        (v === 'mine' ? '' : ' hidden') + '>' + tr('change') + '</button>';
  }

  function bindSounds(root) {
    var S = window.JustDoSons;
    if (!S) return;
    var file = $('#ps-file', root), note = $('#ps-snd-note', root), want = null;
    function sel(k) { return $('#ps-snd' + k, root); }
    function refresh() {
      ['F', 'B'].forEach(function (k) {
        var s = sel(k); if (!s) return;
        s.querySelector('option[value="mine"]').textContent = mineLabel(k);
        $('#ps-chg' + k, root).hidden = s.value !== 'mine';
      });
      var any = sel('F').value === 'mine' || sel('B').value === 'mine';
      note.hidden = !any;
      if (any) note.textContent = tr('mineNote');
    }
    function pick(k) { want = k; file.value = ''; file.click(); }
    ['F', 'B'].forEach(function (k) {
      var s = sel(k);
      s.onchange = function () {
        if (s.value === 'mine' && !S.name(slotOf(k))) { pick(k); return; }
        s.dataset.prev = s.value;
        refresh();
      };
      $('#ps-chg' + k, root).onclick = function () { pick(k); };
    });
    $$('.snd-test', root).forEach(function (b) {
      b.onclick = function () {
        S.unlock();
        S.play(slotOf(b.dataset.k), sel(b.dataset.k).value, tr('sStop'));
      };
    });
    file.addEventListener('cancel', function () {
      if (!want) return;
      var s = sel(want);
      if (s.value === 'mine' && !S.name(slotOf(want))) s.value = s.dataset.prev;
      want = null; refresh();
    });
    file.onchange = function () {
      var k = want, f = file.files && file.files[0];
      want = null;
      if (!k || !f) return;
      var s = sel(k), o = s.querySelector('option[value="mine"]');
      o.textContent = tr('prep'); s.value = 'mine';
      S.unlock();
      S.importFile(slotOf(k), f).then(function () {
        s.dataset.prev = 'mine';
        refresh();
      }).catch(function (e) {
        if (!S.name(slotOf(k))) s.value = s.dataset.prev === 'mine' ? S.DEF[slotOf(k)] : s.dataset.prev;
        refresh();
        note.hidden = false;
        note.textContent = e && e.message === 'big' ? tr('eBig') : tr('eRead');
      });
    };
    S.loadNames().then(refresh);
  }

  function bind(root) {
    if (window.JustDoFocus) window.JustDoFocus.decorate(root);
    $$('[data-m]', root).forEach(function (b) {
      b.onclick = function () { switchMode(b.dataset.m); };
    });
    $$('[data-pr]', root).forEach(function (b) {
      b.onclick = function () { switchPreset(b.dataset.pr); };
    });
    $('#p-toggle', root).onclick = toggleRun;
    $('#p-reset', root).onclick = resetTimer;
    $('#p-skip', root).onclick = function () { complete(true); };
    if ($('#p-mini', root)) $('#p-mini', root).onclick = startMini;
    if ($('#p-mini-no', root)) $('#p-mini-no', root).onclick = function () {
      fresh('focus');
      saveSt();
      render();
      emit('reset');
      if (window.jdToast) window.jdToast(tr('kept').replace('{n}', MINI / 60));
    };

    var mb = $('#p-menu-btn', root);
    if (mb) mb.onclick = function (e) {
      e.stopPropagation();
      menuOpen = !menuOpen;
      render();
    };

    var cd = $('#p-clr-done', root);
    if (cd) cd.onclick = function () {
      dropTasks(function (x) { return x.checked; }, tr('cleared'));
    };
    var ua = $('#p-unchk-all', root);
    if (ua) ua.onclick = function () {
      tasks.forEach(function (x) { x.checked = false; });
      menuOpen = false;
      saveT(); render();
    };
    var ca = $('#p-clr-all', root);
    if (ca) ca.onclick = function () {
      dropTasks(function () { return true; }, tr('cleared'));
    };

    Array.prototype.forEach.call(root.querySelectorAll('.pomo-from-b'), function (b) {
      b.onclick = function () {
        var ref = b.getAttribute('data-ref');
        var x = fromList().find(function (y) { return y.ref === ref; });
        if (!x) { render(); return; }
        var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        tasks.push({ id: id, txt: x.title.slice(0, 140), note: '', est: 1,
          done: 0, checked: false, ref: ref });
        st.activeId = id;
        sortTasks();
        saveT(); saveSt(); render();
      };
    });

    var addBtn = $('#p-add-btn', root);
    if (addBtn) addBtn.onclick = function () {
      editId = 'new';
      render();
      var inp = $('#ed-txt', root);
      if (inp) inp.focus();
    };

    var ed = $('#p-ed', root);
    if (ed) {
      $$('[data-ed]', ed).forEach(function (b) {
        b.onclick = function () {
          var inp = $('#ed-est', ed);
          inp.value = num(inp.value, 1, 1, 99) + parseInt(b.dataset.ed, 10);
          inp.value = num(inp.value, 1, 1, 99);
        };
      });
      $('#ed-can', ed).onclick = function () { editId = null; render(); };
      var delBtn = $('#ed-del', ed);
      if (delBtn) delBtn.onclick = function () {
        var id = editId;
        editId = null;
        dropTasks(function (x) { return x.id === id; }, tr('delOne'));
      };
      $('#ed-ok', ed).onclick = function () {
        var txt = $('#ed-txt', ed).value.trim();
        if (!txt) { $('#ed-txt', ed).classList.add('err'); return; }
        var est = num($('#ed-est', ed).value, 1, 1, 99);
        var note = $('#ed-note', ed).value.trim().slice(0, 400);
        if (editId === 'new') {
          var id = Date.now().toString(36) +
            Math.random().toString(36).slice(2, 5);
          /* en mode Liste, la tache va aussi dans la liste du jour */
          var ref = '';
          try {
            ref = (window.JustDoPlan && window.JustDoPlan.addToday &&
              window.JustDoPlan.addToday(txt)) || '';
          } catch (e) { ref = ''; }
          tasks.push({
            id: id, txt: txt, note: note, est: est, done: 0, checked: false,
            ref: ref
          });
          if (!st.activeId) st.activeId = id;
        } else {
          var tk = tasks.find(function (x) { return x.id === editId; });
          if (tk) {
            tk.txt = txt;
            tk.note = note;
            tk.est = est;
            var dInp = $('#ed-done', ed);
            if (dInp) tk.done = num(dInp.value, tk.done, 0, 999);
          }
        }
        editId = null;
        sortTasks();
        saveT(); saveSt(); render();
      };
    }

    $$('.task', root).forEach(function (row) {
      var id = row.dataset.id;
      row.onclick = function (e) {
        var actEl = e.target.closest('[data-act]');
        var k = actEl ? actEl.dataset.act : 'sel';
        var tk = tasks.find(function (x) { return x.id === id; });
        if (!tk) return;
        if (k === 'chk') {
          tk.checked = !tk.checked;
          if (tk.checked) doneRef(tk);
          sortTasks();
          saveT();
        } else if (k === 'edit') {
          editId = id;
        } else {
          st.activeId = id;
          if (st.link && st.link.title.toLowerCase() !==
              tk.txt.toLowerCase()) st.link = null;
          saveSt();
        }
        render();
      };
    });

    var dlg = $('#pomo-dlg', root);
    $('#p-cfg-btn', root).onclick = function () { dlg.showModal(); };
    bindSounds(root);
    $('#p-dlg-x', root).onclick = function () { dlg.close(); };
    dlg.addEventListener('close', function () { if (window.JustDoSons) window.JustDoSons.stop(); });
    dlg.onclick = function (e) { if (e.target === dlg) dlg.close(); };

    $('#p-dlg-ok', root).onclick = function () {
      cfgP.a = num($('#ps-a', root).value, cfgP.a, 1, 180);
      cfgP.b = num($('#ps-b', root).value, cfgP.b, 1, 240);
      cfgP.short = num($('#ps-s', root).value, cfgP.short, 1, 60);
      cfgP.long = num($('#ps-l', root).value, cfgP.long, 1, 90);
      cfgP.every = num($('#ps-ev', root).value, cfgP.every, 1, 12);
      cfgP.autoBreaks = $('#ps-ab', root).checked;
      cfgP.autoPomos = $('#ps-ap', root).checked;
      cfgP.autoCheck = $('#ps-ac', root).checked;
      cfgP.bottom = $('#ps-bt', root).checked;
      cfgP.sound = $('#ps-sn', root).checked;
      if ($('#ps-sndF', root)) {
        cfgP.sndF = $('#ps-sndF', root).value;
        cfgP.sndB = $('#ps-sndB', root).value;
      }
      if (window.JustDoSons) window.JustDoSons.stop();
      saveS();
      sortTasks(); saveT();
      if (!begun()) { fresh(st.mode); saveSt(); }
      dlg.close();
      render();
    };
  }

  /* Suppression de taches, avec « Annuler » */
  function dropTasks(test, msg) {
    var old = tasks.slice(), active = st.activeId;
    var gone = old.filter(test);
    menuOpen = false;
    if (!gone.length) { render(); return; }
    tasks = old.filter(function (x) { return !test(x); });
    if (gone.some(function (x) { return x.id === active; })) st.activeId = null;
    saveT(); saveSt(); render();
    if (!window.jdToast) return;
    window.jdToast(msg, tr('undo'), function () {
      var del = store.get(KDEL, {}) || {};
      gone.forEach(function (x) { delete del[x.id]; });
      store.set(KDEL, del);
      var have = {};
      tasks.forEach(function (x) { have[x.id] = true; });
      tasks = old.filter(function (x) { return !have[x.id]; }).concat(tasks);
      st.activeId = active;
      sortTasks();
      saveT(); saveSt(); render();
    });
  }

  window.pomoShow = function () { render(); };
  /* La synchro a ramene des taches d'un autre appareil : les reprendre tout
     de suite. Sinon saveT(), qui ne les voyait pas ici, les croyait
     supprimees et les effacait partout. */
  window.pomoReload = function () {
    tasks = loadT();
    var v = $('#pomo-view');
    if (v && !v.classList.contains('hidden') && editId === null) render();
  };

  /* taches du jour de la liste (Planifier) pas encore dans Focus */
  function fromList() {
    var l = null;
    try {
      l = window.JustDoPlan && window.JustDoPlan.todayTasks
        ? window.JustDoPlan.todayTasks() : null;
    } catch (e) { l = null; }
    if (!l || !l.length) return [];
    var have = {};
    tasks.forEach(function (x) {
      if (x.ref) have[x.ref.split('|')[1]] = true;
      if (!x.checked) have['t:' + x.txt.toLowerCase()] = true;
    });
    return l.filter(function (x) {
      return !have[x.id] && !have['t:' + x.title.toLowerCase()];
    }).slice(0, 6);
  }
  function fromListHTML() {
    var l = fromList();
    if (!l.length) return '';
    return '<div class="pomo-from"><span>' + tr('fromList') + '</span>' +
      l.map(function (x) {
        return '<button type="button" class="pomo-from-b" data-ref="' +
          escHTML(x.ref) + '">+ ' + escHTML(x.title) + '</button>';
      }).join('') + '</div>';
  }

  /* cochee ou decochee dans la liste : pareil ici */
  window.pomoRefDone = function (id, on) {
    var ch = false;
    tasks.forEach(function (x) {
      if (x.ref && x.ref.split('|')[1] === id && x.checked !== on) {
        x.checked = on;
        ch = true;
      }
    });
    if (!ch) return;
    sortTasks();
    saveT();
    var v = $('#pomo-view');
    if (v && !v.classList.contains('hidden')) render();
  };

  /* tache finie ici : elle est aussi cochee dans la liste du Planifier */
  function doneRef(tk) {
    if (!tk.ref || !window.JustDoPlan || !window.JustDoPlan.checkRef) return;
    try { window.JustDoPlan.checkRef(tk.ref); } catch (e) { /* */ }
  }

  /* Lance une session de focus depuis le Planifier :
     la tache du meme nom est choisie (ou creee), puis le minuteur part */
  window.pomoFocus = function (o) {
    if (!o || !o.title) return;
    var title = String(o.title).slice(0, 140);
    var low = title.toLowerCase();
    var tk = tasks.find(function (x) {
      return !x.checked && x.txt.toLowerCase() === low;
    });
    if (!tk) {
      tk = {
        id: Math.random().toString(36).slice(2, 9), txt: title,
        note: '', est: Math.max(1, Math.min(12, o.est || 1)),
        done: 0, checked: false, ref: ''
      };
      tasks.unshift(tk);
      sortTasks();
    }
    if (o.ref) tk.ref = String(o.ref).slice(0, 60);
    saveT();
    if (window.JustDoSons) window.JustDoSons.unlock();
    var keep = st.run && st.mode === 'focus';
    /* le meme focus, mis en pause : on le reprend ou il en etait */
    var same = st.mode === 'focus' && begun() && st.activeId === tk.id;
    if (!keep && !same) {
      bank();
      stopLoop();
      fresh('focus');
      if (o.mini) { st.mini = 1; st.dur = st.rem = MINI; }
    }
    st.activeId = tk.id;
    st.link = fixLink({ title: title, color: o.color });
    if (st.mini === 2) st.mini = 0;
    if (!keep) go();
    saveSt();
    if (window.setView) window.setView('pomo');
    else render();
    if (!keep) emit('start');
  };

  /* Au lancement : le minuteur reprend meme si on n'ouvre pas l'onglet
     Focus ; s'il a fini pendant l'absence, il est compte et on le dit
     (une fois l'ecran de demarrage parti). */
  function wakeUp() {
    dropStale();
    if (!st.run) { paintTab(); return; }
    var was = st.mode, min = Math.round(st.dur / 60), late = st.endAt && st.endAt <= Date.now();
    syncClock();
    if (st.run && !tickId) startLoop();
    paintTab();
    var v = $('#pomo-view');
    if (v && !v.classList.contains('hidden')) render();
    if (late && was === 'focus' && window.jdToast) {
      var say = function () { window.jdToast(tr('lateF').replace('{n}', min)); };
      if (window.JustDoAfter) window.JustDoAfter(say, 900); else say();
    }
  }
  paintTab();
  window.addEventListener('load', function () { setTimeout(wakeUp, 1500); });
})();