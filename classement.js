'use strict';

/* ==========================================================================
   Just do - Classement
   Chacun peut poster son rang (compte obligatoire) ; reposter met a jour
   sa ligne. Table Supabase "leaderboard" : voir supabase/classement.sql
   (lecture publique, ecriture de sa propre ligne seulement, controles
   cote serveur).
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
      doubt: 'douteux'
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
      doubt: 'suspicious'
    }
  };
  const lg = () => (localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr');
  const T = () => TX[lg()];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const auth = () => window.JustDoAuth || null;
  const me = () => (auth() && auth().user()) || null;
  const SEL = 'select=user_id,pseudo,rank_id,points,streak,updated_at';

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

  /* ---------- Rendu ---------- */
  let slot = null;
  let state = { status: 'idle', data: null, msg: '' };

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

  function render() {
    if (!slot || !document.body.contains(slot)) return;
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
    slot.innerHTML = '<section class="lb">' +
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
  }

  /* Page a part : #board-view (menu lateral + accueil) */
  let bound = false;
  function show() {
    const el = document.getElementById('board-view');
    if (!el) return;
    slot = el;
    if (!bound) {
      el.addEventListener('click', onClick);
      bound = true;
    }
    if (state.data) render();
    refresh();
  }
  window.EXTRA_VIEWS = window.EXTRA_VIEWS || {};
  window.EXTRA_VIEWS.board = {
    el: '#board-view',
    title: () => T().title,
    show: show
  };
  window.JustDoBoard = { show: show };
})();
