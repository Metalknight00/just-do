/* ==========================================================================
   Just do - motiver.js : motiver ou féliciter un ami par une notification
   « Motiver mes amis » ouvre la liste des amis, avec un bouton pour chacun et
   un pour tous ceux qui n'ont pas fini leur journée. Le serveur choisit le
   message et vérifie tout (supabase/motiver.sql) : une fois par jour et par
   ami, rien entre 22 h et 8 h, seulement entre amis. Un ami sans rappels : le
   message à copier reste là. Le réglage « Mes amis peuvent me motiver » est
   dans Paramètres > Rappels (notif.js).
   ========================================================================== */
(function () {
  'use strict';

  const K = 'justdo-motiver';        /* { uid, day, st: { ami: réponse du serveur } } */
  const TX = {
    fr: {
      t: 'Motiver mes amis', p: 'Ils reçoivent une notification, même si Just do est fermé. Une fois par jour et par ami.',
      go: 'Motiver', bravo: 'Féliciter', all: 'Motiver les {n} qui n\'ont pas fini', wait: 'Envoi…',
      on: 'A fait sa journée', off: 'Pas encore fait aujourd\'hui',
      sent: 'Notification envoyée', already: 'Notification déjà envoyée aujourd\'hui',
      night: 'Pas de notification entre 22 h et 8 h', no: 'Ne reçoit pas de notification : envoie-lui le message',
      gone: 'N\'est plus dans tes amis', copy: 'Envoyer un message', close: 'Fermer', someone: 'Ton ami',
      fail: 'Ça n\'a pas marché. Vérifie ta connexion et réessaie.', exp: 'Reconnecte-toi, puis réessaie.'
    },
    en: {
      t: 'Nudge my friends', p: 'They get a notification, even when Just do is closed. Once a day per friend.',
      go: 'Nudge', bravo: 'Well done', all: 'Nudge the {n} who are not done', wait: 'Sending…',
      on: 'Done for today', off: 'Not done yet today',
      sent: 'Notification sent', already: 'Already notified today',
      night: 'No notifications between 10 pm and 8 am', no: 'Does not get notifications: send the message instead',
      gone: 'No longer your friend', copy: 'Send a message', close: 'Close', someone: 'Your friend',
      fail: 'That did not work. Check your connection and try again.', exp: 'Log in again, then retry.'
    }
  };
  const T = () => TX[localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr'];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const uid = () => { const u = window.JustDoAuth && window.JustDoAuth.user(); return u ? u.id : ''; };
  const today = () => new Date().toDateString();

  function read() {
    try {
      const x = JSON.parse(localStorage.getItem(K));
      return x && x.uid === uid() && x.day === today() && x.st ? x.st : {};
    } catch (e) { return {}; }
  }
  function keep(st) {
    try { localStorage.setItem(K, JSON.stringify({ uid: uid(), day: today(), st: st })); } catch (e) { /* plein */ }
  }

  /* message : l'ancien bouton (partager ou copier un texte) */
  function open(message) {
    const A = window.JustDoAmis, B = window.JustDoBoard;
    const people = A.people();
    if (!people.length || people.some((p) => !p.id)) { message(); return; }
    const d = document.createElement('dialog');
    d.className = 'mo-dlg';
    d.setAttribute('aria-labelledby', 'mo-t');
    document.body.appendChild(d);
    const who = uid();
    let now = {}, busy = '', err = '';        /* now : réponses d'un seul appui (nuit, sans rappels) */
    const state = (p) => now[p.id] || read()[p.id] || '';
    const left = () => people.filter((p) => !p.on && !state(p));
    const draw = () => {
      const L = T(), n = left().length;
      const f = document.activeElement, old = d.contains(f) ? f.dataset.to || f.dataset.mo : '';
      d.innerHTML = '<div class="dlg-in"><div class="dlg-head"><h3 id="mo-t">' + esc(L.t) + '</h3></div><p class="lb-p">' + esc(L.p) +
        '</p><ul class="mo-l">' + people.map((p) => {
          const s = state(p);
          return '<li><span><b>' + esc(p.name || L.someone) + '</b><small' + (s === 'sent' ? ' class="ok"' : '') + '>' +
            esc(s ? L[s] : p.on ? L.on : L.off) + '</small></span>' + (s ? '' : '<button type="button" class="ghost" data-to="' +
            esc(p.id) + '"' + (busy ? ' disabled' : '') + ' aria-label="' + esc((p.on ? L.bravo : L.go) + ' : ' + (p.name || L.someone)) +
            '">' + esc(busy === p.id || (busy === 'all' && !p.on) ? L.wait : p.on ? L.bravo : L.go) + '</button>') + '</li>';
        }).join('') + '</ul><p class="lb-err" role="alert"' + (err ? '' : ' hidden') + '>' + esc(err) + '</p><div class="mo-acts">' +
        (n > 1 ? '<button type="button" class="primary" data-mo="all"' + (busy ? ' disabled' : '') + '>' +
          esc(L.all.replace('{n}', n)) + '</button>' : '') + '<button type="button" class="ghost" data-mo="copy">' + esc(L.copy) +
        '</button><button type="button" class="ghost" data-mo="close">' + esc(L.close) + '</button></div></div>';
      if (old) {
        const b = Array.from(d.querySelectorAll('button:not(:disabled)')).find((x) => (x.dataset.to || x.dataset.mo) === old);
        (b || d.querySelector('[data-mo="close"]')).focus({ preventScroll: true });
      }
    };
    const send = (ids, name) => {
      if (busy) return;
      busy = name;
      err = '';
      draw();
      B.rpc('fr_nudge', { p_to: ids }).then((rows) => {
        busy = '';
        if (uid() !== who) { d.close(); return; }
        const st = read(), got = new Map((Array.isArray(rows) ? rows : []).map((x) => [x.user_id, x.status]));
        ids.forEach((id) => {
          const s = got.get(id);
          if (s === 'sent' || s === 'already') st[id] = s;
          else now[id] = s === 'night' ? 'night' : s === 'off' ? 'no' : 'gone';
        });
        keep(st);
        draw();
      }, (e) => {
        busy = '';
        /* serveur pas encore à jour : le message d'avant */
        if (e && e.status === 404) { d.close(); message(); return; }
        err = e && e.code === 'expired' ? T().exp : T().fail;
        draw();
      });
    };
    d.addEventListener('click', (e) => {
      if (e.target === d) { d.close(); return; }
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.to) send([b.dataset.to], b.dataset.to);
      else if (b.dataset.mo === 'all') send(left().map((p) => p.id), 'all');
      else if (b.dataset.mo === 'copy') { d.close(); message(); }
      else d.close();
    });
    d.addEventListener('close', () => setTimeout(() => d.remove(), 50));
    draw();
    d.showModal();
  }

  window.JustDoMotiver = { open: open };
})();
