'use strict';

/* ==========================================================================
   Just do - Mesure (GoatCounter, sans cookie)
   Quelques etapes anonymes pour savoir ce qui retient vraiment les gens.
   Aucun contenu n'est envoye (jamais le voeu, jamais les donnees) : juste
   le nom de l'etape, compte comme un evenement. Les etapes « une fois »
   ne partent qu'une seule fois par appareil.
   ========================================================================== */
(function () {
  const K_ONCE = 'justdo-ev';

  function send(name) {
    const gc = window.goatcounter;
    if (!gc || typeof gc.count !== 'function') return false;
    try {
      gc.count({ path: 'ev-' + name, title: name, event: true });
      return true;
    } catch (e) { return false; }
  }

  /* goatcounter charge en asynchrone : petite file d'attente */
  const queue = [];
  let timer = 0;
  function flush() {
    timer = 0;
    while (queue.length && send(queue[0])) queue.shift();
    if (queue.length && !timer) timer = setTimeout(flush, 3000);
  }

  /* once : true = une fois par appareil ; une chaine = une fois par cle */
  function track(name, once) {
    if (!name) return;
    if (once) {
      const ok = once === true ? name : String(once);
      let seen = {};
      try { seen = JSON.parse(localStorage.getItem(K_ONCE) || '{}') || {}; } catch (e) { seen = {}; }
      if (seen[ok]) return;
      seen[ok] = 1;
      try { localStorage.setItem(K_ONCE, JSON.stringify(seen)); } catch (e) { /* plein */ }
    }
    queue.push(name);
    flush();
  }
  window.jdTrack = track;

  /* Etapes cles, une fois par appareil */
  document.addEventListener('justdo:voeu', () => track('voeu-ecrit', true));
  document.addEventListener('justdo:action', (e) => {
    const k = e.detail && e.detail.kind;
    if (k === 'pomo') track('premier-pomodoro', true);
    if (k === 'plan') track('premiere-tache-cochee', true);
  });
  document.addEventListener('justdo:entry', () => track('premiere-saisie', true));

  /* paliers de serie et jokers, verifies au lancement et apres une action */
  function milestones() {
    const S = window.JustDoSerie;
    if (!S) return;
    let r = null;
    try { r = S.get(); } catch (e) { return; }
    [3, 7, 30, 100].forEach((n) => { if (r.count >= n) track('serie-' + n, true); });
    if (r.yesterday === 'j') {
      const d = new Date();
      track('joker-utilise', 'joker-' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate());
    }
  }
  document.addEventListener('justdo:action', () => setTimeout(milestones, 100));
  document.addEventListener('justdo:entry', () => setTimeout(milestones, 100));
  window.addEventListener('load', () => setTimeout(milestones, 4000));

  /* retour au 2e, 7e et 30e jour d'ouverture */
  window.addEventListener('load', () => setTimeout(() => {
    try {
      const v = JSON.parse(localStorage.getItem('justdo-visits') || 'null');
      if (v && typeof v.count === 'number') {
        [2, 7, 30].forEach((n) => { if (v.count >= n) track('visite-jour-' + n, true); });
      }
    } catch (e) { /* ignore */ }
  }, 4500));
})();
