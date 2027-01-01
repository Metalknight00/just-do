'use strict';

/* ==========================================================================
   Just do - Classement
   Onglet « Tout le monde » : chacun peut poster son rang (compte
   obligatoire) ; reposter met a jour sa ligne. Table Supabase
   "leaderboard" : voir supabase/classement.sql (lecture publique,
   ecriture de sa propre ligne seulement, controles cote serveur).
   Onglet « Amis » : toi et les amis ajoutes avec un code ami (ou le lien
   ...?ami=CODE). Rien de public : supabase/amis.sql. L'objectif commun de
   la semaine et l'accueil d'un nouvel ami : amis.js.
   ========================================================================== */
(function () {
  const KP = 'justdo-lb-posted';
  const LIMIT = 100;

  const TX = {
    fr: {
      title: 'Classement', players: 'joueurs', player: 'joueur',
      tag: 'Qui est le plus discipliné ?',
      post: 'Montre ton rang', update: 'Mettre à jour mon rang',
      postedAgo: 'Posté ', you: 'toi',
      empty: 'Personne n\'a encore posté son rang. Sois le premier.',
      err: 'Classement indisponible pour le moment.',
      retry: 'Réessayer', loading: 'Chargement…',
      days: 'j', streak: 'série',
      needAcc: 'Il te faut un compte',
      needAccBody: 'Ton rang est lié à ton compte : c\'est ce qui rend le ' +
        'classement fiable. Crée-le en 30 secondes, puis reviens ici.',
      openAcc: 'Créer un compte ou me connecter',
      cancel: 'Annuler', confirm: 'Poster mon rang', confirmUp: 'Mettre à jour',
      honest: 'Cette app est faite avant tout pour toi. Tricher revient ' +
        'à te mentir à toi-même. De toute façon, on saura 😉',
      pseudo: 'Ton nom dans le classement : le pseudo de ton compte',
      noPseudo: 'Ton compte n\'a pas encore de pseudo (2 caractères minimum). ' +
        'Ajoute-le dans ton compte : c\'est lui qui apparaîtra dans le classement.',
      setPseudo: 'Ajouter mon pseudo',
      sending: 'Envoi…', ok: 'Ton rang est en ligne.',
      fail: 'Échec de l\'envoi. Vérifie ta connexion et réessaie.',
      expired: 'Ta session a expiré : reconnecte-toi.',
      now: 'à l\'instant', min: 'il y a {n} min', h: 'il y a {n} h',
      d: 'il y a {n} j',
      remove: 'Retirer mon profil du classement',
      rmTitle: 'Retirer ton profil ?',
      rmBody: 'Ta ligne disparaît du classement pour tout le monde. ' +
        'Ton compte, tes données et ton rang dans l\'app ne bougent pas. ' +
        'Tu pourras reposter quand tu veux.',
      rmGo: 'Retirer', rmOk: 'Ton profil a été retiré du classement.',
      rmFail: 'Échec de la suppression. Vérifie ta connexion et réessaie.',
      taken: 'Ce pseudo est déjà utilisé dans le classement. Change le pseudo ' +
        'de ton compte, puis reposte.',
      kick: 'Supprimer du classement', kickTitle: 'Supprimer {p} ?',
      kickBody: 'Sa ligne disparaît du classement. S\'il reposte, il ' +
        'reviendra marqué douteux, donc invisible pour les autres joueurs.',
      kickGo: 'Supprimer', kickOk: '{p} a été retiré du classement.',
      doubt: 'douteux',
      tabAll: 'Tout le monde', tabFriends: 'Amis',
      frTag: 'Toi et tes amis', friends: 'amis', friend: 'ami',
      frNeedAcc: 'Avec un compte, tu partages un objectif avec tes amis chaque ' +
        'semaine : chacun fait au moins une petite chose par jour, et vos ' +
        'jours s\'additionnent.',
      frCode: 'Ton code ami', frShare: 'Envoyer mon lien', frCopy: 'Copier le code',
      frNew: 'Changer de code',
      frAddPh: 'Code d\'un ami (8 caractères)', frAdd: 'Ajouter',
      frBad: 'Un code ami a 8 caractères : des lettres et des chiffres.',
      frUnknown: 'Ce code ne correspond à personne. Vérifie-le avec ton ami.',
      frOwn: 'C\'est ton propre code 🙂 Envoie-le plutôt à un ami.',
      frTooMany: 'Tu as déjà 100 amis : retire quelqu\'un d\'abord.',
      frAdded: '{p} est maintenant dans tes amis.', someone: 'Ton ami',
      frEmpty: 'Pas encore d\'amis ici. Envoie ton lien à un ami : une fois son ' +
        'compte créé, vous avez un objectif à deux chaque semaine, et vous ' +
        'voyez ici qui a fait sa journée.',
      frRank: 'Classement', frInvite: 'Inviter un ami', frPlus: 'Inviter',
      frNoName: 'Ton compte n\'a pas encore de pseudo : tes amis ne savent pas que c\'est toi.',
      frPrivate: 'Visible seulement par tes amis, pas par le reste du monde.',
      frNoScore: 'pas encore de score', frUpdated: '{t}',
      frCopied: 'Code copié : {c}', frLinkCopied: 'Lien copié : envoie-le à ton ami.',
      frCopyFail: 'Copie impossible. Ton code : {c}',
      frShareText: 'Rejoins-moi sur Just do : une petite action par jour, et un ' +
        'objectif à deux chaque semaine. Mon code ami : {c}',
      frNewTitle: 'Changer de code ?',
      frNewBody: 'L\'ancien code et l\'ancien lien ne marcheront plus. ' +
        'Tes amis actuels restent.',
      frNewGo: 'Changer', frNewOk: 'Nouveau code : {c}',
      frRm: 'Retirer de mes amis', frRmTitle: 'Retirer {p} de tes amis ?',
      frRmBody: 'Vous ne verrez plus vos scores. Pour vous retrouver, il ' +
        'faudra de nouveau un code.',
      frRmGo: 'Retirer', frRmOk: '{p} ne fait plus partie de tes amis.',
      invBody: 'Un ami t\'invite (code {c}). L\'ajouter à tes amis ?',
      invGo: 'Ajouter', invNo: 'Ignorer',
      invLogin: 'Un ami t\'invite (code {c}). Connecte-toi pour l\'ajouter.',
      frErr: 'Amis indisponibles pour le moment.'
    },
    en: {
      title: 'Leaderboard', players: 'players', player: 'player',
      tag: 'Who is the most disciplined?',
      post: 'Show your rank', update: 'Update my rank',
      postedAgo: 'Posted ', you: 'you',
      empty: 'Nobody has posted their rank yet. Be the first.',
      err: 'Leaderboard unavailable right now.',
      retry: 'Retry', loading: 'Loading…',
      days: 'd', streak: 'streak',
      needAcc: 'You need an account',
      needAccBody: 'Your rank is tied to your account: that is what keeps ' +
        'the leaderboard reliable. It takes 30 seconds, then come back here.',
      openAcc: 'Create an account or log in',
      cancel: 'Cancel', confirm: 'Post my rank', confirmUp: 'Update',
      honest: 'This app is made for you first. Cheating means lying ' +
        'to yourself. And anyway, we will know 😉',
      pseudo: 'Your name on the leaderboard: your account username',
      noPseudo: 'Your account has no username yet (2 characters minimum). ' +
        'Add it in your account: that is the name shown on the leaderboard.',
      setPseudo: 'Add my username',
      sending: 'Sending…', ok: 'Your rank is live.',
      fail: 'Could not send. Check your connection and try again.',
      expired: 'Your session expired: log in again.',
      now: 'just now', min: '{n} min ago', h: '{n} h ago', d: '{n} d ago',
      remove: 'Remove my profile from the leaderboard',
      rmTitle: 'Remove your profile?',
      rmBody: 'Your row disappears from the leaderboard for everyone. ' +
        'Your account, your data and your rank in the app stay as they are. ' +
        'You can post again whenever you want.',
      rmGo: 'Remove', rmOk: 'Your profile was removed from the leaderboard.',
      rmFail: 'Could not remove it. Check your connection and try again.',
      taken: 'This username is already on the leaderboard. Change your ' +
        'account username, then post again.',
      kick: 'Remove from leaderboard', kickTitle: 'Remove {p}?',
      kickBody: 'Their row disappears from the leaderboard. If they post ' +
        'again, they come back flagged, so hidden from other players.',
      kickGo: 'Remove', kickOk: '{p} was removed from the leaderboard.',
      doubt: 'suspicious',
      tabAll: 'Everyone', tabFriends: 'Friends',
      frTag: 'You and your friends', friends: 'friends', friend: 'friend',
      frNeedAcc: 'With an account, you share a goal with your friends every ' +
        'week: everyone does at least one small thing a day, and your days ' +
        'add up.',
      frCode: 'Your friend code', frShare: 'Send my link', frCopy: 'Copy code',
      frNew: 'Change my code',
      frAddPh: 'A friend\'s code (8 characters)', frAdd: 'Add',
      frBad: 'A friend code has 8 characters: letters and digits.',
      frUnknown: 'This code matches nobody. Check it with your friend.',
      frOwn: 'That is your own code 🙂 Send it to a friend instead.',
      frTooMany: 'You already have 100 friends: remove someone first.',
      frAdded: '{p} is now one of your friends.', someone: 'Your friend',
      frEmpty: 'No friends here yet. Send your link to a friend: once their ' +
        'account is ready, you share a goal every week and see here who did ' +
        'their day.',
      frRank: 'Ranking', frInvite: 'Invite a friend', frPlus: 'Invite',
      frNoName: 'Your account has no username yet: your friends cannot tell it is you.',
      frPrivate: 'Only your friends can see this, not the rest of the world.',
      frNoScore: 'no score yet', frUpdated: '{t}',
      frCopied: 'Code copied: {c}', frLinkCopied: 'Link copied: send it to your friend.',
      frCopyFail: 'Could not copy. Your code: {c}',
      frShareText: 'Join me on Just do: one small action a day, and a goal we ' +
        'share every week. My friend code: {c}',
      frNewTitle: 'Change your code?',
      frNewBody: 'Your old code and link will stop working. Your current ' +
        'friends stay.',
      frNewGo: 'Change', frNewOk: 'New code: {c}',
      frRm: 'Remove from my friends', frRmTitle: 'Remove {p} from your friends?',
      frRmBody: 'You will no longer see each other\'s scores. To reconnect, ' +
        'you will need a code again.',
      frRmGo: 'Remove', frRmOk: '{p} is no longer one of your friends.',
      invBody: 'A friend invited you (code {c}). Add them to your friends?',
      invGo: 'Add', invNo: 'Ignore',
      invLogin: 'A friend invited you (code {c}). Log in to add them.',
      frErr: 'Friends unavailable right now.'
    }
  };
  const lg = () => (localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr');
  const T = () => TX[lg()];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const auth = () => window.JustDoAuth || null;
  const me = () => (auth() && auth().user()) || null;
  const SEL = 'select=user_id,pseudo,rank_id,points,streak,updated_at';

  /* ---------- Amis : codes ---------- */
  const KTAB = 'justdo-lb-tab';         /* onglet ouvert : 'all' | 'friends' */
  const KPEND = 'justdo-ami-pending';   /* code recu par lien, pas encore ajoute */
  const KSYNC = 'justdo-amis-sync';     /* 'id:date' du dernier envoi du score */
  const normCode = (s) => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const isCode = (c) => /^[A-HJ-NP-Z2-9]{8}$/.test(c);
  const fmt = (c) => (c && c.length === 8 ? c.slice(0, 4) + '-' + c.slice(4) : c || '');
  let tab = localStorage.getItem(KTAB) === 'friends' ? 'friends' : 'all';
  let autoOpen = false;
  /* Lien d'invitation : index.html?ami=CODE. On garde le code jusqu'a ce
     qu'il soit ajoute (ou ignore), meme s'il faut d'abord se connecter. */
  (function readInvite() {
    try {
      const sp = new URLSearchParams(location.search);
      if (!sp.has('ami')) return;
      const c = normCode(sp.get('ami'));
      if (isCode(c)) {
        localStorage.setItem(KPEND, c);
        tab = 'friends';
        localStorage.setItem(KTAB, tab);
        autoOpen = true;
      }
      sp.delete('ami');
      const q = sp.toString();
      history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
    } catch (e) { /* ignore */ }
  })();

  function ago(ts) {
    const L = T();
    const s = Math.max(0, (Date.now() - ts) / 1000);
    if (s < 60) return L.now;
    if (s < 3600) return L.min.replace('{n}', Math.floor(s / 60));
    if (s < 86400) return L.h.replace('{n}', Math.floor(s / 3600));
    return L.d.replace('{n}', Math.floor(s / 86400));
  }
  function rankOf(id) {
    const list = window.rangsList ? window.rangsList() : [];
    return list[id] || list[0] || { id: 0, color: '#8c8c96', name: '?' };
  }

  /* ---------- Requetes ---------- */
  function api(path, opts) {
    const a = auth();
    if (!a) return Promise.reject(new Error('noauth'));
    const url = a.url + '/rest/v1/' + path;
    if (me()) return a.fetch(url, opts || {});
    const o = Object.assign({}, opts || {});
    o.headers = Object.assign({}, o.headers || {}, { apikey: a.key });
    return fetch(url, o);
  }
  /* Badge Owner : liste publique des comptes owner ; si c'est moi,
     le serveur me donne aussi les comptes marques douteux */
  function loadOwners() {
    const u = me();
    const out = { ids: [], me: false, flagged: [] };
    return api('lb_owners?select=user_id', { method: 'GET' })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        out.ids = rows.map((x) => x.user_id);
        out.me = !!(u && out.ids.indexOf(u.id) >= 0);
        if (!out.me) return out;
        return api('rpc/lb_flagged', { method: 'POST',
          headers: { 'Content-Type': 'application/json' }, body: '{}' })
          .then((r) => (r.ok ? r.json() : []))
          .then((f) => { out.flagged = Array.isArray(f) ? f : []; return out; });
      }).catch(() => out);
  }
  function kickRank(id) {
    return auth().fetch(auth().url + '/rest/v1/leaderboard?user_id=eq.' +
      encodeURIComponent(id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
      .then((r) => { if (!r.ok) throw new Error('srv ' + r.status); });
  }
  function loadBoard() {
    return Promise.all([loadBoard0(), loadOwners()]).then((a) => {
      a[0].owners = a[1];
      return a[0];
    });
  }
  function loadBoard0() {
    const u = me();
    const top = api('leaderboard?' + SEL + '&order=points.desc,updated_at.asc&limit=' +
      LIMIT, { method: 'GET', headers: { Prefer: 'count=exact' } })
      .then((r) => {
        if (!r.ok) throw new Error('srv ' + r.status);
        const cr = r.headers.get('content-range') || '';
        const total = parseInt(cr.split('/')[1], 10);
        return r.json().then((rows) => ({ rows: rows, total: isFinite(total) ? total : rows.length }));
      });
    return top.then((b) => {
      if (!u || b.rows.some((x) => x.user_id === u.id)) return b;
      /* hors du top : on cherche sa ligne et sa place */
      return api('leaderboard?' + SEL + '&user_id=eq.' + encodeURIComponent(u.id),
        { method: 'GET' }).then((r) => (r.ok ? r.json() : []))
        .then((mine) => {
          if (!mine[0]) return b;
          return api('leaderboard?select=user_id&points=gt.' + (+mine[0].points || 0),
            { method: 'HEAD', headers: { Prefer: 'count=exact' } })
            .then((r) => {
              const n = parseInt((r.headers.get('content-range') || '').split('/')[1], 10);
              b.mine = Object.assign({ pos: isFinite(n) ? n + 1 : null }, mine[0]);
              return b;
            });
        }).catch(() => b);
    });
  }
  function postRank(pseudo) {
    const u = me();
    const st = window.rangsStats ? window.rangsStats() : null;
    if (!u || !st) return Promise.reject(new Error('noauth'));
    /* envoi par la fonction serveur lb_post : elle prend l'id et le
       pseudo du compte elle-meme (rien a falsifier cote app) */
    const body = {
      p_rank: st.rankId | 0,
      p_points: Math.max(0, Math.round(st.points)),
      p_streak: Math.max(0, st.streak | 0),
      p_doubts: window.rangsDoubts ? Math.min(999, window.rangsDoubts()) : 0
    };
    return auth().fetch(auth().url + '/rest/v1/rpc/lb_post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then((r) => {
      if (!r.ok) {
        const e = new Error('srv ' + r.status);
        e.status = r.status;
        throw e;
      }
      localStorage.setItem(KP, String(Date.now()));
    });
  }

  function removeRank() {
    const u = me();
    if (!u) return Promise.reject(new Error('noauth'));
    return auth().fetch(auth().url + '/rest/v1/leaderboard?user_id=eq.' +
      encodeURIComponent(u.id), {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' }
    }).then((r) => {
      if (!r.ok) throw new Error('srv ' + r.status);
      localStorage.removeItem(KP);
    });
  }

  /* ---------- Amis : requetes (fonctions serveur fr_*) ---------- */
  function rpc(name, body) {
    if (!auth() || !me()) return Promise.reject(Object.assign(new Error('noauth'), { code: 'expired' }));
    return auth().fetch(auth().url + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then((r) => {
      if (r.ok) return r.status === 204 ? null : r.text().then((t) => (t ? JSON.parse(t) : null));
      return r.json().catch(() => ({})).then((j) => {
        const e = new Error((j && j.message) || 'srv ' + r.status);
        e.status = r.status;
        e.reason = j && j.message;
        throw e;
      });
    });
  }
  /* Mon score vu par mes amis : envoye au plus tous les quarts d'heure
     (le serveur ne garde rien tant qu'on n'utilise pas les amis) */
  function syncStats(force) {
    const u = me();
    const st = window.rangsStats ? window.rangsStats() : null;
    if (!u || !st) return Promise.resolve();
    const last = String(localStorage.getItem(KSYNC) || '').split(':');
    if (!force && last[0] === u.id && Date.now() - (+last[1] || 0) < 15 * 60000) {
      return Promise.resolve();
    }
    localStorage.setItem(KSYNC, u.id + ':' + Date.now());
    return rpc('fr_post', {
      p_rank: st.rankId | 0,
      p_points: Math.max(0, Math.round(st.points)),
      p_streak: Math.max(0, st.streak | 0)
    }).catch(() => { localStorage.removeItem(KSYNC); });
  }

  /* ---------- Rendu ---------- */
  let slot = null;
  let state = { status: 'idle', data: null, msg: '' };
  let seen = false;      /* liste d'amis deja affichee : plus d'entree en scene */
  let drawn = '';        /* objectif de la semaine affiche (amis.js) */
  const glide = () => (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

  const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1 3.5 5 5.5 5 ' +
    '10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.2 1.6 1 2.6 2 3 0-3 .5-6 1-8.5z"/></svg>';

  const TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4.5h4V7' +
    'M7 7l1 13h8l1-13"/></svg>';
  function rowHTML(x, pos, mine, ow) {
    const L = T();
    const rk = rankOf(x.rank_id);
    const medal = pos <= 3 ? ' m' + pos : '';
    const isOwner = !!(ow && ow.ids.indexOf(x.user_id) >= 0);
    const doubt = !!(ow && ow.me && ow.flagged.indexOf(x.user_id) >= 0);
    return '<li class="lb-row' + (mine ? ' me' : '') + medal + (doubt ? ' flag' : '') +
      '" style="--rc:' + rk.color + ';--i:' + Math.min(pos, 12) + '">' +
      '<span class="lb-pos">' + (pos || '–') + '</span>' +
      '<span class="lb-who"><b><span class="lb-name">' + esc(x.pseudo) + '</span>' +
        (isOwner ? '<span class="lb-owner">Owner</span>' : '') +
        (doubt ? '<span class="lb-doubt">' + esc(L.doubt) + '</span>' : '') +
        (mine ? ' <small>(' + esc(L.you) + ')</small>' : '') +
        '</b><span class="lb-rk"><i></i>' + esc(rk.name) + '</span></span>' +
      '<span class="lb-st"><span class="lb-fl">' + FLAME + (x.streak | 0) + ' ' + L.days +
        '</span><small>' + (x.points | 0) + ' pts</small></span>' +
      (ow && ow.me && !mine ? '<button type="button" class="lb-kick" data-lb="kick" ' +
        'data-id="' + esc(x.user_id) + '" data-name="' + esc(x.pseudo) + '" aria-label="' +
        esc(L.kick) + ' : ' + esc(x.pseudo) + '">' + TRASH + '</button>' : '') + '</li>';
  }

  /* ---------- Amis : rendu ---------- */
  let fr = { uid: null, status: 'idle', code: null, list: null, msg: '', err: '', draft: '' };
  function frRowHTML(x, pos) {
    const L = T();
    const has = x.points != null;
    const rk = rankOf(has ? x.rank_id : 0);
    const name = String(x.pseudo || '').trim() || L.someone;
    const upd = has && x.updated_at ? L.frUpdated.replace('{t}', ago(Date.parse(x.updated_at)))
      : L.frNoScore;
    return '<li class="lb-row' + (x.is_me ? ' me' : '') + (has && pos <= 3 ? ' m' + pos : '') +
      '" style="--rc:' + rk.color + ';--i:' + Math.min(pos || 12, 12) + '">' +
      '<span class="lb-pos">' + (has ? pos : '–') + '</span>' +
      '<span class="lb-who"><b><span class="lb-name">' + esc(name) + '</span>' +
        (x.is_me ? ' <small>(' + esc(L.you) + ')</small>' : '') + '</b>' +
        '<span class="lb-rk">' + (has ? '<i></i>' + esc(rk.name) + ' · ' : '') +
        '<span class="fr-ago">' + esc(upd) + '</span></span></span>' +
      '<span class="lb-st">' + (has ? '<span class="lb-fl">' + FLAME + (x.streak | 0) + ' ' +
        L.days + '</span><small>' + (x.points | 0) + ' pts</small>' : '<small>—</small>') +
      '</span>' +
      (x.is_me ? '' : '<button type="button" class="lb-kick" data-lb="unfriend" data-id="' +
        esc(x.user_id) + '" data-name="' + esc(name) + '" aria-label="' + esc(L.frRm) +
        ' : ' + esc(name) + '">' + TRASH + '</button>') + '</li>';
  }

  function friendsHTML() {
    const L = T();
    const A = window.JustDoAmis || null;
    const u = me();
    const pend = localStorage.getItem(KPEND);
    const week = drawn = u && A ? A.weekHtml() : '';
    const n = fr.list ? fr.list.filter((x) => !x.is_me).length : 0;
    /* des amis : la semaine et le classement d'abord, l'invitation ensuite */
    const some = fr.list ? n > 0 : !!week;
    let h = '<div class="lb-head"><p class="lb-tag">' + esc(L.frTag) + '</p>' +
      (some ? '<span class="fr-side">' + (fr.list ? '<span class="lb-count">' + n + ' ' +
        esc(n > 1 ? L.friends : L.friend) + '</span>' : '') + '<button type="button" ' +
        'class="ghost fr-plus" data-lb="invite">+ ' + esc(L.frPlus) + '</button></span>' : '') + '</div>';
    if (!u) {
      return h + (pend ? '<p class="fr-ban">' + esc(L.invLogin.replace('{c}', fmt(pend))) +
        '</p>' : '') + '<p class="lb-p fr-pitch">' + esc(L.frNeedAcc) + '</p>' +
        (A ? A.demoHtml() : '') +
        '<button type="button" class="primary lb-post" data-lb="acc">' + esc(L.openAcc) +
        '</button>';
    }
    if (pend) {
      h += '<div class="fr-ban"><span>' + esc(L.invBody.replace('{c}', fmt(pend))) +
        '</span><span class="fr-ban-acts"><button type="button" class="ghost" ' +
        'data-lb="inv-no">' + esc(L.invNo) + '</button><button type="button" ' +
        'class="primary" data-lb="inv-ok">' + esc(L.invGo) + '</button></span></div>';
    }
    if (!u.pseudo.trim()) {
      h += '<div class="fr-ban"><span>' + esc(L.frNoName) + '</span><span class="fr-ban-acts">' +
        '<button type="button" class="ghost" data-lb="acc">' + esc(L.setPseudo) + '</button></span></div>';
    }
    const dis = fr.code ? '' : ' disabled';
    let inv = '<div class="fr-code"><div class="fr-code-t"><small>' + esc(L.frCode) +
      '</small><b class="fr-code-v">' + esc(fr.code ? fmt(fr.code) : '····-····') +
      '</b></div><div class="fr-code-acts"><button type="button" class="primary" ' +
      'data-lb="share"' + dis + '>' + esc(L.frShare) + '</button><button type="button" ' +
      'class="ghost" data-lb="copy"' + dis + '>' + esc(L.frCopy) + '</button></div>' +
      (fr.code ? '<button type="button" class="lb-rm fr-new" data-lb="newcode">' +
        esc(L.frNew) + '</button>' : '') + '</div>' +
      '<form class="fr-add" novalidate><input class="fr-in" name="code" maxlength="12" ' +
      'autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" ' +
      'value="' + esc(fr.draft) + '" placeholder="' + esc(L.frAddPh) + '" aria-label="' +
      esc(L.frAddPh) + '"><button type="submit" class="primary">' + esc(L.frAdd) +
      '</button></form>';
    if (fr.err) inv += '<p class="lb-err fr-err" role="alert">' + esc(fr.err) + '</p>';
    if (fr.msg) inv += '<p class="lb-msg" role="status">' + esc(fr.msg) + '</p>';
    let list = '';
    if (fr.status === 'loading' && !fr.list) {
      list = '<p class="lb-note">' + esc(L.loading) + '</p>';
    } else if (fr.status === 'error' && !fr.list) {
      list = '<p class="lb-note">' + esc(L.frErr) + ' <button type="button" class="lb-link" ' +
        'data-lb="fr-reload">' + esc(L.retry) + '</button></p>';
    } else if (fr.list) {
      let pos = 0;
      list = '<ol class="lb-list fr-list">' + fr.list.map((x) =>
        frRowHTML(x, x.points != null ? ++pos : 0)).join('') + '</ol>';
    }
    const title = (s) => '<h3 class="fr-t">' + esc(s) + '</h3>';
    return h + (some
      ? week + title(L.frRank) + list + '<div id="fr-inv">' + title(L.frInvite) + inv + '</div>'
      : fr.list ? '<p class="lb-p fr-pitch">' + esc(L.frEmpty) + '</p>' + (A ? A.demoHtml() : '') + inv
        : inv + list) + '<p class="fr-hint fr-priv">' + esc(L.frPrivate) + '</p>';
  }

  function tabsHTML() {
    const L = T();
    const b = (k, label) => '<button type="button" role="tab" class="lb-tab' +
      (tab === k ? ' on' : '') + '" aria-selected="' + (tab === k) + '" data-lb="tab" ' +
      'data-tab="' + k + '">' + esc(label) + '</button>';
    return '<div class="lb-tabs" role="tablist">' + b('all', L.tabAll) +
      b('friends', L.tabFriends) + '</div>';
  }

  function render() {
    if (!slot || !document.body.contains(slot)) return;
    if (tab === 'friends') {
      /* on garde ce qui est en train d'etre tape dans le champ du code */
      const inp = slot.querySelector('.fr-in');
      const typing = !!inp && document.activeElement === inp;
      if (inp) fr.draft = inp.value;
      /* au clavier, on reste sur le meme bouton */
      const on = !typing && slot.contains(document.activeElement) ? document.activeElement.dataset : {};
      const back = on.am ? '[data-am="' + on.am + '"]' : on.lb ? '[data-lb="' + on.lb + '"]' +
        (on.id ? '[data-id="' + on.id + '"]' : '') + (on.tab ? '[data-tab="' + on.tab + '"]' : '') : '';
      slot.innerHTML = '<section class="lb lb-fr' + (seen ? ' still' : '') + '">' + tabsHTML() +
        friendsHTML() + '</section>';
      if (fr.list && !seen) setTimeout(() => { seen = true; }, 900);
      const same = back && slot.querySelector(back);
      if (same) same.focus({ preventScroll: true });
      const ni = typing && slot.querySelector('.fr-in');
      if (ni) {
        ni.focus();
        try { ni.setSelectionRange(ni.value.length, ni.value.length); } catch (e) { /* ignore */ }
      }
      return;
    }
    const L = T();
    const u = me();
    let posted = parseInt(localStorage.getItem(KP) || '0', 10) || 0;
    const d0 = state.data;
    const onBoard = !!(u && d0 && (d0.mine || d0.rows.some((x) => x.user_id === u.id)));
    if (u && d0 && !onBoard) posted = 0;
    let body = '';
    if (state.status === 'loading' && !state.data) {
      body = '<p class="lb-note">' + esc(L.loading) + '</p>';
    } else if (state.status === 'error') {
      body = '<p class="lb-note">' + esc(L.err) + ' <button type="button" class="lb-link" ' +
        'data-lb="reload">' + esc(L.retry) + '</button></p>';
    } else if (state.data) {
      const d = state.data;
      if (!d.rows.length) {
        body = '<p class="lb-note">' + esc(L.empty) + '</p>';
      } else {
        body = '<ol class="lb-list">' + d.rows.map((x, i) =>
          rowHTML(x, i + 1, u && x.user_id === u.id, d.owners)).join('') + '</ol>';
        if (d.mine) {
          body += '<ol class="lb-list lb-mine"><li class="lb-gap" aria-hidden="true">⋯</li>' +
            rowHTML(d.mine, d.mine.pos, true, d.owners) + '</ol>';
        }
      }
    }
    const total = state.data ? state.data.total : 0;
    slot.innerHTML = '<section class="lb">' + tabsHTML() +
      '<div class="lb-head"><p class="lb-tag">' + esc(L.tag) + '</p>' +
      (state.data ? '<span class="lb-count">' + total + ' ' +
        esc(total > 1 ? L.players : L.player) + '</span>' : '') + '</div>' +
      '<div class="lb-cta"><button type="button" class="primary lb-post" data-lb="post">' +
      esc(posted && u ? L.update : L.post) + '</button>' +
      (posted && u ? '<span class="lb-when">' + esc(L.postedAgo + ago(posted)) + '</span>' : '') +
      '</div>' +
      (onBoard ? '<button type="button" class="lb-rm" data-lb="remove">' +
        esc(L.remove) + '</button>' : '') +
      (state.msg ? '<p class="lb-msg">' + esc(state.msg) + '</p>' : '') +
      body + '</section>';
  }

  function refresh() {
    state.status = 'loading';
    render();
    loadBoard().then((d) => {
      state = { status: 'ok', data: d, msg: state.msg };
      render();
    }).catch(() => {
      state = { status: 'error', data: null, msg: '' };
      render();
    });
  }

  /* ---------- Amis : actions ---------- */
  function flash(kind, text) {
    fr.msg = kind === 'ok' ? text : '';
    fr.err = kind === 'err' ? text : '';
    render();
    const el = slot && slot.querySelector('.lb-msg, .fr-err');
    const box = el && el.getBoundingClientRect();
    if (box && (box.top < 0 || box.bottom > window.innerHeight - 70)) window.jdToast(text);
    if (kind === 'ok') {
      setTimeout(() => { if (fr.msg === text) { fr.msg = ''; render(); } }, 4500);
    }
  }
  function loadFriends() {
    return rpc('fr_list').then((rows) => {
      fr.list = Array.isArray(rows) ? rows : [];
      fr.status = 'ok';
      render();
    });
  }
  function refreshFriends() {
    const u = me();
    if (!u) { render(); return; }
    if (fr.uid !== u.id) fr = { uid: u.id, status: 'idle', code: null, list: null, msg: '', err: '', draft: '' };
    fr.status = 'loading';
    render();
    (fr.code ? Promise.resolve(fr.code) : rpc('fr_code'))
      .then((c) => { fr.code = isCode(c) ? c : null; render(); return syncStats(true); })
      .then(loadFriends)
      .then(() => {
        const A = window.JustDoAmis;
        const p = localStorage.getItem(KPEND);
        if (A && A.agreed(p)) addFriend(p);
        else if (A) A.sync(true);
      })
      .catch((e) => {
        fr.status = 'error';
        if (e && e.code === 'expired') fr.err = T().expired;
        render();
      });
  }
  function addFriend(raw) {
    const L = T();
    const c = normCode(raw);
    fr.draft = raw || '';
    if (!isCode(c)) { flash('err', L.frBad); return Promise.resolve(false); }
    if (fr.code && c === fr.code) { flash('err', L.frOwn); return Promise.resolve(false); }
    const btn = slot && slot.querySelector('.fr-add button');
    if (btn) { btn.disabled = true; btn.textContent = L.sending; }
    return rpc('fr_add', { p_code: c }).then((j) => {
      fr.draft = '';
      const inp = slot && slot.querySelector('.fr-in');
      if (inp) { inp.value = ''; inp.blur(); }
      if (localStorage.getItem(KPEND) === c) localStorage.removeItem(KPEND);
      const done = L.frAdded.replace('{p}', String((j && j.pseudo) || '').trim() || L.someone);
      flash('ok', done);
      const week = window.JustDoAmis ? window.JustDoAmis.sync(true) : null;
      /* le code a ete tape en bas de page : on remonte sur l'objectif commun */
      return loadFriends().catch(() => {}).then(() => week).then(() => {
        window.scrollTo({ top: 0, behavior: glide() });
        window.jdToast(done);
        return true;
      });
    }).catch((e) => {
      const why = e && e.reason;
      if ((why === 'code_unknown' || why === 'own_code') &&
          localStorage.getItem(KPEND) === c) localStorage.removeItem(KPEND);
      flash('err', e && e.code === 'expired' ? L.expired
        : why === 'code_unknown' ? L.frUnknown
          : why === 'own_code' ? L.frOwn
            : why === 'too_many' ? L.frTooMany
              : L.fail + (e && e.status ? ' (' + e.status + ')' : ''));
      return false;
    });
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).then(() => true, () => copyOld(t));
    }
    return Promise.resolve(copyOld(t));
  }
  function copyOld(t) {
    try {
      const ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function inviteLink() {
    return new URL('./', location.href).href + '?ami=' + fr.code;
  }
  function shareInvite() {
    const L = T();
    if (!fr.code) return;
    send(L.frShareText.replace('{c}', fmt(fr.code)), inviteLink()).then((r) => {
      if (r === 'copied') flash('ok', L.frLinkCopied);
      else if (r !== 'shared') flash('err', L.frCopyFail.replace('{c}', fmt(fr.code)));
    });
  }
  /* 'shared' | 'copied' | 'failed'. Sur ordinateur, on copie : la fenetre de
     partage n'y marche pas dans tous les navigateurs, et sans rien dire. */
  const onPhone = () => /iphone|ipad|ipod|android/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function send(text, url) {
    const copy = () => copyText(text + '\n' + url).then((ok) => (ok ? 'copied' : 'failed'));
    if (!navigator.share || !onPhone()) return copy();
    /* partage ferme par la personne : rien a dire ; refuse : on copie */
    return navigator.share({ title: 'Just do', text: text, url: url })
      .then(() => 'shared', (e) => (e && e.name === 'AbortError' ? 'shared' : copy()));
  }
  function copyCode() {
    const L = T();
    if (!fr.code) return;
    copyText(fmt(fr.code)).then((ok) => {
      if (ok) flash('ok', L.frCopied.replace('{c}', fmt(fr.code)));
      else flash('err', L.frCopyFail.replace('{c}', fmt(fr.code)));
    });
  }
  /* petite fenetre de confirmation (changer de code, retirer un ami) */
  function confirmBox(title, body, goLabel, run) {
    const L = T();
    const dlg = dialog();
    dlg.innerHTML = '<div class="dlg-in"><div class="dlg-head"><h3>' + esc(title) +
      '</h3></div><p class="lb-p">' + esc(body) + '</p><p class="lb-err" hidden></p>' +
      '<div class="dlg-actions"><button type="button" class="ghost" data-x>' +
      esc(L.cancel) + '</button><span class="sp"></span><button type="button" ' +
      'class="primary lb-danger" data-go>' + esc(goLabel) + '</button></div></div>';
    const go = dlg.querySelector('[data-go]');
    const err = dlg.querySelector('.lb-err');
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    go.onclick = () => {
      go.disabled = true;
      run().then(() => dlg.close()).catch((e) => {
        go.disabled = false;
        err.textContent = e && e.code === 'expired' ? L.expired
          : L.fail + (e && e.status ? ' (' + e.status + ')' : '');
        err.hidden = false;
      });
    };
    dlg.showModal();
  }
  function openNewCode() {
    const L = T();
    confirmBox(L.frNewTitle, L.frNewBody, L.frNewGo, () => rpc('fr_code_new').then((c) => {
      if (isCode(c)) fr.code = c;
      flash('ok', L.frNewOk.replace('{c}', fmt(fr.code)));
    }));
  }
  function openUnfriend(id, name) {
    const L = T();
    confirmBox(L.frRmTitle.replace('{p}', name), L.frRmBody, L.frRmGo,
      () => rpc('fr_remove', { p_user: id }).then(() => {
        if (fr.list) fr.list = fr.list.filter((x) => x.user_id !== id);
        flash('ok', L.frRmOk.replace('{p}', name));
        if (window.JustDoAmis) window.JustDoAmis.sync(true);
        return loadFriends().catch(() => {});
      }));
  }
  function setTab(k) {
    tab = k === 'friends' ? 'friends' : 'all';
    try { localStorage.setItem(KTAB, tab); } catch (e) { /* ignore */ }
    render();
    if (tab === 'friends') refreshFriends();
    else refresh();
  }

  /* ---------- Fenetre : poster ---------- */
  function dialog() {
    let dlg = document.getElementById('lb-dlg');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'lb-dlg';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    }
    return dlg;
  }

  function openPost() {
    const L = T();
    const dlg = dialog();
    const u = me();
    if (!u) {
      dlg.innerHTML = '<div class="dlg-in"><div class="dlg-head"><h3>' + esc(L.needAcc) +
        '</h3></div><p class="lb-p">' + esc(L.needAccBody) + '</p>' +
        '<div class="dlg-actions"><button type="button" class="ghost" data-x>' +
        esc(L.cancel) + '</button><span class="sp"></span><button type="button" ' +
        'class="primary" data-acc>' + esc(L.openAcc) + '</button></div></div>';
      dlg.querySelector('[data-x]').onclick = () => dlg.close();
      dlg.querySelector('[data-acc]').onclick = () => {
        dlg.close();
        if (window.justdoOpenAccount) window.justdoOpenAccount();
      };
      dlg.showModal();
      return;
    }
    const st = window.rangsStats ? window.rangsStats() : { rankId: 0, points: 0, streak: 0 };
    const rk = rankOf(st.rankId);
    const posted = !!localStorage.getItem(KP);
    const pseudo = String(u.pseudo || '').trim().replace(/\s+/g, ' ').slice(0, 24);
    /* le nom du classement est celui du compte : sans pseudo, on renvoie
       vers le compte (le serveur relit de toute facon le profil) */
    if (pseudo.length < 2) {
      dlg.innerHTML = '<div class="dlg-in"><div class="dlg-head"><h3>' + esc(L.post) +
        '</h3></div><p class="lb-p">' + esc(L.noPseudo) + '</p>' +
        '<div class="dlg-actions"><button type="button" class="ghost" data-x>' +
        esc(L.cancel) + '</button><span class="sp"></span><button type="button" ' +
        'class="primary" data-acc>' + esc(L.setPseudo) + '</button></div></div>';
      dlg.querySelector('[data-x]').onclick = () => dlg.close();
      dlg.querySelector('[data-acc]').onclick = () => {
        dlg.close();
        if (window.justdoOpenAccount) window.justdoOpenAccount();
      };
      dlg.showModal();
      return;
    }
    dlg.innerHTML = '<div class="dlg-in lb-dlg">' +
      '<div class="lb-card" style="--rc:' + rk.color + '">' +
      '<div class="lb-card-art">' + (window.rangsArt ? window.rangsArt(rk.id, rk.color) : '') +
      '</div><div><div class="lb-card-who">' + esc(pseudo) + '</div>' +
      '<span class="lb-rk"><i></i>' + esc(rk.name) + '</span>' +
      '<div class="lb-card-n">' + (st.points | 0) + ' pts</div>' +
      '<div class="lb-card-s">' + FLAME + (st.streak | 0) + ' ' + esc(L.days) + ' ' +
      esc(L.streak) + '</div></div></div>' +
      '<p class="lb-lab">' + esc(L.pseudo) + '</p><p class="lb-err" hidden></p>' +
      '<p class="lb-honest">' + esc(L.honest) + '</p>' +
      '<div class="dlg-actions"><button type="button" class="ghost" data-x>' + esc(L.cancel) +
      '</button><span class="sp"></span><button type="button" class="primary" data-go>' +
      esc(posted ? L.confirmUp : L.confirm) + '</button></div></div>';
    const err = dlg.querySelector('.lb-err');
    const go = dlg.querySelector('[data-go]');
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    go.onclick = () => {
      go.disabled = true;
      go.textContent = L.sending;
      postRank(pseudo).then(() => {
        dlg.close();
        state.msg = L.ok;
        refresh();
        setTimeout(() => { state.msg = ''; render(); }, 4000);
      }).catch((e) => {
        go.disabled = false;
        go.textContent = posted ? L.confirmUp : L.confirm;
        err.textContent = e && e.code === 'expired' ? L.expired
          : e && e.status === 409 ? L.taken
            : e && e.status === 400 ? L.noPseudo
              : L.fail + (e && e.status ? ' (' + e.status + ')' : '');
        err.hidden = false;
      });
    };
    dlg.showModal();
  }

  function openRemove() {
    const L = T();
    const dlg = dialog();
    dlg.innerHTML = '<div class="dlg-in"><div class="dlg-head"><h3>' + esc(L.rmTitle) +
      '</h3></div><p class="lb-p">' + esc(L.rmBody) + '</p><p class="lb-err" hidden></p>' +
      '<div class="dlg-actions"><button type="button" class="ghost" data-x>' +
      esc(L.cancel) + '</button><span class="sp"></span><button type="button" ' +
      'class="primary lb-danger" data-go>' + esc(L.rmGo) + '</button></div></div>';
    const go = dlg.querySelector('[data-go]');
    const err = dlg.querySelector('.lb-err');
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    go.onclick = () => {
      go.disabled = true;
      removeRank().then(() => {
        dlg.close();
        state.msg = L.rmOk;
        refresh();
        setTimeout(() => { state.msg = ''; render(); }, 4000);
      }).catch((e) => {
        go.disabled = false;
        err.textContent = e && e.code === 'expired' ? L.expired : L.rmFail;
        err.hidden = false;
      });
    };
    dlg.showModal();
  }

  function openKick(id, name) {
    const L = T();
    const dlg = dialog();
    const tp = (k) => L[k].replace('{p}', name);
    dlg.innerHTML = '<div class="dlg-in"><div class="dlg-head"><h3>' + esc(tp('kickTitle')) +
      '</h3></div><p class="lb-p">' + esc(L.kickBody) + '</p><p class="lb-err" hidden></p>' +
      '<div class="dlg-actions"><button type="button" class="ghost" data-x>' +
      esc(L.cancel) + '</button><span class="sp"></span><button type="button" ' +
      'class="primary lb-danger" data-go>' + esc(L.kickGo) + '</button></div></div>';
    const go = dlg.querySelector('[data-go]');
    const err = dlg.querySelector('.lb-err');
    dlg.querySelector('[data-x]').onclick = () => dlg.close();
    go.onclick = () => {
      go.disabled = true;
      kickRank(id).then(() => {
        dlg.close();
        state.msg = tp('kickOk');
        refresh();
        setTimeout(() => { state.msg = ''; render(); }, 4000);
      }).catch((e) => {
        go.disabled = false;
        err.textContent = e && e.code === 'expired' ? L.expired : L.rmFail;
        err.hidden = false;
      });
    };
    dlg.showModal();
  }

  function onClick(e) {
    const b = e.target.closest('[data-lb]');
    if (!b) return;
    const a = b.getAttribute('data-lb');
    if (a === 'post') openPost();
    else if (a === 'reload') refresh();
    else if (a === 'remove') openRemove();
    else if (a === 'kick') openKick(b.getAttribute('data-id'), b.getAttribute('data-name'));
    else if (a === 'tab') setTab(b.getAttribute('data-tab'));
    else if (a === 'acc') {
      /* « Connecte-toi pour l'ajouter » : c'est deja dire oui a l'invitation */
      if (!me() && localStorage.getItem(KPEND) && window.JustDoAmis) window.JustDoAmis.join();
      else if (window.justdoOpenAccount) window.justdoOpenAccount();
    } else if (a === 'invite') {
      if (fr.code) { shareInvite(); return; }
      /* code pas encore recu : on montre ou il va s'afficher */
      const box = document.getElementById('fr-inv');
      const go = box && box.querySelector('[data-lb="share"]');
      if (go) { go.focus({ preventScroll: true }); box.scrollIntoView({ behavior: glide(), block: 'start' }); }
    }
    else if (a === 'share') shareInvite();
    else if (a === 'copy') copyCode();
    else if (a === 'newcode') openNewCode();
    else if (a === 'unfriend') openUnfriend(b.getAttribute('data-id'), b.getAttribute('data-name'));
    else if (a === 'fr-reload') refreshFriends();
    else if (a === 'inv-ok') addFriend(localStorage.getItem(KPEND));
    else if (a === 'inv-no') { localStorage.removeItem(KPEND); render(); }
  }
  function onSubmit(e) {
    const f = e.target.closest('.fr-add');
    if (!f) return;
    e.preventDefault();
    addFriend(f.elements.code.value);
  }

  /* Page a part : #board-view (menu lateral + accueil) */
  let bound = false;
  function show() {
    const el = document.getElementById('board-view');
    if (!el) return;
    slot = el;
    if (!bound) {
      el.addEventListener('click', onClick);
      el.addEventListener('submit', onSubmit);
      bound = true;
    }
    seen = false;
    render();
    if (tab === 'friends') refreshFriends();
    else refresh();
  }
  function openFriends() {
    tab = 'friends';
    try { localStorage.setItem(KTAB, tab); } catch (e) { /* ignore */ }
    if (window.setView) window.setView('board');
  }
  window.EXTRA_VIEWS = window.EXTRA_VIEWS || {};
  window.EXTRA_VIEWS.board = {
    el: '#board-view',
    title: () => T().title,
    show: show
  };
  /* pour amis.js ; byLink : page ouverte par un lien d'invitation */
  window.JustDoBoard = {
    show: show, rpc: rpc, friends: openFriends, send: send, byLink: autoOpen,
    paint: (all) => { if (tab === 'friends' && (all || window.JustDoAmis.weekHtml() !== drawn)) render(); }
  };

  /* Au lancement : lien d'invitation (ou retour apres connexion avec une
     invitation en attente) -> on ouvre l'onglet Amis ; et le score vu par
     les amis reste a jour (au plus tous les quarts d'heure). */
  function boot() {
    if (autoOpen || (localStorage.getItem(KPEND) && me())) {
      let tries = 0;
      const it = setInterval(() => {
        tries++;
        const app = document.getElementById('app');
        const ready = app && !app.classList.contains('hidden') &&
          !document.getElementById('boot') && typeof window.setView === 'function';
        if (!ready) { if (tries > 120) clearInterval(it); return; }
        clearInterval(it);
        if (window.JustDoDepart && window.JustDoDepart.pending()) return;
        tab = 'friends';
        window.setView('board');
      }, 500);
    }
    setTimeout(() => syncStats(false), 8000);
    let tm = 0;
    document.addEventListener('justdo:action', () => {
      clearTimeout(tm);
      tm = setTimeout(() => syncStats(false), 20000);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else setTimeout(boot, 0);
})();
