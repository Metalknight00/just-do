/* Just do - mobile.js : retour, glisser, barre du haut */
(function () {
  'use strict';

  const MQ = window.matchMedia('(max-width: 899px)');
  const TABS = ['home', 'habit', 'pomo', 'prog'];
  const BLOCK = 'input,textarea,select,dialog,.menu,#tabbar,' +
    '[contenteditable],[data-noswipe]';

  const $ = (s) => document.querySelector(s);
  const appOn = () => {
    const a = document.getElementById('app');
    return !!a && !a.classList.contains('hidden');
  };
  const isHome = () => {
    const h = document.getElementById('home-view');
    return !!h && !h.classList.contains('hidden');
  };
  const dlgOpen = () => !!document.querySelector('dialog[open]');
  const tabBtn = (g) => $('#tabbar [data-go="' + g + '"]');
  const buzz = (n) => {
    try { if (navigator.vibrate) navigator.vibrate(n); }
    catch (e) { /* non supporté */ }
  };
  const curTab = () => {
    if (isHome()) return 0;
    const on = $('#tabbar button.active');
    if (!on) return -1;
    return TABS.indexOf(on.getAttribute('data-go'));
  };



  /* ---------- Barre du haut : masquée quand on descend ---------- */
  let hidden = false;
  let lastY = window.scrollY || 0;
  let ticking = false;

  function setBar(h) {
    if (h === hidden) return;
    const b = $('.topbar');
    if (!b) return;
    hidden = h;
    b.classList.toggle('tb-hide', h);
  }

  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      if (!MQ.matches) { setBar(false); return; }
      const y = Math.max(0, window.scrollY);
      const d = y - lastY;
      if (y < 70) {
        setBar(false);
        lastY = y;
      } else if (d > 10) {
        setBar(true);
        lastY = y;
      } else if (d < -6) {
        setBar(false);
        lastY = y;
      }
    });
  }, { passive: true });

  if (MQ.addEventListener) {
    MQ.addEventListener('change', () => {
      if (!MQ.matches) setBar(false);
    });
  }



  /* ---------- Indicateur glissant de la barre du bas ----------
     Les boutons recoivent .active depuis plusieurs fichiers (app.js,
     rangs.js...) : on observe leur classe plutot que de toucher a
     chacun. 4 boutons, hors de <main> : cout negligeable. */
  function syncInd() {
    const bar = $('#tabbar');
    if (!bar) return;
    const on = $('#tabbar button.active');
    const i = on ? TABS.indexOf(on.getAttribute('data-go')) : -1;
    bar.classList.toggle('tb-none', i < 0);
    if (i >= 0) bar.style.setProperty('--ti', String(i));
  }

  const barEl = $('#tabbar');
  if (barEl && 'MutationObserver' in window) {
    let indRaf = 0;
    const mo = new MutationObserver(() => {
      if (indRaf) return;
      indRaf = requestAnimationFrame(() => {
        indRaf = 0;
        syncInd();
      });
    });
    barEl.querySelectorAll('button').forEach((b) => {
      mo.observe(b, { attributes: true, attributeFilter: ['class'] });
    });
    syncInd();
  }



  /* ---------- Retour Android : fenetre, puis Accueil ---------- */
  let guard = false;
  let skip = false;

  function sync() {
    if (!MQ.matches || !appOn()) return;
    const need = !isHome() || dlgOpen();
    if (need && !guard) {
      try {
        history.pushState({ jd: 1 }, '');
        guard = true;
      } catch (e) { /* ignore */ }
    } else if (!need && guard) {
      guard = false;
      skip = true;
      setTimeout(() => { skip = false; }, 700);
      history.back();
    }
  }
  const later = () => setTimeout(sync, 90);

  window.addEventListener('popstate', () => {
    if (skip) { skip = false; return; }
    if (!guard) return;
    guard = false;
    if (dlgOpen()) {
      document.querySelectorAll('dialog[open]').forEach((d) => {
        try { d.close(); } catch (e) { /* ignore */ }
      });
    } else if (!isHome()) {
      const h = tabBtn('home');
      if (h) h.click();
    }
    setTimeout(sync, 120);
  });

  document.addEventListener('close', later, true);
  window.addEventListener('pageshow', later);



  /* ---------- Clics : barre du bas, retour en haut, garde ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('#tabbar button') : null;
    if (b && MQ.matches) {
      buzz(6);
      setBar(false);
      const same = b.classList.contains('active') ||
        (b.getAttribute('data-go') === 'home' && isHome());
      /* autre onglet : setView remet deja en haut, apres le rendu */
      if (same && window.scrollY > 0) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
    later();
  }, true);



  /* ---------- Glisser gauche / droite entre les onglets ---------- */
  let sx = 0;
  let sy = 0;
  let st = 0;
  let track = false;

  function hScroller(el) {
    while (el && el !== document.body) {
      if (el.scrollWidth > el.clientWidth + 4) {
        const ox = getComputedStyle(el).overflowX;
        if (ox === 'auto' || ox === 'scroll') return true;
      }
      el = el.parentElement;
    }
    return false;
  }

  document.addEventListener('touchstart', (e) => {
    track = false;
    if (!MQ.matches || !appOn() || dlgOpen()) return;
    if (document.documentElement.classList.contains('mn-on')) return;     /* mode minimal : pas d'onglets */
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (t.clientX < 28 || t.clientX > window.innerWidth - 28) return;
    const el = e.target;
    if (el.closest && el.closest(BLOCK)) return;
    if (hScroller(el)) return;
    sx = t.clientX;
    sy = t.clientY;
    st = Date.now();
    track = true;
  }, { passive: true });

  document.addEventListener('touchcancel', () => {
    track = false;
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (!track) return;
    track = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    if (Date.now() - st > 650) return;
    if (Math.abs(dx) < 72) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.8) return;
    const i = curTab();
    if (i < 0) return;
    const j = i + (dx < 0 ? 1 : -1);
    if (j < 0 || j >= TABS.length) return;
    const b = tabBtn(TABS[j]);
    if (b) b.click();
  }, { passive: true });
})();
/* fin de mobile.js */