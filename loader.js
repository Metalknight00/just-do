/* ==========================================================================
   Just do - loader.js : les deux animations d'attente
   1. Ecran de demarrage (serpent "break the cycle", dans index.html) :
      retire des que l'app est prete.
   2. Sisyphe qui pousse son rocher : seulement quand une attente reelle
      dure plus de 350 ms (telechargement, connexion lente, hors ligne).
      Si tout repond tout de suite, rien ne s'affiche.
   Charge AVANT app.js : il surveille aussi les fetch des autres fichiers.
   ========================================================================== */
(function () {
  'use strict';

  var DELAY = 350;  /* en dessous : pas d'animation */
  var MIN = 650;    /* une fois visible, on la laisse au moins ce temps */
  var pending = 0;
  var timer = 0;
  var hideT = 0;
  var shownAt = 0;
  var el = null;

  /* ---------- 1. Ecran de demarrage ---------- */
  var held = false, gone = false;
  function bootDone() {
    var b = document.getElementById('boot');
    if (!b || gone) return;
    /* compte.js synchronise le compte au lancement : on attend la fusion
       (3 s au plus) pour ne pas montrer l'appli juste avant un rechargement */
    var hold = window.JustDoBootHold;
    if (!held && hold && typeof hold.then === 'function') {
      held = true;
      var t = setTimeout(bootDone, 3000);
      var go = function () { clearTimeout(t); bootDone(); };
      hold.then(go, go);
      return;
    }
    gone = true;
    /* au moins ~0,6 s depuis l'ouverture, pour ne pas faire un flash ;
       page rechargee par la synchro (.again) : le serpent tourne deja */
    var wait = b.classList.contains('again') ? 0 :
      Math.max(0, 600 - performance.now());
    setTimeout(function () {
      b.classList.add('out');
      setTimeout(function () {
        if (b.parentNode) b.parentNode.removeChild(b);
      }, 500);
    }, wait);
  }
  document.addEventListener('DOMContentLoaded', function () {
    /* deux images : app.js a fini son premier affichage */
    requestAnimationFrame(function () { requestAnimationFrame(bootDone); });
  });

  /* ---------- 2. Sisyphe (attentes) ---------- */
  function make() {
    el = document.createElement('div');
    el.id = 'jd-wait';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-label', 'Chargement');
    el.innerHTML =
      '<svg class="wt" viewBox="0 0 200 160" aria-hidden="true">' +
      '<defs><linearGradient id="wtSl" gradientUnits="userSpaceOnUse" ' +
      'x1="0" y1="140" x2="200" y2="60">' +
      '<stop offset="0" stop-color="#fff" stop-opacity="0"/>' +
      '<stop offset=".35" stop-color="#fff" stop-opacity=".32"/>' +
      '<stop offset=".8" stop-color="#fff" stop-opacity=".22"/>' +
      '<stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="wtRk" cx="38%" cy="32%" r="75%">' +
      '<stop offset="0" stop-color="#2b2f52"/>' +
      '<stop offset="1" stop-color="#0a0a13"/></radialGradient></defs>' +
      '<line class="wt-slope" x1="0" y1="140" x2="200" y2="60"/>' +
      '<line class="wt-steps" x1="0" y1="146" x2="200" y2="66"/>' +
      '<g class="wt-climb"><g class="wt-rock">' +
      '<circle cx="115" cy="66" r="26" fill="url(#wtRk)" stroke="#9aa4ff" ' +
      'stroke-opacity=".85" stroke-width="1.8"/>' +
      '<path d="M102 55l7 5-2 8M124 75l5-6 7 1M114 46l3 7M98 74l6-2" ' +
      'fill="none" stroke="#9aa4ff" stroke-opacity=".45" stroke-width="1.4" ' +
      'stroke-linecap="round"/></g>' +
      '<g class="wt-man"><circle cx="84" cy="77" r="5.2" fill="#e9eaf2" ' +
      'stroke="none"/><path d="M64 98L80 84"/><path d="M80 84L84 87L90.6 75"/>' +
      '<path d="M79 86L85 90L92 78.5"/>' +
      '<path class="wt-l1" d="M64 98L57 109L47 121"/>' +
      '<path class="wt-l2" d="M64 98L73 104L71 111.6"/></g></g></svg>';
    document.body.appendChild(el);
  }

  function show() {
    timer = 0;
    /* pendant l'ecran de demarrage, le serpent suffit */
    if (document.getElementById('boot')) {
      timer = setTimeout(show, 200);
      return;
    }
    if (!document.body) return;
    clearTimeout(hideT);
    if (!el) make();
    if (!el.classList.contains('on')) {
      shownAt = performance.now();
      el.classList.add('on');
    }
  }

  function hide() {
    if (!el || !el.classList.contains('on')) return;
    var left = Math.max(0, MIN - (performance.now() - shownAt));
    clearTimeout(hideT);
    hideT = setTimeout(function () {
      if (!pending && el) el.classList.remove('on');
    }, left);
  }

  function start() {
    pending++;
    if (pending === 1 && !timer) timer = setTimeout(show, DELAY);
  }

  function stop() {
    if (pending <= 0) return;
    pending--;
    if (pending === 0) {
      clearTimeout(timer);
      timer = 0;
      hide();
    }
  }

  /* suit une promesse : le serpent n'apparait que si elle traine */
  function track(p) {
    start();
    Promise.resolve(p).then(stop, stop);
    return p;
  }

  /* toutes les requetes reseau de l'app (compte, synchro, fichiers) */
  if (window.fetch) {
    var raw = window.fetch;
    window.fetch = function () {
      var p = raw.apply(this, arguments);
      track(p);
      return p;
    };
  }

  /* connexion perdue : petit rappel visuel, puis l'app continue hors ligne */
  window.addEventListener('offline', function () {
    start();
    setTimeout(stop, 2200);
  });

  window.JustDoLoader = { start: start, stop: stop, track: track };
})();

/* fin de loader.js */
