'use strict';

/* ==========================================================================
   Just do - Accueil : ecran d'applications (v1.19.0)
   Tuile Discord seulement si un lien est defini dans app.js.
   ========================================================================== */
(function () {
  const app = window.justdoApp;
  const main = document.querySelector('main');
  if (!app || !main) return;

  const COL = {
    sleep: '#7891ff', gym: '#ff6b6b', prod: '#2dd47b',
    pomo: '#9aa4ff', meth: '#4cc3e8', plan: '#d4af5a',
    rank: '#ffd479', settings: '#9aa4b2', discord: '#7c8cff',
    add: '#9aa4ff', bilan: '#e5383b', board: '#f0b438',
    prog: '#ef4b50'
  };

  const TXT = {
    fr: {
      s1: 'Suivi', s1s: '7 derniers jours', s3: 'Plus',
      add: 'Crée le tien',
      addLab: 'Nouveau tableau',
      meth: 'Apprends mieux',
      planHook: 'Prends ton emploi du temps en photo\u00a0: ta journée ' +
        'se construit autour, du réveil au coucher.',
      planNext: 'Prochain : ',
      planAt: ' à ',
      planDone: 'validés',
      planEnd: 'Journée terminée',
      listEmpty: 'Ta liste du jour est vide : ajoute ce que tu dois faire.',
      listAll: 'Tout est fait pour aujourd\'hui',
      listDone: 'faites',
      settings: 'Sauvegarde, rappels, langue',
      discord: 'Rejoins la communauté',
      discordLab: 'Discord',
      nowLab: 'En ce moment', nextLab: 'Ensuite', startLab: 'Ta journée commence',
      freeLab: 'Temps libre', endLab: 'Journée terminée',
      endSub: 'Demain se prépare ce soir.',
      won: 'Journée réussie', tops: ['importante faite', 'importantes faites'], dix: 'suffisent aujourd\'hui',
      until: "jusqu'à ", left: 'encore ', inLab: 'dans ', at: ' à ',
      focus: 'Lancer le focus', openPlan: 'Voir ma journée',
      done: 'validés',
      today: 'À noter', log: 'Noter',
      val: { sleep: '{v} de sommeil', gym: '{v}', prod: '{v} de travail', custom: '{n} {v}' },
      board: 'Qui est le plus discipliné ?',
      bilanReady: 'Ton bilan de la semaine est prêt',
      bilanGo: 'Le voir',
      twiceT: 'Hier, t\'as lâché. Pas deux fois.',
      twiceJ: 'Hier, un joker a sauvé ta série. Pas deux fois.',
      twiceS: 'Une seule action aujourd\'hui suffit à repartir.',
      dangerT: 'Ta série de {n} jours t\'attend',
      dangerT1: 'Hier, tu as commencé. Fais-en deux de suite.',
      dangerS: 'Encore {h} avant minuit. Une action suffit.',
      backT: 'Te revoilà.',
      backS: 'Pas besoin de rattraper les jours manqués. Une seule chose aujourd\'hui, et ta série repart.',
      backR: ' Record à battre : {n} jours.',
      facts: {
        first: 'Premier jour fait. Demain, ça fait 2.',
        near1: 'Demain, tu es à {m} jours d\'affilée.',
        near: 'Encore {n} jours et tu es à {m} d\'affilée.',
        count: '{n} jours d\'affilée. Prochain palier : {m}.',
        best: 'Ton record est à {b} jours. Plus que {n}.',
        week: '{a} de travail cette semaine, {d} de plus que la semaine dernière à ce stade.',
        nights: '{n} nuits d\'affilée entre 7 h et 9 h.',
        focus: 'Ton record de focus en une journée : {a}.',
        exam: '{x} : 30 min par jour d\'ici là, ça fait {a}.',
        rank: 'Encore {n} points avant le rang {x}.'
      },
      pmT: 'Focus en pause', pmS: 'encore {n} min', pmGo: 'Reprendre',
      actLog: 'Noter {x}', actMini: '5 min de focus', ifThen: 'Ton plan :', ifAdd: 'Un plan contre la flemme',
      what: { sleep: 'mon sommeil', gym: 'ma séance', prod: 'mon travail' }
    },
    en: {
      s1: 'Tracking', s1s: 'last 7 days', s3: 'More',
      add: 'Create your own',
      addLab: 'New tracker',
      meth: 'Learn better',
      planHook: 'Snap your timetable: your day is built around it, ' +
        'from waking up to bedtime.',
      planNext: 'Next: ',
      planAt: ' at ',
      planDone: 'done',
      planEnd: 'Day complete',
      listEmpty: 'Today\'s list is empty: add what you need to do.',
      listAll: 'All done for today',
      listDone: 'done',
      settings: 'Backup, reminders, language',
      discord: 'Join the community',
      discordLab: 'Discord',
      nowLab: 'Right now', nextLab: 'Next', startLab: 'Your day starts',
      freeLab: 'Free time', endLab: 'Day done',
      endSub: 'Tomorrow starts tonight.',
      won: 'You won the day', tops: ['top task done', 'top tasks done'], dix: 'is enough today',
      until: 'until ', left: '', inLab: 'in ', at: ' at ',
      focus: 'Start focus', openPlan: 'See my day',
      done: 'done',
      today: 'To log', log: 'Log',
      val: { sleep: '{v} of sleep', gym: '{v}', prod: '{v} of work', custom: '{n} {v}' },
      board: 'Who is the most disciplined?',
      bilanReady: 'Your weekly recap is ready',
      bilanGo: 'See it',
      twiceT: 'Yesterday you let go. Never twice.',
      twiceJ: 'Yesterday a joker saved your streak. Never twice.',
      twiceS: 'One single action today is enough to bounce back.',
      dangerT: 'Your {n}-day streak is waiting',
      dangerT1: 'You started yesterday. Make it two in a row.',
      dangerS: '{h} left before midnight. One action is enough.',
      backT: 'You\'re back.',
      backS: 'No need to catch up on missed days. One thing today and your streak starts again.',
      backR: ' Record to beat: {n} days.',
      facts: {
        first: 'Day one done. Tomorrow makes 2.',
        near1: 'Tomorrow you hit {m} days in a row.',
        near: '{n} more days and you hit {m} in a row.',
        count: '{n} days in a row. Next stop: {m}.',
        best: 'Your record is {b} days. {n} to go.',
        week: '{a} of work this week, {d} more than last week at this point.',
        nights: '{n} nights in a row between 7 h and 9 h.',
        focus: 'Your best focus day so far: {a}.',
        exam: '{x}: 30 min a day until then adds up to {a}.',
        rank: '{n} points to go before {x}.'
      },
      pmT: 'Focus paused', pmS: '{n} min to go', pmGo: 'Resume',
      actLog: 'Log {x}', actMini: '5 min of focus', ifThen: 'Your plan:', ifAdd: 'A plan for lazy moments',
      what: { sleep: 'my sleep', gym: 'my workout', prod: 'my work' }
    }
  };

  const ICO_PLUS = '<path d="M12 5v14M5 12h14"/>';
  const ICO_EXT = '<path d="M7 17L17 7M8 7h9v9"/>';
  const ICO_ARR = '<path d="M5 12h14M13 6l6 6-6 6"/>';
  const ICO_ETO = '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="currentColor" ' +
    'stroke="none"/>';
  const ICO_PLAY = '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>';
  const ICO_PAUSE = '<path d="M9 6v12M15 6v12"/>';
  const ICO_BILAN = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
  const ICO_OK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
  const ESC = {
    '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#39;'
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ESC[c]);
  const okColor = c =>
    (/^#[0-9a-f]{6}$/i.test(c) ? c : COL.add);
  const svg = p =>
    '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';

  /* Section de la page (creee si elle n'existe pas) */
  let sec = document.getElementById('home-view');
  if (!sec) {
    sec = document.createElement('section');
    sec.id = 'home-view';
    sec.className = 'hidden';
    const habit = document.getElementById('habit-view');
    if (habit) main.insertBefore(sec, habit);
    else main.appendChild(sec);
  }

  function greeting(lang) {
    const h = new Date().getHours();
    if (lang === 'fr') return (h >= 18 || h < 4) ? 'Bonsoir' : 'Bonjour';
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  function tileHTML(o, i) {
    const ext = o.ext
      ? '<svg class="home-ext" viewBox="0 0 24 24" ' +
        'aria-hidden="true">' + ICO_EXT + '</svg>'
      : '';
    return '<button type="button" class="home-app' +
      (o.add ? ' add' : '') + '" data-home="' + o.go + '" ' +
      'style="--tc:' + okColor(o.color) + ';--i:' + i + '">' +
      '<span class="home-ico">' + svg(o.ico) + '</span>' +
      '<span class="home-tx">' +
      '<span class="home-lab">' + esc(o.label) + '</span>' +
      '<span class="home-sub">' + esc(o.sub) + '</span>' +
      '</span>' + ext + '</button>';
  }

  /* Grande carte mise en valeur (Planifier la discipline) */
  function featHTML(o, i) {
    return '<div class="home-sec home-sec-feat">' +
      '<button type="button" class="home-app home-feat" ' +
      'data-home="' + o.go + '" ' +
      'style="--tc:' + okColor(o.color) + ';--i:' + i + '">' +
      '<span class="ico-w"><span class="home-ico">' + svg(o.ico) + '</span></span>' +
      '<span class="home-tx">' +
      '<span class="home-lab">' + esc(o.label) + '</span>' +
      '<span class="home-sub">' + esc(o.sub) + '</span>' +
      '</span>' +
      '<svg class="home-arrow" viewBox="0 0 24 24" ' +
      'aria-hidden="true">' + ICO_ARR + '</svg>' +
      '</button></div>';
  }

  /* Sous-titre de Planifier : le prochain creneau du jour s'il existe */
  function planSub(L) {
    let li = null;
    try {
      li = window.JustDoPlan && window.JustDoPlan.list && window.JustDoPlan.list();
    } catch (e) { li = null; }
    if (li) {
      if (!li.total) return L.listEmpty;
      if (li.jour && li.jour.w) return L.won + ' · ' + li.done + '/' + li.total + ' ' + L.listDone;
      if (!li.next) return L.listAll + ' · ' + li.done + '/' + li.total;
      return L.planNext + li.next + ' · ' + li.done + '/' + li.total + ' ' + L.listDone;
    }
    let d = null;
    try {
      d = window.JustDoPlan && window.JustDoPlan.today();
    } catch (e) { d = null; }
    if (!d) return L.planHook;
    const p = d.progress.total
      ? ' · ' + d.progress.done + '/' + d.progress.total + ' ' + L.planDone
      : '';
    if (d.next) return L.planNext + d.next.title + L.planAt + d.next.start + p;
    return L.planEnd + p;
  }

  /* ---------- Carte "En ce moment" (lue dans le Planifier) ---------- */
  const hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' +
    String(m % 60).padStart(2, '0');
  const dur = m => {
    const h = Math.floor(m / 60);
    const r = m % 60;
    return h ? h + ' h' + (r ? ' ' + String(r).padStart(2, '0') : '') : r + ' min';
  };
  function nowData() {
    try {
      return window.JustDoPlan && window.JustDoPlan.now
        ? window.JustDoPlan.now() : null;
    } catch (e) { return null; }
  }
  function nowHTML(L, n) {
    const s = n.slot;
    let lab = L.nowLab;
    let title = '';
    let sub = '';
    let p = 0;
    const c = s ? s.color : COL.plan;
    if (n.kind === 'slot') {
      title = s.title;
      sub = (s.why ? s.why + ' · ' : '') + L.left + dur(s.endMin - n.nowMin) + ' · ' + L.until + s.end;
      p = (n.nowMin - s.startMin) / Math.max(1, s.endMin - s.startMin);
    } else if (n.kind === 'free') {
      title = L.freeLab;
      sub = L.nextLab + ' : ' + s.title + L.at + s.start + ' · ' + L.inLab +
        dur(s.startMin - n.nowMin);
    } else if (n.kind === 'before') {
      lab = L.startLab;
      title = s ? s.title : '';
      sub = s ? s.start : '';
    } else {
      lab = L.endLab;
      title = L.endSub;
    }
    /* les importantes du jour d'abord (plan-jour.js), sinon tout le programme */
    const j = n.jour;
    const pr = j && j.dix ? '<span class="hm-now-pr is-jour">' + svg(ICO_ETO) + '<span><b>' + j.dix + ' min</b> ' + esc(L.dix) + '</span></span>'
      : j && (j.ok || j.w) ? '<span class="hm-now-pr is-jour' + (j.w ? ' is-win' : '') + '">' + svg(ICO_ETO) + '<span>' +
      (j.w ? esc(L.won) : '<b>' + j.f + '/' + j.n + '</b> ' + esc(L.tops[j.n > 1 ? 1 : 0])) + '</span></span>'
      : n.progress && n.progress.total
      ? '<span class="hm-now-pr">' + n.progress.done + '/' + n.progress.total + ' ' +
        esc(L.done) + '</span>' : '';
    const focus = s && s.focus && n.kind !== 'after'
      ? '<button type="button" class="hm-now-go" data-focus="' + esc(s.focus) +
        '" data-ref="' + esc(s.ref || '') +
        '" data-c="' + esc(c) + '" data-m="' + (s.mins || 0) + '">' + svg(ICO_PLAY) +
        '<span>' + esc(L.focus) + '</span></button>'
      : '<button type="button" class="hm-now-go ghosty" data-home="plan">' +
        '<span>' + esc(L.openPlan) + '</span>' + svg(ICO_ARR) + '</button>';
    const ift = !s || n.kind === 'after' ? ''
      : s.ifThen ? '<div class="hm-now-if"><b>' + esc(L.ifThen) + '</b> ' + esc(s.ifThen) + '</div>'
        : (s.type === 'prod' || s.type === 'task') && s.id && !s.task
          ? '<button type="button" class="hm-now-ifadd" data-ifedit="' + esc(s.id) + '">+ ' +
            esc(L.ifAdd) + '</button>' : '';
    const after = n.after
      ? '<div class="hm-now-after">' + esc(L.nextLab) + ' · <b>' + esc(n.after.title) +
        '</b> ' + esc(L.at.trim()) + ' ' + n.after.start + '</div>' : '';
    return '<div class="hm-now k-' + n.kind + '" style="--c:' + okColor(c) + '">' +
      '<button type="button" class="hm-now-hit" data-home="plan" aria-label="' +
      esc(L.openPlan) + '"></button>' +
      '<div class="hm-now-top"><span class="hm-now-lab"><i class="hm-live"></i>' +
      esc(lab) + '</span>' + pr + '</div>' +
      '<div class="hm-now-t">' + esc(title) + '</div>' +
      (sub ? '<div class="hm-now-sub">' + esc(sub) + '</div>' : '') +
      ift +
      (n.kind === 'slot' ? '<div class="hm-now-bar"><i style="transform:scaleX(' +
        Math.min(1, Math.max(0, p)).toFixed(3) + ')"></i></div>' : '') +
      '<div class="hm-now-row">' + focus + after + '</div></div>';
  }

  /* ---------- Aujourd'hui : saisie rapide ---------- */
  function logHTML(L) {
    const ks = ['sleep', 'gym', 'prod'];
    app.customs().forEach(u => ks.push(u.id));
    /* ce qui est deja note aujourd'hui quitte les pastilles et passe dans
       une ligne discrete : on voit ce qui est fait */
    const todo = ks.filter(k => !(app.today && app.today(k)));
    const did = doneHTML(L, ks.filter(k => todo.indexOf(k) < 0));
    if (!todo.length) return did;
    const chips = todo.map((k, i) => {
      const c = COL[k] || (app.customs().find(u => u.id === k) || {}).color;
      return '<button type="button" class="hm-log-c" data-log="' + k +
        '" style="--tc:' + okColor(c) + ';--i:' + i + '">' +
        '<span class="hm-log-i">' + svg(app.icon(k)) + '</span>' +
        '<span class="hm-log-tx"><small>' + esc(app.label(k)) + '</small><b>+ ' +
        esc(L.log) + '</b></span></button>';
    }).join('');
    return '<div class="hm-log"><div class="home-sec-t">' + esc(L.today) +
      '</div><div class="hm-log-g" data-n="' + todo.length + '">' + chips + '</div>' + did + '</div>';
  }
  /* « 7 h 30 de sommeil · Push · 2 h de travail » */
  function doneHTML(L, ks) {
    if (!ks.length) return '';
    const cs = app.customs();
    const txt = ks.map(k => {
      const c = cs.find(u => u.id === k);
      const v = app.today(k).text;
      return c ? (c.type === 'binary' ? c.name : L.val.custom.replace('{v}', v).replace('{n}', c.name))
        : L.val[k].replace('{v}', v);
    }).join(' · ');
    return '<button type="button" class="hm-done" data-home="habit">' + svg(ICO_OK) +
      '<span>' + esc(txt) + '</span></button>';
  }

  /* ---------- Un fait vrai, une ligne sous la date ----------
     Seulement ses propres chiffres, jamais une phrase toute faite. Un
     palier de serie tout proche passe d'abord ; sinon, un fait par jour.
     Rien a dire = rien d'affiche. */
  const STEPS = [3, 7, 14, 21, 30, 50, 100, 200, 365, 500, 1000];
  const rd = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  const p2 = n => String(n).padStart(2, '0');
  const dayKey = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const back = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  const num = e => { const v = e && typeof e === 'object' ? e.value : e; return parseFloat(v) || 0; };
  function fact(L) {
    const F = L.facts;
    const put = (s, o) => s.replace(/\{(\w)\}/g, (m, k) => (o[k] == null ? m : o[k]));
    let r = null;
    try { r = window.JustDoSerie && window.JustDoSerie.get(); } catch (e) { r = null; }
    if (!r || !r.count) return '';
    const next = STEPS.find(n => n > r.count);
    const to = next ? next - r.count : 0;
    if (r.count === 1) return r.todayOn ? F.first : '';
    if (to === 1) return put(F.near1, { m: next });
    if (to && to <= 3) return put(F.near, { n: to, m: next });

    const list = [];
    if (next) list.push(put(F.count, { n: r.count, m: next }));
    if (r.best > r.count && r.best - r.count <= 7) {
      list.push(put(F.best, { b: r.best, n: r.best - r.count }));
    }
    const data = rd('justdo-data');
    /* travail : lundi -> dernier jour note, contre les memes jours d'avant */
    const prod = data.prod || {};
    const wd = (new Date().getDay() + 6) % 7;
    const from = prod[dayKey(new Date())] ? 0 : 1;
    let a = 0, b = 0;
    for (let i = from; i <= wd; i++) {
      a += num(prod[dayKey(back(i))]);
      b += num(prod[dayKey(back(i + 7))]);
    }
    if (b > 0 && a - b >= 0.5) {
      list.push(put(F.week, { a: dur(Math.round(a * 60)), d: dur(Math.round((a - b) * 60)) }));
    }
    const sleep = data.sleep || {};
    let n = 0;
    for (let i = sleep[dayKey(new Date())] ? 0 : 1; i < 60; i++) {
      const v = num(sleep[dayKey(back(i))]);
      if (v >= 7 && v <= 9) n++; else break;
    }
    if (n >= 3) list.push(put(F.nights, { n: n }));
    const by = rd('justdo-pomo-stats').minByDay || {};
    const top = Object.keys(by).reduce((m, k) => Math.max(m, parseInt(by[k], 10) || 0), 0);
    if (top >= 50) list.push(put(F.focus, { a: dur(top) }));
    const cd = window.JustDoRebours ? window.JustDoRebours.list()[0] : null;
    if (cd && !/vacances|holiday/i.test(cd.name)) {
      const d = Math.round((new Date(cd.date + 'T12:00:00') - back(0)) / 864e5);
      if (d >= 7 && d <= 200) list.push(put(F.exam, { x: cd.name, a: dur(d * 30) }));
    }
    const rk = window.rangsInfo ? window.rangsInfo() : null;
    const need = rk && rk.next ? rk.next.min - rk.points : 0;
    if (need > 0 && need <= 400) list.push(put(F.rank, { n: need, x: rk.next.name }));
    return list.length ? list[Math.floor(back(0) / 864e5) % list.length] : '';
  }

  /* ---------- Cartes du moment ----------
     En haut de page, une seule a la fois : « jamais deux fois » (hier
     rate, ou sauve par un joker), serie en danger le soir, ou le retour
     apres plusieurs jours. Sous la saisie : bilan pret, puis rappels.
     Elles n'apparaissent que si elles servent. */
  function actButtons(L, miniFirst) {
    const ks = ['sleep', 'prod', 'gym'];
    const k = ks.find(x => !(app.today && app.today(x))) || 'prod';
    const alt = c => (c ? ' alt' : '');
    const log = '<button type="button" class="hm-cd-b' + alt(miniFirst) + '" data-log="' + k + '">' +
      esc(L.actLog.replace('{x}', L.what[k])) + '</button>';
    /* 5 minutes : assez court pour tenir avant minuit, et pour s'y mettre */
    const mini = window.JustDoPomo
      ? '<button type="button" class="hm-cd-b' + alt(!miniFirst) + '" data-mini>' +
        svg(ICO_PLAY) + '<span>' + esc(L.actMini) + '</span></button>' : '';
    return '<div class="hm-cd-acts">' + (miniFirst ? mini + log : log + mini) + '</div>';
  }
  function topHTML(L) {
    let r = null;
    try { r = window.JustDoSerie && window.JustDoSerie.get(); } catch (e) { r = null; }
    if (!r || r.todayOn) return '';
    const card = (cls, title, text, mini) => '<div class="hm-cd ' + cls + '"><div class="hm-cd-h">' +
      '<span class="hm-cd-i">' + window.JustDoSerie.FLAME + '</span><b>' + esc(title) + '</b></div><p>' +
      esc(text) + '</p>' + actButtons(L, mini) + '</div>';
    if (r.yesterday === 'j' || r.yesterday === 'x') {
      return card('twice', r.yesterday === 'j' ? L.twiceJ : L.twiceT, L.twiceS);
    }
    if (r.count > 0) {
      const n = new Date();
      if (n.getHours() < 18) return '';
      const left = 24 * 60 - (n.getHours() * 60 + n.getMinutes());
      return card('danger', r.count === 1 ? L.dangerT1 : L.dangerT.replace('{n}', r.count),
        L.dangerS.replace('{h}', dur(left)));
    }
    /* deja venu, puis plus rien : on reprend petit, sans reproche */
    if (!r.act.size) return '';
    return card('back', L.backT, L.backS + (r.best >= 3 ? L.backR.replace('{n}', r.best) : ''), true);
  }
  /* Focus commence puis mis en pause (ou appli fermee sur ordinateur) : on
     le reprend d'ici, la ou il en etait */
  function pauseHTML(L) {
    const p = window.JustDoPomo ? window.JustDoPomo.get() : null;
    if (!p || !p.paused) return '';
    const left = L.pmS.replace('{n}', Math.max(1, Math.round(p.rem / 60)));
    return '<div class="hm-pm"><span class="hm-pm-i">' + svg(ICO_PAUSE) + '</span>' +
      '<span class="hm-pm-tx"><b>' + esc(L.pmT) + '</b><small>' +
      esc(p.title ? p.title + ' · ' + left : left[0].toUpperCase() + left.slice(1)) + '</small></span>' +
      '<button type="button" class="hm-cd-b" data-pmgo>' + svg(ICO_PLAY) + '<span>' +
      esc(L.pmGo) + '</span></button></div>';
  }
  /* ---------- Suivi : une icone par tableau ----------
     L'icone ouvre le tableau (progression complete, export en image) ;
     dessous, le chiffre et les cases des 7 derniers jours. */
  function trackHTML(L) {
    let i = 0;
    const tile = (k, color) => {
      const w = app.week(k);
      return '<button type="button" class="home-app trk" data-home="' + k + '" style="--tc:' +
        okColor(color) + ';--i:' + (i++) + '" aria-label="' + esc(w.name + ', ' + L.s1s + ' : ' + w.text) + '">' +
        '<span class="home-ico">' + svg(app.icon(k)) + '</span>' +
        '<span class="home-tx"><span class="home-lab">' + esc(w.name) + '</span>' +
        '<span class="hm-wk-t">' + esc(w.text) + '</span>' +
        '<span class="hm-wk">' + w.days.map(d => '<i class="' + d.c + (d.today ? ' now' : '') +
          (d.s ? '" style="' + esc(d.s) : '') + '"></i>').join('') + '</span></span></button>';
    };
    const add = { go: 'add', label: L.addLab, sub: L.add, color: COL.add, ico: ICO_PLUS, add: true };
    const list = ['sleep', 'gym', 'prod'].map(k => tile(k, COL[k])).join('') +
      app.customs().map(u => tile(u.id, u.color)).join('') +
      (app.canAdd() ? tileHTML(add, i++) : '');
    return '<div class="home-sec"><div class="home-sec-t">' + esc(L.s1) + '<small>' + esc(L.s1s) +
      '</small></div><div class="home-grid g4">' + list + '</div></div>';
  }

  function lowHTML(L) {
    const nt = window.JustDoNotif && window.JustDoNotif.homeCardHTML();
    return bilanBanner(L) + (nt || '');
  }

  function bilanBanner(L) {
    const w = window.JustDoBilan && window.JustDoBilan.pending();
    if (!w) return '';
    return '<button type="button" class="hm-bilan" data-home="bilan">' +
      '<span class="hm-bilan-i">' + svg(ICO_BILAN) + '</span><span class="hm-bilan-t">' +
      esc(L.bilanReady) + '</span><span class="hm-bilan-go">' + esc(L.bilanGo) +
      svg(ICO_ARR) + '</span></button>';
  }

  /* Parties vivantes (heure, saisies) : repeintes seules, sans rejouer
     l'entree de la page */
  let lastNow = '';
  let lastLog = '';
  let lastTrk = '';
  let lastLow = '';
  let lastTop = '';
  let lastEx = '';
  let lastFc = '';
  let lastPm = '';
  let lastInv = '';
  let lastAmi = '';
  let lastFact = null;
  const Mn = window.JustDoMinimal;
  if (!Mn) document.documentElement.classList.remove('mn-on');
  function paintLive(force) {
    if (Mn && Mn.on()) { Mn.rend(sec); return; }
    const lang = app.lang() === 'en' ? 'en' : 'fr';
    const L = TXT[lang];
    const nb = sec.querySelector('#hm-now-slot');
    if (nb) {
      const n = nowData();
      const h = n ? nowHTML(L, n) : '';
      if (force || h !== lastNow) {
        lastNow = h;
        nb.innerHTML = h;
      }
    }
    const eb = sec.querySelector('#hm-ex-slot');
    if (eb && window.JustDoExam) {
      const n = nowData();
      const h = window.JustDoExam.homeHtml(n && n.kind === 'slot' && n.slot ? n.slot.id : '');
      if (force || h !== lastEx) {
        lastEx = h;
        eb.innerHTML = h;
        /* le jour de l'examen, rien ne passe avant */
        if (/is-day/.test(h)) sec.querySelector('#hm-top-slot').before(eb);
        else nb.after(eb);
      }
    }
    /* cartes de revision a faire aujourd'hui (cartes-etudes.js) */
    const cb = sec.querySelector('#hm-fc-slot');
    if (cb && window.JustDoEtudes) {
      const h = window.JustDoEtudes.homeHtml();
      if (force || h !== lastFc) {
        lastFc = h;
        cb.innerHTML = h;
      }
    }
    /* invitation d'un ami, et la semaine entre amis (amis.js) */
    const A = window.JustDoAmis;
    const ib = sec.querySelector('#hm-inv-slot');
    if (ib && A) {
      const h = A.inviteHtml();
      if (force || h !== lastInv) {
        lastInv = h;
        ib.innerHTML = h;
      }
    }
    const ab = sec.querySelector('#hm-ami-slot');
    if (ab && A) {
      const h = A.homeHtml();
      if (force || h !== lastAmi) {
        lastAmi = h;
        ab.innerHTML = h;
      }
    }
    const tb = sec.querySelector('#hm-top-slot');
    if (tb) {
      const h = topHTML(L);
      if (force || h !== lastTop) {
        lastTop = h;
        tb.innerHTML = h;
      }
    }
    const pb = sec.querySelector('#hm-pm-slot');
    if (pb) {
      const h = pauseHTML(L);
      if (force || h !== lastPm) {
        lastPm = h;
        pb.innerHTML = h;
      }
    }
    const fb = sec.querySelector('#hm-fact');
    if (fb) {
      let h = '';
      try { h = fact(L); } catch (e) { h = ''; }
      if (force || h !== lastFact) {
        lastFact = h;
        fb.textContent = h;
      }
    }
    const lb = sec.querySelector('#hm-log-slot');
    if (lb) {
      const h = logHTML(L);
      if (force || h !== lastLog) {
        lastLog = h;
        const was = force ? null : rects(lb);
        lb.classList.toggle('still', !force);
        lb.innerHTML = h;
        if (was) slide(lb, was);
      }
    }
    const tk = sec.querySelector('#hm-trk-slot');
    if (tk) {
      const h = trackHTML(L);
      if (force || h !== lastTrk) {
        lastTrk = h;
        const old = force ? null : [...tk.querySelectorAll('.hm-wk .now')].map(e => e.className + e.style.cssText);
        tk.classList.toggle('still', !force);
        tk.innerHTML = h;
        /* la case du jour qui vient d'etre remplie s'allume */
        if (old && !calm()) {
          tk.querySelectorAll('.hm-wk .now').forEach((e, j) => {
            if (old[j] === e.className + e.style.cssText || typeof e.animate !== 'function') return;
            e.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.9)', opacity: 1, offset: .55 },
              { transform: 'none', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.22, 1, .36, 1)' });
          });
        }
      }
    }
    const lo = sec.querySelector('#hm-low-slot');
    if (lo) {
      const h = lowHTML(L);
      if (force || h !== lastLow) {
        lastLow = h;
        lo.classList.toggle('still', !force);
        lo.innerHTML = h;
      }
    }
  }
  /* Les pastilles restantes glissent a leur nouvelle place au lieu de
     clignoter ; la ligne « note » arrive en douceur */
  function rects(box) {
    const m = {};
    box.querySelectorAll('[data-log]').forEach(e => { m[e.dataset.log] = e.getBoundingClientRect(); });
    m.done = !!box.querySelector('.hm-done');
    return m;
  }
  function slide(box, was) {
    if (calm() || typeof box.animate !== 'function') return;
    const ease = 'cubic-bezier(.22, 1, .36, 1)';
    box.querySelectorAll('[data-log]').forEach(e => {
      const o = was[e.dataset.log];
      if (!o) return;
      const n = e.getBoundingClientRect();
      const dx = o.left - n.left, dy = o.top - n.top;
      if (!dx && !dy && Math.abs(o.width - n.width) < 1) return;
      e.animate([
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scaleX(' + (o.width / n.width).toFixed(3) + ')',
          transformOrigin: '0 0' },
        { transform: 'none', transformOrigin: '0 0' }
      ], { duration: 380, easing: ease });
    });
    const d = box.querySelector('.hm-done');
    if (d) {
      d.animate([
        { opacity: was.done ? 0.4 : 0, transform: 'translateY(' + (was.done ? 0 : 8) + 'px)' },
        { opacity: 1, transform: 'none' }
      ], { duration: 420, easing: ease });
    }
  }

  /* Cle du dernier rendu : si rien n'a change (salutation, date,
     tableaux perso, rangs), l'ecran deja construit est garde tel quel */
  let lastKey = '';

  function render() {
    /* mode minimal (minimal.js) : une autre page, au meme endroit */
    if (Mn && Mn.on()) { lastKey = ''; Mn.rend(sec); return; }
    const lang = app.lang() === 'en' ? 'en' : 'fr';
    const L = TXT[lang];
    const cs = app.customs();
    const hasNow = !!nowData();
    const pSub = hasNow ? '' : planSub(L);
    const key = [lang, greeting(lang), new Date().toDateString(),
      JSON.stringify(cs.map(u => [u, app.icon(u.id)])), pSub, hasNow, app.label('plan')].join('|');
    if (key === lastKey && sec.firstChild) { paintLive(false); return; }
    lastKey = key;

    const std = k => ({
      go: k, label: app.label(k), sub: L[k],
      color: COL[k], ico: app.icon(k)
    });

    const feat = {
      go: 'plan', label: app.label('plan'), sub: pSub,
      color: COL.plan, ico: app.icon('plan')
    };

    /* Pomodoro et Progres sont dans la barre du bas ; les tableaux ont
       leur propre section (trackHTML) */
    const more = [std('board'), std('meth'), std('settings')];
    if (app.discordUrl()) {
      more.push({
        go: 'discord', label: L.discordLab, sub: L.discord,
        color: COL.discord, ico: app.icon('discord'), ext: true
      });
    }

    let i = 4;
    const featBlock = hasNow ? '' : featHTML(feat, 0);
    const block = (title, list) =>
      '<div class="home-sec">' +
      '<div class="home-sec-t">' + esc(title) + '</div>' +
      '<div class="home-grid g4">' +
      list.map(o => tileHTML(o, i++)).join('') +
      '</div></div>';

    const loc = lang === 'fr' ? 'fr-FR' : 'en-GB';
    const date = new Date().toLocaleDateString(loc, {
      weekday: 'long', day: 'numeric', month: 'long'
    });

    sec.innerHTML =
      '<div class="home-hero">' +
      '<div class="home-hello">' + esc(greeting(lang)) + '</div>' +
      '<div class="home-date">' + esc(date) + '</div>' +
      '<div id="hm-fact" class="home-fact"></div>' +
      '<div id="hm-cd-slot" class="cd-row"></div>' +
      '</div>' +
      '<div id="hm-inv-slot" class="hm-slot"></div>' +
      '<div id="hm-top-slot" class="hm-slot"></div>' +
      '<div id="hm-pm-slot" class="hm-slot"></div>' +
      '<div id="hm-now-slot" class="hm-slot"></div>' +
      '<div id="hm-ex-slot" class="hm-slot"></div>' +
      '<div id="hm-fc-slot" class="hm-slot"></div>' +
      featBlock +
      '<div id="hm-log-slot" class="hm-slot"></div>' +
      '<div id="hm-ami-slot" class="hm-slot"></div>' +
      '<div id="hm-trk-slot" class="hm-slot"></div>' +
      '<div id="hm-low-slot" class="hm-slot"></div>' +
      block(L.s3, more);
    if (window.JustDoRebours) window.JustDoRebours.paint();
    paintLive(true);
  }

  /* Transition de page : une fenetre part de l'icone et grandit jusqu'a
     l'ecran (View Transitions), comme une app sur un telephone. Zoom
     egal en largeur et en hauteur : rien n'est etire, donc le mouvement
     est le meme pour toutes les icones, page courte ou longue. Seulement
     transform et opacity (carte graphique). Sans support, ou en mode
     calme, on change de page normalement. */
  const calm = () => document.documentElement.classList.contains('perf-mode') ||
    !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function morph(from, run) {
    if (!from || calm() || typeof document.startViewTransition !== 'function') {
      run();
      return;
    }
    const root = document.documentElement;
    const ico = from.querySelector('.home-ico');
    const a = (ico || from).getBoundingClientRect();
    const tint = getComputedStyle(from).getPropertyValue(from.classList.contains('hm-now') ? '--c' : '--tc').trim();
    if (ico) ico.style.viewTransitionName = 'jd-ico';
    /* un point invisible devient le panneau de couleur de la fenetre */
    const dot = document.createElement('i');
    dot.className = 'vt-dot';
    document.body.appendChild(dot);
    root.classList.add('vt-prep');
    let to = null;
    const vt = document.startViewTransition(() => {
      if (ico) ico.style.viewTransitionName = '';
      dot.remove();
      root.classList.add('vt-run');
      run();
      to = main.querySelector(':scope > section:not(.hidden)');
      if (!to) return;
      /* pas d'entree « normale » en plus, ni pendant ni apres : elle se
         rejouait a la fin. setView l'efface quand on quitte la page. */
      to.style.animation = 'none';
      to.style.viewTransitionName = 'jd-page';
      const b = to.getBoundingClientRect();
      const st = root.style;
      /* la fenetre = la partie visible de la page, posee sur l'icone */
      const h = Math.min(b.bottom, window.innerHeight) - b.top;
      const k = Math.max(.12, a.width / b.width);
      st.setProperty('--vt-a', 'translate(' + Math.round(a.left + a.width / 2 - b.left - b.width / 2) + 'px,' +
        Math.round(a.top + a.height / 2 - b.top - h / 2) + 'px) scale(' + k.toFixed(3) + ')');
      st.setProperty('--vt-o', '50% ' + Math.round(h / 2) + 'px');
      st.setProperty('--vt-b', 'inset(0px 0px ' + Math.max(0, Math.round(b.height - h)) + 'px 0px round 26px)');
      st.setProperty('--vt-c', tint || '#9aa4ff');
    });
    const end = () => {
      root.classList.remove('vt-run', 'vt-prep');
      ['--vt-a', '--vt-b', '--vt-c', '--vt-o'].forEach(k => root.style.removeProperty(k));
      if (to) to.style.viewTransitionName = '';
      if (ico) ico.style.viewTransitionName = '';
      dot.remove();
    };
    vt.finished.then(end, end);
  }

  function go(k, from) {
    if (k === 'bilan') {
      if (window.JustDoBilan) window.JustDoBilan.open();
      return;
    }
    if (k === 'discord') {
      const url = app.discordUrl();
      if (url) window.open(url, '_blank', 'noopener');
      return;
    }
    if (k === 'add') { app.newTracker(); return; }
    if (k === 'habit') { if (typeof window.goTab === 'function') window.goTab('habit'); return; }
    if (window.setView) morph(from, () => window.setView(k));
  }

  sec.addEventListener('click', e => {
    const ie = e.target.closest('[data-ifedit]');
    if (ie) {
      if (window.JustDoPlan && window.JustDoPlan.editIf) window.JustDoPlan.editIf(ie.dataset.ifedit);
      return;
    }
    if (e.target.closest('[data-mini]')) {
      if (window.setView) window.setView('pomo');
      if (window.JustDoPomo) window.JustDoPomo.mini();
      return;
    }
    if (e.target.closest('[data-pmgo]')) {
      if (window.setView) window.setView('pomo');
      if (window.JustDoPomo && !window.JustDoPomo.get().run) window.JustDoPomo.toggle();
      return;
    }
    const f = e.target.closest('[data-focus]');
    if (f) {
      if (typeof window.pomoFocus === 'function') {
        const m = +f.dataset.m || 0;
        const P = window.JustDoPlan;
        morph(f.closest('.hm-now'), () => window.pomoFocus({
          title: f.dataset.focus, color: f.dataset.c, ref: f.dataset.ref || '',
          est: m && P && P.pomos ? P.pomos(m) : 1
        }));
      }
      return;
    }
    const lg = e.target.closest('[data-log]');
    if (lg) {
      logging = lg.dataset.log;
      if (app.quickLog) app.quickLog(logging);
      return;
    }
    const b = e.target.closest('[data-home]');
    if (b) {
      const tile = b.classList.contains('hm-now-hit') ? b.closest('.hm-now') : b;
      go(b.dataset.home, tile);
    }
  });

  /* apres une saisie rapide : les pastilles du jour se mettent a jour */
  let logging = '';
  const dlg = document.getElementById('entry-dlg');
  if (dlg) {
    dlg.addEventListener('close', () => {
      const k = logging;
      logging = '';
      if (sec.classList.contains('hidden')) return;
      const chip = k && sec.querySelector('.hm-log-c[data-log="' + k + '"]');
      const done = k && app.today && app.today(k);
      /* la pastille notee s'efface avant de disparaitre */
      if (chip && done && !calm() && typeof chip.animate === 'function') {
        chip.animate([
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'scale(.86)' }
        ], { duration: 220, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' })
          .finished.then(() => paintLive(false), () => paintLive(false));
        return;
      }
      paintLive(false);
    });
  }
  /* une action (pomodoro, tache cochee, saisie) : les cartes du moment
     se mettent a jour (« jamais deux fois » disparait) */
  const onAct = () => setTimeout(() => {
    if (!sec.classList.contains('hidden')) paintLive(false);
  }, 80);
  document.addEventListener('justdo:action', onAct);
  document.addEventListener('justdo:entry', onAct);
  document.addEventListener('justdo:exam', onAct);
  document.addEventListener('justdo:cartes', onAct);
  document.addEventListener('justdo:pomo', onAct);
  document.addEventListener('justdo:amis', onAct);
  /* minuteur change dans une autre fenetre */
  window.addEventListener('storage', e => { if (e.key === 'justdo-pomo-state') onAct(); });

  /* l'heure avance : la carte "En ce moment" suit */
  setInterval(() => {
    if (!document.hidden && !sec.classList.contains('hidden')) paintLive(false);
  }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !sec.classList.contains('hidden')) render();
  });

  window.EXTRA_VIEWS = window.EXTRA_VIEWS || {};
  window.EXTRA_VIEWS.home = {
    el: '#home-view',
    title: () => app.label('home'),
    show: render
  };
  window.homeShow = render;

  /* Au demarrage, l'accueil est dessine avant que rangs.js ajoute son
     bouton dans la barre du haut : on le refait juste apres (avant le
     premier affichage) pour que la tuile Rangs soit la tout de suite. */
  const refresh = () => {
    if (!sec.classList.contains('hidden')) render();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', refresh);
  }
})();

/* fin de accueil.js */
