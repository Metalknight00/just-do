/* Just do - fx.js : halo au toucher (couche unique, passive) */
(function () {
  'use strict';

  var SEL = 'button, .cell, .chip, .task, .home-app, .nav-item, ' +
    '.fab, a[href]';
  var MAX_MOVE = 10;
  var MAX_TIME = 600;
  var POOL = 3;
  var OPT = { passive: true, capture: true };

  var layer = null;
  var dots = [];
  var next = 0;
  var down = null;
  var rm = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  /* Taille du halo, identique a anim.css (150 px au doigt, 120 sinon) */
  var coarse = window.matchMedia
    ? window.matchMedia('(pointer: coarse)')
    : null;

  function off() {
    if (rm && rm.matches) return true;
    return document.documentElement.classList.contains('perf-mode');
  }

  function build() {
    if (layer || !document.body) return;
    layer = document.createElement('div');
    layer.id = 'fx-layer';
    layer.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < POOL; i++) {
      var d = document.createElement('span');
      d.className = 'fx-dot';
      dots.push({ el: d, anim: null });
      layer.appendChild(d);
    }
    document.body.appendChild(layer);
  }

  function burst(x, y) {
    build();
    if (!layer) return;
    var d = dots[next];
    next = (next + 1) % POOL;
    if (typeof d.el.animate !== 'function') return;
    if (d.anim) d.anim.cancel();
    var s = coarse && coarse.matches ? 150 : 120;
    var px = x - s / 2;
    var py = y - s / 2;
    var pos = 'translate3d(' + px + 'px,' + py + 'px,0) ';
    d.anim = d.el.animate([
      { opacity: 1, transform: pos + 'scale(.25)' },
      { opacity: 0, transform: pos + 'scale(1.5)' }
    ], {
      duration: 480,
      easing: 'cubic-bezier(.22, 1, .36, 1)'
    });
  }

  function target(el) {
    if (!el || typeof el.closest !== 'function') return null;
    var hit = el.closest(SEL);
    if (!hit) return null;
    if (hit.disabled) return null;
    if (hit.getAttribute('aria-disabled') === 'true') return null;
    /* un seul retour par element : la vague d'app.js suffit sur ceux-la */
    var rip = window.JUSTDO_RIPPLE;
    if (rip && el.closest(rip)) return null;
    return hit;
  }

  function clear() { down = null; }

  function onDown(e) {
    if (off()) { down = null; return; }
    if (e.isPrimary === false) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    down = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: Date.now(),
      el: e.target
    };
  }

  function onMove(e) {
    if (!down || e.pointerId !== down.id) return;
    var dx = e.clientX - down.x;
    var dy = e.clientY - down.y;
    if (dx * dx + dy * dy > MAX_MOVE * MAX_MOVE) down = null;
  }

  function onUp(e) {
    if (!down || e.pointerId !== down.id) return;
    var d = down;
    down = null;
    if (Date.now() - d.t > MAX_TIME) return;
    if (!target(d.el)) return;
    burst(e.clientX, e.clientY);
  }

  function init() {
    document.addEventListener('pointerdown', onDown, OPT);
    document.addEventListener('pointermove', onMove, OPT);
    document.addEventListener('pointerup', onUp, OPT);
    document.addEventListener('pointercancel', clear, OPT);
    window.addEventListener('scroll', clear, OPT);
    build();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/* fin de fx.js */