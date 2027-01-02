/* ==========================================================================
   Just do - Le voeu
   1. Une seule fois : « C'est quoi ton but ? Qui veux-tu devenir ? ».
      « Plus tard » la repose le lendemain, puis 3 jours apres, puis une
      fois par semaine, jusqu'a une reponse (avant : a chaque ouverture).
   2. Ensuite, de temps en temps, le voeu s'affiche en plein ecran :
      au lancement ou au retour dans l'app, une chance sur deux, jamais
      moins de 3 h apres le dernier, apres un delai au hasard (8 a 60 s).
      Un toucher n'importe ou le ferme ; un tout petit bouton permet de
      changer le voeu.
   Test : ouvrir l'app avec ?voeu dans l'adresse affiche le voeu tout de suite.
   ========================================================================== */
(function () {
  'use strict';

  var K = 'justdo-voeu';            /* { text, at } (synchronise avec le compte) */
  var K_LAST = 'justdo-voeu-last';  /* dernier affichage du rappel */
  var K_LATER = 'justdo-voeu-tard'; /* { n, at } : « Plus tard » touche n fois */
  var K_OLD = 'justdo-voeu-later';  /* avant la v1.11.0 : date du dernier « Plus tard » */
  var GAP = 3 * 3600 * 1000;
  var CHANCE = 0.5;
  var MAXLEN = 300;

  var TX = {
    fr: {
      q1: 'C\'est quoi ton but ?', q2: 'Qui veux-tu devenir ?',
      sub: 'Écris-le pour toi. Just do te le rappellera de temps en temps.',
      ph: 'Je veux devenir…', save: 'C\'est mon vœu', later: 'Plus tard',
      ideas: ['Avoir mon bac avec mention', 'Finir ce que je commence',
        'Ne plus réviser la veille', 'Être en forme et bien dormir'],
      cancel: 'Annuler', kicker: 'Ton vœu', tap: 'Touche pour continuer',
      change: 'changer mon vœu',
      add1: 'Et d\'une cette semaine.', addN: 'Et de {n} cette semaine.',
      votes: '{n} choses faites pour ça cette semaine',
      vote1: '1 chose faite pour ça cette semaine',
      vote0: 'Rien encore cette semaine. Noter ta nuit, ça compte déjà.'
    },
    en: {
      q1: 'What is your goal?', q2: 'Who do you want to become?',
      sub: 'Write it for yourself. Just do will remind you of it now and then.',
      ph: 'I want to become…', save: 'This is my vow', later: 'Later',
      ideas: ['Pass my exams with honors', 'Finish what I start',
        'Stop cramming the night before', 'Be fit and sleep well'],
      cancel: 'Cancel', kicker: 'Your vow', tap: 'Tap to continue',
      change: 'change my vow',
      add1: 'First one this week.', addN: 'That\'s {n} this week.',
      votes: '{n} things done for it this week',
      vote1: '1 thing done for it this week',
      vote0: 'Nothing yet this week. Logging your sleep already counts.'
    }
  };
  function T() {
    return TX[localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr'];
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function getVoeu() {
    try {
      var v = JSON.parse(localStorage.getItem(K) || 'null');
      return v && typeof v.text === 'string' && v.text.trim() ? v : null;
    } catch (e) { return null; }
  }
  function setVoeu(text) {
    try {
      localStorage.setItem(K, JSON.stringify({ text: text, at: Date.now() }));
    } catch (e) { /* plein */ }
  }
  function lastShown() {
    return parseInt(localStorage.getItem(K_LAST) || '0', 10) || 0;
  }

  /* l'app est affichee et rien d'autre n'est ouvert par-dessus */
  function canShow() {
    if (document.documentElement.classList.contains('mn-on')) return false;     /* mode minimal */
    var app = document.getElementById('app');
    if (!app || app.classList.contains('hidden')) return false;
    var ls = document.getElementById('lang-screen');
    if (ls && !ls.classList.contains('hidden')) return false;
    if (document.getElementById('boot')) return false;
    if (document.getElementById('maj-ov')) return false;
    if (document.getElementById('voeu-ov')) return false;
    if (document.getElementById('dp-ov')) return false;
    if (document.querySelector('dialog[open]')) return false;
    return !document.hidden;
  }

  var ov = null;
  function open(html, cls) {
    ov = document.createElement('div');
    ov.id = 'voeu-ov';
    ov.className = 'voeu-ov ' + cls;
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = html;
    document.body.appendChild(ov);
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { if (ov) ov.classList.add('show'); });
    });
    return ov;
  }
  function close() {
    if (!ov) return;
    var o = ov;
    ov = null;
    document.removeEventListener('keydown', onKey);
    o.classList.remove('show');
    setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, 400);
  }
  function onKey(e) {
    if (e.key === 'Escape' && ov && ov.classList.contains('voeu-show')) close();
  }

  function waits() {
    try {
      var v = JSON.parse(localStorage.getItem(K_LATER));
      if (v && v.n) return v;
      /* « Plus tard » touche avant la v1.11.0 : c'etait 3 jours */
      var at = parseInt(localStorage.getItem(K_OLD), 10) || 0;
      if (at) return { n: 2, at: at };
    } catch (e) { /* illisible */ }
    return { n: 0, at: 0 };
  }
  /* « Plus tard » veut dire plus tard : 1 jour, 3 jours, puis 7 */
  function askAgain() {
    var w = waits();
    return !w.n || Date.now() - w.at > [1, 3, 7][Math.min(w.n, 3) - 1] * 864e5 - 4 * 36e5;
  }

  /* ---------- 1. La question ---------- */
  var afterAsk = null;
  function ask(editing, done) {
    if (ov) return;
    afterAsk = typeof done === 'function' ? done : null;
    var L = T();
    var cur = getVoeu();
    var o = open(
      '<form class="voeu-card" novalidate>' +
        '<div class="voeu-kicker">' + esc(L.kicker) + '</div>' +
        '<h3 class="voeu-q">' + esc(L.q1) + '<br>' + esc(L.q2) + '</h3>' +
        '<p class="voeu-sub">' + esc(L.sub) + '</p>' +
        '<textarea class="voeu-in" rows="4" maxlength="' + MAXLEN + '" placeholder="' +
          esc(L.ph) + '">' + esc(cur ? cur.text : '') + '</textarea>' +
        /* pas d'idee ? on en touche une, et on la change a sa facon */
        (cur ? '' : '<div class="voeu-ideas">' + L.ideas.map(function (x) {
          return '<button type="button" data-idea>' + esc(x) + '</button>';
        }).join('') + '</div>') +
        '<div class="voeu-acts">' +
          '<button type="button" class="ghost" data-later>' +
            esc(editing ? L.cancel : L.later) + '</button>' +
          '<button type="submit" class="primary" data-save disabled>' + esc(L.save) + '</button>' +
        '</div>' +
      '</form>', 'voeu-ask');
    var ta = o.querySelector('.voeu-in');
    var save = o.querySelector('[data-save]');
    var sync = function () { save.disabled = !ta.value.trim(); };
    ta.addEventListener('input', sync);
    sync();
    Array.prototype.forEach.call(o.querySelectorAll('[data-idea]'), function (b) {
      b.onclick = function () {
        ta.value = b.textContent;
        sync();
        ta.focus();
      };
    });
    o.querySelector('[data-later]').onclick = function () {
      if (!cur) {
        try {
          localStorage.setItem(K_LATER, JSON.stringify({ n: waits().n + 1, at: Date.now() }));
        } catch (x) { /* plein */ }
      }
      close();
      var cb = afterAsk;
      afterAsk = null;
      if (cb) setTimeout(function () { cb(false); }, 420);
    };
    o.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var t = ta.value.trim().slice(0, MAXLEN);
      if (!t) return;
      setVoeu(t);
      /* pas de rappel juste apres l'avoir ecrit */
      try { localStorage.setItem(K_LAST, String(Date.now())); } catch (x) { /* ignore */ }
      close();
      document.dispatchEvent(new CustomEvent('justdo:voeu'));
      var cb = afterAsk;
      afterAsk = null;
      if (cb) setTimeout(function () { cb(true); }, 420);
    };
    setTimeout(function () { try { ta.focus(); } catch (x) { /* ignore */ } }, 350);
  }

  /* ---------- 2. Le rappel ---------- */
  function remind() {
    var v = getVoeu();
    if (!v || ov) return;
    var L = T();
    try { localStorage.setItem(K_LAST, String(Date.now())); } catch (e) { /* ignore */ }
    var o = open(
      '<div class="voeu-show-in">' +
        '<div class="voeu-kicker">' + esc(L.kicker) + '</div>' +
        '<blockquote class="voeu-text">' + esc(v.text) + '</blockquote>' +
        '<div class="voeu-tap">' + esc(L.tap) + '</div>' +
      '</div>' +
      '<button type="button" class="voeu-change">' + esc(L.change) + '</button>',
      'voeu-show');
    o.addEventListener('click', function (e) {
      if (e.target.closest('.voeu-change')) {
        e.stopPropagation();
        close();
        setTimeout(function () { ask(true); }, 420);
        return;
      }
      close();
    });
  }

  /* ---------- Planification ---------- */
  var timer = 0;
  function maybeRemind() {
    if (timer || !getVoeu()) return;
    if (Date.now() - lastShown() < GAP) return;
    if (Math.random() >= CHANCE) return;
    var wait = 8000 + Math.floor(Math.random() * 52000);
    timer = setTimeout(function () {
      timer = 0;
      if (canShow() && Date.now() - lastShown() >= GAP) remind();
    }, wait);
  }

  /* attend que l'app soit prete (ecran de demarrage, nouveautes...) */
  function whenReady(fn) {
    var tries = 0;
    var it = setInterval(function () {
      tries++;
      if (canShow()) { clearInterval(it); fn(); } else if (tries > 80) clearInterval(it);
    }, 750);
  }

  function start() {
    var force = /[?&]voeu\b/.test(location.search);
    whenReady(function () {
      if (window.JustDoDepart && window.JustDoDepart.pending()) return;
      /* venu pour un ami : l'objectif commun d'abord, la question au prochain lancement */
      if (window.JustDoAmis && window.JustDoAmis.arriving()) return;
      if (!getVoeu()) {
        if (force || askAgain()) setTimeout(function () { if (canShow() && !getVoeu()) ask(false); }, 1200);
      } else if (force) {
        remind();
      } else {
        maybeRemind();
      }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        clearTimeout(timer);
        timer = 0;
      } else {
        maybeRemind();
      }
    });
  }

  /* ---------- Les actions de la semaine (« votes » dans le code) ----------
     une habitude notee (par tableau et par jour), un pomodoro termine,
     une tache cochee dans Planifier. Lundi -> dimanche. */
  function p2(n) { return String(n).padStart(2, '0'); }
  function dk(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function weekKeys(mon) {
    var out = [];
    for (var i = 0; i < 7; i++) {
      var d = new Date(mon); d.setDate(d.getDate() + i); out.push(dk(d));
    }
    return out;
  }
  function mondayOf(d) {
    var x = d ? new Date(d) : new Date();
    x.setHours(0, 0, 0, 0);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  }
  function rd(k, d) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; }
  }
  function votes(mon) {
    var keys = weekKeys(mon || mondayOf());
    var n = 0;
    var data = rd('justdo-data', {}) || {};
    Object.keys(data).forEach(function (t) {
      var m = data[t];
      if (!m || typeof m !== 'object') return;
      keys.forEach(function (k) { if (m[k] != null) n++; });
    });
    var ps = rd('justdo-pomo-stats', {}) || {};
    /* sur ce site : byDay = sessions par jour (avant history), minByDay =
       minutes. 5 minutes de focus valent un vote, comme elles valident la serie */
    var h = Object.assign({}, ps.byDay || {}, ps.history || {}), md = ps.minByDay || {};
    keys.forEach(function (k) {
      n += Math.max(parseInt(h[k], 10) || 0, (parseInt(md[k], 10) || 0) >= 5 ? 1 : 0);
    });
    var plan = rd('justdo-discipline-plan', null);
    if (plan && plan.done) {
      keys.forEach(function (k) { if (plan.done[k]) n += Object.keys(plan.done[k]).length; });
    }
    return n;
  }
  function votesText(n) {
    var L = T();
    return !n ? L.vote0 : n === 1 ? L.vote1 : L.votes.replace('{n}', n);
  }

  var lastVotes = null;
  var toastT = 0;
  function toast(txt) {
    var t = document.getElementById('voeu-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'voeu-toast';
      t.className = 'voeu-toast';
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = txt;
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function onAction() {
    setTimeout(function () {
      var n = votes();
      /* la fete de la serie montre deja le voeu : pas de petit message en double */
      var fete = Date.now() - (window.__jdFeteAt || 0) < 1500;
      if (lastVotes !== null && n > lastVotes && getVoeu() && !fete) {
        toast(n === 1 ? T().add1 : T().addN.replace('{n}', n));
      }
      lastVotes = n;
    }, 60);
  }
  document.addEventListener('justdo:entry', onAction);
  document.addEventListener('justdo:action', onAction);
  setTimeout(function () { lastVotes = votes(); }, 0);

  window.JustDoVoeu = {
    ask: function (done) { ask(!!getVoeu(), done); },
    show: remind,
    get: getVoeu,
    votes: votes,
    votesText: votesText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
