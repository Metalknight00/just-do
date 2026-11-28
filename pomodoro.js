(function () {
  'use strict';


  const KS = 'justdo-pomo-settings';
  const KT = 'justdo-pomo-tasks';
  const KST = 'justdo-pomo-state';
  const DEF = {
    a: 25, b: 50, short: 5, long: 15, every: 4,
    autoBreaks: false, autoPomos: false, autoCheck: false,
    bottom: true, sound: true
  };


  const PT = {
    fr: {
      pomodoro: 'Pomodoro', short: 'Pause courte',
      long: 'Pause longue',
      start: 'DÉMARRER', pause: 'PAUSE', skip: 'Passer',
      reset: 'Remettre à zéro',
      noTask: 'Aucune tâche sélectionnée', tasks: 'Tâches',
      none: "Aucune tâche pour l'instant. " +
        'Ajoute-en une pour commencer.',
      add: 'Ajouter une tâche',
      pomos: 'Pomos', finish: 'Fin prévue',
      settings: 'Réglages',
      clearDone: 'Supprimer les tâches terminées',
      clearAct: 'Remettre les pomodoros à 0',
      clearAll: 'Tout supprimer',
      confirmAll: 'Supprimer toutes les tâches ?',
      confirmSwitch: 'Le minuteur tourne. Changer de minuteur ?',
      confirmSkip: 'Le minuteur tourne. Passer à la suite ?',
      titlePh: 'Sur quoi vas-tu travailler ?',
      actEst: 'Réalisés / Estimés',
      type: 'Type de pomodoro',
      notePh: 'Note (optionnel)',
      del: 'Supprimer', cancel: 'Annuler', save: 'Enregistrer',
      setTitle: 'Réglages', sTimes: 'Durées (minutes)',
      sA: 'Pomodoro type A', sB: 'Pomodoro type B',
      sShort: 'Pause courte', sLong: 'Pause longue',
      sEvery: 'Pause longue tous les (pomodoros)',
      sAuto: 'Automatisme',
      sAutoB: 'Démarrer les pauses automatiquement',
      sAutoP: 'Démarrer les pomodoros automatiquement',
      sAutoC: 'Cocher la tâche quand elle est finie',
      sBottom: 'Mettre les tâches terminées en bas',
      sSound: 'Son à la fin', min: 'min',
      doneTitle: 'Terminé',
      doneBody: 'Bien joué. Prends ta pause.',
      backBody: 'On reprend.'
    },
    en: {
      pomodoro: 'Pomodoro', short: 'Short break',
      long: 'Long break',
      start: 'START', pause: 'PAUSE', skip: 'Skip',
      reset: 'Reset',
      noTask: 'No task selected', tasks: 'Tasks',
      none: 'No tasks yet. Add one to get started.',
      add: 'Add task',
      pomos: 'Pomos', finish: 'Finish at',
      settings: 'Settings',
      clearDone: 'Clear finished tasks',
      clearAct: 'Clear act pomodoros',
      clearAll: 'Clear all tasks',
      confirmAll: 'Delete all tasks?',
      confirmSwitch: 'The timer is running. Switch timer?',
      confirmSkip: 'The timer is running. Skip to the next one?',
      titlePh: 'What are you working on?',
      actEst: 'Act / Est Pomodoros',
      type: 'Pomodoro type',
      notePh: 'Note (optional)',
      del: 'Delete', cancel: 'Cancel', save: 'Save',
      setTitle: 'Settings', sTimes: 'Durations (minutes)',
      sA: 'Pomodoro type A', sB: 'Pomodoro type B',
      sShort: 'Short break', sLong: 'Long break',
      sEvery: 'Long break every (pomodoros)',
      sAuto: 'Automation',
      sAutoB: 'Auto start breaks',
      sAutoP: 'Auto start pomodoros',
      sAutoC: 'Auto check tasks when finished',
      sBottom: 'Move finished tasks to the bottom',
      sSound: 'Sound at the end', min: 'min',
      doneTitle: 'Done',
      doneBody: 'Well done. Take your break.',
      backBody: "Let's go again."
    }
  };
  const L = () => PT[lang] || PT.fr;
  const ESC = {
    '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#39;'
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ESC[c]);
  const mmss = s => {
    s = Math.max(0, Math.round(s));
    return pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  };
  const clamp = (v, a, b, d) => {
    v = parseInt(v, 10);
    return isNaN(v) ? d : Math.min(b, Math.max(a, v));
  };


  /* ===== État ===== */
  let S = Object.assign({}, DEF, store.get(KS, {}));
  let tasks = store.get(KT, []);
  if (!Array.isArray(tasks)) tasks = [];
  let st = Object.assign({
    mode: 'pomo', running: false, endAt: 0,
    remaining: null, total: 0,
    cycle: 0, count: 0, day: '', active: null
  }, store.get(KST, {}));
  let editing = null, draft = null;


  const persist = () => {
    store.set(KS, S);
    store.set(KT, tasks);
    store.set(KST, st);
  };
  const visible = () => {
    const v = $('#pomo-view');
    return v && !v.classList.contains('hidden');
  };
  const ordered = () => S.bottom
    ? tasks.filter(x => !x.done).concat(tasks.filter(x => x.done))
    : tasks.slice();


  function activeTask() {
    let a = tasks.find(x => x.id === st.active && !x.done);
    if (!a) {
      a = ordered().find(x => !x.done) || null;
      st.active = a ? a.id : null;
    }
    return a;
  }
  function duration(m) {
    if (m === 'short') return S.short * 60;
    if (m === 'long') return S.long * 60;
    const a = activeTask();
    return (a && a.type === 'b' ? S.b : S.a) * 60;
  }
  const remainingNow = () => st.running
    ? Math.max(0, Math.round((st.endAt - Date.now()) / 1000))
    : st.remaining;


  function ensureDay() {
    const d = iso(today0());
    if (st.day !== d) { st.day = d; st.count = 0; }
  }
  function refreshIdle() {
    if (!st.running && st.remaining === st.total) {
      st.remaining = st.total = duration(st.mode);
    }
  }
  function commit() {
    refreshIdle();
    persist();
    if (visible()) render();
    paintTime();
  }


  /* ===== Points (rangs) ===== */
  function logPomo(sec) {
    const min = Math.round(sec / 60);
    const go = () => {
      if (typeof window.rangsLogPomo === 'function') {
        window.rangsLogPomo(min);
      }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', go);
    } else {
      go();
    }
  }


  /* ===== Son et notification ===== */
  let actx = null;
  function audio() {
    if (!actx) {
      const C = window.AudioContext || window.webkitAudioContext;
      actx = C ? new C() : null;
    }
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  function beep() {
    if (!S.sound) return;
    try {
      const c = audio();
      if (!c) return;
      [0, 0.28, 0.56].forEach(d => {
        const o = c.createOscillator();
        const g = c.createGain();
        const t0 = c.currentTime + d;
        o.frequency.value = 880;
        o.connect(g);
        g.connect(c.destination);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
        o.start(t0);
        o.stop(t0 + 0.22);
      });
    } catch (e) { /* ignore */ }
  }
  function notify(was) {
    try {
      if ('Notification' in window &&
          Notification.permission === 'granted') {
        const l = L();
        new Notification(l.doneTitle + ' · Just do', {
          body: was === 'pomo' ? l.doneBody : l.backBody
        });
      }
    } catch (e) { /* ignore */ }
  }


  /* ===== Minuteur ===== */
  function startTimer() {
    if (st.running) return;
    if (st.remaining <= 0) {
      st.remaining = st.total = duration(st.mode);
    }
    audio();
    if ('Notification' in window &&
        Notification.permission === 'default') {
      Notification.requestPermission();
    }
    st.endAt = Date.now() + st.remaining * 1000;
    st.running = true;
  }
  function pauseTimer() {
    if (!st.running) return;
    st.remaining = remainingNow();
    st.running = false;
  }
  function complete(silent) {
    const was = st.mode;
    st.running = false;
    ensureDay();
    if (was === 'pomo') {
      logPomo(st.total || duration('pomo'));
      st.count++;
      st.cycle++;
      const a = activeTask();
      if (a) {
        a.act++;
        if (S.autoCheck && a.act >= a.est) a.done = true;
      }
      st.mode = (st.cycle % S.every === 0) ? 'long' : 'short';
    } else {
      st.mode = 'pomo';
    }
    st.remaining = st.total = duration(st.mode);
    if (!silent) {
      beep();
      notify(was);
      const auto = st.mode === 'pomo' ? S.autoPomos : S.autoBreaks;
      if (auto) startTimer();
    }
    persist();
    if (visible()) render();
    paintTime();
  }


  function paintTime() {
    const rem = remainingNow();
    const pt = $('#pt');
    if (pt) pt.textContent = mmss(rem);
    const pb = $('#pb');
    if (pb) {
      const p = st.total ? (1 - rem / st.total) * 100 : 0;
      pb.style.width = Math.min(100, Math.max(0, p)) + '%';
    }
    document.title = st.running ? `${mmss(rem)} · Just do` : 'Just do';
  }
  function tick() {
    if (st.running && remainingNow() <= 0) {
      complete(false);
      return;
    }
    paintTime();
  }


  function estimateMinutes() {
    const list = [];
    tasks.filter(x => !x.done).forEach(x => {
      const n = Math.max(0, x.est - x.act);
      for (let i = 0; i < n; i++) {
        list.push(x.type === 'b' ? S.b : S.a);
      }
    });
    if (!list.length) return 0;
    let sec = 0, cyc = st.cycle;
    if (st.mode !== 'pomo') sec += remainingNow();
    list.forEach((m, i) => {
      let d = m * 60;
      if (i === 0 && st.mode === 'pomo') d = remainingNow();
      sec += d;
      cyc++;
      if (i < list.length - 1) {
        sec += (cyc % S.every === 0 ? S.long : S.short) * 60;
      }
    });
    return sec / 60;
  }


  /* ===== Rendu ===== */
  function captureDraft() {
    const e = $('#ped');
    if (!e) return;
    const ty = e.querySelector('[name="ed-type"]:checked');
    draft = {
      title: $('#ed-title').value,
      act: $('#ed-act').value,
      est: $('#ed-est').value,
      type: ty ? ty.value : 'a',
      note: $('#ed-note').value
    };
  }


  function rowHTML(x, a) {
    const on = a && a.id === x.id ? ' active' : '';
    const dn = x.done ? ' done' : '';
    const note = x.note
      ? `<div class="t-note">${esc(x.note)}</div>` : '';
    return [
      `<div class="task${on}${dn}" data-act="select"`,
      ` data-id="${x.id}">`,
      '<button class="chk" data-act="check"',
      ` data-id="${x.id}" aria-label="ok"></button>`,
      '<div class="t-body"><div class="t-title">',
      `${esc(x.title)}</div>${note}</div>`,
      `<div class="t-count"><b>${x.act}</b> / ${x.est}</div>`,
      '<button class="t-edit" data-act="edit"',
      ` data-id="${x.id}" aria-label="edit">⋮</button>`,
      '</div>'
    ].join('');
  }


  function editorHTML() {
    const l = L(), isNew = editing === 'new';
    const blank = { title: '', act: 0, est: 1, type: 'a', note: '' };
    const found = tasks.find(x => x.id === editing);
    const src = draft || (isNew ? blank : (found || blank));
    const dis = isNew ? ' disabled' : '';
    const ca = src.type !== 'b' ? ' checked' : '';
    const cb = src.type === 'b' ? ' checked' : '';
    const delBtn = isNew ? '' :
      `<button class="ghost danger" data-act="del">${l.del}</button>`;
    return [
      '<div class="ped" id="ped">',
      '<input id="ed-title" class="ed-title" type="text"',
      ` maxlength="120" placeholder="${esc(l.titlePh)}"`,
      ` value="${esc(src.title)}">`,
      `<div class="ed-row"><div class="ed-lab">${l.actEst}</div>`,
      '<div class="ed-nums">',
      '<input id="ed-act" class="num" type="number"',
      ` min="0" max="99" value="${src.act}"${dis}>`,
      '<span>/</span>',
      '<input id="ed-est" class="num" type="number"',
      ` min="1" max="20" value="${src.est}">`,
      '<button class="step sm" data-act="step"',
      ' data-d="1">+</button>',
      '<button class="step sm" data-act="step"',
      ' data-d="-1">−</button>',
      '</div></div>',
      `<div class="ed-row"><div class="ed-lab">${l.type}</div>`,
      '<div class="seg-g">',
      '<label><input type="radio" name="ed-type"',
      ` value="a"${ca}><span>${S.a} ${l.min}</span></label>`,
      '<label><input type="radio" name="ed-type"',
      ` value="b"${cb}><span>${S.b} ${l.min}</span></label>`,
      '</div></div>',
      '<textarea id="ed-note" class="ed-note" rows="2"',
      ` placeholder="${esc(l.notePh)}">${esc(src.note || '')}`,
      '</textarea>',
      `<div class="ed-actions">${delBtn}<span class="sp"></span>`,
      `<button class="ghost" data-act="cancel">${l.cancel}</button>`,
      `<button class="primary" data-act="save">${l.save}</button>`,
      '</div></div>'
    ].join('');
  }


  function render(keepDraft = true) {
    const v = $('#pomo-view');
    if (!v) return;
    if (keepDraft && editing) captureDraft();
    const l = L(), a = activeTask();
    const modes = [
      ['pomo', l.pomodoro], ['short', l.short], ['long', l.long]
    ];
    const tabs = modes.map(([m, n]) => {
      const on = m === st.mode ? 'on' : '';
      return `<button data-act="mode" data-m="${m}" ` +
        `class="${on}">${n}</button>`;
    }).join('');
    const rows = ordered().map(x =>
      x.id === editing ? editorHTML() : rowHTML(x, a)
    ).join('');
    const newEd = editing === 'new' ? editorHTML() : '';
    const act = tasks.reduce((s, x) => s + x.act, 0);
    const est = tasks.reduce((s, x) => s + x.est, 0);
    const mins = estimateMinutes();
    let fin = '–';
    if (mins > 0) {
      const d = new Date(Date.now() + mins * 60000);
      const hh = (mins / 60).toFixed(1);
      fin = `${pad(d.getHours())}:${pad(d.getMinutes())} (${hh} h)`;
    }
    const empty = !tasks.length && editing !== 'new'
      ? `<div class="pomo-empty">${l.none}</div>` : '';
    const addBtn = editing === 'new' ? '' :
      `<button class="pomo-add" data-act="add">+ ${l.add}</button>`;
    const cur = a ? esc(a.title) : l.noTask;
    const go = st.running ? l.pause : l.start;


    v.innerHTML = [
      '<div class="pomo-wrap">',
      '<div class="pomo-top">',
      `<button class="ghost" data-act="settings">${l.settings}</button>`,
      '</div>',
      `<div class="pomo-card" data-mode="${st.mode}">`,
      `<div class="pomo-tabs">${tabs}</div>`,
      `<div class="pomo-time" id="pt">${mmss(remainingNow())}</div>`,
      '<div class="pomo-bar"><i id="pb"></i></div>',
      '<div class="pomo-ctl">',
      `<button class="pomo-go" data-act="toggle">${go}</button>`,
      `<button class="ghost" data-act="skip">${l.skip}</button>`,
      `<button class="ghost" data-act="reset">${l.reset}</button>`,
      '</div></div>',
      '<div class="pomo-cur">',
      `<span class="pomo-n">#${st.count + 1}</span>`,
      `<span>${cur}</span></div>`,
      `<div class="pomo-head"><h3>${l.tasks}</h3>`,
      '<div class="menu-wrap">',
      '<button class="ghost sm" data-act="menu">⋮</button>',
      '<div class="menu hidden" id="pmenu">',
      `<button data-act="clearDone">${l.clearDone}</button>`,
      `<button data-act="clearAct">${l.clearAct}</button>`,
      `<button class="danger" data-act="clearAll">`,
      `${l.clearAll}</button>`,
      '</div></div></div>',
      `<div id="plist">${rows}${newEd}</div>`,
      empty,
      addBtn,
      '<div class="pomo-foot">',
      `<span>${l.pomos}<b>${act} / ${est}</b></span>`,
      `<span>${l.finish}<b>${fin}</b></span>`,
      '</div></div>'
    ].join('');
    paintTime();
  }


  /* ===== Actions ===== */
  function focusTitle() {
    const e = $('#ed-title');
    if (e) e.focus();
  }


  function saveEditor() {
    const el = $('#ed-title');
    const title = el.value.trim();
    if (!title) {
      el.classList.add('err');
      el.focus();
      return;
    }
    const est = clamp($('#ed-est').value, 1, 20, 1);
    const actv = clamp($('#ed-act').value, 0, 99, 0);
    const ty = $('#ped [name="ed-type"]:checked');
    const type = ty ? ty.value : 'a';
    const note = $('#ed-note').value.trim();
    if (editing === 'new') {
      const id = Date.now().toString(36) +
        Math.random().toString(36).slice(2, 5);
      tasks.push({
        id, title, est, act: 0, type, note, done: false
      });
    } else {
      const x = tasks.find(y => y.id === editing);
      if (x) Object.assign(x, { title, est, act: actv, type, note });
    }
    editing = null;
    draft = null;
    commit();
  }


  function resetTimer(mode) {
    st.running = false;
    st.mode = mode;
    st.remaining = st.total = duration(mode);
    commit();
  }


  function onAction(b) {
    const a = b.dataset.act, id = b.dataset.id, l = L();
    switch (a) {
      case 'settings':
        openSettings();
        break;
      case 'mode':
        if (b.dataset.m === st.mode) return;
        if (st.running && !confirm(l.confirmSwitch)) return;
        resetTimer(b.dataset.m);
        break;
      case 'toggle':
        if (st.running) pauseTimer(); else startTimer();
        commit();
        break;
      case 'skip':
        if (st.running && !confirm(l.confirmSkip)) return;
        resetTimer(st.mode === 'pomo' ? 'short' : 'pomo');
        break;
      case 'reset':
        resetTimer(st.mode);
        break;
      case 'select': {
        const x = tasks.find(y => y.id === id);
        if (!x || x.done) return;
        st.active = id;
        commit();
        break;
      }
      case 'check': {
        const x = tasks.find(y => y.id === id);
        if (x) { x.done = !x.done; commit(); }
        break;
      }
      case 'edit':
        editing = id;
        draft = null;
        render(false);
        focusTitle();
        break;
      case 'add':
        editing = 'new';
        draft = null;
        render(false);
        focusTitle();
        break;
      case 'save':
        saveEditor();
        break;
      case 'cancel':
        editing = null;
        draft = null;
        render(false);
        break;
      case 'del':
        tasks = tasks.filter(y => y.id !== editing);
        editing = null;
        draft = null;
        commit();
        break;
      case 'step': {
        const e = $('#ed-est');
        const n = clamp(e.value, 1, 20, 1) + Number(b.dataset.d);
        e.value = clamp(n, 1, 20, 1);
        break;
      }
      case 'menu':
        $('#pmenu').classList.toggle('hidden');
        break;
      case 'clearDone':
        tasks = tasks.filter(y => !y.done);
        commit();
        break;
      case 'clearAct':
        tasks.forEach(y => { y.act = 0; });
        commit();
        break;
      case 'clearAll':
        if (confirm(l.confirmAll)) {
          tasks = [];
          st.active = null;
          editing = null;
          draft = null;
          commit();
        }
        break;
    }
  }


  const view = $('#pomo-view');
  view.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (b) onAction(b);
  });
  view.addEventListener('keydown', e => {
    if (!e.target.closest('#ped')) return;
    if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      saveEditor();
    }
    if (e.key === 'Escape') {
      editing = null;
      draft = null;
      render(false);
    }
  });
  view.addEventListener('input', e => {
    if (e.target.id === 'ed-title') {
      e.target.classList.remove('err');
    }
  });
  document.addEventListener('click', e => {
    const m = $('#pmenu');
    if (m && !e.target.closest('.menu-wrap')) {
      m.classList.add('hidden');
    }
  });


  /* ===== Réglages ===== */
  function openSettings() {
    const l = L();
    let d = $('#pomo-dlg');
    if (!d) {
      d = document.createElement('dialog');
      d.id = 'pomo-dlg';
      document.body.appendChild(d);
      d.addEventListener('click', e => {
        if (e.target === d) { d.close(); return; }
        const b = e.target.closest('[data-ps]');
        if (!b) return;
        if (b.dataset.ps === 'cancel') d.close();
        if (b.dataset.ps === 'save') saveSettings(d);
      });
    }
    const num = (id, v, a, b) =>
      `<input class="num" id="s-${id}" type="number" ` +
      `min="${a}" max="${b}" value="${v}">`;
    const sw = (id, label) =>
      '<label class="set-row sw-row">' +
      `<span>${label}</span>` +
      `<input type="checkbox" id="s-${id}"` +
      `${S[id] ? ' checked' : ''}></label>`;
    const row = (label, inner) =>
      `<div class="set-row"><span>${label}</span>${inner}</div>`;
    d.innerHTML = [
      '<div class="dlg-in">',
      `<div class="dlg-head"><h3>${l.setTitle}</h3></div>`,
      `<div class="set-sec">${l.sTimes}</div>`,
      row(l.sA, num('a', S.a, 1, 180)),
      row(l.sB, num('b', S.b, 1, 180)),
      row(l.sShort, num('short', S.short, 1, 60)),
      row(l.sLong, num('long', S.long, 1, 120)),
      row(l.sEvery, num('every', S.every, 2, 12)),
      `<div class="set-sec">${l.sAuto}</div>`,
      sw('autoBreaks', l.sAutoB),
      sw('autoPomos', l.sAutoP),
      sw('autoCheck', l.sAutoC),
      sw('bottom', l.sBottom),
      sw('sound', l.sSound),
      '<div class="dlg-actions"><span class="sp"></span>',
      `<button class="ghost" data-ps="cancel">${l.cancel}</button>`,
      `<button class="primary" data-ps="save">${l.save}</button>`,
      '</div></div>'
    ].join('');
    d.showModal();
  }
  function saveSettings(d) {
    S.a = clamp($('#s-a').value, 1, 180, 25);
    S.b = clamp($('#s-b').value, 1, 180, 50);
    S.short = clamp($('#s-short').value, 1, 60, 5);
    S.long = clamp($('#s-long').value, 1, 120, 15);
    S.every = clamp($('#s-every').value, 2, 12, 4);
    ['autoBreaks', 'autoPomos', 'autoCheck', 'bottom', 'sound']
      .forEach(k => { S[k] = $('#s-' + k).checked; });
    d.close();
    commit();
  }


  /* ===== Démarrage ===== */
  window.pomoShow = function () { render(); };


  ensureDay();
  if (st.remaining == null || !st.total) {
    st.remaining = st.total = duration(st.mode);
  }
  if (st.running && st.endAt <= Date.now()) complete(true);
  persist();
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', tick);
})();