/* ==========================================================================
   Just do - rebours.js (v1.11.0) : comptes à rebours
   « J-178 · Bac de français » en haut de l'accueil, chaque jour.
   Les 3 plus proches s'affichent (examen, contrôle, vacances...). Un toucher
   modifie. Clé 'justdo-countdown' = { list: [{ id, name, date, ts }],
   del: { id: date de suppression }, at }, synchronisée avec le compte : date
   par date, la version la plus récente gagne (compte.js).
   ========================================================================== */
(function () {
  'use strict';

  const K = 'justdo-countdown';
  const MAX = 3;
  const en = () => (localStorage.getItem('justdo-lang') || 'fr') === 'en';
  const t = (fr, e) => (en() ? e : fr);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const daysTo = (s) => {
    const p = String(s).split('-').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return NaN;
    return Math.round((new Date(p[0], p[1] - 1, p[2]) - day0(new Date())) / 864e5);
  };

  function load() {
    let v = null;
    try { v = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { v = null; }
    const list = v && Array.isArray(v.list) ? v.list.filter((x) => x && x.name && !isNaN(daysTo(x.date))) : [];
    const del = v && v.del && typeof v.del === 'object' ? v.del : {};
    return { list: list, del: del, at: (v && v.at) || 0 };
  }
  function save(list, gone) {
    /* les dates passées depuis plus d'une semaine partent toutes seules */
    const keep = list.filter((x) => daysTo(x.date) >= -7).slice(0, 12);
    const del = load().del, now = Date.now();
    if (gone) del[gone] = now;
    Object.keys(del).forEach((k) => { if (now - del[k] > 400 * 864e5) delete del[k]; });
    const v = { list: keep, del: del, at: now };
    /* store (app.js) : enregistre et envoie vers le compte */
    if (typeof store === 'object' && store && store.set) store.set(K, v);
    else localStorage.setItem(K, JSON.stringify(v));
  }
  /* les contrôles et examens du planning (planning.js) comptent aussi */
  const upcoming = () => load().list.concat(window.JustDoExam ? window.JustDoExam.list()
    .map((x) => ({ id: 'ex:' + x.id, name: x.name, date: x.date, done: x.done, total: x.total })) : [])
    .filter((x) => daysTo(x.date) >= 0).sort((a, b) => daysTo(a.date) - daysTo(b.date));

  const PRESETS = () => en()
    ? ['Final exams', 'Mock exams', 'Midterms', 'Big test', 'Holidays']
    : ['Bac de français', 'Bac de philo', 'Épreuves de spé', 'Grand oral', 'Brevet',
      'Partiels', 'Gros contrôle', 'Vacances'];

  function label(n) {
    if (n === 0) return t('Jour J', 'Today');
    if (n === 1) return t('Demain', 'Tomorrow');
    return en() ? n + ' days' : 'J-' + n;
  }

  function paint(slot) {
    const el = slot || document.getElementById('hm-cd-slot');
    if (!el) return;
    const L = upcoming().slice(0, MAX);
    el.innerHTML = L.map((x) => {
      const n = daysTo(x.date);
      return '<button type="button" class="cd-chip' + (n <= 7 ? ' near' : '') + '" data-cd="' +
        esc(x.id) + '"><b>' + esc(label(n)) + '</b><span>' + esc(x.name) + '</span>' +
        /* controle : seances de revision faites (planning.js) */
        (x.total ? '<small>' + t('Révisions ', 'Sessions ') + x.done + '/' + x.total + '</small>' : '') +
        '</button>';
    }).join('') + (!L.length && window.JustDoExam ? '<button type="button" class="cd-add ex" data-cd="ex">' +
      t('J\'ai un contrôle', 'I have a test') + '</button>' : '') + (L.length < MAX
      ? '<button type="button" class="cd-add' + (L.length ? ' sm' : '') + '" data-cd="">' +
        (L.length ? '+' : t('+ Compte à rebours', '+ Countdown')) + '</button>'
      : '');
    if (L.length) el.querySelector('.cd-add.sm') &&
      el.querySelector('.cd-add.sm').setAttribute('aria-label', t('Ajouter un compte à rebours', 'Add a countdown'));
  }

  function edit(id) {
    const all = load().list;
    const cur = id ? all.find((x) => x.id === id) : null;
    const def = cur ? cur.date : iso(new Date(Date.now() + 30 * 864e5));
    const dlg = document.createElement('dialog');
    dlg.className = 'pl-dlg cd-dlg';
    dlg.innerHTML = '<form method="dialog" class="dlg-in"><div class="dlg-head"><h3>' +
      (cur ? t('Compte à rebours', 'Countdown') : t('Nouveau compte à rebours', 'New countdown')) +
      '</h3></div><label class="pl-flab">' + t('Quoi ?', 'What?') + '</label>' +
      '<input class="pl-input pl-wide" name="name" maxlength="40" required autocomplete="off" value="' +
      esc(cur ? cur.name : '') + '" placeholder="' + t('Ex. : Bac de français', 'E.g. Final exams') + '">' +
      '<div class="cd-pre">' + PRESETS().map((p) => '<button type="button" class="cd-pre-b" data-p="' +
        esc(p) + '">' + esc(p) + '</button>').join('') + '</div>' +
      (window.JustDoExam ? '<button type="button" class="cd-exam" data-x="exam"><b>' +
        t('C\'est un contrôle ?', 'Is it a test?') + '</b> ' + t('L\'app te place les séances de révision',
        'The app plans your study sessions') + '</button>' : '') +
      '<label class="pl-flab">' + t('Quand ?', 'When?') + '</label>' +
      '<input class="pl-input pl-wide" type="date" name="date" required value="' + esc(def) +
      '" min="' + iso(new Date()) + '">' +
      '<p class="cd-help">' + t('Chaque jour, l\'accueil te rappelle combien il en reste.',
        'Every day, the home screen shows how many days are left.') + '</p>' +
      '<div class="dlg-actions">' + (cur ? '<button type="button" class="ghost danger" data-x="del">' +
        t('Supprimer', 'Delete') + '</button>' : '') + '<span class="sp"></span>' +
      '<button type="button" class="ghost" data-x="cancel">' + t('Annuler', 'Cancel') +
      '</button><button type="submit" class="primary">' + t('Enregistrer', 'Save') +
      '</button></div></form>';
    document.body.appendChild(dlg);
    const f = dlg.querySelector('form');
    dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 50));
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) { dlg.close(); return; }
      const p = e.target.closest('[data-p]');
      if (p) { f.elements.name.value = p.getAttribute('data-p'); return; }
      const x = e.target.closest('[data-x]');
      if (!x) return;
      if (x.getAttribute('data-x') === 'exam') {
        const v = f.elements.name.value.trim();
        const g = window.JustDoExam.fromText(v) || { kind: 'controle', subj: v };
        dlg.close();
        window.JustDoExam.form({ kind: g.kind, subj: g.subj, date: f.elements.date.value,
          /* la date simple est remplacee par l'examen */
          done: () => { if (cur) { save(load().list.filter((y) => y.id !== cur.id), cur.id); paint(); } } });
        return;
      }
      if (x.getAttribute('data-x') === 'del') {
        save(all.filter((y) => y !== cur), cur.id);
        paint();
      }
      dlg.close();
    });
    f.onsubmit = (e) => {
      e.preventDefault();
      const name = f.elements.name.value.trim().replace(/\s+/g, ' ');
      const date = f.elements.date.value;
      if (!name || isNaN(daysTo(date))) return;
      if (cur) Object.assign(cur, { name: name, date: date, ts: Date.now() });
      else all.push({ id: 'cd' + Date.now().toString(36), name: name, date: date, ts: Date.now() });
      save(all);
      paint();
      if (window.JustDoSucces) setTimeout(window.JustDoSucces.check, 300);
      try { if (navigator.vibrate) navigator.vibrate(8); } catch (er) { /* */ }
      dlg.close();
    };
    dlg.showModal();
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('#hm-cd-slot [data-cd]');
    if (!b) return;
    const id = b.getAttribute('data-cd');
    if (id === 'ex') window.JustDoExam.open();
    else if (id.indexOf('ex:') === 0) window.JustDoExam.open(id.slice(3));
    else edit(id || null);
  });
  /* minuit passé, app restée ouverte : les nombres suivent */
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paint(); });

  window.JustDoRebours = { paint: paint, edit: edit, list: upcoming };
  paint();
})();
