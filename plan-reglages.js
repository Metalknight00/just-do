/* ==========================================================================
   Just do - plan-reglages.js (v1.14.0) : regler sa semaine type, une
   question a la fois, avec la semaine qui se dessine a cote.
   - Premiere fois : les questions a la suite, puis « Créer ma semaine »
     (possible des la premiere : le reste est deja regle).
   - Ensuite : une ligne par reglage. On en change un seul, le reste de la
     semaine ne bouge pas.
   Les valeurs passent par planning.js comme avant (data-cfg, data-fs,
   data-hb, data-act) ; ici, les ecrans et les boutons - et +.
   ========================================================================== */
(function () {
  'use strict';

  const svg = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const DESSIN = {
    sport: svg('<path d="M3 9.5v5M6 7v10M18 7v10M21 9.5v5M6 12h12"/>'),
    loisirs: svg('<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>'),
    revisions: svg('<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"/>'),
    ab: svg('<path d="M4 8h13M14 5l3 3-3 3M20 16H7M10 13l-3 3 3 3"/>')
  };

  /* x : outils et donnees de planning.js (voir regl() la-bas) */
  function create(x) {
    const t = x.t;
    const esc = x.esc;
    const cfg = () => x.data().config;
    const cours = () => (x.data().timetable ? x.data().timetable.classes : []);
    const st = { q: null, from: 'list', was: '', touched: false, focus: '' };
    let nb = 0;

    /* ---------- Elements ---------- */
    const champ = (nom, dedans, extra) => '<fieldset class="rg-f' + (extra || '') + '"><legend>' + nom +
      '</legend>' + dedans + '</fieldset>';
    /* choix en pastilles : de vrais boutons radio (ou cases), donc le
       clavier et les lecteurs d'ecran suivent */
    const puce = (type, name, value, label, on, attrs) => {
      const id = 'rg-' + name + '-' + String(value).replace(/\W+/g, '_');
      return '<label class="rg-chip" for="' + id + '"><input type="' + type + '" id="' + id + '" name="rg-' + name +
        '" value="' + esc(value) + '"' + (on ? ' checked' : '') + ' ' + attrs + '><span>' + label + '</span></label>';
    };
    const puces = (name, list, cur, attrs, cls) => '<div class="rg-chips' + (cls || '') + '">' + list.map((o) =>
      puce('radio', name, o[0], o[1], String(o[0]) === String(cur), attrs)).join('') + '</div>';
    /* de 0 a n : une rangee de cases egales */
    const nombres = (name, n, cur) => puces(name, Array.from({ length: n + 1 }, (v, i) => [i, i]), cur,
      'data-cfg="' + name + '" data-num', ' rg-days');
    /* une heure : - 15 min, l'heure, + 15 min */
    const heure = (nom, v, attrs) => {
      const id = 'rg-h' + (++nb);
      return '<div class="rg-time"><button type="button" data-act="rgStep" data-n="-15" aria-label="' +
        esc(nom + t(' : 15 min plus tôt', ': 15 min earlier')) + '">\u2212</button><input type="time" id="' + id + '" ' + attrs +
        ' value="' + esc(v) + '" aria-label="' + esc(nom) + '"><button type="button" data-act="rgStep" data-n="15" ' +
        'aria-label="' + esc(nom + t(' : 15 min plus tard', ': 15 min later')) + '">+</button></div>';
    };
    const ligneH = (nom, v, attrs) => '<div class="rg-row"><span>' + nom + '</span>' + heure(nom, v, attrs) + '</div>';
    /* durees proposees, plus celles deja choisies */
    const durees = (base, had) => {
      const L = base.slice();
      had.forEach((m) => { if (m > 0 && L.indexOf(m) < 0) L.push(m); });
      return L.sort((a, b) => a - b).map((m) => [m, x.dur(m)]);
    };
    const bold = (n, un, des) => '<b>' + n + '</b> ' + (n > 1 ? des : un);

    /* ---------- Ce que contient la semaine type ---------- */
    let week = null;
    const semaine = () => week || (week = x.week());
    const tous = (type) => {
      const L = [];
      semaine().forEach((l, d) => l.forEach((s) => { if (s.type === type) L.push([d, s]); }));
      return L;
    };
    const total = (L) => L.reduce((n, p) => n + p[1].end - p[1].start, 0);
    const jour = (d) => x.names()[d];
    const quand = (p) => jour(p[0]).toLowerCase() + ' ' + x.hhmm(p[1].start);

    /* ---------- Les questions ---------- */
    const Q = {
      ab: {
        ico: () => DESSIN.ab,
        nom: () => t('Semaine A ou B', 'Week A or B'),
        ask: () => t('Cette semaine, c\'est la A ou la B ?', 'Is this week A or B?'),
        sub: () => t('Ton emploi du temps change une semaine sur deux. Regarde ce qui se passe cette semaine.',
          'Your timetable changes every other week. Check what happens this week.'),
        on: (s) => !!s.week,
        body: () => '<div class="rg-ab">' + ['A', 'B'].map((l) => {
          const c = cours().filter((y) => y.week === l).sort((a, b) => a.day - b.day || a.start - b.start)[0];
          return puce('radio', 'ab', l, '<b>' + t('Semaine ', 'Week ') + l + '</b>' + (c ? '<small>' +
            esc(jour(c.day) + ' ' + x.hhmm(c.start) + ' · ' + (c.subject || t('Cours', 'Class'))) + '</small>' : ''),
          x.letter() === l, 'data-act-change="abNow"');
        }).join('') + '</div>',
        val: () => t('Cette semaine : ', 'This week: ') + x.letter()
      },

      heures: {
        ico: () => x.ico.clock,
        nom: () => t('Horaires', 'Hours'),
        ask: () => t('À quelle heure commence et finit ta journée ?', 'When does your day start and end?'),
        sub: () => t('Rien ne se place dans la dernière heure avant le coucher.',
          'Nothing is placed in the last hour before bedtime.'),
        on: (s) => s.type === 'sleep' || s.type === 'travel' || (s.type === 'meal' && s.start >= 900),
        body: () => {
          const c = cfg();
          return '<div class="rg-rows">' + ligneH(t('Je me lève à', 'I get up at'), c.wake, 'data-cfg="wake"') +
            ligneH(t('Je dîne à', 'I have dinner at'), c.dinner, 'data-cfg="dinner"') +
            ligneH(t('Je me couche à', 'I go to bed at'), c.sleep, 'data-cfg="sleep"') + '</div>' +
            (cours().length ? champ(t('Trajet pour aller en cours', 'Commute to school'), puces('travel',
              [[0, t('Aucun', 'None')]].concat(durees([10, 15, 20, 30, 45, 60], [Number(c.travel)])),
              Number(c.travel) || 0, 'data-cfg="travel" data-num')) : '');
        },
        note: () => {
          const c = cfg();
          const nuit = (x.min(c.wake) - x.min(c.sleep) + 1440) % 1440;
          const out = [nuit < 480
            ? t('Tu dors <b>' + x.dur(nuit) + '</b>. C\'est peu : avec 8 h, on retient mieux ce qu\'on apprend.',
              'You sleep <b>' + x.dur(nuit) + '</b>. That is short: with 8 h, you remember what you learn better.')
            : t('Tu dors <b>' + x.dur(nuit) + '</b>, c\'est bien.', 'You sleep <b>' + x.dur(nuit) + '</b>, that is good.')];
          /* un cours trop tot pour cette heure de lever */
          let tot = null;
          semaine().forEach((l, d) => {
            const f = l.filter((s) => s.type === 'school').sort((a, b) => a.start - b.start)[0];
            const part = f ? f.start - (Number(c.travel) || 0) : 0;
            if (f && part < x.min(c.wake) + 20 && (!tot || part < tot[1])) tot = [d, part];
          });
          if (tot) {
            out.push('<em>' + t('Le ' + jour(tot[0]).toLowerCase() + ', il faut partir à ' + x.hhmm(tot[1]) +
              ' : lève-toi plus tôt.', 'On ' + jour(tot[0]) + ', you leave at ' + x.hhmm(tot[1]) + ': get up earlier.') + '</em>');
          }
          return out;
        },
        val: () => t('Lever ', 'Up at ') + cfg().wake + t(' · dîner ', ' · dinner ') + cfg().dinner +
          t(' · coucher ', ' · bed ') + cfg().sleep
      },

      sport: {
        ico: () => DESSIN.sport,
        nom: () => t('Sport', 'Workouts'),
        ask: () => t('Tu fais du sport ?', 'Do you work out?'),
        sub: () => t('Les séances ne passent jamais par-dessus un cours.', 'Workouts never overlap a class.'),
        on: (s) => s.type === 'sport',
        body: () => {
          const c = cfg();
          const fixe = c.sportMode === 'fixed';
          const mode = (v, a, b) => '<button type="button" id="rg-m-' + v + '" data-act="sportMode" data-v="' + v +
            '" aria-pressed="' + ((v === 'fixed') === fixe) + '"><b>' + a + '</b><small>' + b + '</small></button>';
          let h = '<div class="rg-two" role="group" aria-label="' + t('Qui choisit les jours ?', 'Who picks the days?') + '">' +
            mode('auto', t('L\'app choisit', 'The app picks'), t('les jours les moins chargés', 'your lightest days')) +
            mode('fixed', t('Je choisis', 'I pick'), t('club, salle, entraînement…', 'club, gym, practice…')) + '</div>';
          if (!fixe) {
            return h + champ(t('Séances par semaine', 'Workouts per week'), nombres('sportCount', 7, c.sportCount)) +
              champ(t('Durée d\'une séance', 'Length of a workout'), puces('sportDur',
                durees([45, 60, 90, 120], [Number(c.sportDur)]), c.sportDur, 'data-cfg="sportDur" data-num'));
          }
          h += champ(t('Tes jours', 'Your days'), '<div class="rg-chips rg-days">' + x.names().map((n, d) =>
            puce('checkbox', 'fs' + d, d, '<span aria-hidden="true">' + n.slice(0, 1) + '</span><span class="rg-sr">' + n + '</span>',
              c.fixedSport[d].enabled, 'data-fs="' + d + '" data-f="enabled"')).join('') + '</div>');
          const L = c.fixedSport.map((f, d) => [f, d]).filter((p) => p[0].enabled);
          return h + '<div class="rg-rows">' + L.map((p) => '<div class="rg-row"><span>' + jour(p[1]) + '</span>' +
            '<div class="rg-pair">' + heure(jour(p[1]), p[0].start, 'data-fs="' + p[1] + '" data-f="start"') +
            '<select class="pl-input" data-fs="' + p[1] + '" data-f="duration" aria-label="' +
            esc(t('Durée, ', 'Length, ') + jour(p[1]).toLowerCase()) + '">' +
            durees([45, 60, 90, 120], [Number(p[0].duration)]).map((o) => '<option value="' + o[0] + '"' +
              (Number(p[0].duration) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
            '</select></div></div>').join('') + '</div>';
        },
        note: () => {
          const L = tous('sport');
          const c = cfg();
          const out = [L.length ? bold(L.length, t('séance', 'workout'), t('séances', 'workouts')) + t(' : ', ': ') +
            esc(L.map(quand).join(', ')) + '.' : t('Pas de sport dans ta semaine.', 'No workout in your week.')];
          if (c.sportMode !== 'fixed' && L.length < Number(c.sportCount) && (st.touched || x.first())) {
            out.push('<em>' + t('Pas assez de place pour les autres : essaie des séances plus courtes.',
              'Not enough room for the others: try shorter workouts.') + '</em>');
          }
          return out;
        },
        val: () => {
          const c = cfg();
          if (c.sportMode === 'fixed') {
            const L = x.names().filter((n, d) => c.fixedSport[d].enabled);
            return L.length ? L.map((n, i) => (i ? n.toLowerCase() : n)).join(', ') : t('Pas de sport', 'No workouts');
          }
          const n = Number(c.sportCount);
          return n ? n + t(n > 1 ? ' séances de ' : ' séance de ', n > 1 ? ' workouts of ' : ' workout of ') + x.dur(Number(c.sportDur)) +
            t(n > 1 ? ', placées par l\'app' : ', placée par l\'app', ', placed by the app') : t('Pas de sport', 'No workouts');
        }
      },

      loisirs: {
        ico: () => DESSIN.loisirs,
        nom: () => t('Loisirs', 'Free time'),
        ask: () => t('Quels moments tu gardes pour toi ?', 'Which moments do you keep for yourself?'),
        sub: () => t('Rien ne se place dessus : ni révision, ni sport.', 'Nothing goes on top: no studying, no workout.'),
        on: (s) => s.type === 'hobby',
        body: () => {
          const c = cfg();
          return c.hobbies.map((hb, i) => '<div class="rg-hob"><div class="rg-hob-t"><input type="text" class="pl-input" id="rg-hb' + i +
            '" maxlength="60" data-hb="' + i + '" data-f="title" value="' + esc(hb.title) + '" aria-label="' +
            t('Nom de ce moment', 'Name of this moment') + '"><button type="button" class="pl-icon-btn" data-act="hbDel" data-i="' + i +
            '" aria-label="' + esc(t('Retirer ', 'Remove ') + hb.title) + '">' + x.ico.trash + '</button></div>' +
            '<div class="rg-chips rg-days" role="group" aria-label="' + t('Jour', 'Day') + '">' + x.names().map((n, d) =>
            puce('radio', 'hb' + i, d, '<span aria-hidden="true">' + n.slice(0, 1) + '</span><span class="rg-sr">' + n + '</span>',
              Number(hb.day) === d, 'data-hb="' + i + '" data-f="day"')).join('') + '</div>' +
            '<div class="rg-pair">' + heure(t('Début', 'Start'), hb.start, 'data-hb="' + i + '" data-f="start"') +
            '<span>' + t('à', 'to') + '</span>' + heure(t('Fin', 'End'), hb.end, 'data-hb="' + i + '" data-f="end"') + '</div></div>').join('') +
            '<div class="rg-adds">' + x.presets.map((p) => t(p[0], p[1])).filter((p) => !c.hobbies.some((hb) =>
            hb.title === p.split('|')[0])).map((p) => '<button type="button" class="rg-add" data-act="hbPreset" data-p="' +
              esc(p) + '">' + x.ico.plus + '<span>' + esc(p.split('|')[0]) + '</span></button>').join('') +
            '<button type="button" class="rg-add" data-act="hbAdd">' + x.ico.plus + '<span>' + t('Autre chose', 'Something else') +
            '</span></button></div>';
        },
        note: () => {
          const bad = cfg().hobbies.filter((hb) => x.min(hb.end) <= x.min(hb.start));
          return bad.map((hb) => '<em>' + esc(t('« ' + hb.title + ' » : la fin doit être après le début.',
            '"' + hb.title + '": the end must be after the start.')) + '</em>');
        },
        val: () => cfg().hobbies.map((hb) => hb.title).join(', ') || t('Aucun moment réservé', 'Nothing set aside')
      },

      revisions: {
        ico: () => DESSIN.revisions,
        nom: () => t('Révisions', 'Study time'),
        ask: () => t('Combien de plages pour réviser ?', 'How many study blocks?'),
        sub: () => t('Chaque plage te propose quoi faire : un contrôle proche, une tâche ou une matière du prochain cours.',
          'Each block suggests what to do: a test coming up, a task or a subject from your next classes.'),
        on: (s) => s.type === 'prod',
        body: () => {
          const c = cfg();
          return champ(t('Par jour, au plus', 'Per day, at most'), nombres('focusMax', 4, c.focusMax)) +
            champ(t('Durée d\'une plage', 'Length of a block'), puces('focusDur',
              [[0, t('Selon la place', 'Whatever fits')]].concat(durees([45, 60, 90], [Number(c.focusDur)])),
              c.focusDur, 'data-cfg="focusDur" data-num')) +
            (!x.gone() ? '' : '<button type="button" class="pl-link" data-act="repropose">' +
              t('Remettre les plages que j\'ai retirées', 'Bring back the blocks I removed') + '</button>');
        },
        note: () => {
          const L = tous('prod').filter((p) => p[1].auto);
          return [L.length ? bold(L.length, t('plage par semaine', 'block a week'), t('plages par semaine', 'blocks a week')) +
            t(', ', ', ') + x.dur(total(L)) + t(' en tout. Une seule les jours où tu as beaucoup cours.',
            ' in total. Only one on days with many classes.')
            : t('Aucune plage : tu ajoutes tes révisions toi-même.', 'No blocks: you add your study time yourself.')];
        },
        val: () => {
          const c = cfg();
          const n = Number(c.focusMax);
          return n ? n + t(n > 1 ? ' plages par jour au plus' : ' plage par jour au plus', n > 1 ? ' blocks a day at most' : ' block a day at most') +
            (Number(c.focusDur) ? ', ' + x.dur(Number(c.focusDur)) : '') : t('Aucune plage', 'No blocks');
        }
      },

      vacances: {
        ico: () => x.ico.sun,
        nom: () => t('Vacances', 'Holidays'),
        ask: () => t('Quelle est ta zone de vacances ?', 'Which school holiday zone are you in?'),
        sub: () => t('Pendant les vacances, tes cours et tes trajets disparaissent tout seuls.',
          'During holidays, your classes and commutes disappear by themselves.'),
        on: (s) => s.type === 'school' || s.type === 'travel',
        body: () => {
          const z = cfg().holiZone;
          const loin = x.zones.slice(4);
          const L = x.holi().slice(0, 5);
          return champ(t('Zone scolaire', 'School zone'), puces('zone', x.zones.slice(0, 4).map((n) => [n, n])
            .concat([['none', t('Pas en France', 'Not in France')]]), z, 'data-cfg="holiZone"') +
            '<select class="pl-input rg-far" data-cfg="holiZone" aria-label="' + t('Outre-mer', 'Overseas') + '"><option value=""' +
            (loin.indexOf(z) < 0 ? ' selected' : '') + ' disabled>' + t('Outre-mer…', 'Overseas…') + '</option>' +
            loin.map((n) => '<option' + (n === z ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>') +
            '<details class="pl-holi-help"><summary>' + t('Je ne connais pas ma zone', 'I don\'t know my zone') + '</summary>' +
            x.zoneHelp + '</details>' +
            (L.length ? '<ul class="pl-holi-list">' + L.map((h) => '<li><b>' + esc(h.title) + '</b><span>' + esc(x.day(h.s)) +
              (h.e !== h.s ? ' – ' + esc(x.day(h.e)) : '') + '</span>' + (h.id ? '<button type="button" class="pl-icon-btn" ' +
              'data-act="holDel" data-id="' + esc(h.id) + '" aria-label="' + esc(t('Retirer ', 'Remove ') + h.title) + '">' +
              x.ico.trash + '</button>' : '') + '</li>').join('') + '</ul>' : '') +
            '<details class="rg-plus"' + (st.plus ? ' open' : '') + '><summary>' + x.ico.plus + '<span>' +
            t('Ajouter d\'autres jours sans cours', 'Add other days without classes') + '</span></summary><div class="rg-hol">' +
            '<input type="text" class="pl-input" maxlength="60" data-hol="title" aria-label="' + t('Nom', 'Name') + '" placeholder="' +
            t('Stage, voyage…', 'Trip, internship…') + '"><label>' + t('Du', 'From') + '<input type="date" class="pl-input" data-hol="s"></label>' +
            '<label>' + t('Au', 'To') + '<input type="date" class="pl-input" data-hol="e"></label>' +
            '<button type="button" class="pl-btn" data-act="holAdd"><span>' + t('Ajouter', 'Add') + '</span></button></div></details>';
        },
        val: () => {
          const z = cfg().holiZone;
          const n = x.holi()[0];
          return !z ? t('Choisis ta zone', 'Pick your zone') : z === 'none' ? t('Pas de vacances scolaires', 'No school holidays')
            : z + (n ? ' · ' + n.title + t(' le ', ' on ') + x.day(n.s) : '');
        }
      }
    };

    /* les questions utiles : la semaine A/B et les vacances ne servent
       qu'avec des cours */
    const ordre = () => ['ab', 'heures', 'sport', 'loisirs', 'revisions', 'vacances'].filter((q) =>
      q === 'ab' ? cours().some((c) => c.week) : q !== 'vacances' || cours().length);

    /* ---------- L'apercu ---------- */
    /* un mot, pour tenir dans la petite semaine */
    const nomCourt = (s) => (s.type === 'prod' && s.auto ? 'Focus' : s.type === 'sleep' && s.start < 720 ? ''
      : s.type === 'meal' && s.start >= 900 && s.gen ? t('Dîner', 'Dinner') : s.title);
    function apercu() {
      const S = window.JustDoSemaine;
      const q = Q[st.q];
      if (!S) return '';
      const c = cfg();
      const lever = x.min(c.wake);
      let nuit = x.min(c.sleep);
      if (nuit <= lever) nuit += 1440;
      let a = lever;
      let b = nuit + 30;
      const days = semaine().map((l, d) => ({
        name: x.names()[d].slice(0, 3), label: jour(d), chips: [], ev: l.map((s) => {
          a = Math.min(a, s.start);
          b = Math.max(b, Math.min(s.end, nuit + 60));
          return { s: s.start, e: s.type === 'sleep' && s.start >= nuit ? nuit + 60 : s.end, color: x.color(s),
            title: nomCourt(s), sub: '', attr: '', label: '',
            cls: 't-' + s.type + (s.type === 'prod' && s.auto ? ' is-empty' : '') + (q ? q.on(s) ? ' is-on' : ' is-dim' : '') };
        })
      }));
      return S.html({ days: days, now: -1, t: t, esc: esc, hhmm: x.hhmm, en: x.en(), mini: true,
        r: [Math.floor(a / 60) * 60, Math.min(1560, Math.ceil(b / 60) * 60)] });
    }
    /* la meme chose en mots, pour tout le monde et les lecteurs d'ecran */
    function bilan() {
      const c = tous('school');
      const s = tous('sport');
      const p = tous('prod');
      return [c.length ? '<b>' + x.dur(total(c)) + '</b>' + t(' de cours', ' of classes') : '',
        s.length ? bold(s.length, t('séance de sport', 'workout'), t('séances de sport', 'workouts')) : '',
        p.length ? '<b>' + x.dur(total(p)) + '</b>' + t(' pour réviser', ' to study') : ''].filter(Boolean).join(' · ');
    }
    const notes = () => {
      const q = Q[st.q];
      const L = q && q.note ? q.note() : [];
      const w = q && (st.touched || x.first()) ? x.warn() : [];
      if (w.length && (st.q === 'sport' || st.q === 'loisirs')) {
        L.push('<em>' + esc(t('Pas de place pour : ', 'No room for: ') + w.join(', ') +
          t('. Change l\'heure ou le jour.', '. Change the time or the day.')) + '</em>');
      }
      return L.map((s) => '<p>' + s + '</p>').join('');
    };
    const vue = () => '<section class="rg-r" aria-label="' + t('Aperçu de ta semaine', 'Preview of your week') + '"><h3>' +
      t('Ta semaine, en direct', 'Your week, live') + '</h3><p class="rg-sum">' + bilan() + '</p><div class="rg-prev">' +
      apercu() + '</div></section>';

    /* ---------- Les ecrans ---------- */
    /* une ligne par reglage */
    const retour = (act, nom) => '<button type="button" class="rg-back" data-act="' + act + '">' + x.ico.back +
      '<span>' + nom + '</span></button>';
    function liste() {
      const c = cours();
      const min = c.reduce((n, y) => n + (y.end - y.start) * (y.week ? 0.5 : 1), 0);
      const ligne = (ico, nom, val, attrs, id) => '<button type="button" class="rg-line" id="rg-l-' + id + '" ' + attrs + '><i>' + ico +
        '</i><span><b>' + nom + '</b><small>' + esc(val) + '</small></span>' + x.ico.right + '</button>';
      return '<div>' + retour('back', t('Mon planning', 'My schedule')) + x.head(t('Ma semaine type', 'My typical week'),
        t('Touche une ligne pour la changer. Le reste ne bouge pas.', 'Tap a line to change it. Nothing else moves.'), '') + '</div>' +
        '<div class="rg is-list"><div class="rg-l"><div class="rg-list">' +
        ligne(x.ico.cal, t('Mes cours', 'My classes'), c.length ? c.length + t(' cours · ', c.length > 1 ? ' classes · ' : ' class · ') + x.dur(Math.round(min)) +
          t(' par semaine', ' a week') : t('Aucun cours pour le moment', 'No classes yet'), 'data-act="editTT"', 'cours') +
        '<div class="rg-imp"><label class="pl-btn pl-btn-ghost">' + x.ico.file + '<span>' + t('Importer', 'Import') +
        '</span><input type="file" data-in="file" hidden></label><label class="pl-btn pl-btn-ghost rg-cam">' + x.ico.cam + '<span>' +
        t('Photo', 'Photo') + '</span><input type="file" accept="image/*" capture="environment" data-in="photo" hidden>' +
        '</label></div>' +
        ordre().map((q) => ligne(Q[q].ico(), Q[q].nom(), Q[q].val(), 'data-act="rgGo" data-q="' + q + '"', q)).join('') + '</div>' +
        '<div class="rg-more">' + x.btn('ics', t('Ajouter à mon agenda', 'Add to my calendar'), x.ico.calAdd, 'pl-btn-ghost') +
        x.btn('generate', t('Refaire ma semaine', 'Rebuild my week'), x.ico.spark, 'pl-btn-ghost') + x.tuto() + '</div>' +
        '<p class="rg-fine">' + t('« Refaire ma semaine » : tes créneaux à toi restent, les propositions que tu as retirées reviennent.',
        '"Rebuild my week": your own slots stay, the suggestions you removed come back.') + '</p></div>' + vue() + '</div>';
    }

    function question() {
      const q = Q[st.q];
      const L = ordre();
      const i = L.indexOf(st.q);
      const neuf = x.first();
      const fin = i === L.length - 1;
      return '<div class="rg is-q"><div class="rg-l">' + (neuf
        ? '<p class="rg-n">' + t('Question ', 'Question ') + (i + 1) + t(' sur ', ' of ') + L.length + '</p><div class="rg-bar" aria-hidden="true">' +
          L.map((y, j) => '<i' + (j <= i ? ' class="on"' : '') + '></i>').join('') + '</div>'
        : retour('rgDone', st.from === 'list' ? t('Ma semaine type', 'My typical week') : t('Mon planning', 'My schedule'))) +
        '<h3 class="rg-q" tabindex="-1">' + q.ask() + '</h3><p class="rg-sub">' + q.sub() + '</p></div>' + vue() +
        '<div class="rg-b"><div class="rg-body">' + q.body() + '</div><div class="rg-note" aria-live="polite">' + notes() + '</div>' +
        '<div class="rg-acts">' + (!neuf ? x.btn('rgDone', t('Terminé', 'Done'), x.ico.check, 'pl-btn-primary')
        : x.btn('rgPrev', t('Retour', 'Back'), '', 'pl-btn-ghost') + (fin
          ? x.btn('generate', t('Créer ma semaine', 'Build my week'), x.ico.spark, 'pl-btn-primary')
          : x.btn('rgNext', t('Continuer', 'Continue'), '', 'pl-btn-primary'))) + '</div>' +
        (neuf && !fin ? '<button type="button" class="pl-link rg-skip" data-act="generate">' +
          t('Garder le reste comme ça et créer ma semaine', 'Keep the rest as is and build my week') + '</button>' : '') + '</div></div>';
    }

    function html() {
      week = null;
      nb = 0;
      if (x.first() && ordre().indexOf(st.q) < 0) st.q = ordre()[0];
      if (st.q && !Q[st.q]) st.q = null;
      if (st.q === 'vacances') x.holiSeen();
      return st.q ? question() : liste();
    }

    /* ---------- Aller d'un ecran a l'autre ---------- */
    /* q : la question a poser, ou rien pour la liste ; from : ou revenir */
    function open(q, from) {
      st.q = q || (x.first() ? ordre()[0] : null);
      st.from = from || 'list';
      st.was = st.q && !x.first() ? x.snap() : '';
      st.touched = false;
      st.plus = false;
      st.focus = '.rg-q';
      x.show('rhythm');
    }
    function done() {
      const q = st.q;
      const was = st.touched ? st.was : '';
      const from = st.from;
      if (from === 'list') { open(null); st.focus = '#rg-l-' + q; } else { st.q = null; }
      x.show(from === 'list' ? 'rhythm' : null);
      if (was) {
        x.toast(Q[q].nom() + t(' : c\'est enregistré, ta semaine est à jour.', ': saved, your week is up to date.'),
          t('Annuler', 'Undo'), () => x.restore(was), 7000);
      }
    }
    function act(a, el) {
      const L = ordre();
      const i = L.indexOf(st.q);
      if (a === 'Go') open(el.getAttribute('data-q'));
      else if (a === 'Done') done();
      else if (a === 'Next' && L[i + 1]) open(L[i + 1]);
      else if (a === 'Prev') { if (i > 0) open(L[i - 1]); else x.cours(); }
      else if (a === 'Step') pas(el);
    }
    /* - et + : l'heure change comme si on l'avait tapee */
    function pas(el) {
      const inp = el.parentNode.querySelector('input');
      const n = parseInt(el.getAttribute('data-n'), 10);
      const v = x.min(inp.value || '00:00');
      /* sur un multiple de 15 : 07:10 + donne 07:15 */
      const w = n > 0 ? Math.floor(v / 15) * 15 + 15 : Math.ceil(v / 15) * 15 - 15;
      inp.value = x.hhmm((w + 1440) % 1440);
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }

    /* Un reglage vient de changer : l'apercu et les mots suivent. full : la
       question aussi (jamais pour un texte ou une heure tapee : le clic en
       cours sur « Terminé » serait perdu). */
    function refresh(full) {
      const r = x.root();
      if (!st.q || !r.querySelector('.rg-body')) return;
      st.touched = true;
      week = null;
      if (full) {
        const id = document.activeElement && document.activeElement.id;
        nb = 0;
        r.querySelector('.rg-body').innerHTML = Q[st.q].body();
        suivre();
        const back = (id && document.getElementById(id)) || r.querySelector('.rg-q');
        if (back) back.focus({ preventScroll: true });
      }
      const put = (sel, h) => { const e = r.querySelector(sel); if (e && e.innerHTML !== h) e.innerHTML = h; };
      put('.rg-prev', apercu());
      put('.rg-sum', bilan());
      put('.rg-note', notes());
    }
    /* « Ajouter d'autres jours » reste ouvert quand la question se redessine */
    function suivre() {
      const d = x.root().querySelector('.rg-plus');
      if (d) d.addEventListener('toggle', () => { st.plus = d.open; });
    }
    /* apres chaque dessin : le clavier et les lecteurs d'ecran repartent du
       bon endroit */
    function bind() {
      const f = st.focus && x.root().querySelector(st.focus);
      st.focus = '';
      if (f) f.focus({ preventScroll: true });
      suivre();
    }

    return { html: html, open: open, act: act, refresh: refresh, bind: bind, on: () => !!st.q };
  }

  window.JustDoReglages = { create: create };
})();
