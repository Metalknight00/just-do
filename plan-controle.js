/* ==========================================================================
   Just do - plan-controle.js (v1.17.0) : noter un controle en deux etapes
   1. La matiere et la date. Les prochains cours de la matiere sont proposes :
      un toucher suffit.
   2. Le programme, deja pret : quel jour, a quelle heure, quoi faire.
   - Ce qui sert rarement est replie : l'heure, les chapitres, la duree et les
     jours. Le nombre de seances reste visible.
   - Pour modifier, les deux pages sont des onglets : on enregistre de partout.
   planning.js donne ses outils (x), place les seances (planRevs) et enregistre
   (saveExam). Rien n'est garde avant le bouton du bas.
   ========================================================================== */
(function () {
  'use strict';

  const OFFS = [21, 14, 7, 5, 3, 2, 1];
  const DURS = [30, 45, 60, 90];
  const MAX = 24;
  const VUES = 7;          /* matieres montrees d'abord ; les autres derriere « + 3 » */
  const ALIAS = { test: 'test', controle: 'test', partiel: 'partiel', oral: 'oral', exam: 'exam', concours: 'exam' };
  const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  function create(x) {
    const t = x.t;
    const esc = x.esc;
    const cap = x.cap;
    const KINDS = () => [['test', t('Contrôle', 'Test'), '#ffb86b'], ['partiel', t('Partiel', 'Final'), '#6fa8ff'],
      ['oral', t('Oral', 'Oral'), '#c58bff'], ['exam', t('Bac, concours', 'Big exam'), '#ff6b6f']];
    const court = (k) => x.fromKey(k).toLocaleDateString(x.loc(), { weekday: 'short', day: 'numeric', month: 'short' });
    const chip = (type, name, v, label, on, col) => '<label class="pl-cat"' + (col ? ' style="--c:' + col + '"' : '') +
      '><input type="' + type + '" name="' + name + '" value="' + v + '"' + (on ? ' checked' : '') + '><span>' + label +
      '</span></label>';
    const pli = (id, titre, corps) => '<details class="xc-pli" name="xc" data-x="' + id + '"><summary><b>' + titre +
      '</b><small data-x="' + id + '-v"></small>' + CHEV + '</summary><div>' + corps + '</div></details>';

    /* les six prochains jours, sans le dimanche : quand on ne connait pas les cours */
    function jours() {
      const out = [];
      for (let i = 1; out.length < 6; i++) {
        const d = x.addD(x.day0(), i);
        if (d.getDay()) out.push({ k: x.dkey(d) });
      }
      return out;
    }

    /* o : { id (modifier), kind, subj, date, start, end (valeurs de depart),
       done (apres l'enregistrement), plain (« Juste le noter »),
       prog (ouvrir sur le programme et y remettre des seances) } */
    function ouvre(o) {
      o = o || {};
      const cur = x.exam(o.id);
      const tk = x.todayKey();
      const kind0 = ALIAS[o.kind] || 'test';
      const e = cur ? JSON.parse(JSON.stringify(cur)) : {
        id: x.uid('ex'), kind: kind0 === 'test' ? 'test' : 'exam', form: kind0 === 'partiel' || kind0 === 'oral' ? kind0 : '',
        subject: x.cleanSubject(o.subj), topic: '', chap: [], res: '',
        date: x.DATE_RE.test(o.date || '') && o.date >= tk ? o.date : '',
        start: null, end: null, offs: x.DEF[kind0].offs.slice(), dur: x.DEF[kind0].dur
      };
      if (!cur && o.start != null) {
        e.start = o.start;
        e.end = o.end != null ? o.end : Math.min(1439, o.start + 60);
      }
      if (o.prog && !e.offs.length) e.offs = x.DEF[x.exForm(e)].offs.slice();
      const subs = x.subjectNames();
      const durs = DURS.concat(DURS.indexOf(e.dur) < 0 ? [e.dur] : []).sort((a, b) => a - b);
      const clsOf = () => (e.date && e.subject ? x.classFor(e.subject, e.date) : null);
      /* l'heure suit le cours de ce jour ; les jours et la duree suivent le
         type et les chapitres, tant qu'on ne les a pas changes a la main */
      const c0 = cur ? clsOf() : null;
      let autoTime = !cur ? o.start == null : (c0 ? cur.start === c0.start && cur.end === c0.end : cur.start == null);
      let autoOffs = !cur;
      let autoDur = !cur;
      let pool = e.offs.slice();
      let force = !!o.prog;
      let page = (cur ? o.prog : e.subject && e.date) ? 2 : 1;
      let depuis = 0;          /* un double clic sur « Continuer » n'enregistre pas */
      const redo = () => force || !cur || e.date !== cur.date || e.dur !== cur.dur || e.offs.join() !== cur.offs.join();

      x.openDlg('<div class="dlg-head xc-head"><h3 data-x="titre"></h3><div class="xc-tabs">' +
        [t('Matière et date', 'Subject and date'), t('Programme', 'Programme')].map((n, i) => '<button type="button" data-page="' +
          (i + 1) + '">' + (cur ? '' : '<i>' + (i + 1) + '</i>') + '<span>' + n + '</span></button>').join('') + '</div></div>' +

        '<section data-p="1"><div class="pl-cats pl-exkinds">' + KINDS().map((k) =>
        chip('radio', 'kind', k[0], k[1], k[0] === x.exForm(e), k[2])).join('') + '</div>' +
        '<label class="pl-flab" for="pl-exs">' + t('Matière', 'Subject') + '</label>' +
        (subs.length ? '<div class="pl-exrow" data-x="subs">' + subs.map((s, i) => '<button type="button" class="pl-pill" ' +
          'data-sub="' + esc(s) + '"' + (i >= VUES && subs.length > VUES + 1 ? ' hidden' : '') + '>' + esc(s) + '</button>').join('') +
          (subs.length > VUES + 1 ? '<button type="button" class="pl-pill xc-plus" data-x="toutes" aria-label="' +
          t('Toutes les matières', 'All subjects') + '">+ ' + (subs.length - VUES) + '</button>' : '') + '</div>' : '') +
        '<input class="pl-input pl-wide" id="pl-exs" name="subject" maxlength="60" required autocomplete="off" placeholder="' +
        (subs.length ? t('Une autre matière', 'Another subject') : t('Ex. : Maths', 'E.g. Maths')) + '" value="' + esc(e.subject) + '">' +
        '<label class="pl-flab" for="pl-exd">' + t('Quand ?', 'When?') + '</label>' +
        '<div class="pl-exrow" data-x="next"></div>' +
        '<input class="pl-input pl-wide" id="pl-exd" type="date" name="date" required min="' +
        (cur && cur.date < tk ? cur.date : tk) + '" value="' + e.date + '">' +
        '<div class="xc-when"><p data-x="when"></p><button type="button" class="xc-lien" data-x="heure" aria-expanded="false"></button></div>' +
        '<div class="pl-extime" data-x="extime" hidden><label class="pl-check"><input type="checkbox" name="timed"><span>' +
        t('À une heure précise', 'At a set time') + '</span></label><div class="pl-times" data-x="times">' +
        x.timeIn('name="start"', '') + '<span>→</span>' + x.timeIn('name="end"', '') + '</div></div></section>' +

        '<section data-p="2" class="xc-prog"><div class="ex-row"><span>' + t('Séances', 'Sessions') + '<small data-x="total"></small></span>' +
        '<button type="button" class="pl-mini" data-x="redo" hidden></button><div class="ex-step">' +
        '<button type="button" data-n="-1" aria-label="' + t('Une de moins', 'One less') + '">−</button><b data-x="n" aria-live="polite"></b>' +
        '<button type="button" data-n="1" aria-label="' + t('Une de plus', 'One more') + '">+</button></div></div>' +
        '<ul data-x="plan" aria-live="polite"></ul><p class="xc-jour" data-x="jourj"></p>' +
        pli('chap', t('Ce qui peut tomber', 'What it covers'), '<textarea class="pl-input pl-wide" name="topic" rows="3" autocomplete="off" ' +
          'aria-label="' + t('Ce qui peut tomber', 'What it covers') + '" placeholder="' + t('Un chapitre par ligne', 'One topic per line') +
          '">' + esc(e.chap.join('\n')) + '</textarea>') +
        pli('reg', t('Durée et jours', 'Length and days'), '<div class="ex-row"><span>' + t('Une séance dure', 'A session lasts') +
          '</span><div class="pl-cats pl-exoffs">' + durs.map((n) => chip('radio', 'dur', n, x.fmtDur(n), n === e.dur)).join('') + '</div></div>' +
          '<div class="ex-row"><span>' + t('Jours avant', 'Days before') + '</span><div class="pl-cats pl-exoffs" data-x="offs"></div></div>') +
        '</section>' +

        '<div class="dlg-actions">' + (o.plain ? '<button type="button" class="ghost" data-x="plain">' +
          t('Juste le noter', 'Just note it') + '</button>' : '') + '<span class="sp"></span>' +
        '<button type="button" class="ghost" data-x="cancel">' + t('Annuler', 'Cancel') + '</button>' +
        '<button type="button" class="ghost" data-x="retour">' + t('Retour', 'Back') + '</button>' +
        '<button type="submit" class="primary" data-x="ok"></button></div>', (dlg) => {
        dlg.classList.add('pl-exdlg', 'xc-dlg');
        const f = dlg.querySelector('form');
        const q = (n) => dlg.querySelector('[data-x="' + n + '"]');
        const el = f.elements;
        f.noValidate = true;            /* la page cachee ne peut pas afficher son message : voir bon() */
        /* n'ecrit que ce qui change : rien ne clignote */
        const last = {};
        const put = (n, h) => {
          if (last[n] === h) return;
          last[n] = h;
          q(n).innerHTML = h;
        };
        const pick = (n, is) => q(n).querySelectorAll('button[data-sub], button[data-day]').forEach((b) => {
          const y = is(b);
          b.classList.toggle('on', y);
          b.setAttribute('aria-pressed', y);
          if (y && b.hidden) toutes();
        });
        const toutes = () => {
          q('subs').querySelectorAll('[hidden]').forEach((b) => { b.hidden = false; });
          if (q('toutes')) q('toutes').remove();
        };
        /* jours restants avant le controle (0 : pas encore de date) */
        const left = () => (e.date ? x.daysTo(tk, e.date) : 0);
        const heure = () => (e.start != null ? x.toHHMM(e.start) + ' – ' + x.toHHMM(e.end) : '');
        let rows = [];

        const showTime = () => {
          el.timed.checked = e.start != null;
          q('times').hidden = e.start == null;
          if (e.start != null) {
            el.start.value = x.toHHMM(e.start);
            el.end.value = x.toHHMM(e.end);
          }
        };
        const planRow = (r) => '<li' + (r.done ? ' class="is-done"' : '') + '><b>' + esc(cap(x.fmtDay(r.k))) + '</b><span>' +
          (r.done ? t('faite', 'done') : r.start != null ? x.toHHMM(r.start) + ' – ' + x.toHHMM(r.end)
            : x.timedMode() ? t('sans heure', 'no set time') : '') + '</span>' +
          (r.miss ? '<em>' + t('manquée', 'missed') + '</em>' : '') + '<small data-j="' + (r.left > 0 ? x.dMinus(r.left) : '') + '">' +
          (r.left === 1 ? t('la veille', 'the day before') : r.left > 0 ? r.left + t(' jours avant', ' days before') : '') +
          '</small><i>' + esc(cap(x.EX_LAB(x.isOral(e), r.step.k)) + (r.step.c ? ' · ' + r.step.c : '')) + '</i></li>';

        /* la page montree, et les boutons du bas */
        const show = () => {
          dlg.querySelectorAll('[data-p]').forEach((s) => { s.hidden = +s.dataset.p !== page; });
          dlg.querySelectorAll('[data-page]').forEach((b) => {
            const on = +b.dataset.page === page;
            b.classList.toggle('on', on);
            if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
          });
          const retour = page === 2 && !cur && !o.plain;
          q('retour').hidden = !retour;
          q('cancel').hidden = retour;
          q('ok').textContent = cur ? t('Enregistrer', 'Save') : page === 1 ? t('Continuer', 'Continue')
            : x.timedMode() ? t('Mettre au planning', 'Add to schedule') : t('Mettre dans ma liste', 'Add to my list');
          titre();
        };
        const titre = () => {
          q('titre').textContent = cur || (page === 2 && e.subject) ? x.exName(e.subject ? e : cur) : t('Contrôle ou examen', 'Test or exam');
        };
        const va = (n) => {
          if (n === page) return;
          page = n;
          depuis = Date.now();
          show();
          dlg.scrollTop = 0;
          const a = document.activeElement;
          if (!a || !dlg.contains(a) || !a.getClientRects().length) q('ok').focus({ preventScroll: true });
        };
        /* matiere et date donnees ? sinon, on montre le champ qui manque */
        const bon = () => {
          const bad = [el.subject, el.date].find((c) => !c.checkValidity());
          if (!bad && e.subject && e.date) return true;
          va(1);
          (bad || el.subject).reportValidity();
          return false;
        };

        const paint = () => {
          if (q('subs')) pick('subs', (b) => x.sameSubject(b.dataset.sub, e.subject) === 2);
          const cours = x.nextClasses(e.subject, 6);
          const next = cours.length ? cours : jours();
          q('next').classList.toggle('is-cours', !!cours.length);
          put('next', (cours.length ? '<span>' + t('Prochains cours\u00a0:', 'Next classes:') + '</span>' : '') +
            next.map((c) => '<button type="button" class="pl-pill" data-day="' + c.k + '">' + esc(court(c.k)) + '</button>').join(''));
          pick('next', (b) => b.dataset.day === e.date);
          const n = e.date ? x.daysTo(tk, e.date) : -1;
          const hol = e.date ? x.holidayOf(e.date) : null;
          q('when').textContent = !e.date ? '' : n < 0 ? t('Ce jour est passé.', 'This day is over.')
            : cap(x.fmtLong(x.fromKey(e.date))) + ', ' + x.inDays(n) + (hol ? t(' (pendant les vacances)', ' (during the holidays)') : '');
          q('heure').hidden = !e.date;
          q('heure').textContent = heure() || t('Ajouter une heure', 'Add a time');
          q('heure').title = heure() ? t('Changer l\'heure', 'Change the time') : '';
          const again = redo();
          rows = (cur ? x.liveRevs(cur) : []).filter((p) => !again || p[1].done)
            .map((p) => ({ k: p[0], start: p[1].start, end: p[1].start != null ? x.taskEnd(p[1]) : null, done: p[1].done,
              miss: n > 0 && x.revMissed(p[0], p[1]) }))
            .concat(again && n > 0 ? x.planRevs(e) : [])
            .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : (a.start || 0) - (b.start || 0)));
          const steps = x.stepsOf(e.chap, rows.length);
          let min = 0;
          rows.forEach((r, i) => {
            r.left = e.date ? x.daysTo(r.k, e.date) : 0;
            r.step = steps[i];
            min += r.start != null && r.end > r.start ? r.end - r.start : e.dur;
          });
          q('total').textContent = rows.length ? x.fmtDur(min) + t(' en tout', ' in total') : '';
          q('redo').hidden = !cur || again || n < 1;
          q('redo').textContent = rows.length ? t('Replacer', 'Reschedule') : t('Prévoir des séances', 'Plan sessions');
          put('plan', rows.length ? rows.map(planRow).join('') : '<li class="pl-empty">' +
            (!e.date ? t('Choisis la date pour voir tes séances.', 'Pick the date to see your sessions.')
              : n < 0 ? t('Ce jour est passé.', 'This day is over.')
                : n < 1 ? t('C\'est aujourd\'hui : plus de jour pour réviser avant.', 'It\'s today: no day left to study before.')
                  : cur && !again ? t('Aucune séance prévue.', 'No session planned.')
                    : t('Aucune : choisis au moins un jour.', 'None: pick at least one day.')) + '</li>');
          put('jourj', e.date ? x.ico.exam + '<b>' + esc(cap(x.fmtDay(e.date))) + '</b><span>' +
            esc([x.exKind(e), n >= 0 ? x.inDays(n) : '', e.start != null ? x.toHHMM(e.start) : ''].filter(Boolean).join(' · ')) + '</span>' : '');
          q('jourj').hidden = !e.date;
          dlg.style.setProperty('--c', x.exCol(e));
          /* nombre de seances : une par jour au plus, jamais moins que les faites */
          const has = n > 0 || (cur && n < 0) ? rows.length : e.offs.length;
          const made = rows.filter((r) => r.done).length;
          q('n').textContent = has;
          f.querySelector('[data-n="-1"]').disabled = has <= Math.max(1, made) || n === 0;
          f.querySelector('[data-n="1"]').disabled = n === 0 || (cur && n < 0) || has >= MAX ||
            has >= x.spreadOffs(e, MAX, left()).length || (n > 0 && !autoOffs && has < e.offs.length);
          /* jours en puces : les habituels, plus ceux du programme */
          const L = OFFS.concat(pool.filter((v) => OFFS.indexOf(v) < 0)).sort((a, b) => b - a);
          put('offs', L.map((v) => chip('checkbox', 'off', v, x.dMinus(v), false)).join(''));
          f.querySelectorAll('input[name="off"]').forEach((c) => { c.checked = e.offs.indexOf(+c.value) >= 0; });
          f.querySelectorAll('input[name="dur"]').forEach((c) => { c.checked = +c.value === e.dur; });
          q('chap-v').textContent = e.chap.length ? e.chap.join(', ') : t('facultatif', 'optional');
          q('reg-v').textContent = x.fmtDur(e.dur);
          titre();
        };

        const read = (ev) => {
          const name = ev && ev.target ? ev.target.name : '';
          const key = el.kind.value;
          e.kind = key === 'test' ? 'test' : 'exam';
          e.form = key === 'partiel' || key === 'oral' ? key : '';
          e.chap = el.topic.value.split('\n').map((s) => s.trim().slice(0, 60)).filter(Boolean).slice(0, 20);
          e.topic = e.chap.join(', ').slice(0, 80);
          e.subject = x.cleanSubject(el.subject.value);
          e.date = x.DATE_RE.test(el.date.value) ? el.date.value : '';
          if (name === 'off') {
            autoOffs = false;
            e.offs = Array.from(f.querySelectorAll('input[name="off"]:checked')).map((c) => +c.value).sort((a, b) => b - a);
          }
          if (name === 'dur') {
            autoDur = false;
            e.dur = +el.dur.value || e.dur;
          }
          const def = x.DEF[x.exForm(e)];
          if (autoDur) e.dur = def.dur;
          if (autoOffs) {
            /* beaucoup de chapitres : plus de seances */
            const n = Math.max(def.offs.length, Math.min(e.chap.length + 2, def.offs.length * 2));
            e.offs = n > def.offs.length ? x.spreadOffs(e, n, left()) : def.offs.slice();
            pool = e.offs.slice();
          }
          if (name === 'timed') {
            autoTime = false;
            const c = clsOf();
            e.start = el.timed.checked ? (c ? c.start : 480) : null;
            e.end = el.timed.checked ? (c ? c.end : 540) : null;
            showTime();
          } else if (name === 'start' || name === 'end') {
            autoTime = false;
            e.start = x.toMin(el.start.value);
            e.end = x.toMin(el.end.value);
          } else if (autoTime) {
            const c = clsOf();
            if ((c ? c.start : null) !== e.start || (c ? c.end : null) !== e.end) {
              e.start = c ? c.start : null;
              e.end = c ? c.end : null;
              showTime();
            }
          }
          paint();
        };
        f.addEventListener('input', read);
        f.addEventListener('click', (ev) => {
          const b = ev.target.closest('button');
          if (!b) return;
          if (b.dataset.sub) {
            el.subject.value = b.dataset.sub;
            read();
          } else if (b.dataset.day) {
            el.date.value = b.dataset.day;
            read();
          } else if (b.dataset.page) {
            if (b.dataset.page === '1' || bon()) va(+b.dataset.page);
          } else if (b.dataset.n) {
            autoOffs = false;
            e.offs = x.spreadOffs(e, (left() > 0 ? rows.length : e.offs.length) + Number(b.dataset.n), left());
            pool = e.offs.slice();
            x.vib(5);
            paint();
          } else if (b.dataset.x === 'toutes') toutes();
          else if (b.dataset.x === 'heure') {
            const s = q('extime');
            s.hidden = !s.hidden;
            b.setAttribute('aria-expanded', !s.hidden);
            /* « Ajouter une heure » : elle est deja mise, il reste a la regler */
            if (!s.hidden && e.start == null) el.timed.click();
            if (!s.hidden) el.start.focus({ preventScroll: true });
          }
        });
        /* un reglage deplie se voit en entier */
        dlg.querySelectorAll('.xc-pli').forEach((d) => d.addEventListener('toggle', () => {
          if (!d.open) return;
          d.scrollIntoView({ block: 'nearest', behavior: x.calm() ? 'auto' : 'smooth' });
          const a = d.querySelector('textarea');
          if (a) a.focus({ preventScroll: true });
        }));
        q('redo').onclick = () => {
          force = true;
          if (!e.offs.length) e.offs = x.DEF[x.exForm(e)].offs.slice();
          paint();
        };
        q('cancel').onclick = () => dlg.close();
        q('retour').onclick = () => va(1);
        if (o.plain) q('plain').onclick = () => { dlg.close(); o.plain(); };
        f.onsubmit = (ev) => {
          ev.preventDefault();
          read();
          if (!bon()) return;
          if (!cur && page === 1) { va(2); return; }
          if (!cur && Date.now() - depuis < 300) return;
          const again = redo();
          dlg.close();
          x.saveExam(e, again);
          if (o.done) o.done();
        };
        showTime();
        read();
        show();
      });
    }

    return { ouvre: ouvre };
  }

  window.JustDoControle = { create: create };
})();
