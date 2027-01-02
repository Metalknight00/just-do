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
  // On arrondit d'abord en minutes : 7,999 h donne "8 h" et non "7 h 60"
  const tot = Math.round((Number(v) || 0) * 60);
  const h = Math.floor(tot / 60), m = tot % 60;
  if (h === 0) return m ? `${m} min` : '0 h';
  return m ? `${h} h ${pad(m)}` : `${h} h`;
}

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

/* ===== Lien du serveur Discord =====
   Vide pour l'instant : pas de tuile Discord dans l'Accueil, pas de
   carte dans les Parametres, pas de ligne Discord dans la fenetre des
   nouveautes. Pour en remettre un, colle le lien d'invitation entre
   les apostrophes, par exemple : 'https://discord.gg/xxxxxxx' */
const DISCORD_URL = '';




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
  cartes: '<rect x="8" y="3" width="13" height="15" rx="2.5"/>' +
    '<path d="M16 21H5.5A2.5 2.5 0 0 1 3 18.5V8"/>',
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
/* Icones au choix des tableaux perso (v1.10.0) */
const TRK_ICO = {
  check: NAV_ICO.custom,
  book: '<path d="M12 6.5C10 5 7 4.5 3 4.5v14c4 0 7 .5 9 2 2-1.5 5-2 9-2v-14c-4 ' +
    '0-7 .5-9 2z"/><path d="M12 6.5v14"/>',
  car: '<path d="M5 11l1.7-4.4A2 2 0 0 1 8.6 5.3h6.8a2 2 0 0 1 1.9 1.3L19 11"/>' +
    '<path d="M3 17v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4z"/>' +
    '<path d="M5.5 17v2.2M18.5 17v2.2M7 14h.01M17 14h.01"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>' +
    '<path d="M9 10.5h7M9 14h4"/>',
  pen: '<path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z"/>' +
    '<path d="M14 6.5l3.5 3.5"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
  phone: '<path d="M8 3h7a2 2 0 0 1 2 2v7M17 17v2a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7"/>' +
    '<path d="M3.5 3.5l17 17"/>',
  drop: '<path d="M12 3s6.5 6.7 6.5 11.2a6.5 6.5 0 0 1-13 0C5.5 9.7 12 3 12 3z"/>',
  apple: '<path d="M12 8c-2-1.7-7.5-1.5-7.5 4.5 0 4.4 3 8 5.2 8 .9 0 1.4-.5 2.3-.5s1.4.5 ' +
    '2.3.5c2.2 0 5.2-3.6 5.2-8 0-6-5.5-6.2-7.5-4.5z"/><path d="M12 8c0-2.5 1-4 3-4.7"/>',
  heart: '<path d="M12 20S3.5 15 3.5 9.2A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2.2C20.5 ' +
    '15 12 20 12 20z"/>',
  leaf: '<path d="M5.5 18.5C4 10 9.5 4.5 20 4.5c0 10-5.5 15.5-14.5 14z"/>' +
    '<path d="M4 21c2-5 5.5-8.5 10-10.5"/>',
  gym: NAV_ICO.gym,
  run: '<circle cx="14.5" cy="4.5" r="1.7"/>' +
    '<path d="M6.5 10.5L10 8l4 1.5-3 5 3.5 2.5v4.5M9.7 14.7L8 18H4.5M14 9.5l2 2.5h3.5"/>',
  music: '<path d="M9 18V5.5L20 3.5V16"/><circle cx="6.5" cy="18" r="2.5"/>' +
    '<circle cx="17.5" cy="16" r="2.5"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9a3.7 3.7 0 1 0 0 6M7.5 11h5M7.5 13.3h4.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2' +
    'M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  home: NAV_ICO.home,
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>'
};
/* Sans choix, l'icone vient du nom : « Code de la route » -> voiture */
const TRK_GUESS = [
  ['code', /python|program|coder|coding|\bdev\b|\bnsi\b|informat|javascript/],
  ['car', /\bcode\b|permis|condui|auto.?ecole|driv|voiture/],
  ['phone', /telephone|\btel\b|phone|ecran|screen|reseaux|tiktok|insta|snap/],
  ['drop', /\beau\b|hydrat|\bboire\b|water|drink/],
  ['chat', /anglais|english|espagnol|spanish|allemand|german|italien|langue|language|vocab|duolingo/],
  ['book', /lecture|\blire\b|\blue?s?\b|livre|\bpages?\b|chapitre|read|book|roman|manga|revis/],
  ['pen', /ecri|journal|writ|dessin|draw|devoir|homework/],
  ['music', /musi|guitar|piano|chant|violon|batterie/],
  ['leaf', /medit|respir|yoga|zen|breath|gratitud/],
  ['gym', /pompe|push.?up|abdo|muscu|squat|traction|gainage|plank|etirement|stretch/],
  ['run', /march|courir|course a pied|\bpas\b(?! d)|steps|walk|running|velo|bike/],
  ['apple', /mang|repas|fruit|legume|sucre|calori|food|sugar|cuisin/],
  ['heart', /sante|health|medic|vitamin|dent|teeth|peau|skin/],
  ['coin', /argent|econom|epargn|money|saving|budget|depens/],
  ['sun', /reveil|matin|se lever|wake|morning/],
  ['home', /menage|ranger|rangement|chambre|clean|vaisselle|tidy/]
];
const plain = s => String(s).toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const guessIco = name => {
  const s = plain(name), g = TRK_GUESS.find(x => x[1].test(s));
  return g ? g[0] : 'check';
};
const icoOf = v => {
  if (v === 'plan' && planIsList()) return NAV_ICO.planList;
  const tr = TRACKERS[v];
  if (tr && tr.custom) return TRK_ICO[tr.icon];
  return NAV_ICO[v] || NAV_ICO.custom;
};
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
    trkNew: '+ Nouveau tableau', trkFull: '5 tableaux au maximum',
    trkTitleNew: 'Nouveau tableau',
    trkTitleEdit: 'Modifier le tableau',
    trkName: 'Nom du tableau', trkNamePh: 'Ex. Lecture',
    trkDefault: 'Mon tableau',
    trkType: 'Type', typeHours: 'En heures',
    typeYes: 'Oui / non', typeNum: 'En nombre',
    numScore: 'Un score', numQty: 'Une quantité',
    numAim: 'Score visé', numOutOf: 'Sur combien ?',
    numUnit: 'Unité (facultatif)', numUnitPh: 'pages, verres…',
    trkGoal: 'Objectif par jour', trkColor: 'Couleur', trkIcon: 'Icône',
    trkIdeas: 'Des idées',
    hintHours:
      "Vert à l'objectif, jaune à la moitié, rouge en dessous.",
    hintYes: 'Une case colorée pour chaque jour fait.',
    hintScore: 'Tu peux noter plusieurs scores le même jour : la case prend ' +
      'la couleur du meilleur.',
    bestScore: 'Meilleur score', total: 'Total', add: 'Ajouter',
    newScore: '+ Nouveau score', delScore: 'Supprimer ce score',
    oldNotes: 'Anciennes notes', done: 'Fait',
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
    langTitle: 'Langue',
    langDesc: "Langue de l'application (la page se recharge).",
    dcTitle: 'Communauté Discord',
    dcDesc:
      'Rejoins le serveur pour partager ta progression et ' +
      'poser tes questions. Tu y viens quand tu veux.',
    dcBtn: 'Rejoindre le Discord',
    prevP: 'Période précédente', nextP: 'Période suivante',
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
    trkNew: '+ New tracker', trkFull: '5 trackers at most',
    trkTitleNew: 'New tracker',
    trkTitleEdit: 'Edit tracker',
    trkName: 'Tracker name', trkNamePh: 'E.g. Reading',
    trkDefault: 'My tracker',
    trkType: 'Type', typeHours: 'In hours',
    typeYes: 'Yes / no', typeNum: 'A number',
    numScore: 'A score', numQty: 'A quantity',
    numAim: 'Target score', numOutOf: 'Out of',
    numUnit: 'Unit (optional)', numUnitPh: 'pages, glasses…',
    trkGoal: 'Daily goal', trkColor: 'Colour', trkIcon: 'Icon',
    trkIdeas: 'Some ideas',
    hintHours:
      'Green at the goal, yellow at half, red below.',
    hintYes: 'One coloured square for each day done.',
    hintScore: 'You can log several scores on the same day: the square takes ' +
      'the colour of the best one.',
    bestScore: 'Best score', total: 'Total', add: 'Add',
    newScore: '+ New score', delScore: 'Delete this score',
    oldNotes: 'Older entries', done: 'Done',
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
    langTitle: 'Language',
    langDesc: 'App language (the page reloads).',
    dcTitle: 'Discord community',
    dcDesc:
      'Join the server to share your progress and ask your ' +
      'questions. Come by whenever you like.',
    dcBtn: 'Join the Discord',
    prevP: 'Previous period', nextP: 'Next period',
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
/* ===== Nombres : « 32/40 », « 20 pages », « 1,5 L » ===== */
const NF = {};
const fmtN = v => (NF[lang] || (NF[lang] = new Intl.NumberFormat(locale(),
  { maximumFractionDigits: 2 }))).format(Number(v) || 0);
/* « 1 page lue » mais « 20 pages lues » ; quelques mots gardent leur s */
const UNIT_S = new RegExp('^(fois|pas|repas|cours|parcours|concours|mois|pois|bras|' +
  'temps|corps|jus|bus|ananas|colis|avis|os|dos|tapis|anglais|relais|progrès|' +
  'succès|des|les|mes|tes|ses|sans|sous|très|plus|moins|chips|series)$', 'i');
const unitOf = (v, u) => {
  if (lang === 'fr' ? Math.abs(v) >= 2 : v !== 1) return u;
  return u.split(' ').map(w => {
    if (UNIT_S.test(w) || /ss$/i.test(w)) return w;
    if (lang === 'en' && /(ss|sh|ch|x)es$/i.test(w)) return w.slice(0, -2);
    return /([a-zà-ÿ]{2}s|eaux)$/i.test(w) ? w.slice(0, -1) : w;
  }).join(' ');
};
const fmtQ = (v, max, unit) => (max ? `${fmtN(v)}/${fmtN(max)}`
  : unit ? `${fmtN(v)} ${unitOf(v, unit)}` : fmtN(v));

/* Une saisie d'un tableau perso garde le type du jour ou elle a ete notee
   (k ; m = sur combien) : si le tableau change de type, elle reste lisible
   et ne fausse pas la moyenne. Sans k : notee par une version d'avant la
   v1.10.0, qui ne connait que les heures et oui / non ; ce n'est donc
   jamais un score. */
const kindOf = (tr, r) => r.k ||
  (tr.type === 'number' ? (r.value === 1 ? 'binary' : 'hours') : tr.type);
const isNow = (tr, r) => !tr.custom || (kindOf(tr, r) === tr.type &&
  (tr.type !== 'number' || r.m === undefined || (r.m || 0) === (tr.max || 0)));
/* Plusieurs scores possibles le meme jour (vs) ; value = le meilleur. Une
   valeur abimee (fichier modifie a la main) est ignoree. */
const valuesOf = r => (Array.isArray(r.vs) && r.vs.length ? r.vs : [r.value])
  .filter(Number.isFinite);
function trkText(tr, r) {
  const k = kindOf(tr, r);
  if (k === 'hours') return fmtH(r.value);
  if (k === 'binary') return tr.type === 'binary' ? tr.name[lang] : t('done');
  const m = r.m === undefined ? tr.max : r.m;
  const s = fmtQ(r.value, m, m ? '' : r.u || tr.unit || '');
  const vs = valuesOf(r);
  return vs.length > 1 ? `${s} (${vs.map(fmtN).join(' · ')})` : s;
}
const valueText = (tr, r) => {
  if (tr.custom) return trkText(tr, r);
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

/* ===== Tableaux perso : jusqu'a 5 (v1.10.0) =====
   cfg.trackers : { id, name, type, goal, max, unit, color, icon, at, ts }
     type : 'hours', 'binary' (oui / non) ou 'number' (max : un score, « sur
     40 » ; sinon une quantite, avec son unite) ; at : cree le ; ts : change le.
   cfg.trkDel : tableaux supprimes { id: date }.
   Le tableau d'avant la v1.10.0 garde l'identifiant « custom » : ses saisies
   restent dans data.custom. cfg.custom en est une copie simplifiee, pour un
   appareil encore en v1.9.0 (un nombre y devient « oui / non »). */
const TRK_MAX = 5;
const NUM_MAX = 1000000;
const RE_TRK = /^(custom|t_[a-z0-9]{4,24})$/;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const r2 = v => Math.round(v * 100) / 100;

function cleanTrk(u, id) {
  if (!u || typeof u !== 'object') return null;
  const i = id || u.id;
  const name = String(u.name || '').trim().slice(0, 24);
  if (!name || typeof i !== 'string' || !RE_TRK.test(i)) return null;
  const type = u.type === 'binary' || u.type === 'number' ? u.type : 'hours';
  const col = safeColor(u.color);
  const g = r2(Number(u.goal) || 0);
  let max = null, goal = g > 0 ? lim(g, 0.25, 16) : 2;
  if (type === 'number') {
    const m = r2(Number(u.max) || 0);
    max = m > 0 ? Math.min(m, NUM_MAX) : null;
    goal = g > 0 ? Math.min(g, max || NUM_MAX) : (max || 10);
  }
  /* toujours les memes cles dans le meme ordre : deux appareils ecrivent le
     meme texte. Une cle inconnue (version future) est gardee. */
  const out = {
    id: i, name, type, goal, max,
    unit: type === 'number' && !max ? String(u.unit || '').trim().slice(0, 12) : '',
    color: col === BAD_COLOR ? PAL[5] : col,
    icon: typeof u.icon === 'string' && own(TRK_ICO, u.icon) ? u.icon : '',
    at: Number(u.at) || 0, ts: Number(u.ts) || 0
  };
  Object.keys(u).sort().forEach(k => { if (!own(out, k)) out[k] = u[k]; });
  return out;
}
/* La copie simplifiee, et la comparaison avec ce qu'une ancienne version en
   a fait */
const oldTrk = u => (u ? {
  name: u.name, type: u.type === 'number' ? 'binary' : u.type,
  goal: u.type === 'hours' ? lim(u.goal, 0.5, 16) : 2, color: u.color
} : null);
const sameOld = (a, b) => a.name === b.name && a.type === b.type &&
  a.color === b.color && (a.type !== 'hours' || a.goal === b.goal);
/* Nom, couleur ou objectif changes par une ancienne version : on les prend,
   sans perdre le type « En nombre » qu'elle ne connait pas */
function adoptOld(u, old) {
  const m = oldTrk(u);
  u.name = old.name;
  u.color = old.color;
  if (old.type !== m.type) {
    Object.assign(u, { type: old.type, goal: old.goal, max: null, unit: '' });
  } else if (old.type === 'hours' && old.goal !== m.goal) {
    u.goal = old.goal;
  }
  u.ts = Math.max(u.ts, old.ts);
}
const trkSort = list => list.sort((a, b) =>
  a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/* Lit les tableaux d'un reglage, meme ecrit par une ancienne version.
   had : ce reglage est deja passe par la v1.10.0 */
function readTrk(c) {
  const cts = Number(c.ts) || 0, del = {};
  if (c.trkDel && typeof c.trkDel === 'object') {
    Object.keys(c.trkDel).sort().forEach(k => {
      const d = Number(c.trkDel[k]) || 0;
      if (RE_TRK.test(k) && d > 0) del[k] = d;
    });
  }
  const had = Array.isArray(c.trackers);
  let list = [];
  (had ? c.trackers : []).forEach(x => {
    const u = cleanTrk(x);
    if (u && !(del[u.id] >= u.ts) && !list.some(y => y.id === u.id)) list.push(u);
  });
  const old = cleanTrk(c.custom, 'custom');
  if (old) Object.assign(old, { at: 0, ts: cts });
  const cur = list.find(u => u.id === 'custom');
  if (!had) {
    if (old) list.push(old);
  } else if (old && !cur) {             /* cree par une ancienne version */
    if (!(del.custom >= cts)) list.push(old);
  } else if (cur && !old) {             /* supprime par une ancienne version */
    list = list.filter(u => u !== cur);
    del.custom = Math.max(cts, cur.ts);
  } else if (cur && !sameOld(oldTrk(cur), oldTrk(old))) {
    adoptOld(cur, old);
  }
  return { had, cts, list: trkSort(list), del };
}
/* Supprimes : gardes 400 jours, sauf s'ils sont revenus */
function pruneDel(del, list) {
  const min = Date.now() - 400 * 86400000, out = {};
  Object.keys(del).sort().forEach(k => {
    if (del[k] > min && !list.some(u => u.id === k)) out[k] = del[k];
  });
  return out;
}

/* Synchro (compte.js) : win = le reglage change le plus recemment, il donne
   les activites de sport ; chaque tableau est pris dans sa version la plus
   recente. Une copie d'avant la v1.10.0 ne connait que « custom » : elle ne
   supprime aucun autre tableau et ne change pas le type d'un tableau « En
   nombre ». opts.data : saisies fusionnees ; opts.back : sauvegarde
   restauree, ses tableaux reviennent meme s'ils avaient ete supprimes. */
function mergeCfg(win, other, opts) {
  const o = opts || {};
  const sig = r => JSON.stringify([r.list, r.del]);
  const A = readTrk(win), B = readTrk(other), was = sig(A);
  const del = Object.assign({}, A.del);
  Object.keys(B.del).forEach(k => { del[k] = Math.max(del[k] || 0, B.del[k]); });
  if (!A.had && !B.had) B.list = [];    /* deux anciennes copies : comme avant */
  [[A, B], [B, A]].forEach(([old, now]) => {
    if (old.had || !now.had) return;
    const u = old.list[0], cur = now.list.find(x => x.id === 'custom');
    if (!u) {
      /* supprime par l'ancienne version : plus recent, et plus de saisies */
      if (cur && old.cts > cur.ts && !Object.keys((o.data && o.data.custom) || {}).length) {
        now.list = now.list.filter(x => x !== cur);
        del.custom = old.cts;
      }
      return;
    }
    if (cur) {
      if (u.ts > cur.ts && !(cur.type === 'number' && u.type !== 'binary') &&
          !sameOld(oldTrk(cur), oldTrk(u))) adoptOld(cur, u);
      old.list = [];
    } else if (del.custom) {
      old.list = [];
    }
  });
  const by = {};
  A.list.concat(B.list).forEach(u => {
    const p = by[u.id];
    if (!p || u.ts > p.ts ||
        (u.ts === p.ts && JSON.stringify(u) > JSON.stringify(p))) by[u.id] = u;
  });
  if (o.back) {
    readTrk(o.back).list.forEach(u => {
      if (!(del[u.id] >= u.ts)) return;
      delete del[u.id];
      by[u.id] = Object.assign({}, by[u.id] || u, { ts: Date.now() });
    });
  }
  const list = trkSort(Object.keys(by).map(k => by[k])
    .filter(u => !(del[u.id] >= u.ts)));
  const out = Object.assign({}, win, { trackers: list, trkDel: pruneDel(del, list) });
  out.custom = oldTrk(list.find(u => u.id === 'custom'));
  /* autre chose que le plus recent des deux : une date de plus, pour qu'un
     appareil en v1.9.0 (le plus recent gagne) prenne bien la fusion */
  if (sig({ list, del: out.trkDel }) !== was) {
    out.ts = Math.max(A.cts, B.cts) + 1;
  }
  return out;
}
window.JustDoTrackers = { merge: mergeCfg };

const saveCfg = () => {
  cfg.custom = oldTrk(cfg.trackers.find(u => u.id === 'custom'));
  store.set(KCFG, cfg);
};
// Changement fait par l'utilisateur : la date sert a la synchro Cloud
// (la version la plus recente gagne entre deux appareils)
const touchCfg = () => { cfg.ts = Date.now(); saveCfg(); };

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
  const T = readTrk(c);
  c.trackers = T.list;
  c.trkDel = pruneDel(T.del, T.list);
  cfg = c;
  cfg.trackers.forEach(u => {
    if (!data[u.id] || typeof data[u.id] !== 'object') data[u.id] = {};
  });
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
  Object.keys(TRACKERS).forEach(k => {
    if (TRACKERS[k].custom) delete TRACKERS[k];
  });
  cfg.trackers.forEach(u => { TRACKERS[u.id] = trkDef(u); });
}

const uniq = a => a.filter((x, i) => a.indexOf(x) === i);
/* Jaune : a la moitie de l'objectif ; pour un score, des 80 % (28 pour un
   objectif de 35). En nombres entiers si l'objectif est entier. */
const halfOf = u => {
  const y = u.goal * (u.type === 'number' && u.max ? 0.8 : 0.5);
  return u.type === 'number' && Number.isInteger(u.goal)
    ? Math.ceil(y - 1e-9) : r2(y);
};
/* Pas des boutons - et + : 1 en general, plus large pour 10 000 pas */
const numStep = u => (!Number.isInteger(u.goal) ? (u.goal < 5 ? 0.25 : 0.5)
  : u.max || u.goal < 200 ? 1 : u.goal < 2000 ? 10 : u.goal < 5000 ? 100 : 500);
function numPresets(u) {
  const g = u.goal, m = u.max;
  if (m) {
    const s = m >= 30 ? 5 : m >= 12 ? 2 : 1;
    return uniq([g - 2 * s, g - s, g, m].filter(v => v > 0 && v <= m));
  }
  const k = v => (Number.isInteger(g) ? Math.round(v) : r2(v));
  return uniq([k(g / 2), g, k(g * 1.5)].filter(v => v > 0));
}

/* Un tableau perso, au format de TRACKERS */
function trkDef(u) {
  const one = s => ({ fr: s, en: s });
  const g = u.goal, h = halfOf(u);
  const d = {
    custom: true, id: u.id, type: u.type, name: one(u.name),
    icon: u.icon || guessIco(u.name), color: u.color, cats: null, goal: g,
    rate: v => (v >= g ? 'g' : v >= h ? 'y' : 'r'), legend: [],
    empty: { fr: 'Aucun enregistrement', en: 'No entry' }
  };
  if (u.type === 'hours') {
    return Object.assign(d, {
      kind: 'hours', max: 16, step: 0.25, def: g,
      presets: uniq([h, g, g * 1.5].map(v => Math.max(0.25, Math.round(v * 4) / 4))),
      legend: [
        ['g', one(`${fmtH(g)} +`)],
        ['y', one(`${fmtH(h)} – ${fmtH(g)}`)],
        ['r', one(`< ${fmtH(h)}`)]
      ]
    });
  }
  if (u.type === 'number') {
    const whole = Number.isInteger(g), top = whole ? g - 1 : g;
    const leg = [['g', one(`${fmtN(g)} +`)]];
    if (h < g) {
      leg.push(['y', one(h === top ? fmtN(h) : `${fmtN(h)} – ${fmtN(top)}`)]);
    }
    leg.push(['r', one(`< ${fmtN(Math.min(h, g))}`)]);
    return Object.assign(d, {
      kind: 'number', max: u.max, unit: u.unit, def: null,
      step: numStep(u), presets: numPresets(u), legend: leg
    });
  }
  return Object.assign(d, { kind: 'binary', def: 1, cnt: 'daysDone', rate: () => 'g' });
}

/* ===== État ===== */
let lang = localStorage.getItem('justdo-lang');
if (lang !== 'fr' && lang !== 'en') lang = null;

let data = {};
function loadData() {
  const d = store.get('justdo-data', {});
  data = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
  ['sleep', 'gym', 'prod'].forEach(k => {
    if (!data[k] || typeof data[k] !== 'object') data[k] = {};
  });
}
loadData();
const saveData = () => store.set('justdo-data', data);
// Trace datee des saisies supprimees : sans elle, la synchro Cloud
// les faisait revenir depuis l'autre appareil.
const KDEL = 'justdo-data-deleted';
function markDeleted(tk, days) {
  let m = store.get(KDEL, {});
  if (!m || typeof m !== 'object' || Array.isArray(m)) m = {};
  const now = Date.now(), old = now - 400 * 86400000;
  Object.keys(m).forEach(k => { if (!(m[k] > old)) delete m[k]; });
  days.forEach(d => { m[`${tk}|${d}`] = now; });
  store.set(KDEL, m);
}

/* « Annuler » une suppression : la saisie revient, plus recente que la trace
   (deja partie, peut-etre, vers l'autre appareil) */
function undelete(tk, day, rec) {
  const m = store.get(KDEL, {}) || {}, id = `${tk}|${day}`;
  const at = Number(m[id]) || 0;
  delete m[id];
  store.set(KDEL, m);
  data[tk][day] = Object.assign({}, rec, { ts: Math.max(Date.now(), at + 1) });
  saveData();
}

const small = () =>
  !!(window.matchMedia && matchMedia('(max-width: 700px)').matches);

let start = null, visits = null;
let cur = 'sleep', page = 0, filter = 'all';
let periodW = small() ? 13 : 26;
let editDate = null, entryVal = 0, entryCat = null, entryCats = [];
let pulseKey = null, animHeat = false, lastHabit = 'sleep';
let lastStats = [];   /* chiffres affichés, pour « Exporter mes résultats » */

const APP_VERSION = '1.19.0';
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
    (window.JustDoMinimal ? window.JustDoMinimal.carte() : '') +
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
    // Changer de langue (avant, le choix du premier lancement etait
    // definitif)
    '<div class="st-card">' +
    '<div class="st-perf-row">' +
    '<div>' +
    `<div class="st-title">${escHTML(t('langTitle'))}</div>` +
    `<p class="st-desc">${escHTML(t('langDesc'))}</p>` +
    '</div>' +
    '<div class="st-lang-btns">' +
    [['fr', 'Français'], ['en', 'English']].map(([code, name]) =>
      `<button type="button" data-setlang="${code}" ` +
      `class="st-toggle-btn${lang === code ? ' is-on' : ''}">` +
      `${name}</button>`
    ).join('') +
    '</div>' +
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
  $$('[data-setlang]', box).forEach(b => {
    b.onclick = () => {
      if (b.dataset.setlang === lang) return;
      localStorage.setItem('justdo-lang', b.dataset.setlang);
      location.hash = 'settings';   /* tous les ecrans changent : retour ici */
      location.reload();
    };
  });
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
/* propre a un appareil : ni dans la sauvegarde, ni restaure */
const BK_SKIP = ['justdo-auth-session', 'justdo-sync-reload', 'justdo-sync-meta', 'justdo-device',
  'justdo-notif', 'justdo-plan-sent', 'justdo-plan-remind', 'justdo-plan-remind-log'];
let bkPending = null;
/* cartes du fichier : pour quel compte, et viennent-elles d'un autre ? */
function bkCartes(p) {
  if (!p.cartes) return;
  p.pour = window.JustDoCartes.espace();
  p.dou = window.JustDoCartes.provenance(p.cartes);
}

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
        'This cannot be undone.') + (p.cartes && p.dou
        ? L(` Cartes de révision : ${p.cartes.n} dans le fichier, mais elles viennent ` +
          (p.dou === 'autre' ? 'd\'un autre compte.' : 'd\'un compte. Pour les y remettre, ' +
          'connecte-toi puis recommence.') + ' Si tu ne coches pas la case, elles ne seront pas ajoutées.' +
          (p.cartes.perdues ? ` ${p.cartes.perdues} illisible(s) laissée(s) de côté.` : ''),
          ` Flashcards: ${p.cartes.n} in the file, but they come from ` +
          (p.dou === 'autre' ? 'another account.' : 'an account. To put them back there, ' +
          'log in and try again.') + ' Unless you tick the box, they will not be added.' +
          (p.cartes.perdues ? ` ${p.cartes.perdues} unreadable ones skipped.` : '')) : p.cartes
        ? L(` Cartes de révision : ${p.cartes.n} dans le fichier, ajoutées à celles de l'appareil` +
          (p.cartes.perdues ? `, ${p.cartes.perdues} illisible(s) laissée(s) de côté.` : '.'),
          ` Flashcards: ${p.cartes.n} in the file, added to those on this device` +
          (p.cartes.perdues ? `, ${p.cartes.perdues} unreadable ones skipped.` : '.')) : p.cartesKo
        ? L(' Les cartes de révision de ce fichier sont illisibles : seul le reste sera restauré.',
          ' The flashcards in this file are unreadable: only the rest will be restored.') : '')
      : L('Garde une copie de toute ta progression (suivis, Pomodoro, ' +
        'planning, rangs) et de tes cartes de révision dans un fichier, ' +
        'ou restaure-la sur un autre téléphone.', 'Keep a copy of all your ' +
        'progress (trackers, Pomodoro, plan, ranks) and your flashcards in ' +
        'a file, or restore it on another phone.'))}</p>` +
    (p && p.cartes && p.dou
      ? '<label class="fc-maj"><input type="checkbox" id="st-bk-cartes"><span>' +
        escHTML(p.dou === 'autre'
          ? L('Ajouter ces cartes à mon compte', 'Add these cards to my account')
          : L('Les mettre sur cet appareil, sans compte', 'Put them on this device, without an account')) +
        '</span></label>' : '') +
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
    exp.onclick = async () => {
      /* cartes de revision : dans leur propre base (cartes-donnees.js) */
      let cartes = null;
      try {
        if (window.JustDoCartes) {
          cartes = await window.JustDoCartes.exporter();
          /* des cartes sont rangees ailleurs : le dire avant, pas apres */
          const a = await window.JustDoCartes.autres();
          const sans = window.JustDoCartes.espace() === 'local' && a.ailleurs
            ? L('Des cartes de révision sont rangées dans un compte. Elles ne seront pas ' +
              'dans cette sauvegarde : connecte-toi d\'abord pour les avoir.',
              'Some flashcards are stored in an account. They will not be in this ' +
              'backup: log in first to include them.')
            : a.local ? L('Des cartes de révision de cet appareil ne sont pas dans ton compte. ' +
              'Elles ne seront pas dans cette sauvegarde : range-les d\'abord depuis l\'onglet Cartes.',
              'Some flashcards on this device are not in your account. They will not be in ' +
              'this backup: move them first from the Cards tab.') : '';
          if (sans && !confirm(sans + L(' Enregistrer quand même ?', ' Save anyway?'))) return;
        }
      } catch (e) {
        if (!confirm(L('Tes cartes de révision n\'ont pas pu être lues. Enregistrer ' +
          'une sauvegarde sans elles ?', 'Your flashcards could not be read. ' +
          'Save a backup without them?'))) return;
      }
      const out = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('justdo-') === 0 && BK_SKIP.indexOf(k) < 0) {
          out[k] = localStorage.getItem(k);
        }
      }
      const file = JSON.stringify({
        app: 'justdo', version: APP_VERSION, date: new Date().toISOString(),
        data: out, cartes: cartes || undefined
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
          /* cartes abimees : le reste du fichier reste utilisable */
          let cartes = null, cartesKo = false;
          try {
            if (window.JustDoCartes) cartes = window.JustDoCartes.verifier(j.cartes);
          } catch (e) { cartesKo = true; }
          bkPending = {
            data: j.data, keys: keys, cartes: cartes, cartesKo: cartesKo,
            when: isNaN(d) ? '?' : d.toLocaleDateString(
              lang === 'en' ? 'en-GB' : 'fr-FR')
          };
          bkCartes(bkPending);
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
    ok.onclick = async () => {
      const p = bkPending;
      bkPending = null;
      if (!p) return;
      /* compte change depuis le choix du fichier : on redemande */
      if (p.cartes && p.pour !== window.JustDoCartes.espace()) {
        bkPending = p;
        bkCartes(p);
        renderSettings();
        return;
      }
      const coche = $('#st-bk-cartes', box);
      /* les cartes d'abord : si elles ne rentrent pas, rien n'a change */
      if (p.cartes && (!p.dou || (coche && coche.checked))) {
        ok.disabled = no.disabled = true;
        try { await window.JustDoCartes.restaurer(p.cartes, p.pour); } catch (e) {
          alert(L('Tes cartes de révision n\'ont pas pu être restaurées. ' +
            'Rien n\'a été modifié.', 'Your flashcards could not be restored. ' +
            'Nothing was changed.'));
          renderSettings();
          return;
        }
      }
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

const todayIdx = () => diffDays(today0(), start);
const defaultPage = () =>
  Math.max(0, Math.floor(todayIdx() / (periodW * 7)));

/* Premier jour du suivi. La grille commence un lundi, et au plus tard a la
   premiere saisie (« Hier » note le premier jour, donnees importees ou venues
   du Cloud plus anciennes que cet appareil). */
function loadStart() {
  let s = (localStorage.getItem('justdo-start') || '')
    .replace(/"/g, '');
  const known = /^\d{4}-\d{2}-\d{2}$/.test(s);
  if (!known) s = iso(today0());
  let first = s;
  Object.keys(data).forEach(tk => {
    const rec = data[tk];
    if (!rec || typeof rec !== 'object') return;
    Object.keys(rec).forEach(k => {
      if (k < first && /^\d{4}-\d{2}-\d{2}$/.test(k)) first = k;
    });
  });
  if (!known || first < s) {
    s = first;
    localStorage.setItem('justdo-start', s);
  }
  start = monday(parseISO(s));
}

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

  loadStart();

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




  // L'appli s'ouvre toujours sur l'Accueil (accueil.js) ; sans lui,
  // on garde l'ancien comportement (derniere page ouverte).
  let v = 'sleep';
  if (isView('home')) {
    v = 'home';
  } else if (!firstToday) {
    const saved = store.get(KLAST, 'sleep');
    if (isView(saved)) v = saved;
  }
  /* retour du tuto (tuto.html -> index.html#plan) ou notification touchee :
     on ouvre la page */
  const hv = (location.hash || '').slice(1);
  if (hv && isView(hv)) {
    v = hv;
    window.justdoApp.opened = hv;   /* gardee si la synchro recharge la page */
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
  if (v === 'cartes') return L('Cartes', 'Cards');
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
    b.textContent = b.dataset.fs === 'pomo' ? 'Pomodoro' : navLabel(b.dataset.fs);
    if (b.dataset.fs === 'meth') b.textContent = t('tabMeth');
  });
  const tabHomeSvg = $('#tabbar [data-go="home"] svg');
  if (tabHomeSvg) tabHomeSvg.innerHTML = NAV_ICO.home;
  paintStreak();
  // Boutons faits d'un simple symbole : un nom lisible par les
  // lecteurs d'ecran
  $('#prev').setAttribute('aria-label', t('prevP'));
  $('#next').setAttribute('aria-label', t('nextP'));
  renderCustomNav();
}

/* Tableaux perso dans le tiroir + bouton d'ajout */
const canAdd = () => cfg.trackers.length < TRK_MAX;
function renderCustomNav() {
  const box = $('#custom-nav');
  box.innerHTML = cfg.trackers.map(u =>
    `<button class="nav-item${curView === u.id ? ' active' : ''}" ` +
    `data-view="${u.id}">${navBtnHTML(u.id, u.name)}</button>`
  ).join('');
  $$('.nav-item', box).forEach(b => {
    b.onclick = () => setView(b.dataset.view);
  });
  const add = $('#trk-add');
  add.textContent = t(canAdd() ? 'trkNew' : 'trkFull');
  add.disabled = !canAdd();
}

/* Couleur d'un tableau (pastilles, image exportee, halo) */
const EXP_COL = { sleep: '#7891ff', gym: '#ff6b6b', prod: '#2dd47b' };
const colOf = v => EXP_COL[v] ||
  (TRACKERS[v] && TRACKERS[v].color) || '#9aa4ff';

/* Telephone : tous les tableaux en haut de l'onglet Suivi (le menu n'y
   existe pas), a faire glisser sur le cote */
let swKey = '';
function renderSwitch() {
  const el = $('#trk-sw');
  if (!el) return;
  const ks = Object.keys(TRACKERS);
  const key = JSON.stringify([lang, cur, canAdd(),
    ks.map(k => [k, navLabel(k), colOf(k), TRACKERS[k].icon])]);
  if (key === swKey) return;
  swKey = key;
  el.innerHTML = ks.map(k =>
    `<button type="button" class="ts-b${k === cur ? ' on' : ''}" data-v="${k}" ` +
    `style="--tc:${colOf(k)}"${k === cur ? ' aria-current="page"' : ''}>` +
    `<svg viewBox="0 0 24 24" aria-hidden="true">${icoOf(k)}</svg>` +
    `<span>${escHTML(navLabel(k))}</span></button>`
  ).join('') + (canAdd()
    ? '<button type="button" class="ts-b add" data-v="+" ' +
      `aria-label="${escHTML(t('trkTitleNew'))}">+</button>` : '');
  requestAnimationFrame(() => {
    const b = $('.ts-b.on', el);
    if (b && el.clientWidth) {
      el.scrollLeft = b.offsetLeft - (el.clientWidth - b.offsetWidth) / 2;
    }
  });
}
$('#trk-sw').onclick = e => {
  const b = e.target.closest('[data-v]');
  if (!b) return;
  if (b.dataset.v === '+') openCustom('');
  else if (b.dataset.v !== cur) setView(b.dataset.v);
};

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

/* Notification touchee alors que l'appli est deja ouverte : le service
   worker change seulement l'ancre (./#prog, ./#home) : on ouvre la page */
window.addEventListener('hashchange', () => {
  const h = (location.hash || '').slice(1);
  if (!h || !isView(h)) return;
  setView(h);
  try {
    history.replaceState(null, '', location.pathname + location.search);
  } catch (e) { /* ignore */ }
});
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
  if (!canAdd()) return;
  closeDrawer();
  openCustom('');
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
/* tableau perso : un halo de sa couleur */
const ambOf = v => {
  const tr = TRACKERS[v];
  if (AMB[v] || !tr || !tr.custom) return AMB[v] || 'rgba(154, 164, 255, .15)';
  const n = parseInt(tr.color.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, .14)`;
};
function setAmbient(v) {
  const c = ambOf(v);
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
const TAB_OF = { meth: 'pomo', cartes: 'pomo', board: 'home', rank: 'prog', plan: 'home' };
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
  $('main').dataset.vue = v;     /* « Retour » du mode minimal (minimal.css) */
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
    const inFocus = tabOf(v) === 'pomo';
    fsw.classList.toggle('hidden', !inFocus);
    $$('#focus-sw [data-fs]').forEach(b => b.classList.toggle('on', b.dataset.fs === v));
  }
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
  renderSwitch();
  renderToolbar();
  renderFilters();
  renderStats();
  renderCurve();
  renderHeat();
  renderLegend();
  renderExportBtn();
  /* déjà noté aujourd'hui : le bouton se fait discret (sauf pour des scores :
     on peut en noter plusieurs par jour) */
  const tr = TRACKERS[cur];
  const did = !!data[cur][iso(today0())] && !(tr.kind === 'number' && tr.max);
  $('#fab').textContent = t(did ? 'fabEdit' : 'fab');
  $('#fab').classList.toggle('quiet', did);
  if (pulseKey) {
    const c = $(`.cell[data-k="${pulseKey}"]`);
    if (c) c.classList.add('pulse');
    pulseKey = null;
  }
}

/* « Exporter mes résultats » : image 3:4 du suivi (export.js) */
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
    color: colOf(cur),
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
  if (tr.custom) {
    h += `<button class="chip edit chip-accent" ` +
      `data-act="custom">${escHTML(t('edit'))}</button>`;
  }
  el.innerHTML = h;
}
$('#filters').onclick = e => {
  const a = e.target.closest('[data-act]');
  if (a) {
    if (a.dataset.act === 'sessions') openSessions();
    if (a.dataset.act === 'custom') openCustom(cur);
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
    /* tableau perso qui a change de type : ses anciennes notes comptent
       dans les jours, pas dans la moyenne ni le meilleur */
    const nat = keys.filter(k => isNow(tr, rec[k]));
    const none = { v: 0, f: () => '–' };
    if (tr.kind === 'number') {
      const vals = nat.reduce((a, k) => a.concat(valuesOf(rec[k])), []);
      const sum = vals.reduce((a, v) => a + v, 0);
      const top = tr.max ? Math.max(0, ...vals) : sum;
      const whole = Number.isInteger(top);
      const f = v => fmtQ(whole ? Math.round(v) : v, tr.max);
      cards.push(Object.assign({}, vals.length ? { v: top, f } : none, {
        l: tr.max ? t('bestScore') : t('total') + (tr.unit ? ' · ' + tr.unit : '')
      }));
      cards.push(Object.assign({}, vals.length
        ? { v: sum / vals.length, f: v => fmtQ(Math.round(v * 10) / 10, tr.max) }
        : none, { l: t('avg') }));
    } else {
      const sum = nat.reduce((s, k) => s + rec[k].value, 0);
      cards.push({ v: keys.length, f: int, l: t('logged') });
      cards.push(Object.assign({}, nat.length || !keys.length
        ? { v: nat.length ? sum / nat.length : 0, f: fmtH } : none, { l: t('avg') }));
    }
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
  if (tr.custom && (tr.kind === 'binary' || !isNow(tr, rc))) {
    return ['c-s dot', `--cc:${safeColor(tr.color)};`];
  }
  if (tr.kind !== 'binary') return ['c-' + tr.rate(rc.value), ''];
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
  const items = tr.legend.map(([c, l]) => ({
    c: 'c-' + c, st: '', l: l[lang]
  }));
  if (tr.custom && Object.keys(data[cur]).some(k => !isNow(tr, data[cur][k]))) {
    items.push({ c: 'c-s dot', st: `--cc:${safeColor(tr.color)}`, l: t('oldNotes') });
  }
  return items;
}

/* ===== Courbe d'un tableau « En nombre » (courbe.js) ===== */
let curveList = false;   /* « Voir les notes » reste ouvert */
function renderCurve() {
  const el = $('#curve'), tr = TRACKERS[cur], rec = data[cur];
  const on = !!(window.JustDoCourbe && tr.kind === 'number');
  el.classList.toggle('hidden', !on);
  if (!on) { el.innerHTML = ''; return; }
  /* la meme periode que la grille ; un point par score, ou par jour note */
  const first = iso(addDays(start, page * periodW * 7));
  const last = iso(addDays(start, (page + 1) * periodW * 7 - 1));
  const pts = [];
  Object.keys(rec).filter(k => k >= first && k <= last && isNow(tr, rec[k])).sort()
    .forEach(k => valuesOf(rec[k]).forEach((v, i, a) =>
      pts.push({ k, v, n: a.length > 1 ? i + 1 : 0 })));
  window.JustDoCourbe.draw(el, {
    pts, total: Object.keys(rec).filter(k => isNow(tr, rec[k])).length,
    goal: tr.goal, max: tr.max, color: safeColor(tr.color), en: lang === 'en',
    text: v => fmtQ(v, tr.max, tr.unit), num: fmtN,
    day: (k, long) => (long ? longDate(parseISO(k)) : parseISO(k)
      .toLocaleDateString(locale(), { day: 'numeric', month: 'short' })),
    open: curveList, onOpen: v => { curveList = v; }, onPick: k => openEntry(k)
  });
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
/* --- Saisie d'un nombre : un champ a remplir, avec - et + ---
   Un score (« sur 40 ») : plusieurs par jour, entryVals les garde tous et
   entryI est celui qu'on modifie (a la fin : un nouveau). Une quantite : un
   seul total par jour. entryVal est null tant que rien de valable n'est
   ecrit : le bouton Enregistrer attend. */
let entryVals = [], entryI = 0, entryOld = '';
const VS_MAX = 20;
const parseNum = s => {
  const x = String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  return /^\d*\.?\d*$/.test(x) && /\d/.test(x) ? r2(Number(x)) : NaN;
};
const numText = v => (v === null ? '' : String(v).replace('.', lang === 'fr' ? ',' : '.'));
/* Point de depart des boutons : le dernier score note, sinon l'objectif */
function lastNum(tr) {
  const rec = data[cur];
  const ks = Object.keys(rec).filter(k => kindOf(tr, rec[k]) === 'number' && isNow(tr, rec[k])).sort();
  const vs = ks.length ? valuesOf(rec[ks[ks.length - 1]]) : [];
  return vs.length ? vs[vs.length - 1] : tr.goal;
}
function pickScore(i) {
  entryI = i;
  entryVal = i < entryVals.length ? entryVals[i] : null;
  $('#e-num').value = numText(entryVal);
  paintNum();
}
function paintNum() {
  const tr = TRACKERS[cur], inp = $('#e-num');
  const raw = inp.value.trim(), v = raw === '' ? null : parseNum(raw);
  const bad = v !== null && (isNaN(v) || v > (tr.max || NUM_MAX));
  entryVal = bad || v === null || (!tr.max && !v) ? null : v;
  $('#e-num-w').className = 'e-num' +
    (bad ? ' bad' : entryVal === null ? '' : ' tx-' + tr.rate(entryVal));
  inp.style.width = Math.max(tr.max ? 2 : 3, Math.min(8, inp.value.length || 1)) + 'ch';
  $$('#e-presets .e-pre').forEach(b => {
    b.classList.toggle('on', entryVal !== null && Math.abs(+b.dataset.v - entryVal) < 0.001);
  });
  if (!tr.max) $('#e-num-s').textContent = unitOf(entryVal === null ? 2 : entryVal, tr.unit);
  const many = !!tr.max && entryVals.length > 0;
  $('#e-vals').classList.toggle('hidden', !many);
  if (many) {
    $('#e-vals').innerHTML = entryVals.map((x, i) =>
      `<button type="button" class="chip${i === entryI ? ' on' : ''}" data-i="${i}" ` +
      `aria-pressed="${i === entryI}">${escHTML(fmtQ(x, tr.max))}</button>`).join('') +
      (entryVals.length < VS_MAX
        ? `<button type="button" class="chip edit${entryI >= entryVals.length ? ' on' : ''}" ` +
          `data-i="${entryVals.length}">${escHTML(t('newScore'))}</button>` : '');
  }
  const isNew = entryI >= entryVals.length;
  $('#e-save').disabled = entryVal === null;
  $('#e-save').textContent = t(many && isNew ? 'add' : 'save');
  $('#e-del').textContent = t(entryVals.length > 1 ? 'delScore' : 'del');
  $('#e-del').classList.toggle('hidden',
    !(data[cur][editDate] && (entryOld || !isNew)));
  const top = tr.max || NUM_MAX;
  entryNote(!bad ? entryOld : isNaN(v)
    ? L('Écris un nombre, par exemple 32 ou 1,5.', 'Type a number, for example 32 or 1.5.')
    : tr.max ? L(`Ce score va de 0 à ${fmtN(top)}.`, `This score goes from 0 to ${fmtN(top)}.`)
      : L(`Le maximum est ${fmtN(top)}.`, `The maximum is ${fmtN(top)}.`), bad);
}
function entryNote(txt, bad) {
  const n = $('#e-note');
  n.textContent = txt || '';
  n.classList.toggle('hidden', !txt);
  n.classList.toggle('bad', !!bad);
}
function stepNum(d) {
  const tr = TRACKERS[cur];
  const from = parseNum($('#e-num').value);
  const v = isNaN(from) ? (tr.max ? lastNum(tr) : d > 0 ? tr.step : 0) : from + d * tr.step;
  $('#e-num').value = numText(r2(lim(v, 0, tr.max || NUM_MAX)));
  paintNum();
}
$('#e-num').addEventListener('input', () => paintNum());
$('#e-num').addEventListener('focus', e => e.target.select());
$('#e-num').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    if (!$('#e-save').disabled) $('#e-save').click();
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    stepNum(e.key === 'ArrowUp' ? 1 : -1);
  }
});
$('#e-vals').onclick = e => {
  const b = e.target.closest('[data-i]');
  if (b) pickScore(+b.dataset.i);
};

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
  const by = (store.get('justdo-pomo-stats', {}) || {}).minByDay || {};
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
    touchCfg();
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
  /* note d'avant un changement de type : elle reste, sauf si on la remplace */
  const mine = !ex || isNow(tr, ex);
  entryOld = mine ? '' : L(`Déjà noté ce jour-là : ${valueText(tr, ex)}. ` +
    'Enregistrer remplace cette note.', `Already logged that day: ${valueText(tr, ex)}. ` +
    'Saving replaces it.');
  entryVal = ex && mine ? ex.value : guess(tr, key);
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
  const isNum = tr.kind === 'number';
  $('#e-val').classList.toggle('hidden', isNum);
  $('#e-num-w').classList.toggle('hidden', !isNum);
  $('#e-vals').classList.add('hidden');
  $('#e-save').disabled = false;
  $('#e-save').textContent = t('save');
  $('#e-del').textContent = t('del');
  entryNote(entryOld);
  const pr = $('#e-presets'), fh = cur === 'prod' ? focusH(key) : 0;
  pr.innerHTML = (fh ? `<button type="button" class="e-pre foc" data-v="${fh}">` +
    `${escHTML(t('focusOf') + fmtH(fh))}</button>` : '') +
    (tr.presets || []).filter(v => Math.abs(v - fh) > 0.01).map(v =>
      `<button type="button" class="e-pre" data-v="${v}">` +
      `${escHTML(isNum ? fmtN(v) : fmtH(v))}</button>`
    ).join('');
  drawCats();
  drawHours();
  $('#e-del').classList.toggle('hidden', !ex);
  if (isNum) {
    entryVals = ex && mine ? valuesOf(ex).slice() : [];
    $('#e-num').setAttribute('aria-label', tr.name[lang]);
    $('#e-num-s').textContent = tr.max ? '/' + fmtN(tr.max) : tr.unit;
    /* aujourd'hui, on vient surtout ajouter un score ; un autre jour, le relire */
    pickScore(tr.max && (key === iso(today0()) || !entryVals.length)
      ? Math.min(entryVals.length, VS_MAX - 1) : Math.max(0, entryVals.length - 1));
  } else if (tr.kind !== 'binary') paintVal();
}
function openEntry(key) {
  fillEntry(key);
  $('#entry-dlg').showModal();
  if (TRACKERS[cur].kind === 'number') focusField($('#e-num'));
}
/* Ordinateur : on peut taper tout de suite dans le champ ; au doigt, le
   clavier ne s'ouvre pas tout seul par-dessus la fenetre */
const mouseUser = () => !!(window.matchMedia && matchMedia('(pointer: fine)').matches);
function focusField(el) {
  const a = document.activeElement;
  if (el && mouseUser()) el.focus();
  else if (!mouseUser() && a && a.tagName === 'INPUT') a.blur();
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
  const num = TRACKERS[cur].kind === 'number';
  if (p && num) {
    $('#e-num').value = numText(+p.dataset.v);
    paintNum();
    return;
  }
  if (p) {
    entryVal = +p.dataset.v;
    paintVal('tap');
    return;
  }
  const b = e.target.closest('[data-d]');
  if (!b) return;
  if (num) { stepNum(Number(b.dataset.d)); return; }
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
    /* une activite supprimee depuis ne doit pas bloquer la derniere */
    const known = (TRACKERS.gym.cats || []).map(c => c[0]);
    entryCats = entryCats.filter(x => known.indexOf(x) >= 0);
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
  if (cur === 'gym') {
    /* dans l'ordre des activites ; cat = la premiere (ancien format,
       lu par le bilan, les rangs et les anciennes versions) */
    const order = (TRACKERS.gym.cats || []).map(c => c[0]);
    const cats = entryCats.slice().sort((a, b) =>
      (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    data.gym[editDate] = cats.length > 1
      ? { value: entryVal, cat: cats[0], cats: cats, ts: Date.now() }
      : { value: entryVal, cat: cats[0] || null, ts: Date.now() };
  } else if (TRACKERS[cur].custom) {
    const tr = TRACKERS[cur];
    if (tr.kind === 'number') {
      if (entryVal === null) return;
      entryVals[entryI] = entryVal;
      data[cur][editDate] = numEntry(tr, entryVals);
    } else {
      data[cur][editDate] = {
        value: entryVal, cat: null, k: tr.type, ts: Date.now()
      };
    }
  } else {
    data[cur][editDate] = {
      value: entryVal, cat: entryCat, ts: Date.now()
    };
  }
  saveData();
  if (parseISO(editDate) < start) { loadStart(); page = defaultPage(); }
  document.dispatchEvent(new CustomEvent('justdo:entry',
    { detail: { tracker: cur, date: editDate } }));
  pulseKey = editDate;
  $('#entry-dlg').close();
  renderTracker();
};
/* Saisie d'un nombre : value = le meilleur score du jour, vs = tous */
function numEntry(tr, vals) {
  const r = {
    value: tr.max ? Math.max(...vals) : vals[0],
    cat: null, k: 'number', m: tr.max || 0, ts: Date.now()
  };
  if (vals.length > 1) r.vs = vals.slice();
  return r;
}
$('#e-del').onclick = () => {
  const v = cur, k = editDate, tr = TRACKERS[v], old = data[v][k];
  if (tr.kind === 'number' && !entryOld && entryVals.length > 1) {
    /* un score parmi plusieurs : les autres restent */
    entryVals.splice(entryI, 1);
    data[v][k] = numEntry(tr, entryVals);
    saveData();
    pulseKey = k;
    $('#entry-dlg').close();
    renderTracker();
    return;
  }
  /* la serie, les rangs et l'accueil suivent aussi une suppression */
  const told = () => document.dispatchEvent(new CustomEvent('justdo:action',
    { detail: { kind: 'entry', date: k } }));
  delete data[v][k];
  markDeleted(v, [k]);
  saveData();
  $('#entry-dlg').close();
  renderTracker();
  told();
  window.jdToast(t('entDel'), t('undo'), () => {
    if (!TRACKERS[v] || !data[v] || data[v][k]) return;
    undelete(v, k, old);
    if (cur === v) renderTracker();
    told();
  });
};
$('#e-cancel').onclick = () => $('#entry-dlg').close();
$('#entry-dlg').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.close();
});

/* ===== Fenêtres de réglage (séances, tableau perso) ===== */
let dlg = null, cfgMode = '';
let draft = [];
let cu = null, cuId = '', cuSure = false, cuErr = null;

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
  const sel = '[data-act],[data-col],[data-type],[data-g],[data-mode],[data-ico],[data-idea]';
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
    return;
  }
  cu[inp.dataset.f] = inp.value;
  if (cuErr && cuErr.f === inp.dataset.f) { cuErr = null; paintErr(); }
  if (inp.dataset.f === 'name' && !cu.icon) paintIco();
  if (inp.dataset.f !== 'name') paintHint();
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
    cfg.sessions = draft.map(s => ({
      id: s.id,
      name: s.name.trim().slice(0, 24) || t('sessDefault'),
      color: s.color
    }));
    touchCfg();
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
/* Idees pretes a l'emploi : un toucher remplit la fenetre, tout reste
   modifiable */
const ideas = () => [
  { name: L('Lecture', 'Reading'), type: 'hours', hGoal: 0.5, color: PAL[2] },
  lang === 'fr'
    ? { name: 'Code de la route', type: 'number', mode: 'score', sGoal: '35', sMax: '40', color: PAL[5] }
    : { name: 'Driving theory', type: 'number', mode: 'score', sGoal: '43', sMax: '50', color: PAL[5] },
  { name: L('Eau', 'Water'), type: 'number', mode: 'qty', qGoal: '6', unit: L('verres', 'glasses'), color: PAL[4] },
  { name: L('Anglais', 'Languages'), type: 'hours', hGoal: 0.5, color: PAL[7] },
  { name: L("Pas d'écran après 22\u00a0h", 'No screen after 10\u00a0pm'), type: 'binary', color: PAL[6] }
].filter(x => !cfg.trackers.some(u => plain(u.name) === plain(x.name)));

/* Brouillon de la fenetre : les nombres restent en texte, comme tapes */
function openCustom(id) {
  const u = id ? cfg.trackers.find(x => x.id === id) : null;
  if (id ? !u : !canAdd()) return;
  const d = getDlg();
  cfgMode = 'custom';
  cuId = u ? u.id : '';
  cuSure = false;
  cuErr = null;
  /* premiere couleur libre, en commencant par le bleu */
  const free = PAL.slice(5).concat(PAL.slice(0, 5))
    .find(c => !cfg.trackers.some(x => x.color === c)) || PAL[5];
  cu = {
    name: '', type: 'hours', hGoal: 1, mode: 'qty', qGoal: '10', unit: '',
    sGoal: '', sMax: '', color: free, icon: ''
  };
  if (u) {
    Object.assign(cu, { name: u.name, type: u.type, color: u.color, icon: u.icon });
    if (u.type === 'hours') cu.hGoal = u.goal;
    if (u.type === 'number' && u.max) {
      Object.assign(cu, { mode: 'score', sGoal: numText(u.goal), sMax: numText(u.max) });
    } else if (u.type === 'number') {
      Object.assign(cu, { qGoal: numText(u.goal), unit: u.unit });
    }
  }
  drawCustom();
  d.showModal();
  focusField(u ? null : $('#cf-name'));
}

/* Ce que la fenetre decrit, ou l'erreur a corriger { f: champ, m: message } */
function readDraft() {
  const r = {
    name: cu.name.trim().slice(0, 24), type: cu.type, goal: cu.hGoal, max: null,
    unit: '', color: cu.color, icon: cu.icon
  };
  if (cu.type !== 'number') return r;
  const score = cu.mode === 'score';
  const g = parseNum(score ? cu.sGoal : cu.qGoal);
  const f = score ? 'sGoal' : 'qGoal';
  if (score) {
    const m = parseNum(cu.sMax);
    if (!(m > 0 && m <= NUM_MAX)) {
      return { err: { f: 'sMax', m: L('Écris sur combien est le score, par exemple 40.',
        'Type what the score is out of, for example 40.') } };
    }
    r.max = m;
    if (g > m) {
      return { err: { f, m: L(`Le score visé ne peut pas dépasser ${fmtN(m)}.`,
        `The target score cannot be above ${fmtN(m)}.`) } };
    }
  }
  if (!(g > 0 && g <= NUM_MAX)) {
    return { err: { f, m: L('Écris un objectif plus grand que 0.', 'Type a goal above 0.') } };
  }
  r.goal = g;
  if (!score) r.unit = cu.unit.trim().slice(0, 12);
  return r;
}

/* Le code de la route se passe sur 40, avec 35 au minimum : proposes
   d'office quand on choisit un score */
function fillScore() {
  if (cu.sGoal || cu.sMax) return;
  const road = guessIco(cu.name) === 'car';
  cu.sGoal = road ? (lang === 'fr' ? '35' : '43') : '15';
  cu.sMax = road ? (lang === 'fr' ? '40' : '50') : '20';
}

function drawCustom() {
  const seg = (attr, id, now, lab) =>
    `<button type="button" data-${attr}="${id}" class="${now === id ? 'on' : ''}" ` +
    `aria-pressed="${now === id}">${escHTML(lab)}</button>`;
  const lab = (txt, id) =>
    `<label class="cfg-lab"${id ? ` for="${id}"` : ''}>${escHTML(txt)}</label>`;
  const inp = (f, o) =>
    `<input class="cfg-in" id="cf-${f}" data-f="${f}" value="${escHTML(cu[f])}" ` +
    `autocomplete="off" ${o}>`;
  const numIn = f => inp(f, 'inputmode="decimal" maxlength="9"');
  const list = cuId ? [] : ideas();
  const idea = list.length
    ? `<div class="cfg-lab">${escHTML(t('trkIdeas'))}</div><div class="chips cfg-ideas">` +
      list.map((x, i) =>
        `<button type="button" class="chip" data-idea="${i}">` +
        `<i class="cd" style="--cc:${x.color}"></i>${escHTML(x.name)}</button>`).join('') + '</div>'
    : '';
  let opt = '';
  if (cu.type === 'hours') {
    opt = `<div class="cfg-lab">${escHTML(t('trkGoal'))}</div>` +
      '<div class="cfg-goal">' +
      '<button type="button" class="step" data-g="-1" aria-label="−">−</button>' +
      `<b id="cg-v">${fmtH(cu.hGoal)}</b>` +
      '<button type="button" class="step" data-g="1" aria-label="+">+</button></div>';
  } else if (cu.type === 'number') {
    const score = cu.mode === 'score';
    opt = '<div class="cfg-seg cfg-sub">' +
      seg('mode', 'score', cu.mode, t('numScore')) +
      seg('mode', 'qty', cu.mode, t('numQty')) + '</div>' +
      '<div class="cfg-2col"><div>' + (score
      ? lab(t('numAim'), 'cf-sGoal') + numIn('sGoal') + '</div><div>' +
        lab(t('numOutOf'), 'cf-sMax') + numIn('sMax')
      : lab(t('trkGoal'), 'cf-qGoal') + numIn('qGoal') + '</div><div>' +
        lab(t('numUnit'), 'cf-unit') +
        inp('unit', `maxlength="12" placeholder="${escHTML(t('numUnitPh'))}"`)) +
      '</div></div>';
  }
  const del = !cuId ? '' :
    '<button type="button" class="ghost danger cfg-del" ' +
    `data-act="cdel">${escHTML(t('trkDel'))}</button>`;
  $('#cfg-body').innerHTML =
    '<div class="dlg-head">' +
    `${escHTML(t(cuId ? 'trkTitleEdit' : 'trkTitleNew'))}</div>` + idea +
    lab(t('trkName'), 'cf-name') +
    inp('name', `maxlength="24" placeholder="${escHTML(t('trkNamePh'))}"`) +
    `<div class="cfg-lab">${escHTML(t('trkType'))}</div>` +
    '<div class="cfg-seg">' +
    seg('type', 'hours', cu.type, t('typeHours')) +
    seg('type', 'binary', cu.type, t('typeYes')) +
    seg('type', 'number', cu.type, t('typeNum')) + '</div>' + opt +
    '<p class="cfg-hint cfg-err hidden" id="cfg-err" role="alert"></p>' +
    '<p class="cfg-hint" id="cfg-tip"></p>' +
    `<div class="cfg-lab">${escHTML(t('trkIcon'))}</div>` +
    '<div class="cfg-ico">' + Object.keys(TRK_ICO).map(k =>
      `<button type="button" data-ico="${k}" aria-label="${k}">` +
      `<svg viewBox="0 0 24 24" aria-hidden="true">${TRK_ICO[k]}</svg></button>`).join('') + '</div>' +
    `<div class="cfg-lab">${escHTML(t('trkColor'))}</div>` +
    `<div class="cfg-pal one">${palHTML(cu.color)}</div>` +
    del + actionsHTML(t(cuId ? 'save' : 'create'));
  paintIco();
  paintHint();
  paintErr();
}
function paintIco() {
  const box = $('.cfg-ico', $('#cfg-body'));
  const now = cu.icon || guessIco(cu.name);
  box.style.setProperty('--tc', cu.color);
  $$('[data-ico]', box).forEach(b => {
    b.classList.toggle('on', b.dataset.ico === now);
    b.setAttribute('aria-pressed', String(b.dataset.ico === now));
  });
}
function paintErr() {
  const p = $('#cfg-err');
  p.textContent = cuErr ? cuErr.m : '';
  p.classList.toggle('hidden', !cuErr);
  $$('.cfg-in', $('#cfg-body')).forEach(x => {
    x.classList.toggle('bad', !!cuErr && cuErr.f === x.dataset.f);
  });
}
/* Couleurs des cases, avec les vraies valeurs ; et ce que deviennent les
   notes si le type change */
function paintHint() {
  const r = readDraft(), out = [];
  if (cu.type === 'binary') out.push(t('hintYes'));
  if (cu.type === 'hours') out.push(t('hintHours'));
  if (cu.type === 'number' && !r.err) {
    const h = halfOf(r), g = fmtQ(r.goal, r.max, r.unit);
    out.push(h < r.goal
      ? L(`Vert à partir de ${g}, jaune à partir de ${fmtN(h)}, rouge en dessous.`,
        `Green from ${g}, yellow from ${fmtN(h)}, red below.`)
      : L(`Vert à partir de ${g}, rouge en dessous.`, `Green from ${g}, red below.`));
    if (r.max) out.push(t('hintScore'));
  }
  const n = cuId ? keptDays(r) : 0;
  if (n) {
    const avg = r.type === 'binary' ? ['', '']
      : [', sans compter dans la moyenne', ', without counting in the average'];
    out.push(L((n > 1 ? `Tes ${n} jours déjà notés restent dans la grille`
      : 'Ton jour déjà noté reste dans la grille') + avg[0] + '.',
    (n > 1 ? `Your ${n} logged days stay in the grid`
      : 'Your logged day stays in the grid') + avg[1] + '.'));
  }
  $('#cfg-tip').textContent = out.join(' ');
}
/* Jours notes qui deviendraient des « anciennes notes » */
function keptDays(r) {
  const rec = data[cuId] || {}, now = TRACKERS[cuId];
  if (r.err || !now) return 0;
  const next = { custom: true, type: r.type, max: r.max };
  return Object.keys(rec).filter(k =>
    !isNow(next, Object.assign({ k: kindOf(now, rec[k]) }, rec[k]))).length;
}
/* Avant un changement de type : chaque note garde le sien (et son unite) */
function keepOld(u) {
  const rec = data[u.id] || {}, tr = TRACKERS[u.id], now = Date.now();
  Object.keys(rec).forEach(d => {
    const r = rec[d], add = {};
    if (!r || typeof r !== 'object') return;
    const k = kindOf(tr, r);
    if (!r.k) add.k = k;
    if (k === 'number' && r.m === undefined) add.m = u.max || 0;
    if (k === 'number' && !(r.m || add.m) && u.unit && !r.u) add.u = u.unit;
    if (Object.keys(add).length) rec[d] = Object.assign({}, r, add, { ts: now });
  });
}
/* Deux tableaux ne portent pas le meme nom par defaut */
function defName() {
  const base = t('trkDefault');
  for (let i = 1; ; i++) {
    const n = i > 1 ? base + ' ' + i : base;
    if (!cfg.trackers.some(u => u.name === n)) return n;
  }
}

function customClick(b) {
  const a = b.dataset.act;
  const redraw = f => {
    drawCustom();
    if (f) focusField($('#cf-' + f));
  };
  if (b.dataset.idea) {
    Object.assign(cu, { icon: '', sGoal: '', sMax: '', unit: '' }, ideas()[+b.dataset.idea]);
    cuErr = null;
    redraw();
  } else if (b.dataset.type) {
    if (cu.type === b.dataset.type) return;
    cu.type = b.dataset.type;
    cuErr = null;
    /* « Code de la route » : c'est un score */
    if (cu.type === 'number' && !cu.sMax && guessIco(cu.name) === 'car') cu.mode = 'score';
    if (cu.type === 'number' && cu.mode === 'score') fillScore();
    redraw();
  } else if (b.dataset.mode) {
    if (cu.mode === b.dataset.mode) return;
    cu.mode = b.dataset.mode;
    cuErr = null;
    if (cu.mode === 'score') fillScore();
    redraw(cu.mode === 'score' ? 'sGoal' : 'qGoal');
  } else if (b.dataset.ico) {
    cu.icon = b.dataset.ico;
    paintIco();
  } else if (b.dataset.g) {
    /* de 15 en 15 minutes jusqu'a 1 h, puis de 30 en 30 */
    const up = Number(b.dataset.g) > 0;
    const s = cu.hGoal < 1 || (cu.hGoal === 1 && !up) ? 0.25 : 0.5;
    cu.hGoal = lim(cu.hGoal + (up ? s : -s), 0.25, 16);
    $('#cg-v').textContent = fmtH(cu.hGoal);
  } else if (b.dataset.col) {
    cu.color = b.dataset.col;
    $$('.pal-sw', $('#cfg-body')).forEach(x => {
      x.classList.toggle('on', x === b);
    });
    paintIco();
  } else if (a === 'cdel') {
    const n = Object.keys(data[cuId] || {}).length;
    if (!cuSure) {
      cuSure = true;
      b.textContent = !n ? t('trkSure') : L(
        `Confirmer : effacer aussi ${n > 1 ? `ses ${n} jours notés` : 'son jour noté'}`,
        `Confirm: also delete its ${n > 1 ? `${n} logged days` : 'logged day'}`);
      b.classList.add('sure');
      return;
    }
    cfg.trackers = cfg.trackers.filter(u => u.id !== cuId);
    cfg.trkDel[cuId] = Date.now();
    markDeleted(cuId, Object.keys(data[cuId] || {}));
    delete data[cuId];
    saveData();
    touchCfg();
    syncTrackers();
    dlg.close();
    renderCustomNav();
    setView('sleep');
  } else if (a === 'save') {
    const r = readDraft();
    if (r.err) {
      cuErr = r.err;
      paintErr();
      const x = $('#cf-' + r.err.f);
      if (x) x.focus();
      return;
    }
    if (!r.name) r.name = defName();
    const now = Date.now();
    let u = cfg.trackers.find(x => x.id === cuId);
    if (u) {
      if (u.type !== r.type || (u.max || 0) !== (r.max || 0)) keepOld(u);
      Object.assign(u, cleanTrk(Object.assign({}, u, r, { ts: now })));
    } else {
      /* supprime entre-temps sur un autre appareil : il est recree */
      u = cleanTrk(Object.assign({
        id: 't_' + now.toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0'),
        at: now, ts: now
      }, r));
      cfg.trackers.push(u);
      data[u.id] = {};
    }
    saveData();
    touchCfg();
    syncTrackers();
    dlg.close();
    renderCustomNav();
    setView(u.id);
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
  /* Tableaux perso, pour les tuiles et les pastilles de l'accueil */
  customs: () => (cfg ? cfg.trackers : []).map(u => {
    const g = u.type === 'hours' ? fmtH(u.goal) : fmtQ(u.goal, u.max, u.unit);
    return {
      id: u.id, name: u.name, color: u.color, type: u.type,
      sub: u.type === 'binary' ? L('Oui ou non, chaque jour', 'Yes or no, every day')
        : u.max ? L(`Objectif : ${g}`, `Goal: ${g}`)
          : L(`Objectif : ${g} par jour`, `Goal: ${g} a day`)
    };
  }),
  canAdd: () => !!cfg && canAdd(),
  newTracker: () => {
    if (!cfg || !canAdd()) return;
    closeDrawer();
    openCustom('');
  },
  /* Bilan de la semaine (bilan.js) : un resume par tableau perso note ces
     jours-la (text vide : seul le nombre de jours compte) */
  trkWeek: keys => (cfg ? cfg.trackers : []).map(u => {
    const tr = TRACKERS[u.id], rec = data[u.id] || {};
    const ks = keys.filter(k => rec[k]);
    if (!ks.length) return null;
    const vals = ks.filter(k => isNow(tr, rec[k]))
      .reduce((a, k) => a.concat(valuesOf(rec[k])), []);
    const sum = vals.reduce((a, v) => a + v, 0);
    let text = '';
    if (vals.length && u.type === 'hours') text = fmtH(sum);
    if (vals.length && u.type === 'number') {
      text = u.max ? L('moyenne ', 'average ') +
        fmtQ(Math.round(sum / vals.length * 10) / 10, u.max) : fmtQ(r2(sum), 0, u.unit);
    }
    return { name: u.name, color: u.color, days: ks.length, text };
  }).filter(Boolean),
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
  /* Donnees fusionnees par la synchro (compte.js) : relues et reaffichees
     sans recharger la page. Le planning et le Pomodoro relisent les leurs
     (planReload, pomoReload). */
  reload: () => {
    if (!cfg || !start) return;
    loadData();
    loadCfg();
    loadStart();
    visits = store.get('justdo-visits', visits);
    renderCustomNav();
    paintStreak();
    const v = curView;
    if (TRACKERS[v]) {
      page = Math.min(page, defaultPage());
      cur = v;
      setTitle(TRACKERS[v].name[lang]);
      setAmbient(v);
      renderTracker();
    } else if (RE_TRK.test(v || '')) {
      setView('home');          /* tableau supprime sur un autre appareil */
    } else if (v === 'home' || v === 'prog') {
      const ex = extras()[v];
      if (ex) ex.show();
    }
  },
  /* Les 7 derniers jours d'un tableau, dans les couleurs de ses cases,
     et le chiffre qui les resume (icones de l'accueil) */
  week: v => {
    const tr = TRACKERS[v], rec = data[v] || {};
    if (!tr) return null;
    const days = [];
    let n = 0, vals = [];
    for (let i = 6; i >= 0; i--) {
      const r = rec[iso(addDays(today0(), -i))];
      const c = r ? cellOf(tr, r) : ['c-n', ''];
      if (r) {
        n += v === 'gym' ? sessCount(r) : 1;
        if (isNow(tr, r)) vals = vals.concat(valuesOf(r));
      }
      days.push({ c: c[0].replace(' dot', ''), s: c[1], today: !i });
    }
    const one = n === 1, sum = vals.reduce((a, x) => a + (Number(x) || 0), 0);
    const count = `${n} ${t(one ? 'dayOne' : 'days')}`;
    const text = !n ? t('wkNone')
      : v === 'gym' ? `${n} ${t(one ? 'sess1' : 'sessN')}`
        : v === 'sleep' ? `${fmtH(Math.round(sum / n * 12) / 12)} ${t('perNight')}`
          : !vals.length || tr.kind === 'binary' ? count
            : tr.kind === 'hours' ? fmtH(sum)
              : tr.max ? L('moy. ', 'avg ') + fmtQ(Math.round(sum / vals.length * 10) / 10, tr.max)
                : fmtQ(r2(sum), 0, tr.unit);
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
  start = monday(s);
  const top = tr.goal ? tr.goal * 1.4 : 4;
  for (let i = 0; i <= n; i++) {
    if (Math.random() < 0.2) continue;
    const key = iso(addDays(s, i));
    let value;
    if (tr.kind === 'binary') {
      if (Math.random() < 0.5) continue;
      value = 1;
    } else if (tr.kind === 'number') {
      value = Math.min(tr.max || NUM_MAX, Math.round((0.6 + i / n * 0.3 +
        Math.random() * 0.25) * tr.goal));
      rec[key] = { value, cat: null, k: 'number', m: tr.max || 0 };
      continue;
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
