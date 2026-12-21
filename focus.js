/* ==========================================================================
   Just do - focus.js (v1.8.0) : les outils du Pomodoro
   1. Ambiance : pluie, vagues ou bruit brun pendant le focus. Sons
      fabriqués par le code (aucun fichier, marchent hors ligne), coupés en
      douceur à la pause. Un toucher sur le bouton passe à la suivante et
      en fait écouter 2 secondes.
   2. Mode moine : pendant le focus, l'écran reste allumé et chaque sortie
      de l'app est comptée. Zéro sortie = « Focus parfait » (compteur).
      Facultatif : qui verrouille son téléphone pour travailler ne le met pas.
   Rien n'est envoyé sur internet.
   ========================================================================== */
(function () {
  'use strict';

  const KAMB = 'justdo-ambiance';
  const KMON = 'justdo-moine';
  const KRUN = 'justdo-moine-run';
  const KPERF = 'justdo-focus-parfait';
  const ORDER = ['', 'pluie', 'vagues', 'brun'];

  const en = () => (localStorage.getItem('justdo-lang') || 'fr') === 'en';
  const t = (fr, e) => (en() ? e : fr);
  const get = (k, d) => {
    try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }
    catch (e) { return d; }
  };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* plein */ } };
  const vib = (n) => { try { if (navigator.vibrate) navigator.vibrate(n); } catch (e) { /* */ } };
  const pomo = () => (window.JustDoPomo ? window.JustDoPomo.get() : { run: false, mode: 'focus' });
  const focusOn = () => { const p = pomo(); return p.run && p.mode === 'focus'; };

  const NAMES = {
    '': () => t('Aucune', 'None'),
    pluie: () => t('Pluie', 'Rain'),
    vagues: () => t('Vagues', 'Waves'),
    brun: () => t('Bruit brun', 'Brown noise')
  };

  /* ===================== 1. Ambiance ===================== */
  let ctx = null, bus = null, src = null, lfo = null, cur = '', stopT = 0;
  const bufs = {};

  function audio() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    if (!ctx || ctx.state === 'closed') {
      ctx = new C();
      bus = ctx.createGain();
      bus.gain.value = 0;
      bus.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(() => {});
    return ctx;
  }

  /* 8 s de bruit, raccord en fondu : la boucle ne s'entend pas */
  function noise(kind) {
    if (bufs[kind]) return bufs[kind];
    const c = ctx, sr = c.sampleRate, len = sr * 8, X = Math.floor(sr * 0.5);
    const b = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const raw = new Float32Array(len + X);
      let l = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len + X; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'brun' || kind === 'vagues') {
          l = (l + 0.02 * w) / 1.02;
          raw[i] = l * 3.2;
        } else {
          /* bruit rose (Paul Kellet) pour la pluie */
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
          b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
          b6 = w * 0.115926;
        }
      }
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = raw[i];
      for (let i = 0; i < X; i++) {
        const k = i / X;
        d[i] = raw[i] * k + raw[len + i] * (1 - k);
      }
    }
    bufs[kind] = b;
    return b;
  }

  function startAmb(kind, preview) {
    if (!kind) { stopAmb(); return; }
    const c = audio();
    if (!c) return;
    clearTimeout(stopT);
    if (cur !== kind || !src) {
      killSrc();
      cur = kind;
      src = c.createBufferSource();
      src.buffer = noise(kind);
      src.loop = true;
      let node = src;
      if (kind === 'pluie') {
        const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 450;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
        node.connect(hp); hp.connect(lp); node = lp;
      } else if (kind === 'vagues') {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
        const g = c.createGain(); g.gain.value = 0.55;
        lfo = c.createOscillator(); lfo.frequency.value = 0.085;
        const depth = c.createGain(); depth.gain.value = 0.42;
        lfo.connect(depth); depth.connect(g.gain); lfo.start();
        node.connect(lp); lp.connect(g); node = g;
      } else {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
        node.connect(lp); node = lp;
      }
      node.connect(bus);
      src.start();
    }
    const now = c.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(kind === 'pluie' ? 0.32 : 0.42, now + 1.2);
    if (preview) stopT = setTimeout(() => { if (!focusOn()) stopAmb(); }, 2200);
  }
  function killSrc() {
    try { if (src) src.stop(); } catch (e) { /* */ }
    try { if (lfo) lfo.stop(); } catch (e) { /* */ }
    src = null; lfo = null;
  }
  function stopAmb() {
    clearTimeout(stopT);
    if (!ctx || !src) return;
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(0, now + 0.9);
    stopT = setTimeout(() => { killSrc(); cur = ''; }, 1000);
  }
  function syncAmb() {
    const k = get(KAMB, '');
    if (k && focusOn()) startAmb(k); else stopAmb();
  }

  /* ===================== 2. Mode moine ===================== */
  let lock = null;
  async function wake(on) {
    try {
      if (on && 'wakeLock' in navigator && !document.hidden) {
        if (!lock) {
          lock = await navigator.wakeLock.request('screen');
          lock.addEventListener('release', () => { lock = null; });
        }
      } else if (!on && lock) {
        const l = lock; lock = null; await l.release();
      }
    } catch (e) { lock = null; }
  }
  const moine = () => !!get(KMON, false);
  const run = () => get(KRUN, null);

  function syncMoine() {
    if (moine() && focusOn()) {
      const p = pomo();
      const r = run();
      if (!r || r.endAt !== p.endAt) {
        /* nouveau focus, ou reprise après pause (même focus : on garde le compte) */
        set(KRUN, { out: r && r.open ? r.out : 0, endAt: p.endAt, open: true });
      }
      wake(true);
    } else {
      wake(false);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!moine()) return;
    const r = run();
    if (document.hidden) {
      if (focusOn() && r && r.open) { r.out = (r.out || 0) + 1; set(KRUN, r); }
      return;
    }
    if (focusOn() && r && r.open && r.out) {
      toast(t('Sortie n° ', 'Exit #') + r.out + t(' : ton focus continue. Reste ici.',
        ': your focus goes on. Stay here.'));
      vib([20, 60, 20]);
      paintOut();
    }
    if (focusOn()) wake(true);
  });

  function finish(d) {
    if (!d.wasFocus || !moine()) { set(KRUN, null); return; }
    const r = run();
    set(KRUN, null);
    wake(false);
    if (d.silent || !r || !r.open) return;
    if (!r.out) {
      const n = (get(KPERF, 0) | 0) + 1;
      set(KPERF, n);
      window.JustDoAfter(() => celebrate(n), 1700);
    } else {
      toast(t('Focus terminé avec ', 'Focus done with ') + r.out +
        (r.out > 1 ? t(' sorties', ' exits') : t(' sortie', ' exit')) +
        t('. Vise zéro la prochaine fois.', '. Aim for zero next time.'));
    }
  }

  /* ===================== Interface ===================== */
  const ICO = {
    amb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 11v2"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/>' +
      '<path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>'
  };

  function paintOut() {
    const el = document.querySelector('#pomo-view .fx-out');
    if (!el) return;
    const r = run();
    const n = r && r.open ? r.out || 0 : 0;
    el.hidden = !(moine() && (focusOn() || n));
    el.classList.toggle('bad', n > 0);
    el.textContent = n
      ? n + (n > 1 ? t(' sorties', ' exits') : t(' sortie', ' exit'))
      : t('0 sortie', '0 exits');
  }

  function decorate(root) {
    const card = root.querySelector('.pomo-card');
    if (!card || card.querySelector('.fx-row')) return;
    const amb = get(KAMB, '');
    const mo = moine();
    const row = document.createElement('div');
    row.className = 'fx-row';
    row.innerHTML =
      '<button type="button" class="fx-pill' + (amb ? ' on' : '') + '" data-fx="amb" ' +
      'aria-label="' + t('Ambiance sonore', 'Ambient sound') + '">' + ICO.amb +
      '<span>' + (amb ? NAMES[amb]() : t('Ambiance', 'Ambience')) + '</span></button>' +
      '<button type="button" class="fx-pill' + (mo ? ' on' : '') + '" data-fx="moine" ' +
      'aria-pressed="' + mo + '">' + ICO.lock + '<span>' + t('Mode moine', 'Monk mode') +
      '</span></button>' +
      '<span class="fx-out" hidden></span>';
    const cur = card.querySelector('.pomo-cur');
    card.insertBefore(row, cur || null);
    row.onclick = (e) => {
      const b = e.target.closest('[data-fx]');
      if (!b) return;
      if (b.getAttribute('data-fx') === 'amb') {
        const k = ORDER[(ORDER.indexOf(get(KAMB, '')) + 1) % ORDER.length];
        set(KAMB, k);
        b.classList.toggle('on', !!k);
        b.querySelector('span').textContent = k ? NAMES[k]() : t('Ambiance', 'Ambience');
        if (k) startAmb(k, !focusOn()); else stopAmb();
        vib(6);
      } else {
        const on = !moine();
        set(KMON, on);
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
        if (on) {
          toast(t('Mode moine : pendant le focus, l\'écran reste allumé et chaque sortie ' +
            'de l\'app compte. Zéro sortie = focus parfait.', 'Monk mode: during focus the ' +
            'screen stays on and every exit counts. Zero exits = perfect focus.'), 5200);
        }
        syncMoine();
        paintOut();
        vib(8);
      }
    };
    paintOut();
  }

  let toastEl = null, toastT = 0;
  function toast(msg, ms) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'fx-toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), ms || 3600);
  }

  function celebrate(n) {
    const el = document.createElement('div');
    el.className = 'fx-perfect';
    el.setAttribute('role', 'status');
    el.innerHTML = '<div class="fx-perfect-in"><span class="fx-perfect-ico">' + ICO.lock +
      '</span><b>' + t('Focus parfait', 'Perfect focus') + '</b><small>' +
      t('Zéro sortie. ', 'Zero exits. ') + (n > 1 ? n + t('e focus parfait.', ' perfect focus sessions.')
        : t('Ton premier.', 'Your first one.')) + '</small></div>';
    document.body.appendChild(el);
    vib([30, 60, 30, 60, 60]);
    requestAnimationFrame(() => el.classList.add('show'));
    const close = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); };
    el.onclick = close;
    setTimeout(close, 3200);
  }

  document.addEventListener('justdo:pomo', (e) => {
    const d = e.detail || {};
    syncAmb();
    if (d.type === 'done') finish(d);
    else if (d.type === 'reset' || d.type === 'mode') { set(KRUN, null); wake(false); }
    syncMoine();
    paintOut();
  });

  /* Une fête à la fois : attendre que la fête de la série (serie.js, qui
     démarre 1,25 s après un pomodoro) et les autres écrans pleins soient
     partis avant d'en montrer un autre */
  window.JustDoAfter = function (fn, first) {
    const t0 = Date.now();
    const busy = () => !!(document.getElementById('fete-ov') ||
      document.querySelector('.fx-perfect') ||
      Date.now() - (window.__jdFeteAt || 0) < 500);
    setTimeout(function tick() {
      if (busy() && Date.now() - t0 < 20000) setTimeout(tick, 350);
      else fn();
    }, first || 0);
  };

  window.JustDoFocus = {
    decorate: decorate,
    perfect: () => get(KPERF, 0) | 0
  };

  /* le Pomodoro a pu s'afficher avant ce fichier */
  const pv = document.getElementById('pomo-view');
  if (pv) decorate(pv);
  if (focusOn()) { syncMoine(); }
})();
