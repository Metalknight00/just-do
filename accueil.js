'use strict';

/* ==========================================================================
   Just do - Accueil : ecran d'applications (v1.2.0)
   Tuile Discord seulement si un lien est defini dans app.js, tuile
   Rangs ajoutee des que le bouton des rangs existe.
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
      s1: 'Suivi', s2: 'Travail', s3: 'Plus',
      sleep: 'Tes nuits, jour après jour',
      gym: 'Tes séances',
      prod: 'Tes heures de travail',
      custom: 'Ton tableau',
      add: 'Crée le tien',
      addLab: 'Nouveau tableau',
      pomo: 'Reste concentré',
      meth: 'Apprends mieux',
      planHook: 'Prends ton emploi du temps en photo : ta journée ' +
        'se construit autour, du réveil au coucher.',
      planNext: 'Prochain : ',
      planAt: ' à ',
      planDone: 'validés',
      planEnd: 'Journée terminée',
      listEmpty: 'Ta liste du jour est vide : ajoute ce que tu dois faire.',
      listAll: 'Tout est fait pour aujourd\'hui',
      listDone: 'faites',
      rank: 'Ta progression',
      rankLab: 'Rangs',
      settings: 'Performance et installation',
      discord: 'Rejoins la communauté',
      discordLab: 'Discord',
      nowLab: 'En ce moment', nextLab: 'Ensuite', startLab: 'Ta journée commence',
      freeLab: 'Temps libre', endLab: 'Journée terminée',
      endSub: 'Demain se prépare ce soir.',
      until: "jusqu'à ", left: 'encore ', inLab: 'dans ', at: ' à ',
      focus: 'Lancer le focus', openPlan: 'Voir ma journée',
      done: 'validés',
      today: 'À noter', logged: 'noté', log: 'Noter',
      bilan: 'Bilan', bilanSub: 'Ta semaine en un coup d\'œil',
      board: 'Qui est le plus discipliné ?',
      prog: 'Série, vœu, rang',
      bilanReady: 'Ton bilan de la semaine est prêt',
      bilanGo: 'Le voir',
      twiceT: 'Hier, t\'as lâché. Pas deux fois.',
      twiceJ: 'Hier, un joker a sauvé ta série. Pas deux fois.',
      twiceS: 'Une seule action aujourd\'hui suffit à repartir.',
      dangerT: 'Ta série de {n} jours t\'attend',
      dangerS: 'Encore {h} avant minuit. Une action suffit.',
      actLog: 'Noter {x}', actFocus: 'Lancer un focus', ifThen: 'Si… alors… :', ifAdd: 'Ajoute ton « Si… alors… » pour ce créneau',
      what: { sleep: 'mon sommeil', gym: 'ma séance', prod: 'mon travail' }
    },
    en: {
      s1: 'Tracking', s2: 'Work', s3: 'More',
      sleep: 'Your nights, day by day',
      gym: 'Your workouts',
      prod: 'Your work hours',
      custom: 'Your tracker',
      add: 'Create your own',
      addLab: 'New tracker',
      pomo: 'Stay focused',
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
      rank: 'Your progress',
      rankLab: 'Ranks',
      settings: 'Performance and install',
      discord: 'Join the community',
      discordLab: 'Discord',
      nowLab: 'Right now', nextLab: 'Next', startLab: 'Your day starts',
      freeLab: 'Free time', endLab: 'Day done',
      endSub: 'Tomorrow starts tonight.',
      until: 'until ', left: '', inLab: 'in ', at: ' at ',
      focus: 'Start focus', openPlan: 'See my day',
      done: 'done',
      today: 'To log', logged: 'logged', log: 'Log',
      bilan: 'Recap', bilanSub: 'Your week at a glance',
      board: 'Who is the most disciplined?',
      prog: 'Streak, vow, rank',
      bilanReady: 'Your weekly recap is ready',
      bilanGo: 'See it',
      twiceT: 'Yesterday you let go. Never twice.',
      twiceJ: 'Yesterday a joker saved your streak. Never twice.',
      twiceS: 'One single action today is enough to bounce back.',
      dangerT: 'Your {n}-day streak is waiting',
      dangerS: '{h} left before midnight. One action is enough.',
      actLog: 'Log {x}', actFocus: 'Start a focus', ifThen: 'If… then…:', ifAdd: 'Add your "If… then…" for this slot',
      what: { sleep: 'my sleep', gym: 'my workout', prod: 'my work' }
    }
  };

  const ICO_PLUS = '<path d="M12 5v14M5 12h14"/>';
  const ICO_EXT = '<path d="M7 17L17 7M8 7h9v9"/>';
  const ICO_ARR = '<path d="M5 12h14M13 6l6 6-6 6"/>';
  const ICO_PLAY = '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>';
  const ICO_BILAN = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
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
      '<span class="home-ico">' + svg(o.ico) + '</span>' +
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
      sub = L.left + dur(s.endMin - n.nowMin) + ' · ' + L.until + s.end;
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
    const pr = n.progress && n.progress.total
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
        : (s.type === 'prod' || s.type === 'task' || s.type === 'school') && s.id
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
    if (app.custom()) ks.push('custom');
    /* ce qui est deja note aujourd'hui disparait ; tout note = rien */
    const todo = ks.filter(k => !(app.today && app.today(k)));
    if (!todo.length) return '';
    const n = ks.length - todo.length;
    const chips = todo.map((k, i) => {
      const c = k === 'custom' ? app.custom().color : COL[k];
      return '<button type="button" class="hm-log-c" data-log="' + k +
        '" style="--tc:' + okColor(c) + ';--i:' + i + '">' +
        '<span class="hm-log-i">' + svg(app.icon(k)) + '</span>' +
        '<span class="hm-log-tx"><small>' + esc(k === 'custom' ? app.custom().name
          : app.label(k)) + '</small><b>+ ' + esc(L.log) + '</b></span></button>';
    }).join('');
    return '<div class="hm-log"><div class="home-sec-t">' + esc(L.today) +
      '<span class="hm-log-n">' + n + '/' + ks.length + ' ' + esc(L.logged) +
      '</span></div><div class="hm-log-g" data-n="' + todo.length + '">' + chips + '</div></div>';
  }

  /* ---------- Cartes du moment (3 au plus, par priorite) ----------
     1. « Jamais deux fois » : hier rate (ou sauve par un joker), rien
        aujourd'hui. 2. Serie en danger : le soir, rien aujourd'hui.
     3. Prochain controle (3 semaines avant). 4. Bilan pret. Elles
     n'apparaissent que si elles servent. */
  function actButtons(L) {
    const ks = ['sleep', 'prod', 'gym'];
    const k = ks.find(x => !(app.today && app.today(x))) || 'prod';
    return '<div class="hm-cd-acts"><button type="button" class="hm-cd-b" data-log="' + k + '">' +
      esc(L.actLog.replace('{x}', L.what[k])) + '</button>' +
      (typeof window.pomoFocus === 'function'
        ? '<button type="button" class="hm-cd-b alt" data-focus="Focus" data-c="#9aa4ff" data-m="25">' +
          svg(ICO_PLAY) + '<span>' + esc(L.actFocus) + '</span></button>' : '') + '</div>';
  }
  function cardsHTML(L) {
    const out = [];
    let r = null;
    try { r = window.JustDoSerie && window.JustDoSerie.get(); } catch (e) { r = null; }
    const FL = window.JustDoSerie ? window.JustDoSerie.FLAME : '';
    if (r && !r.todayOn && (r.yesterday === 'j' || r.yesterday === 'x')) {
      out.push('<div class="hm-cd twice"><div class="hm-cd-h"><span class="hm-cd-i">' + FL + '</span><b>' +
        esc(r.yesterday === 'j' ? L.twiceJ : L.twiceT) + '</b></div><p>' + esc(L.twiceS) + '</p>' +
        actButtons(L) + '</div>');
    } else if (r && !r.todayOn && r.count > 0 && new Date().getHours() >= 18) {
      const n = new Date();
      const left = 24 * 60 - (n.getHours() * 60 + n.getMinutes());
      const h = left >= 60 ? Math.floor(left / 60) + ' h' + (left % 60 ? ' ' + String(left % 60).padStart(2, '0') : '')
        : left + ' min';
      out.push('<div class="hm-cd danger"><div class="hm-cd-h"><span class="hm-cd-i">' + FL + '</span><b>' +
        esc(L.dangerT.replace('{n}', r.count)) + '</b></div><p>' + esc(L.dangerS.replace('{h}', h)) + '</p>' +
        actButtons(L) + '</div>');
    }
    const x = examCard();
    if (x) out.push(x);
    const b = bilanBanner(L);
    if (b) out.push(b);
    /* la moins prioritaire : activer les rappels */
    const nt = window.JustDoNotif && window.JustDoNotif.homeCardHTML();
    if (nt) out.push(nt);
    return out.slice(0, 3).join('');
  }

  /* « J-5 · Contrôle de Maths · révisions 1/3 » : ouvre le planning */
  function examCard() {
    let e = null;
    try {
      e = window.JustDoPlan && window.JustDoPlan.exam ? window.JustDoPlan.exam() : null;
    } catch (err) { e = null; }
    if (!e) return '';
    return '<button type="button" class="hm-exam' + (e.days <= 3 ? ' soon' : '') +
      '" data-home="plan" style="--tc:' + okColor(e.color) + '"><span class="hm-exam-j">' +
      esc(e.tag) + '</span><span class="hm-exam-t"><b>' + esc(e.name) + '</b><small>' +
      esc(e.when) + '</small>' + (e.text ? '<small>' + esc(e.text) + '</small>' : '') +
      '</span>' + svg(ICO_ARR) + '</button>';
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
  function paintLive(force) {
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
    const lb = sec.querySelector('#hm-log-slot');
    if (lb) {
      const h = cardsHTML(L) + logHTML(L);
      if (force || h !== lastLog) {
        lastLog = h;
        lb.innerHTML = h;
      }
    }
  }

  /* Cle du dernier rendu : si rien n'a change (salutation, date,
     tableau perso, rangs), l'ecran deja construit est garde tel quel */
  let lastKey = '';

  function render() {
    const lang = app.lang() === 'en' ? 'en' : 'fr';
    const L = TXT[lang];
    const c = app.custom();
    const hasRank = !!document.getElementById('rk-chip');
    const hasDiscord = !!app.discordUrl();
    const hasNow = !!nowData();
    const pSub = hasNow ? '' : planSub(L);
    const key = [lang, greeting(lang), new Date().toDateString(),
      JSON.stringify(c), hasRank, pSub, hasNow, app.label('plan')].join('|');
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

    const track = [std('sleep'), std('gym'), std('prod'), std('prog')];
    track.push({
      go: 'board', label: app.label('board'), sub: L.board,
      color: COL.board, ico: app.icon('board')
    });
    if (c) {
      track.push({
        go: 'custom', label: c.name, sub: L.custom,
        color: c.color, ico: app.icon('custom')
      });
    } else {
      track.push({
        go: 'add', label: L.addLab, sub: L.add,
        color: COL.add, ico: ICO_PLUS, add: true
      });
    }

    const work = [std('pomo'), std('meth')];


    const more = [];
    more.push(std('settings'));
    if (hasDiscord) {
      more.push({
        go: 'discord', label: L.discordLab, sub: L.discord,
        color: COL.discord, ico: app.icon('discord'), ext: true
      });
    }

    let i = 0;
    const featBlock = hasNow ? '' : featHTML(feat, i++);
    const block = (title, list) =>
      '<div class="home-sec">' +
      '<div class="home-sec-t">' + esc(title) + '</div>' +
      '<div class="home-grid">' +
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
      '</div>' +
      '<div id="hm-now-slot" class="hm-slot"></div>' +
      featBlock +
      '<div id="hm-log-slot" class="hm-slot"></div>' +
      block(L.s1, track) +
      block(L.s2, work) +
      block(L.s3, more);
    paintLive(true);
  }

  /* Transition de page : la tuile touchee s'agrandit jusqu'a devenir la
     page (View Transitions). Sans support, ou en mode calme, on change
     de page normalement. */
  const calm = () => document.documentElement.classList.contains('perf-mode') ||
    !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function morph(from, run) {
    if (!from || calm() || typeof document.startViewTransition !== 'function') {
      run();
      return;
    }
    const root = document.documentElement;
    from.style.viewTransitionName = 'jd-page';
    root.classList.add('vt-prep');
    let to = null;
    const vt = document.startViewTransition(() => {
      from.style.viewTransitionName = '';
      root.classList.add('vt-run');
      run();
      to = main.querySelector(':scope > section:not(.hidden)');
      if (to) to.style.viewTransitionName = 'jd-page';
    });
    vt.finished.finally(() => {
      root.classList.remove('vt-run', 'vt-prep');
      if (to) to.style.viewTransitionName = '';
      from.style.viewTransitionName = '';
    });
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
    if (k === 'rank') {
      const chip = document.getElementById('rk-chip');
      if (chip) chip.click();
      return;
    }
    if (window.setView) morph(from, () => window.setView(k));
  }

  sec.addEventListener('click', e => {
    const ie = e.target.closest('[data-ifedit]');
    if (ie) {
      if (window.JustDoPlan && window.JustDoPlan.editIf) window.JustDoPlan.editIf(ie.dataset.ifedit);
      return;
    }
    const f = e.target.closest('[data-focus]');
    if (f) {
      if (typeof window.pomoFocus === 'function') {
        const m = +f.dataset.m || 0;
        morph(f.closest('.hm-now'), () => window.pomoFocus({
          title: f.dataset.focus, color: f.dataset.c, ref: f.dataset.ref || '',
          est: m ? Math.max(1, Math.round(m / 30)) : 1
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
