/* ==========================================================================
   Just do - raccourcis.js (v1.11.0)
   1. Appui long sur l'icône de l'app (Android, ordinateur) : « Lancer un
      focus », « Noter ma journée », « Ajouter une tâche », « Ma journée ».
      Ce sont des adresses index.html?a=... (manifest.json) traitées ici.
   2. Clavier (ordinateur) : 1 à 4 = onglets, Espace = démarrer / mettre en
      pause le focus, N = noter, T = tâche, P = Planifier, ? = l'aide.
   3. Pastille sur l'icône (appli installée, si le téléphone le permet) :
      « 1 » tant que la journée n'est pas gagnée. Elle s'efface à la
      première action du jour.
   ========================================================================== */
(function () {
  'use strict';

  const en = () => (localStorage.getItem('justdo-lang') || 'fr') === 'en';
  const t = (fr, e) => (en() ? e : fr);
  const appOn = () => {
    const a = document.getElementById('app');
    return !!a && !a.classList.contains('hidden');
  };
  const view = (v) => { try { if (typeof setView === 'function') setView(v); } catch (e) { /* */ } };
  const tab = (g) => { try { if (typeof goTab === 'function') goTab(g); } catch (e) { /* */ } };

  /* ---------- Actions ---------- */
  function noter() {
    const A = window.justdoApp;
    if (!A) return;
    const list = A.trackers();
    const v = list.find((k) => !A.today(k)) || list[0];
    A.quickLog(v);
  }
  function focus() {
    tab('pomo');
    setTimeout(() => {
      const p = window.JustDoPomo && window.JustDoPomo.get();
      if (p && !p.run) window.JustDoPomo.toggle();
    }, 380);
  }
  function tache() {
    view('plan');
    setTimeout(() => { if (window.JustDoPlan && window.JustDoPlan.addTask) window.JustDoPlan.addTask(); }, 320);
  }
  const ACTIONS = {
    focus: focus,
    noter: noter,
    tache: tache,
    jour: () => view('plan'),
    progres: () => tab('prog')
  };

  function fromUrl() {
    let a = '';
    try { a = new URLSearchParams(location.search).get('a') || ''; } catch (e) { return; }
    if (!a) return;
    try {
      const u = new URL(location.href);
      u.searchParams.delete('a');
      history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
    } catch (e) { /* */ }
    if (!ACTIONS[a]) return;
    /* l'app doit être lancée (langue choisie) ; on attend la fin du démarrage */
    let n = 0;
    (function wait() {
      if (appOn()) { setTimeout(ACTIONS[a], 450); return; }
      if (++n < 40) setTimeout(wait, 150);
    })();
  }

  /* ---------- Clavier ---------- */
  const TABS = ['home', 'habit', 'pomo', 'prog'];
  function onKey(e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const tg = e.target;
    if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return;
    /* une fenetre est ouverte : la page derriere ne bouge pas ;
       mode minimal : une seule page, donc pas de raccourcis */
    if (!appOn() || document.querySelector('dialog[open], .voeu-ov, html.mn-on')) return;
    const k = e.key;
    if (k >= '1' && k <= '4') { tab(TABS[Number(k) - 1]); e.preventDefault(); return; }
    if (k === ' ' || k === 'Spacebar') {
      const pv = document.getElementById('pomo-view');
      if (pv && !pv.classList.contains('hidden') && window.JustDoPomo &&
        (!tg || tg === document.body || !tg.closest('button,a'))) {
        e.preventDefault();
        window.JustDoPomo.toggle();
      }
      return;
    }
    const low = k.toLowerCase();
    if (low === 'n') { e.preventDefault(); noter(); }
    else if (low === 't') { e.preventDefault(); tache(); }
    else if (low === 'p') { e.preventDefault(); view('plan'); }
    else if (low === 'f') { e.preventDefault(); tab('pomo'); }
    else if (k === '?') { e.preventDefault(); help(); }
  }

  function help() {
    const rows = [
      ['1 – 4', t('Aujourd\'hui, Suivi, Focus, Progrès', 'Today, Tracking, Focus, Progress')],
      [t('Espace', 'Space'), t('Démarrer / pause du focus', 'Start / pause focus')],
      ['N', t('Noter ma journée', 'Log my day')],
      ['T', t('Ajouter une tâche', 'Add a task')],
      ['P', t('Planifier', 'Plan')],
      ['F', 'Focus'],
      ['?', t('Cette aide', 'This help')]
    ];
    const dlg = document.createElement('dialog');
    dlg.className = 'pl-dlg rc-dlg';
    dlg.innerHTML = '<form method="dialog" class="dlg-in"><div class="dlg-head"><h3>' +
      t('Raccourcis clavier', 'Keyboard shortcuts') + '</h3></div><dl class="rc-list">' +
      rows.map((r) => '<dt><kbd>' + r[0] + '</kbd></dt><dd>' + r[1] + '</dd>').join('') +
      '</dl><p class="rc-tip">' + t('Sur téléphone : appui long sur l\'icône de Just do pour ' +
        'lancer un focus ou noter ta journée en un geste.', 'On your phone: long-press the ' +
        'Just do icon to start a focus or log your day in one move.') + '</p>' +
      '<div class="dlg-actions"><span class="sp"></span><button class="primary" value="ok">' +
      t('Compris', 'Got it') + '</button></div></form>';
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 50));
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.showModal();
  }

  /* ---------- Pastille sur l'icône ---------- */
  function badge() {
    if (!('setAppBadge' in navigator)) return;
    let r = null;
    try { r = window.JustDoSerie && window.JustDoSerie.get(); } catch (e) { /* */ }
    if (!r) return;
    const p = (!r.todayOn && r.count > 0) ? navigator.setAppBadge(1) : navigator.clearAppBadge();
    if (p && p.catch) p.catch(() => {});
  }

  document.addEventListener('keydown', onKey);
  document.addEventListener('justdo:action', () => setTimeout(badge, 50));
  document.addEventListener('justdo:entry', () => setTimeout(badge, 50));
  document.addEventListener('visibilitychange', () => { if (document.hidden) badge(); });
  const go = () => { fromUrl(); setTimeout(badge, 2000); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(go, 0));
  else setTimeout(go, 0);

  window.JustDoRaccourcis = { help: help, run: (a) => ACTIONS[a] && ACTIONS[a]() };
})();
