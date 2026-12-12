'use strict';

/* ==========================================================================
   Just do - Accueil : ecran d'applications (v1.2.0)
   Repris de la version d'origine de Just do (Road-to-x), adapte a ta
   version : tuile Discord seulement si un lien est defini dans app.js,
   tuile Rangs ajoutee des que le bouton des rangs existe.
   ========================================================================== */
(function () {
  const app = window.justdoApp;
  const main = document.querySelector('main');
  if (!app || !main) return;

  const COL = {
    sleep: '#7891ff', gym: '#ff6b6b', prod: '#2dd47b',
    pomo: '#9aa4ff', meth: '#4cc3e8', plan: '#d4af5a',
    rank: '#ffd479', settings: '#9aa4b2', discord: '#7c8cff',
    add: '#9aa4ff'
  };

  const TXT = {
    fr: {
      s1: 'Suivi', s2: 'Travail', s3: 'Plus',
      sleep: 'Tes nuits, jour après jour',
      gym: 'Tes séances',
      prod: 'Tes heures de travail',
      custom: 'Ton tableau',
      add: 'Crée le tien',
      addLab: 'Nouveau tableau',
      pomo: 'Reste concentré',
      meth: 'Apprends mieux',
      planHook: 'Prends ton emploi du temps en photo : ta journée ' +
        'se construit autour, du réveil au coucher.',
      planNext: 'Prochain : ',
      planAt: ' à ',
      planDone: 'validés',
      planEnd: 'Journée terminée',
      rank: 'Ta progression',
      rankLab: 'Rangs',
      settings: 'Performance et installation',
      discord: 'Rejoins la communauté',
      discordLab: 'Discord'
    },
    en: {
      s1: 'Tracking', s2: 'Work', s3: 'More',
      sleep: 'Your nights, day by day',
      gym: 'Your workouts',
      prod: 'Your work hours',
      custom: 'Your tracker',
      add: 'Create your own',
      addLab: 'New tracker',
      pomo: 'Stay focused',
      meth: 'Learn better',
      planHook: 'Snap your timetable: your day is built around it, ' +
        'from waking up to bedtime.',
      planNext: 'Next: ',
      planAt: ' at ',
      planDone: 'done',
      planEnd: 'Day complete',
      rank: 'Your progress',
      rankLab: 'Ranks',
      settings: 'Performance and install',
      discord: 'Join the community',
      discordLab: 'Discord'
    }
  };

  const ICO_PLUS = '<path d="M12 5v14M5 12h14"/>';
  const ICO_EXT = '<path d="M7 17L17 7M8 7h9v9"/>';
  const ICO_ARR = '<path d="M5 12h14M13 6l6 6-6 6"/>';
  const ESC = {
    '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#39;'
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ESC[c]);
  const okColor = c =>
    (/^#[0-9a-f]{6}$/i.test(c) ? c : COL.add);
  const svg = p =>
    '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';

  /* Section de la page (creee si elle n'existe pas) */
  let sec = document.getElementById('home-view');
  if (!sec) {
    sec = document.createElement('section');
    sec.id = 'home-view';
    sec.className = 'hidden';
    const habit = document.getElementById('habit-view');
    if (habit) main.insertBefore(sec, habit);
    else main.appendChild(sec);
  }

  function greeting(lang) {
    const h = new Date().getHours();
    if (lang === 'fr') return (h >= 18 || h < 4) ? 'Bonsoir' : 'Bonjour';
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  function tileHTML(o, i) {
    const ext = o.ext
      ? '<svg class="home-ext" viewBox="0 0 24 24" ' +
        'aria-hidden="true">' + ICO_EXT + '</svg>'
      : '';
    return '<button type="button" class="home-app' +
      (o.add ? ' add' : '') + '" data-home="' + o.go + '" ' +
      'style="--tc:' + okColor(o.color) + ';--i:' + i + '">' +
      '<span class="home-ico">' + svg(o.ico) + '</span>' +
      '<span class="home-tx">' +
      '<span class="home-lab">' + esc(o.label) + '</span>' +
      '<span class="home-sub">' + esc(o.sub) + '</span>' +
      '</span>' + ext + '</button>';
  }

  /* Grande carte mise en valeur (Planifier la discipline) */
  function featHTML(o, i) {
    return '<div class="home-sec home-sec-feat">' +
      '<button type="button" class="home-app home-feat" ' +
      'data-home="' + o.go + '" ' +
      'style="--tc:' + okColor(o.color) + ';--i:' + i + '">' +
      '<span class="home-ico">' + svg(o.ico) + '</span>' +
      '<span class="home-tx">' +
      '<span class="home-lab">' + esc(o.label) + '</span>' +
      '<span class="home-sub">' + esc(o.sub) + '</span>' +
      '</span>' +
      '<svg class="home-arrow" viewBox="0 0 24 24" ' +
      'aria-hidden="true">' + ICO_ARR + '</svg>' +
      '</button></div>';
  }

  /* Sous-titre de Planifier : le prochain creneau du jour s'il existe */
  function planSub(L) {
    let d = null;
    try {
      d = window.JustDoPlan && window.JustDoPlan.today();
    } catch (e) { d = null; }
    if (!d) return L.planHook;
    const p = d.progress.total
      ? ' · ' + d.progress.done + '/' + d.progress.total + ' ' + L.planDone
      : '';
    if (d.next) return L.planNext + d.next.title + L.planAt + d.next.start + p;
    return L.planEnd + p;
  }

  /* Cle du dernier rendu : si rien n'a change (salutation, date,
     tableau perso, rangs), l'ecran deja construit est garde tel quel */
  let lastKey = '';

  function render() {
    const lang = app.lang() === 'en' ? 'en' : 'fr';
    const L = TXT[lang];
    const c = app.custom();
    const hasRank = !!document.getElementById('rk-chip');
    const hasDiscord = !!app.discordUrl();
    const pSub = planSub(L);
    const key = [lang, greeting(lang), new Date().toDateString(),
      JSON.stringify(c), hasRank, hasDiscord, pSub].join('|');
    if (key === lastKey && sec.firstChild) return;
    lastKey = key;

    const std = k => ({
      go: k, label: app.label(k), sub: L[k],
      color: COL[k], ico: app.icon(k)
    });

    const feat = {
      go: 'plan', label: app.label('plan'), sub: pSub,
      color: COL.plan, ico: app.icon('plan')
    };

    const track = [std('sleep'), std('gym'), std('prod')];
    if (c) {
      track.push({
        go: 'custom', label: c.name, sub: L.custom,
        color: c.color, ico: app.icon('custom')
      });
    } else {
      track.push({
        go: 'add', label: L.addLab, sub: L.add,
        color: COL.add, ico: ICO_PLUS, add: true
      });
    }

    const work = [std('pomo'), std('meth')];

    const more = [];
    if (hasRank) {
      more.push({
        go: 'rank', label: L.rankLab, sub: L.rank,
        color: COL.rank, ico: app.icon('rank')
      });
    }
    more.push(std('settings'));
    if (hasDiscord) {
      more.push({
        go: 'discord', label: L.discordLab, sub: L.discord,
        color: COL.discord, ico: app.icon('discord'), ext: true
      });
    }

    let i = 0;
    const featBlock = featHTML(feat, i++);
    const block = (title, list) =>
      '<div class="home-sec">' +
      '<div class="home-sec-t">' + esc(title) + '</div>' +
      '<div class="home-grid">' +
      list.map(o => tileHTML(o, i++)).join('') +
      '</div></div>';

    const loc = lang === 'fr' ? 'fr-FR' : 'en-GB';
    const date = new Date().toLocaleDateString(loc, {
      weekday: 'long', day: 'numeric', month: 'long'
    });

    sec.innerHTML =
      '<div class="home-hero">' +
      '<div class="home-hello">' + esc(greeting(lang)) + '</div>' +
      '<div class="home-date">' + esc(date) + '</div>' +
      '</div>' +
      featBlock +
      block(L.s1, track) +
      block(L.s2, work) +
      block(L.s3, more);
  }

  function go(k) {
    if (k === 'discord') {
      const url = app.discordUrl();
      if (url) window.open(url, '_blank', 'noopener');
      return;
    }
    if (k === 'add') { app.newTracker(); return; }
    if (k === 'rank') {
      const chip = document.getElementById('rk-chip');
      if (chip) chip.click();
      return;
    }
    if (window.setView) window.setView(k);
  }

  sec.addEventListener('click', e => {
    const b = e.target.closest('[data-home]');
    if (b) go(b.dataset.home);
  });

  window.EXTRA_VIEWS = window.EXTRA_VIEWS || {};
  window.EXTRA_VIEWS.home = {
    el: '#home-view',
    title: () => app.label('home'),
    show: render
  };
  window.homeShow = render;

  /* Au demarrage, l'accueil est dessine avant que rangs.js ajoute son
     bouton dans la barre du haut : on le refait juste apres (avant le
     premier affichage) pour que la tuile Rangs soit la tout de suite. */
  const refresh = () => {
    if (!sec.classList.contains('hidden')) render();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', refresh);
  }
})();

/* fin de accueil.js */
