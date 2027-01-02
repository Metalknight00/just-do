'use strict';

/* ==========================================================================
   Just do - Premier lancement (nouveaux utilisateurs seulement)
   D'abord un choix : simple (le mode minimal, minimal.js, pret tout de
   suite) ou complet. Complet : 3 etapes, une minute : 1. le voeu  2. un
   premier objectif  3. une premiere action, faite tout de suite (premiere
   victoire).
   Un utilisateur qui a deja des donnees, ou qui a deja ouvert l'app
   un autre jour, ne le voit jamais.
   ========================================================================== */
(function () {
  const K = 'justdo-depart';   /* { done, goal, choix : 1 tant qu'on n'a pas dit simple ou complet } */

  const TX = {
    fr: {
      modeT: 'Comment veux-tu commencer ?', modeS: 'Tu pourras changer quand tu veux, dans Paramètres.',
      mode: {
        peu: ['Simple', 'Une seule chose par jour. Prêt tout de suite.'],
        tout: ['Complet', 'Planning, cartes de révision, habitudes… 3\u00a0questions pour démarrer.']
      },
      step: 'Étape {n} sur 3',
      goalT: 'Par quoi tu commences ?',
      goalS: 'Choisis UNE chose. Le reste viendra.',
      goals: {
        prod: ['Travailler / réviser', 'Des heures de vrai travail, sans téléphone'],
        sleep: ['Mieux dormir', 'Des nuits de 7 à 9 h, à heure fixe'],
        gym: ['Bouger', 'Des séances régulières'],
        plan: ['Organiser mes journées', 'Mon emploi du temps, du réveil au coucher']
      },
      actT: 'Ta première victoire, maintenant',
      act: {
        prod: ['Lance ton premier focus', '5 minutes, une seule tâche. Après, tu vois si tu continues.', 'Lancer 5 minutes'],
        sleep: ['Note ta nuit dernière', 'Combien d\'heures as-tu dormi ?', 'Noter ma nuit'],
        gym: ['Note ta séance', 'Tu as bougé aujourd\'hui ? Note-le. Sinon, fais 10 pompes et reviens.', 'Noter ma séance'],
        plan: ['Prépare ta journée', 'Prends ton emploi du temps en photo, Just do construit ta journée autour.', 'Ouvrir Planifier']
      },
      later: 'Plus tard', skip: 'Passer'
    },
    en: {
      modeT: 'How do you want to start?', modeS: 'You can switch whenever you like, in Settings.',
      mode: {
        peu: ['Simple', 'Just one thing a day. Ready right away.'],
        tout: ['Full', 'Planner, flashcards, habits… 3\u00a0questions to get going.']
      },
      step: 'Step {n} of 3',
      goalT: 'Where do you start?',
      goalS: 'Pick ONE thing. The rest will follow.',
      goals: {
        prod: ['Work / study', 'Hours of real work, phone away'],
        sleep: ['Sleep better', '7 to 9 hour nights, at a fixed time'],
        gym: ['Move', 'Regular workouts'],
        plan: ['Organize my days', 'My schedule, from wake-up to bedtime']
      },
      actT: 'Your first win, right now',
      act: {
        prod: ['Start your first focus', '5 minutes, one single task. Then you decide if you keep going.', 'Start 5 minutes'],
        sleep: ['Log last night', 'How many hours did you sleep?', 'Log my night'],
        gym: ['Log your workout', 'Did you move today? Log it. If not, do 10 push-ups and come back.', 'Log my workout'],
        plan: ['Plan your day', 'Snap your timetable, Just do builds your day around it.', 'Open Plan']
      },
      later: 'Later', skip: 'Skip'
    }
  };
  const T = () => TX[localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr'];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const read = (k, d) => {
    try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; }
  };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* plein */ } };
  /* Pas de mesure d'audience sur ce site : rien n'est envoye */
  const track = () => {};

  /* Decide UNE fois, au chargement, avant que l'app compte la visite */
  function hasData() {
    const d = read('justdo-data', {}) || {};
    return Object.keys(d).some((t) => d[t] && typeof d[t] === 'object' && Object.keys(d[t]).length);
  }
  let pend = false;
  (function decide() {
    const s = read(K, null);
    /* appli fermee sans repondre, ou page rechargee : on redemande. Mais rien ne
       passe devant la semaine a deux de quelqu'un qui vient de rejoindre un ami */
    if (s && s.done) { pend = !!s.choix && !(window.JustDoAmis && window.JustDoAmis.arriving()); return; }
    const vis = read('justdo-visits', null);
    const veteran = (vis && typeof vis.count === 'number' && vis.count >= 1) || hasData() ||
      !!localStorage.getItem('justdo-voeu');
    write(K, veteran ? { done: true, goal: null, old: true } : { done: true, goal: null, choix: 1 });
    pend = !veteran;
  })();

  function finish(goal) {
    pend = false;
    write(K, { done: true, goal: goal || null });
    track('depart-fini');
  }

  const ICO = {
    prod: '<path d="M4 6h16v10H4zM2 19h20"/>',
    sleep: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
    gym: '<path d="M6.5 6.5l11 11M3 10l7-7M14 21l7-7M2 6l4-4M18 22l4-4"/>',
    plan: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M3 10h18M8 2v4M16 2v4"/>',
    peu: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    tout: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/>' +
      '<rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'
  };
  const svg = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';

  let ov = null;
  function overlay(html) {
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'dp-ov';
      ov.className = 'voeu-ov voeu-ask dp-ov';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      document.body.appendChild(ov);
      requestAnimationFrame(() => requestAnimationFrame(() => { if (ov) ov.classList.add('show'); }));
    }
    ov.innerHTML = html;
    return ov;
  }
  function closeOv() {
    if (!ov) return;
    const o = ov;
    ov = null;
    o.classList.remove('show');
    setTimeout(() => { if (o.parentNode) o.parentNode.removeChild(o); }, 400);
  }
  const dots = (n) => '<div class="dp-dots">' + [1, 2, 3].map((i) =>
    '<i class="' + (i <= n ? 'on' : '') + '"></i>').join('') + '</div>';

  /* Avant tout : simple ou complet ? */
  function stepMode(next) {
    const M = window.JustDoMinimal;
    if (!M) { next(); return; }
    const L = T();
    const o = overlay('<div class="voeu-card dp-card"><h3 class="voeu-q">' + esc(L.modeT) + '</h3><p class="voeu-sub">' + esc(L.modeS) +
      '</p><div class="mn-choix">' + Object.keys(L.mode).map((m) => '<button type="button" data-mode="' + m + '"><span class="dp-gi">' +
        svg(ICO[m]) + '</span><span><b>' + esc(L.mode[m][0]) + '</b><small>' + esc(L.mode[m][1]) + '</small></span></button>').join('') + '</div></div>');
    o.querySelector('[data-mode="peu"]').onclick = () => { finish(null); M.mets(true); closeOv(); };
    o.querySelector('[data-mode="tout"]').onclick = () => { write(K, { done: true, goal: null }); closeOv(); next(); };
  }

  /* Etape 2 : le premier objectif */
  function stepGoal() {
    const L = T();
    const o = overlay('<div class="voeu-card dp-card">' + dots(2) +
      '<div class="voeu-kicker">' + esc(L.step.replace('{n}', 2)) + '</div>' +
      '<h3 class="voeu-q">' + esc(L.goalT) + '</h3><p class="voeu-sub">' + esc(L.goalS) + '</p>' +
      '<div class="dp-goals">' + Object.keys(L.goals).map((g) =>
        '<button type="button" class="dp-goal g-' + g + '" data-goal="' + g + '"><span class="dp-gi">' +
        svg(ICO[g]) + '</span><span><b>' + esc(L.goals[g][0]) + '</b><small>' + esc(L.goals[g][1]) +
        '</small></span></button>').join('') + '</div>' +
      '<div class="voeu-acts"><button type="button" class="ghost" data-skip>' + esc(L.skip) + '</button></div></div>');
    o.querySelector('[data-skip]').onclick = () => { closeOv(); finish(null); };
    o.querySelectorAll('[data-goal]').forEach((b) => {
      b.onclick = () => {
        const g = b.getAttribute('data-goal');
        track('depart-objectif-' + g);
        write(K, { done: false, goal: g });
        stepAct(g);
      };
    });
  }

  /* Etape 3 : la premiere action, tout de suite */
  function stepAct(g) {
    const L = T();
    const a = L.act[g];
    const o = overlay('<div class="voeu-card dp-card">' + dots(3) +
      '<div class="voeu-kicker">' + esc(L.step.replace('{n}', 3)) + ' · ' + esc(L.actT) + '</div>' +
      '<div class="dp-act g-' + g + '"><span class="dp-gi big">' + svg(ICO[g]) + '</span>' +
      '<h3 class="voeu-q">' + esc(a[0]) + '</h3><p class="voeu-sub">' + esc(a[1]) + '</p></div>' +
      '<div class="voeu-acts"><button type="button" class="ghost" data-later>' + esc(L.later) +
      '</button><button type="button" class="primary" data-go>' + esc(a[2]) + '</button></div></div>');
    o.querySelector('[data-later]').onclick = () => { closeOv(); finish(g); };
    o.querySelector('[data-go]').onclick = () => {
      closeOv();
      finish(g);
      track('depart-action');
      setTimeout(() => go(g), 380);
    };
  }

  function go(g) {
    const app = window.justdoApp;
    if (g === 'prod' && window.JustDoPomo && window.setView) {
      window.setView('pomo');
      window.JustDoPomo.mini();
    } else if ((g === 'sleep' || g === 'gym') && app && app.quickLog) {
      app.quickLog(g);
    } else if (window.setView) {
      window.setView(g === 'plan' ? 'plan' : 'home');
    }
  }

  /* l'app est prete et rien n'est ouvert par-dessus */
  function canShow() {
    const app = document.getElementById('app');
    if (!app || app.classList.contains('hidden')) return false;
    const ls = document.getElementById('lang-screen');
    if (ls && !ls.classList.contains('hidden')) return false;
    if (document.getElementById('boot') || document.getElementById('maj-ov')) return false;
    if (document.querySelector('dialog[open]')) return false;
    return !document.hidden;
  }

  function start() {
    if (!pend) return;
    let tries = 0;
    const it = setInterval(() => {
      tries++;
      if (!canShow()) { if (tries > 1200) clearInterval(it); return; }
      clearInterval(it);
      /* l'ecran de demarrage vient de partir : juste le temps de voir l'app.
         Venu par le lien d'un ami : on commence par l'invitation (amis.js) */
      const A = window.JustDoAmis;
      const suite = () => stepMode(stepWish);
      setTimeout(() => { if (A && A.invited()) A.welcome(suite); else suite(); }, 350);
      function stepWish() {
        if (!window.JustDoVoeu) { stepGoal(); return; }
        /* Etape 1 : le voeu (la fenetre de voeu.js) */
        window.JustDoVoeu.ask((ok) => {
          if (ok) track('depart-voeu');
          stepGoal();
        });
        const vo = document.getElementById('voeu-ov');
        const k = vo && vo.querySelector('.voeu-kicker');
        if (k) k.textContent = T().step.replace('{n}', 1);
        const card = vo && vo.querySelector('.voeu-card');
        if (card) card.insertAdjacentHTML('afterbegin', dots(1));
      }
    }, 150);
  }

  window.JustDoDepart = { pending: () => pend };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
