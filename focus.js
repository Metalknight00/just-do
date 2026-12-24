/* ==========================================================================
   Just do - focus.js (v1.11.0) : les outils du Pomodoro
   1. Ambiance : de vrais enregistrements (pluie, vagues, riviere, foret,
      feu, cafe ; licence CC0, sources dans sons/SOURCES.txt), telecharges a
      la premiere ecoute, puis disponibles hors ligne (sw.js). Les bruits
      blanc et brun sont fabriques ici, sans rien telecharger ; ils
      remplacent le « bruit de fond » des reglages d'avant la v1.11.0.
   2. Mode moine : pendant le focus, l'écran reste allumé et chaque sortie
      de l'app est comptée. Zéro sortie = « Focus parfait » (compteur).
      Facultatif : qui verrouille son téléphone pour travailler ne le met pas.
   Rien n'est envoyé sur internet.
   ========================================================================== */
(function () {
  'use strict';

  const KAMB = 'justdo-ambiance';
  const KVOL = 'justdo-ambiance-vol';
  const KMON = 'justdo-moine';
  const KRUN = 'justdo-moine-run';
  const KPERF = 'justdo-focus-parfait';

  const en = () => (localStorage.getItem('justdo-lang') || 'fr') === 'en';
  const t = (fr, e) => (en() ? e : fr);
  const get = (k, d) => {
    try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }
    catch (e) { return d; }
  };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* plein */ } };
  /* store (app.js) : la meme chose, avec l'envoi vers le Cloud */
  const save = (k, v) => { if (typeof store === 'object' && store && store.set) store.set(k, v); else set(k, v); };
  const vib = (n) => { try { if (navigator.vibrate) navigator.vibrate(n); } catch (e) { /* */ } };
  const pomo = () => (window.JustDoPomo ? window.JustDoPomo.get() : { run: false, mode: 'focus' });
  const focusOn = () => { const p = pomo(); return p.run && p.mode === 'focus'; };

  /* ===================== 1. Ambiance =====================
     Chaque son = un fichier de 90 s, avec 3 s de fondu deja faites au debut
     et a la fin. Deux lecteurs se relaient : le second demarre quand le
     premier entre dans son fondu, donc la boucle ne s'entend pas. De vrais
     lecteurs <audio> : le son continue ecran verrouille.
     gen : fabrique ici, tout de suite et sans internet. */
  const XF = 3;
  const P = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const SONS = {
    pluie: { fr: 'Pluie', en: 'Rain', c: '#7ea6ff',
      i: '<path d="M7 14a4.2 4.2 0 0 1 .3-8.4 5.3 5.3 0 0 1 10 1.6A3.5 3.5 0 0 1 17.5 14"/><path d="M8.5 17l-1 3M12.5 16l-1.4 4.4M16.5 17l-1 3"/>' },
    vagues: { fr: 'Vagues', en: 'Waves', c: '#4cc3e8',
      i: '<path d="M2 8c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M2 13c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2M2 18c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 5-2"/>' },
    riviere: { fr: 'Rivière', en: 'River', c: '#4fd1a1',
      i: '<path d="M9 3c-3 3 3 5 0 9s2 6-1 9M16 3c-3 3 3 5 0 9s2 6-1 9"/>' },
    foret: { fr: 'Forêt', en: 'Forest', c: '#7fd06a',
      i: '<path d="M12 3l5 6h-2.5l4 5H15l3.5 4.5h-13L9 14H5.5l4-5H7z"/><path d="M12 18.5V22"/>' },
    feu: { fr: 'Feu de bois', en: 'Fireplace', c: '#ff9a4d',
      i: '<path d="M12 21c3.9 0 6.5-2.5 6.5-6.2 0-3.3-2.2-5.3-3.5-6.9-.3 1.5-1 2.6-2.1 3.2.2-3.3-1.2-6.2-4.1-8 .2 3-1.4 4.8-2.5 6.5-.8 1.3-.8 3-.8 5.2C5.5 18.5 8.1 21 12 21z"/>' },
    cafe: { fr: 'Café', en: 'Café', c: '#e0b07a',
      i: '<path d="M4 10h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 11.5h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5c-1 1.2 1 2 0 3.5M12.5 3.5c-1 1.2 1 2 0 3.5"/>' },
    brun: { fr: 'Bruit brun', en: 'Brown noise', c: '#b99cff', gen: 1,
      i: '<path d="M3 12h1.5M7 8v8M10.5 5v14M14 8.5v7M17.5 6.5v11M21 12h-.5"/>' },
    blanc: { fr: 'Bruit blanc', en: 'White noise', c: '#d5dbe6', gen: 1,
      i: '<path d="M4 9v6M7.2 6v12M10.4 9.5v5M13.6 5v14M16.8 8v8M20 10v4"/>' }
  };
  const ORDER = Object.keys(SONS);
  const nameOf = (k) => (SONS[k] ? t(SONS[k].fr, SONS[k].en) : t('Ambiance', 'Ambience'));
  /* rien choisi ici : le bruit de fond des anciens reglages continue */
  const avant = () => {
    const s = get('justdo-pomo-settings', null) || {};
    return { k: s.noise === 'white' ? 'blanc' : s.noise === 'brown' ? 'brun' : '',
      vol: Math.min(100, Math.max(10, Math.round((Number(s.noiseVol) || 40) / 4) * 10)) };
  };
  const choix = () => {
    const k = get(KAMB, null);
    return k === null ? avant().k : SONS[k] ? k : '';
  };
  const volume = () => {
    const v = Number(get(KVOL, null));
    if (v >= 5 && v <= 100) return v;
    return get(KAMB, null) === null && avant().k ? avant().vol : 100;
  };
  const niveau = () => Math.pow(volume() / 100, 2);
  /* sur iPhone, seul le bouton du telephone regle le volume */
  const canVol = (() => { try { const a = new Audio(); a.volume = .5; return a.volume === .5; } catch (e) { return false; } })();

  /* un silence tres court : l'iPhone n'autorise un lecteur que s'il a deja
     joue pendant un toucher */
  const MUET = 'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YRAAAACAgICAgICAgICAgICAgICA';
  const urls = {};
  let els = null, now = 0, cur = '', want = '', fadeT = 0, listen = false, halted = false;

  function players() {
    if (els) return els;
    els = [new Audio(), new Audio()];
    els.forEach((el, i) => {
      el.preload = 'auto';
      el.addEventListener('timeupdate', () => {
        if (i === now && cur && el.duration > XF * 2 && el.currentTime >= el.duration - XF) relay(i);
      });
      /* secours : si le relais n'a pas pu se faire, le meme lecteur repart */
      el.addEventListener('ended', () => { if (i === now && cur) relay(i, true); });
    });
    return els;
  }
  function relay(i, late) {
    const nx = els[1 - i];
    now = 1 - i;
    nx.volume = els[i].volume;
    nx.currentTime = 0;
    nx.play().catch(() => {
      if (!cur) return;
      now = i;
      if (late) { els[i].currentTime = 0; els[i].play().catch(() => {}); }
    });
  }
  function unlock() {
    players().forEach((el) => {
      if (el.dataset.ok) return;
      el.dataset.ok = '1';
      el.src = MUET;
      el.play().catch(() => { delete el.dataset.ok; });
    });
  }
  /* 20 s de bruit blanc ou brun en WAV, avec les memes fondus que les
     fichiers : a puissance egale, le relais ne s'entend pas */
  function noise(brown) {
    const rate = 44100, len = rate * 20, xf = rate * XF;
    const x = new Float32Array(len);
    let last = 0, sum = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      x[i] = brown ? (last = (last + .02 * w) / 1.02) : w;
      sum += x[i] * x[i];
    }
    const g = .0432 / Math.sqrt(sum / len) * 32767;
    const dv = new DataView(new ArrayBuffer(44 + len * 2));
    const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); dv.setUint32(4, 36 + len * 2, true); str(8, 'WAVEfmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true);
    dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    str(36, 'data'); dv.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) {
      const e = Math.min(i, len - 1 - i);
      const f = e < xf ? Math.sin(e / xf * Math.PI / 2) : 1;
      dv.setInt16(44 + i * 2, Math.max(-32767, Math.min(32767, x[i] * g * f)), true);
    }
    return URL.createObjectURL(new Blob([dv.buffer], { type: 'audio/wav' }));
  }
  function load(k) {
    if (!urls[k] && SONS[k].gen) urls[k] = noise(k === 'brun');
    if (urls[k]) return Promise.resolve(urls[k]);
    return fetch('sons/' + k + '.mp3').then((r) => {
      if (!r.ok) throw new Error('son');
      return r.blob();
    }).then((b) => (urls[k] = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' }))));
  }
  /* fondu de volume (sans effet sur iPhone, ou seul le bouton du telephone
     regle le volume : le fondu du fichier suffit) */
  function fade(to, ms, done) {
    clearInterval(fadeT);
    const from = els[now].volume, t0 = Date.now();
    fadeT = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / ms);
      els.forEach((el) => { el.volume = from + (to - from) * k; });
      if (k === 1) { clearInterval(fadeT); if (done) done(); }
    }, 40);
  }
  function startAmb(k) {
    if (!SONS[k]) { stopAmb(); return Promise.resolve(false); }
    players();
    want = k;
    halted = false;
    if (cur === k && !els[now].paused) { fade(niveau(), 400); return Promise.resolve(true); }
    return load(k).then((u) => {
      if (want !== k) return false;            /* un autre choix, ou un arret, entre-temps */
      clearInterval(fadeT);
      els.forEach((el) => { el.pause(); el.src = u; el.volume = 0; });
      cur = k;
      now = 0;
      return els[0].play().then(() => { fade(niveau(), 900); media(k); return true; });
    }).catch((e) => {
      if (want !== k) return false;
      cur = '';
      els.forEach((el) => el.pause());
      if (e && e.name === 'NotAllowedError') {
        /* page rechargee en plein focus : le son repart au premier toucher */
        document.addEventListener('pointerup', () => { unlock(); syncAmb(); }, { once: true });
      } else if (e && e.name !== 'AbortError') {
        toast(t('Pas de connexion : ce son se télécharge la première fois, puis il marche partout.',
          'No connection: this sound downloads the first time, then works anywhere.'));
      }
      return false;
    });
  }
  function stopAmb() {
    want = '';
    if (!els || !cur) return;
    cur = '';
    fade(0, 700, () => { if (!cur) els.forEach((el) => el.pause()); });
    media('');
  }
  function syncAmb() {
    const k = choix();
    if (k && focusOn()) { if (!halted) startAmb(k); } else if (!listen) { halted = false; stopAmb(); }
  }
  /* ecran verrouille : le nom du son, et pause / lecture */
  function media(k) {
    const ms = navigator.mediaSession;
    if (!ms || !window.MediaMetadata) return;
    try {
      ms.metadata = k ? new MediaMetadata({ title: nameOf(k), artist: 'Just do',
        artwork: [{ src: 'logo-square.png', sizes: '512x512', type: 'image/png' }] }) : null;
      ms.setActionHandler('pause', k ? () => { halted = true; els.forEach((el) => el.pause()); } : null);
      ms.setActionHandler('play', k ? () => { halted = false; els[now].play().catch(() => {}); } : null);
    } catch (e) { /* non supporte */ }
  }
  /* un appel a pu couper le son : il reprend au retour dans l'app */
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && cur && !halted && els[now].paused) els[now].play().catch(() => {});
  });

  /* Fenetre de choix : toucher un son l'ecoute et le choisit */
  function picker(onPick) {
    const dlg = document.createElement('dialog');
    dlg.className = 'amb-dlg';
    const opt = (k) => '<button type="button" role="radio" class="amb-o" data-k="' + k + '"' +
      (k ? ' style="--c:' + SONS[k].c + '"' : '') + '>' +
      P(k ? SONS[k].i : '<circle cx="12" cy="12" r="8"/><path d="M6.5 6.5l11 11"/>') +
      '<span>' + (k ? nameOf(k) : t('Aucune', 'None')) + '</span>' +
      '<i class="amb-eq" aria-hidden="true"><b></b><b></b><b></b></i></button>';
    dlg.innerHTML = '<div class="dlg-in"><div class="dlg-head"><h3>' + t('Ambiance', 'Ambience') +
      '</h3></div><div class="amb-g" role="radiogroup" aria-label="' + t('Ambiance sonore', 'Ambient sound') + '">' +
      [''].concat(ORDER).map(opt).join('') + '</div><p class="amb-p">' +
      t('Touche pour écouter. Le son démarre avec ton focus et s\'arrête à la pause.',
        'Tap to listen. The sound starts with your focus and stops at the break.') + '</p>' +
      (canVol ? '<label class="amb-v"><span>' + t('Volume', 'Volume') + '</span>' +
        '<input type="range" class="ps-range" min="5" max="100" step="5" value="' + volume() + '"></label>' : '') +
      '<div class="dlg-actions"><span class="sp"></span><button type="button" class="primary" data-x>OK</button></div></div>';
    const rg = dlg.querySelector('.amb-v input');
    if (rg) rg.oninput = () => { set(KVOL, Number(rg.value)); if (els && cur) fade(niveau(), 120); };
    const paint = (busy) => {
      dlg.querySelectorAll('.amb-o').forEach((b) => {
        const on = b.dataset.k === choix();
        b.classList.toggle('on', on);
        b.classList.toggle('busy', on && !!busy);
        b.classList.toggle('play', on && !busy && !!cur && cur === b.dataset.k);
        b.setAttribute('aria-checked', on);
      });
      if (rg) rg.closest('.amb-v').classList.toggle('off', !choix());
    };
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg || e.target.closest('[data-x]')) { dlg.close(); return; }
      const b = e.target.closest('.amb-o');
      if (!b) return;
      const k = b.dataset.k;
      if (get(KVOL, null) === null) set(KVOL, volume());
      set(KAMB, k);
      vib(6);
      unlock();
      if (k) {
        paint(cur !== k);
        startAmb(k).then(() => { if (want === k || !want) paint(false); });
      } else { stopAmb(); paint(false); }
      onPick(k);
    });
    dlg.addEventListener('close', () => {
      listen = false;
      syncAmb();
      setTimeout(() => dlg.remove(), 50);
    });
    document.body.appendChild(dlg);
    listen = true;
    paint(false);
    dlg.showModal();
    dlg.querySelector('.amb-o.on').focus();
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
      save(KPERF, n);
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
    const amb = choix();
    const mo = moine();
    const row = document.createElement('div');
    row.className = 'fx-row';
    row.innerHTML =
      '<button type="button" class="fx-pill' + (amb ? ' on' : '') + '" data-fx="amb" ' +
      'aria-label="' + t('Ambiance sonore', 'Ambient sound') + '">' + ICO.amb +
      '<span>' + nameOf(amb) + '</span></button>' +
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
        picker((k) => {
          b.classList.toggle('on', !!k);
          b.querySelector('span').textContent = nameOf(k);
        });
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

  const toast = (msg, ms) => window.jdToast(msg, '', null, ms || 3600);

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
    if (choix() && focusOn()) unlock();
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
      document.querySelector('.fx-perfect, .voeu-toast.show, .sc-pop') ||
      Date.now() - (window.__jdFeteAt || 0) < 500);
    setTimeout(function tick() {
      if (busy() && Date.now() - t0 < 20000) setTimeout(tick, 350);
      else fn();
    }, first || 0);
  };

  window.JustDoFocus = {
    decorate: decorate,
    pick: (fn) => picker(fn || (() => {})),
    ambName: () => (choix() ? nameOf(choix()) : t('Aucune', 'None')),
    perfect: () => get(KPERF, 0) | 0
  };

  /* le Pomodoro a pu s'afficher avant ce fichier */
  const pv = document.getElementById('pomo-view');
  if (pv && !pv.classList.contains('hidden') && window.pomoReload) window.pomoReload();
  if (focusOn()) { syncMoine(); syncAmb(); }
})();
