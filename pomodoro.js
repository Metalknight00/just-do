/* ==========================================================================
   Just do - Pomodoro (v1.11.0)
   ========================================================================== */
(function () {
  var KS = 'justdo-pomo-settings';
  var KT = 'justdo-pomo-tasks';
  var KST = 'justdo-pomo-state';
  var KD = 'justdo-pomo-deleted';
  // Notification de fin de session : reglage propre a chaque appareil,
  // comme l'autorisation du navigateur, donc hors de la synchro Cloud
  var KN = 'justdo-pomo-notify';

  var DEF = {
    a: 25, b: 50, short: 5, long: 15, every: 4,
    autoBreaks: false, autoPomos: false,
    autoCheck: false, bottom: true, sound: true,
    noise: 'off', noiseVol: 40,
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
      alerts: 'Sons et alertes',
      ntf: 'Notification en fin de session',
      ntfHint: 'Prévient quand une session se termine, même si l\'onglet est caché.',
      ntfDenied: 'Notifications bloquées : autorise-les pour ce site dans les réglages du navigateur.',
      ntfNone: 'Pas disponible dans ce navigateur. Sur iPhone, ajoute d\'abord l\'appli à l\'écran d\'accueil.',
      nFocus: 'Focus terminé !',
      nBreak: 'Pause terminée',
      nStarted: 'C\'est parti : {m}',
      nNext: 'À suivre : {m}',
      amb: 'Ambiance pendant le focus',
      ambHint: 'Pluie, vagues, forêt, café, bruit blanc ou brun…',
      stTitle: 'Statistiques',
      stToday: 'Aujourd\'hui',
      stWeek: 'Cette semaine',
      stAll: 'Depuis le début',
      stLastW: 'Semaine dernière : {v}',
      stChart: 'Concentration des 7 derniers jours',
      stTodayX: 'Auj.',
      stTbl: 'Voir le détail',
      stDay: 'Jour',
      stTime: 'Focus',
      stRest: 'Pause',
      stPlus: '+ {v} de pause',
      stEmpty: 'Termine un Pomodoro pour voir tes statistiques ici.',
      sEndF: 'Fin du focus', sEndB: 'Fin de la pause',
      mine: 'Ma musique', mineNew: 'Ma musique (importer)…', change: 'Changer de musique',
      test: 'Écouter', sStop: 'Couper le son', prep: 'Préparation…',
      eBig: 'Fichier trop lourd (25 Mo max).', eRead: 'Ce fichier ne peut pas être lu.',
      mineNote: 'Ta musique reste sur cet appareil. Les 15 premières secondes jouent.',
      done: 'Fermer', chk: 'Cocher', close: 'Fermer',
      fromPlan: 'Planifier',
      fromList: 'De ta liste :',
      resume: 'Reprendre', goOn: 'Continuer',
      mini: 'Pas envie ? Fais juste 5 minutes',
      miniRun: 'Juste {n} minutes',
      miniQ: '{n} minutes de faites. Tu continues ?',
      miniS: 'Encore {n} min et c\'est un pomodoro complet.',
      miniM: 'Tu continues, ou c\'est fait ?',
      miniNo: 'J\'arrête là',
      kept: '{n} min gardées pour aujourd\'hui.',
      cut: 'Focus arrêté.',
      nextFoc: 'Celui-ci continue. Le prochain fera {n} min.',
      endF: 'Focus terminé. {n} min de pause ?', goBrk: 'Lancer la pause',
      endB: 'Pause finie.', goFoc: 'Lancer le focus',
      endM: '{n} minutes de faites. Tu continues ?',
      lateF: 'Ton focus est allé au bout : {n} min comptées.',
      shut: 'Focus mis en pause quand tu as fermé l\'appli. Encore {n} min.',
      oldF: 'Ton focus était resté en pause : {n} min gardées pour ce jour-là.',
      today: 'Aujourd\'hui :', pomo1: 'pomodoro', pomoN: 'pomodoros',
      dayF: 'de focus', dayB: 'de pause',
      rnd: 'Pomodoro {n} sur {m}',
      rndBrk: 'Pause longue dans {n} pomodoros',
      rndBrk1: 'Pause longue dans 1 pomodoro',
      rndDue: '{m} pomodoros faits : pause longue',
      rndLong: 'Après une pause longue, la série repart à 1',
      rndEach: 'Pause longue après chaque pomodoro',
      rndB: '{f} min de focus, puis {p} min de pause',
      rndBb: '{p} min de pause, puis {f} min de focus',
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
      alerts: 'Sounds & alerts',
      ntf: 'Notify me when a session ends',
      ntfHint: 'Alerts you when a session ends, even if the tab is hidden.',
      ntfDenied: 'Notifications are blocked: allow them for this site in your browser settings.',
      ntfNone: 'Not available in this browser. On iPhone, add the app to your Home Screen first.',
      nFocus: 'Focus complete!',
      nBreak: 'Break is over',
      nStarted: 'Started: {m}',
      nNext: 'Up next: {m}',
      amb: 'Ambience during focus',
      ambHint: 'Rain, waves, forest, café, white or brown noise…',
      stTitle: 'Statistics',
      stToday: 'Today',
      stWeek: 'This week',
      stAll: 'All time',
      stLastW: 'Last week: {v}',
      stChart: 'Focus time over the last 7 days',
      stTodayX: 'Today',
      stTbl: 'Show details',
      stDay: 'Day',
      stTime: 'Focus',
      stRest: 'Break',
      stPlus: '+ {v} of break',
      stEmpty: 'Finish a Pomodoro to see your stats here.',
      sEndF: 'End of focus', sEndB: 'End of break',
      mine: 'My music', mineNew: 'My music (import)…', change: 'Change music',
      test: 'Play', sStop: 'Stop sound', prep: 'Preparing…',
      eBig: 'File too large (25 MB max).', eRead: 'This file cannot be read.',
      mineNote: 'Your music stays on this device. The first 15 seconds play.',
      done: 'Close', chk: 'Check', close: 'Close',
      fromPlan: 'Planner',
      fromList: 'From your list:',
      resume: 'Resume', goOn: 'Keep going',
      mini: 'Not feeling it? Just do 5 minutes',
      miniRun: 'Just {n} minutes',
      miniQ: '{n} minutes done. Keep going?',
      miniS: '{n} more min and it\'s a full pomodoro.',
      miniM: 'Keep going, or is it done?',
      miniNo: 'Stop here',
      kept: '{n} min saved for today.',
      cut: 'Focus stopped.',
      nextFoc: 'This one keeps going. The next will last {n} min.',
      endF: 'Focus done. {n} min break?', goBrk: 'Start the break',
      endB: 'Break\'s over.', goFoc: 'Start focus',
      endM: '{n} minutes done. Keep going?',
      lateF: 'Your focus made it to the end: {n} min counted.',
      shut: 'Focus paused when you closed the app. {n} min to go.',
      oldF: 'Your focus was left on pause: {n} min saved for that day.',
      today: 'Today:', pomo1: 'pomodoro', pomoN: 'pomodoros',
      dayF: 'of focus', dayB: 'of break',
      rnd: 'Pomodoro {n} of {m}',
      rndBrk: 'Long break in {n} pomodoros',
      rndBrk1: 'Long break in 1 pomodoro',
      rndDue: '{m} pomodoros done: long break',
      rndLong: 'After a long break, the count starts again at 1',
      rndEach: 'Long break after every pomodoro',
      rndB: '{f} min of focus, then a {p} min break',
      rndBb: '{p} min break, then {f} min of focus',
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
  /* Ordinateur : l'appli a ete fermee, minuteur en marche (presence.js). Le
     focus est en pause depuis ce moment-la ; une pause, elle, s'ecoule. */
  var seen = window.JustDoPresence || null;
  var me = seen ? seen.id : '';
  var shutAt = st.run && seen ? seen.fermee() : 0;
  var shut = stopAt(shutAt);
  if (shut) store.set(KST, st);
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
      /* bruit de fond d'avant la v1.11.0 : repris par l'ambiance (focus.js),
         garde ici pour les appareils pas encore a jour */
      noise: r.noise === 'white' || r.noise === 'brown' ? r.noise : 'off',
      noiseVol: num(r.noiseVol, DEF.noiseVol, 5, 100),
      sndF: typeof r.sndF === 'string' ? r.sndF.slice(0, 20) : DEF.sndF,
      sndB: typeof r.sndB === 'string' ? r.sndB.slice(0, 20) : DEF.sndB,
      ts: Number(r.ts) || 0 // date du dernier changement (synchro Cloud)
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
          ref: typeof x.ref === 'string' ? x.ref.slice(0, 60) : '',
          ts: Number(x.ts) || 0 // dernier changement (synchro Cloud)
        };
      });
  }
  // Date chaque tache modifiee : a la synchro, la version la plus
  // recente d'une tache gagne (avant, l'appareil local gagnait toujours).
  function saveT() {
    var old = {};
    var prev = store.get(KT, []);
    (Array.isArray(prev) ? prev : []).forEach(function (x) {
      if (x && x.id) old[x.id] = x;
    });
    var sig = function (x) {
      return JSON.stringify([x.txt, x.note || '', x.est, x.done, !!x.checked,
        x.ref || '']);
    };
    var now = Date.now();
    tasks.forEach(function (x) {
      var o = old[x.id];
      if (!o || sig(o) !== sig(x) || !x.ts) x.ts = now;
    });
    store.set(KT, tasks);
  }

  // Memorise les taches supprimees pour que la synchro Cloud
  // (compte.js) ne les fasse pas revenir au prochain lancement.
  function forget(ids) {
    var d = store.get(KD, []);
    if (!Array.isArray(d)) d = [];
    ids.forEach(function (id) {
      if (id && d.indexOf(id) < 0) d.push(id);
    });
    store.set(KD, d.slice(-500));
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
      doneCount: num(r.doneCount, 0, 0, 9999),  /* de la serie en cours */
      doneAt: Number.isFinite(r.doneAt) ? r.doneAt : 0,  /* fin du dernier */
      by: typeof r.by === 'string' ? r.by.slice(0, 20) : '',  /* fenetre qui le mene */
      activeId: typeof r.activeId === 'string' ? r.activeId : null,
      link: fixLink(r.link)
    };
  }
  function saveSt() { store.set(KST, st); pushTimer(); }

  /* Fin prevue envoyee au serveur : la notification « Pause ! » ou
     « Au travail » arrive meme si l'app est fermee (rappels actives). */
  var lastTimer = null;
  function timerSig() { return st.run && st.endAt ? st.endAt + '|' + st.mode : ''; }
  function pushTimer() {
    var N = window.JustDoNotif;
    if (!N || !N.timer) return;
    var on = !!(st.run && st.endAt);
    var sig = timerSig();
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

  /* a chaque toucher qui lance le minuteur : sur iPhone, une sonnerie jouee
     plus tard, sans toucher, resterait muette */
  function unlockAudio() {
    if (cfgP.sound && window.JustDoSons) window.JustDoSons.unlock();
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

  function notifSupported() { return 'Notification' in window; }
  function notifOn() {
    return notifSupported() && Notification.permission === 'granted' &&
      store.get(KN, false) === true;
  }
  function notifHint() {
    if (!notifSupported()) return tr('ntfNone');
    if (Notification.permission === 'denied') return tr('ntfDenied');
    return tr('ntfHint');
  }
  function askNotif(cb) {
    var answered = false;
    function fin(p) { if (!answered) { answered = true; cb(p); } }
    try {
      // Ancien Safari : rappel au lieu d'une promesse
      var p = Notification.requestPermission(fin);
      if (p && p.then) p.then(fin, function () { fin(Notification.permission); });
    } catch (e) { fin(Notification.permission); }
  }

  // Appelee apres une fin de session, une fois la phase suivante choisie.
  // msg : texte a la place de la phase suivante (« Juste 5 minutes »)
  function notifyEnd(wasFocus, msg) {
    // Les rappels push (notif.js) annoncent aussi la fin du minuteur : ici
    // la page est ouverte, c'est elle qui previent, et l'envoi prevu par le
    // serveur est annule (pushTimer).
    var push = false;
    try { push = !!(window.JustDoNotif && window.JustDoNotif.on()); } catch (e) {}
    if (!notifOn() && !(push && notifSupported() &&
      Notification.permission === 'granted')) return;
    // Page sous les yeux : la sonnerie et l'ecran suffisent
    if (!document.hidden && document.hasFocus()) return;
    var next = tr(st.mode) + ' (' + Math.round(durSec(st.mode) / 60) + ' min)';
    var title = msg || tr(wasFocus ? 'nFocus' : 'nBreak');
    var opt = {
      body: msg ? tr(window.JustDoMinimal && window.JustDoMinimal.on() ? 'miniM' : 'miniS').replace('{n}', Math.round(st.rem / 60))
        : tr(st.run ? 'nStarted' : 'nNext').replace('{m}', next),
      icon: 'logo-square.png',
      tag: 'justdo-pomo',
      renotify: true,
      vibrate: [200, 100, 200]
    };
    function direct() {
      try {
        var n = new Notification(title, opt);
        n.onclick = function () { window.focus(); n.close(); };
      } catch (e) {}
    }
    // Sur Android, seules les notifications passant par le service
    // worker sont acceptees
    var sw = navigator.serviceWorker;
    if (sw && sw.getRegistration) {
      sw.getRegistration().then(function (reg) {
        if (reg && reg.showNotification) return reg.showNotification(title, opt);
        direct();
      }).catch(direct);
    } else {
      direct();
    }
  }

  function syncClock() {
    if (!st.run || !st.endAt) return;
    var left = (st.endAt - Date.now()) / 1000;
    /* retour dans l'app longtemps apres la fin : la notification a deja sonne */
    if (left <= slack()) { quiet = left < -20; complete(false); quiet = false; }
    else st.rem = Math.max(0, left);
  }

  /* ---------- Plusieurs fenetres de l'appli ouvertes ----------
     Avant la v1.14.0, chacune terminait le minuteur de son cote : un
     pomodoro etait compte deux fois. Maintenant la derniere ouverte (ou
     celle ou on l'a lance) le termine, les autres suivent. */
  var lag = -1.5 - Math.random() * 1.5;
  function slack() { return st.by === me ? 0 : lag; }
  /* deja fini, arrete ou change dans une autre fenetre ? Alors on la suit. */
  function elsewhere() {
    var r = store.get(KST, null);
    if (!r || (r.run && r.endAt === st.endAt)) return false;
    follow();
    return true;
  }
  function follow() {
    st = loadSt();
    lastTimer = timerSig();      /* l'autre fenetre l'a deja envoye */
    if (st.run) startLoop(); else stopLoop();
    repaint();
  }
  function repaint() {
    var v = $('#pomo-view');
    if (v && !v.classList.contains('hidden') && editId === null &&
      !$('#pomo-dlg[open]')) render();
  }
  window.addEventListener('storage', function (e) {
    /* la liste aussi : sans cela, la prochaine tache ajoutee ici effacait
       celles de l'autre fenetre */
    if (e.key === KT) { tasks = loadT(); repaint(); }
    if (e.key === KST && e.newValue) follow();
  });

  // Le temps restant se voit partout pendant une session : dans le titre de
  // l'onglet, et sous l'icone Focus de la barre du bas
  var baseTitle = document.title;
  var shownTitle = '';
  function paintTitle() {
    var txt = st.run
      ? fmt(st.rem) + ' · ' + tr(st.mode) + ' — ' + baseTitle
      : baseTitle;
    if (txt !== shownTitle) {
      document.title = txt;
      shownTitle = txt;
    }
    /* tout premier lancement : la langue n'est pas encore choisie, c'est
       app.js qui ecrit les onglets juste apres */
    if (!lang) return;
    var b = $('#tabbar [data-go="pomo"]');
    var lab = b && b.querySelector('span');
    if (!lab) return;
    var tab = st.run ? fmt(st.rem) : t('tabPomo');
    if (lab.textContent !== tab) lab.textContent = tab;
    b.classList.toggle('tb-run', !!st.run);
  }

  function tick() {
    if (!st.run) return stopLoop();
    var left = (st.endAt - Date.now()) / 1000;
    if (left <= slack()) complete(false);
    else {
      st.rem = Math.max(0, left);
      if (seen) seen.signe();
      if (!document.hidden) paintTime();
      paintTitle();
    }
  }

  // Cadence du minuteur fournie par un Worker : dans un onglet en
  // arriere-plan, Chrome ralentit setInterval jusqu'a une fois par minute,
  // et la sonnerie de fin pouvait sonner avec presque une minute de
  // retard. Les Workers ne sont pas ralentis. Sinon, setInterval classique.
  var worker = null;
  function getWorker() {
    if (worker !== null) return worker;
    worker = false;
    try {
      var src = 'var i=0;onmessage=function(e){clearInterval(i);' +
        'if(e.data>0)i=setInterval(function(){postMessage(0)},e.data)}';
      var url = URL.createObjectURL(
        new Blob([src], { type: 'text/javascript' }));
      var w = new Worker(url);
      w.onmessage = tick;
      worker = w;
    } catch (e) { worker = false; }
    return worker;
  }

  function startLoop() {
    stopLoop();
    var w = getWorker();
    if (w) {
      w.postMessage(250);
      tickId = 'worker';
    } else {
      tickId = setInterval(tick, 250);
    }
    paintTitle();
  }

  function stopLoop() {
    if (tickId === 'worker') worker.postMessage(0);
    else if (tickId) clearInterval(tickId);
    tickId = null;
    paintTitle();
  }

  /* Signal pour focus.js (ambiance sonore, mode moine) et succes.js */
  function emit(type, extra) {
    var d = { type: type, mode: st.mode, run: !!st.run };
    if (extra) Object.keys(extra).forEach(function (k) { d[k] = extra[k]; });
    setTimeout(function () {
      document.dispatchEvent(new CustomEvent('justdo:pomo', { detail: d }));
    }, 0);
  }
  window.JustDoPomo = {
    get: function () {
      var foc = st.mode === 'focus';
      var tk = foc ? activeTask() : null;
      var rem = st.run && st.endAt ? Math.max(0, (st.endAt - Date.now()) / 1000) : st.rem;
      return {
        run: !!st.run, mode: st.mode, endAt: st.endAt, rem: st.rem,
        /* focus commence puis mis en pause : l'accueil propose de le reprendre */
        paused: !st.run && foc && begun(),
        title: tk ? tk.txt : '',
        /* « juste 5 minutes » : 1 en cours, 2 faites ; et la duree prevue, en secondes */
        mini: foc ? st.mini : 0, dur: st.dur,
        /* pour le planning : le nom sous lequel ce focus est compte, ses
           minutes pas encore enregistrees, et la duree d'un focus et d'une pause */
        subj: foc ? subject() : '', color: (foc && st.link && st.link.color) || '',
        min: foc ? Math.max(0, Math.floor((st.dur - rem) / 60) - (st.cred || 0)) : 0,
        len: durSec('focus') / 60, brk: st.preset === 'b' ? cfgP.long : cfgP.short
      };
    },
    toggle: function () { toggleRun(); },
    mini: function () { if (!st.run) startMini(); },
    /* on s'arrete la (mode minimal) : les minutes faites sont gardees, et il
       ne reste rien en pause */
    fin: function () {
      syncClock();
      if (st.mode !== 'focus' || !begun()) return;
      tickRem();
      bank();
      stopLoop();
      fresh('focus');
      saveSt();
      render();
      emit('reset');
    }
  };

  var MINI = 300;                 /* « Juste 5 minutes » */

  /* La serie : pomodoros finis depuis la derniere pause longue. Elle repart
     a zero apres cette pause, et le lendemain (sauf si le dernier pomodoro a
     moins de 4 h : une soiree qui passe minuit). Avant la v1.14.0, le
     compteur ne repartait jamais : avec 3 pomodoros faits la veille, la
     pause longue arrivait des le premier de la journee. */
  function freshRound(at) {
    var d = st.doneAt;
    if (d && (at - d < 4 * 36e5 || dayKey(new Date(d)) === dayKey(new Date(at)))) return;
    st.doneCount = 0;
  }
  /* pause longue prise (meme en partie), ou gagnee puis passee */
  function roundOver() {
    return st.mode === 'long' && (begun() || st.doneCount >= cfgP.every);
  }

  /* nouvelle session, a sa pleine duree */
  function fresh(mode) {
    if (mode !== 'long' && roundOver()) st.doneCount = 0;
    st.mode = mode;
    st.dur = st.rem = durSec(mode);
    st.cred = 0;
    st.mini = 0;
    st.run = false;
    st.endAt = null;
  }
  function go() {
    st.run = true;
    st.by = me;
    st.endAt = Date.now() + st.rem * 1000;
    if (seen) seen.signe(true);
    startLoop();
  }
  /* Le focus en marche s'est arrete a « at » : il est en pause depuis. Rend
     false s'il n'y a rien a arreter (une pause, ou un focus deja fini). */
  function stopAt(at) {
    if (!at || !st.run || st.mode !== 'focus' || !st.endAt || at >= st.endAt) return false;
    st.rem = Math.min(st.dur, Math.max(1, Math.ceil((st.endAt - at) / 1000)));
    st.run = false;
    st.endAt = null;
    st.restAt = at;
    return true;
  }
  function tickRem() {
    if (st.run && st.endAt) st.rem = Math.max(0, (st.endAt - Date.now()) / 1000);
  }
  /* session entamee (en marche ou en pause) ? */
  function begun() { return st.run || st.dur - st.rem >= 5; }

  /* Focus interrompu (Passer, Reinitialiser, autre mode) : les minutes
     faites sont gardees. Seul un pomodoro entier donne ses points. Une pause
     ecourtee compte aussi, a part. Rend les minutes de focus gardees. */
  function bank(when) {
    var min = Math.floor((st.dur - st.rem) / 60) - st.cred;
    if (min < 1) return 0;
    st.cred += min;
    if (st.mode !== 'focus') { logRest(min, when); return 0; }
    logTime(min, 0, when);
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
    var min = bank(st.restAt);
    if (begun() || st.mode !== 'focus') fresh('focus');
    st.restAt = 0;
    saveSt();
    if (min) afterBoot(function () {
      if (window.jdToast) window.jdToast(tr('oldF').replace('{n}', min));
    });
  }

  function toggleRun() {
    unlockAudio(); /* geste : le son pourra jouer a la fin */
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
    unlockAudio();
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
    var sec = st.dur;              /* 5 minutes, ou celles qu'on a demandees */
    var end = tr('endM').replace('{n}', Math.round(sec / 60));
    beep(true);
    logTime(Math.round(sec / 60) - st.cred, 0, when);
    fresh('focus');
    st.mini = 2;
    st.rem = st.dur - sec;
    st.cred = Math.round(sec / 60);
    st.restAt = when;
    saveSt();
    render();
    emit('mini');
    notifyEnd(true, end);
    try { if (navigator.vibrate) navigator.vibrate([30, 80, 30]); } catch (e) { /* */ }
    if (away()) tellAway(end, tr('goOn'));
  }

  /* fin de session alors qu'on est sur un autre ecran : on le dit la */
  function away() {
    var v = $('#pomo-view');
    if (window.JustDoMinimal && window.JustDoMinimal.la()) return false;     /* le minuteur y est */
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

  /* Statistiques (justdo-pomo-stats) : ecrites par rangs.js
     (rangsLogPomo), seul endroit qui les modifie, appareil par appareil.
     byDay et history = sessions par jour, minByDay = minutes par jour,
     bySubj = minutes par jour et par matiere (bilan de la semaine). */
  function dayKey(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' +
      pad(d.getDate());
  }
  /* n = pomodoros entiers (0 : seulement des minutes). « when » : l'heure
     de fin reelle, pas celle ou l'app est rouverte. */
  function subject() {
    if (st.link && st.link.title) return st.link.title;
    var tk = activeTask();
    return tk ? tk.txt.slice(0, 80) : '';
  }
  function logTime(min, n, when) {
    var k = dayKey(new Date(when || Date.now()));
    var subj = subject();
    if (typeof window.rangsLogPomo === 'function') window.rangsLogPomo(min, subj, n, k);
    /* 5 minutes de focus dans la journee valident la serie (serie.js) */
    setTimeout(function () {
      var day = ((store.get(KSTAT, {}) || {}).minByDay || {})[k] || 0;
      if (n || day >= 5) {
        document.dispatchEvent(new CustomEvent('justdo:action',
          { detail: { kind: n ? 'pomo' : 'minutes', date: k } }));
      }
    }, 0);
  }

  /* Temps de pause : range a cote du temps de focus, sans points et sans
     compter pour la serie (il se merite, il ne se gagne pas) */
  function logRest(min, when) {
    if (min > 0 && typeof window.rangsLogRest === 'function') {
      window.rangsLogRest(min, dayKey(new Date(when || Date.now())));
    }
  }

  /* silent : « Passer ». keepRunning : la phase suivante part toute seule si
     le demarrage automatique est active */
  function complete(silent, keepRunning) {
    if (!silent && elsewhere()) return;
    stopLoop();
    /* finie pendant que l'appli etait fermee sur ordinateur : rien ne part
       tout seul, on n'etait pas la */
    var canAuto = (!silent || !!keepRunning) && !shutAt;
    var wasFocus = st.mode === 'focus';
    var subj = wasFocus ? subject() : '';
    /* fin reelle, pas l'heure ou l'app est rouverte */
    var when = (!silent && st.endAt) || Date.now();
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
        logTime(Math.max(0, Math.round(st.dur / 60) - st.cred), 1, when);
        freshRound(when);
        st.doneCount += 1;
        st.doneAt = when;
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
        (!silent && st.doneCount >= cfgP.every);
      fresh(isLong ? 'long' : 'short');
      auto = cfgP.autoBreaks;
    } else {
      if (silent) { tickRem(); bank(); }
      else logRest(Math.round(st.dur / 60) - st.cred, when);
      fresh('focus');
      auto = cfgP.autoPomos;
    }
    st.restAt = when;
    if (auto && canAuto) go();
    saveSt();
    if (!silent) notifyEnd(wasFocus);
    render();
    emit('done', { wasFocus: wasFocus, silent: !!silent, subj: subj });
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

  function paintTime() {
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

  /* ===== Statistiques (temps de concentration) ===== */
  var KSTAT = 'justdo-pomo-stats';
  var tblOpen = false;

  function pomoWord(n) {
    var plural = lg() === 'fr' ? n > 1 : n !== 1;
    return n + ' Pomodoro' + (plural ? 's' : '');
  }
  // Espaces insecables : "6 h 40" ne se coupe jamais en fin de ligne
  function fmtMin(m) {
    return (m > 0 ? fmtH(m / 60) : '0 min').replace(/ /g, ' ');
  }

  function statsData() {
    var s = store.get(KSTAT, null);
    if (!s || typeof s !== 'object') s = {};
    var byDay = s.byDay && typeof s.byDay === 'object' ? s.byDay : {};
    var minBy = s.minByDay && typeof s.minByDay === 'object' ? s.minByDay : {};
    var restBy = s.restByDay && typeof s.restByDay === 'object' ? s.restByDay : {};
    function cnt(k) { return parseInt(byDay[k], 10) || 0; }
    function rest(k) { return parseInt(restBy[k], 10) || 0; }
    function mins(k) {
      if (minBy[k] != null) return Number(minBy[k]) || 0;
      return cnt(k) * 25; // jours enregistres avant la v1.1.0
    }
    function sum(from, n) {
      var r = { min: 0, n: 0, rest: 0 };
      for (var i = 0; i < n; i++) {
        var k = iso(addDays(from, i));
        r.min += mins(k);
        r.n += cnt(k);
        r.rest += rest(k);
      }
      return r;
    }
    var t0 = today0();
    var mon = addDays(t0, -((t0.getDay() + 6) % 7)); // semaine du lundi
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var d = addDays(t0, -i);
      days.push({ d: d, min: mins(iso(d)), n: cnt(iso(d)), rest: rest(iso(d)), today: i === 0 });
    }
    var week = sum(mon, diffDays(t0, mon) + 1);
    return {
      any: (parseInt(s.sessions, 10) || 0) > 0 || Object.keys(byDay).length > 0 ||
        Object.keys(minBy).length > 0,
      today: sum(t0, 1),
      week: week,
      lastWeek: sum(addDays(mon, -7), 7),
      all: {
        min: Math.max(parseInt(s.totalMinutes, 10) || 0, week.min),
        n: Math.max(parseInt(s.sessions, 10) || 0, week.n)
      },
      days: days
    };
  }

  // Graduation "ronde" : 0, pas, 2 x pas (2 x pas >= maximum)
  function niceStep(max) {
    var steps = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480, 720];
    for (var i = 0; i < steps.length; i++) {
      if (max <= steps[i] * 2) return steps[i];
    }
    return Math.ceil(max / 120) * 60;
  }

  function statsHTML() {
    var S = statsData();
    var head = '<h3 class="ps-title">' + tr('stTitle') + '</h3>';
    if (!S.any) {
      return '<div class="card ps-card">' + head +
        '<p class="ps-empty">' + tr('stEmpty') + '</p></div>';
    }
    function tile(v, lab, sub) {
      return '<div class="stat"><div class="s-val">' + v + '</div>' +
        '<div class="s-lab">' + lab + '</div>' +
        (sub ? '<div class="ps-sub">' + sub + '</div>' : '') + '</div>';
    }
    function plus(x) { return x.rest ? tr('stPlus').replace('{v}', fmtMin(x.rest)) : ''; }
    var tiles = '<div class="stats ps-tiles">' +
      tile(fmtMin(S.today.min), tr('stToday') + ' · ' + pomoWord(S.today.n), plus(S.today)) +
      tile(fmtMin(S.week.min), tr('stWeek') + ' · ' + pomoWord(S.week.n),
        (S.week.rest ? plus(S.week) + '<br>' : '') +
        tr('stLastW').replace('{v}', fmtMin(S.lastWeek.min))) +
      tile(fmtMin(S.all.min), tr('stAll') + ' · ' + pomoWord(S.all.n)) +
      '</div>';

    var max = 0, maxI = -1;
    S.days.forEach(function (x, i) {
      if (x.min > max) { max = x.min; maxI = i; }
    });
    var step = niceStep(max);
    var top = step * 2;
    var loc = lg() === 'fr' ? 'fr-FR' : 'en-US';
    var grid = [0, step, top].map(function (v) {
      return '<div class="ps-grid" style="bottom:' + (v / top * 100) + '%">' +
        '<span>' + (v ? fmtMin(v) : '0') + '</span></div>';
    }).join('');

    var cols = '', xs = '', rows = '';
    S.days.forEach(function (x, i) {
      var h = (x.min / top * 100).toFixed(2);
      var full = x.d.toLocaleDateString(loc,
        { weekday: 'short', day: 'numeric', month: 'short' });
      var dayLab = x.today ? tr('stTodayX')
        : x.d.toLocaleDateString(loc, { weekday: 'short' });
      var val = fmtMin(x.min);
      // Valeur ecrite seulement sur aujourd'hui et sur le meilleur jour ;
      // les autres s'affichent au survol et dans le tableau
      var label = x.min > 0 && (x.today || i === maxI);
      cols += '<div class="ps-col' + (x.today ? ' ps-today' : '') +
        '" tabindex="0" role="img" aria-label="' +
        escHTML(full + ' : ' + val + ', ' + pomoWord(x.n)) +
        '" data-v="' + escHTML(val) +
        '" data-s="' + escHTML(full + ' · ' + pomoWord(x.n)) + '">' +
        '<i class="ps-bar" style="height:' + h + '%"></i>' +
        (label ? '<b class="ps-val" style="bottom:calc(' + h +
          '% + 4px)">' + val + '</b>' : '') +
        '</div>';
      xs += '<span' + (x.today ? ' class="ps-today"' : '') + '>' +
        escHTML(dayLab) + '</span>';
      rows += '<tr><td>' + escHTML(full) + '</td><td class="ps-n">' + val +
        '</td><td class="ps-n">' + fmtMin(x.rest) +
        '</td><td class="ps-n">' + x.n + '</td></tr>';
    });

    return '<div class="card ps-card">' + head + tiles +
      '<div class="ps-chart-t">' + tr('stChart') + '</div>' +
      '<div class="ps-chart" role="group" aria-label="' +
        escHTML(tr('stChart')) + '">' +
        '<div class="ps-plot">' + grid +
          '<div class="ps-cols">' + cols + '</div></div>' +
        '<div class="ps-x">' + xs + '</div>' +
        '<div class="ps-tip" hidden><b></b><span></span></div>' +
      '</div>' +
      '<details class="ps-tbl"' + (tblOpen ? ' open' : '') + '>' +
        '<summary>' + tr('stTbl') + '</summary>' +
        '<table><thead><tr><th>' + tr('stDay') + '</th>' +
          '<th class="ps-n">' + tr('stTime') + '</th>' +
          '<th class="ps-n">' + tr('stRest') + '</th>' +
          '<th class="ps-n">Pomodoros</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table>' +
      '</details>' +
    '</div>';
  }

  // Infobulle du graphique : survol a la souris, appui au doigt, clavier
  function bindStats(root) {
    var chart = $('.ps-chart', root);
    if (chart) {
      var tip = $('.ps-tip', chart);
      var show = function (col) {
        tip.firstChild.textContent = col.dataset.v;
        tip.lastChild.textContent = col.dataset.s;
        tip.hidden = false;
        var c = chart.getBoundingClientRect();
        var r = col.getBoundingClientRect();
        var b = col.firstChild.getBoundingClientRect();
        var w = tip.offsetWidth;
        var x = r.left - c.left + r.width / 2;
        tip.style.left = Math.max(w / 2, Math.min(c.width - w / 2, x)) + 'px';
        tip.style.top = (Math.min(b.top, r.bottom) - c.top - 8) + 'px';
      };
      var hide = function () { tip.hidden = true; };
      $$('.ps-col', chart).forEach(function (col) {
        col.addEventListener('pointerenter', function () { show(col); });
        col.addEventListener('focus', function () { show(col); });
        col.addEventListener('blur', hide);
        col.addEventListener('pointerleave', function (e) {
          // Au doigt, l'infobulle reste jusqu'au prochain appui ailleurs
          if (e.pointerType === 'mouse' && document.activeElement !== col) hide();
        });
      });
    }
    var tbl = $('.ps-tbl', root);
    if (tbl) tbl.addEventListener('toggle', function () { tblOpen = tbl.open; });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    syncClock();
    dropStale();
    if (ui) ui.sec = -1;
    paintTime();
    paintTitle();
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
    freshRound(Date.now());

    var curTk = activeTask();
    var curLabel = st.mode !== 'focus' ? tr(st.mode)
      : curTk ? curTk.txt : tr(st.mini === 1 ? 'miniRun' : 'focus').replace('{n}', Math.round(st.dur / 60));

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
          roundHTML() +

          '<div class="pomo-bar"><i id="pb" style="transform:scaleX(0)"></i></div>' +
          (st.mini === 2 && !st.run ? '<div class="pomo-ask"><b>' + tr('miniQ').replace('{n}', st.cred) + '</b><span>' +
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
        statsHTML() +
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

          '<div class="set-sec">' + tr('alerts') + '</div>' +
          '<label class="set-row sw-row"><span>' + tr('snd') + '</span>' +
            '<input type="checkbox" id="ps-sn"' +
              (cfgP.sound ? ' checked' : '') + '></label>' +
          sndRow('F') + sndRow('B') +
          '<p class="snd-note" id="ps-snd-note"' +
            (cfgP.sndF === 'mine' || cfgP.sndB === 'mine' ? '' : ' hidden') + '>' +
            tr('mineNote') + '</p>' +
          '<input type="file" id="ps-file" accept="audio/*" hidden>' +
          '<label class="set-row sw-row"><span>' + tr('ntf') +
              '<small class="set-hint" id="ps-nt-h">' + notifHint() +
              '</small></span>' +
            '<input type="checkbox" id="ps-nt"' +
              (notifOn() ? ' checked' : '') +
              (notifSupported() ? '' : ' disabled') + '></label>' +
          (window.JustDoFocus ? '<div class="set-row"><span>' + tr('amb') +
              '<small class="set-hint">' + tr('ambHint') + '</small></span>' +
            '<button type="button" class="ghost sm" id="ps-amb">' +
              escHTML(window.JustDoFocus.ambName()) + '</button></div>' : '') +

          '<div class="dlg-actions">' +
            '<button class="primary" id="p-dlg-ok">' + tr('done') + '</button>' +
          '</div>' +
        '</div>' +
      '</dialog>';

    ui = null;
    paintTime();
    paintTitle();
    bind(root);
    bindStats(root);
  }

  /* « Pomodoro 2 sur 4 », avec un point par pomodoro : on voit venir la
     pause longue, et pourquoi elle arrive */
  function roundHTML() {
    var m = cfgP.every, n = Math.min(st.doneCount, m), foc = st.mode === 'focus';
    function say(k) {
      return tr(k).replace('{n}', foc ? Math.min(n + 1, m) : m - n).replace('{m}', m)
        .replace('{f}', cfgP.b).replace('{p}', cfgP.long);
    }
    var dots = '', txt;
    if (st.preset === 'b') txt = say(foc ? 'rndB' : 'rndBb');
    else if (m === 1) txt = say('rndEach');
    else {
      txt = say(foc ? 'rnd' : st.mode === 'long' ? (n >= m ? 'rndDue' : 'rndLong')
        : n >= m - 1 ? 'rndBrk1' : 'rndBrk');
      for (var i = 0; i < m; i++) {
        dots += '<i' + (i < n ? ' class="on"' : i === n && foc ? ' class="now"' : '') + '></i>';
      }
      dots = '<span class="pomo-dots" aria-hidden="true">' + dots + '</span>';
    }
    return '<div class="pomo-round">' + dots + '<span>' + txt + '</span></div>';
  }

  /* « Aujourd'hui : 1 h 15 de focus + 10 min de pause · 3 pomodoros » : le
     travail fait se voit, et la pause n'est pas melangee avec */
  function dayHTML() {
    var d = statsData().today;
    if (!d.min && !d.rest) return '';
    return '<div class="pomo-day">' + tr('today') + ' <b>' + fmtMin(d.min) + '</b>' +
      (d.rest ? ' ' + tr('dayF') + ' + <b>' + fmtMin(d.rest) + '</b> ' + tr('dayB') : '') +
      (d.n ? ' · ' + d.n + ' ' + tr(d.n > 1 ? 'pomoN' : 'pomo1') : '') + '</div>';
  }

  /* temps restant pour n pomodoros, pauses comprises */
  function leftSec(n) {
    var foc = durSec('focus'), c = roundOver() ? 0 : st.doneCount, big;
    var sum = n && st.mode !== 'focus' ? st.rem : 0;
    for (var i = 0; i < n; i++) {
      sum += i === 0 && st.mode === 'focus' ? st.rem : foc;
      c += 1;
      if (i === n - 1) break;
      big = st.preset === 'b' || c >= cfgP.every;
      sum += durSec(big ? 'long' : 'short');
      if (big) c = 0;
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
    if (window.JustDoIdees) window.JustDoIdees.strip(root);
    $$('[data-m]', root).forEach(function (b) {
      b.onclick = function () { switchMode(b.dataset.m); };
    });
    $$('[data-pr]', root).forEach(function (b) {
      b.onclick = function () { switchPreset(b.dataset.pr); };
    });
    $('#p-toggle', root).onclick = toggleRun;
    $('#p-reset', root).onclick = resetTimer;
    // "Passer" pendant que le minuteur tourne enchaine sur la phase
    // suivante si le demarrage automatique correspondant est active.
    $('#p-skip', root).onclick = function () { complete(true, st.run); };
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
    dlg.onclick = function (e) { if (e.target === dlg) dlg.close(); };
    $('#p-dlg-ok', root).onclick = function () { dlg.close(); };

    // Activer la notification demande l'autorisation du navigateur
    var nt = $('#ps-nt', root);
    if (nt) nt.onchange = function () {
      var hint = $('#ps-nt-h', root);
      function set(ok) {
        store.set(KN, ok);
        nt.checked = ok;
        if (hint) hint.textContent = notifHint();
      }
      if (!nt.checked || !notifSupported()) return set(false);
      if (Notification.permission === 'granted') return set(true);
      askNotif(function (p) { set(p === 'granted'); });
    };

    // Ambiance : la meme fenetre que le bouton sous le minuteur
    var am = $('#ps-amb', root);
    if (am) am.onclick = function () {
      window.JustDoFocus.pick(function () { am.textContent = window.JustDoFocus.ambName(); });
    };

    // Les reglages sont enregistres quelle que soit la facon de fermer
    // la fenetre (Fermer, croix, clic a cote, touche Echap). Avant,
    // seul "Fermer" enregistrait : les interrupteurs semblaient actifs
    // mais n'etaient jamais pris en compte.
    dlg.addEventListener('close', function () {
      if (window.JustDoSons) window.JustDoSons.stop();
      var prev = JSON.stringify(cfgP);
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
      if (JSON.stringify(cfgP) !== prev) cfgP.ts = Date.now();
      saveS();
      sortTasks(); saveT();
      // Session entamee (en marche ou en pause) : elle garde sa duree, la
      // nouvelle vaut pour la prochaine
      if (!begun()) { fresh(st.mode); saveSt(); }
      render();
    });
  }

  /* Suppression de taches, avec « Annuler » */
  function dropTasks(test, msg) {
    var old = tasks.slice(), active = st.activeId;
    var gone = old.filter(test);
    menuOpen = false;
    if (!gone.length) { render(); return; }
    var ids = gone.map(function (x) { return x.id; });
    forget(ids);
    tasks = old.filter(function (x) { return !test(x); });
    if (ids.indexOf(active) >= 0) st.activeId = null;
    saveT(); saveSt(); render();
    if (!window.jdToast) return;
    window.jdToast(msg, tr('undo'), function () {
      var d = store.get(KD, []);
      store.set(KD, (Array.isArray(d) ? d : []).filter(function (id) {
        return ids.indexOf(id) < 0;
      }));
      var have = {};
      tasks.forEach(function (x) { have[x.id] = true; });
      tasks = old.filter(function (x) { return !have[x.id]; }).concat(tasks);
      st.activeId = active;
      sortTasks();
      saveT(); saveSt(); render();
    });
  }

  window.pomoShow = function () { render(); };

  /* Taches et reglages fusionnes par la synchro (compte.js) : relus sans
     toucher au minuteur en cours */
  window.pomoReload = function () {
    cfgP = loadS();
    tasks = loadT();
    if (!begun()) fresh(st.mode);
    var v = $('#pomo-view');
    if (v && !v.classList.contains('hidden') && editId === null) render();
  };

  // Bouton « Lancer un Pomodoro » du planning : passe en Focus, lance le
  // minuteur et ouvre la page Pomodoro. Un Focus deja lance continue tel
  // quel ; un Focus en pause repart d'ou il en etait.
  window.pomoStartFocus = function () {
    syncClock();
    if (!(st.run && st.mode === 'focus')) {
      if (st.mode !== 'focus') {
        tickRem();
        bank();
        stopLoop();
        fresh('focus');
      }
      toggleRun();
    }
    if (typeof window.setView === 'function') window.setView('pomo');
  };
  window.pomoFocusOn = function () { return !!(st.run && st.mode === 'focus'); };

  // Session lancee avant un rechargement de la page : le minuteur repart
  // tout de suite, meme si l'on n'ouvre pas la page Pomodoro (avant, la
  // fin de session n'etait detectee qu'en revenant sur cette page).
  // On attend que les autres scripts (points des rangs) soient charges.
  // Un focus fini pendant l'absence est compte, et on le dit une fois
  // l'ecran de demarrage parti.
  function resumeIfRunning() {
    if (seen) seen.suit({ tourne: function () { return st.run; }, parti: onLeave, revenu: onBack });
    dropStale();
    paintTitle();
    if (shut) { pushTimer(); afterBoot(sayShut); }
    if (!st.run) { shutAt = 0; return; }
    var was = st.mode, min = Math.round(st.dur / 60);
    var late = !!st.endAt && st.endAt <= Date.now();
    syncClock();
    shutAt = 0;
    dropStale();                 /* fini la veille : pas la pause d'hier */
    if (st.run) {
      if (!tickId) startLoop();
      st.by = me;
      saveSt();                  /* rappel annule en partant (onLeave) : on le remet */
    }
    if (!late || was !== 'focus') return;
    afterBoot(function () { if (window.jdToast) window.jdToast(tr('lateF').replace('{n}', min)); });
  }
  /* un message au retour : une fois l'ecran de demarrage parti */
  function afterBoot(say) {
    if (!document.getElementById('boot')) {
      if (window.JustDoAfter) window.JustDoAfter(say, 900); else say();
      return;
    }
    setTimeout(function wait() {
      if (document.getElementById('boot')) { setTimeout(wait, 400); return; }
      if (window.JustDoAfter) window.JustDoAfter(say, 900); else say();
    }, 1500);
  }

  /* ---------- Fermer l'appli sur ordinateur (presence.js) ---------- */
  function sayShut() {
    if (!window.jdToast || st.run || st.mode !== 'focus' || !begun()) return;
    window.jdToast(tr('shut').replace('{n}', Math.max(1, Math.round(st.rem / 60))), tr('resume'),
      function () { if (!st.run) toggleRun(); }, 12000);
  }
  /* on ferme pendant un focus : le serveur n'a plus a annoncer sa fin. Une
     pause continue : la fin de la pause, si. */
  function onLeave() {
    var N = window.JustDoNotif;
    if (st.mode !== 'focus' || !N || !N.timer) return;
    lastTimer = null;
    try { N.timer(null, 'focus', true); } catch (e) {}
  }
  /* « Retour » du navigateur : la page revient telle qu'on l'avait quittee */
  function onBack(at) {
    if (stopAt(at)) {
      stopLoop();
      saveSt();
      emit('pause');
      var v = $('#pomo-view');
      if (v && !v.classList.contains('hidden')) render();
      sayShut();
    } else pushTimer();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', resumeIfRunning);
  } else {
    setTimeout(resumeIfRunning, 0);
  }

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
     la tache du meme nom est choisie (ou creee), puis le minuteur part.
     ici : sans ouvrir la page Pomodoro ; neuf : sans reprendre celle en pause */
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
    unlockAudio();
    var keep = st.run && st.mode === 'focus';
    /* le meme focus, mis en pause : on le reprend ou il en etait */
    var same = !o.neuf && st.mode === 'focus' && begun() && st.activeId === tk.id;
    if (!keep && !same) {
      tickRem();
      bank();
      stopLoop();
      fresh('focus');
      /* mini : juste 5 minutes, ou ce nombre de minutes */
      var few = o.mini === true ? MINI : 60 * (Number(o.mini) || 0);
      if (few && few < durSec('focus')) { st.mini = 1; st.dur = st.rem = few; }
    }
    st.activeId = tk.id;
    st.link = fixLink({ title: title, color: o.color });
    if (st.mini === 2) st.mini = 0;
    if (!keep) go();
    saveSt();
    if (window.setView && !o.ici) window.setView('pomo');
    else render();
    if (!keep) emit('start');
  };
})();
