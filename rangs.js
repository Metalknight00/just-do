/* Just do v0.7.0 - rangs.js : points, rangs, bonhommes */
(function () {
'use strict';

const R_MAX = 'justdo-rank-max';
const R_LOG = 'justdo-pomo-log';
const R_WARN = 'justdo-rank-warn';
const L = () => (lang === 'en' ? 'en' : 'fr');
const fmt = n => Math.round(n).toLocaleString(locale());


/* ===== Rangs (seuils en points : a ajuster ici) ===== */
const RANKS = [
  { th: 0, c: '#8c8c96',
    n: { fr: 'Sans vie', en: 'Lifeless' },
    s: { fr: 'Allongé à côté du canapé. Même ses « z » ont ' +
         'du mal à décoller.',
         en: 'Lying next to the couch. Even his "z"s can ' +
         'barely take off.' } },
  { th: 100, c: '#7d8aa6',
    n: { fr: 'Procrastination', en: 'Procrastination' },
    s: { fr: 'Les livres sont fermés, le téléphone est ' +
         'ouvert. « Encore 5 minutes. »',
         en: 'Books closed, phone open. "Just 5 more ' +
         'minutes."' } },
  { th: 400, c: '#f2c14e',
    n: { fr: 'Motivation', en: 'Motivation' },
    s: { fr: 'Un déclic. Il se lève d\'un bond et ouvre ' +
         'enfin son cahier.',
         en: 'A spark. He jumps up and finally opens his ' +
         'notebook.' } },
  { th: 1200, c: '#ff5a5f',
    n: { fr: 'Rage', en: 'Rage' },
    s: { fr: 'Il transforme sa frustration en énergie. Le ' +
         'sac de frappe en fait les frais.',
         en: 'He turns frustration into energy. The ' +
         'punching bag pays for it.' } },
  { th: 3000, c: '#4cc3e8',
    n: { fr: 'Confiance', en: 'Confidence' },
    s: { fr: 'Il sait ce qu\'il vaut. Bras croisés, ' +
         'regard droit, cape au vent.',
         en: 'He knows his worth. Arms crossed, eyes ' +
         'forward, cape in the wind.' } },
  { th: 6500, c: '#4fd1a1',
    n: { fr: 'Discipline', en: 'Discipline' },
    s: { fr: 'Même sans l\'envie, la case est cochée. ' +
         'Chaque jour, sans discuter.',
         en: 'Even without the urge, the box gets ticked. ' +
         'Every day, no questions.' } },
  { th: 12000, c: '#b07cff',
    n: { fr: 'Signes d\'obsession',
         en: 'Signs of obsession' },
    s: { fr: 'Les post-it couvrent les murs, le café ' +
         's\'empile. Il ne pense plus qu\'à ça.',
         en: 'Sticky notes cover the walls, coffee cups ' +
         'pile up. He thinks of nothing else.' } },
  { th: 25000, c: '#ffd479',
    n: { fr: 'Obsession', en: 'Obsession' },
    s: { fr: 'Il pousse son rocher jusqu\'au sommet, et ' +
         'il sourit. Clin d\'œil à Sisyphe.',
         en: 'He pushes his boulder to the top, and ' +
         'smiles. A nod to Sisyphus.' } }
];
const TH = RANKS.map(r => r.th);
const rankIdx = p => {
  let i = 0;
  TH.forEach((v, j) => { if (p >= v) i = j; });
  return i;
};
/* Un rang ne redescend jamais */
const shown = p => Math.max(rankIdx(p), store.get(R_MAX, 0));


/* ===== Textes ===== */
const TX = {
  fr: {
    title: 'Rang', pts: 'pts', today: "Aujourd'hui",
    week: '7 derniers jours', mult: 'Multiplicateur',
    max: 'Rang maximum atteint',
    toNext: (n, m) => `${n} pts avant ${m}`,
    det: 'Détail des points', ladder: 'Les rangs',
    how: 'Comment gagner des points',
    empty: 'Pas encore de points. Enregistre une case ' +
      'pour commencer.',
    bonus: 'Bonus', up: 'Nouveau rang', go: 'Continuer',
    ok: 'Compris', warnT: "Petit moment d'honnêteté",
    warnB: "Tu viens de passer d'une activité presque nulle " +
      'à une très grosse journée. Tricher sur ses points, ' +
      "c'est se mentir à soi-même : ça ne t'apporte rien et " +
      "ça n'a aucun intérêt. Mais si ce travail est bien " +
      "réel, alors continue comme ça, c'est du sérieux.",
    rules: [
      'Sommeil : 10 pts en vert (7 – 9 h), 5 en jaune, 2 en rouge.',
      'Sport : 15 pts par séance.',
      'Productivité : 10 pts la 1re heure, 12 la 2e, 15 la 3e, ' +
        '18 chaque heure suivante.',
      'Pomodoro : 8 pts pour 25 min, 18 pts pour 50 min.',
      'Tableau perso : comme la productivité (moitié moins) ' +
        'ou 8 pts pour un oui/non.',
      'Série : ×1,1 dès 3 jours, ×1,25 dès 7, ×1,5 dès 14, ' +
        '×2 dès 30 (maximum).',
      'Bonus : jour parfait +20. Séries de 7, 30 et 100 jours : ' +
        '+50, +200, +500.',
      'Un rang ne redescend jamais.'
    ]
  },
  en: {
    title: 'Rank', pts: 'pts', today: 'Today',
    week: 'Last 7 days', mult: 'Multiplier',
    max: 'Top rank reached',
    toNext: (n, m) => `${n} pts to ${m}`,
    det: 'Points breakdown', ladder: 'The ranks',
    how: 'How to earn points',
    empty: 'No points yet. Log a square to get started.',
    bonus: 'Bonus', up: 'New rank', go: 'Continue',
    ok: 'Got it', warnT: 'A moment of honesty',
    warnB: 'You just went from almost no activity to a very ' +
      'big day. Cheating on your points is lying to ' +
      'yourself: it brings you nothing and it is pointless. ' +
      'But if this work is real, then keep going, that is ' +
      'serious.',
    rules: [
      'Sleep: 10 pts in green (7 – 9 h), 5 in yellow, 2 in red.',
      'Workout: 15 pts per session.',
      'Productivity: 10 pts for the 1st hour, 12 for the 2nd, ' +
        '15 for the 3rd, 18 for each following hour.',
      'Pomodoro: 8 pts for 25 min, 18 pts for 50 min.',
      'Custom tracker: like productivity (half as much) ' +
        'or 8 pts for yes / no.',
      'Streak: ×1.1 from 3 days, ×1.25 from 7, ×1.5 from 14, ' +
        '×2 from 30 (maximum).',
      'Bonus: perfect day +20. 7, 30 and 100 day streaks: ' +
        '+50, +200, +500.',
      'A rank never goes back down.'
    ]
  }
};


/* ===== Calcul des points (recalcule depuis les donnees) ===== */
const TRK = ['sleep', 'gym', 'prod', 'custom'];
const MILES = [[7, 50], [30, 200], [100, 500]];
const TIERS = [10, 12, 15, 18];

const mult = r =>
  (r >= 30 ? 2 : r >= 14 ? 1.5 : r >= 7 ? 1.25 :
    r >= 3 ? 1.1 : 1);

function hoursPts(h, k) {
  let p = 0, left = h;
  for (let i = 0; left > 1e-9; i++) {
    const part = Math.min(1, left);
    p += TIERS[Math.min(i, 3)] * part;
    left -= part;
  }
  return p * k;
}
const pomoPts = m => (m >= 45 ? 18 * m / 50 : 8 * m / 25);

function basePts(k, r) {
  const tr = TRACKERS[k];
  if (!tr || !r) return 0;
  const v = Number(r.value) || 0;
  if (k === 'sleep') {
    const c = tr.rate(v);
    return c === 'g' ? 10 : c === 'y' ? 5 : 2;
  }
  if (k === 'gym') return 15;
  if (k === 'prod') return hoursPts(v, 1);
  if (tr.kind === 'binary') return 8;
  return hoursPts(v, 0.5);
}

function compute() {
  const ev = [], run0 = {};
  const add = (d, p, s) => {
    const q = Math.round(p);
    if (q > 0) ev.push({ d, p: q, s });
  };
  TRK.forEach(k => {
    const rec = data[k];
    if (!rec || !TRACKERS[k]) return;
    let run = 0, prev = null;
    const done = {};
    Object.keys(rec).sort().forEach(key => {
      const b = basePts(k, rec[key]);
      if (b <= 0) { run = 0; prev = null; return; }
      const dt = parseISO(key);
      run = prev && diffDays(dt, prev) === 1 ? run + 1 : 1;
      prev = dt;
      add(key, b * mult(run), k);
      MILES.forEach(([n, p]) => {
        if (run === n && !done[n]) {
          done[n] = 1;
          add(key, p, 'bonus');
        }
      });
    });
    run0[k] = prev && diffDays(today0(), prev) <= 1 ? run : 0;
  });
  const sl = data.sleep || {}, gy = data.gym || {};
  const pr = data.prod || {};
  Object.keys(sl).forEach(d => {
    if (TRACKERS.sleep.rate(sl[d].value) === 'g' && gy[d] &&
        pr[d] && TRACKERS.prod.rate(pr[d].value) === 'g') {
      add(d, 20, 'bonus');
    }
  });
  const log = store.get(R_LOG, {});
  Object.keys(log).forEach(d => {
    if (!Array.isArray(log[d])) return;
    log[d].forEach(m => {
      if (m > 0) add(d, pomoPts(m), 'pomo');
    });
  });
  const ti = iso(today0());
  const wk = iso(addDays(today0(), -6));
  let total = 0, today = 0, week = 0, m = 1;
  const src = {};
  ev.forEach(e => {
    total += e.p;
    src[e.s] = (src[e.s] || 0) + e.p;
    if (e.d === ti) today += e.p;
    if (e.d >= wk && e.d <= ti) week += e.p;
  });
  Object.keys(run0).forEach(k => {
    m = Math.max(m, mult(run0[k]));
  });
  return { total, today, week, src, mult: m };
}


/* ===== Les bonhommes (SVG dessinés en code) ===== */
const GROUND =
  '<path d="M8 106h104" stroke-width="2" opacity=".3"/>';
const SOLID = 'fill="currentColor" stroke="none"';

const BODY = [
  /* 0 Sans vie */
  () => GROUND +
    '<rect x="78" y="74" width="34" height="30" rx="7" ' +
    `${SOLID} opacity=".18"/>` +
    '<circle cx="28" cy="92" r="9"/>' +
    '<path d="M37 96L80 101M80 101L98 93M80 101L99 106"/>' +
    '<path d="M50 98L58 88M54 99L64 106"/>' +
    '<path d="M24 89.5l3 3m0-3l-3 3M30.5 89.5l3 3m0-3l-3 3" ' +
    'stroke-width="1.6"/>' +
    '<path d="M25 97h6" stroke-width="1.6"/>' +
    `<g class="k-z" ${SOLID} font-size="11">` +
    '<text x="38" y="76">z</text>' +
    '<text x="48" y="64" font-size="14">z</text>' +
    '<text x="60" y="50" font-size="17">Z</text></g>',
  /* 1 Procrastination */
  () => GROUND +
    '<path d="M40 82h34M42 82v22" stroke-width="2" ' +
    'opacity=".35"/>' +
    '<circle cx="50" cy="42" r="8"/>' +
    '<path d="M50 50V78H74V104M50 58L66 66"/>' +
    `<rect x="65" y="59" width="7" height="12" rx="1.5" ${SOLID}/>` +
    '<rect x="10" y="97" width="32" height="8" rx="2"/>' +
    '<rect x="14" y="89" width="28" height="8" rx="2"/>' +
    '<rect x="12" y="81" width="30" height="8" rx="2"/>' +
    '<circle cx="98" cy="62" r="10" stroke-width="2.5"/>' +
    '<path d="M98 62l5 3" stroke-width="2.5"/>' +
    '<g class="k-hand"><path d="M98 62V54" ' +
    'stroke-width="2.5"/></g>' +
    `<circle cx="60" cy="32" r="1.5" ${SOLID}/>` +
    `<circle cx="64" cy="27" r="2" ${SOLID}/>` +
    '<ellipse cx="80" cy="16" rx="20" ry="9" stroke-width="2"/>' +
    `<text x="80" y="19.5" font-size="9" text-anchor="middle" ` +
    `${SOLID}>5 min</text>`,
  /* 2 Motivation */
  () => GROUND +
    '<g class="k-jump"><circle cx="52" cy="46" r="8"/>' +
    '<path d="M52 54V82M52 62L36 50M52 62L68 50' +
    'M52 82L40 98M52 82L64 96"/></g>' +
    '<g class="k-glow"><circle cx="52" cy="16" r="7"/>' +
    '<path d="M49 24h6M50 27h4M40 12l-5-2M64 12l5-2' +
    'M43 4l-3-3M61 4l3-3" stroke-width="2.5"/></g>' +
    '<rect x="82" y="92" width="24" height="14" rx="2"/>' +
    '<path d="M94 92v14" stroke-width="2"/>',
  /* 3 Rage */
  () => GROUND +
    '<g class="k-bag"><path d="M96 4V30"/>' +
    '<rect x="86" y="30" width="20" height="44" rx="8"/></g>' +
    '<circle cx="34" cy="44" r="8"/>' +
    '<path d="M34 52L32 82M34 60L24 70M32 82L22 104' +
    'M32 82L46 104"/>' +
    '<g class="k-punch"><path d="M34 60L62 56"/>' +
    `<circle cx="66" cy="56" r="4.5" ${SOLID}/></g>` +
    '<path d="M29 41l5 2M39 41l-5 2" stroke-width="2"/>' +
    '<path class="k-flame" d="M34 34c-7-4-6-11-2-18 1 5 5 6 ' +
    '6 10 1-2 1-4 0-7 6 5 8 12 3 17-2 2-5 2-7-2z" ' +
    `${SOLID} opacity=".9"/>`,
  /* 4 Confiance */
  () => GROUND +
    '<path class="k-cape" d="M58 48c20 0 34 10 38 28-12-7-24-9' +
    `-38-9z" ${SOLID} opacity=".3"/>` +
    '<circle cx="58" cy="32" r="9"/>' +
    '<path d="M53 35q5 4 10 0" stroke-width="2"/>' +
    `<circle cx="54.5" cy="30" r="1.3" ${SOLID}/>` +
    `<circle cx="61.5" cy="30" r="1.3" ${SOLID}/>` +
    '<path d="M58 41V76M58 50L44 60L64 64M58 50L72 60L52 64"/>' +
    '<path d="M58 76L44 104M58 76L72 104"/>',
  /* 5 Discipline */
  () => GROUND +
    '<rect x="76" y="8" width="34" height="30" rx="3" ' +
    'stroke-width="2.5"/>' +
    '<path d="M76 16h34" stroke-width="2.5"/>' +
    '<path class="k-tick" d="M80 24l2 2 4-4M91 24l2 2 4-4' +
    'M101 24l2 2 4-4M80 32l2 2 4-4M91 32l2 2 4-4' +
    'M101 32l2 2 4-4" stroke-width="1.8"/>' +
    '<circle cx="40" cy="40" r="8"/>' +
    '<path d="M40 48V76H62V104M40 56L62 66"/>' +
    '<path d="M54 70H104M100 70V104"/>' +
    '<path d="M70 70v-8h16v8" stroke-width="2.5"/>' +
    '<path d="M10 100h20M12 94v12M28 94v12" stroke-width="3"/>',
  /* 6 Signes d'obsession */
  () => GROUND +
    `<g class="k-note" ${SOLID} opacity=".4">` +
    '<rect x="66" y="10" width="14" height="14" ' +
    'transform="rotate(-6 73 17)"/>' +
    '<rect x="84" y="6" width="14" height="14"/>' +
    '<rect x="102" y="14" width="14" height="14" ' +
    'transform="rotate(7 109 21)"/>' +
    '<rect x="74" y="28" width="14" height="14"/>' +
    '<rect x="94" y="30" width="14" height="14" ' +
    'transform="rotate(-5 101 37)"/></g>' +
    '<circle cx="42" cy="50" r="10"/>' +
    '<circle cx="38" cy="48" r="3.6" stroke-width="1.8"/>' +
    '<circle cx="47" cy="48" r="3.6" stroke-width="1.8"/>' +
    `<g class="k-eyes" ${SOLID}><circle cx="38" cy="48" r="1.4"/>` +
    '<circle cx="47" cy="48" r="1.4"/></g>' +
    '<path d="M38 57h8" stroke-width="2"/>' +
    '<path d="M42 60V88M42 68L28 60M42 68L60 76' +
    'M42 88L34 106M42 88L52 106"/>' +
    '<rect x="78" y="96" width="14" height="10" rx="2" ' +
    'stroke-width="2.5"/>' +
    '<path d="M92 98h3a3.5 3.5 0 0 1 0 6h-3" ' +
    'stroke-width="2.5"/>' +
    '<rect x="80" y="86" width="14" height="10" rx="2" ' +
    'stroke-width="2.5"/>' +
    '<rect x="78" y="76" width="14" height="10" rx="2" ' +
    'stroke-width="2.5"/>' +
    '<path class="k-steam" d="M85 70c-3-4 3-6 0-10" ' +
    'stroke-width="2" opacity=".6"/>',
  /* 7 Obsession */
  () => '<defs><radialGradient id="rk-aura">' +
    '<stop offset="0" stop-color="#ffd479" stop-opacity=".55"/>' +
    '<stop offset="1" stop-color="#ffd479" stop-opacity="0"/>' +
    '</radialGradient></defs>' +
    '<circle class="k-aura" cx="72" cy="50" r="52" ' +
    'fill="url(#rk-aura)" stroke="none"/>' +
    '<path d="M8 106L108 36" stroke-width="3"/>' +
    '<path d="M108 36V18l10 5-10 5" stroke-width="2.5"/>' +
    '<g class="k-roll"><circle cx="85" cy="37" r="13"/>' +
    '<path d="M78 32l6 4-2 7M90 44l5-3" stroke-width="2" ' +
    'opacity=".6"/></g>' +
    '<circle cx="63" cy="35" r="8"/>' +
    '<path d="M60 37q3 3 6 0" stroke-width="1.8"/>' +
    '<path d="M48 56L58 42M58 42L73 44M58 42L75.5 46' +
    'M48 56L60 71M48 56L36 85"/>'
];

const fig = i =>
  `<svg class="fig f${i}" viewBox="0 0 120 120" ` +
  `aria-hidden="true" style="color:${RANKS[i].c}">` +
  '<g fill="none" stroke="currentColor" stroke-width="4" ' +
  'stroke-linecap="round" stroke-linejoin="round">' +
  `${BODY[i]()}</g></svg>`;


/* ===== Page "Rang" ===== */
function ensure() {
  let el = $('#rank-view');
  if (!el) {
    el = document.createElement('section');
    el.id = 'rank-view';
    el.className = 'hidden';
    ($('main') || document.body).appendChild(el);
  }
  return el;
}

function render() {
  const el = ensure();
  const c = compute(), x = TX[L()];
  const i = shown(c.total), R = RANKS[i];
  let pct = 100, nxt = x.max;
  if (i < RANKS.length - 1) {
    const lo = TH[i], hi = TH[i + 1];
    pct = Math.max(0, Math.min(100, (c.total - lo) / (hi - lo) * 100));
    nxt = x.toNext(fmt(Math.max(0, hi - c.total)),
      RANKS[i + 1].n[L()]);
  }
  const nameOf = s => (s === 'pomo' ? 'Pomodoro' :
    s === 'bonus' ? x.bonus :
    TRACKERS[s] ? TRACKERS[s].name[L()] : s);
  const order = ['sleep', 'gym', 'prod', 'custom', 'pomo', 'bonus'];
  const rows = order.filter(s => c.src[s] > 0);
  const top = Math.max(1, ...rows.map(s => c.src[s]));
  const det = rows.length
    ? rows.map(s =>
      `<div class="rk-row"><span>${escHTML(nameOf(s))}</span>` +
      '<div class="rk-rb">' +
      `<i style="width:${(c.src[s] / top * 100).toFixed(0)}%"></i>` +
      `</div><b>${fmt(c.src[s])}</b></div>`).join('')
    : `<p class="rk-empty">${escHTML(x.empty)}</p>`;
  const lad = RANKS.map((r, j) => {
    const st = j < i ? 'done' : j === i ? 'cur' : 'lock';
    return `<div class="rk-step ${st}" style="--rc:${r.c}">` +
      `<div class="rk-sf">${fig(j)}</div><div class="rk-sn">` +
      `<b>${escHTML(r.n[L()])}</b>` +
      `<span>${fmt(r.th)} ${x.pts}</span>` +
      `<em>${escHTML(r.s[L()])}</em></div></div>`;
  }).join('');
  const mu = '×' + String(c.mult)
    .replace('.', L() === 'fr' ? ',' : '.');
  el.innerHTML =
    '<div class="rk-wrap">' +
    `<div class="rk-hero" style="--rc:${R.c}">` +
    `<div class="rk-fig">${fig(i)}</div>` +
    `<div class="rk-name">${escHTML(R.n[L()])}</div>` +
    `<div class="rk-sit">${escHTML(R.s[L()])}</div>` +
    `<div class="rk-total"><b>0</b> ${x.pts}</div>` +
    '<div class="rk-bar"><i style="width:0"></i></div>' +
    `<div class="rk-next">${escHTML(nxt)}</div></div>` +
    '<div class="rk-stats">' +
    `<div class="stat" style="--i:0"><div class="s-val">` +
    `+${fmt(c.today)}</div><div class="s-lab">` +
    `${escHTML(x.today)}</div></div>` +
    `<div class="stat" style="--i:1"><div class="s-val">` +
    `+${fmt(c.week)}</div><div class="s-lab">` +
    `${escHTML(x.week)}</div></div>` +
    `<div class="stat" style="--i:2"><div class="s-val">` +
    `${mu}</div><div class="s-lab">` +
    `${escHTML(x.mult)}</div></div></div>` +
    `<div class="rk-sec">${escHTML(x.det)}</div>` +
    `<div class="card rk-det">${det}</div>` +
    `<div class="rk-sec">${escHTML(x.ladder)}</div>` +
    `<div class="rk-ladder">${lad}</div>` +
    `<div class="rk-sec">${escHTML(x.how)}</div>` +
    '<ul class="card rk-how">' +
    x.rules.map(r => `<li>${escHTML(r)}</li>`).join('') +
    '</ul></div>';
  countUp($('.rk-total b', el), c.total, v => fmt(v));
  setTimeout(() => {
    const b = $('.rk-bar i', el);
    if (b) b.style.width = pct.toFixed(1) + '%';
  }, 60);
  updateChip(c);
}


/* ===== Pastille dans la barre du haut ===== */
function updateChip(c) {
  const chip = $('#rk-chip');
  if (!chip) return;
  const R = RANKS[shown(c.total)];
  chip.style.setProperty('--rc', R.c);
  chip.innerHTML = '<i class="rk-dot"></i>' +
    `<span class="rk-cn">${escHTML(R.n[L()])}</span>` +
    `<b>${fmt(c.total)}</b>`;
  chip.classList.remove('hidden');
}

function inject() {
  ensure();
  const nav = $('#drawer nav');
  if (nav && !$('.rk-nav')) {
    const b = document.createElement('button');
    b.className = 'nav-item rk-nav';
    b.dataset.view = 'rank';
    b.textContent = TX[L()].title;
    b.onclick = () => setView('rank');
    nav.insertBefore(b, nav.firstChild);
  }
  const bar = $('.topbar');
  if (bar && !$('#rk-chip')) {
    const c = document.createElement('button');
    c.id = 'rk-chip';
    c.className = 'rk-chip hidden';
    c.onclick = () => setView('rank');
    bar.insertBefore(c, $('#day-badge') || null);
  }
}


/* ===== Fenêtres plein écran (montée de rang, message) ===== */
const queue = [];
let busy = false;

function pump() {
  if (busy || !queue.length) return;
  busy = true;
  const q = queue.shift(), x = TX[L()];
  const o = document.createElement('div');
  o.className = 'rk-up';
  if (q.t === 'up') {
    const R = RANKS[q.i];
    o.innerHTML = `<div class="rk-card" style="--rc:${R.c}">` +
      `<div class="rk-kicker">${escHTML(x.up)}</div>` +
      `<div class="rk-fig big">${fig(q.i)}</div>` +
      `<div class="rk-name">${escHTML(R.n[L()])}</div>` +
      `<div class="rk-sit">${escHTML(R.s[L()])}</div>` +
      '<button class="primary" data-close>' +
      `${escHTML(x.go)}</button></div>`;
  } else {
    o.innerHTML = '<div class="rk-card warn">' +
      `<div class="rk-name">${escHTML(x.warnT)}</div>` +
      `<p class="rk-sit">${escHTML(x.warnB)}</p>` +
      '<button class="primary" data-close>' +
      `${escHTML(x.ok)}</button></div>`;
  }
  document.body.appendChild(o);
  requestAnimationFrame(() => o.classList.add('show'));
  const close = () => {
    o.classList.remove('show');
    setTimeout(() => { o.remove(); busy = false; pump(); }, 320);
  };
  o.addEventListener('click', e => {
    if (e.target === o || e.target.closest('[data-close]')) close();
  });
}

function floatPts(n) {
  const e = document.createElement('div');
  e.className = 'rk-pts';
  e.textContent = `+${fmt(n)} ${TX[L()].pts}`;
  document.body.appendChild(e);
  setTimeout(() => e.remove(), 2100);
}


/* ===== Rang, message d'honnêteté ===== */
function checkRank(c, announce) {
  const idx = rankIdx(c.total);
  const st = store.get(R_MAX, null);
  if (st === null) { store.set(R_MAX, idx); return; }
  if (idx > st) {
    store.set(R_MAX, idx);
    if (announce) queue.push({ t: 'up', i: idx });
  }
}

/* 6 h ou plus d'un coup alors que la moyenne récente est
   très basse : message, au plus une fois tous les 3 jours */
function suspicious(key) {
  const rec = data.prod || {}, r = rec[key];
  if (!r || !(r.value >= 6)) return false;
  const prev = Object.keys(rec).filter(d => d < key).sort()
    .slice(-14);
  const avg = prev.length
    ? prev.reduce((s, d) => s + (rec[d].value || 0), 0) / prev.length
    : 0;
  if (avg >= 1.5) return false;
  const lw = store.get(R_WARN, '');
  if (lw && diffDays(today0(), parseISO(lw)) < 3) return false;
  store.set(R_WARN, iso(today0()));
  return true;
}

function after(before, saved, trk, key) {
  const c = compute();
  const diff = c.total - before;
  if (saved && diff > 0) floatPts(diff);
  checkRank(c, true);
  if (saved && trk === 'prod' && key && suspicious(key)) {
    queue.push({ t: 'warn' });
  }
  updateChip(c);
  const v = $('#rank-view');
  if (v && !v.classList.contains('hidden')) render();
  pump();
}


/* ===== Branchement sur l'enregistrement des cases ===== */
let snap = null, snapId = '';
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#e-save,#e-del');
  if (b) { snap = compute().total; snapId = b.id; }
}, true);
document.addEventListener('click', () => {
  if (snap === null) return;
  const s = snap, saved = snapId === 'e-save';
  snap = null;
  const trk = cur, key = editDate;
  setTimeout(() => after(s, saved, trk, key), 0);
});

/* Journal des pomodoros (appelé par pomodoro.js) */
window.rangsLogPomo = function (min) {
  const m = Math.round(Number(min));
  if (!(m >= 1 && m <= 600)) return;
  const before = compute().total;
  const log = store.get(R_LOG, {});
  const d = iso(today0());
  if (!Array.isArray(log[d])) log[d] = [];
  log[d].push(m);
  store.set(R_LOG, log);
  after(before, true, 'pomo', null);
};

/* demo() de app.js : on met aussi les points à jour */
const demo0 = window.demo;
if (typeof demo0 === 'function') {
  window.demo = function () {
    demo0.apply(this, arguments);
    const c = compute();
    checkRank(c, true);
    updateChip(c);
    pump();
  };
}


/* ===== Démarrage ===== */
let started = false;
function start() {
  if (started || !lang) return;
  started = true;
  const c = compute();
  checkRank(c, true);
  updateChip(c);
  const nb = $('.rk-nav');
  if (nb) nb.textContent = TX[L()].title;
  pump();
}
window.rangsStart = start;

document.addEventListener('click', e => {
  if (e.target.closest('#lang-screen [data-lang]')) {
    setTimeout(start, 50);
  }
});

window.EXTRA_VIEWS = window.EXTRA_VIEWS || {};
window.EXTRA_VIEWS.rank = {
  el: '#rank-view',
  title: () => TX[L()].title,
  show: render
};

inject();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start);
} else {
  start();
}
})();