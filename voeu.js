/* ==========================================================================
   Just do - Le voeu
   1. Une seule fois : « C'est quoi ton but ? Qui veux-tu devenir ? ».
      « Plus tard » la repose au prochain lancement, jusqu'a une reponse.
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
  var GAP = 3 * 3600 * 1000;
  var CHANCE = 0.5;
  var MAXLEN = 300;

  var TX = {
    fr: {
      q1: 'C\'est quoi ton but ?', q2: 'Qui veux-tu devenir ?',
      sub: 'Écris-le pour toi. Just do te le rappellera de temps en temps.',
      ph: 'Je veux devenir…', save: 'C\'est mon vœu', later: 'Plus tard',
      cancel: 'Annuler', kicker: 'Ton vœu', tap: 'Touche pour continuer',
      change: 'changer mon vœu'
    },
    en: {
      q1: 'What is your goal?', q2: 'Who do you want to become?',
      sub: 'Write it for yourself. Just do will remind you of it now and then.',
      ph: 'I want to become…', save: 'This is my vow', later: 'Later',
      cancel: 'Cancel', kicker: 'Your vow', tap: 'Tap to continue',
      change: 'change my vow'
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
    var app = document.getElementById('app');
    if (!app || app.classList.contains('hidden')) return false;
    var ls = document.getElementById('lang-screen');
    if (ls && !ls.classList.contains('hidden')) return false;
    if (document.getElementById('boot')) return false;
    if (document.getElementById('maj-ov')) return false;
    if (document.getElementById('voeu-ov')) return false;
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

  /* ---------- 1. La question ---------- */
  function ask(editing) {
    if (ov) return;
    var L = T();
    var cur = getVoeu();
    var o = open(
      '<form class="voeu-card" novalidate>' +
        '<div class="voeu-kicker">' + esc(L.kicker) + '</div>' +
        '<h3 class="voeu-q">' + esc(L.q1) + '<br>' + esc(L.q2) + '</h3>' +
        '<p class="voeu-sub">' + esc(L.sub) + '</p>' +
        '<textarea class="voeu-in" rows="4" maxlength="' + MAXLEN + '" placeholder="' +
          esc(L.ph) + '">' + esc(cur ? cur.text : '') + '</textarea>' +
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
    o.querySelector('[data-later]').onclick = close;
    o.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var t = ta.value.trim().slice(0, MAXLEN);
      if (!t) return;
      setVoeu(t);
      /* pas de rappel juste apres l'avoir ecrit */
      try { localStorage.setItem(K_LAST, String(Date.now())); } catch (x) { /* ignore */ }
      close();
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
      if (!getVoeu()) {
        setTimeout(function () { if (canShow() && !getVoeu()) ask(false); }, 1200);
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

  window.JustDoVoeu = { ask: function () { ask(!!getVoeu()); }, show: remind };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
