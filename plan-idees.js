/* ==========================================================================
   Just do - plan-idees.js (v1.14.0) : quoi faire dans les plages de
   concentration, et le temps deja fait (Pomodoro)
   - Une plage vide propose un travail, dans cet ordre : une tache du jour
     sans heure, un controle proche (s'il n'a pas deja d'autres seances
     prevues), puis une matiere du prochain jour de cours (la moins
     travaillee ces 7 derniers jours d'abord). S'il n'y a rien de tout ca :
     les cartes de revision du jour.
   - Une idee est calculee a l'affichage, jamais enregistree. Elle devient un
     vrai creneau du jour quand on la choisit ou qu'on lance un focus dedans
     (fillBlock, dans planning.js).
   - Le temps fait vient des statistiques du Pomodoro (minutes par matiere) :
     la aussi, rien de plus n'est garde.
   planning.js donne ses outils (x) ; ce fichier ne touche pas a ses donnees.
   ========================================================================== */
(function () {
  'use strict';

  const STATS = 'justdo-pomo-stats';
  const PRES = 7;          /* un controle compte a partir de 7 jours avant */
  const LOIN = 15;         /* on cherche le prochain cours jusqu'a 15 jours */
  const CHOIX = 9;         /* idees montrees dans la fenetre du creneau */

  const low = (s) => String(s || '').trim().slice(0, 80).toLowerCase();
  const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  /* pas de travail a la maison pour ces « cours » */
  const HORS = new RegExp('^(?:cours|class|classe|lesson|eps|e p s|pe|p e|gym|as|unss|cdi|ap|perm|' +
    'permanence|etudes?|pause|self|cantine|chorale|tutorat|orientation|assembly|break|lunch|recess|' +
    'homeroom|registration|tutor time)$|^(?:sport|education physique|physical ed|vie de classe|' +
    'vie scolaire|heure de vie|association sportive|section sportive|accompagnement|devoirs faits|' +
    'etudes? (?:surveillee|dirigee)|demi pension|dejeuner|repas|recre|reunion|study hall|free period)');
  const utile = (name) => !!plat(name) && !HORS.test(plat(name));

  /* « Révision Maths : Dérivées » parle de « Maths » */
  const sujet = (title) => String(title || '').replace(/^r[ée]visions?\s+(?:de\s+|d['’]\s*)?/i, '')
    .replace(/\s+revision$/i, '').replace(/\s*:.*$/, '').trim();

  function stats() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STATS) || 'null'); } catch (e) { s = null; }
    return s && typeof s === 'object' ? s : {};
  }
  /* minutes de focus d'un jour, tout compris */
  const minutes = (k) => Number((stats().minByDay || {})[k]) || 0;

  /* le minuteur, s'il est la */
  function pomo() {
    try { return (window.JustDoPomo && window.JustDoPomo.get()) || {}; } catch (e) { return {}; }
  }

  function create(x) {
    const t = x.t;

    /* un affichage demande plusieurs fois la meme chose : gardee le temps de
       cet affichage seulement (oublie() : le planning vient de changer) */
    let memo = null;
    function garde(cle, f) {
      if (!memo) { memo = {}; setTimeout(() => { memo = null; }, 0); }
      const m = memo;
      if (!(cle in m)) m[cle] = f();
      return m[cle];
    }

    /* ---------- Matieres ---------- */
    /* le prochain jour de cours apres « date » : { d, k, c (cours) } */
    const prochain = (date) => garde('p' + x.dkey(date), () => {
      for (let i = 1; i <= LOIN; i++) {
        const d = x.addD(date, i);
        const c = x.slotsOn(d).filter((s) => s.src === 'class' && utile(s.title));
        if (c.length) return { d: d, k: x.dkey(d), c: c };
      }
      return null;
    });

    /* minutes de travail des 7 derniers jours, par matiere de la liste.
       Aujourd'hui ne compte pas : une idee ne change pas pendant qu'on la
       fait. */
    function travail(noms) {
      const by = stats().bySubj || {};
      const out = {};
      const cache = {};
      for (let i = 1; i <= 7; i++) {
        const day = by[x.dkey(x.addD(x.day0(), -i))] || {};
        Object.keys(day).forEach((title) => {
          if (cache[title] === undefined) {
            const s = sujet(title);
            cache[title] = noms.find((n) => x.same(n, s) === 2) || noms.find((n) => x.same(n, s)) || '';
          }
          const n = cache[title];
          if (n) out[n] = (out[n] || 0) + (Number(day[title]) || 0);
        });
      }
      return out;
    }

    /* matieres d'un jour de cours : la moins travaillee d'abord, puis celle
       qui a le plus d'heures ce jour-la, puis l'ordre des cours */
    function matieres(p, k) {
      const L = [];
      p.c.forEach((c) => {
        const had = L.find((m) => x.same(m.title, c.title) === 2);
        if (had) had.dur += c.end - c.start;
        else L.push({ title: c.title, color: c.color, start: c.start, dur: c.end - c.start });
      });
      const w = travail(L.map((m) => m.title));
      L.sort((a, b) => (w[a.title] || 0) - (w[b.title] || 0) || b.dur - a.dur || a.start - b.start);
      const when = k === x.todayKey() && x.daysTo(k, p.k) === 1 ? t('demain', 'tomorrow') : x.dayName(p.d);
      return L.map((m) => ({ kind: 'subj', title: m.title, color: m.color,
        why: t('cours ', 'class ') + when + t(' à ', ' at ') + x.toHHMM(m.start) }));
    }

    /* cours du prochain jour de classe : pourquoi une tache presse (plan-jour.js) */
    const cours = (date) => { const p = prochain(date); return p ? matieres(p, x.dkey(date)) : []; };

    /* plages des jours d'avant qui visent le meme jour de cours : samedi et
       dimanche ne proposent pas deux fois la meme chose */
    function avant(date, p) {
      let n = 0;
      for (let i = 1; i <= LOIN; i++) {
        const d = x.addD(date, -i);
        if (d < x.day0()) break;
        const q = prochain(d);
        if (!q || q.k !== p.k) break;
        n += x.slotsOn(d).filter((s) => s.type === 'prod').length;
      }
      return n;
    }

    /* ---------- Les idees d'un jour, la meilleure d'abord ---------- */
    const idees = (date) => garde('i' + x.dkey(date), () => liste(date));
    function liste(date) {
      const k = x.dkey(date);
      const today = k === x.todayKey();
      const out = [];
      const pris = [];
      const plus = [];
      const add = (i) => {
        if (out.some((o) => low(o.title) === low(i.title))) return;
        out.push(i);
      };
      x.tasksOn(date).filter((y) => y.start == null && !y.done && !y.struck && !x.examOf(y))
        .sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0))
        .forEach((y) => add({ kind: 'task', title: y.title, color: x.taskCol(y), ref: k + '|' + y.id,
          why: today ? t('à faire aujourd\'hui', 'to do today') : t('à faire ce jour-là', 'to do that day') }));
      /* deja prevu ce jour-la : inutile de le proposer une deuxieme fois */
      x.slotsOn(date).forEach((s) => { if (s.type === 'prod' && !x.isEmpty(s)) pris.push(sujet(s.title)); });
      x.tasksOn(date).forEach((y) => { if (y.start != null && !y.struck) pris.push(sujet(y.title)); });
      x.exams().forEach((e) => {
        const n = x.daysTo(k, e.date);
        if (n < 1 || n > PRES) return;
        if (x.tasksOn(date).some((y) => x.examOf(y) === e)) { pris.push(e.subject); return; }
        /* sa seance de ce jour-la : la plage le deviendra (fillBlock) */
        const revs = garde('r' + e.id, () => x.seances(e));
        const id = x.revId(e, n);
        const i = { kind: 'exam', title: x.revTitle(e), color: x.exCol(e), exam: e.id,
          ref: revs.some((p) => p[1].id === id) ? '' : k + '|' + id,
          why: x.exKind(e) + ' ' + (today ? x.inDays(n) : n === 1 ? t('le lendemain', 'the next day')
            : t(n + ' jours après', n + ' days later')) };
        /* d'autres sont deja prevues d'ici la : la plage reste pour les cours */
        if (revs.some((p) => p[0] > k && !p[1].done && !p[1].struck)) { plus.push(i); return; }
        add(i);
        pris.push(e.subject);
      });
      let d = date;
      for (let j = 0; j < 3; j++) {
        const p = prochain(d);
        if (!p) break;
        const L = matieres(p, k);
        const from = j ? 0 : avant(date, p) % L.length;
        L.slice(from).concat(L.slice(0, from))
          .filter((m) => !pris.some((s) => x.same(s, m.title))).forEach(add);
        d = p.d;
      }
      plus.forEach(add);
      const cartes = today && window.JustDoEtudes && window.JustDoEtudes.reste
        ? window.JustDoEtudes.reste() : 0;
      if (cartes) {
        out.push({ kind: 'cards', title: t('Cartes de révision', 'Flashcards'), color: '#9aa4ff',
          why: cartes + ' ' + (cartes > 1 ? t('cartes à réviser', 'cards to review')
            : t('carte à réviser', 'card to review')) });
      }
      return out;
    }

    /* idee de chaque plage vide du jour : { id: idee }. Aujourd'hui, une
       plage finie n'en prend pas : le plus important passe a la suivante. */
    function pour(date, slots) {
      const today = x.dkey(date) === x.todayKey();
      const nm = x.nowMin();
      const vides = slots.filter((s) => x.isEmpty(s) && !(today && s.end <= nm));
      if (!vides.length) return null;
      const L = idees(date);
      const m = {};
      vides.forEach((s, i) => { if (L[i]) m[s.id] = L[i]; });
      return m;
    }

    /* pour la fenetre d'un creneau : celle de la plage d'abord */
    function choix(date, first) {
      const L = idees(date);
      const i = first ? L.findIndex((o) => low(o.title) === low(first)) : -1;
      return (i > 0 ? [L[i]].concat(L.slice(0, i), L.slice(i + 1)) : L).slice(0, CHOIX);
    }

    /* ---------- Le temps deja fait ---------- */
    /* pomodoros dans une duree, avec leurs pauses, a dix minutes pres :
       90 min = 3, 45 min = 2 */
    function but(dur) {
      const p = pomo();
      const len = p.len || 25;
      const brk = p.brk || 5;
      return { n: Math.max(1, Math.min(12, Math.floor((dur + 10 + brk) / (len + brk)))), len: len };
    }
    /* noms sous lesquels le Pomodoro a compte ce creneau */
    const noms = (s) => (s.items && s.items.length ? s.items.concat(s.title)
      : [s.task ? s.task.title : s.idea ? s.idea.title : s.title]).map(low);

    /* { id: { min, n, len, on } } pour les creneaux de travail du jour. Deux
       creneaux du meme nom : le premier se remplit d'abord. on = pomodoros
       entiers deja faits. */
    function temps(k, slots) {
      const day = (stats().bySubj || {})[k] || {};
      const left = {};
      Object.keys(day).forEach((n) => { left[low(n)] = (left[low(n)] || 0) + (Number(day[n]) || 0); });
      const p = pomo();
      if (k === x.todayKey() && p.min > 0 && p.subj) left[low(p.subj)] = (left[low(p.subj)] || 0) + p.min;
      const W = slots.filter((s) => s.type === 'prod' || s.task);
      const out = {};
      W.forEach((s, i) => {
        const b = but(s.open ? 30 : s.end - s.start);
        let min = 0;
        noms(s).filter((n, j, a) => a.indexOf(n) === j).forEach((n) => {
          const more = W.slice(i + 1).some((y) => noms(y).indexOf(n) >= 0);
          const take = more ? Math.min(left[n] || 0, Math.max(0, b.n * b.len - min)) : left[n] || 0;
          if (take) { min += take; left[n] -= take; }
        });
        out[s.id] = { min: min, n: b.n, len: b.len, on: Math.min(b.n, Math.floor((min + 1) / b.len)) };
      });
      return out;
    }

    /* « ●●○ 50 min » : un point par pomodoro prevu */
    function points(m, always) {
      if (!m || (!m.min && !always)) return '';
      const n = Math.min(8, m.n);
      let h = '';
      for (let i = 0; i < n; i++) h += '<i' + (i < m.on ? ' class="on"' : '') + '></i>';
      const lab = m.min ? x.fmtDur(m.min) + t(' de focus', ' of focus')
        : m.n + ' ' + (m.n > 1 ? t('pomodoros prévus', 'pomodoros planned') : t('pomodoro prévu', 'pomodoro planned'));
      return '<span class="pl-pom' + (m.on >= m.n ? ' full' : '') + '" title="' + x.esc(lab) + '">' +
        '<span aria-hidden="true">' + h + '</span><em>' + (m.min ? x.esc(lab)
        : m.n + ' pomodoro' + (m.n > 1 ? 's' : '')) + '</em></span>';
    }

    return { pour: pour, choix: choix, cours: cours, temps: temps, but: but, points: points, noms: noms,
      oublie: () => { memo = null; } };
  }

  /* ---------- Focus : le creneau en cours ou le prochain ----------
     Une ligne au-dessus du minuteur, pour partir sur ce qui est prevu sans
     repasser par le planning. */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  const CAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5" rx="3"/>' +
    '<path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>';

  function stripHtml() {
    const P = window.JustDoPlan;
    const f = P && P.work ? P.work() : null;
    if (!f) return '';
    const L = f.lang;
    const s = f.slot;
    const p = pomo();
    const mine = s && low(p.subj) === low(s.title);
    /* un focus est en route : on ne propose pas d'en lancer un autre */
    const busy = p.mode === 'focus' && (p.run || p.paused);
    let h = '';
    if (s) {
      const when = f.now ? esc(L.now + ' · ' + L.until + s.end)
        : esc(L.next + ' · ' + s.start) + '<span class="nx-end"> – ' + esc(s.end) + '</span>';
      h = '<span class="nx-i" aria-hidden="true">' + CAL + '</span><button type="button" class="nx-main" data-nx="plan">' +
        '<span class="nx-when">' + when + '</span><b>' + esc(s.title) + '</b>' +
        (s.why || f.dots ? '<span class="nx-sub">' + (s.why ? '<span class="nx-why">' + esc(s.why) + '</span>' : '') +
          f.dots + '</span>' : '') + '</button>' +
        (busy ? (mine ? '<span class="nx-on">' + esc(L.on) + '</span>' : '')
          : '<button type="button" class="nx-go" data-nx="go">' + PLAY + '<span>' + esc(f.now ? L.go : L.early) +
            '</span></button>');
    }
    if (f.after) {
      h += '<span class="nx-after">' + esc(L.then) + ' <b>' + esc(f.after.title) + '</b> ' + esc(L.at) + ' ' +
        f.after.start + '</span>';
    }
    return h ? '<div class="nx' + (f.now ? ' is-now' : '') + (s ? '' : ' only') + '" style="--c:' +
      esc(s ? s.color : '#9aa4ff') + '">' + h + '</div>' : '';
  }

  /* appele par pomodoro.js a chaque affichage, puis toutes les 30 s */
  function strip(root) {
    const box = root || document.getElementById('pomo-view');
    const wrap = box && box.querySelector('.pomo-wrap');
    if (!wrap) return;
    let el = wrap.querySelector('.nx-host');
    let h = '';
    try { h = stripHtml(); } catch (e) { h = ''; }
    if (!h) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.className = 'nx-host';
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-nx]');
        if (!b) return;
        if (b.dataset.nx === 'go') window.JustDoPlan.startWork();
        else if (window.setView) window.setView('plan');
      });
      const top = wrap.querySelector('.pomo-card');
      wrap.insertBefore(el, top || wrap.firstChild);
    }
    if (el.__h !== h) { el.innerHTML = h; el.__h = h; }
  }
  const seen = () => {
    const v = document.getElementById('pomo-view');
    return v && !v.classList.contains('hidden') && !document.hidden ? v : null;
  };
  setInterval(() => { const v = seen(); if (v) strip(v); }, 30000);
  document.addEventListener('visibilitychange', () => { const v = seen(); if (v) strip(v); });
  document.addEventListener('justdo:pomo', () => setTimeout(() => { const v = seen(); if (v) strip(v); }, 0));

  window.JustDoIdees = { create: create, strip: strip, minutes: minutes, utile: utile };
})();
