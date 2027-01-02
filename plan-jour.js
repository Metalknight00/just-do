/* ==========================================================================
   Just do - plan-jour.js (v1.16.0) : les importantes du jour
   - L'appli propose 1 a 3 taches importantes, selon ce qui presse et le
     temps qu'il reste. On dit « Ça me va », on en change, ou on en coche une :
     dans tous les cas, le choix du jour est fait.
   - Quand elles sont faites, la journee est reussie. Le reste est du bonus.
   - Une tache importante garde son etoile (« top »), deja utilisee par la vue
     Liste, les idees et les rappels. Un creneau n'en a pas : c'est jours.js
     qui retient lesquels comptent ce jour-la.
   - Une tache sans heure d'un jour d'avant, pas faite, peut etre proposee.
     Elle ne change de jour que si on la choisit.
   - Le bouton « Plus » range ce qui sert rarement (rappels, export, semaine).
   planning.js donne ses outils (x) ; rien n'est enregistre tant qu'on n'a
   pas choisi.
   ========================================================================== */
(function () {
  'use strict';

  const MAX = 3;
  const RETARD = 7;        /* jours d'avant ou l'on cherche une tache pas faite */
  const svg = (d, cls) => '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ETOILE = '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>';
  const STAR = svg(ETOILE, 'dj-s');
  const DOTS = svg('<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3.4"/>', 'dj-i');
  const OR = '<defs><linearGradient id="dj-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe9b9"/>' +
    '<stop offset=".5" stop-color="#e0bb62"/><stop offset="1" stop-color="#b98d35"/></linearGradient></defs>';

  function create(x) {
    const t = x.t;
    const esc = x.esc;
    const J = window.JustDoJours;
    const low = (s) => String(s || '').trim().toLowerCase();
    let occupe = false;      /* on est en train d'enregistrer un choix */
    let neuve = false;       /* une importante vient d'etre cochee : son arc s'allume */

    /* ---------- Ce qui se fait ce jour-la ----------
       Les taches, puis les creneaux de travail et de sport. Une plage qui
       propose une tache de la liste ne compte pas deux fois : elle donne
       seulement son heure a la tache (at). */
    function choses(k) {
      const date = x.fromKey(k);
      const flow = x.plan() ? x.flowOn(date) : [];
      const at = {};
      flow.forEach((s) => { if (s.idea && s.idea.ref) at[s.idea.ref] = s; });
      const out = x.tasksOn(date).filter((y) => !y.struck).map((y) => ({
        id: y.id, task: y, title: y.title, color: x.taskCol(y), ref: k + '|' + y.id, done: !!y.done,
        start: y.start, end: y.start == null ? null : x.taskEnd(y), at: at[k + '|' + y.id] || null
      }));
      const refs = {};
      out.forEach((c) => { refs[c.ref] = true; });
      flow.forEach((s) => {
        if (s.task || !x.unitsOf(s).length) return;
        if (s.idea && (s.idea.kind === 'cards' || refs[s.idea.ref])) return;
        out.push({ id: s.id, s: s, title: x.nom(s), color: x.colOf(s), ref: x.refOf(s, k), done: x.slotDone(s, k),
          start: s.start, end: s.end, vide: x.isEmpty(s) && !s.idea });
      });
      const h = (c) => (c.start != null ? c.start : c.at ? c.at.start : 1e4);
      return out.sort((a, b) => h(a) - h(b));
    }

    /* la petite tache de la reprise (plan-reprise.js) : a elle seule, elle fait
       la journee. On ne la propose jamais comme une autre. */
    const petite = (y) => !!window.JustDoReprise && window.JustDoReprise.est(y);

    /* pas faites les jours d'avant : sans heure, ou marquees importantes. La
       vue Liste les reporte deja toute seule ; une revision est replacee. */
    function restes(k, all) {
      const out = [];
      for (let i = 1; x.plan() && i <= RETARD; i++) {
        const d = x.addD(x.fromKey(k), -i);
        x.tasksOn(d).forEach((y) => {
          if (y.done || y.struck || y.rep || petite(y) || x.exOf(y) || (y.start != null && !y.top)) return;
          if (all.concat(out).some((c) => low(c.title) === low(y.title))) return;
          const kk = x.dkey(d);
          out.push({ id: y.id, task: y, hier: kk, retard: (y.late || 0) + i, title: y.title, color: x.taskCol(y),
            ref: kk + '|' + y.id, done: false, start: null, end: null, at: null });
        });
      }
      return out;
    }

    /* ou en est la journee : L (importantes), n, f (faites), w (reussie).
       Rien de choisi : elle est reussie si tout est fait. */
    function etat(k, liste) {
      const r = J.lire(k) || {};
      const all = liste || choses(k);
      const dix = all.find((c) => petite(c.task));
      const L = dix ? [dix] : all.filter((c) => (c.task ? c.task.top && (r.ok || !x.plan()) : r.ok && r.i && c.id in r.i));
      const f = L.filter((c) => c.done).length;
      if (L.length) return { ok: 1, L: L, n: L.length, f: f, w: f === L.length };
      const d = all.filter((c) => c.done);
      return { ok: 0, L: d.slice(0, MAX), n: all.length, f: d.length, w: all.length > 0 && d.length === all.length };
    }
    const estTop = (id) => { const e = etat(x.todayKey()); return !!e.ok && e.L.some((c) => c.id === id); };

    /* ---------- Pourquoi celle-ci ---------- */
    const mots = (s) => x.mots(s).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));
    const VAGUE = /^(?:enseignement|option|expert|specialite|general|technologique|moderne)e?$/;
    /* « Dissertation de philo » parle du cours de « Philosophie », et « DM de
       SVT » de « Sciences de la vie et de la Terre » */
    function parle(title, matiere) {
      const a = mots(title);
      const m = mots(matiere);
      const sigle = m.map((v) => v[0]).join('');
      return (sigle.length > 2 && a.indexOf(sigle) >= 0) || m.some((v) => !VAGUE.test(v) && a.some((w) => v === w ||
        (Math.min(v.length, w.length) >= 4 && (v.indexOf(w) === 0 || w.indexOf(v) === 0))));
    }
    const cours = (k, title) => (x.idees() ? x.idees().cours(x.fromKey(k)).find((m) => parle(title, m.title)) : null);

    function raison(c, k) {
      if (c.idee) return c.idee.why || '';
      if (c.s && c.s.idea) return c.s.idea.why;
      const y = c.task;
      const e = y ? x.exNote(y, k) : '';
      const m = e ? null : cours(k, c.title);
      const late = c.retard || (y && y.late);
      return e || (m ? m.why : '') || (late ? x.late(late) : '');
    }
    const pourquoi = (c, k) => raison(c, k) || (c.start != null ? t('à ', 'at ') + x.hhmm(c.start)
      : t('à faire aujourd\'hui', 'to do today'));

    /* ---------- Ce que l'appli propose ----------
       Deja une etoile, controle proche, cours du lendemain, tache reportee,
       puis le reste ; le sport seulement s'il n'y a presque rien d'autre. */
    function rang(c, k) {
      const y = c.task;
      const idee = c.idee || (c.s && c.s.idea);
      if (y && y.top) return c.hier ? 5 : 0;
      const e = y ? x.exOf(y) : idee && idee.exam ? x.exam(idee.exam) : null;
      if (e) return 10 + Math.min(20, Math.max(0, x.daysTo(k, e.date)));
      if (y && cours(k, c.title)) return 12;
      const late = c.retard || (y && y.late);
      if (late) return 20 - Math.min(5, late);
      if (y) return { prod: c.start != null ? 28 : 30, task: 38, hobby: 44 }[y.cat] || 45;
      if (c.idee) return 32;
      if (c.s.type === 'sport') return 46;
      return idee ? 32 : 26;
    }
    /* 1 h 15 devant soi : une seule ; moins de 2 h 45 : deux ; l'heure de
       dormir : on ne propose plus rien */
    function combien(k) {
      if (!x.plan()) return MAX;
      const m = x.libre(k);
      return m < 15 ? 0 : m < 75 ? 1 : m < 165 ? 2 : MAX;
    }
    /* tout ce qui peut se faire aujourd'hui, le plus pressant d'abord */
    function candidats(k, all) {
      const nm = x.nowMin();
      /* un controle proche sans rien de prevu pour lui aujourd'hui */
      const exams = x.plan() ? idees(k, all).filter((c) => c.idee.kind === 'exam') : [];
      return all.concat(restes(k, all), exams).filter((c) => !c.done && !c.vide && !petite(c.task) && (c.task || c.idee || c.end > nm))
        .map((c) => ({ c: c, r: rang(c, k) })).sort((a, b) => a.r - b.r);
    }
    /* la reprise n'en veut qu'une, ou l'on peut travailler dix minutes */
    function premiere(k) {
      const o = candidats(k, choses(k)).find((z) => z.r < 44 && x.peutFocus(z.c));
      return o ? o.c : x.plan() ? idees(k)[0] || null : null;
    }
    const partout = (k) => { const all = choses(k); return all.concat(restes(k, all), x.plan() ? idees(k) : []); };
    function propose(k, liste) {
      const all = liste || choses(k);
      const max = combien(k);
      if (!max) return [];
      const L = candidats(k, all);
      const etoiles = L.filter((o) => !o.r).length;
      const out = L.filter((o, i) => o.r < 44 || i < 2).slice(0, Math.max(max, Math.min(MAX, etoiles))).map((o) => o.c);
      /* rien de note, plus de plage : il reste toujours le prochain cours */
      if (!out.length && x.plan()) {
        const i = idees(k)[0];
        if (i) out.push(i);
      }
      const h = (c) => (c.start != null ? c.start : c.at ? c.at.start : 1e4);
      return out.sort((a, b) => h(a) - h(b));
    }
    /* idees sans plage a remplir : elles deviendraient une tache du jour */
    function idees(k, sauf) {
      if (!x.idees()) return [];
      const pris = (sauf || []).map((c) => low(c.title));
      return x.idees().choix(x.fromKey(k)).filter((i) => (i.kind === 'subj' || i.kind === 'exam') &&
        pris.indexOf(low(i.title)) < 0).map((i) => ({ id: 'i:' + i.title, idee: i, title: i.title,
        color: i.color || '#9aa4ff', start: null, end: null, done: false }));
    }

    /* ---------- Enregistrer le choix ---------- */
    /* fait : celle qu'on vient de cocher, et ce qu'elle est devenue (f) */
    function garde(k, P, fait, f) {
      const i = {};
      const top = [];
      occupe = true;
      try {
        P.forEach((c) => {
          const o = c === fait ? f : c.task ? { task: c.task } : c.idee ? { task: x.ajoute(k, c.idee) }
            : c.s.idea ? x.fillBlock(k, c.s, c.s.idea) : { id: c.id };
          if (c.hier) x.ramene(c.hier, c.task);
          if (o.task) top.push(o.task); else i[o.id] = 0;
        });
        /* on a choisi son plan : la petite tache de la reprise n'a plus lieu d'etre */
        x.tasksOn(x.fromKey(k)).filter((y) => petite(y) && !y.done).forEach((y) => x.jette(k, y));
        x.tasksOn(x.fromKey(k)).forEach((y) => { if (y.top && !y.struck) delete y.top; });
        top.forEach((y) => { y.top = true; });
        /* le resultat d'avant reste, et note() le met a jour : une journee deja
           reussie n'est pas annoncee deux fois */
        J.ecrire(k, Object.assign({}, J.lire(k), { ok: P.length ? 1 : 0, i: i, p: 1 }));
      } finally { occupe = false; }
      x.save();
    }
    /* cocher une importante proposee, ou lancer un Focus dessus, c'est dire
       oui aux propositions. avant(k) : avant de cocher ; apres() : cochee. */
    const avant = (k) => (k === x.todayKey() && !etat(k).ok && !x.reprise().on(k) ? propose(k) : null);
    function apres(P, id, f) {
      const k = x.todayKey();
      if (!P || etat(k).ok) return;
      const but = f.task ? f.task.id : f.id;
      const c = P.find((y) => y.id === id || y.id === but);
      if (c) garde(k, P, c, f);
    }
    function lance(title) {
      const k = x.todayKey();
      const P = avant(k);
      const la = (c) => low(c.title) === low(title) || (c.s && low(x.titreFocus(c.s, k)) === low(title));
      if (P && P.some(la)) garde(k, P);
    }

    /* appele a chaque enregistrement du planning : ou en est la journee.
       muet : rien ne vient d'etre coche ici (synchro, ouverture). Alors seules
       les importantes comptent : elles donnent la meme reponse partout. « Tout
       est fait » depend de ce que l'appareil propose ; deux appareils ouverts
       se corrigeraient l'un l'autre sans fin. */
    function note(muet) {
      if (occupe) return;
      const k = x.todayKey();
      const was = J.lire(k);
      const e = etat(k);
      if (!e.ok && (muet === true || (!e.w && !was))) return;
      const r = { n: e.n, f: e.f, w: e.w ? 1 : 0 };
      if (was && was.p) r.p = 1;
      if (e.ok) {
        r.ok = 1;
        r.i = {};
        e.L.forEach((c) => { r.i[c.id] = c.done ? 1 : 0; });
      }
      if (!change(was, r)) return;
      J.ecrire(k, r);
      if (r.w && !(was && was.w) && muet !== true) {
        setTimeout(() => document.dispatchEvent(new CustomEvent('justdo:jour', { detail: { k: k } })), 0);
      }
    }
    /* le planning vient d'ailleurs (autre appareil) ou d'etre ouvert */
    function suit() {
      note(true);
      const hier = x.dkey(x.addD(x.fromKey(x.todayKey()), -1));
      if ((J.lire(hier) || {}).ok) retro(hier);
    }
    const change = (a, b) => !a || a.n !== b.n || a.f !== b.f || a.w !== b.w || (a.ok || 0) !== (b.ok || 0) ||
      JSON.stringify(a.i || {}) !== JSON.stringify(b.i || {});

    /* un jour passe, coche apres coup. Une tache sans heure a change de jour
       depuis : elle garde la reponse qu'elle avait. */
    function retro(k) {
      if (k >= x.todayKey()) return;
      const was = J.lire(k);
      const all = choses(k);
      const d = all.filter((c) => c.done).length;
      let r = { n: all.length, f: d, w: all.length && d === all.length ? 1 : 0 };
      /* plus de 60 jours : on ne sait plus lesquelles comptaient, le resultat reste */
      if (was && was.ok && !was.i) return;
      if (was && was.ok) {
        const i = Object.assign({}, was.i);
        all.forEach((c) => { if (c.id in i) i[c.id] = c.done ? 1 : 0; });
        const ids = Object.keys(i);
        const f = ids.filter((id) => i[id]).length;
        r = { ok: 1, i: i, n: ids.length, f: f, w: ids.length && f === ids.length ? 1 : 0 };
      }
      if ((was || r.w) && change(was, r)) J.ecrire(k, r);
    }

    /* l'etoile d'une ligne. Rend faux s'il y en a deja trois. */
    function etoile(k, y) {
      if (y.top) { delete y.top; return true; }
      const e = etat(k);
      const n = e.ok ? e.L.length : x.tasksOn(x.fromKey(k)).filter((z) => z.top && !z.struck).length;
      if (n >= MAX) return false;
      y.top = true;
      const r = J.lire(k) || {};
      if (k === x.todayKey() && !(r.ok && r.p)) J.ecrire(k, Object.assign({ i: {} }, r, { ok: 1, p: 1 }));
      return true;
    }

    /* ---------- La carte ---------- */
    /* ce qu'elle montre n'est pas repete dans « Bonus » */
    const montre = (k, e, all) => (e.ok || e.w ? e.L : propose(k, all));
    function ids(k) {
      const all = choses(k);
      const m = {};
      montre(k, etat(k, all), all).forEach((c) => { m[c.id] = true; if (c.ref) m[c.ref] = true; });
      return m;
    }
    const faire = (c, k) => (c.task
      ? 'data-act="taskDone" data-k="' + (c.hier || k) + '" data-id="' + esc(c.id) + '"'
      : x.unitsOf(c.s).length > 1 ? 'data-act="jrTout" data-k="' + k + '" data-id="' + esc(c.id) + '"'
        : 'data-act="tick" data-k="' + k + '" data-u="' + esc(x.unitsOf(c.s)[0]) + '"') + ' aria-pressed="' + c.done + '"';
    const coche = (c, k) => '<button type="button" class="pl-chk" ' + faire(c, k) + ' aria-label="' +
      esc(t('Fait : ', 'Done: ') + c.title) + '">' + x.ico.check + '</button>';
    const ouvre = (c, k) => 'data-act="' + (c.task ? 'taskEdit' : 'slot') + '" data-k="' + (c.hier || k) + '" data-id="' +
      esc(c.id) + '"';
    /* le petit triangle : chaque tache pas encore faite peut se lancer */
    const focus = (c, k) => x.petitFocus(c.s ? x.titreFocus(c.s, k) : c.title, c.color,
      c.start != null && c.end > c.start ? c.end - c.start : 0, c.ref || '');

    /* le creneau du moment, ou la tache qu'il propose */
    const estLa = (c, cur) => !!cur && (cur.id === c.id || (!!cur.idea && !!cur.idea.ref && cur.idea.ref === c.ref));
    function quand(c, cur) {
      if (c.done) return t('faite', 'done');
      if (estLa(c, cur)) return t('maintenant', 'now');
      const nm = x.nowMin();
      const h = c.start != null ? c : c.at;
      if (h && h.end > nm) return x.hhmm(h.start) + ' – ' + x.hhmm(h.end);
      return c.start != null ? t('pas encore faite', 'not done yet')
        : c.task && c.task.late ? x.late(c.task.late) : t('quand tu veux', 'any time');
    }

    /* un arc par importante : le premier allume est le premier fait */
    function anneau(e, cur) {
      const la = !e.w && e.L.find((c) => !c.done && estLa(c, cur));
      const R = 52;
      const gap = e.n > 1 ? 21 : 0;
      const pt = (a) => (60 + R * Math.sin(a * Math.PI / 180)).toFixed(2) + ' ' + (60 - R * Math.cos(a * Math.PI / 180)).toFixed(2);
      let h = '';
      for (let i = 0; i < e.n; i++) {
        const a = 360 / e.n * i + gap / 2;
        const z = 360 / e.n * (i + 1) - gap / 2;
        const arc = (cls) => (e.n > 1 ? '<path d="M' + pt(a) + ' A' + R + ' ' + R + ' 0 ' + (z - a > 180 ? 1 : 0) +
          ' 1 ' + pt(z) + '" class="' + cls + '"/>' : '<circle cx="60" cy="60" r="' + R + '" class="' + cls + '"/>');
        h += arc('bg');
        if (i < e.f) h += arc('ok' + (neuve && i === e.f - 1 ? ' is-new' : ''));
        else if (i === e.f && la) h += arc('cur');
      }
      return '<div class="dj-ring"' + (la ? ' style="--c:' + la.color + '"' : '') + ' role="img" aria-label="' +
        t(e.f + ' sur ' + e.n + (e.n > 1 ? ' importantes faites' : ' importante faite'), e.f + ' of ' + e.n +
          ' important tasks done') + '"><svg class="arc" viewBox="0 0 120 120" aria-hidden="true">' + OR + h + '</svg>' +
        '<div class="dj-ring-n">' + (e.w ? svg(ETOILE) : '<b>' + e.f + '/' + e.n + '</b><small>' +
          t(e.f > 1 ? 'faites' : 'faite', 'done') + '</small>') + '</div></div>';
    }

    const ligne = (c, k, sous, go, cls) => '<li class="' + cls + '" style="--c:' + c.color + '">' +
      (c.idee ? '<span class="dj-imp-s">' + STAR + '</span>' : coche(c, k)) +
      (c.idee ? '<span class="dj-imp-m">' : '<button type="button" class="dj-imp-m" ' + ouvre(c, k) + '>') +
      '<b>' + esc(c.title) + '</b><small>' + esc(sous) + '</small>' + (c.idee ? '</span>' : '</button>') + go + '</li>';
    const lien = (act, lab) => '<button type="button" class="dj-lnk" data-act="' + act + '">' + lab + '</button>';

    /* cur : le creneau en cours ; offre : l'importante deja proposee a cote */
    function carte(k, cur, offre) {
      const all = choses(k);
      const e = etat(k, all);
      const go = (c) => (c.done || (offre && offre.id === c.id) || estLa(c, cur) ||
        (c.start != null && c.end > x.nowMin()) || !x.peutFocus(c) ? '' : focus(c, k));
      if (e.ok || e.w) {
        const left = e.n - e.f;
        const h = '<section class="dj-jour' + (e.w ? ' is-win' : '') + '"><div class="dj-jour-top"><h4 aria-live="polite">' +
          (e.w ? t('Journée réussie', 'You won the day') : e.f ? t('Encore ' + left + ' pour réussir ta journée',
            left + ' more to win the day') : t(left + ' à faire pour réussir ta journée', left + ' to do to win the day')) +
          '</h4>' + (e.w ? '' : lien('jrChoix', t('Changer', 'Change'))) + '</div><div class="dj-jour-in">' +
          anneau(e.ok ? e : Object.assign({}, e, { n: e.L.length, f: e.L.length }), cur) + '<ul class="dj-imp">' +
          e.L.map((c) => ligne(c, k, quand(c, cur), go(c), c.done ? 'is-done' : estLa(c, cur) ? 'is-now' : '')).join('') +
          '</ul></div></section>';
        neuve = false;
        return h;
      }
      if (!combien(k)) return '';
      const P = propose(k, all);
      if (!P.length) {
        return '<section class="dj-jour is-ask"><div class="dj-jour-top"><h4>' + t('Qu\'est-ce qui compte aujourd\'hui ?',
          'What matters today?') + '</h4></div><p class="dj-but">' + t('Note 1 à 3 choses. Fais-les, et ta journée est réussie.',
          'Write down 1 to 3 things. Do them and you win the day.') + '</p><div class="dj-acts">' +
          '<button type="button" class="dj-yes" data-act="jrAjout">' + x.ico.plus + '<span>' + t('Ajouter une tâche', 'Add a task') +
          '</span></button></div></section>';
      }
      const s = P.length > 1;
      return '<section class="dj-jour is-ask"><div class="dj-jour-top"><h4>' + STAR + '<span>' +
        t(s ? 'Tes ' + P.length + ' importantes du jour' : 'Ta tâche importante du jour',
          s ? 'Your top ' + P.length + ' today' : 'Your top task today') + '</span></h4></div><p class="dj-but">' +
        t(s ? 'Fais-les, et ta journée est réussie.' : 'Fais-la, et ta journée est réussie.',
          s ? 'Do them and you win the day.' : 'Do it and you win the day.') + '</p><ul class="dj-imp">' +
        P.map((c) => ligne(c, k, pourquoi(c, k), go(c), '')).join('') + '</ul><div class="dj-acts">' +
        '<button type="button" class="dj-yes" data-act="jrOui">' + t('Ça me va', 'Sounds good') + '</button>' +
        '<button type="button" class="dj-chg" data-act="jrChoix">' + t('Changer', 'Change') + '</button></div></section>';
    }

    /* un jour passe : ce que la journee a donne, en une ligne */
    function bilan(k) {
      const r = J.lire(k);
      if (!r || k >= x.todayKey() || !(r.w || r.ok)) return '';
      return '<p class="dj-bilan' + (r.w ? ' is-win' : '') + '">' + STAR + '<span>' + (r.w ? t('Journée réussie', 'You won this day')
        : t(r.f + (r.f > 1 ? ' importantes faites sur ' : ' importante faite sur ') + r.n,
          r.f + ' of ' + r.n + ' important tasks done')) + '</span></p>';
    }

    /* du temps libre, et une importante sans heure (ou dont l'heure est
       passee) : c'est le moment */
    function offre(k) {
      const e = etat(k);
      if (!e.ok || e.w) return null;
      const nm = x.nowMin();
      return e.L.find((c) => !c.done && (c.start == null || c.end <= nm)) || null;
    }

    /* vue Liste, sans etoile : par ou commencer, d'un toucher */
    const invite = () => '<div class="pl-lhint">' + STAR + '<span>' + t('Par où commencer ? Touche l\'étoile des 3 plus importantes.',
      'Where to start? Tap the star on the 3 that matter most.') + '</span><button type="button" class="dj-chg" data-act="jrOui">' +
      t('Choisir pour moi', 'Pick for me') + '</button></div>';

    /* la ligne de la vue Liste, sous « Les 3 importantes » */
    function but(k) {
      const e = etat(k);
      if (!e.ok) return '';
      const n = e.n - e.f;
      return '<p class="dj-but' + (e.w ? ' is-win' : '') + '" aria-live="polite">' + (e.w ? t('Journée réussie. Le reste est du bonus.',
        'You won the day. The rest is a bonus.') : e.f ? t('Encore ' + n + ' pour réussir ta journée.', n + ' more to win the day.')
        : t(n > 1 ? 'Fais-les, et ta journée est réussie.' : 'Fais-la, et ta journée est réussie.',
          n > 1 ? 'Do them and you win the day.' : 'Do it and you win the day.')) + '</p>';
    }

    /* ---------- Choisir soi-meme ---------- */
    function choisir(k) {
      const all = choses(k);
      const e = etat(k, all);
      const P = e.ok ? e.L : propose(k, all);
      const sel = P.slice();
      const la = (c) => P.some((y) => y.id === c.id);
      const nm = x.nowMin();
      let touche = false;
      const L = P.concat(all.concat(restes(k, all)).filter((c) => !la(c) && !c.done && !c.vide && !petite(c.task) && (c.task || c.end > nm)));
      idees(k, L).slice(0, 4).forEach((i) => L.push(i));
      const ligneC = (c, i) => '<li><button type="button" data-i="' + i + '" aria-pressed="' + (sel.indexOf(c) >= 0) + '">' +
        svg(ETOILE) + '<span><b>' + esc(c.title) + '</b><small>' + esc([c.start != null ? x.hhmm(c.start) : '', c.done
          ? t('faite', 'done') : c.neuf ? t('nouvelle', 'new') : raison(c, k)].filter(Boolean).join(' · ') ||
          t('à faire aujourd\'hui', 'to do today')) + '</small></span></button></li>';
      const dedans = () => '<div class="dlg-head"><h3>' + t('Tes importantes du jour', 'Your top tasks today') + '</h3><span class="dj-n">' +
        sel.length + '/' + MAX + '</span></div><p class="dj-dlg-p">' + t('Quand elles sont faites, ta journée est réussie. Le reste est du bonus.',
        'Once they are done, you win the day. The rest is a bonus.') + '</p><ul class="dj-pick">' + L.map(ligneC).join('') + '</ul>' +
        '<div class="dj-new"><input class="pl-input pl-grow" name="neuf" maxlength="80" enterkeyhint="done" autocomplete="off" placeholder="' +
        t('Autre chose…', 'Something else…') + '" aria-label="' + t('Ajouter une autre tâche importante', 'Add another important task') +
        '"><button type="button" class="pl-btn" data-plus aria-label="' + t('Ajouter', 'Add') + '">' + x.ico.plus + '</button></div>' +
        '<div class="dlg-actions"><span class="sp"></span><button type="submit" class="primary">' + t('C\'est bon', 'Done') + '</button></div>';
      x.openDlg(dedans(), (dlg) => {
        dlg.classList.add('dj-dlg');
        const f = dlg.querySelector('form');
        const paint = (i) => {
          const v = f.elements.neuf.value;
          const y = f.scrollTop;
          f.innerHTML = dedans();
          f.elements.neuf.value = v;
          f.scrollTop = y;
          const b = i == null ? f.elements.neuf : f.querySelector('[data-i="' + i + '"]');
          if (b) b.focus({ preventScroll: true });
        };
        const plein = () => x.toast(t('3 au maximum : retire d\'abord une étoile.', '3 at most: remove a star first.'));
        const ajoute = () => {
          const v = f.elements.neuf.value.trim().slice(0, 80);
          if (!v) { f.elements.neuf.focus(); return; }
          if (sel.length >= MAX) { plein(); return; }
          const c = { id: 'n:' + L.length, neuf: true, idee: { kind: 'task', title: v }, title: v, color: '#9aa4ff', start: null, done: false };
          L.push(c);
          sel.push(c);
          touche = true;
          f.elements.neuf.value = '';
          paint(null);
        };
        f.addEventListener('click', (ev) => {
          if (ev.target.closest('[data-plus]')) { ajoute(); return; }
          const b = ev.target.closest('[data-i]');
          if (!b) return;
          const c = L[+b.dataset.i];
          const i = sel.indexOf(c);
          if (i >= 0) sel.splice(i, 1);
          else if (sel.length >= MAX) { plein(); return; } else sel.push(c);
          touche = true;
          x.vib(6);
          paint(+b.dataset.i);
        });
        f.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' && ev.target.name === 'neuf') { ev.preventDefault(); ajoute(); }
        });
        f.addEventListener('submit', () => { touche = touche || !e.ok; });
        /* fermer autrement garde ce qu'on a change : rien a perdre */
        dlg.addEventListener('close', () => {
          if (!touche || k !== x.todayKey() || (!e.ok && !sel.length)) return;
          garde(k, sel);
          x.render();
        });
      });
    }

    /* ---------- Une seule chose par jour (mode minimal, minimal.js) ----------
       Une importante choisie et pas encore faite ; sinon, ce qui presse le
       plus. Rien n'est enregistre tant qu'on ne l'a pas lancee, cochee ou
       ecrite : elle devient alors l'importante du jour, la seule. */
    const pasFaite = (L) => L.find((c) => !c.done) || L[L.length - 1] || null;
    function laChose(k) {
      const e = etat(k);
      return e.ok || e.w ? pasFaite(e.L) : premiere(k);
    }
    const sert = (c, k) => ({ id: c.id, title: c.title, color: c.color, done: !!c.done, ref: c.ref || '',
      focus: c.s ? x.titreFocus(c.s, k) : c.title,
      why: raison(c, k) || (c.start != null ? t('à ', 'at ') + x.hhmm(c.start) : '') });
    const seule = {
      lit: (k) => {
        const e = etat(k);
        const c = laChose(k);
        return { w: !!e.w, n: e.ok ? e.n : 1, f: e.ok ? e.f : 0, c: c ? sert(c, k) : null };
      },
      accepte: (k) => {
        const c = etat(k).ok ? null : laChose(k);
        if (c) garde(k, [c]);
      },
      prend: (k, c) => garde(k, [c]),
      ecrit: (k, titre) => garde(k, [{ idee: { kind: 'task', title: titre }, title: titre }]),
      coche: (k, on) => {
        if (on) seule.accepte(k);
        const c = laChose(k);
        if (c && !!c.done !== on) x.cocher(c, k, on);
      },
      /* pour en changer : ce qui presse ensuite (c : a rendre a prend) */
      autres: (k) => {
        const la = laChose(k);
        const vus = la ? [low(la.title)] : [];
        return candidats(k, choses(k)).map((o) => o.c).concat(x.plan() ? idees(k) : []).filter((c) => {
          const n = low(c.title);
          if (!x.peutFocus(c) || vus.indexOf(n) >= 0) return false;
          vus.push(n);
          return true;
        }).slice(0, 4).map((c) => Object.assign(sert(c, k), { c: c }));
      }
    };

    /* ---------- Le bouton « Plus » ---------- */
    function plus(items) {
      return '<div class="dj-plus"><button type="button" class="dj-more" data-act="jrPlus" aria-expanded="false" aria-controls="dj-menu" ' +
        'aria-label="' + t('Plus d\'options', 'More options') + '">' + DOTS + '<span>' + t('Plus', 'More') + '</span></button>' +
        '<div class="dj-menu" id="dj-menu" hidden>' + items.map((o) => '<button type="button" class="' + (o.cls || '') + '" data-act="' +
        o.act + '"' + (o.extra || '') + '>' + o.ico + '<span>' + o.lab + '</span>' + (o.note ? '<small>' + o.note + '</small>' : '') +
        '</button>').join('') + '</div></div>';
    }
    function menu(ouvert, rendre) {
      const r = x.root();
      const m = r && r.querySelector('.dj-menu');
      if (!m || m.hidden === !ouvert) return;
      const b = r.querySelector('.dj-more');
      m.hidden = !ouvert;
      b.setAttribute('aria-expanded', ouvert);
      if (ouvert) m.querySelector('button').focus({ preventScroll: true });
      else if (rendre) b.focus({ preventScroll: true });
    }
    document.addEventListener('click', (ev) => {
      if (!ev.target.closest || !ev.target.closest('.dj-more')) menu(false);
    });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') menu(false, true); });

    /* la journee vient d'etre gagnee plus bas dans la page : on remonte voir */
    document.addEventListener('justdo:jour', () => {
      const r = x.root();
      const c = r && !r.classList.contains('hidden') && r.querySelector('.dj-jour.is-win');
      if (c && c.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: x.calm() ? 'auto' : 'smooth' });
    });

    /* ---------- Les boutons ---------- */
    function act(a) {
      const k = x.todayKey();
      if (a === 'jrPlus') menu(x.root().querySelector('.dj-menu').hidden, true);
      else if (a === 'jrOui') {
        garde(k, propose(k));
        x.vib(10);
        x.render();
      } else if (a === 'jrChoix') choisir(k);
      else if (a === 'jrAjout') {
        const q = x.root().querySelector('.pl-quick input');
        if (q) { q.scrollIntoView({ block: 'center', behavior: x.calm() ? 'auto' : 'smooth' }); q.focus({ preventScroll: true }); }
      }
    }

    return { carte: carte, ids: ids, bilan: bilan, but: but, invite: invite, offre: offre, faire: faire, etat: etat, estTop: estTop,
      note: note, retro: retro, suit: suit, avant: avant, apres: apres, lance: lance, etoile: etoile, plus: plus,
      premiere: premiere, partout: partout, pourquoi: pourquoi, or: OR, dessin: svg(ETOILE), seule: seule,
      act: act, star: STAR, neuve: (on) => { neuve = on; } };
  }

  window.JustDoJour = { create: create, MAX: MAX };
})();
