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
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-` +
  `${pad(d.getDate())}`;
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
const monday = d => addDays(d, -((d.getDay() + 6) % 7));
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

/* ===== Lien du serveur Discord ===== */
/* ===== Petit message en bas de l'écran =====
   Le même partout (Focus, Planifier, accueil), avec un bouton au besoin
   (« Annuler », « Reprendre »...). Un seul à la fois : le nouveau remplace
   l'ancien, donc rien ne se superpose. */
let toastEl = null, toastT = 0;
window.jdToast = (msg, label, fn, ms) => {
  clearTimeout(toastT);
  if (toastEl) toastEl.remove();
  const el = document.createElement('div');
  el.className = 'jd-toast';
  el.setAttribute('role', 'status');
  const sp = document.createElement('span');
  sp.textContent = msg;
  el.appendChild(sp);
  const drop = () => {
    clearTimeout(toastT);
    if (toastEl === el) toastEl = null;
    el.classList.add('out');
    setTimeout(() => el.remove(), 240);
  };
  if (label && fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = () => { drop(); fn(); };
    el.appendChild(b);
  } else {
    el.onclick = drop;
  }
  document.body.appendChild(el);
  toastEl = el;
  toastT = setTimeout(drop, ms || (label ? 6500 : 4200));
};

const DISCORD_URL = 'https://discord.gg/Gderw6Pk76';
window.JUSTDO_DISCORD_URL = DISCORD_URL;

/* ===== Mode Performance & Icône Opaque (Android / iOS) ===== */
const KPERF = 'justdo-perf';
let perfMode = !!store.get(KPERF, false);
function applyPerfMode(on) {
  perfMode = !!on;
  document.documentElement.classList.toggle('perf-mode', perfMode);
  store.set(KPERF, perfMode);
}
applyPerfMode(perfMode);

let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  /* le bouton remplace le guide, meme si Parametres est deja ouvert */
  if (curView === 'settings') renderSettings();
});

/* L'icone de l'iPhone doit etre opaque : fabriquee ici, seulement la ou elle
   sert (iPhone, app pas encore installee). Avant : a chaque ouverture, sur
   tous les appareils (80 ms de blocage sur un telephone lent). */
function initSolidAppIcon() {
  if (!isIOS || isInstalled()) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const sz = 512;
      const cv = document.createElement('canvas');
      cv.width = sz;
      cv.height = sz;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#07070c';
      ctx.fillRect(0, 0, sz, sz);
      ctx.drawImage(img, 0, 0, sz, sz);
      const dataUrl = cv.toDataURL('image/png');
      const ap = $('#apple-icon');
      if (ap) ap.href = dataUrl;
    } catch (e) {}
  };
  img.src = 'logo-square.png';
}

/* ===== Icônes vectorielles du tiroir ===== */
const NAV_ICO = {
  home: '<path d="M3 11l9-8 9 8"/>' +
    '<path d="M5 10v10h5v-6h4v6h5V10"/>',
  discord: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 ' +
    '8 0 1 1 21 12z"/>' +
    '<path d="M9 11h.01M15 11h.01"/>',
  prog: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  board: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/>' +
    '<path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/>',
  rank: '<path d="M12 3l8 5v8l-8 5-8-5V8z"/>' +
    '<path d="M12 8l4 2.5v5L12 18l-4-2.5v-5z"/>',
  sleep: '<path d="M21 12.8A9 9 0 1 1 11.2 3 ' +
    '7 7 0 0 0 21 12.8z"/>',
  gym: '<path d="M6.5 6.5L17.5 17.5M3 10l7-7M14 21l7-7' +
    'M2 6l4-4M18 22l4-4"/>',
  prod: '<rect x="2" y="6" width="20" height="12" rx="2.5"/>' +
    '<circle cx="12" cy="12" r="2.8"/>' +
    '<path d="M6 10v4M18 10v4"/>',
  custom: '<rect x="3" y="3" width="18" height="18" rx="4"/>' +
    '<path d="M9 12l2 2 4-4"/>',
  pomo: '<circle cx="12" cy="13" r="8"/>' +
    '<path d="M12 9v4l2.5 2M9 2h6"/>',
  meth: '<path d="M12 5.5A3 3 0 0 0 6.5 7a3.2 3.2 0 0 0-2.5 ' +
    '3.2 3.2 3.2 0 0 0 1.2 2.5A3.2 3.2 0 0 0 6.5 18 3 3 0 0 ' +
    '0 12 18.5"/>' +
    '<path d="M12 5.5A3 3 0 0 1 17.5 7a3.2 3.2 0 0 1 2.5 ' +
    '3.2 3.2 3.2 0 0 1-1.2 2.5A3.2 3.2 0 0 1 17.5 18 3 3 0 0 ' +
    '1 12 18.5"/>' +
    '<path d="M12 5.5v13M9 10c1 0 1.5.8 1.5 1.8M15 10c-1 ' +
    '0-1.5.8-1.5 1.8"/>',
  plan: '<rect x="3" y="4" width="18" height="18" rx="3"/>' +
    '<path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01' +
    'M16 14h.01M8 18h.01M12 18h.01"/>',
  settings: '<circle cx="12" cy="12" r="3"/>' +
    '<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1' +
    '-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 ' +
    '0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 ' +
    '1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65' +
    ' 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4' +
    'h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-' +
    '.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08' +
    'a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0' +
    ' 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 ' +
    '2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 ' +
    '1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'
};
/* Planifier en mode Liste (planning.js) : autre nom, autre icone */
NAV_ICO.planList = '<rect x="3" y="3" width="18" height="18" rx="3"/>' +
  '<path d="M7 8.5l1.5 1.5L11 7.5M7 15l1.5 1.5L11 14M14 9h4M14 15.5h4"/>';
const planIsList = () => {
  try {
    const p = JSON.parse(localStorage.getItem('justdo-discipline-plan') || 'null');
    return !!(p && p.mode === 'list');
  } catch (e) { return false; }
};
const icoOf = v => (v === 'plan' && planIsList()
  ? NAV_ICO.planList : NAV_ICO[v] || NAV_ICO.custom);
const navBtnHTML = (v, label) => {
  const p = icoOf(v);
  const ico = c => `<svg class="nav-ico${c}" viewBox="0 0 24 24" ` +
    `aria-hidden="true">${p}</svg>`;
  /* Progres : fleche rouge et verte superposees (orga.css, .pg) */
  return (v === 'prog' ? `<i class="pg">${ico('') + ico(' pg2')}</i>` : ico('')) +
    `<span class="nav-tx">${escHTML(label)}</span>`;
};

/* ===== Textes FR / EN ===== */
const I18N = {
  fr: {
    habit: 'Habit Tracker',
    work: 'Études et travail',
    study: 'Méthodes de révision',
    plan: 'Planifier la discipline',
    planList: 'Tâches pour aujourd\'hui',
    settings: 'Paramètres',
    home: 'Aujourd\'hui',
    soon: 'Bientôt', day: 'Jour',
    fab: "+ Aujourd'hui", p3: '3 mois', p6: '6 mois',
    p12: '1 an', all: 'Tout',
    save: 'Enregistrer', cancel: 'Annuler', del: 'Supprimer',
    streak: 'Jours d\'affilée', best: 'Record d\'affilée',
    logged: 'Jours enregistrés', avg: 'Moyenne',
    sessions: 'Séances', last7: '7 derniers jours',
    days: 'jours', dayOne: 'jour', noEntry: 'Aucun enregistrement',
    sleepInfo:
      'Dormir peu, de façon répétée, réduit la concentration, ' +
      'la mémoire et la gestion des émotions, augmente la ' +
      'fatigue et le stress, et fait moins bien consolider ce ' +
      'que tu as révisé (la mémoire se fixe pendant le ' +
      'sommeil). À ton âge, viser 8 à 10 h par nuit est ' +
      "recommandé. Ce n'est pas un avis médical.",
    tabHome: 'Aujourd\'hui',
    wkNone: 'rien encore', perNight: '/ nuit',
    tabHabit: 'Suivi', tabPomo: 'Focus', tabProg: 'Progrès',
    tabMeth: 'Méthodes', tabMenu: 'Menu',
    trkNew: '+ Nouveau tableau', trkSoon: 'Bientôt plus',
    trkTitleNew: 'Nouveau tableau',
    trkTitleEdit: 'Modifier le tableau',
    trkName: 'Nom du tableau', trkNamePh: 'Ex. Lecture',
    trkDefault: 'Mon tableau',
    trkType: 'Type', typeHours: 'En heures',
    typeYes: 'Oui / non',
    trkGoal: 'Objectif par jour', trkColor: 'Couleur',
    hintHours:
      "Vert à l'objectif, jaune à la moitié, rouge en dessous.",
    hintYes: 'Une case colorée pour chaque jour fait.',
    trkDel: 'Supprimer le tableau',
    trkSure: 'Confirmer la suppression',
    create: 'Créer', edit: 'Modifier',
    daysDone: 'Jours faits',
    sessEdit: 'Changer mes activités',
    sessTitle: 'Changer mes activités',
    sessNew: '+ Nouvelle activité',
    sessName: "Nom de l'activité",
    sessDefault: 'Nouvelle activité',
    sessHint:
      'Une activité supprimée laisse ses anciennes cases en gris.',
    sessNone: 'Crée une activité pour pouvoir la choisir.',
    sessMulti: 'Tu peux en choisir plusieurs.',
    weeksRow: 'Semaines d\'affilée', bestWeek: 'Meilleure semaine',
    sess1: 'séance', sessN: 'séances',
    fabEdit: 'Modifier aujourd\'hui',
    sessAdd: '+ Ajouter', sessAddPh: 'Foot, danse, vélo…',
    dayY: 'Hier', dayT: 'Aujourd\'hui', bedAt: 'Couché', upAt: 'Levé',
    focusOf: 'Focus : ', entDel: 'Supprimé.', undo: 'Annuler',
    oldSession: 'Ancienne activité',
    perfTitle: 'Mode performance',
    perfDesc:
      'À activer si l\'app rame ou fait chauffer ton téléphone : ' +
      'moins d\'effets, la même app.',
    perfOn: 'Activé',
    perfOff: 'Désactivé',
    dcTitle: 'Communauté Discord',
    dcDesc:
      'Rejoins le serveur pour partager ta progression et ' +
      'poser tes questions. Tu y viens quand tu veux.',
    dcBtn: 'Rejoindre le Discord',
    andTag: 'Android · Chrome / Brave',
    andTitle: "Installer l'application sur Android",
    andS1:
      'Ouvre ce site dans Chrome ou Brave sur ton téléphone Android.',
    andS2:
      'Appuie sur le menu (les 3 points en haut à droite ou en bas).',
    andS3:
      "Sélectionne « Installer l'application » (ou « Ajouter à " +
      "l'écran d'accueil ») puis confirme.",
    andS4:
      "Lance Just do depuis ton écran d'accueil : l'application " +
      's’ouvre en plein écran, sans barre de recherche.',
    andBtn: "Installer l'application maintenant",
    iosTag: 'iPhone / iPad · Safari',
    iosTitle: "Installer l'application sur iOS",
    iosS1:
      'Ouvre ce site dans le navigateur Safari sur ton iPhone.',
    iosS2:
      'Appuie sur le bouton Partager (le carré avec une flèche ' +
      'vers le haut en bas de l’écran).',
    iosS3:
      "Fais défiler le menu et appuie sur « Sur l'écran d'accueil ».",
    iosS4:
      'Appuie sur « Ajouter » en haut à droite : Just do apparaît ' +
      "sur ton écran d'accueil en plein écran."
  },
  en: {
    habit: 'Habit Tracker',
    work: 'Study and work',
    study: 'Study methods',
    plan: 'Plan Discipline',
    planList: 'Tasks for today',
    settings: 'Settings',
    home: 'Today',
    soon: 'Soon', day: 'Day',
    fab: '+ Today', p3: '3 months', p6: '6 months',
    p12: '1 year', all: 'All',
    save: 'Save', cancel: 'Cancel', del: 'Delete',
    streak: 'Days in a row', best: 'Best run',
    logged: 'Days logged', avg: 'Average',
    sessions: 'Workouts', last7: 'Last 7 days',
    days: 'days', dayOne: 'day', noEntry: 'No entry',
    sleepInfo:
      'Repeatedly sleeping too little reduces focus, memory ' +
      'and emotional control, increases tiredness and stress, ' +
      'and weakens how well you retain what you studied ' +
      '(memory is consolidated during sleep). At your age, ' +
      '8 to 10 hours a night is recommended. ' +
      'This is not medical advice.',
    tabHome: 'Today',
    wkNone: 'nothing yet', perNight: '/ night',
    tabHabit: 'Track', tabPomo: 'Focus', tabProg: 'Progress',
    tabMeth: 'Methods', tabMenu: 'Menu',
    trkNew: '+ New tracker', trkSoon: 'More soon',
    trkTitleNew: 'New tracker',
    trkTitleEdit: 'Edit tracker',
    trkName: 'Tracker name', trkNamePh: 'E.g. Reading',
    trkDefault: 'My tracker',
    trkType: 'Type', typeHours: 'In hours',
    typeYes: 'Yes / no',
    trkGoal: 'Daily goal', trkColor: 'Colour',
    hintHours:
      'Green at the goal, yellow at half, red below.',
    hintYes: 'One coloured square for each day done.',
    trkDel: 'Delete tracker',
    trkSure: 'Confirm deletion',
    create: 'Create', edit: 'Edit',
    daysDone: 'Days done',
    sessEdit: 'Change my activities',
    sessTitle: 'Change my activities',
    sessNew: '+ New activity',
    sessName: 'Activity name',
    sessDefault: 'New activity',
    sessHint:
      'A deleted activity leaves its old squares in grey.',
    sessNone: 'Create an activity to be able to pick it.',
    sessMulti: 'You can pick several.',
    weeksRow: 'Weeks in a row', bestWeek: 'Best week',
    sess1: 'workout', sessN: 'workouts',
    fabEdit: 'Edit today',
    sessAdd: '+ Add', sessAddPh: 'Football, dance, cycling…',
    dayY: 'Yesterday', dayT: 'Today', bedAt: 'In bed', upAt: 'Up',
    focusOf: 'Focus: ', entDel: 'Deleted.', undo: 'Undo',
    oldSession: 'Old activity',
    perfTitle: 'Performance mode',
    perfDesc:
      'Turn it on if the app lags or heats up your phone: ' +
      'fewer effects, same app.',
    perfOn: 'Enabled',
    perfOff: 'Disabled',
    dcTitle: 'Discord community',
    dcDesc:
      'Join the server to share your progress and ask your ' +
      'questions. Come by whenever you like.',
    dcBtn: 'Join the Discord',
    andTag: 'Android · Chrome / Brave',
    andTitle: 'Install the app on Android',
    andS1:
      'Open this website in Chrome or Brave on your Android phone.',
    andS2:
      'Tap the browser menu icon (the 3 dots at the top or bottom).',
    andS3:
      'Tap "Install app" (or "Add to Home screen") and confirm.',
    andS4:
      'Open Just do from your home screen: it launches in full ' +
      'screen without the browser address bar.',
    andBtn: 'Install app now',
    iosTag: 'iPhone / iPad · Safari',
    iosTitle: 'Install the app on iOS',
    iosS1:
      'Open this website in Safari on your iPhone or iPad.',
    iosS2:
      'Tap the Share button (the square with an upward arrow at ' +
      'the bottom of the screen).',
    iosS3:
      'Scroll down the list and tap "Add to Home Screen".',
    iosS4:
      'Tap "Add" in the top right corner: Just do now opens in ' +
      'full screen from your home screen.'
  }
};
/* Typographie : les signes doubles restent colles a leur mot, jamais seuls
   en debut ou en fin de ligne sur un petit ecran */
Object.keys(I18N.fr).forEach(k => {
  const v = I18N.fr[k];
  if (typeof v !== 'string') return;
  I18N.fr[k] = v.replace(/ ([?!:;»])/g, '\u00A0$1').replace(/« /g, '«\u00A0');
});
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
    kind: 'hours', max: 14, step: 0.5, def: 8,
    presets: [6, 7, 7.5, 8, 8.5, 9],
    info: true, cats: null,
    rate: v => {
      if (v >= 8 && v <= 9) return 'gd';
      if ((v >= 7 && v < 8) || (v > 9 && v <= 10)) return 'g';
      if ((v >= 6 && v < 7) || (v > 10 && v <= 11)) return 'y';
      return 'r';
    },
    legend: [
      ['gd', { fr: '8 – 9 h (Optimal)',
        en: '8 – 9 h (Optimal)' }],
      ['g', { fr: '7 – 8 h ou 9 – 10 h',
        en: '7 – 8 h or 9 – 10 h' }],
      ['y', { fr: '6 – 7 h ou 10 – 11 h',
        en: '6 – 7 h or 10 – 11 h' }],
      ['r', { fr: '< 6 h ou > 11 h',
        en: '< 6 h or > 11 h' }]
    ],
    empty: { fr: 'Pas noté', en: 'Not logged' }
  },
  gym: {
    name: { fr: 'Sport', en: 'Workout' },
    kind: 'binary', def: 1, cnt: 'sessions',
    cats: [],
    rate: () => 'r',
    legend: [],
    empty: { fr: 'Pas de séance', en: 'No workout' }
  },
  prod: {
    name: { fr: 'Productivité', en: 'Productivity' },
    kind: 'hours', max: 24, step: 0.25, def: 2,
    presets: [0.5, 1, 2, 3, 4, 6],
    cats: null,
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
/* Activites d'un jour de sport : plusieurs possibles (cats), l'ancien
   format n'en avait qu'une (cat), toujours rempli pour la compatibilite */
const catsOf = r => {
  if (!r) return [];
  if (Array.isArray(r.cats) && r.cats.length) return r.cats;
  return r.cat ? [r.cat] : [];
};
/* nombre de seances d'un jour : au moins 1 si le jour est note */
const sessCount = r => Math.max(1, catsOf(r).length);
const valueText = (tr, r) => {
  if (tr.kind === 'binary') {
    if (tr === TRACKERS.gym) {
      const names = catsOf(r).map(id => catLabel(tr, id) || t('oldSession'));
      return names.length ? names.join(' + ') : t('oldSession');
    }
    return tr.name[lang];
  }
  return fmtH(r.value);
};

/* ===== Configuration personnelle (justdo-cfg) ===== */
const KCFG = 'justdo-cfg';
const PAL = [
  '#ff6b6b', '#ff9f5a', '#f2c14e', '#4fd1a1', '#4cc3e8',
  '#6c8cff', '#b07cff', '#ff7ab8', '#9aa4b2', '#f2f2f2'
];
const BAD_COLOR = '#8b8b8b';
const DEF_COLORS = {
  push: '#ff6b6b', pull: '#6c8cff', legs: '#4fd1a1',
  cardio: '#f2c14e', other: '#b07cff'
};
const safeColor = c =>
  (/^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : BAD_COLOR);
let cfg = null;
/* mine = changement voulu : date, pour que l'autre appareil le reprenne */
const saveCfg = mine => {
  if (mine) cfg.at = Date.now();
  store.set(KCFG, cfg);
};

function defaultSessions() {
  const fr = lang === 'fr';
  return [
    ['push', 'Push', '#ff6b6b'],
    ['pull', 'Pull', '#6c8cff'],
    ['legs', fr ? 'Jambes' : 'Legs', '#4fd1a1'],
    ['cardio', 'Cardio', '#f2c14e'],
    ['other', fr ? 'Autre' : 'Other', '#b07cff']
  ].map(([id, name, color]) => ({ id, name, color }));
}

function loadCfg() {
  let c = store.get(KCFG, null);
  if (!c || typeof c !== 'object') c = {};
  if (!Array.isArray(c.sessions)) c.sessions = defaultSessions();
  c.sessions = c.sessions
    .filter(s => s && typeof s.id === 'string')
    .map(s => {
      let col = safeColor(s.color);
      if (col === BAD_COLOR && DEF_COLORS[s.id]) {
        col = DEF_COLORS[s.id];
      }
      return {
        id: s.id,
        name: String(s.name || s.id).slice(0, 24),
        color: col
      };
    });
  const u = c.custom;
  if (u && typeof u === 'object' && u.name) {
    let ucol = safeColor(u.color);
    if (ucol === BAD_COLOR) ucol = PAL[5];
    c.custom = {
      name: String(u.name).slice(0, 24),
      type: u.type === 'binary' ? 'binary' : 'hours',
      goal: Math.min(16, Math.max(0.5, Number(u.goal) || 2)),
      color: ucol,
      at: Number(u.at) || 0
    };
  } else {
    c.custom = null;
  }
  cfg = c;
  if (cfg.custom &&
      (!data.custom || typeof data.custom !== 'object')) {
    data.custom = {};
  }
  saveCfg();
  syncTrackers();
}

const sessionColor = id => {
  const s = cfg.sessions.find(x => x.id === id);
  return s ? s.color : null;
};

/* Met TRACKERS à jour d'après la config */
function syncTrackers() {
  TRACKERS.gym.cats = cfg.sessions.map(
    s => [s.id, { fr: s.name, en: s.name }]
  );
  const c = cfg.custom;
  if (!c) { delete TRACKERS.custom; return; }
  const nm = { fr: c.name, en: c.name };
  const none = { fr: 'Aucun enregistrement', en: 'No entry' };
  if (c.type === 'hours') {
    const g = c.goal, h = g / 2;
    const L = s => ({ fr: s, en: s });
    TRACKERS.custom = {
      name: nm, kind: 'hours', max: 16, step: 0.25, def: g,
      presets: [h, g, g * 1.5],
      cats: null, goal: g, color: c.color,
      rate: v => (v >= g ? 'g' : v >= h ? 'y' : 'r'),
      legend: [
        ['g', L(`${fmtH(g)} +`)],
        ['y', L(`${fmtH(h)} – ${fmtH(g)}`)],
        ['r', L(`< ${fmtH(h)}`)]
      ],
      empty: none
    };
  } else {
    TRACKERS.custom = {
      name: nm, kind: 'binary', def: 1, cats: null,
      color: c.color, cnt: 'daysDone',
      rate: () => 'g', legend: [], empty: none
    };
  }
}

/* ===== État ===== */
let lang = localStorage.getItem('justdo-lang');
if (lang !== 'fr' && lang !== 'en') lang = null;

let data = store.get('justdo-data', {});
['sleep', 'gym', 'prod'].forEach(k => {
  if (!data[k] || typeof data[k] !== 'object') data[k] = {};
});
const saveData = () => store.set('justdo-data', data);

/* Journal des corrections et des suppressions { 'sleep|date': quand },
   synchronise (compte.js) : sans lui, l'autre appareil remettait l'ancienne
   valeur. Une simple nouvelle saisie n'a pas besoin d'y etre. */
const KLOG = 'justdo-data-log';
function markEdit(v, k, old) {
  const log = store.get(KLOG, null) || {};
  const id = v + '|' + k, now = Date.now();
  if (old === undefined && !log[id]) return;
  if (old !== undefined && data[v] && JSON.stringify(old) === JSON.stringify(data[v][k])) return;
  log[id] = now;
  Object.keys(log).forEach(x => { if (now - log[x] > 365 * 864e5) delete log[x]; });
  store.set(KLOG, log);
}

const small = () =>
  !!(window.matchMedia && matchMedia('(max-width: 700px)').matches);

let start = null, visits = null;
let cur = 'sleep', page = 0, filter = 'all';
let periodW = small() ? 13 : 26;
let editDate = null, entryVal = 0, entryCat = null, entryCats = [];
let pulseKey = null, animHeat = false, lastHabit = 'sleep';
let lastStats = [];   /* chiffres affichés, pour « Exporter mes résultats » */

const APP_VERSION = '1.10.0';
const KLAST = 'justdo-last-view';
const TABSEL = '#tabbar [data-go]';

/* ===== Vue Paramètres (Performance, Discord, Tutos) ===== */
/* Installer l'app : seulement ce qui sert a CE telephone. Deja installee :
   rien. Sur ordinateur : les deux guides, replies. */
const UA = navigator.userAgent;
const isIOS = /iphone|ipad|ipod/i.test(UA) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(UA);
const isInstalled = () => navigator.standalone === true ||
  (!!window.matchMedia && matchMedia('(display-mode: standalone)').matches);
function installHTML() {
  if (isInstalled()) return '';
  const guide = (p, btn) => '<div class="st-card">' +
    `<span class="st-tag">${escHTML(t(p + 'Tag'))}</span>` +
    `<div class="st-title">${escHTML(t(p + 'Title'))}</div>` +
    (btn && deferredPrompt ? '' : '<ol class="st-steps">' + [1, 2, 3, 4].map(n =>
      `<li class="st-step"><span class="st-num">${n}</span>` +
      `<span>${escHTML(t(p + 'S' + n))}</span></li>`).join('') + '</ol>') +
    (btn && deferredPrompt ? '<button type="button" id="st-install-android" ' +
      `class="primary st-install-btn">${escHTML(t('andBtn'))}</button>` : '') + '</div>';
  const head = `<h3 class="st-h">${escHTML(L('Installer l\'app', 'Install the app'))}</h3>`;
  if (isIOS) return head + guide('ios');
  if (isAndroid) return head + guide('and', true);
  return `<details class="st-more"><summary>${escHTML(L(
    'Installer sur ton téléphone', 'Install on your phone'))}</summary>` +
    `<div class="st-grid">${guide('and', true)}${guide('ios')}</div></details>`;
}

function renderSettings() {
  const box = $('#settings-view');
  if (!box) return;
  const on = perfMode;
  const NT = window.JustDoNotif;
  box.innerHTML =
    '<div class="st-stack">' +
    `<h3 class="st-h">${escHTML(L('Rappels', 'Reminders'))}</h3>` +
    (NT ? NT.cardHTML() : '') +
    installHTML() +
    `<h3 class="st-h">${escHTML(L('Tes données', 'Your data'))}</h3>` +
    backupCardHTML() +
    `<h3 class="st-h">${escHTML(L('Affichage', 'Display'))}</h3>` +
    '<div class="st-card">' +
    `<div class="st-perf-row"><div class="st-title">${escHTML(L('Langue', 'Language'))}</div>` +
    '<div class="st-lang" id="st-lang">' + [['fr', 'Français'], ['en', 'English']].map(x =>
      `<button type="button" data-l="${x[0]}" class="${lang === x[0] ? 'on' : ''}" ` +
      `aria-pressed="${lang === x[0]}">${x[1]}</button>`).join('') + '</div></div></div>' +
    '<div class="st-card">' +
    '<div class="st-perf-row">' +
    '<div>' +
    `<div class="st-title">${escHTML(t('perfTitle'))}</div>` +
    `<p class="st-desc">${escHTML(t('perfDesc'))}</p>` +
    '</div>' +
    `<button type="button" id="st-perf-btn" ` +
    `class="st-toggle-btn${on ? ' is-on' : ''}">` +
    `${escHTML(on ? t('perfOn') : t('perfOff'))}` +
    '</button>' +
    '</div>' +
    '</div>' +
    `<h3 class="st-h">${escHTML(L('Communauté', 'Community'))}</h3>` +
    '<div class="st-card">' +
    '<div class="st-perf-row">' +
    '<div>' +
    `<div class="st-title">${escHTML(t('dcTitle'))}</div>` +
    `<p class="st-desc">${escHTML(t('dcDesc'))}</p>` +
    '</div>' +
    '<button type="button" id="st-discord" ' +
    'class="primary st-install-btn">' +
    `${escHTML(t('dcBtn'))}</button>` +
    '</div>' +
    '</div>' +
    '<p class="st-links">' +
    `<a href="#" id="st-keys">${escHTML(L('Raccourcis', 'Shortcuts'))}</a>` +
    `<a href="tuto.html?lang=${lang}">${escHTML(L('Tuto Planifier', 'Plan tutorial'))}</a>` +
    `<a href="trailer.html?lang=${lang}">${escHTML(L('Bande-annonce', 'Trailer'))}</a>` +
    `<a href="pub.html?lang=${lang}">${escHTML(L('Pub « Break the cycle »', 'Ad "Break the cycle"'))}</a>` +
    `<a href="confidentialite.html?lang=${lang}">${escHTML(L('Confidentialité', 'Privacy'))}</a>` +
    '</p>' +
    `<p class="st-ver">Just do · v${APP_VERSION}</p>` +
    '</div>';

  bindBackup(box);
  if (NT) NT.bind(box, renderSettings);
  /* la langue touche tous les ecrans : l'app se relance, ici meme */
  $('#st-lang', box).onclick = e => {
    const b = e.target.closest('[data-l]');
    if (!b || b.dataset.l === lang) return;
    localStorage.setItem('justdo-lang', b.dataset.l);
    location.hash = 'settings';
    location.reload();
  };
  const kBtn = $('#st-keys', box);
  if (kBtn) {
    kBtn.onclick = (e) => {
      e.preventDefault();
      if (window.JustDoRaccourcis) window.JustDoRaccourcis.help();
    };
  }
  const pBtn = $('#st-perf-btn', box);
  if (pBtn) {
    pBtn.onclick = () => {
      applyPerfMode(!perfMode);
      renderSettings();
    };
  }
  const dBtn = $('#st-discord', box);
  if (dBtn) {
    dBtn.onclick = () => {
      window.open(DISCORD_URL, '_blank', 'noopener');
    };
  }
  const iBtn = $('#st-install-android', box);
  if (iBtn) {
    iBtn.onclick = async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) {}
      deferredPrompt = null;
      iBtn.classList.add('hidden');
    };
  }
}

/* ===== Sauvegarde / restauration de la progression =====
   Toutes les cles justdo-* du telephone dans un fichier JSON, sauf la
   session de connexion (jeton personnel, jamais dans un fichier). */
const L = (fr, en) => (lang === 'en' ? en : fr);
const BK_SKIP = ['justdo-auth-session', 'justdo-sync-reload', 'justdo-sync-meta', 'justdo-device'];
let bkPending = null;

function backupCardHTML() {
  const p = bkPending;
  return '<div class="st-card">' +
    '<div class="st-perf-row">' +
    '<div>' +
    `<div class="st-title">${escHTML(L('Sauvegarde', 'Backup'))}</div>` +
    `<p class="st-desc">${escHTML(p
      ? L(`Remplacer ta progression actuelle par la sauvegarde du ${p.when} ? ` +
        'Cette action est définitive.',
        `Replace your current progress with the backup from ${p.when}? ` +
        'This cannot be undone.')
      : L('Garde une copie de toute ta progression (suivis, Pomodoro, ' +
        'planning, rangs) dans un fichier, ou restaure-la sur un autre ' +
        'téléphone.', 'Keep a copy of all your progress (trackers, ' +
        'Pomodoro, plan, ranks) in a file, or restore it on another ' +
        'phone.'))}</p>` +
    '</div>' +
    '<div class="st-bk-btns">' +
    (p
      ? `<button type="button" id="st-bk-ok" class="primary">${escHTML(L('Restaurer', 'Restore'))}</button>` +
        `<button type="button" id="st-bk-no" class="ghost">${escHTML(t('cancel'))}</button>`
      : `<button type="button" id="st-bk-exp" class="primary">${escHTML(L('Exporter', 'Export'))}</button>` +
        `<label class="ghost st-bk-imp">${escHTML(L('Importer', 'Import'))}` +
        '<input type="file" id="st-bk-file" accept="application/json,.json" hidden></label>') +
    '</div>' +
    '</div>' +
    '</div>';
}

function bindBackup(box) {
  const exp = $('#st-bk-exp', box);
  if (exp) {
    exp.onclick = () => {
      const out = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('justdo-') === 0 && BK_SKIP.indexOf(k) < 0) {
          out[k] = localStorage.getItem(k);
        }
      }
      const file = JSON.stringify({
        app: 'justdo', version: APP_VERSION, date: new Date().toISOString(),
        data: out
      }, null, 1);
      const url = URL.createObjectURL(
        new Blob([file], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'justdo-sauvegarde-' + iso(today0()) + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    };
  }
  const inp = $('#st-bk-file', box);
  if (inp) {
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const j = JSON.parse(String(rd.result || ''));
          if (!j || j.app !== 'justdo' || !j.data ||
              typeof j.data !== 'object') throw new Error('format');
          const keys = Object.keys(j.data).filter(k =>
            k.indexOf('justdo-') === 0 && BK_SKIP.indexOf(k) < 0 &&
            typeof j.data[k] === 'string');
          if (!keys.length) throw new Error('vide');
          const d = new Date(j.date);
          bkPending = {
            data: j.data, keys: keys,
            when: isNaN(d) ? '?' : d.toLocaleDateString(
              lang === 'en' ? 'en-GB' : 'fr-FR')
          };
        } catch (e) {
          bkPending = null;
          alert(L('Ce fichier n\'est pas une sauvegarde Just do.',
            'This file is not a Just do backup.'));
        }
        renderSettings();
      };
      rd.readAsText(f);
    };
  }
  const ok = $('#st-bk-ok', box);
  if (ok) {
    ok.onclick = () => {
      const p = bkPending;
      bkPending = null;
      if (!p) return;
      try {
        p.keys.forEach(k => localStorage.setItem(k, p.data[k]));
      } catch (e) {
        alert(L('Restauration impossible (stockage plein).',
          'Restore failed (storage full).'));
        return;
      }
      location.reload();
    };
  }
  const no = $('#st-bk-no', box);
  if (no) no.onclick = () => { bkPending = null; renderSettings(); };
}

/* Pages hors tableaux */
const BUILTIN = {
  pomo: {
    el: '#pomo-view',
    title: () => 'Pomodoro',
    show: () => { if (window.pomoShow) window.pomoShow(); }
  },
  plan: {
    el: '#plan-view',
    title: () => t(planIsList() ? 'planList' : 'plan'),
    show: () => { if (window.planShow) window.planShow(); }
  },
  settings: {
    el: '#settings-view',
    title: () => t('settings'),
    show: () => renderSettings()
  }
};
const extras = () =>
  Object.assign({}, BUILTIN, window.EXTRA_VIEWS || {});
const isView = v =>
  typeof v === 'string' && (!!TRACKERS[v] || !!extras()[v]);

/* Le tableau commence un lundi, et jamais après une donnée : « Hier » noté
   le premier jour, ou un compte retrouvé sur un nouveau téléphone, restent
   visibles. La date enregistrée ne change pas. */
function setStart() {
  let s = (localStorage.getItem('justdo-start') || '').replace(/"/g, '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) s = iso(today0());
  const old = iso(addDays(today0(), -1100));
  Object.keys(TRACKERS).concat('custom').forEach(v => {
    Object.keys(data[v] || {}).forEach(k => {
      if (k < s && k >= old && /^\d{4}-\d{2}-\d{2}$/.test(k)) s = k;
    });
  });
  start = monday(parseISO(s));
}
const todayIdx = () => diffDays(today0(), start);
const defaultPage = () =>
  Math.max(0, Math.floor(todayIdx() / (periodW * 7)));

/* ===== Démarrage ===== */
function startApp() {
  $('#lang-screen').classList.add('hidden');
  $('#app').classList.remove('hidden');
  document.documentElement.lang = lang;

  /* Icone iOS (canvas 512 px + encodage PNG) : faite quand le
     telephone est libre, plus pendant le demarrage */
  if (window.requestIdleCallback) {
    requestIdleCallback(initSolidAppIcon, { timeout: 4000 });
  } else {
    setTimeout(initSolidAppIcon, 1500);
  }
  loadCfg();

  let s = (localStorage.getItem('justdo-start') || '')
    .replace(/"/g, '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    s = iso(today0());
    localStorage.setItem('justdo-start', s);
  }
  setStart();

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
  tickRing();
  setInterval(tickRing, 60000);

  let v = 'sleep';
  if (isView('home')) {
    v = 'home';
  } else if (!firstToday) {
    const saved = store.get(KLAST, 'sleep');
    if (isView(saved)) v = saved;
  }
  /* retour du tuto (tuto.html -> index.html#plan) : on ouvre la page */
  const hv = (location.hash || '').slice(1);
  if (hv && isView(hv)) {
    v = hv;
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) { /* ignore */ }
  }
  setView(v);
}

/* Badge en haut : LA série (serie.js), la même que les rangs et le
   classement. Elle part du compteur de jours qu'affichait le badge, puis
   avance avec les actions ; les jokers couvrent les oublis. Un toucher
   ouvre le détail. */
let lastBadge = '';
function paintStreak() {
  const b = $('#day-badge');
  if (!b) return;
  let n = 0, j = 0, on = false;
  try {
    const r = window.JustDoSerie && window.JustDoSerie.get();
    if (r) { n = r.count; j = r.jokers; on = r.todayOn; }
  } catch (e) { /* ignore */ }
  const txt = lang === 'en'
    ? `${n}-day streak`
    : `${n} ${n > 1 ? 'jours' : 'jour'} de série`;
  /* sur telephone, la barre tient sur une ligne : le nombre et la flamme
     remplacent la phrase (ui.css) */
  const html = '<span class="db-t">' + txt + '</span>' +
    '<span class="db-n" aria-hidden="true">' + n + '<svg viewBox="0 0 24 24">' +
    '<path d="M12 2.5c.6 3.6 4.9 5.6 4.9 10.6A4.9 4.9 0 0 1 12 18a4.9 4.9 0 0 1-4.9-4.9' +
    'c0-2.5 1.4-3.9 2.5-5 .2 1.7 1 2.8 2.1 3.3C11.4 8.7 11.2 5.3 12 2.5z"/></svg></span>' +
    (j ? '<span class="db-j" aria-label="jokers">' + '<i></i>'.repeat(j) + '</span>' : '');
  if (html !== lastBadge) { lastBadge = html; b.innerHTML = html; }
  b.classList.toggle('db-off', !on && n > 0);
}
$('#day-badge').setAttribute('role', 'button');
$('#day-badge').setAttribute('tabindex', '0');
$('#day-badge').onclick = () => {
  if (window.JustDoSerie) window.JustDoSerie.sheet();
};
window.paintStreak = paintStreak;
window.addEventListener('load', paintStreak);
document.addEventListener('justdo:entry', () => setTimeout(paintStreak, 0));

/* Anneau autour du badge : part de la journée écoulée */
function tickRing() {
  paintStreak();
  const n = new Date();
  const p = (n.getHours() * 60 + n.getMinutes()) / 14.4;
  $('#day-badge').style.setProperty('--p', p.toFixed(1));
}

function navLabel(v) {
  if (v === 'home') return t('home');
  if (v === 'pomo') return 'Pomodoro';
  if (v === 'meth') return t('study');
  if (v === 'plan') return t(planIsList() ? 'planList' : 'plan');
  if (v === 'settings') return t('settings');
  if (TRACKERS[v]) return TRACKERS[v].name[lang];
  const ex = extras()[v];
  return ex ? ex.title() : v;
}

function applyStatic() {
  $$('[data-t]').forEach(e => {
    e.textContent = t(e.dataset.t);
  });
  $$('.nav-item[data-view]').forEach(b => {
    const v = b.dataset.view;
    b.innerHTML = navBtnHTML(v, navLabel(v));
  });
  $$('#tabbar .pg svg').forEach(s => { s.innerHTML = NAV_ICO.prog; });
  $$('#focus-sw [data-fs]').forEach(b => {
    b.textContent = b.dataset.fs === 'meth' ? t('tabMeth') : 'Pomodoro';
  });
  const tabHomeSvg = $('#tabbar [data-go="home"] svg');
  if (tabHomeSvg) tabHomeSvg.innerHTML = NAV_ICO.home;
  paintStreak();
  renderCustomNav();
}

/* Entrée du tableau perso dans le tiroir + bouton d'ajout */
function renderCustomNav() {
  const box = $('#custom-nav');
  const c = cfg.custom;
  box.innerHTML = c
    ? '<button class="nav-item" data-view="custom"></button>'
    : '';
  const b = $('.nav-item', box);
  if (b) {
    b.innerHTML = navBtnHTML('custom', c.name);
    b.onclick = () => setView('custom');
  }
  const add = $('#trk-add');
  add.textContent = c ? t('trkSoon') : t('trkNew');
  add.disabled = !!c;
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
window.closeDrawer = closeDrawer;
window.setView = setView;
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
$('#trk-add').onclick = () => {
  if (cfg.custom) return;
  closeDrawer();
  openCustom(true);
};

/* Barre du bas (mobile) */
function goTab(g) {
  if (g === 'menu') { openDrawer(); return; }
  if (g === 'habit') {
    setView(TRACKERS[lastHabit] ? lastHabit : 'sleep');
    return;
  }
  if (isView(g)) setView(g);
}
$$(TABSEL).forEach(b => {
  b.onclick = () => goTab(b.dataset.go);
});
$$('#focus-sw [data-fs]').forEach(b => {
  b.onclick = () => setView(b.dataset.fs);
});

/* Suivi : tous les tableaux restent a un toucher (avant, l'onglet
   n'ouvrait que le dernier, sans moyen de passer aux autres) */
const TRK_COL = { sleep: '#7891ff', gym: '#ff6b6b', prod: '#2dd47b' };
function paintHabitSw(v) {
  const box = $('#habit-sw');
  if (!box) return;
  box.classList.toggle('hidden', !TRACKERS[v]);
  if (!TRACKERS[v]) return;
  const ks = Object.keys(TRACKERS);
  const sig = [lang, ks.join(), cfg.custom ? cfg.custom.name + cfg.custom.color : ''].join('|');
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    box.innerHTML = ks.map(k =>
      `<button type="button" role="tab" data-hs="${k}" style="--tc:` +
      `${TRK_COL[k] || safeColor(cfg.custom && cfg.custom.color)}">${svg(icoOf(k))}` +
      `<span>${escHTML(TRACKERS[k].name[lang])}</span></button>`).join('') +
      (cfg.custom ? '' : '<button type="button" class="add" data-hs="+" aria-label="' +
        `${escHTML(t('trkNew'))}">${svg('<path d="M12 5v14M5 12h14"/>')}</button>`);
  }
  $$('#habit-sw [data-hs]').forEach(b => {
    const on = b.dataset.hs === v;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
  });
}
$('#habit-sw').onclick = e => {
  const b = e.target.closest('[data-hs]');
  if (!b) return;
  if (b.dataset.hs === '+') openCustom(true);
  else if (b.dataset.hs !== curView) setView(b.dataset.hs);
};

function openGroupOf(v) {
  const b = $(`.nav-item[data-view="${v}"]`);
  const g = b && b.closest('.grp');
  if (g) g.classList.add('open');
}

/* Halo d'ambiance dynamique selon la page */
const AMB = {
  home: 'rgba(154, 164, 255, .16)',
  sleep: 'rgba(120, 145, 255, .16)',
  gym: 'rgba(255, 107, 107, .14)',
  prod: 'rgba(45, 212, 123, .14)',
  pomo: 'rgba(154, 164, 255, .17)',
  meth: 'rgba(76, 195, 232, .14)',
  plan: 'rgba(212, 175, 90, .15)',
  settings: 'rgba(154, 164, 255, .15)',
  rank: 'rgba(255, 212, 121, .15)',
  board: 'rgba(240, 180, 56, .15)',
  prog: 'rgba(255, 140, 66, .15)'
};

/* Halo : la nouvelle couleur arrive sur la couche cachee, qui passe
   devant en fondu. Seul l'element #amb est touche (avant : --amb sur
   <html>, ce qui recalculait le style de toute la page, ~50 ms mesures
   sur mobile simule). */
const calmQuery = window.matchMedia
  ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const calmMotion = () => !!(calmQuery && calmQuery.matches);
const mobileQuery = window.matchMedia
  ? matchMedia('(max-width: 899px)') : null;

let ambColor = '';
function setAmbient(v) {
  const c = AMB[v] || 'rgba(154, 164, 255, .15)';
  if (c === ambColor) return;
  ambColor = c;
  const layers = $$('#amb i');
  if (layers.length < 2) return;
  if (perfMode || calmMotion()) {
    layers[0].style.setProperty('--c', c);
    layers[0].classList.add('on');
    layers[1].classList.remove('on');
    return;
  }
  const on = layers[0].classList.contains('on') ? 0 : 1;
  const nx = layers[1 - on];
  nx.style.setProperty('--c', c);
  nx.classList.add('on');
  layers[on].classList.remove('on');
}

/* Ordre des onglets du bas : sert a savoir dans quel sens la page
   arrive (glisse depuis la droite si on va vers un onglet a droite). */
const TAB_ORDER = ['home', 'habit', 'pomo', 'prog'];
/* Onglet du bas de chaque page : Methodes vit dans Focus, le
   classement et les rangs dans Progres */
const TAB_OF = { meth: 'pomo', board: 'home', rank: 'prog', plan: 'home' };
const tabOf = v => (TRACKERS[v] ? 'habit' : (TAB_OF[v] || v));
window.justdoTabOf = tabOf;
function enterDir(from, to) {
  if (!from || !mobileQuery || !mobileQuery.matches) return 'u';
  const a = TAB_ORDER.indexOf(tabOf(from));
  const b = TAB_ORDER.indexOf(tabOf(to));
  if (a < 0 || b < 0 || a === b) return 'u';
  return b > a ? 'r' : 'l';
}

/* Titre de la barre du haut : glisse doucement quand il change
   (Web Animations : pas de recalcul force de la mise en page) */
function setTitle(txt) {
  const el = $('#page-title');
  if (el.textContent === txt) return;
  el.textContent = txt;
  if (perfMode || calmMotion() || typeof el.animate !== 'function') return;
  el.animate([
    { opacity: 0, transform: 'translate3d(0, 6px, 0)' },
    { opacity: 1, transform: 'none' }
  ], { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' });
}

let viewRAF = 0;
let lastSavedView = null;
let curView = null;
/* Liste <-> Planning (planning.js) : nom et icone du menu a jour */
document.addEventListener('justdo:planmode', () => {
  const b = $('.nav-item[data-view="plan"]');
  if (b) b.innerHTML = navBtnHTML('plan', navLabel('plan'));
  if (curView === 'plan') setTitle(navLabel('plan'));
});

function setView(v) {
  /* les rangs s'ouvrent par leur bouton ; un ecran inconnu ne casse rien */
  if (!isView(v)) {
    if (v === 'rank') { const c = $('#rk-chip'); if (c) c.click(); return; }
    v = 'home';
  }
  paintStreak();
  const wasOpen = $('#drawer').classList.contains('open');
  const prevView = curView;
  const same = prevView === v;
  curView = v;
  /* Remise en haut AVANT toute modification : la mise en page est
     encore a jour, donc lire/ecrire le defilement ne coute rien. Apres
     le rendu, la meme ligne forcait un calcul complet de la page. Sur
     la meme page, mobile.js remonte en douceur a la place. */
  if (!same && window.scrollY) window.scrollTo(0, 0);
  closeDrawer();
  if (lastSavedView !== v) {
    lastSavedView = v;
    store.set(KLAST, v);
  }
  openGroupOf(v);
  setAmbient(v);
  if (!same) $('main').setAttribute('data-dir', enterDir(prevView, v));
  $$('.nav-item[data-view]').forEach(b => {
    b.classList.toggle('active', b.dataset.view === v);
  });
  const rv = $('#ranks-view');
  if (rv) rv.classList.add('hidden');
  const all = extras();
  const ex = all[v];
  $$(TABSEL).forEach(b => {
    b.classList.toggle('active', b.dataset.go === tabOf(v));
  });
  const fsw = $('#focus-sw');
  if (fsw) {
    const inFocus = v === 'pomo' || v === 'meth';
    fsw.classList.toggle('hidden', !inFocus);
    $$('#focus-sw [data-fs]').forEach(b => b.classList.toggle('on', b.dataset.fs === v));
  }
  paintHabitSw(v);
  Object.keys(all).forEach(k => {
    const el = $(all[k].el);
    if (!el) return;
    if (k !== v) el.style.animation = '';
    el.classList.toggle('hidden', k !== v);
  });
  $('#habit-view').classList.toggle('hidden', !!ex);
  if (ex) $('#habit-view').style.animation = '';
  $('#fab').classList.toggle('hidden', !!ex);

  const runView = () => {
    if (ex) {
      setTitle(ex.title());
      ex.show();
    } else {
      const sameTracker = (cur === v) &&
        $('#heat').children.length > 0;
      cur = v;
      lastHabit = v;
      filter = 'all';
      page = defaultPage();
      animHeat = !perfMode && !sameTracker;
      $('#info').classList.add('hidden');
      setTitle(TRACKERS[v].name[lang]);
      renderTracker();
    }
  };

  if (viewRAF) cancelAnimationFrame(viewRAF);
  if (wasOpen) {
    viewRAF = requestAnimationFrame(() => {
      viewRAF = 0;
      runView();
    });
  } else {
    runView();
  }
}

/* ===== Rendu du tableau ===== */
function renderTracker() {
  renderToolbar();
  renderFilters();
  renderStats();
  renderHeat();
  renderLegend();
  renderExportBtn();
  /* déjà noté aujourd'hui : le bouton se fait discret */
  const did = !!data[cur][iso(today0())];
  $('#fab').textContent = t(did ? 'fabEdit' : 'fab');
  $('#fab').classList.toggle('quiet', did);
  if (pulseKey) {
    const c = $(`.cell[data-k="${pulseKey}"]`);
    if (c) c.classList.add('pulse');
    pulseKey = null;
  }
}

/* « Exporter mes résultats » : image 3:4 du suivi (export.js) */
const EXP_COL = { sleep: '#7891ff', gym: '#ff6b6b', prod: '#2dd47b' };
function renderExportBtn() {
  const b = $('#export-btn');
  if (!b) return;
  b.hidden = !window.JustDoExport;
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5' +
    'M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg><span>' +
    escHTML(lang === 'en' ? 'Share' : 'Partager') + '</span>';
  b.setAttribute('aria-label', lang === 'en' ? 'Share my progress as an image' : 'Partager ma progression en image');
}
$('#export-btn').onclick = () => {
  if (!window.JustDoExport) return;
  const tr = TRACKERS[cur];
  let sub = $('#range').textContent;
  if (filter !== 'all' && tr.cats) {
    const f = tr.cats.find(([id]) => id === filter);
    if (f) sub = f[1][lang] + ' · ' + sub;
  }
  window.JustDoExport.tracker({
    title: $('#page-title').textContent,
    color: EXP_COL[cur] || safeColor(tr.color) || '#9aa4ff',
    range: sub, stats: lastStats, heat: $('#heat')
  });
};

function renderToolbar() {
  $('#period').innerHTML = [13, 26, 52].map((w, i) => {
    const on = w === periodW ? 'on' : '';
    const lab = t(['p3', 'p6', 'p12'][i]);
    return `<button data-w="${w}" class="${on}">${lab}</button>`;
  }).join('');
  const first = addDays(start, page * periodW * 7);
  const last = addDays(first, periodW * 7 - 1);
  /* dates courtes : le bouton Partager tient sur la meme ligne */
  const an = periodW === 52;
  const f = (d, y) => d.toLocaleDateString(locale(), an
    ? { month: 'short', year: 'numeric' }
    : y ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
  $('#range').textContent = `${f(first)} – ${f(last, true)}`;
  $('#prev').disabled = page <= 0;
  $('#next').disabled = (page + 1) * periodW * 7 > todayIdx();
}
$('#period').onclick = e => {
  const b = e.target.closest('[data-w]');
  if (!b) return;
  periodW = +b.dataset.w;
  page = defaultPage();
  animHeat = !perfMode;
  renderTracker();
};
$('#prev').onclick = () => {
  if (page > 0) { page--; animHeat = !perfMode; renderTracker(); }
};
$('#next').onclick = () => {
  if ((page + 1) * periodW * 7 <= todayIdx()) {
    page++;
    animHeat = !perfMode;
    renderTracker();
  }
};

function chipHTML(attr, id, label, on, color) {
  const dot = color
    ? `<i class="cd" style="--cc:${color}"></i>` : '';
  return `<button class="chip${on ? ' on' : ''}" ` +
    `${attr}="${id}">${dot}${escHTML(label)}</button>`;
}

function renderFilters() {
  const tr = TRACKERS[cur];
  const el = $('#filters');
  let h = '';
  if (tr.cats && tr.cats.length) {
    h += chipHTML('data-f', 'all', t('all'), filter === 'all');
    h += tr.cats.map(([id, l]) =>
      chipHTML('data-f', id, l[lang], id === filter,
        cur === 'gym' ? sessionColor(id) : null)
    ).join('');
  }
  if (cur === 'gym') {
    h += `<button class="chip edit chip-accent" ` +
      `data-act="sessions">${escHTML(t('sessEdit'))}</button>`;
  }
  if (cur === 'custom') {
    h += `<button class="chip edit chip-accent" ` +
      `data-act="custom">${escHTML(t('edit'))}</button>`;
  }
  el.innerHTML = h;
}
$('#filters').onclick = e => {
  const a = e.target.closest('[data-act]');
  if (a) {
    if (a.dataset.act === 'sessions') openSessions();
    if (a.dataset.act === 'custom') openCustom(false);
    return;
  }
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
    .filter(k => filter === 'all' || catsOf(rec[k]).indexOf(filter) >= 0)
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
  const days = v => {
    const n = Math.round(v);
    const one = n === 1 || (lang === 'fr' && n === 0);
    return `${n} ${t(one ? 'dayOne' : 'days')}`;
  };
  const int = v => String(Math.round(v));
  /* sport : chaque activite du jour compte comme une seance (sauf
     quand on filtre sur une seule activite) */
  const n = k => (cur === 'gym' && filter === 'all' ? sessCount(rec[k]) : 1);
  let cards = [
    { v: streak, f: days, l: t('streak') },
    { v: best, f: days, l: t('best') }
  ];
  if (cur === 'gym') {
    /* le sport se compte en semaines : les jours de repos en font partie */
    const wk = {};
    keys.forEach(k => {
      const m = iso(monday(parseISO(k)));
      wk[m] = (wk[m] || 0) + n(k);
    });
    let w = monday(today0()), row = 0;
    if (!wk[iso(w)]) w = addDays(w, -7);
    while (wk[iso(w)]) { row++; w = addDays(w, -7); }
    const of = (a, b) => v => {
      const x = Math.round(v);
      return `${x} ${t(x === 1 || (lang === 'fr' && x === 0) ? a : b)}`;
    };
    cards = [
      { v: row, f: int, l: t('weeksRow') },
      { v: Math.max(0, ...Object.values(wk)), f: of('sess1', 'sessN'), l: t('bestWeek') }
    ];
  }
  if (tr.kind === 'binary') {
    const from = iso(addDays(today0(), -6));
    const sum = ks => ks.reduce((a, k) => a + n(k), 0);
    cards.push({
      v: sum(keys), f: int, l: t(tr.cnt || 'sessions')
    });
    cards.push({
      v: sum(keys.filter(k => k >= from)),
      f: int, l: t('last7')
    });
  } else {
    const sum = keys.reduce((s, k) => s + rec[k].value, 0);
    const avg = keys.length ? sum / keys.length : 0;
    cards.push({ v: keys.length, f: int, l: t('logged') });
    cards.push({ v: avg, f: fmtH, l: t('avg') });
  }
  lastStats = cards.map(c => ({ val: c.f(c.v), lab: c.l }));
  $('#stats').innerHTML = cards.map((c, i) =>
    `<div class="stat" style="--i:${i}">` +
    '<div class="s-val">0</div>' +
    `<div class="s-lab">${escHTML(c.l)}</div></div>`
  ).join('');
  $$('#stats .s-val').forEach((el, i) => {
    countUp(el, cards[i].v, cards[i].f);
  });
}
function countUp(el, to, f) {
  if (perfMode || to === 0) {
    el.textContent = f(to);
    return;
  }
  const t0 = performance.now(), D = 420;
  (function step(now) {
    const p = Math.min(1, (now - t0) / D);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = f(to * e);
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}

/* Classe et style d'une case remplie */
function cellOf(tr, rc) {
  if (tr.kind === 'hours') return ['c-' + tr.rate(rc.value), ''];
  if (tr === TRACKERS.gym) {
    const cols = catsOf(rc).map(sessionColor).filter(Boolean);
    if (!cols.length) return ['c-x dot', ''];
    if (cols.length === 1) return ['c-s dot', `--cc:${cols[0]};`];
    /* plusieurs activites : la case est partagee entre leurs couleurs */
    const step = 100 / cols.length;
    const stops = cols.map((c, i) =>
      `color-mix(in srgb,${c} 62%,#08080e) ${(i * step).toFixed(1)}% ` +
      `${((i + 1) * step).toFixed(1)}%`).join(',');
    return ['c-s c-multi dot',
      `--cc:${cols[0]};background:linear-gradient(135deg,${stops});`];
  }
  return ['c-s dot', `--cc:${safeColor(tr.color)};`];
}

function renderHeat() {
  const W = periodW, base = page * W * 7;
  const ti = todayIdx();
  const tr = TRACKERS[cur], rec = data[cur];
  const en = animHeat ? ' enter' : '';
  animHeat = false;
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
    const name = DAYS[lang][(1 + r) % 7];
    h += `<span class="hm-day" style="grid-column:1;` +
      `grid-row:${r + 2}">${name}</span>`;
  }
  for (let c = 0; c < W; c++) {
    for (let r = 0; r < 7; r++) {
      const idx = base + c * 7 + r;
      const key = iso(addDays(start, idx));
      const rc = rec[key];
      let cls = 'cell', st = '';
      if (idx > ti) {
        cls += ' fut';
      } else if (rc) {
        const [cc, ss] = cellOf(tr, rc);
        cls += ' ' + cc;
        st = ss;
        if (filter !== 'all' && catsOf(rc).indexOf(filter) < 0) cls += ' dim';
      } else {
        cls += ' c-n';
      }
      if (idx === ti) cls += ' today';
      const dis = idx > ti ? ' disabled' : '';
      h += `<button class="${cls}" data-k="${key}" ` +
        `style="${st}grid-column:${c + 2};` +
        `grid-row:${r + 2}"${dis}></button>`;
    }
  }
  const dense = W > 26 ? ' dense' : '';
  $('#heat').innerHTML =
    `<div class="heat-grid${dense}${en}" style="--w:${W};` +
    'grid-template-columns:var(--lw,34px) ' +
    `repeat(${W},minmax(var(--cmin,0px),1fr))">` +
    `${h}</div>`;
  if (en) requestAnimationFrame(scrollToday);
}

/* Sur petit écran, centre la case d'aujourd'hui si ça défile */
function scrollToday() {
  const c = $('#heat .cell.today'), box = $('#heat');
  if (!c || box.scrollWidth <= box.clientWidth) return;
  const dx = c.getBoundingClientRect().left -
    box.getBoundingClientRect().left;
  box.scrollLeft += dx - box.clientWidth / 2;
}

function legendItems(tr) {
  if (cur === 'gym') {
    const a = cfg.sessions.map(s => ({
      c: 'c-s dot', st: `--cc:${s.color}`, l: s.name
    }));
    const old = Object.keys(data.gym).some(
      k => !catsOf(data.gym[k]).some(id => sessionColor(id))
    );
    if (old) a.push({ c: 'c-x dot', st: '', l: t('oldSession') });
    return a;
  }
  if (tr.kind === 'binary') {
    return [{
      c: 'c-s dot', st: `--cc:${safeColor(tr.color)}`,
      l: tr.name[lang]
    }];
  }
  return tr.legend.map(([c, l]) => ({
    c: 'c-' + c, st: '', l: l[lang]
  }));
}

function renderLegend() {
  const tr = TRACKERS[cur];
  let h = legendItems(tr).map(o =>
    `<div class="lg"><i class="sw ${o.c}" style="${o.st}"></i>` +
    `<span>${escHTML(o.l)}</span></div>`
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
  if (e.target.closest('#q')) {
    $('#info').classList.toggle('hidden');
  }
};

/* ===== Info-bulle ===== */
const tip = $('#tip');
/* Contenu et largeur de l'info-bulle gardes tant que la case survolee
   ne change pas (evite une mise en page a chaque mouvement) */
let tipKey = '', tipW = 0;
$('#heat').addEventListener('mousemove', e => {
  const c = e.target.closest('.cell[data-k]');
  if (!c) { tip.style.opacity = 0; tipKey = ''; return; }
  const k = c.dataset.k;
  if (tipKey !== cur + '|' + k) {
    const r = data[cur][k], tr = TRACKERS[cur];
    const line = r ? escHTML(valueText(tr, r)) : t('noEntry');
    tip.innerHTML =
      `<b>${escHTML(longDate(parseISO(k)))}</b>\n${line}`;
    tipKey = cur + '|' + k;
    tipW = tip.offsetWidth;
  }
  tip.style.opacity = 1;
  const x = Math.min(
    e.clientX + 14, innerWidth - tipW - 8
  );
  tip.style.left = Math.max(8, x) + 'px';
  tip.style.top = (e.clientY + 16) + 'px';
});
$('#heat').addEventListener('mouseleave', () => {
  tip.style.opacity = 0;
  tipKey = '';
});
$('#heat').addEventListener('click', e => {
  const c = e.target.closest('.cell[data-k]');
  if (c && !c.disabled) {
    tip.style.opacity = 0;
    tipKey = '';
    openEntry(c.dataset.k);
  }
});

/* ===== Fiche de saisie ===== */
function ensurePresets() {
  const w = $('#e-val-wrap');
  if (!w || $('.e-stepper', w)) return;
  const st = document.createElement('div');
  st.className = 'e-stepper';
  while (w.firstChild) st.appendChild(w.firstChild);
  const pr = document.createElement('div');
  pr.id = 'e-presets';
  pr.className = 'e-presets';
  w.appendChild(st);
  w.appendChild(pr);
}
function paintVal(from) {
  const tr = TRACKERS[cur], el = $('#e-val');
  const txt = fmtH(entryVal), moved = el.textContent !== txt;
  el.textContent = txt;
  el.className = 'tx-' + tr.rate(entryVal);
  $$('#e-presets .e-pre').forEach(b => {
    b.classList.toggle('on',
      Math.abs(+b.dataset.v - entryVal) < 0.01);
  });
  /* sommeil : changer la duree deplace l'heure du coucher */
  if (cur === 'sleep' && from !== 'hours') paintBed();
  if (from && moved && !perfMode && !calmMotion() && el.animate) {
    el.animate([{ transform: 'scale(1.09)' }, { transform: 'none' }],
      { duration: 220, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
}

/* --- Sommeil : « couché à / levé à » donnent la durée, et l'inverse --- */
const KUP = 'justdo-lever';   /* derniere heure de lever, sur cet appareil */
const toMin = s => {
  const m = /^(\d{1,2}):(\d{2})/.exec(s || '');
  return m ? (+m[1] * 60 + +m[2]) % 1440 : null;
};
const toHM = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
function upTime() {
  const u = toMin(store.get(KUP, ''));
  if (u !== null) return u;
  const p = store.get('justdo-discipline-plan', null);
  const w = p && p.config ? toMin(p.config.wake) : null;
  return w === null ? 420 : w;
}
function paintBed() {
  const up = $('#e-up'), bed = $('#e-bed');
  if (!up || !bed) return;
  const u = toMin(up.value);
  if (u === null) return;
  bed.value = toHM((u - Math.round(entryVal * 60) % 1440 + 1440) % 1440);
}
function drawHours() {
  const box = $('#e-hours');
  if (cur !== 'sleep') { box.innerHTML = ''; return; }
  box.innerHTML =
    `<label><span>${escHTML(t('bedAt'))}</span>` +
    '<input type="time" id="e-bed"></label><i aria-hidden="true"></i>' +
    `<label><span>${escHTML(t('upAt'))}</span>` +
    `<input type="time" id="e-up" value="${toHM(upTime())}"></label>`;
  paintBed();
}
$('#e-hours').addEventListener('input', () => {
  const b = toMin($('#e-bed').value), u = toMin($('#e-up').value);
  if (b === null || u === null) return;
  const m = (u - b + 1440) % 1440;
  if (!m || m > TRACKERS.sleep.max * 60) return;
  entryVal = Math.round(m / 60 * 100) / 100;
  store.set(KUP, toHM(u));
  paintVal('hours');
});

/* --- Valeur proposée quand le jour n'est pas encore noté ---
   sommeil : sa nuit habituelle (milieu des 5 dernières) ; sport : comme le
   même jour la semaine passée, sinon la dernière fois ; productivité : le
   focus du jour. */
function lastEntry(v, key) {
  const k = Object.keys(data[v] || {}).filter(x => x < key).sort().pop();
  return k ? data[v][k] : null;
}
const focusH = key => {
  const by = (store.get('justdo-pomo-stats', {}) || {}).byDay || {};
  return Math.round((parseInt(by[key], 10) || 0) / 60 * 100) / 100;
};
function guess(tr, key) {
  if (cur === 'prod') return Math.min(tr.max, focusH(key)) || tr.def;
  if (cur === 'sleep') {
    const v = Object.keys(data.sleep).filter(x => x < key).sort().slice(-5)
      .map(x => Number(data.sleep[x].value)).filter(x => x > 0).sort((a, b) => a - b);
    return v.length ? v[Math.floor(v.length / 2)] : tr.def;
  }
  return tr.def;
}
function guessCats(tr, key) {
  const ids = tr.cats.map(c => c[0]);
  const wk = data.gym[iso(addDays(parseISO(key), -7))];
  const l = catsOf(wk || lastEntry('gym', key)).filter(id => ids.includes(id));
  return l.length ? l : ids.slice(0, 1);
}

/* « Nuit du 21 au 22 décembre » : on sait de quelle nuit on parle */
function entryDate(key) {
  const d = parseISO(key), y = d.getFullYear() !== today0().getFullYear();
  if (cur === 'sleep') {
    const p = addDays(d, -1), same = p.getMonth() === d.getMonth();
    const m = x => x.toLocaleDateString(locale(), { month: 'long' });
    const a = p.getDate() + (same ? '' : ' ' + m(p));
    const b = d.getDate() + ' ' + m(d) + (y ? ' ' + d.getFullYear() : '');
    return lang === 'fr' ? `Nuit du ${a} au ${b}` : `Night of ${a} to ${b}`;
  }
  return d.toLocaleDateString(locale(), {
    weekday: 'long', day: 'numeric', month: 'long',
    ...(y ? { year: 'numeric' } : {})
  });
}

function drawCats() {
  const tr = TRACKERS[cur];
  const has = tr.cats && tr.cats.length;
  if (!has && cur !== 'gym') { $('#e-cats').innerHTML = ''; return; }
  $('#e-cats').innerHTML = (has ? tr.cats.map(([id, l]) =>
    chipHTML('data-c', id, l[lang],
      cur === 'gym' ? entryCats.indexOf(id) >= 0 : id === entryCat,
      cur === 'gym' ? sessionColor(id) : null)
  ).join('') : '') + (cur === 'gym'
    ? `<button type="button" class="chip e-add">${escHTML(t('sessAdd'))}</button>` +
      `<span class="cfg-hint e-multi">${escHTML(t(has ? 'sessMulti' : 'sessNone'))}</span>`
    : '');
}
/* un sport qui manque : on l'ajoute ici, sans passer par « Mes activités » */
function addSport(name) {
  name = name.trim().replace(/\s+/g, ' ').slice(0, 24);
  if (!name) { drawCats(); return; }
  let s = cfg.sessions.find(x => x.name.toLowerCase() === name.toLowerCase());
  if (!s) {
    const used = cfg.sessions.map(x => x.color);
    s = {
      id: 's' + Date.now().toString(36),
      name: name,
      color: PAL.find(c => !used.includes(c)) || PAL[cfg.sessions.length % PAL.length]
    };
    cfg.sessions.push(s);
    saveCfg(true);
    syncTrackers();
  }
  if (entryCats.indexOf(s.id) < 0) entryCats.push(s.id);
  drawCats();
}

function fillEntry(key) {
  ensurePresets();
  const tr = TRACKERS[cur], ex = data[cur][key];
  const has = tr.cats && tr.cats.length;
  editDate = key;
  entryVal = ex ? ex.value : guess(tr, key);
  entryCat = ex ? ex.cat : (has ? tr.cats[0][0] : null);
  /* sport : plusieurs activites le meme jour */
  entryCats = cur === 'gym'
    ? (ex ? catsOf(ex).slice() : (has ? guessCats(tr, key) : []))
    : [];
  $('#e-title').textContent = tr.name[lang];
  $('#e-date').textContent = entryDate(key);
  /* hier oublié : un toucher suffit (point = pas encore noté) */
  const days = [['dayY', iso(addDays(today0(), -1))], ['dayT', iso(today0())]];
  $('#e-day').innerHTML = days.some(d => d[1] === key)
    ? days.map(d => `<button type="button" data-day="${d[1]}" class="` +
      `${d[1] === key ? 'on' : ''}${data[cur][d[1]] ? '' : ' todo'}">` +
      `${escHTML(t(d[0]))}</button>`).join('')
    : '';
  $('#e-val-wrap').classList.toggle('hidden',
    tr.kind === 'binary');
  const pr = $('#e-presets'), fh = cur === 'prod' ? focusH(key) : 0;
  pr.innerHTML = (fh ? `<button type="button" class="e-pre foc" data-v="${fh}">` +
    `${escHTML(t('focusOf') + fmtH(fh))}</button>` : '') +
    (tr.presets || []).filter(v => Math.abs(v - fh) > 0.01).map(v =>
      `<button type="button" class="e-pre" data-v="${v}">` +
      `${fmtH(v)}</button>`
    ).join('');
  drawCats();
  drawHours();
  $('#e-del').classList.toggle('hidden', !ex);
  if (tr.kind !== 'binary') paintVal();
}
function openEntry(key) {
  fillEntry(key);
  $('#entry-dlg').showModal();
}
$('#e-day').onclick = e => {
  const b = e.target.closest('[data-day]');
  if (b && b.dataset.day !== editDate) fillEntry(b.dataset.day);
};
$('#fab').onclick = () => {
  page = defaultPage();
  renderTracker();
  openEntry(iso(today0()));
};
$('#e-val-wrap').onclick = e => {
  const p = e.target.closest('[data-v]');
  if (p) {
    entryVal = +p.dataset.v;
    paintVal('tap');
    return;
  }
  const b = e.target.closest('[data-d]');
  if (!b) return;
  const tr = TRACKERS[cur];
  const v = entryVal + Number(b.dataset.d) * tr.step;
  entryVal = Math.min(tr.max, Math.max(0, Math.round(v * 100) / 100));
  paintVal('tap');
};
$('#e-cats').onclick = e => {
  const add = e.target.closest('.e-add');
  if (add) {
    const inp = document.createElement('input');
    inp.className = 'e-new';
    inp.maxLength = 24;
    inp.placeholder = t('sessAddPh');
    inp.enterKeyHint = 'done';
    let done = false;
    const ok = () => { if (!done) { done = true; addSport(inp.value); } };
    inp.onkeydown = k => { if (k.key === 'Enter') { k.preventDefault(); ok(); } };
    inp.onblur = ok;
    add.replaceWith(inp);
    inp.focus();
    return;
  }
  const b = e.target.closest('[data-c]');
  if (!b) return;
  const id = b.dataset.c;
  if (cur === 'gym') {
    const i = entryCats.indexOf(id);
    if (i >= 0) {
      /* il reste toujours au moins une activite cochee */
      if (entryCats.length === 1) return;
      entryCats.splice(i, 1);
    } else {
      entryCats.push(id);
    }
    b.classList.toggle('on', entryCats.indexOf(id) >= 0);
    return;
  }
  entryCat = id;
  $$('#e-cats .chip').forEach(x => {
    x.classList.toggle('on', x === b);
  });
};
$('#e-save').onclick = () => {
  const old = data[cur][editDate];
  if (cur === 'gym') {
    /* dans l'ordre des activites ; cat = la premiere (ancien format,
       lu par le bilan, les rangs et les anciennes versions) */
    const order = (TRACKERS.gym.cats || []).map(c => c[0]);
    const cats = entryCats.slice().sort((a, b) =>
      (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    data.gym[editDate] = cats.length > 1
      ? { value: entryVal, cat: cats[0], cats: cats }
      : { value: entryVal, cat: cats[0] || null };
  } else {
    data[cur][editDate] = { value: entryVal, cat: entryCat };
  }
  saveData();
  markEdit(cur, editDate, old);
  if (parseISO(editDate) < start) { setStart(); page = defaultPage(); }
  document.dispatchEvent(new CustomEvent('justdo:entry',
    { detail: { tracker: cur, date: editDate } }));
  pulseKey = editDate;
  $('#entry-dlg').close();
  renderTracker();
};
$('#e-del').onclick = () => {
  const v = cur, k = editDate, old = data[v][k];
  /* la serie, les rangs et la synchro suivent aussi une suppression */
  const told = () => document.dispatchEvent(new CustomEvent('justdo:action',
    { detail: { kind: 'entry', date: k } }));
  delete data[v][k];
  saveData();
  markEdit(v, k, old);
  $('#entry-dlg').close();
  renderTracker();
  told();
  window.jdToast(t('entDel'), t('undo'), () => {
    if (!data[v]) return;
    data[v][k] = old;
    saveData();
    markEdit(v, k);
    if (cur === v) renderTracker();
    told();
  });
};
/* La synchro a ramene quelque chose d'un autre appareil : on le reprend en
   memoire, sinon la prochaine saisie remettait l'ancien etat par-dessus. */
window.jdReload = () => {
  if (!start) return;
  data = store.get('justdo-data', {});
  ['sleep', 'gym', 'prod'].forEach(k => {
    if (!data[k] || typeof data[k] !== 'object') data[k] = {};
  });
  loadCfg();
  setStart();
  renderCustomNav();
  paintStreak();
  if (curView === 'custom' && !cfg.custom) { setView('sleep'); return; }
  /* l'ecran affiche se met a jour, sauf si on est en train d'ecrire */
  if ($('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(
    (document.activeElement || {}).tagName || '')) return;
  const ex = extras()[curView];
  if (!ex) renderTracker();
  else if (curView === 'home' || curView === 'prog') ex.show();
};
$('#e-cancel').onclick = () => $('#entry-dlg').close();
$('#entry-dlg').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.close();
});

/* ===== Fenêtres de réglage (séances, tableau perso) ===== */
let dlg = null, cfgMode = '';
let draft = [];
let cu = null, cuNew = false, cuSure = false;

const palHTML = sel => PAL.map(c =>
  `<button type="button" class="pal-sw${c === sel ? ' on' : ''}" ` +
  `data-col="${c}" style="--cc:${c}" aria-label="${c}"></button>`
).join('');

function getDlg() {
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'cfg-dlg';
    dlg.className = 'cfg-dlg';
    dlg.innerHTML = '<div class="dlg-in" id="cfg-body"></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', onCfgClick);
    dlg.addEventListener('input', onCfgInput);
  }
  return dlg;
}

function actionsHTML(okLabel) {
  return '<div class="dlg-actions">' +
    '<button type="button" class="ghost" data-act="cancel">' +
    `${escHTML(t('cancel'))}</button>` +
    '<button type="button" class="primary" data-act="save">' +
    `${escHTML(okLabel)}</button></div>`;
}

function onCfgClick(e) {
  if (e.target === dlg) { dlg.close(); return; }
  const sel = '[data-act],[data-col],[data-type],[data-g]';
  const b = e.target.closest(sel);
  if (!b) return;
  if (b.dataset.act === 'cancel') { dlg.close(); return; }
  if (cfgMode === 'sessions') sessClick(b);
  else customClick(b);
}

function onCfgInput(e) {
  const inp = e.target;
  if (!inp.classList.contains('cfg-in')) return;
  if (cfgMode === 'sessions') {
    const row = inp.closest('.cfg-row');
    if (row) draft[+row.dataset.i].name = inp.value;
  } else {
    cu.name = inp.value;
  }
}

/* --- Séances de sport --- */
function openSessions() {
  const d = getDlg();
  cfgMode = 'sessions';
  draft = cfg.sessions.map(s => ({
    id: s.id, name: s.name, color: s.color
  }));
  drawSessions();
  d.showModal();
}

function drawSessions() {
  const rows = draft.map((s, i) =>
    `<div class="cfg-row" data-i="${i}">` +
    '<div class="cfg-line">' +
    `<i class="cd big" style="--cc:${s.color}"></i>` +
    '<input class="cfg-in" maxlength="24" ' +
    `value="${escHTML(s.name)}" ` +
    `placeholder="${escHTML(t('sessName'))}">` +
    '<button type="button" class="cfg-x" data-act="del" ' +
    `aria-label="${escHTML(t('del'))}">&times;</button></div>` +
    `<div class="cfg-pal">${palHTML(s.color)}</div></div>`
  ).join('');
  $('#cfg-body').innerHTML =
    `<div class="dlg-head">${escHTML(t('sessTitle'))}</div>` +
    `<div class="cfg-list">${rows}</div>` +
    '<button type="button" class="ghost cfg-add" ' +
    `data-act="add">${escHTML(t('sessNew'))}</button>` +
    `<p class="cfg-hint">${escHTML(t('sessHint'))}</p>` +
    actionsHTML(t('save'));
}

function sessClick(b) {
  const row = b.closest('.cfg-row');
  const i = row ? +row.dataset.i : -1;
  const a = b.dataset.act;
  if (b.dataset.col && row) {
    draft[i].color = b.dataset.col;
    $$('.pal-sw', row).forEach(x => {
      x.classList.toggle('on', x === b);
    });
    $('.cd', row).style.setProperty('--cc', b.dataset.col);
  } else if (a === 'del' && row) {
    draft.splice(i, 1);
    drawSessions();
  } else if (a === 'add') {
    draft.push({
      id: 's' + Date.now().toString(36),
      name: t('sessDefault'),
      color: PAL[draft.length % PAL.length]
    });
    drawSessions();
    const ins = $$('.cfg-in', $('#cfg-body'));
    const last = ins[ins.length - 1];
    if (last) { last.focus(); last.select(); }
  } else if (a === 'save') {
    /* activites retirees : notees, sinon l'autre appareil les remettait */
    cfg.sessions.forEach(s => {
      if (!draft.some(d => d.id === s.id)) (cfg.gone = cfg.gone || {})[s.id] = Date.now();
    });
    cfg.sessions = draft.map(s => ({
      id: s.id,
      name: s.name.trim().slice(0, 24) || t('sessDefault'),
      color: s.color
    }));
    saveCfg(true);
    syncTrackers();
    if (filter !== 'all' &&
        !cfg.sessions.some(s => s.id === filter)) {
      filter = 'all';
    }
    dlg.close();
    renderTracker();
  }
}

/* --- Tableau perso --- */
function openCustom(isNew) {
  const d = getDlg();
  cfgMode = 'custom';
  cuNew = isNew;
  cuSure = false;
  const c = cfg.custom;
  cu = c
    ? { name: c.name, type: c.type, goal: c.goal, color: c.color }
    : { name: '', type: 'hours', goal: 2, color: PAL[5] };
  drawCustom();
  d.showModal();
}

function drawCustom() {
  const hours = cu.type === 'hours';
  const seg = (id, lab) =>
    `<button type="button" data-type="${id}" ` +
    `class="${cu.type === id ? 'on' : ''}">` +
    `${escHTML(lab)}</button>`;
  const typeBlock = cuNew
    ? '<div class="cfg-seg">' +
      seg('hours', t('typeHours')) +
      seg('binary', t('typeYes')) + '</div>'
    : `<div class="cfg-fixed">` +
      `${escHTML(t(hours ? 'typeHours' : 'typeYes'))}</div>`;
  const opt = hours
    ? `<label class="cfg-lab">${escHTML(t('trkGoal'))}</label>` +
      '<div class="cfg-goal">' +
      '<button type="button" class="step" data-g="-1">−</button>' +
      `<b id="cg-v">${fmtH(cu.goal)}</b>` +
      '<button type="button" class="step" data-g="1">+</button>' +
      '</div>'
    : `<label class="cfg-lab">${escHTML(t('trkColor'))}</label>` +
      `<div class="cfg-pal">${palHTML(cu.color)}</div>`;
  const del = cuNew ? '' :
    '<button type="button" class="ghost danger cfg-del" ' +
    `data-act="cdel">${escHTML(t('trkDel'))}</button>`;
  $('#cfg-body').innerHTML =
    '<div class="dlg-head">' +
    `${escHTML(t(cuNew ? 'trkTitleNew' : 'trkTitleEdit'))}</div>` +
    `<label class="cfg-lab">${escHTML(t('trkName'))}</label>` +
    '<input class="cfg-in cfg-name" maxlength="24" ' +
    `value="${escHTML(cu.name)}" ` +
    `placeholder="${escHTML(t('trkNamePh'))}">` +
    `<label class="cfg-lab">${escHTML(t('trkType'))}</label>` +
    typeBlock + opt +
    `<p class="cfg-hint">` +
    `${escHTML(t(hours ? 'hintHours' : 'hintYes'))}</p>` +
    del + actionsHTML(t(cuNew ? 'create' : 'save'));
}

function customClick(b) {
  const a = b.dataset.act;
  if (b.dataset.type) {
    cu.type = b.dataset.type;
    drawCustom();
  } else if (b.dataset.g) {
    const g = cu.goal + Number(b.dataset.g) * 0.5;
    cu.goal = Math.min(16, Math.max(0.5, g));
    $('#cg-v').textContent = fmtH(cu.goal);
  } else if (b.dataset.col) {
    cu.color = b.dataset.col;
    $$('.pal-sw', $('#cfg-body')).forEach(x => {
      x.classList.toggle('on', x === b);
    });
  } else if (a === 'cdel') {
    if (!cuSure) {
      cuSure = true;
      b.textContent = t('trkSure');
      b.classList.add('sure');
      return;
    }
    cfg.custom = null;
    cfg.cdel = Date.now();
    delete data.custom;
    saveData();
    markEdit('custom', '*', 1);
    saveCfg(true);
    syncTrackers();
    dlg.close();
    renderCustomNav();
    setView('sleep');
  } else if (a === 'save') {
    cfg.custom = {
      name: cu.name.trim().slice(0, 24) || t('trkDefault'),
      type: cu.type, goal: cu.goal, color: cu.color, at: Date.now()
    };
    if (cuNew) data.custom = {};
    saveData();
    saveCfg(true);
    syncTrackers();
    dlg.close();
    renderCustomNav();
    setView('custom');
  }
}

/* ===== Effet de vague au clic ===== */
const RIPPLE =
  '.primary, .ghost, .nav-item, .nav-add, .chip, .fab, .step, ' +
  '#tabbar button, .pomo-go, .pomo-tabs button, #period button, ' +
  '.cfg-seg button';
/* fx.js lit cette liste : un element avec vague n'a pas en plus le halo */
window.JUSTDO_RIPPLE = RIPPLE;
const rippleCalm = window.matchMedia
  ? matchMedia('(prefers-reduced-motion: reduce)') : null;
function spawnRipple(b, x, y) {
  if (!b.isConnected) return;
  const r = b.getBoundingClientRect();
  const d = Math.max(r.width, r.height) * 2;
  const s = document.createElement('span');
  s.className = 'rip';
  s.style.cssText =
    `width:${d}px;height:${d}px;` +
    `left:${x - r.left - d / 2}px;` +
    `top:${y - r.top - d / 2}px`;
  b.appendChild(s);
  setTimeout(() => s.remove(), 650);
}
/* Au doigt, la vague attend 70 ms : si le doigt glisse (defilement),
   elle n'apparait pas. Avant, chaque defilement commence sur un bouton
   allumait une vague, ce qui faisait "bon marche". Souris : immediat. */
let ripWait = null;
const ripStop = () => {
  if (ripWait) clearTimeout(ripWait.t);
  ripWait = null;
};
const ripFire = () => {
  const w = ripWait;
  ripStop();
  if (w) spawnRipple(w.b, w.x, w.y);
};
document.addEventListener('pointerdown', e => {
  ripStop();
  if (perfMode || (rippleCalm && rippleCalm.matches)) return;
  if (e.isPrimary === false) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const b = e.target.closest(RIPPLE);
  if (!b || b.disabled) return;
  if (e.pointerType !== 'touch') {
    spawnRipple(b, e.clientX, e.clientY);
    return;
  }
  ripWait = {
    b, x: e.clientX, y: e.clientY, id: e.pointerId,
    t: setTimeout(ripFire, 70)
  };
}, { passive: true });
document.addEventListener('pointermove', e => {
  if (!ripWait || e.pointerId !== ripWait.id) return;
  const dx = e.clientX - ripWait.x, dy = e.clientY - ripWait.y;
  if (dx * dx + dy * dy > 100) ripStop();
}, { passive: true });
document.addEventListener('pointerup', e => {
  if (ripWait && e.pointerId === ripWait.id) ripFire();
}, { passive: true });
document.addEventListener('pointercancel', ripStop, { passive: true });

/* ===== Interface pour les écrans ajoutés (accueil) ===== */
window.justdoApp = {
  lang: () => lang,
  /* Page affichee hors setView (Rangs) : halo, titre et sens d'entree
     restent coherents, et le prochain onglet sera bien "une autre page" */
  enterAside: (key, title) => {
    curView = key;
    setAmbient(key);
    $('main').setAttribute('data-dir', 'u');
    setTitle(title);
  },
  label: v => navLabel(v),
  icon: v => icoOf(v),
  custom: () => (cfg && cfg.custom ? Object.assign({}, cfg.custom)
    : null),
  newTracker: () => {
    if (cfg && cfg.custom) return;
    closeDrawer();
    openCustom(true);
  },
  discordUrl: () => DISCORD_URL,
  /* Saisie rapide depuis l'accueil : ouvre la fenetre du jour sans
     changer de page (le tableau est mis a jour en arriere-plan) */
  quickLog: v => {
    if (!TRACKERS[v]) return;
    cur = v;
    filter = 'all';
    page = defaultPage();
    openEntry(iso(today0()));
  },
  today: v => {
    const r = TRACKERS[v] && data[v] ? data[v][iso(today0())] : null;
    if (!r) return null;
    return { text: valueText(TRACKERS[v], r), rate: TRACKERS[v].rate(r.value) };
  },
  trackers: () => Object.keys(TRACKERS),
  /* Les 7 derniers jours d'un tableau, dans les couleurs de ses cases,
     et le chiffre qui les resume (icones de l'accueil) */
  week: v => {
    const tr = TRACKERS[v], rec = data[v] || {};
    if (!tr) return null;
    const days = [];
    let n = 0, sum = 0;
    for (let i = 6; i >= 0; i--) {
      const r = rec[iso(addDays(today0(), -i))];
      const c = r ? cellOf(tr, r) : ['c-n', ''];
      if (r) { n += v === 'gym' ? sessCount(r) : 1; sum += Number(r.value) || 0; }
      days.push({ c: c[0].replace(' dot', ''), s: c[1], today: !i });
    }
    const one = n === 1;
    const text = !n ? t('wkNone')
      : v === 'gym' ? `${n} ${t(one ? 'sess1' : 'sessN')}`
        : v === 'sleep' ? `${fmtH(Math.round(sum / n * 12) / 12)} ${t('perNight')}`
          : tr.kind === 'hours' ? fmtH(sum)
            : `${n} ${t(one ? 'dayOne' : 'days')}`;
    return { days: days, text: text, name: tr.name[lang] };
  }
};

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
  setStart();
  const top = tr.goal ? tr.goal * 1.4 : 4;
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
      value = Math.round(Math.random() * top * 4) / 4;
    }
    const cat = tr.cats && tr.cats.length
      ? tr.cats[Math.floor(Math.random() * tr.cats.length)][0]
      : null;
    rec[key] = { value, cat };
  }
  data[cur] = rec;
  saveData();
  page = defaultPage();
  animHeat = !perfMode;
  renderTracker();
};
window.setDay = function (n = 5) {
  store.set('justdo-visits',
    { count: n, last: iso(addDays(today0(), -1)) });
  location.reload();
};

/* ===== Lancement ===== */
function boot() {
  if (lang) startApp();
  else $('#lang-screen').classList.remove('hidden');
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}