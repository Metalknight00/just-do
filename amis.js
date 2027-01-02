'use strict';

/* ==========================================================================
   Just do - La semaine entre amis (v1.14.0)
   Un objectif commun chaque semaine : les jours ou chacun a fait au moins
   une action (meme regle que la serie, serie.js) s'additionnent. On vise
   5 jours par personne, et un jour de plus chez l'un rattrape un jour
   manque chez l'autre.
   - onglet « Amis » du Classement : la semaine de chacun, jour par jour ;
   - accueil : la meme chose en une ligne ;
   - invitation : le lien ...?ami=CODE ouvert par quelqu'un de nouveau.
   Le serveur ne garde que la semaine en cours, un oui / non par jour :
   supabase/amis-semaine.sql. Sans cette fonction, l'objectif reste cache.
   v1.19.0 : une etoile pour les journees reussies (jours.js), la encore un
   oui / non par jour, jamais le nom des taches ; chacun peut le refuser
   (supabase/journees-amis.sql). Sans cette fonction, pas d'etoiles.
   ========================================================================== */
(function () {
  const K = 'justdo-amis-semaine';     /* derniere reponse du serveur, pour ce compte */
  const KPEND = 'justdo-ami-pending';  /* invitation recue (ecrite par classement.js) */
  const KOUI = 'justdo-ami-oui';       /* invitation acceptee, compte pas encore cree */
  const KHIDE = 'justdo-ami-masque';   /* invitation retiree de l'accueil */
  const GOAL = 5;                      /* jours par personne et par semaine */
  const ROWS = 8;                      /* personnes detaillees au plus */
  const HOUR = 3600000;

  const TX = {
    fr: {
      kick: 'Objectif de la semaine', home: 'Avec tes amis',
      of: 'jours sur {g}', of1: 'jour sur {g}', short: '{c}/{g} jours',
      by: { 2: 'à deux', 3: 'à trois', 4: 'à quatre', 5: 'à cinq' }, byN: 'à {n}',
      from: 'depuis {d}', fromT: 'à partir d\'aujourd\'hui',
      left: 'encore {n} jours', last: 'dernier jour',
      you: 'Toi', someone: 'Ton ami', more: 'et {n} autres', more1: 'et 1 autre',
      sum: 'Total de la semaine',
      st: { on: 'fait', win: 'journée réussie', off: 'rien ce jour-là', now: 'pas encore fait', next: 'à venir', out: 'avant votre amitié' },
      star: 'L\'étoile, c\'est une journée réussie : les tâches importantes sont faites.', all: 'Voir mes amis',
      voirT: 'Tes amis voient tes journées réussies', voirS: 'Juste oui ou non, jamais le nom de tes tâches.',
      voir1: 'Activé', voir0: 'Désactivé', net: 'Pas de réponse du serveur. Réessaie plus tard.',
      none: 'Personne n\'a encore commencé aujourd\'hui. Lance le mouvement.',
      one: '{a} a déjà fait sa journée. À toi.',
      two: '{a} et {b} ont déjà fait leur journée. À toi.',
      many: '{n} amis ont déjà fait leur journée. À toi.',
      miss: 'Ta journée est faite. Il vous manque {n} jours d\'ici {w}.',
      miss1: 'Ta journée est faite. Il vous manque un jour d\'ici {w}.',
      sunday: 'dimanche', tonight: 'ce soir',
      late: 'L\'objectif n\'est plus possible cette semaine, mais chaque jour compte encore pour vos séries. On remet ça lundi.',
      won: 'Objectif atteint, ensemble ! Chaque jour de plus, c\'est du bonus.',
      perfect: 'Semaine parfaite : pas un seul jour manqué.',
      rule: 'Un jour compte avec une seule action : 5 minutes de focus, une habitude notée, une tâche ' +
        'cochée ou tes cartes. ',
      rule5: 'On vise 5 jours par personne, et vos jours s\'additionnent.',
      ruleS: 'La semaine était déjà commencée : l\'objectif est plus petit, pour cette fois.',
      go5: 'Faire 5 minutes maintenant', push: 'Motiver mes amis', cheer: 'Féliciter mes amis',
      msg: 'Il nous manque {n} jours pour notre objectif de la semaine sur Just do. Tu fais ta petite action aujourd\'hui ?',
      msg1: 'Il nous manque un jour pour notre objectif de la semaine sur Just do. Tu fais ta petite action aujourd\'hui ?',
      msgWon: 'Objectif de la semaine atteint ensemble sur Just do : {c} jours !',
      msgBack: 'On reprend Just do ensemble ? Une petite action par jour, et on a un objectif commun chaque semaine.',
      copied: 'Message copié : colle-le à tes amis.', copyKo: 'Copie impossible sur ce navigateur.',
      quiet: 'Tes amis ne sont pas passés depuis un moment. Un petit mot peut tout relancer.',
      toast: 'Objectif de la semaine atteint, ensemble : {c} jours !', see: 'Voir',
      invK: 'Invitation', invT: 'Un ami t\'attend sur Just do',
      invP: 'Chaque semaine, vous avez un objectif à deux : faire au moins une petite chose par jour. ' +
        '5 minutes de travail suffisent, et vos jours s\'additionnent.',
      invS: 'Gratuit et sans publicité. Il te faut juste un compte : 30 secondes.',
      invGo: 'Rejoindre mon ami', invNo: 'Découvrir d\'abord', demo: 'Ton ami',
      homeT: 'Ton ami t\'attend',
      homeP: 'Crée ton compte en 30 secondes : vous aurez un objectif commun chaque semaine.',
      homeP2: 'Ton invitation n\'est pas encore acceptée.',
      homeGo: 'Rejoindre', homeSee: 'Voir', homeNo: 'Pas maintenant'
    },
    en: {
      kick: 'Goal of the week', home: 'With your friends',
      of: 'days out of {g}', of1: 'day out of {g}', short: '{c}/{g} days',
      by: { 2: 'the two of you', 3: 'the three of you', 4: 'the four of you', 5: 'the five of you' }, byN: '{n} of you',
      from: 'since {d}', fromT: 'starting today',
      left: '{n} days left', last: 'last day',
      you: 'You', someone: 'Your friend', more: 'and {n} more', more1: 'and 1 more',
      sum: 'Week total',
      st: { on: 'done', win: 'day won', off: 'nothing that day', now: 'not done yet', next: 'to come', out: 'before you were friends' },
      star: 'A star is a day won: the important tasks are done.', all: 'See my friends',
      voirT: 'Your friends can see the days you win', voirS: 'Just yes or no, never the names of your tasks.',
      voir1: 'Enabled', voir0: 'Disabled', net: 'The server did not answer. Try again later.',
      none: 'Nobody has started today. Get things moving.',
      one: '{a} already did today. Your turn.',
      two: '{a} and {b} already did today. Your turn.',
      many: '{n} friends already did today. Your turn.',
      miss: 'Your day is done. {n} more days to find together by {w}.',
      miss1: 'Your day is done. One more day to find together by {w}.',
      sunday: 'Sunday', tonight: 'tonight',
      late: 'The goal is out of reach this week, but every day still counts for your streaks. New start on Monday.',
      won: 'Goal reached, together! Every extra day is a bonus.',
      perfect: 'Perfect week: not a single day missed.',
      rule: 'A day counts with one single action: 5 minutes of focus, a habit logged, a task ticked or ' +
        'your cards. ',
      rule5: 'The aim is 5 days per person, and your days add up.',
      ruleS: 'The week had already started: the goal is smaller, just this once.',
      go5: 'Do 5 minutes now', push: 'Nudge my friends', cheer: 'Congratulate my friends',
      msg: 'We are {n} days short of our goal of the week on Just do. Will you do your little action today?',
      msg1: 'We are one day short of our goal of the week on Just do. Will you do your little action today?',
      msgWon: 'Goal of the week reached together on Just do: {c} days!',
      msgBack: 'Shall we get back to Just do together? One little action a day, and a shared goal every week.',
      copied: 'Message copied: paste it to your friends.', copyKo: 'This browser cannot copy.',
      quiet: 'Your friends have not dropped by for a while. A quick word can get things going again.',
      toast: 'Goal of the week reached, together: {c} days!', see: 'See',
      invK: 'Invitation', invT: 'A friend is waiting for you on Just do',
      invP: 'Every week you share a goal: do at least one small thing a day. ' +
        '5 minutes of work is enough, and your days add up.',
      invS: 'Free, with no ads. All you need is an account: 30 seconds.',
      invGo: 'Join my friend', invNo: 'Look around first', demo: 'Your friend',
      homeT: 'Your friend is waiting',
      homeP: 'Create your account in 30 seconds: you will share a goal every week.',
      homeP2: 'You have not accepted your invitation yet.',
      homeGo: 'Join', homeSee: 'See', homeNo: 'Not now'
    }
  };
  const lg = () => (localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr');
  const T = () => TX[lg()];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const me = () => (window.JustDoAuth && window.JustDoAuth.user()) || null;
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* plein */ } };

  /* ---------- Jours ---------- */
  const p2 = (n) => String(n).padStart(2, '0');
  const key = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const day0 = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const dow = () => (new Date().getDay() + 6) % 7;            /* lundi 0 ... dimanche 6 */
  const monday = () => addD(day0(Date.now()), -dow());
  const rank = (t, W) => Math.round((day0(t) - W) / 86400000);  /* rang du jour dans la semaine */
  const ones = (b) => { let n = 0; for (; b; b &= b - 1) n++; return n; };
  /* mes jours de la semaine, un bit par jour (lundi 1, mardi 2...) */
  function mine(W) {
    let b = 0;
    try {
      const act = window.JustDoSerie.get().act;
      for (let i = 0; i <= dow(); i++) if (act.has(key(addD(W, i)))) b |= 1 << i;
    } catch (e) { /* serie.js absent */ }
    return b;
  }

  /* mes journees reussies de la semaine, pareil */
  function gagnes(W) {
    const J = window.JustDoJours;
    let b = 0;
    for (let i = 0; J && i <= dow(); i++) if (J.reussie(key(addD(W, i)))) b |= 1 << i;
    return b;
  }

  /* ---------- Echange avec le serveur ---------- */
  /* { uid, at, week, sent, mine, people: [{ id, n, since, seen, streak, week, days, wins }], won, off,
       g : mes journees reussies deja envoyees ; vus : mes amis les voient ;
       sans : depuis quand le serveur ne les connait pas (0 : il les connait) } */
  function read() {
    const u = me();
    try {
      const c = JSON.parse(localStorage.getItem(K));
      return u && c && c.uid === u.id && Array.isArray(c.people) ? c : null;
    } catch (e) { return null; }
  }
  const ms = (x) => (x ? Date.parse(x) || 0 : 0);
  let busy = null;
  /* Envoie mes jours, recoit ceux de mes amis. Tout de suite quand un jour
     vient d'etre gagne ; sinon toutes les 10 minutes au plus (6 h sans ami,
     une fois par jour si le serveur ne connait pas encore la fonction). */
  function sync(force) {
    const u = me();
    const B = window.JustDoBoard;
    if (!u || !B) return Promise.resolve();
    /* demande pendant un echange : elle passe juste apres (ami tout juste ajoute) */
    if (busy) return force ? busy.then(() => sync(true)) : busy;
    const c = read();
    const W = monday();
    const wk = key(W);
    const d = mine(W);
    const g = c && c.sans === 0 && c.vus === false ? null : gagnes(W);      /* refuse : rien n'est envoye */
    if (c && !force) {
      const age = Math.abs(Date.now() - c.at);
      if (age < (c.off ? 24 : c.people.length ? 0 : 6) * HOUR) return Promise.resolve();
      /* liste gardee par une version d'avant : sans de quoi motiver un ami */
      const old = c.people.some((p) => !p.id);
      if (!old && c.week === wk && !(d & ~c.sent) && (c.sans || c.g === g) && age < HOUR / 6) return Promise.resolve();
    }
    /* un serveur qui ne connait pas encore les journees reussies : la semaine
       comme avant, et on lui redemande le lendemain */
    const avant = (t) => B.rpc('fr_week', { p_start: wk, p_days: d }).then((l) => [l, t]);
    busy = (c && c.sans && Math.abs(Date.now() - c.sans) < 24 * HOUR ? avant(c.sans)
      : B.rpc('fr_week_wins', { p_start: wk, p_days: d, p_wins: g }).then((l) => [l, 0],
        (e) => { if (e && e.status === 404) return avant(Date.now()); throw e; })).then(([rows, sans]) => {
      const l = Array.isArray(rows) ? rows : [];
      const m = l.find((x) => x.is_me) || {};
      return { mine: m.week_start === wk ? m.days | 0 : 0, sent: d, g: g, sans: sans, vus: m.wins != null,
        people: l.filter((x) => !x.is_me).map((x) => ({ id: String(x.user_id || ''), n: String(x.pseudo || '').trim().slice(0, 40),
          since: ms(x.since), seen: ms(x.seen_at), streak: x.streak | 0, week: x.week_start || '', days: x.days | 0, wins: x.wins | 0 })) };
    }, (e) => (e && e.status === 404 ? { off: true, people: [], sent: 0, mine: 0 } : null)).then((r) => {
      busy = null;
      const now = me();
      if (!r || !now || now.id !== u.id) return;
      const k = read();        /* relu : l'objectif a pu etre fete pendant l'echange */
      put(K, JSON.stringify(Object.assign({ uid: u.id, at: Date.now(), week: wk, won: k ? k.won : '' }, r)));
      told();
    });
    return busy;
  }
  function told() {
    if (window.JustDoBoard) window.JustDoBoard.paint();
    document.dispatchEvent(new CustomEvent('justdo:amis'));
    cheer();
  }
  /* deconnexion (compte.js) : rien de mes amis ne reste sur l'appareil */
  function forget() {
    localStorage.removeItem(K);
    localStorage.removeItem('justdo-motiver');
    if (window.JustDoBoard) window.JustDoBoard.paint(true);
    document.dispatchEvent(new CustomEvent('justdo:amis'));
  }

  /* ---------- La semaine du groupe ---------- */
  function daysOf(p, W, wk) {
    const upTo = (2 << dow()) - 1;
    if (p.week === wk) return p.days & upTo;
    if (p.week || p.seen < W) return 0;
    /* ami encore sur une version d'avant : sa serie dit quels jours ont ete
       faits (pas celui de sa visite : rien ne dit qu'il compte deja) */
    let b = 0;
    const last = rank(p.seen, W) - 1;
    for (let i = Math.max(0, last - p.streak + 2); i <= last; i++) b |= 1 << i;
    return b & upTo;
  }
  function circle() {
    const c = read();
    if (!c || c.off || !c.people.length) return null;
    const L = T();
    const W = monday();
    const wk = key(W);
    const t = dow();
    /* un ami parti depuis plus d'une semaine ne rend pas l'objectif
       impossible : il ne compte plus tant qu'il n'est pas revenu */
    const old = addD(W, -7);
    const list = c.people.filter((p) => p.seen >= old || p.since >= old).map((p) => ({
      name: p.n || L.someone, from: Math.min(t, Math.max(0, p.since ? rank(p.since, W) : 0)), days: daysOf(p, W, wk),
      wins: p.week === wk ? p.wins : 0
    }));
    if (!list.length) return { alone: true };
    /* premiere semaine ensemble : elle commence le jour de l'amitie */
    const rows = [{ me: true, name: L.you, from: Math.min.apply(null, list.map((x) => x.from)),
      days: mine(W) | (c.week === wk ? c.mine : 0), wins: c.sans === 0 ? gagnes(W) : 0 }].concat(list);
    const s = { week: wk, today: t, count: 0, goal: 0, best: 0, max: 0, from: rows[0].from, vus: c.sans === 0 ? c.vus : null };
    rows.forEach((x) => {
      x.n = ones(x.days >> x.from);
      x.now = !!(x.days >> t & 1);
      s.count += x.n;
      s.goal += Math.min(GOAL, 7 - x.from);
      s.max += 7 - x.from;
      s.best += x.n + 6 - t + (x.now ? 0 : 1);      /* si plus personne ne manque un jour */
    });
    s.rows = [rows[0]].concat(rows.slice(1).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)));
    s.won = s.count >= s.goal;
    return s;
  }
  function line(s) {
    const L = T();
    if (s.count === s.max) return L.perfect;
    if (s.won) return L.won;
    if (!s.rows[0].now) {
      const on = s.rows.filter((x) => x.now);
      return on.length > 2 ? L.many.replace('{n}', on.length)
        : on.length ? L[on.length > 1 ? 'two' : 'one'].replace('{a}', on[0].name).replace('{b}', on.length > 1 ? on[1].name : '')
          : L.none;
    }
    const n = s.goal - s.count;
    if (s.best < s.goal) return L.late;
    return (n > 1 ? L.miss.replace('{n}', n) : L.miss1).replace('{w}', s.today === 6 ? L.tonight : L.sunday);
  }

  /* ---------- Rendu ---------- */
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>';
  function table(rows, t) {
    const L = T();
    const W = monday();
    const loc = lg() === 'en' ? 'en-GB' : 'fr-FR';
    const ds = [0, 1, 2, 3, 4, 5, 6];
    const day = (i, w) => esc(addD(W, i).toLocaleDateString(loc, { weekday: w }));
    return '<table class="am-t"><thead><tr><td></td>' + ds.map((i) => '<th scope="col" aria-label="' + day(i, 'long') + '"' +
        (i === t ? ' class="now"' : '') + '>' + day(i, 'narrow').toUpperCase() + '</th>').join('') +
      '<th scope="col" aria-label="' + esc(L.sum) + '"></th></tr></thead><tbody>' + rows.map((x) => '<tr' + (x.me ? ' class="me"' : '') +
        '><th scope="row">' + esc(x.name) + '</th>' + ds.map((i) => {
          const st = i < x.from ? 'out' : x.days >> i & 1 ? 'on' : i < t ? 'off' : i === t ? 'now' : 'next';
          const win = st === 'on' && x.wins >> i & 1;
          return '<td><i class="am-d ' + st + (win ? ' win' : '') + '" role="img" aria-label="' + esc(L.st[win ? 'win' : st]) + '">' +
            (win ? STAR : '') + '</i></td>';
        }).join('') + '<td class="am-s">' + ones(x.days >> x.from) + '</td></tr>').join('') + '</tbody></table>';
  }
  const bar = (s) => '<span class="am-bar"><i style="width:' + Math.min(100, Math.round(s.count / s.goal * 100)) + '%"></i></span>';
  const btn = (act, cls, label) => '<button type="button" class="' + cls + '" data-am="' + act + '">' + esc(label) + '</button>';

  /* mes amis voient mes journees reussies : oui ou non, pour tout le compte */
  const voirHtml = (v) => {
    const L = T();
    return '<div class="am-voir"><div><b>' + esc(L.voirT) + '</b><small>' + esc(L.voirS) + '</small></div>' +
      '<button type="button" class="st-toggle-btn' + (v ? ' is-on' : '') + '" data-am="voir" aria-pressed="' + v + '" aria-label="' +
      esc(L.voirT) + '">' + esc(v ? L.voir1 : L.voir0) + '</button></div>';
  };
  /* l'objectif de la semaine, en haut de l'onglet Amis (classement.js) ;
     sobre : dans la page du mode minimal (minimal.js) */
  function weekHtml(sobre) {
    const s = circle();
    const L = T();
    if (!s) return '';
    if (s.alone) {
      return '<section class="am-w am-quiet"><p class="am-line">' + esc(L.quiet) + '</p><div class="am-acts">' +
        btn('push', sobre ? 'ghost' : 'primary', L.push) + (sobre ? btn('open', 'mn-l', L.all) : '') + '</div></section>';
    }
    const n = s.rows.length;
    const left = 7 - s.today;
    const since = s.from ? ', ' + (s.from === s.today ? L.fromT : L.from.replace('{d}',
      addD(monday(), s.from).toLocaleDateString(lg() === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long' }))) : '';
    const hidden = n - ROWS;
    return '<section class="am-w' + (s.won ? ' won' : '') + '" aria-label="' + esc(L.kick) + '"><div class="am-l">' +
      '<div class="am-k"><span>' + esc(L.kick) + '</span><small>' + esc(left > 1 ? L.left.replace('{n}', left) : L.last) + '</small></div>' +
      '<p class="am-n"><b>' + s.count + '</b> ' + esc((s.count > 1 ? L.of : L.of1).replace('{g}', s.goal)) +
      '<small>, ' + esc((L.by[n] || L.byN.replace('{n}', n)) + since) + '</small></p>' + bar(s) +
      '<p class="am-line">' + esc(line(s)) + '</p><div class="am-acts">' +
      (sobre || s.rows[0].now ? '' : btn('go5', 'primary', L.go5)) +
      btn('push', s.rows[0].now && !sobre ? 'primary' : 'ghost', s.won ? L.cheer : L.push) +
      (sobre ? btn('open', 'mn-l', L.all) : '') + '</div></div>' +
      '<div class="am-r">' + table(s.rows.slice(0, ROWS), s.today) +
      (hidden > 0 ? '<p class="am-more">' + esc(hidden > 1 ? L.more.replace('{n}', hidden) : L.more1) + '</p>' : '') + '</div>' +
      (sobre ? '' : '<p class="am-rule">' + esc(L.rule + (s.goal < n * GOAL ? L.ruleS : L.rule5) +
        (s.rows.some((x) => x.wins & x.days) ? ' ' + L.star : '')) + '</p>' + (s.vus == null ? '' : voirHtml(s.vus))) + '</section>';
  }
  /* la meme chose en une ligne, sur l'accueil */
  function homeHtml() {
    const s = circle();
    const L = T();
    if (!s || s.alone) return '';
    return '<button type="button" class="am-home' + (s.won ? ' won' : '') + '" data-am="open"><span class="am-k"><span>' +
      esc(L.home) + '</span><small>' + esc(L.short.replace('{c}', s.count).replace('{g}', s.goal)) + '</small></span>' + bar(s) +
      '<span class="am-line">' + esc(line(s)) + '</span></button>';
  }
  /* l'idee en image, pour qui n'a pas encore d'amis ici */
  function demoHtml() {
    const L = T();
    return '<div class="am-demo" aria-hidden="true">' + table([{ name: L.demo, from: 0, days: 15, me: false },
      { name: L.you, from: 0, days: 5, me: true }], 3) + '</div>';
  }

  /* objectif atteint : on le dit une fois, apres la fete de la serie s'il y en a une */
  function cheer() {
    const s = circle();
    const c = read();
    if (!s || s.alone || !s.won || c.won === s.week || document.hidden || document.getElementById('boot')) return;
    c.won = s.week;
    put(K, JSON.stringify(c));
    if (document.querySelector('#board-view:not(.hidden) .am-w')) return;      /* deja sous les yeux */
    const fete = 4600 - (Date.now() - (window.__jdFeteAt || 0));
    setTimeout(() => window.jdToast(T().toast.replace('{c}', s.count), T().see, open, 7000), Math.max(0, Math.min(4600, fete)));
  }

  /* ---------- Invitation (lien ...?ami=CODE) ---------- */
  const pend = () => localStorage.getItem(KPEND) || '';
  const invited = () => !me() && !!pend();
  /* page ouverte pour rejoindre un ami : rien ne doit passer par-dessus */
  const came = !!localStorage.getItem(KOUI);
  const arriving = () => (came && !!me()) || !!(window.JustDoBoard && window.JustDoBoard.byLink);
  /* la personne a deja dit oui : plus besoin de lui redemander apres la
     creation de son compte (classement.js) */
  function agreed(code) {
    if (!code || localStorage.getItem(KOUI) !== code) return false;
    localStorage.removeItem(KOUI);
    return true;
  }
  function join() {
    if (pend()) put(KOUI, pend());
    if (me()) open();
    else if (window.justdoOpenAccount) window.justdoOpenAccount();
  }
  /* tout premier lancement, par le lien d'un ami : on commence par lui */
  function welcome(next) {
    const L = T();
    const o = document.createElement('div');
    o.id = 'am-ov';
    o.className = 'voeu-ov voeu-ask dp-ov';
    o.setAttribute('role', 'dialog');
    o.setAttribute('aria-modal', 'true');
    o.setAttribute('aria-labelledby', 'am-ov-t');
    o.innerHTML = '<div class="voeu-card dp-card"><div class="voeu-kicker">' + esc(L.invK) + '</div><h3 class="voeu-q" id="am-ov-t">' +
      esc(L.invT) + '</h3><p class="voeu-sub">' + esc(L.invP) + '</p>' + demoHtml() + '<p class="am-rule">' + esc(L.invS) + '</p>' +
      '<div class="voeu-acts"><button type="button" class="ghost" data-no>' + esc(L.invNo) + '</button>' +
      '<button type="button" class="primary" data-go>' + esc(L.invGo) + '</button></div></div>';
    document.body.appendChild(o);
    requestAnimationFrame(() => requestAnimationFrame(() => o.classList.add('show')));
    const shut = () => {
      document.removeEventListener('keydown', onKey);
      o.classList.remove('show');
      setTimeout(() => o.remove(), 400);
    };
    const no = () => { shut(); next(); };
    const onKey = (e) => {
      if (e.key === 'Escape') no();
      else if (e.key === 'Tab') {        /* le clavier reste dans la fenetre */
        const l = Array.from(o.querySelectorAll('button'));
        e.preventDefault();
        l[(l.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus();
      }
    };
    document.addEventListener('keydown', onKey);
    o.querySelector('[data-no]').onclick = no;
    o.querySelector('[data-go]').onclick = () => {
      shut();
      join();
      const dlg = document.getElementById('acc-dlg');
      if (!dlg || !dlg.open) { next(); return; }
      /* compte cree : la page se recharge sur l'onglet Amis. Fenetre fermee
         sans compte : la suite habituelle, l'invitation reste sur l'accueil */
      dlg.addEventListener('close', () => { if (!me()) next(); }, { once: true });
    };
    o.querySelector('[data-go]').focus({ preventScroll: true });
  }
  function inviteHtml() {
    const p = pend();
    if (!p || localStorage.getItem(KHIDE) === p || (window.JustDoDepart && window.JustDoDepart.pending())) return '';
    const L = T();
    return '<div class="am-inv"><div class="am-inv-t"><b>' + esc(L.homeT) + '</b><span>' + esc(me() ? L.homeP2 : L.homeP) +
      '</span></div><div class="am-acts">' + btn('hide', 'ghost', L.homeNo) +
      btn(me() ? 'open' : 'join', 'primary', me() ? L.homeSee : L.homeGo) + '</div></div>';
  }

  /* ---------- Actions ---------- */
  function open() { if (window.JustDoBoard) window.JustDoBoard.friends(); }
  /* pour motiver.js : tous les amis, ceux qui n'ont pas fini d'abord */
  function people() {
    const c = read();
    const W = monday();
    return !c ? [] : c.people.map((p) => ({ id: p.id, name: p.n, on: !!(daysOf(p, W, key(W)) >> dow() & 1) }))
      .sort((a, b) => a.on - b.on || a.name.localeCompare(b.name));
  }
  const push = () => (window.JustDoMotiver ? window.JustDoMotiver.open(message) : message());
  /* personne encore : pas de compte, ou pas d'ami (minimal.js) */
  function nobody() {
    const c = read();
    return !me() || (!!c && !c.off && !c.people.length);
  }
  /* non : le serveur efface tout de suite les journees reussies qu'il gardait */
  function voir(b) {
    const c = read();
    if (!c) return;
    b.disabled = true;
    window.JustDoBoard.rpc('fr_wins_on', { p_on: !c.vus }).then((v) => {
      const k = read();
      if (!k) return;
      k.vus = v === true;
      k.g = null;
      put(K, JSON.stringify(k));
      told();
      if (k.vus) sync(true);
    }).catch(() => { b.disabled = false; window.jdToast(T().net); });
  }
  /* un texte a envoyer soi-meme */
  function message() {
    const s = circle();
    const L = T();
    if (!s || !window.JustDoBoard) return;
    const n = s.alone ? 0 : s.goal - s.count;
    const text = s.alone ? L.msgBack : n > 1 ? L.msg.replace('{n}', n) : n > 0 ? L.msg1 : L.msgWon.replace('{c}', s.count);
    window.JustDoBoard.send(text, new URL('./', location.href).href).then((r) => {
      if (r !== 'shared') window.jdToast(r === 'copied' ? L.copied : L.copyKo);
    });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('[data-am]') : null;
    if (!b) return;
    const a = b.dataset.am;
    if (a === 'open') open();
    else if (a === 'push') push();
    else if (a === 'voir') voir(b);
    else if (a === 'join') join();
    else if (a === 'hide') {
      put(KHIDE, pend());
      document.dispatchEvent(new CustomEvent('justdo:amis'));
    } else if (a === 'go5') {
      if (window.setView) window.setView('pomo');
      if (window.JustDoPomo) window.JustDoPomo.mini();
    }
  });

  let tm = 0;
  const soon = () => { clearTimeout(tm); tm = setTimeout(sync, 4000); cheer(); };
  document.addEventListener('justdo:synced', () => {
    if (me()) setTimeout(sync, 1500);
    else localStorage.removeItem(K);       /* deconnecte ailleurs, ou session expiree */
  });
  document.addEventListener('justdo:action', soon);
  document.addEventListener('justdo:entry', soon);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(); });

  window.JustDoAmis = { weekHtml, homeHtml, demoHtml, inviteHtml, invited, arriving, welcome, agreed, people, join, sync, forget, nobody };
})();
