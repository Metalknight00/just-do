/* ==========================================================================
   Just do - examen.js (v1.10.0) : « J'ai un examen »
   On donne la matiere et la date ; l'app place les seances de revision dans
   les vrais trous du planning, espacees, avec quoi faire a chaque fois.
   Une seance ratee est replacee toute seule avant l'examen.

   Donnees (dans le planning, planning.js) :
   - D.exams = [{ id, kind, subj, date, chap: [], m, n, steps: [{ k, c }],
     at, res? }]
   - les seances sont des taches normales de D.agenda, reconnues a leur
     identifiant : « xs.<examen>.<numero d'etape>.<hasard> ». La synchro et
     les anciennes versions de l'app les gardent donc telles quelles.
   ========================================================================== */
(function () {
  'use strict';

  const P = window.JustDoPlan && window.JustDoPlan.core;
  if (!P) return;
  const { t, esc, dkey, fromKey, addD, day0, todayKey, nowMin, toMin, toHHMM, uid } = P;

  /* ---------- Les examens ---------- */
  const all = () => P.D.exams || (P.D.exams = []);
  const get = (id) => all().find((x) => x.id === id) || null;
  const daysTo = (k) => Math.round((fromKey(k) - day0()) / 864e5);
  const upcoming = () => all().filter((x) => x.date >= todayKey())
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.at - b.at));

  const KINDS = () => [['controle', t('Contrôle', 'Test')], ['partiel', t('Partiel', 'Final')],
    ['oral', t('Oral', 'Oral')], ['concours', t('Bac, concours', 'Big exam')]];
  /* sur combien de jours on etale, et combien de seances au depart */
  const SPAN = { controle: 12, partiel: 28, oral: 21, concours: 90 };
  const BASE = { controle: 4, partiel: 6, oral: 5, concours: 12 };
  const MAX_N = 24;

  /* « Maths » -> « maths », mais « SVT » reste « SVT » */
  const low = (s) => (/^[A-ZÀ-Ý0-9]{2,6}(\s|$)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
  const up = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function nameOf(x) {
    const s = String(x.subj || '').trim();
    const en = P.isEN();
    if (en) {
      if (/\b(exams?|test|finals?|oral|quiz)\b/i.test(s)) return up(s);
      const w = { controle: 'test', partiel: 'final', oral: 'oral', concours: 'exam' }[x.kind];
      return s ? up(s) + ' ' + w : up(w);
    }
    if (/^(bac|brevet|concours|grand oral|partiels?|contr[ôo]les?|examens?|[ée]preuves?)(\s|$)/i.test(s)) {
      return up(s);
    }
    const w = { controle: 'Contrôle', partiel: 'Partiel', oral: 'Oral', concours: 'Épreuve' }[x.kind];
    if (!s) return w === 'Épreuve' ? 'Examen' : w;
    const l = low(s);
    return w + (/^[aeiouyàâéèêëîïôûhœ]/i.test(l) ? ' d\'' : ' de ') + l;
  }
  /* « Contrôle de maths » -> « ton contrôle de maths » */
  const inText = (x) => { const n = nameOf(x); return P.isEN() ? n : low(n); };
  /* « Alors, cet oral d'anglais ? » */
  const thisOne = (x) => {
    const n = inText(x);
    return (/^[ée]preuve/i.test(n) ? 'cette ' : /^[aeiouéèê]/i.test(n) ? 'cet ' : 'ce ') + n;
  };
  const when = (k) => {
    const n = daysTo(k);
    return n === 0 ? t("aujourd'hui", 'today') : n === 1 ? t('demain', 'tomorrow')
      : n > 1 ? t('dans ' + n + ' jours', 'in ' + n + ' days')
        : n === -1 ? t('hier', 'yesterday') : t('il y a ' + -n + ' jours', -n + ' days ago');
  };
  const badge = (k) => {
    const n = daysTo(k);
    return n === 0 ? t('Jour J', 'Today') : n === 1 ? t('Demain', 'Tomorrow')
      : P.isEN() ? n + ' days' : 'J-' + n;
  };

  /* ---------- Quoi faire a chaque seance ----------
     D'abord sortir le cours de sa tete, puis des exercices, puis un sujet
     en entier, et la veille seulement ses erreurs. */
  const LAB = (kind, k) => (kind === 'oral' ? {
    mem: t('à voix haute, sans notes', 'out loud, no notes'),
    exo: t('répondre aux questions pièges', 'answer the tricky questions'),
    sujet: t('passer l\'oral en entier', 'run the whole oral'),
    err: t('les passages qui accrochent', 'the parts that trip you up')
  } : {
    mem: t('refaire le cours de mémoire', 'rewrite the lesson from memory'),
    exo: t('exercices, cours fermé', 'exercises, notes closed'),
    sujet: t('un sujet en temps réel', 'a full paper, timed'),
    err: t('relire tes erreurs', 'go over your mistakes')
  })[k];
  const HOW = (kind, k) => (kind === 'oral' ? {
    mem: t('Debout, notes retournées. Quand tu bloques, regarde, puis recommence la phrase.',
      'Stand up, notes face down. When you get stuck, look, then say the sentence again.'),
    exo: t('Écris 5 questions qu\'on pourrait te poser. Réponds à voix haute, en 1 minute chacune.',
      'Write 5 questions they could ask. Answer out loud, 1 minute each.'),
    sujet: t('Devant quelqu\'un, ou ton téléphone qui filme. Chrono lancé, sans t\'arrêter.',
      'In front of someone, or your phone filming. Timer on, no stopping.'),
    err: t('Juste le début, la fin et les passages ratés. Puis tu poses tout.',
      'Just the opening, the ending and the parts you missed. Then put it all away.')
  } : {
    mem: t('Ferme le cours et écris tout ce dont tu te souviens. Ensuite seulement, ouvre-le et note ce qui manque.',
      'Close your notes and write down everything you remember. Only then open them and note what is missing.'),
    exo: t('Bloqué plus de 5 minutes ? Regarde la correction, ferme-la, refais l\'exercice.',
      'Stuck for more than 5 minutes? Look at the answer, close it, do the exercise again.'),
    sujet: t('Un ancien sujet, le chrono, ton téléphone dans une autre pièce. Corrige-toi juste après.',
      'A past paper, a timer, your phone in another room. Mark it right after.'),
    err: t('Seulement ce que tu as raté ces derniers jours. Rien de nouveau ce soir, et couche-toi à l\'heure.',
      'Only what you got wrong these last days. Nothing new tonight, and go to bed on time.')
  })[k];

  function stepsOf(kind, chap, n) {
    if (n <= 1) return [{ k: 'mem', c: chap.slice(0, 3).join(', ') }];
    const err = n >= 3 ? 1 : 0;
    const suj = n >= 12 ? 3 : n >= 8 ? 2 : n >= 4 ? 1 : 0;
    const rest = n - err - suj;
    const learn = Math.max(1, Math.ceil(rest / 2));
    /* plus de chapitres que de seances : on les regroupe */
    const group = (i, of) => {
      if (!chap.length) return '';
      if (chap.length <= of) return chap[i % chap.length];
      return chap.filter((_, j) => Math.floor(j * of / chap.length) === i % of).join(', ');
    };
    const out = [];
    for (let i = 0; i < rest; i++) {
      out.push(i < learn ? { k: 'mem', c: group(i, learn) }
        : { k: 'exo', c: group(i - learn, Math.max(1, rest - learn)) });
    }
    for (let i = 0; i < suj; i++) out.push({ k: 'sujet', c: '' });
    if (err) out.push({ k: 'err', c: '' });
    return out;
  }
  const titleOf = (x, i) => ((x.subj ? up(String(x.subj)) : nameOf(x)) + t(' : ', ': ') +
    LAB(x.kind, (x.steps[i] || { k: 'mem' }).k)).slice(0, 80);
  const lenOf = (x, i) => ((x.steps[i] || {}).k === 'err' ? Math.min(x.m, 30) : x.m);

  /* ---------- Les seances ---------- */
  const parse = (id) => {
    const p = String(id || '').split('.');
    return p[0] === 'xs' && p.length === 4 ? { ex: p[1], i: Number(p[2]) || 0 } : null;
  };
  function sessions(exId) {
    const pre = 'xs.' + exId + '.';
    const out = [];
    Object.keys(P.D.agenda).forEach((k) => {
      P.D.agenda[k].forEach((x) => {
        if (String(x.id).indexOf(pre) === 0 && !x.struck) out.push({ k: k, x: x, i: parse(x.id).i });
      });
    });
    return out.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1
      : (a.x.start == null ? 1e4 : a.x.start) - (b.x.start == null ? 1e4 : b.x.start)));
  }
  function removeTask(s) {
    const l = P.D.agenda[s.k] || [];
    const i = l.indexOf(s.x);
    if (i >= 0) l.splice(i, 1);
    if (!l.length) delete P.D.agenda[s.k];
  }

  /* ---------- Trouver la bonne place ----------
     1. dans une « plage de concentration » deja prevue ;
     2. sinon dans un trou, plutot apres les cours (le matin sans cours). */
  function findTime(date, m, extra, skip, eve) {
    if (P.D.mode === 'list' || !P.hasRoutine()) return null;
    const k = dkey(date);
    const cfg = P.D.config;
    const raw = P.slotsOn(date, true);
    const wake = toMin(cfg.wake) + 30;
    let bed = toMin(cfg.sleep);
    if (bed <= wake) bed = 1440;
    const from = k === todayKey() ? Math.max(wake, Math.ceil((nowMin() + 10) / 5) * 5) : wake;
    const to = Math.min(bed - 45, 1425);
    const busy = [];
    raw.forEach((s) => { if (!P.isAuto(s)) busy.push([s.start, s.end]); });
    (P.D.agenda[k] || []).forEach((x) => {
      if (x.start != null && !x.struck && !(skip && !x.done && skip(x))) busy.push([x.start, P.taskEnd(x)]);
    });
    (extra || []).forEach((e) => { if (e.k === k && e.start != null) busy.push([e.start, e.end]); });
    busy.sort((a, b) => a[0] - b[0]);
    const free = [];
    let p = from;
    busy.forEach((b) => {
      if (b[0] > p) free.push([p, b[0]]);
      p = Math.max(p, b[1]);
    });
    if (p < to) free.push([p, to]);
    const cls = raw.filter((s) => s.type === 'school');
    const first = cls.length ? cls[0].start : 0;
    const last = cls.reduce((n, s) => Math.max(n, s.end), 0);
    /* la veille, on relit en fin de journee ; sinon apres les cours */
    const pref = eve ? 1080 : cls.length ? Math.max(1020, last + 30) : 600;
    const blocks = raw.filter(P.isAuto);
    let best = null;
    const test = (s, plus) => {
      const c = plus + Math.abs(s - pref) / 90 + (cls.length && s < first ? 3 : 0) + (s >= 1260 ? 1.5 : 0);
      if (!best || c < best.c) best = { c: c, start: s, end: s + m };
    };
    free.forEach((f) => {
      const e = Math.min(f[1], to);
      if (e - f[0] < m) return;
      blocks.forEach((b) => {
        const s = Math.max(f[0], b.start);
        if (s + m <= Math.min(e, b.end)) test(s, 0);
      });
      const soft = f[0] === from ? f[0] : Math.min(f[0] + 10, e - m);
      test(soft, 0.8);
      const near = Math.ceil(Math.max(soft, Math.min(pref, e - m)) / 5) * 5;
      if (near + m <= e) test(near, 0.8);
    });
    return best ? { start: best.start, end: best.end } : null;
  }

  /* jours disponibles, d'aujourd'hui a la veille */
  function daysFor(x) {
    const out = [];
    const end = x.date;
    const bed = toMin(P.D.config.sleep);
    const late = nowMin() + x.m + 20 > (bed > 720 ? bed : 1440);
    for (let d = addD(day0(), late && x.date > todayKey() ? 1 : 0), n = 0;
      dkey(d) < end && n < 400; d = addD(d, 1), n++) out.push(d);
    if (!out.length) return [day0()];
    const span = SPAN[x.kind] || 14;
    return out.length > span ? out.slice(out.length - span) : out;
  }
  const loadOf = (k, skip, extra) => (P.D.agenda[k] || []).filter((y) => parse(y.id) && !y.done &&
    !y.struck && !(skip && skip(y))).length + (extra || []).filter((e) => e.k === k).length;

  /* etapes from..n-1 reparties du premier jour a la veille */
  function place(x, from) {
    const D = daysFor(x);
    const L = D.length;
    const N = Math.min(x.steps.length - from, L * 2);
    const skip = (y) => { const p = parse(y.id); return !!p && p.ex === x.id; };
    const out = [];
    let prev = -1;
    /* trop peu de jours : on garde le debut (apprendre) et la fin */
    const idx = [];
    for (let i = 0; i < N; i++) idx.push(from + i);
    const drop = x.steps.length - from - N;
    if (drop > 0 && N > 1) idx[N - 1] = x.steps.length - 1;
    for (let i = 0; i < N; i++) {
      const m = lenOf(x, idx[i]);
      const goal = N === 1 ? 0 : i * (L - 1) / (N - 1);
      const lo = Math.max(0, N <= L ? prev + 1 : prev);
      const hi = Math.max(lo, N <= L ? L - (N - i) : L - 1);
      let best = null;
      for (let j = Math.max(lo, Math.floor(goal) - 3); j <= Math.min(hi, Math.ceil(goal) + 3) || j === lo; j++) {
        const tm = findTime(D[j], m, out, skip, x.steps[idx[i]].k === 'err');
        const c = Math.abs(j - goal) * (i === N - 1 && N > 1 ? 3 : 1) + loadOf(dkey(D[j]), skip, out) * 0.8 +
          (tm || P.D.mode === 'list' || !P.hasRoutine() ? 0 : 1.2) + (j === prev ? 1.5 : 0);
        if (!best || c < best.c) best = { c: c, j: j, tm: tm };
        if (j > hi) break;
      }
      prev = best.j;
      out.push({ k: dkey(D[best.j]), i: idx[i], start: best.tm ? best.tm.start : null,
        end: best.tm ? best.tm.end : null });
    }
    return out;
  }

  function put(x, list) {
    list.forEach((s) => {
      (P.D.agenda[s.k] || (P.D.agenda[s.k] = [])).push({
        id: 'xs.' + x.id + '.' + s.i + '.' + uid('r').slice(2, 6), title: titleOf(x, s.i),
        start: s.start, end: s.end, cat: 'prod', done: false, struck: false
      });
    });
  }

  /* ---------- Rattrapage ----------
     Au lancement : une seance d'un jour passe, pas faite, est replacee au
     plus tot avant l'examen. Apres l'examen, celles qui restent partent. */
  function catchUp() {
    const tk = todayKey();
    const moved = [];
    let changed = false;
    all().forEach((x) => {
      if (x.date <= tk) {
        /* jour J ou apres : plus rien a rattraper, on n'en parle pas */
        sessions(x.id).filter((s) => !s.x.done && (x.date === tk ? s.k < tk
          : s.k >= x.date || s.x.start == null)).forEach((s) => {
          removeTask(s);
          P.D.deleted[s.x.id] = Date.now();
          changed = true;
        });
        return;
      }
      const miss = sessions(x.id).filter((s) => !s.x.done && s.k < tk);
      if (!miss.length) return;
      const D = daysFor(Object.assign({}, x, { kind: 'concours' }));
      miss.forEach((s) => {
        removeTask(s);
        const m = lenOf(x, s.i);
        let best = null;
        for (let j = 0; j < Math.min(D.length, 6); j++) {
          const k = dkey(D[j]);
          const tm = findTime(D[j], m);
          const c = j * 0.7 + loadOf(k) * 1.4 + (tm || P.D.mode === 'list' ? 0 : 1.2);
          if (!best || c < best.c) best = { c: c, k: k, tm: tm };
        }
        s.x.start = best.tm ? best.tm.start : null;
        s.x.end = best.tm ? best.tm.end : null;
        (P.D.agenda[best.k] || (P.D.agenda[best.k] = [])).push(s.x);
        moved.push({ x: x, k: best.k, s: s.x });
        changed = true;
      });
    });
    if (changed) P.saveQuiet();
    return moved;
  }
  const dayWord = (k) => (k === todayKey() ? t("aujourd'hui", 'today')
    : k === dkey(addD(day0(), 1)) ? t('demain', 'tomorrow')
      : daysTo(k) > 6 ? t('le ', 'on ') + fromKey(k).toLocaleDateString(P.isEN() ? 'en-GB' : 'fr-FR',
        { day: 'numeric', month: 'long' })
      : fromKey(k).toLocaleDateString(P.isEN() ? 'en-GB' : 'fr-FR', { weekday: 'long' }));
  const slotWord = (k, start) => dayWord(k) + (start != null ? t(' à ', ' at ') + toHHMM(start) : '');

  /* ---------- « contrôle de maths vendredi » ----------
     Reconnu dans la ligne d'ajout. « Réviser le contrôle… » est une tache,
     pas un examen. */
  const W = [[/^(?:contr[ôo]le|ds|interro(?:gation)?|[ée]val(?:uation)?|test|quiz)$/i, 'controle'],
    [/^(?:partiels?|midterms?|finals?)$/i, 'partiel'], [/^(?:oral|colle|kh[ôo]lle)$/i, 'oral'],
    [/^(?:examens?|exams?|bac|brevet|concours)$/i, 'concours']];
  const kindOf = (w) => (W.find((x) => x[0].test(w)) || [])[1] || null;
  function fromText(title) {
    const s = String(title || '').trim();
    const words = s.split(/\s+/);
    let n = 0;
    while (n < 2 && /^(mon|ma|le|un|une|gros|petit|grand|my|the|a|an|big)$/i.test(words[n] || '')) n++;
    let kind = kindOf(words[n] || '');
    let rest = kind ? words.slice(n + 1).join(' ').replace(/^(?:de |d['’]|du |des |en |of |in )/i, '') : '';
    if (!kind && words.length >= 2 && words.length <= 5) {
      /* « maths test », « SVT contrôle » */
      kind = kindOf(words[words.length - 1]);
      rest = words.slice(0, -1).join(' ');
      if (/^(r[ée]viser|revoir|faire|pr[ée]parer|apprendre|rendre|relire|corriger|finir|passer|revise|study|prepare|do|take|finish|review|mark)$/i.test(words[0])) kind = null;
    }
    if (!kind || rest.length > 40) return null;
    if (/^(bac|brevet|concours)$/i.test(words[n] || '')) rest = words.slice(n).join(' ');
    return { kind: kind, subj: up(rest) };
  }

  /* matieres de l'emploi du temps, les plus frequentes d'abord */
  function subjects() {
    const n = {};
    ((P.D.timetable && P.D.timetable.classes) || []).forEach((c) => {
      const s = String(c.subject || '').trim();
      if (s && !/^(cours|class|classe|lesson)$/i.test(s)) n[s] = (n[s] || 0) + 1;
    });
    return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 10);
  }

  /* ---------- Fenetre : preparer un examen ----------
     o = valeurs de depart ; o.id = modifier ; o.plain = « juste le noter » ;
     o.done = appele une fois enregistre */
  function form(o) {
    o = o || {};
    const cur = o.id ? get(o.id) : null;
    const x = Object.assign({ id: uid('e').replace(/_/g, ''), kind: 'controle', subj: '',
      date: dkey(addD(day0(), 7)), chap: [], m: 45, n: 0, steps: [], at: Date.now() },
    cur ? JSON.parse(JSON.stringify(cur)) : { kind: o.kind || 'controle', subj: o.subj || '',
      date: o.date && o.date >= todayKey() ? o.date : dkey(addD(day0(), 7)) });
    const doneN = cur ? sessions(cur.id).filter((s) => s.x.done).length : 0;
    let touched = !!cur;
    const radio = (name, list, v) => list.map((k) => '<label class="pl-cat"><input type="radio" name="' +
      name + '" value="' + k[0] + '"' + (String(k[0]) === String(v) ? ' checked' : '') + '><span>' +
      esc(k[1]) + '</span></label>').join('');
    const subs = subjects();
    P.openDlg('<div class="dlg-head"><h3>' + (cur ? t('Modifier l\'examen', 'Edit exam')
      : t('J\'ai un examen', 'I have an exam')) + '</h3></div>' +
      '<div class="ex-kinds">' + radio('kind', KINDS(), x.kind) + '</div>' +
      '<label class="pl-flab" for="ex-subj">' + t('Matière', 'Subject') + '</label>' +
      '<input class="pl-input pl-wide" id="ex-subj" name="subj" maxlength="40" autocomplete="off" ' +
      'enterkeyhint="done" value="' + esc(x.subj) + '" placeholder="' +
      t('Ex. : maths, droit civil…', 'E.g. maths, civil law…') + '">' +
      (subs.length ? '<div class="ex-subs">' + subs.map((s) => '<button type="button" class="pl-pill" ' +
        'data-subj="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>' : '') +
      '<label class="pl-flab" for="ex-date">' + t('Quel jour ?', 'Which day?') + '</label>' +
      '<input class="pl-input pl-wide" type="date" id="ex-date" name="date" required min="' + todayKey() +
      '" value="' + x.date + '">' +
      '<label class="pl-flab" for="ex-chap">' + t('Ce qui peut tomber (facultatif)',
        'What it covers (optional)') + '</label>' +
      '<textarea class="pl-input pl-wide" id="ex-chap" name="chap" rows="2" placeholder="' +
      t('Un chapitre par ligne', 'One topic per line') + '">' + esc(x.chap.join('\n')) + '</textarea>' +
      '<div class="ex-row"><span>' + t('Séances', 'Sessions') + '</span>' +
      '<div class="ex-step"><button type="button" data-n="-1" aria-label="' + t('Une de moins',
        'One less') + '">−</button><b class="ex-n"></b><button type="button" data-n="1" aria-label="' +
      t('Une de plus', 'One more') + '">+</button></div></div>' +
      '<div class="ex-row"><span>' + t('Durée', 'Length') + '</span><div class="ex-kinds">' +
      radio('m', [[25, '25 min'], [45, '45 min'], [60, '1 h']], x.m) + '</div></div>' +
      '<div class="ex-prev"></div>' +
      '<div class="dlg-actions pl-dlg-acts">' + (o.plain ? '<button type="button" class="ghost" data-x="plain">' +
        t('Juste le noter', 'Just note it') + '</button>' : '') + '<span class="sp"></span>' +
      '<button type="button" class="ghost" data-x="cancel">' + t('Annuler', 'Cancel') + '</button>' +
      '<button type="submit" class="primary ex-save">' + (cur ? t('Enregistrer', 'Save')
        : P.D.mode === 'list' || !P.hasRoutine() ? t('Mettre dans ma liste', 'Add to my list')
          : t('Mettre dans mon planning', 'Add to my plan')) + '</button></div>', (dlg) => {
      dlg.classList.add('ex-dlg');
      const f = dlg.querySelector('form');
      const E = f.elements;
      let list = [];
      const read = () => {
        x.kind = E.kind.value;
        x.subj = E.subj.value.trim().replace(/\s+/g, ' ');
        if (/^\d{4}-\d{2}-\d{2}$/.test(E.date.value) && E.date.value >= todayKey()) x.date = E.date.value;
        x.chap = E.chap.value.split('\n').map((s) => s.trim().slice(0, 60)).filter(Boolean).slice(0, 20);
        x.m = Number(E.m.value) || 45;
      };
      const max = () => Math.max(1, Math.min(MAX_N, daysFor(x).length * 2 + doneN));
      const paint = () => {
        read();
        if (!touched) x.n = Math.max(BASE[x.kind], Math.min(x.chap.length + 2, BASE[x.kind] * 2));
        /* une seance par jour au depart, deux seulement si on le demande */
        x.n = Math.max(Math.max(1, doneN), Math.min(x.n, touched ? max() : Math.max(doneN + 1, daysFor(x).length + doneN)));
        x.steps = stepsOf(x.kind, x.chap, x.n);
        list = x.n > doneN ? place(x, doneN) : [];
        dlg.querySelector('.ex-n').textContent = x.n;
        dlg.querySelector('[data-n="-1"]').disabled = x.n <= Math.max(1, doneN);
        dlg.querySelector('[data-n="1"]').disabled = x.n >= max();
        dlg.querySelector('.ex-prev').innerHTML = '<h4>' + t('Ton programme', 'Your programme') + '<small>' +
          esc(nameOf(x)) + ' · ' + when(x.date) + '</small></h4><ol>' + list.map((s) =>
          '<li><span class="ex-d">' + esc(P.cap(fromKey(s.k).toLocaleDateString(P.isEN() ? 'en-GB' : 'fr-FR',
            daysTo(x.date) > 25 ? { day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric' }))) + (s.start != null ? '<small>' + toHHMM(s.start) + '</small>' : '') +
          '</span><span class="ex-w">' + esc(P.cap(LAB(x.kind, x.steps[s.i].k))) + (x.steps[s.i].c
            ? '<small>' + esc(x.steps[s.i].c) + '</small>' : '') + '</span></li>').join('') + '</ol>';
      };
      let wait = 0;
      f.addEventListener('input', (e) => {
        clearTimeout(wait);
        wait = setTimeout(paint, e.target.type === 'radio' || e.target.type === 'date' ? 0 : 220);
      });
      dlg.addEventListener('click', (e) => {
        const s = e.target.closest('[data-subj]');
        if (s) { E.subj.value = s.getAttribute('data-subj'); paint(); return; }
        const n = e.target.closest('[data-n]');
        if (n && !n.disabled) { touched = true; x.n += Number(n.getAttribute('data-n')); paint(); return; }
        const b = e.target.closest('[data-x]');
        if (!b) return;
        dlg.close();
        if (b.getAttribute('data-x') === 'plain') o.plain();
      });
      f.onsubmit = (e) => {
        e.preventDefault();
        clearTimeout(wait);
        paint();
        save(x, cur, list, doneN);
        dlg.close();
        if (o.done) o.done(x);
      };
      paint();
      /* sur telephone, pas de clavier tout de suite : on voit d'abord tout */
      setTimeout(() => { if (document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur(); }, 30);
    });
  }

  function save(x, cur, list, doneN) {
    const D = P.D;
    /* pas encore de planning : les seances vont dans la liste, sinon on ne
       les verrait nulle part */
    if (D.mode !== 'list' && !P.hasRoutine()) {
      D.mode = 'list';
      document.dispatchEvent(new CustomEvent('justdo:planmode', { detail: { mode: 'list' } }));
    }
    if (cur) {
      const same = cur.date === x.date && cur.n === x.n && cur.m === x.m && cur.kind === x.kind &&
        cur.chap.join('|') === x.chap.join('|');
      Object.assign(cur, x);
      if (same) {
        /* seul le nom change : les horaires choisis restent */
        sessions(cur.id).forEach((s) => { if (!s.x.done) s.x.title = titleOf(cur, s.i); });
        list = [];
      } else {
        sessions(cur.id).filter((s) => !s.x.done).forEach((s) => {
          removeTask(s);
          D.deleted[s.x.id] = Date.now();
        });
        put(cur, list);
      }
    } else {
      all().push(x);
      put(x, list);
    }
    P.save();
    refresh();
    P.vib(10);
    if (list.length) {
      const f = list[0];
      P.toast(cur ? t('Programme mis à jour.', 'Programme updated.')
        : list.length === 1 ? t('Séance placée ', 'Session set ') + slotWord(f.k, f.start) + '.'
          : list.length + t(' séances placées. La première : ', ' sessions set. First one: ') +
            slotWord(f.k, f.start) + '.');
    }
  }

  /* ---------- Fenetre : ou j'en suis ---------- */
  function sheet(id) {
    const x = get(id);
    if (!x) return;
    const html = () => {
      const S = sessions(x.id);
      const dn = S.filter((s) => s.x.done).length;
      const next = S.find((s) => !s.x.done);
      const past = x.date < todayKey();
      return '<div class="dlg-head"><h3>' + esc(nameOf(x)) + '</h3><span>' + esc(P.fmtShort(fromKey(x.date))) +
        ' · ' + when(x.date) + '</span></div>' +
        '<div class="ex-bar"><i style="transform:scaleX(' + (S.length ? dn / S.length : 0).toFixed(3) + ')"></i></div>' +
        '<p class="ex-sum">' + (!S.length ? t('Aucune séance prévue.', 'No session planned.')
          : dn === S.length ? t('Toutes les séances sont faites. Tu as fait ta part.',
            'All sessions done. You did your part.')
            : dn + ' ' + t(dn > 1 ? 'séances faites sur ' : 'séance faite sur ', 'of ') + S.length +
              t('', ' sessions done')) + '</p>' +
        '<ol class="ex-list">' + S.map((s) => '<li class="' + (s.x.done ? 'is-done' : '') +
          (s === next && !past ? ' is-next' : '') + '"><button type="button" class="pl-chk" data-tick="' + esc(s.x.id) +
          '" data-k="' + s.k + '" aria-pressed="' + !!s.x.done + '" aria-label="' + t('Fait', 'Done') + '">' +
          P.ICO.check + '</button><div><b>' + esc(P.cap(LAB(x.kind, (x.steps[s.i] || { k: 'mem' }).k))) + '</b><span>' +
          esc(P.cap(fromKey(s.k).toLocaleDateString(P.isEN() ? 'en-GB' : 'fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }))) +
          (s.x.start != null ? ' · ' + toHHMM(s.x.start) : '') + ((x.steps[s.i] || {}).c ? ' · ' + esc(x.steps[s.i].c) : '') +
          '</span>' + (s === next && !past ? '<p>' + esc(HOW(x.kind, (x.steps[s.i] || { k: 'mem' }).k)) + '</p>' +
            '<button type="button" class="ex-go" data-go="' + esc(s.x.id) + '" data-k="' + s.k + '">' + P.ICO.play +
            '<span>' + t('Commencer cette séance', 'Start this session') + '</span></button>' : '') + '</div></li>').join('') + '</ol>' +
        '<div class="dlg-actions pl-dlg-acts"><button type="button" class="ghost danger" data-x="del">' +
        t('Supprimer', 'Delete') + '</button><span class="sp"></span>' +
        (past ? '' : '<button type="button" class="ghost" data-x="edit">' + t('Modifier', 'Edit') + '</button>') +
        '<button type="button" class="primary" data-x="ok">' + t('Fermer', 'Close') + '</button></div>';
    };
    P.openDlg(html(), (dlg) => {
      dlg.classList.add('ex-dlg');
      const f = dlg.querySelector('form');
      dlg.addEventListener('click', (e) => {
        const tick = e.target.closest('[data-tick]');
        const go = e.target.closest('[data-go]');
        const b = e.target.closest('[data-x]');
        if (tick || go) {
          const s = sessions(x.id).find((y) => y.x.id === (tick || go).getAttribute(tick ? 'data-tick' : 'data-go'));
          if (!s) return;
          if (tick) {
            P.setTaskDone(s.k, s.x, !s.x.done);
            P.save();
            P.vib(8);
            f.innerHTML = html();
            refresh();
          } else {
            dlg.close();
            start(s, x);
          }
        } else if (b) {
          dlg.close();
          const v = b.getAttribute('data-x');
          if (v === 'edit') form({ id: x.id });
          if (v === 'del') remove(x);
        }
      });
    });
  }
  function start(s, x) {
    window.pomoFocus({ title: s.x.title, color: P.colOf(s.x), est: Math.max(1, Math.round(lenOf(x, s.i) / 30)),
      ref: s.k + '|' + s.x.id });
  }
  function remove(x) {
    const S = sessions(x.id).filter((s) => !s.x.done);
    const at = all().indexOf(x);
    S.forEach((s) => { removeTask(s); P.D.deleted[s.x.id] = Date.now(); });
    all().splice(at, 1);
    P.D.deleted[x.id] = Date.now();
    P.save();
    refresh();
    P.toast(t('Examen supprimé', 'Exam deleted'), t('Annuler', 'Undo'), () => {
      delete P.D.deleted[x.id];
      all().push(x);
      S.forEach((s) => {
        delete P.D.deleted[s.x.id];
        (P.D.agenda[s.k] || (P.D.agenda[s.k] = [])).push(s.x);
      });
      P.save();
      refresh();
    });
  }

  /* ---------- Sur l'accueil : une seule carte, seulement si elle sert ---------- */
  function homeHtml(nowId) {
    const tk = todayKey();
    const evening = nowMin() >= 1080;
    const ask = all().find((x) => !x.res && ((x.date < tk && daysTo(x.date) >= -7) || (x.date === tk && evening)));
    if (ask) {
      return '<div class="ex-card"><b class="ex-q">' + esc(t('Alors, ', 'So, how did the ') +
        (P.isEN() ? inText(ask) + ' go?' : thisOne(ask) + ' ?')) + '</b><div class="ex-res">' +
        [['ok', t('Bien', 'Well')], ['mid', t('Moyen', 'So-so')], ['ko', t('Raté', 'Badly')]].map((r) =>
          '<button type="button" data-exres="' + r[0] + '" data-id="' + esc(ask.id) + '">' + r[1] + '</button>').join('') +
        '</div></div>';
    }
    const day = upcoming().find((x) => x.date === tk);
    if (day) {
      const dn = sessions(day.id).filter((s) => s.x.done).length;
      return '<button type="button" class="ex-card is-day" data-exopen="' + esc(day.id) + '"><b class="ex-q">' +
        esc(P.cap(inText(day)) + t(" : c'est aujourd'hui", ': it is today')) + '</b><span>' + (dn
        ? t('Tu as ' + dn + (dn > 1 ? ' séances' : ' séance') + ' derrière toi. Relis tes erreurs 10 minutes, puis range tout.',
          'You have ' + dn + (dn > 1 ? ' sessions' : ' session') + ' behind you. Read your mistakes for 10 minutes, then put everything away.')
        : t('Relis l\'essentiel une fois, puis range tout. Commence par les questions que tu sais faire.',
          'Read the essentials once, then put everything away. Start with the questions you know.')) + '</span></button>';
    }
    let best = null;
    upcoming().forEach((x) => sessions(x.id).forEach((s) => {
      if (s.k === tk && !s.x.done && (!best || (s.x.start || 0) < (best.s.x.start || 0))) best = { x: x, s: s };
    }));
    if (!best || best.s.x.id === nowId) return '';
    const st = best.x.steps[best.s.i] || { k: 'mem', c: '' };
    return '<div class="ex-card is-go"><button type="button" class="ex-hit" data-exopen="' + esc(best.x.id) +
      '" aria-label="' + esc(nameOf(best.x)) + '"></button><span class="ex-j">' + esc(badge(best.x.date)) +
      '</span><span class="ex-tx"><b>' + esc(P.cap(LAB(best.x.kind, st.k))) + '</b><small>' + esc(nameOf(best.x) +
        (best.s.x.start != null ? ' · ' + toHHMM(best.s.x.start) : '') + (st.c ? ' · ' + st.c : '')) +
      '</small></span><button type="button" class="ex-play" data-exgo="' + esc(best.s.x.id) + '" data-id="' +
      esc(best.x.id) + '" aria-label="' + t('Commencer', 'Start') + '">' + P.ICO.play + '</button></div>';
  }
  function result(id, v) {
    const x = get(id);
    if (!x) return;
    x.res = v;
    const S = sessions(x.id);
    const dn = S.filter((s) => s.x.done).length;
    P.save();
    P.vib(8);
    refresh();
    P.toast(v === 'ok' ? (dn ? t('Bien joué. ' + dn + (dn > 1 ? ' séances' : ' séance') + ' pour y arriver, garde le même rythme.',
      'Nice. ' + dn + (dn > 1 ? ' sessions' : ' session') + ' to get there, keep the same pace.') : t('Bien joué.', 'Nice.'))
      : v === 'mid' ? t('Quand tu as la copie, note les 3 points perdus les plus bêtes. Ce sont les plus faciles à reprendre.',
        'When you get your paper back, write down the 3 silliest marks you lost. Those are the easiest to win back.')
        : t('Ça arrive. Garde la copie : tes erreurs, c\'est ton programme pour la prochaine fois.',
          'It happens. Keep the paper: your mistakes are your programme for next time.'));
  }

  /* ---------- Dans le planning ---------- */
  const chip = (x) => '<button type="button" class="pl-exc' + (daysTo(x.date) <= 3 ? ' near' : '') +
    '" data-act="exam" data-id="' + esc(x.id) + '"><b>' + esc(badge(x.date)) + '</b><span>' +
    esc(x.subj ? up(x.subj) : nameOf(x)) + '</span></button>';
  const rowHtml = () => {
    const L = upcoming().slice(0, 4);
    return '<div class="pl-exrow">' + L.map(chip).join('') + '<button type="button" class="pl-exadd" data-act="exam">' +
      P.ICO.exam + '<span>' + (L.length ? t('Un autre', 'Another') : t('J\'ai un examen', 'I have an exam')) + '</span></button></div>';
  };
  const on = (k) => all().filter((x) => x.date === k).map((x) => ({ id: x.id, name: nameOf(x) }));
  const dayHtml = (k) => on(k).map((x) => '<button type="button" class="pl-exday" data-act="exam" data-id="' +
    esc(x.id) + '">' + P.ICO.exam + '<b>' + esc(x.name) + '</b><span>' + when(k) + '</span></button>').join('');
  /* ligne sous une seance : « Dérivées · séance 2 sur 5 » */
  function subOf(task) {
    const p = parse(task && task.id);
    const x = p && get(p.ex);
    if (!x) return '';
    const S = sessions(x.id);
    const n = S.findIndex((s) => s.x === task) + 1;
    const st = x.steps[p.i] || {};
    return (st.c ? st.c + ' · ' : '') + t('séance ' + n + ' sur ' + S.length, 'session ' + n + ' of ' + S.length);
  }
  /* liste « Plus tard » : la prochaine seance de chaque examen suffit */
  const examOf = (task) => (parse(task && task.id) || {}).ex || '';
  const howOf = (task) => {
    const p = parse(task && task.id);
    const x = p && get(p.ex);
    return x && x.steps[p.i] ? HOW(x.kind, x.steps[p.i].k) : '';
  };

  function refresh() {
    P.render();
    if (window.JustDoRebours) window.JustDoRebours.paint();
    document.dispatchEvent(new CustomEvent('justdo:exam'));
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-exopen],[data-exgo],[data-exres]');
    if (!b) return;
    if (b.hasAttribute('data-exopen')) sheet(b.getAttribute('data-exopen'));
    else if (b.hasAttribute('data-exres')) result(b.getAttribute('data-id'), b.getAttribute('data-exres'));
    else {
      const x = get(b.getAttribute('data-id'));
      const s = x && sessions(x.id).find((y) => y.x.id === b.getAttribute('data-exgo'));
      if (s) start(s, x);
    }
  });

  /* seances ratees : replacees au lancement et au retour dans l'app */
  let last = '';
  let said = '';
  function wake() {
    if (last === todayKey()) return;
    last = todayKey();
    const m = catchUp();
    if (!m.length) return;
    refresh();
    if (said === last) return;
    said = last;
    setTimeout(() => {
      const f = m[0];
      P.toast(m.length === 1
        ? t('Séance ratée pour ton ' + inText(f.x) + ' : replacée ', 'Missed session for your ' + inText(f.x) + ': moved to ') +
          slotWord(f.k, f.s.start) + '.'
        : m.length + t(' séances ratées, replacées avant ton ', ' missed sessions, moved before your ') + inText(f.x) + '.');
    }, 1600);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  window.JustDoExam = {
    open: (id) => (id ? sheet(id) : form()),
    form: form, fromText: fromText, list: () => upcoming().map((x) => ({ id: x.id, name: nameOf(x), date: x.date })),
    on: on, rowHtml: rowHtml, dayHtml: dayHtml, subOf: subOf, howOf: howOf, examOf: examOf, homeHtml: homeHtml,
    /* apres une fusion avec le cloud */
    reload: () => { last = ''; wake(); }
  };
  setTimeout(wake, 0);
  if (window.JustDoRebours) window.JustDoRebours.paint();
})();
