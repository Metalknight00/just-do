'use strict';

/* ===== Utilitaires ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) =>
  Array.from(r.querySelectorAll(s));
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v === null ? d : JSON.parse(v);
    } catch (e) { return d; }
  },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};
const pad = n => String(n).padStart(2, '0');
const iso = d =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const today0 = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
const addDays = (d, n) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const diffDays = (a, b) => Math.round((a - b) / 86400000);
const ESC = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;',
  '"': '&quot;', "'": '&#39;'
};
const escHTML = s => String(s).replace(/[&<>"']/g, c => ESC[c]);
function fmtH(v) {
  const h = Math.floor(v + 1e-9);
  const m = Math.round((v - h) * 60);
  if (h === 0) return m ? `${m} min` : '0 h';
  return m ? `${h} h ${pad(m)}` : `${h} h`;
}

/* ===== Textes FR / EN ===== */
const I18N = {
  fr: {
    habit: 'Habit Tracker',
    work: 'Études et travail',
    study: 'Méthodes de révision',
    soon: 'Bientôt', day: 'Jour',
    fab: "+ Aujourd'hui", p3: '3 mois', p6: '6 mois',
    p12: '1 an', all: 'Tout',
    save: 'Enregistrer', cancel: 'Annuler', del: 'Supprimer',
    streak: 'Série en cours', best: 'Meilleure série',
    logged: 'Jours enregistrés', avg: 'Moyenne',
    sessions: 'Séances', last7: '7 derniers jours',
    days: 'jours', noEntry: 'Aucun enregistrement',
    sleepInfo:
      'Dormir peu, de façon répétée, réduit la concentration, ' +
      'la mémoire et la gestion des émotions, augmente la ' +
      'fatigue et le stress, et fait moins bien consolider ce ' +
      'que tu as révisé (la mémoire se fixe pendant le ' +
      'sommeil). À ton âge, viser 8 à 10 h par nuit est ' +
      "recommandé. Ce n'est pas un avis médical."
  },
  en: {
    habit: 'Habit Tracker',
    work: 'Study and work',
    study: 'Study methods',
    soon: 'Soon', day: 'Day',
    fab: '+ Today', p3: '3 months', p6: '6 months',
    p12: '1 year', all: 'All',
    save: 'Save', cancel: 'Cancel', del: 'Delete',
    streak: 'Current streak', best: 'Best streak',
    logged: 'Days logged', avg: 'Average',
    sessions: 'Workouts', last7: 'Last 7 days',
    days: 'days', noEntry: 'No entry',
    sleepInfo:
      'Repeatedly sleeping too little reduces focus, memory ' +
      'and emotional control, increases tiredness and stress, ' +
      'and weakens how well you retain what you studied ' +
      '(memory is consolidated during sleep). At your age, ' +
      '8 to 10 hours a night is recommended. ' +
      'This is not medical advice.'
  }
};
const t = k => I18N[lang][k];
const DAYS = {
  fr: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
};
const locale = () => (lang === 'fr' ? 'fr-FR' : 'en-GB');
const longDate = d => d.toLocaleDateString(locale(), {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
});

/* ===== Configuration des tableaux ===== */
const TRACKERS = {
  sleep: {
    name: { fr: 'Sommeil', en: 'Sleep' },
    kind: 'hours', max: 14, step: 0.5, def: 7.5,
    info: true, cats: null,
    rate: v => {
      if (v >= 7 && v <= 9) return 'g';
      if ((v >= 6 && v < 7) || (v > 9 && v <= 10)) return 'y';
      return 'r';
    },
    legend: [
      ['g', { fr: '7 – 9 h', en: '7 – 9 h' }],
      ['y', { fr: '6 – 7 h ou 9 – 10 h',
              en: '6 – 7 h or 9 – 10 h' }],
      ['r', { fr: '< 6 h ou > 10 h',
              en: '< 6 h or > 10 h' }]
    ],
    empty: { fr: 'Sommeil destructeur', en: 'Destructive sleep' }
  },
  gym: {
    name: { fr: 'Sport', en: 'Workout' },
    kind: 'binary', def: 1,
    cats: [
      ['push', { fr: 'Push', en: 'Push' }],
      ['pull', { fr: 'Pull', en: 'Pull' }],
      ['legs', { fr: 'Jambes', en: 'Legs' }],
      ['cardio', { fr: 'Cardio', en: 'Cardio' }],
      ['other', { fr: 'Autre', en: 'Other' }]
    ],
    rate: () => 'r',
    legend: [['r', { fr: 'Séance', en: 'Workout' }]],
    empty: { fr: 'Pas de séance', en: 'No workout' }
  },
  prod: {
    name: { fr: 'Productivité', en: 'Productivity' },
    kind: 'hours', max: 12, step: 0.25, def: 2,
    cats: [
      ['maths', { fr: 'Maths', en: 'Maths' }],
      ['phys', { fr: 'Physique', en: 'Physics' }],
      ['cs', { fr: 'Informatique', en: 'Computer science' }],
      ['fr', { fr: 'Français', en: 'French' }],
      ['other', { fr: 'Autre', en: 'Other' }]
    ],
    rate: v => (v >= 2 ? 'g' : v >= 1 ? 'y' : 'r'),
    legend: [
      ['g', { fr: '2 h +', en: '2 h +' }],
      ['y', { fr: '1 – 2 h', en: '1 – 2 h' }],
      ['r', { fr: '< 1 h', en: '< 1 h' }]
    ],
    empty: { fr: 'Roi de la flemme', en: 'King of laziness' }
  }
};
const catLabel = (tr, id) => {
  const c = tr.cats && tr.cats.find(x => x[0] === id);
  return c ? c[1][lang] : '';
};
const valueText = (tr, r) => {
  if (tr.kind === 'binary') return catLabel(tr, r.cat);
  const extra = r.cat && tr.cats ? ' · ' + catLabel(tr, r.cat) : '';
  return fmtH(r.value) + extra;
};

/* ===== État ===== */
let lang = localStorage.getItem('justdo-lang');
if (lang !== 'fr' && lang !== 'en') lang = null;

let data = store.get('justdo-data', {});
['sleep', 'gym', 'prod'].forEach(k => {
  if (!data[k] || typeof data[k] !== 'object') data[k] = {};
});
const saveData = () => store.set('justdo-data', data);

let start = null, visits = null;
let cur = 'sleep', periodW = 26, page = 0, filter = 'all';
let editDate = null, entryVal = 0, entryCat = null;
let pulseKey = null;

const KLAST = 'justdo-last-view';

/* Pages hors tableaux : Pomodoro ici, les autres outils
   s'enregistrent dans window.EXTRA_VIEWS (voir methodes.js) */
const BUILTIN = {
  pomo: {
    el: '#pomo-view',
    title: () => 'Pomodoro',
    show: () => { if (window.pomoShow) window.pomoShow(); }
  }
};
const extras = () =>
  Object.assign({}, BUILTIN, window.EXTRA_VIEWS || {});
const isView = v =>
  typeof v === 'string' && (!!TRACKERS[v] || !!extras()[v]);

const todayIdx = () => diffDays(today0(), start);
const defaultPage = () =>
  Math.max(0, Math.floor(todayIdx() / (periodW * 7)));

/* ===== Démarrage ===== */
function startApp() {
  $('#lang-screen').classList.add('hidden');
  $('#app').classList.remove('hidden');
  document.documentElement.lang = lang;

  let s = (localStorage.getItem('justdo-start') || '')
    .replace(/"/g, '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    s = iso(today0());
    localStorage.setItem('justdo-start', s);
  }
  start = parseISO(s);

  const ti = iso(today0());
  let firstToday = false;
  visits = store.get('justdo-visits', null);
  if (!visits || typeof visits.count !== 'number') {
    visits = { count: 1, last: ti };
    firstToday = true;
  } else if (visits.last !== ti) {
    visits.count++;
    visits.last = ti;
    firstToday = true;
  }
  store.set('justdo-visits', visits);

  applyStatic();

  let v = 'sleep';
  if (!firstToday) {
    const saved = store.get(KLAST, 'sleep');
    if (isView(saved)) v = saved;
  }
  setView(v);
}

function navLabel(v) {
  if (v === 'pomo') return 'Pomodoro';
  if (v === 'meth') return t('study');
  if (TRACKERS[v]) return TRACKERS[v].name[lang];
  const ex = extras()[v];
  return ex ? ex.title() : v;
}

function applyStatic() {
  $$('[data-t]').forEach(e => {
    e.textContent = t(e.dataset.t);
  });
  $$('.nav-item[data-view]').forEach(b => {
    b.textContent = navLabel(b.dataset.view);
  });
  $('#day-badge').textContent = `${t('day')} ${visits.count}`;
}

/* ===== Navigation ===== */
const openDrawer = () => {
  $('#drawer').classList.add('open');
  $('#scrim').classList.add('show');
};
function closeDrawer() {
  $('#drawer').classList.remove('open');
  $('#scrim').classList.remove('show');
}
$('#menu-btn').onclick = openDrawer;
$('#scrim').onclick = closeDrawer;
$$('.nav-item[data-view]').forEach(b => {
  b.onclick = () => setView(b.dataset.view);
});
$$('.grp-head').forEach(b => {
  b.onclick = () => {
    b.closest('.grp').classList.toggle('open');
  };
});

function openGroupOf(v) {
  const b = $(`.nav-item[data-view="${v}"]`);
  const g = b && b.closest('.grp');
  if (g) g.classList.add('open');
}

function setView(v) {
  closeDrawer();
  store.set(KLAST, v);
  openGroupOf(v);
  $$('.nav-item[data-view]').forEach(b => {
    b.classList.toggle('active', b.dataset.view === v);
  });
  const all = extras();
  const ex = all[v];
  Object.keys(all).forEach(k => {
    const el = $(all[k].el);
    if (el) el.classList.toggle('hidden', k !== v);
  });
  $('#habit-view').classList.toggle('hidden', !!ex);
  $('#fab').classList.toggle('hidden', !!ex);
  if (ex) {
    $('#page-title').textContent = ex.title();
    ex.show();
  } else {
    cur = v;
    filter = 'all';
    page = defaultPage();
    $('#info').classList.add('hidden');
    $('#page-title').textContent = TRACKERS[v].name[lang];
    renderTracker();
  }
}

/* ===== Rendu du tableau ===== */
function renderTracker() {
  renderToolbar();
  renderFilters();
  renderStats();
  renderHeat();
  renderLegend();
  if (pulseKey) {
    const c = $(`.cell[data-k="${pulseKey}"]`);
    if (c) c.classList.add('pulse');
    pulseKey = null;
  }
}

function renderToolbar() {
  $('#period').innerHTML = [13, 26, 52].map((w, i) => {
    const on = w === periodW ? 'on' : '';
    const lab = t(['p3', 'p6', 'p12'][i]);
    return `<button data-w="${w}" class="${on}">${lab}</button>`;
  }).join('');
  const first = addDays(start, page * periodW * 7);
  const last = addDays(first, periodW * 7 - 1);
  const f = d => d.toLocaleDateString(locale(), {
    day: 'numeric', month: 'short', year: 'numeric'
  });
  $('#range').textContent = `${f(first)} – ${f(last)}`;
  $('#prev').disabled = page <= 0;
  $('#next').disabled = (page + 1) * periodW * 7 > todayIdx();
}
$('#period').onclick = e => {
  const b = e.target.closest('[data-w]');
  if (!b) return;
  periodW = +b.dataset.w;
  page = defaultPage();
  renderTracker();
};
$('#prev').onclick = () => {
  if (page > 0) { page--; renderTracker(); }
};
$('#next').onclick = () => {
  if ((page + 1) * periodW * 7 <= todayIdx()) {
    page++;
    renderTracker();
  }
};

function renderFilters() {
  const tr = TRACKERS[cur];
  const el = $('#filters');
  if (!tr.cats) { el.innerHTML = ''; return; }
  const all = ['all', { fr: t('all'), en: t('all') }];
  el.innerHTML = [all, ...tr.cats].map(([id, l]) => {
    const on = id === filter ? ' on' : '';
    return `<button class="chip${on}" data-f="${id}">` +
      `${escHTML(l[lang])}</button>`;
  }).join('');
}
$('#filters').onclick = e => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  filter = b.dataset.f;
  renderFilters();
  renderStats();
  renderHeat();
};

function renderStats() {
  const tr = TRACKERS[cur], rec = data[cur];
  const keys = Object.keys(rec)
    .filter(k => filter === 'all' || rec[k].cat === filter)
    .sort();
  const set = new Set(keys);
  let d = today0();
  if (!set.has(iso(d))) d = addDays(d, -1);
  let streak = 0;
  while (set.has(iso(d))) { streak++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  keys.forEach(k => {
    const dt = parseISO(k);
    run = (prev && diffDays(dt, prev) === 1) ? run + 1 : 1;
    if (run > best) best = run;
    prev = dt;
  });
  const days = v => `${Math.round(v)} ${t('days')}`;
  const int = v => String(Math.round(v));
  const cards = [
    { v: streak, f: days, l: t('streak') },
    { v: best, f: days, l: t('best') }
  ];
  if (tr.kind === 'binary') {
    const from = iso(addDays(today0(), -6));
    cards.push({ v: keys.length, f: int, l: t('sessions') });
    cards.push({
      v: keys.filter(k => k >= from).length,
      f: int, l: t('last7')
    });
  } else {
    const sum = keys.reduce((s, k) => s + rec[k].value, 0);
    const avg = keys.length ? sum / keys.length : 0;
    cards.push({ v: keys.length, f: int, l: t('logged') });
    cards.push({ v: avg, f: fmtH, l: t('avg') });
  }
  $('#stats').innerHTML = cards.map(c =>
    '<div class="stat"><div class="s-val">0</div>' +
    `<div class="s-lab">${escHTML(c.l)}</div></div>`
  ).join('');
  $$('#stats .s-val').forEach((el, i) => {
    countUp(el, cards[i].v, cards[i].f);
  });
}
function countUp(el, to, f) {
  const t0 = performance.now(), D = 700;
  (function step(now) {
    const p = Math.min(1, (now - t0) / D);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = f(to * e);
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}

function renderHeat() {
  const W = periodW, base = page * W * 7;
  const ti = todayIdx(), sd = start.getDay();
  const tr = TRACKERS[cur], rec = data[cur];
  let h = '', lastM = -1, lastCol = -10;

  for (let c = 0; c < W; c++) {
    const d0 = addDays(start, base + c * 7);
    const m = d0.getFullYear() * 12 + d0.getMonth();
    if (m !== lastM) {
      if (c - lastCol >= 3) {
        const name = d0.toLocaleDateString(locale(),
          { month: 'short' });
        h += `<span class="hm-mon" style="grid-column:${c + 2};` +
          `grid-row:1">${name}</span>`;
        lastCol = c;
      }
      lastM = m;
    }
  }
  for (let r = 0; r < 7; r++) {
    const name = DAYS[lang][(sd + r) % 7];
    h += `<span class="hm-day" style="grid-column:1;` +
      `grid-row:${r + 2}">${name}</span>`;
  }
  for (let c = 0; c < W; c++) {
    for (let r = 0; r < 7; r++) {
      const idx = base + c * 7 + r;
      const key = iso(addDays(start, idx));
      const rc = rec[key];
      let cls = 'cell';
      if (idx > ti) {
        cls += ' fut';
      } else if (rc) {
        cls += ' c-' + tr.rate(rc.value);
        if (tr.kind === 'binary') cls += ' dot';
        if (filter !== 'all' && rc.cat !== filter) cls += ' dim';
      } else {
        cls += ' c-n';
      }
      if (idx === ti) cls += ' today';
      const dis = idx > ti ? ' disabled' : '';
      h += `<button class="${cls}" data-k="${key}" ` +
        `style="grid-column:${c + 2};grid-row:${r + 2}"` +
        `${dis}></button>`;
    }
  }
  const dense = W > 26 ? ' dense' : '';
  $('#heat').innerHTML =
    `<div class="heat-grid${dense}" style="--w:${W};` +
    `grid-template-columns:34px repeat(${W},minmax(0,1fr))">` +
    `${h}</div>`;
}

function renderLegend() {
  const tr = TRACKERS[cur];
  const dot = tr.kind === 'binary' ? ' dot' : '';
  let h = tr.legend.map(([c, l]) =>
    `<div class="lg"><i class="sw c-${c}${dot}"></i>` +
    `<span>${escHTML(l[lang])}</span></div>`
  ).join('');
  const q = tr.info
    ? '<button class="q" id="q" aria-label="?">?</button>' : '';
  h += '<div class="lg"><i class="sw c-n"></i>' +
    `<span>${escHTML(tr.empty[lang])}</span>${q}</div>`;
  $('#legend').innerHTML = h;
  $('#info').textContent = tr.info ? t('sleepInfo') : '';
  if (!tr.info) $('#info').classList.add('hidden');
}
$('#legend').onclick = e => {
  if (e.target.closest('#q')) $('#info').classList.toggle('hidden');
};

/* ===== Info-bulle ===== */
const tip = $('#tip');
$('#heat').addEventListener('mousemove', e => {
  const c = e.target.closest('.cell[data-k]');
  if (!c) { tip.style.opacity = 0; return; }
  const k = c.dataset.k, r = data[cur][k], tr = TRACKERS[cur];
  const line = r ? escHTML(valueText(tr, r)) : t('noEntry');
  tip.innerHTML =
    `<b>${escHTML(longDate(parseISO(k)))}</b>
${line}`;
  tip.style.opacity = 1;
  const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
  tip.style.left = Math.max(8, x) + 'px';
  tip.style.top = (e.clientY + 16) + 'px';
});
$('#heat').addEventListener('mouseleave', () => {
  tip.style.opacity = 0;
});
$('#heat').addEventListener('click', e => {
  const c = e.target.closest('.cell[data-k]');
  if (c && !c.disabled) {
    tip.style.opacity = 0;
    openEntry(c.dataset.k);
  }
});

/* ===== Fiche de saisie ===== */
function paintVal() {
  const tr = TRACKERS[cur], el = $('#e-val');
  el.textContent = fmtH(entryVal);
  el.className = 'tx-' + tr.rate(entryVal);
}
function openEntry(key) {
  const tr = TRACKERS[cur], ex = data[cur][key];
  editDate = key;
  entryVal = ex ? ex.value : tr.def;
  entryCat = ex ? ex.cat : (tr.cats ? tr.cats[0][0] : null);
  $('#e-title').textContent = tr.name[lang];
  $('#e-date').textContent = longDate(parseISO(key));
  $('#e-val-wrap').classList.toggle('hidden', tr.kind === 'binary');
  $('#e-cats').innerHTML = tr.cats
    ? tr.cats.map(([id, l]) => {
        const on = id === entryCat ? ' on' : '';
        return `<button class="chip${on}" data-c="${id}">` +
          `${escHTML(l[lang])}</button>`;
      }).join('')
    : '';
  $('#e-del').classList.toggle('hidden', !ex);
  if (tr.kind !== 'binary') paintVal();
  $('#entry-dlg').showModal();
}
$('#fab').onclick = () => {
  page = defaultPage();
  renderTracker();
  openEntry(iso(today0()));
};
$('#e-val-wrap').onclick = e => {
  const b = e.target.closest('[data-d]');
  if (!b) return;
  const tr = TRACKERS[cur];
  const v = entryVal + Number(b.dataset.d) * tr.step;
  entryVal = Math.min(tr.max, Math.max(0, v));
  paintVal();
};
$('#e-cats').onclick = e => {
  const b = e.target.closest('[data-c]');
  if (!b) return;
  entryCat = b.dataset.c;
  $$('#e-cats .chip').forEach(x => {
    x.classList.toggle('on', x === b);
  });
};
$('#e-save').onclick = () => {
  data[cur][editDate] = { value: entryVal, cat: entryCat };
  saveData();
  pulseKey = editDate;
  $('#entry-dlg').close();
  renderTracker();
};
$('#e-del').onclick = () => {
  delete data[cur][editDate];
  saveData();
  $('#entry-dlg').close();
  renderTracker();
};
$('#e-cancel').onclick = () => $('#entry-dlg').close();
$('#entry-dlg').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.close();
});

/* ===== Langue + fonctions console ===== */
$$('#lang-screen [data-lang]').forEach(b => {
  b.onclick = () => {
    lang = b.dataset.lang;
    localStorage.setItem('justdo-lang', lang);
    startApp();
  };
});

window.resetAll = function () {
  Object.keys(localStorage)
    .filter(k => k.startsWith('justdo-'))
    .forEach(k => localStorage.removeItem(k));
  location.reload();
};
window.demo = function (n = 120) {
  const tr = TRACKERS[cur], s = addDays(today0(), -n), rec = {};
  localStorage.setItem('justdo-start', iso(s));
  start = s;
  for (let i = 0; i <= n; i++) {
    if (Math.random() < 0.2) continue;
    const key = iso(addDays(s, i));
    let value;
    if (tr.kind === 'binary') {
      if (Math.random() < 0.5) continue;
      value = 1;
    } else if (cur === 'sleep') {
      value = Math.round((4.5 + Math.random() * 5.5) * 2) / 2;
    } else {
      value = Math.round(Math.random() * 4 * 4) / 4;
    }
    const cat = tr.cats
      ? tr.cats[Math.floor(Math.random() * tr.cats.length)][0]
      : null;
    rec[key] = { value, cat };
  }
  data[cur] = rec;
  saveData();
  page = defaultPage();
  renderTracker();
};
window.setDay = function (n = 5) {
  store.set('justdo-visits',
    { count: n, last: iso(addDays(today0(), -1)) });
  location.reload();
};

/* ===== Lancement ===== */
/* On attend que pomodoro.js et methodes.js soient chargés */
function boot() {
  if (lang) startApp();
  else $('#lang-screen').classList.remove('hidden');
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}