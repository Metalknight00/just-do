/* ==========================================================================
   Just do - plan-reprise.js (v1.18.0) : on repart doucement
   Le lendemain d'un jour sans rien, la page montre une seule chose : dix
   minutes sur ce qui presse le plus. Quand elles sont faites, la journee est
   reussie. Le reste est range, a un toucher (« Mon plan normal »).
   - La petite tache est une vraie tache du jour ; son id dit sa duree
     (« dx10_… »). Une version plus ancienne la voit comme une tache
     ordinaire, la serie et la synchro aussi.
   - Dix minutes de focus dans la journee, sur n'importe quoi, la cochent. La
     tache dont elle vient, elle, reste a finir.
   - Rien n'est deplace ni efface. Pas faite, elle s'en va le lendemain.
   planning.js donne ses outils (x).
   ========================================================================== */
(function () {
  'use strict';

  const MINUTES = 10;
  const RE = /^dx(\d+)_/;
  const TETE = /^\d+ min · /;
  const est = (y) => !!y && RE.test(y.id);
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>';

  function create(x) {
    const t = x.t;
    const esc = x.esc;
    const J = window.JustDoJours;
    const low = (s) => String(s || '').trim().toLowerCase();

    const petite = (k) => x.tasksOn(x.fromKey(k)).find((y) => est(y) && !y.struck) || null;
    const duree = (y) => (y ? Math.max(1, Math.min(60, +RE.exec(y.id)[1])) : MINUTES);
    const nom = (y) => y.title.replace(TETE, '');
    const pomo = () => {
      const p = window.JustDoPomo ? window.JustDoPomo.get() : null;
      return p && p.mode === 'focus' ? p : null;
    };
    /* minutes de focus du jour, celles du minuteur en cours comprises */
    const faites = (k) => x.minutes(k) + (pomo() || { min: 0 }).min;

    /* jours sans rien juste avant k. 0 : hier a compte, ou on debute */
    function absent(k) {
      let act = null;
      try { act = window.JustDoSerie.get().act; } catch (e) { return 0; }
      let last = '';
      act.forEach((d) => { if (d < k && d > last) last = d; });
      return last ? Math.max(0, x.daysTo(last, k) - 1) : 0;
    }

    /* la page est-elle reduite ? Plus des qu'on a choisi son plan (p), ou
       deja fait quelque chose aujourd'hui */
    function on(k) {
      if (k !== x.todayKey() || (J.lire(k) || {}).p) return false;
      if (petite(k)) return true;
      if (x.nowMin() > 1440 - MINUTES || !absent(k)) return false;
      const e = x.jour().etat(k);
      return !e.f && !e.w && !(x.plan() && e.ok) && x.minutes(k) < MINUTES;
    }

    /* d'ou viennent ces minutes : ce qui presse le plus, ou rien de precis
       quand rien n'est note */
    function libre(n) {
      const nom = t('Mes ' + n + ' minutes', 'My ' + n + ' minutes');
      return { title: nom, why: t('sur ce que tu veux', 'on anything you like'), color: '#d4af5a', focus: nom, ref: '', libre: true };
    }
    const vers = (c, k) => ({ title: c.title, why: x.jour().pourquoi(c, k), color: c.color, done: c.done,
      focus: c.s ? x.titreFocus(c.s, k) : c.title, ref: c.ref || '' });
    function choix(k) {
      const c = x.jour().premiere(k);
      return c ? vers(c, k) : libre(MINUTES);
    }
    function source(k, y) {
      const n = low(nom(y));
      const c = x.jour().partout(k).find((z) => !est(z.task) && low(z.title).slice(0, 60) === n.slice(0, 60));
      const sans = libre(duree(y));
      return c ? vers(c, k) : n === low(sans.title) ? sans
        : { title: nom(y), why: '', color: x.taskCol(y), focus: nom(y), ref: '' };
    }

    function cree(k, n) {
      const c = n ? libre(n) : choix(k);
      const y = { id: 'dx' + (n || MINUTES) + '_' + Math.random().toString(36).slice(2, 9),
        title: ((c.libre ? '' : MINUTES + ' min · ') + c.title).slice(0, 80), cat: 'prod', done: false, struck: false,
        start: null, end: null, top: true };
      x.pose(k, y);
      x.save();
      return y;
    }

    /* des minutes de focus, ou une coche, viennent d'arriver */
    function compte() {
      const k = x.todayKey();
      const y = petite(k);
      if (!y || y.done || (x.minutes(k) < duree(y) && !source(k, y).done)) return;
      x.coche(k, y, true);
    }

    /* mode minimal (minimal.js), rien de note : n minutes sur ce qu'on veut
       sont la chose du jour. Elles viennent d'etre faites : elle est cochee. */
    function assez(k, n) {
      const e = x.jour().etat(k);
      if (e.ok || e.w || x.minutes(k) < n || x.jour().premiere(k)) return false;
      cree(k, n);
      return true;
    }

    /* pas faite, d'un jour passe : elle s'en va (la vraie tache reste) */
    function range() {
      const k = x.todayKey();
      let n = 0;
      for (let i = 1; i <= 60; i++) {
        const d = x.dkey(x.addD(x.fromKey(k), -i));
        x.tasksOn(x.fromKey(d)).filter((y) => est(y) && !y.done).forEach((y) => { x.jette(d, y); n++; });
      }
      return n;
    }

    function tout(k) {
      const y = petite(k);
      const r = Object.assign({}, J.lire(k), { p: 1 });
      if (y && !y.done) {
        x.jette(k, y);
        r.ok = 0;
        r.i = {};
      }
      J.ecrire(k, r);
      x.save();
      x.render();
      if (y && y.done) return;
      x.toast(t('Voilà ton plan normal.', 'Here is your usual plan.'), t('Juste 10 min', 'Just 10 min'), () => {
        J.ecrire(k, Object.assign({}, J.lire(k), { p: 0, ok: 0, i: {} }));
        x.save();
        x.render();
      });
    }

    /* ---------- La carte ---------- */
    function carte(k) {
      const y = petite(k);
      const but = duree(y);
      const c = y ? source(k, y) : choix(k);
      const win = !!y && y.done;
      const p = pomo();
      const m = win ? but : Math.min(but - 1, faites(k));
      const n = absent(k);
      const marche = !win && !!p && p.run;
      const reprend = !win && !!p && p.paused && low(p.title) === low(c.focus);
      const titre = win ? t('Journée réussie', 'You won the day') : marche ? t('C\'est parti', 'You\'re on')
        : m ? t('Encore ' + (but - m) + ' min, et ta journée est réussie', (but - m) + ' more min and you win the day')
          : t('On repart doucement', 'Let\'s start small');
      const texte = win ? (n ? t('Te revoilà dans le rythme. ', 'You are back on track. ') : '') +
        t('Tu peux t\'arrêter là, ou continuer.', 'Stop here, or keep going.') : t('Pas besoin de rattraper ' + (n > 1 ? 'les jours manqués' : 'hier') + '. Aujourd\'hui, ' + but +
          ' minutes suffisent pour réussir ta journée.', 'No need to catch up on ' + (n > 1 ? 'the days you missed' : 'yesterday') +
          '. Today, ' + but + ' minutes are enough to win the day.');
      const bouton = win ? '<button type="button" class="dj-yes" data-act="ptTout">' + t('Continuer avec mon plan', 'Carry on with my plan') + '</button>'
        : (marche ? '<button type="button" class="dj-yes" data-act="pomo">' + x.ico.clock + '<span>' + t('Voir le minuteur', 'See the timer') +
          '</span></button>' : '<button type="button" class="dj-yes" data-act="ptGo">' + PLAY + '<span>' + (reprend
          ? t('Reprendre', 'Resume') : m ? t('Finir mes ' + but + ' min', 'Finish my ' + but + ' min') : t('Commencer', 'Start')) +
          '</span></button>') + '<button type="button" class="dj-chg" data-act="ptTout">' + t('Mon plan normal', 'My usual plan') + '</button>';
      return '<section class="dj-jour pt' + (win ? ' is-win' : '') + '"><div class="dj-jour-top"><h4 aria-live="polite">' + titre +
        '</h4></div><p class="dj-but">' + texte + '</p><div class="dj-jour-in">' +
        '<div class="dj-ring" role="img" aria-label="' + t(m + ' minutes sur ' + but, m + ' of ' + but + ' minutes') +
        '"><svg class="arc" viewBox="0 0 120 120" aria-hidden="true">' + x.or + '<circle cx="60" cy="60" r="52" class="bg"/>' +
        (m ? '<circle cx="60" cy="60" r="52" class="ok" pathLength="100" stroke-dasharray="' + (m / but * 100).toFixed(1) +
          ' 100" transform="rotate(-90 60 60)"/>' : '') + '</svg><div class="dj-ring-n">' + (win ? x.etoile : '<b>' +
          (but - m) + '</b><small>min</small>') + '</div></div>' +
        '<div class="pt-in"><ul class="dj-imp"><li class="' + (win ? 'is-done' : '') + '" style="--c:' + c.color + '">' +
        '<button type="button" class="pl-chk" data-act="ptOk" aria-pressed="' + win + '" aria-label="' +
        esc(t('Fait : ', 'Done: ') + c.title) + '">' + x.ico.check + '</button><span class="dj-imp-m"><b>' + esc(c.title) +
        '</b>' + (c.why ? '<small>' + esc(win ? t(but + ' minutes faites', but + ' minutes done') : c.why) + '</small>' : '') +
        '</span></li></ul><div class="dj-acts">' + bouton + '</div></div></div></section>';
    }
    /* ce qui est range : combien, et comment le revoir */
    const reste = (n) => (n ? '<button type="button" class="dj-tom pt-reste" data-act="ptTout"><span><b>' +
      t('Le reste de ta journée', 'The rest of your day') + '</b> · ' + n + ' ' + t(n > 1 ? 'choses' : 'chose', n > 1 ? 'things' : 'thing') +
      '</span>' + x.ico.right + '</button>' : '');
    /* ceux-la restent affiches : on ne range ni un cours, ni un rendez-vous */
    const fixe = (s) => s.type === 'school' || !!s.exam || (!!s.task && !s.task.done);

    function act(a) {
      const k = x.todayKey();
      if (a === 'ptTout') { tout(k); return; }
      const y = petite(k) || cree(k);
      x.vib(8);
      if (a === 'ptOk') {
        x.coche(k, y, !y.done);
        x.render();
        return;
      }
      const c = source(k, y);
      window.pomoFocus({ title: c.focus, color: c.color, est: 1, ref: c.ref, mini: Math.max(2, duree(y) - faites(k)) });
    }

    return { on: on, carte: carte, reste: reste, fixe: fixe, compte: compte, range: range, act: act, petite: petite, assez: assez,
      minutes: (k) => duree(petite(k)) };
  }

  window.JustDoReprise = { create: create, est: est, MINUTES: MINUTES };
})();
