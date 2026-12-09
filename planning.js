/* Just do - planning.js v1.1.0 : plages proposees, taches perso */
(function () {
  'use strict';

  const STORAGE_KEY = 'justdo-discipline-plan';
  const DAYS_FR = [
    'Lundi', 'Mardi', 'Mercredi', 'Jeudi',
    'Vendredi', 'Samedi', 'Dimanche'
  ];
  const DAYS_EN = [
    'Monday', 'Tuesday', 'Wednesday', 'Thursday',
    'Friday', 'Saturday', 'Sunday'
  ];
  const SHORT_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const SHORT_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const TICK = { prod: 1, sport: 1 };
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5' +
    'M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/></svg>';
  /* [creneau FR, etiquette FR, etiquette EN, creneau EN] */
  const PRESETS = [
    ['Gaming / Détente|5|16:00|18:30',
      '+ Gaming (Sam)', '+ Gaming (Sat)',
      'Gaming / Chill|5|16:00|18:30'],
    ['Sortie Amis|5|20:30|22:30',
      '+ Sortie (Sam soir)', '+ Night out (Sat)',
      'Night out with friends|5|20:30|22:30'],
    ['Temps libre / Famille|6|14:00|17:00',
      '+ Famille (Dim)', '+ Family (Sun)',
      'Free time / Family|6|14:00|17:00'],
    ['Lecture / Passion|6|17:30|19:00',
      '+ Passion (Dim)', '+ Passion (Sun)',
      'Reading / Passion|6|17:30|19:00']
  ];



  /* ---------- Outils ---------- */
  /* Langue lue une seule fois (choix definitif) ; tant qu'elle n'est
     pas choisie, on relit pour suivre l'ecran de langue. */
  let langCache = null;
  const isEN = () => {
    if (langCache === null) {
      const l = localStorage.getItem('justdo-lang');
      if (l === 'fr' || l === 'en') langCache = l;
      return l === 'en';
    }
    return langCache === 'en';
  };
  const t = (fr, en) => (isEN() ? en : fr);
  const daysList = () => (isEN() ? DAYS_EN : DAYS_FR);
  const shortDays = () => (isEN() ? SHORT_EN : SHORT_FR);
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const byStart = (a, b) => a.start - b.start;

  function getTodayIdx() {
    const d = new Date().getDay();
    return d === 0 ? 6 : d - 1;
  }
  function dkey(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' +
      pad(d.getDate());
  }
  function dateOf(idx) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + (idx - getTodayIdx()));
    return d;
  }
  function daysAgo(n) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - n);
    return dkey(d);
  }
  function nowMin() {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function toMin(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return 0;
    const p = hhmm.split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }
  function toHHMM(min) {
    const m = ((min % 1440) + 1440) % 1440;
    return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  }
  function fmtDur(min) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (!h) return m + ' min';
    return m ? h + 'h' + pad(m) : h + 'h';
  }
  function fmtDate(idx) {
    return dateOf(idx).toLocaleDateString(isEN() ? 'en-GB' : 'fr-FR',
      { day: 'numeric', month: 'short' });
  }
  function overlaps(aS, aE, bS, bE) {
    return Math.max(aS, bS) < Math.min(aE, bE);
  }
  function isFreeRange(slots, start, end) {
    for (let i = 0; i < slots.length; i++) {
      if (overlaps(start, end, slots[i].start, slots[i].end)) return false;
    }
    return true;
  }
  function uid() {
    return 'sl_' + Math.random().toString(36).slice(2, 9);
  }



  /* ---------- Configuration par defaut et lecture ---------- */
  function defaultConfig() {
    const days = [];
    const fixedSport = [];
    for (let i = 0; i < 7; i++) {
      days.push({
        freeDay: i >= 5, freeAfternoon: i === 2,
        mStart: '08:00', mEnd: '12:00', aStart: '13:30', aEnd: '17:30'
      });
      fixedSport.push({
        enabled: i === 1 || i === 3 || i === 5,
        start: i >= 5 ? '10:30' : '18:00',
        duration: 90
      });
    }
    return {
      wake: '06:30', sleep: '22:30', dinner: '19:30', dinnerDur: 45,
      days: days, sportMode: 'auto', sportCount: 4, sportDur: 90,
      fixedSport: fixedSport, focusMax: 4, focusDur: 0,
      hobbies: [
        { day: 5, title: t('Sortie / Détente', 'Outing / Chill'),
          start: '16:00', end: '19:00' },
        { day: 6, title: t('Temps libre / Famille', 'Free time / Family'),
          start: '14:00', end: '17:30' }
      ]
    };
  }

  function fixConfig(c) {
    const d = defaultConfig();
    ['wake', 'sleep', 'dinner', 'dinnerDur', 'sportMode',
      'sportCount', 'sportDur'].forEach((k) => {
      if (c[k] == null) c[k] = d[k];
    });
    if (!Array.isArray(c.days)) c.days = d.days;
    while (c.days.length < 7) {
      c.days.push({
        freeDay: true, freeAfternoon: false,
        mStart: '08:00', mEnd: '12:00', aStart: '13:30', aEnd: '17:30'
      });
    }
    if (!Array.isArray(c.fixedSport)) c.fixedSport = [];
    while (c.fixedSport.length < 7) {
      c.fixedSport.push({ enabled: false, start: '18:00', duration: 90 });
    }
    if (!Array.isArray(c.hobbies)) c.hobbies = [];
    if (c.focusMax == null) c.focusMax = 4;
    if (c.focusDur == null) c.focusDur = 0;
    return c;
  }

  function cleanMap(m) {
    const out = {};
    const lim = daysAgo(35);
    if (m && typeof m === 'object') {
      Object.keys(m).forEach((k) => {
        if (k >= lim) out[k] = m[k];
      });
    }
    return out;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return null;
      if (p.config && typeof p.config === 'object') fixConfig(p.config);
      else p.config = null;
      if (Array.isArray(p.schedule)) {
        while (p.schedule.length < 7) p.schedule.push([]);
        const lim = daysAgo(14);
        p.schedule = p.schedule.map((day) => {
          const list = Array.isArray(day) ? day : [];
          return list.filter((s) => s && !(s.once && s.once < lim));
        });
      } else {
        p.schedule = null;
      }
      p.skips = cleanMap(p.skips);
      p.done = cleanMap(p.done);
      return p;
    } catch (e) {
      return null;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        config: state.config,
        schedule: state.schedule,
        viewMode: state.viewMode,
        skips: state.skips,
        done: state.done,
        // Date de la modification : a la synchro Cloud, la version la
        // plus recente gagne (compte.js)
        ts: Date.now()
      }));
      if (window.JustDoAuth && window.JustDoAuth.pushCloud) {
        window.JustDoAuth.pushCloud();
      }
    } catch (e) { /* stockage plein ou bloque */ }
  }

  const saved = loadState();
  const state = {
    config: fixConfig(
      saved && saved.config ? saved.config : defaultConfig()
    ),
    schedule: saved && saved.schedule ? saved.schedule : null,
    skips: saved ? saved.skips : {},
    done: saved ? saved.done : {},
    mode: saved && saved.schedule ? 'board' : 'wizard',
    viewMode: saved && saved.viewMode ? saved.viewMode : 'day',
    activeDay: getTodayIdx(),
    editing: null
  };

  let cachedCols = null;
  let cachedTabs = null;
  let deckRaf = 0;
  /* Cle du dernier tableau construit : meme jour et meme vue = inutile
     de tout reconstruire a la reouverture de la page */
  let bdBuiltKey = '';
  const bdBuildKey = () => dkey(new Date()) + '|' + state.viewMode;



  /* ---------- Messages et double confirmation ---------- */
  let toastEl = null;
  let toastTimer = 0;
  function toast(msg, label, fn) {
    if (toastEl && toastEl.parentNode) {
      toastEl.parentNode.removeChild(toastEl);
    }
    clearTimeout(toastTimer);
    const el = document.createElement('div');
    el.className = 'pl-toast';
    el.setAttribute('role', 'status');
    const sp = document.createElement('span');
    sp.textContent = msg;
    el.appendChild(sp);
    const drop = () => {
      clearTimeout(toastTimer);
      el.classList.add('out');
      setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 240);
    };
    if (label && fn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => { drop(); fn(); };
      el.appendChild(b);
    }
    document.body.appendChild(el);
    toastEl = el;
    toastTimer = setTimeout(drop, 5200);
  }

  function armed(btn, label, run) {
    const text = btn.textContent;
    let on = false;
    let timer = 0;
    btn.onclick = () => {
      if (!on) {
        on = true;
        btn.textContent = label;
        btn.classList.add('is-warn');
        timer = setTimeout(() => {
          on = false;
          btn.textContent = text;
          btn.classList.remove('is-warn');
        }, 3500);
        return;
      }
      clearTimeout(timer);
      run();
    };
  }



  /* ---------- Jours masques, validations, progression ---------- */
  const dateKeyOf = (c) => dkey(dateOf(c));
  const skipsOf = (k) => state.skips[k] || [];
  const isDone = (k, key) => !!(state.done[k] && state.done[k][key]);

  function setDone(k, key, on) {
    if (on) {
      if (!state.done[k]) state.done[k] = {};
      state.done[k][key] = true;
    } else if (state.done[k]) {
      delete state.done[k][key];
      if (!Object.keys(state.done[k]).length) delete state.done[k];
    }
  }
  function addSkip(k, id) {
    if (!state.skips[k]) state.skips[k] = [];
    if (state.skips[k].indexOf(id) === -1) state.skips[k].push(id);
  }
  function removeSkip(k, id) {
    const a = state.skips[k];
    if (!a) return;
    state.skips[k] = a.filter((x) => x !== id);
    if (!state.skips[k].length) delete state.skips[k];
  }
  function isVisible(sl, c) {
    const k = dateKeyOf(c);
    if (sl.once && sl.once !== k) return false;
    return skipsOf(k).indexOf(sl.id) === -1;
  }
  function visibleSlots(c) {
    const all = state.schedule && state.schedule[c] ? state.schedule[c] : [];
    return all.filter((s) => isVisible(s, c)).sort(byStart);
  }
  function unitsOf(sl) {
    if (!TICK[sl.type]) return [];
    const its = sl.items || [];
    if (!its.length) return [sl.id];
    return its.map((x, i) => sl.id + '#' + i);
  }
  function progress(c) {
    const k = dateKeyOf(c);
    let n = 0;
    let d = 0;
    visibleSlots(c).forEach((s) => {
      unitsOf(s).forEach((u) => {
        n++;
        if (isDone(k, u)) d++;
      });
    });
    return { n: n, d: d };
  }
  function progText(p) {
    return p.d + '/' + p.n + ' ' +
      t("validés aujourd'hui", 'done today');
  }
  function updatePill(root) {
    const el = root.querySelector('#pl-prog-tx');
    if (el) el.textContent = progText(progress(getTodayIdx()));
  }



  /* ---------- Plages proposees (suggestion, pas une verite) ---------- */
  function focusTitle() {
    return t('Plage de concentration', 'Focus block');
  }

  function proposeBlocks(slots, cfg, maxNew) {
    const out = [];
    if (maxNew <= 0) return out;
    const wakeM = toMin(cfg.wake);
    let sleepM = toMin(cfg.sleep);
    if (sleepM <= wakeM) sleepM += 1440;
    const limit = sleepM - 60;
    const forced = parseInt(cfg.focusDur, 10) || 0;
    const list = slots.slice().sort(byStart);
    const gaps = [];
    let cursor = wakeM + 30;
    list.forEach((s) => {
      if (s.start > cursor + 15) gaps.push([cursor, s.start]);
      cursor = Math.max(cursor, s.end + 15);
    });
    if (limit > cursor + 15) gaps.push([cursor, limit]);
    for (let g = 0; g < gaps.length; g++) {
      let p = gaps[g][0];
      const e = Math.min(gaps[g][1], limit);
      while (e - p >= 45 && out.length < maxNew) {
        let dur = forced || (e - p >= 95 ? 90 : 60);
        if (p + dur > e) {
          if (forced) break;
          dur = e - p;
        }
        out.push({ start: p, end: p + dur });
        p += dur + 25;
      }
    }
    return out;
  }



  /* ---------- Generation de la semaine ---------- */
  function generateSchedule(cfg) {
    const week = [[], [], [], [], [], [], []];
    const wakeM = toMin(cfg.wake);
    let sleepM = toMin(cfg.sleep);
    if (sleepM <= wakeM) sleepM += 1440;
    const dinM = toMin(cfg.dinner);
    const dinEnd = dinM + (parseInt(cfg.dinnerDur, 10) || 45);
    const add = (d, type, title, start, end) => {
      week[d].push({
        id: uid(), type: type, title: title, start: start, end: end
      });
    };

    for (let d = 0; d < 7; d++) {
      const dc = cfg.days[d];
      add(d, 'sleep',
        t('Réveil & Routine matinale', 'Wake up & Morning routine'),
        wakeM, wakeM + 30);

      if (!dc.freeDay) {
        const ms = toMin(dc.mStart);
        const me = toMin(dc.mEnd);
        if (me > ms) {
          add(d, 'school',
            t('Cours / Travail (Matin)', 'Classes / Work (Morning)'),
            ms, me);
        }
        const lunchS = Math.max(me, 720);
        let lunchE = lunchS + 60;
        if (!dc.freeAfternoon) {
          const as = toMin(dc.aStart);
          const ae = toMin(dc.aEnd);
          lunchE = Math.min(lunchE, as);
          if (lunchE > lunchS + 20) {
            add(d, 'meal', t('Pause déjeuner', 'Lunch break'),
              lunchS, lunchE);
          }
          if (ae > as) {
            add(d, 'school',
              t('Cours / Travail (Après-midi)',
                'Classes / Work (Afternoon)'),
              as, ae);
          }
        } else {
          add(d, 'meal', t('Pause déjeuner', 'Lunch break'), 720, 780);
        }
      } else {
        add(d, 'meal', t('Déjeuner', 'Lunch'), 750, 810);
      }

      if (dinEnd > dinM) {
        add(d, 'meal', t('Dîner & Déconnexion', 'Dinner & Unwind'),
          dinM, dinEnd);
      }
      add(d, 'sleep', t('Sommeil réparateur', 'Deep Sleep'),
        sleepM, sleepM + 60);
    }

    (cfg.hobbies || []).forEach((hb) => {
      const hd = parseInt(hb.day, 10);
      const hs = toMin(hb.start);
      const he = toMin(hb.end);
      if (hd >= 0 && hd < 7 && he > hs) {
        add(hd, 'hobby',
          hb.title || t('Loisir / Temps perso', 'Hobby / Free time'),
          hs, he);
      }
    });

    const sDur = parseInt(cfg.sportDur, 10) || 90;
    if (cfg.sportMode === 'fixed') {
      for (let fd = 0; fd < 7; fd++) {
        const fs = cfg.fixedSport[fd];
        if (fs && fs.enabled) {
          const st = toMin(fs.start);
          const dr = parseInt(fs.duration, 10) || 90;
          add(fd, 'sport',
            t('Séance Sport & Physique', 'Workout & Training'),
            st, st + dr);
        }
      }
    } else {
      const target = Math.min(
        7, Math.max(0, parseInt(cfg.sportCount, 10) || 0)
      );
      const score = (i) => (cfg.days[i].freeDay ? 30 : 0) +
        (cfg.days[i].freeAfternoon ? 15 : 0) + (i >= 5 ? 10 : 0);
      const ranked = [0, 1, 2, 3, 4, 5, 6].sort(
        (a, b) => score(b) - score(a)
      );
      let placed = 0;
      for (let r = 0; r < ranked.length && placed < target; r++) {
        const di = ranked[r];
        const dd = cfg.days[di];
        const cands = dd.freeDay
          ? [630, 960, 1020, 540]
          : dd.freeAfternoon
            ? [900, 990, 1050]
            : [toMin(dd.aEnd) + 30, 1050, wakeM + 30];
        for (let c = 0; c < cands.length; c++) {
          const cs = cands[c];
          const ce = cs + sDur;
          if (cs >= wakeM + 30 && ce <= sleepM - 30 &&
              isFreeRange(week[di], cs, ce)) {
            add(di, 'sport',
              t('Séance Sport (Optimal)', 'Optimal Workout'), cs, ce);
            placed++;
            break;
          }
        }
      }
    }

    const maxN = Math.min(4, Math.max(0, parseInt(cfg.focusMax, 10) || 0));
    for (let pd = 0; pd < 7; pd++) {
      proposeBlocks(week[pd], cfg, maxN).forEach((b) => {
        week[pd].push({
          id: uid(), type: 'prod', title: focusTitle(),
          start: b.start, end: b.end, items: [], auto: true
        });
      });
      week[pd].sort(byStart);
    }
    return week;
  }



  /* ---------- Classes et etiquettes ---------- */
  function slotClass(type) {
    if (type === 'prod') return 'pl-slot-prod';
    if (type === 'sport') return 'pl-slot-sport';
    if (type === 'hobby') return 'pl-slot-hobby';
    if (type === 'school') return 'pl-slot-school';
    if (type === 'meal') return 'pl-slot-meal';
    return 'pl-slot-sleep';
  }

  function slotTag(sl) {
    const type = sl.type;
    if (type === 'prod') {
      return sl.auto ? t('Proposée', 'Suggested') : t('Travail', 'Focus');
    }
    if (type === 'sport') return t('Sport', 'Workout');
    if (type === 'hobby') return t('Loisir / Temps perso', 'Leisure');
    if (type === 'school') return t('Obligation', 'Commitment');
    if (type === 'meal') return t('Énergie', 'Refuel');
    return t('Récupération', 'Recovery');
  }



  /* ---------- Pile de cartes : positions ---------- */
  function calcDeckPos(dayIdx, activeIdx) {
    const diff = dayIdx - activeIdx;
    if (diff >= -2 && diff <= 2) return '' + diff;
    return diff > 2 ? 'far-right' : 'far-left';
  }

  function updateDeckPositions(root) {
    if (deckRaf) cancelAnimationFrame(deckRaf);
    deckRaf = requestAnimationFrame(() => {
      deckRaf = 0;
      const cols = cachedCols || root.querySelectorAll('.pl-deck .pl-day-col');
      for (let i = 0; i < cols.length; i++) {
        const idx = parseInt(cols[i].getAttribute('data-day-col'), 10);
        const next = calcDeckPos(idx, state.activeDay);
        if (cols[i].getAttribute('data-pos') !== next) {
          cols[i].setAttribute('data-pos', next);
        }
      }
      const tabs = cachedTabs || root.querySelectorAll('.pl-day-tab');
      for (let j = 0; j < tabs.length; j++) {
        const ti = parseInt(tabs[j].getAttribute('data-day-tab'), 10);
        tabs[j].classList.toggle('active', ti === state.activeDay);
      }
    });
  }

  function stepDay(delta, root) {
    const next = Math.max(0, Math.min(6, state.activeDay + delta));
    if (next !== state.activeDay) {
      state.activeDay = next;
      updateDeckPositions(root);
    }
  }

  function render() {
    const root = document.getElementById('plan-view');
    if (!root) return;
    if (state.mode === 'wizard' || !state.schedule) renderWizard(root, true);
    else renderBoard(root, true);
  }
  window.planShow = render;



  /* ---------- Assistant de configuration ---------- */
  const opt = (v, label, sel) => '<option value="' + v + '"' +
    (sel ? ' selected' : '') + '>' + label + '</option>';
  const timeIn = (attrs, v) => '<input type="time" class="pl-input" ' +
    attrs + ' value="' + esc(v) + '">';
  const row = (label, inner) => '<div class="pl-field-row"><label>' +
    label + '</label>' + inner + '</div>';
  const card = (n, title, sub, body) => '<div class="pl-card">' +
    '<h3 class="pl-card-title"><span class="pl-step-num">' + n +
    '</span>' + title + '</h3><p class="pl-card-sub">' + sub + '</p>' +
    body + '</div>';

  function dayRowHtml(i, d, names) {
    const wk = i >= 5;
    let h = '<div class="pl-day-row' + (wk ? ' is-weekend' : '') + '">' +
      '<div class="pl-day-top"><span class="pl-day-name">' + names[i] +
      (wk ? '<span class="pl-wk-badge">' + t('Week-end', 'Weekend') + '</span>' : '') +
      '</span><div class="pl-day-toggles">' +
      '<label class="pl-chip-check"><input type="checkbox" data-day="' +
      i + '" data-field="freeAfternoon" ' +
      (d.freeAfternoon ? 'checked ' : '') + (d.freeDay ? 'disabled' : '') +
      '><span>' + t('Après-midi libre', 'Free afternoon') +
      '</span></label>' +
      '<label class="pl-chip-check"><input type="checkbox" data-day="' +
      i + '" data-field="freeDay" ' + (d.freeDay ? 'checked' : '') +
      '><span>' + t('Journée libre', 'Free day') + '</span></label>' +
      '</div></div>';
    if (!d.freeDay) {
      const at = (f) => 'data-day="' + i + '" data-field="' + f + '"';
      h += '<div class="pl-day-times"><div class="pl-time-grp"><span>' +
        t('Matin (Début - Fin)', 'Morning') +
        '</span><div class="pl-time-pair">' +
        timeIn(at('mStart'), d.mStart) + timeIn(at('mEnd'), d.mEnd) +
        '</div></div>';
      if (!d.freeAfternoon) {
        h += '<div class="pl-time-grp"><span>' +
          t('Après-midi (Début - Fin)', 'Afternoon') +
          '</span><div class="pl-time-pair">' +
          timeIn(at('aStart'), d.aStart) + timeIn(at('aEnd'), d.aEnd) +
          '</div></div>';
      }
      h += '</div>';
    }
    return h + '</div>';
  }

  function sportHtml(cfg, names) {
    const durs = [45, 60, 90, 120];
    if (cfg.sportMode === 'auto') {
      return row(t('Séances par semaine', 'Workouts per week'),
        '<select class="pl-select" id="pl-sport-count">' +
        [0, 1, 2, 3, 4, 5, 6, 7].map((n) => opt(
          n, n + ' ' + t('séances', 'sessions'),
          Number(cfg.sportCount) === n
        )).join('') + '</select>') +
        row(t("Durée d'une séance", 'Workout duration'),
          '<select class="pl-select" id="pl-sport-dur">' +
          durs.map((m) => opt(
            m, m + ' min', Number(cfg.sportDur) === m
          )).join('') + '</select>');
    }
    let h = '<div class="pl-fixed-sport-list">';
    for (let s = 0; s < 7; s++) {
      const fs = cfg.fixedSport[s];
      const at = (f) => 'data-fs-day="' + s + '" data-fs-field="' + f + '"';
      h += '<div class="pl-fixed-sport-row">' +
        '<label class="pl-chip-check"><input type="checkbox" ' +
        at('enabled') + (fs.enabled ? ' checked' : '') + '><span>' +
        names[s] + '</span></label>' +
        (fs.enabled
          ? '<div class="pl-time-pair">' + timeIn(at('start'), fs.start) +
            '<select class="pl-select" ' + at('duration') + '>' +
            durs.map((m) => opt(
              m, m + 'm', Number(fs.duration) === m
            )).join('') + '</select></div>'
          : '<span class="pl-rest" style="font-size:.76rem;' +
            'color:var(--mut)">' + t('Repos', 'Rest') + '</span>') +
        '</div>';
    }
    return h + '</div>';
  }

  function hobbyRowHtml(hb, h, names) {
    const at = (f) => 'data-hb-idx="' + h + '" data-hb-field="' + f + '"';
    return '<div class="pl-hobby-row"><select class="pl-select" ' +
      at('day') + '>' + names.map((nm, i) => opt(
        i, nm.slice(0, 3), Number(hb.day) === i
      )).join('') + '</select>' +
      '<input type="text" class="pl-input" maxlength="60" ' +
      'style="flex:1;min-width:90px" ' + at('title') + ' value="' +
      esc(hb.title) + '">' + timeIn(at('start'), hb.start) +
      timeIn(at('end'), hb.end) +
      '<button type="button" class="pl-btn pl-btn-danger" ' +
      'style="padding:6px 10px" data-hb-del="' + h + '">×</button></div>';
  }

  function focusHtml(cfg) {
    return row(t('Plages proposées par jour', 'Suggested blocks per day'),
      '<select class="pl-select" id="pl-focus-max">' +
      [0, 1, 2, 3, 4].map((n) => opt(
        n, n, Number(cfg.focusMax) === n
      )).join('') + '</select>') +
      row(t("Durée d'une plage", 'Block length'),
        '<select class="pl-select" id="pl-focus-dur">' +
        [0, 45, 60, 90].map((m) => opt(
          m, m ? m + ' min' : 'Auto', Number(cfg.focusDur) === m
        )).join('') + '</select>');
  }

  function renderWizard(root, anim) {
    bdBuiltKey = '';
    root.classList.toggle('pl-enter', !!anim);
    const cfg = state.config;
    const names = daysList();
    let days = '';
    for (let i = 0; i < 7; i++) days += dayRowHtml(i, cfg.days[i], names);
    let hobbies = '';
    for (let h = 0; h < cfg.hobbies.length; h++) {
      hobbies += hobbyRowHtml(cfg.hobbies[h], h, names);
    }
    const presets = PRESETS.map((p) => '<button type="button" ' +
      'class="pl-preset-chip" data-preset="' + esc(t(p[0], p[3])) + '">' +
      t(p[1], p[2]) + '</button>').join('');
    const seg = '<div class="pl-seg"><button type="button" ' +
      'data-sport-mode="auto" class="' +
      (cfg.sportMode === 'auto' ? 'active' : '') + '">' +
      t('Placement Optimal', 'Optimal Auto') + '</button>' +
      '<button type="button" data-sport-mode="fixed" class="' +
      (cfg.sportMode === 'fixed' ? 'active' : '') + '">' +
      t('Horaires Fixes', 'Fixed Times') + '</button></div>';

    const c1 = card(1, t('Rythme biologique & Repas', 'Bio Rhythm & Meals'),
      t("Fixe tes repères. Ton sommeil est protégé : aucune plage n'est " +
        "proposée dans l'heure qui précède le coucher.",
        'Set your anchors. Your sleep is protected: no block is ' +
        'suggested in the hour before bedtime.'),
      row(t('Heure de réveil', 'Wake-up time'),
        timeIn('id="pl-wake"', cfg.wake)) +
      row(t('Heure du dîner', 'Dinner time'),
        timeIn('id="pl-dinner"', cfg.dinner)) +
      row(t('Heure de coucher', 'Bedtime'),
        timeIn('id="pl-sleep"', cfg.sleep)));
    const c2 = card(2, t('Sport & Entraînement', 'Workouts & Training'),
      t('Placement automatique ou horaires fixes sur les 7 jours.',
        'Automatic placement or fixed times across all 7 days.'),
      seg + sportHtml(cfg, names));
    const c3 = card(3,
      t('Cours / Travail (Lundi au Dimanche)', 'Classes / Work (7 days)'),
      t('Le week-end est en journée libre par défaut.',
        'Weekends default to a free day.'),
      '<div class="pl-days-cfg">' + days + '</div>');
    const c4 = card(4, t('Loisirs & Temps perso', 'Hobbies & Free Time'),
      t('Bloque tes créneaux de détente : les plages proposées se ' +
        'placent autour, sans jamais les écraser.',
        'Lock in your leisure blocks: suggested blocks are placed ' +
        'around them.'),
      '<div class="pl-hobby-presets">' + presets + '</div>' +
      '<div class="pl-hobby-list">' + hobbies + '</div>' +
      '<button type="button" class="pl-btn" id="pl-add-hobby" ' +
      'style="margin-top:10px;width:100%">+ ' +
      t('Ajouter un créneau loisir', 'Add a leisure slot') + '</button>');
    const c5 = card(5,
      t('Plages de concentration', 'Focus blocks'),
      t("L'app te propose des plages de travail dans tes temps libres. " +
        'Ce sont des suggestions : tu écris tes tâches et tu peux ' +
        'tout changer ensuite.',
        'The app suggests work blocks in your free time. They are ' +
        'suggestions: you write your tasks and can change everything ' +
        'afterwards.'),
      focusHtml(cfg));

    root.innerHTML = '<div class="pl-head"><div class="pl-title-wrap"><h2>' +
      t('Planifier la discipline', 'Plan Discipline') + '</h2><p>' +
      t("Dis-nous ton rythme : l'app te propose des plages de " +
        'concentration. Tu gardes la main sur tout.',
        'Tell us your rhythm: the app suggests focus blocks. You ' +
        'stay in control of everything.') +
      '</p></div><div class="pl-head-actions">' +
      (state.schedule
        ? '<button class="pl-btn" id="pl-cancel-wiz">' +
          t('Retour au planning', 'Back to schedule') + '</button>'
        : '') +
      '<button class="pl-btn pl-btn-primary" id="pl-generate-btn">' +
      t('Générer mon emploi du temps', 'Generate my schedule') +
      '</button></div></div><div class="pl-wiz-grid">' +
      c1 + c2 + c3 + c4 + c5 + '</div>';

    bindWizardEvents(root);
  }

  function syncTopInputs(root) {
    const w = root.querySelector('#pl-wake');
    const d = root.querySelector('#pl-dinner');
    const s = root.querySelector('#pl-sleep');
    if (w) state.config.wake = w.value;
    if (d) state.config.dinner = d.value;
    if (s) state.config.sleep = s.value;
  }

  function bindWizardEvents(root) {
    const txt = (sel, key) => {
      const el = root.querySelector(sel);
      if (el) el.onchange = () => { state.config[key] = el.value; };
    };
    const num = (sel, key) => {
      const el = root.querySelector(sel);
      if (el) {
        el.onchange = () => {
          state.config[key] = parseInt(el.value, 10);
        };
      }
    };
    txt('#pl-wake', 'wake');
    txt('#pl-dinner', 'dinner');
    txt('#pl-sleep', 'sleep');
    num('#pl-sport-count', 'sportCount');
    num('#pl-sport-dur', 'sportDur');
    num('#pl-focus-max', 'focusMax');
    num('#pl-focus-dur', 'focusDur');

    root.querySelectorAll('[data-sport-mode]').forEach((b) => {
      b.onclick = () => {
        syncTopInputs(root);
        state.config.sportMode = b.getAttribute('data-sport-mode');
        renderWizard(root);
      };
    });

    root.querySelectorAll('[data-day]').forEach((el) => {
      el.onchange = () => {
        syncTopInputs(root);
        const i = parseInt(el.getAttribute('data-day'), 10);
        const f = el.getAttribute('data-field');
        if (el.type === 'checkbox') {
          state.config.days[i][f] = el.checked;
          renderWizard(root);
        } else {
          state.config.days[i][f] = el.value;
        }
      };
    });

    root.querySelectorAll('[data-fs-day]').forEach((el) => {
      el.onchange = () => {
        syncTopInputs(root);
        const i = parseInt(el.getAttribute('data-fs-day'), 10);
        const f = el.getAttribute('data-fs-field');
        if (el.type === 'checkbox') {
          state.config.fixedSport[i][f] = el.checked;
          renderWizard(root);
        } else {
          state.config.fixedSport[i][f] = el.value;
        }
      };
    });

    root.querySelectorAll('[data-hb-idx]').forEach((el) => {
      el.onchange = () => {
        const i = parseInt(el.getAttribute('data-hb-idx'), 10);
        const f = el.getAttribute('data-hb-field');
        state.config.hobbies[i][f] = f === 'day'
          ? parseInt(el.value, 10) : el.value;
      };
    });

    root.querySelectorAll('[data-hb-del]').forEach((b) => {
      b.onclick = () => {
        syncTopInputs(root);
        const i = parseInt(b.getAttribute('data-hb-del'), 10);
        state.config.hobbies.splice(i, 1);
        renderWizard(root);
      };
    });

    root.querySelectorAll('[data-preset]').forEach((b) => {
      b.onclick = () => {
        syncTopInputs(root);
        const p = b.getAttribute('data-preset').split('|');
        state.config.hobbies.push({
          title: p[0], day: parseInt(p[1], 10), start: p[2], end: p[3]
        });
        renderWizard(root);
      };
    });

    const addHb = root.querySelector('#pl-add-hobby');
    if (addHb) {
      addHb.onclick = () => {
        syncTopInputs(root);
        state.config.hobbies.push({
          day: 5, title: t('Loisir / Détente', 'Hobby / Chill'),
          start: '15:00', end: '17:00'
        });
        renderWizard(root);
      };
    }

    const cancel = root.querySelector('#pl-cancel-wiz');
    if (cancel) {
      cancel.onclick = () => {
        state.mode = 'board';
        renderBoard(root, true);
      };
    }

    const gen = root.querySelector('#pl-generate-btn');
    if (gen) {
      const run = () => {
        syncTopInputs(root);
        state.schedule = generateSchedule(state.config);
        state.skips = {};
        state.done = {};
        state.mode = 'board';
        state.viewMode = 'day';
        state.activeDay = getTodayIdx();
        saveState();
        renderBoard(root, true);
      };
      if (state.schedule) {
        armed(gen, t('Confirmer ? (remplace tout)',
          'Confirm? (replaces all)'), run);
      } else {
        gen.onclick = run;
      }
    }
  }
/* === fin de la partie 1 (la partie 2 suit) === */
/* === partie 2 : tableau, gestes, fenetre, demarrage === */

  const bdSvg = (d, s) =>
    '<svg viewBox="0 0 24 24" width="' + (s || 16) + '" height="' +
    (s || 16) + '" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    d + '</svg>';

  const BD_ICO = {
    plus: bdSvg('<path d="M12 5v14M5 12h14"/>'),
    prev: bdSvg('<path d="M15 5l-7 7 7 7"/>', 18),
    next: bdSvg('<path d="M9 5l7 7-7 7"/>', 18),
    week: bdSvg('<rect x="3" y="4" width="18" height="17" rx="3"/>' +
      '<path d="M3 9h18M8 2v4M16 2v4"/>'),
    day: bdSvg('<rect x="4" y="3" width="16" height="18" rx="3"/>' +
      '<path d="M8 8h8M8 12h8M8 16h5"/>'),
    cog: bdSvg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/>' +
      '<circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
    redo: bdSvg('<path d="M20 11a8 8 0 1 0-2.3 6"/>' +
      '<path d="M20 4v7h-7"/>'),
    trash: bdSvg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13"/>' +
      '<path d="M9 7V4h6v3"/>'),
    close: bdSvg('<path d="M6 6l12 12M18 6L6 18"/>')
  };

  const BD_NAV_ICO = bdSvg('<rect x="3" y="4" width="18" height="17" ' +
    'rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>', 20);

  const BD_CATS = ['prod', 'sport', 'hobby', 'school', 'meal', 'sleep'];

  let bdMoved = false;
  let bdLast = 0;
  let bdFocusBack = null;
  let bdTimer = 0;

  const bdRoot = () => document.getElementById('plan-view');

  const bdCalm = () =>
    document.documentElement.classList.contains('perf-mode') ||
    (window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const bdSlots = (c) => {
    if (!Array.isArray(state.schedule)) state.schedule = [];
    if (!Array.isArray(state.schedule[c])) state.schedule[c] = [];
    return state.schedule[c];
  };

  const bdSort = (arr) => arr.sort((a, b) => a.start - b.start);

  const bdDur = (sl) =>
    sl.end > sl.start ? sl.end - sl.start : sl.end + 1440 - sl.start;

  const bdTick = (sl) => !!TICK[sl.type];

  const bdKeys = (sl) => {
    const n = Array.isArray(sl.items) ? sl.items.length : 0;
    if (!n) return [sl.id];
    return sl.items.map((_, i) => sl.id + '#' + i);
  };

  const bdCatLabel = (type) => {
    const m = {
      prod: t('Travail', 'Focus'),
      sport: 'Sport',
      hobby: t('Loisir', 'Leisure'),
      school: t('Cours', 'Class'),
      meal: t('Repas', 'Meal'),
      sleep: t('Sommeil', 'Sleep')
    };
    return m[type] || type;
  };

  const bdDayWord = (c) =>
    c === getTodayIdx() ? t("aujourd'hui", 'today')
      : t('ce jour', 'this day');

  const bdParse = (v) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(v || '');
    if (!m) return null;
    const h = Number(m[1]);
    const mi = Number(m[2]);
    if (h > 23 || mi > 59) return null;
    return h * 60 + mi;
  };

  const bdSig = (c) => {
    const nm = nowMin();
    return visibleSlots(c).map((sl) =>
      (nm >= sl.end ? 'p' : nm >= sl.start ? 'n' : 'f')).join('');
  };

  const bdRatio = (start, end) => {
    const r = (nowMin() - start) / Math.max(1, end - start);
    return Math.max(0, Math.min(1, r)).toFixed(3);
  };

  /* ---------- statistiques ---------- */

  const bdHours = (m) =>
    String(Math.round(m / 6) / 10).replace('.', t(',', '.')) + ' h';

  const bdStatsHtml = () => {
    let work = 0;
    let hobby = 0;
    let sport = 0;
    for (let c = 0; c < 7; c++) {
      visibleSlots(c).forEach((sl) => {
        if (sl.type === 'prod') work += bdDur(sl);
        else if (sl.type === 'hobby') hobby += bdDur(sl);
        else if (sl.type === 'sport') sport++;
      });
    }
    const one = (v, l) =>
      '<div class="pl-stat"><b>' + v + '</b><span>' + l + '</span></div>';
    return one(bdHours(work), t('Deep Work / Travail', 'Deep work / Focus')) +
      one(String(sport), t('Séances de sport', 'Workouts')) +
      one(bdHours(hobby), t('Loisirs', 'Leisure'));
  };

  const bdRefreshStats = (root) => {
    const el = root.querySelector('#pl-stats');
    if (el) el.innerHTML = bdStatsHtml();
  };

  /* ---------- carte de jour ---------- */

  const bdChkHtml = (key, on, c, dis, label) =>
    '<button type="button" class="pl-chk' + (on ? ' on' : '') +
    '" data-check="' + esc(key) + '" data-day="' + c +
    '" aria-pressed="' + on + '"' + dis + ' aria-label="' +
    esc(label) + '">' + CHECK + '</button>';

  const bdSlotHtml = (sl, c) => {
    const k = dateKeyOf(c);
    const today = c === getTodayIdx();
    const nm = nowMin();
    const tick = bdTick(sl);
    const keys = bdKeys(sl);
    const dis = c > getTodayIdx() ? ' disabled' : '';
    const items = Array.isArray(sl.items) ? sl.items : [];
    const done = tick && keys.every((x) => isDone(k, x));
    const now = today && nm >= sl.start && nm < sl.end;
    const title = sl.title || '';
    const cls = ['pl-slot', slotClass(sl.type)];
    if (done) cls.push('is-done');
    if (now) cls.push('is-now');
    else if (today && nm >= sl.end) cls.push('is-past');
    if (sl.once) cls.push('is-once');
    if (sl.auto) cls.push('is-auto');
    const tg = String(slotTag(sl) || '');
    const tagH = /^\s*</.test(tg) ? tg
      : '<span class="pl-tag">' + esc(tg) + '</span>';
    const onceH = sl.once
      ? '<span class="pl-tag pl-tag-once">' + t('Ce jour', 'This day') +
        '</span>' : '';
    let h = '<div class="' + cls.join(' ') + '" data-slot="' +
      esc(sl.id) + '" data-start="' + sl.start + '" data-end="' +
      sl.end + '">';
    h += '<div class="pl-slot-row">' +
      '<button type="button" class="pl-slot-main" data-edit="' +
      esc(sl.id) + '" data-day="' + c + '" aria-label="' +
      esc(t('Modifier', 'Edit') + ' ' + title) + '">' +
      '<span class="pl-slot-time"><b>' + toHHMM(sl.start) + '</b><em>' +
      toHHMM(sl.end) + '</em></span>' +
      '<span class="pl-slot-txt"><span class="pl-slot-title">' +
      esc(title) + '</span><span class="pl-slot-meta"><span>' +
      fmtDur(bdDur(sl)) + '</span>' + tagH + onceH + '</span></span>' +
      '</button>';
    if (tick && !items.length) {
      h += bdChkHtml(sl.id, isDone(k, sl.id), c, dis,
        t('Valider', 'Mark done') + ' ' + title);
    }
    h += '</div>';
    if (items.length) {
      h += '<ul class="pl-items">';
      items.forEach((tx, i) => {
        const key = sl.id + '#' + i;
        const txt = esc(String(tx));
        if (!tick) {
          h += '<li class="pl-item"><span class="pl-dot"></span>' +
            '<span class="pl-item-tx">' + txt + '</span></li>';
          return;
        }
        const on = isDone(k, key);
        h += '<li class="pl-item"><button type="button" ' +
          'class="pl-item-btn' + (on ? ' on' : '') + '" data-check="' +
          esc(key) + '" data-day="' + c + '" aria-pressed="' + on +
          '"' + dis + '><span class="pl-box">' + CHECK + '</span>' +
          '<span class="pl-item-tx">' + txt + '</span></button></li>';
      });
      h += '</ul>';
    }
    if (now) {
      h += '<span class="pl-now-bar"><i style="transform:scaleX(' +
        bdRatio(sl.start, sl.end) + ')"></i></span>';
    }
    return h + '</div>';
  };

  const bdSkipped = (c) => {
    const k = dateKeyOf(c);
    const raw = skipsOf(k) || [];
    const ids = Array.isArray(raw) ? raw : Object.keys(raw);
    if (!ids.length) return '';
    const list = bdSlots(c).filter((sl) =>
      ids.indexOf(sl.id) >= 0 && (!sl.once || sl.once === k));
    if (!list.length) return '';
    let h = '<div class="pl-skipped"><div class="pl-skipped-t">' +
      t('Retirés pour ce jour', 'Removed for this day') + '</div>';
    bdSort(list.slice()).forEach((sl) => {
      h += '<div class="pl-skip-row"><span><b>' + toHHMM(sl.start) +
        '</b> ' + esc(sl.title || '') + '</span>' +
        '<button type="button" class="pl-mini" data-restore="' +
        esc(sl.id) + '" data-day="' + c + '">' + BD_ICO.redo +
        '<span>' + t('Rétablir', 'Restore') + '</span></button></div>';
    });
    return h + '</div>';
  };

  const bdDayInner = (c, week) => {
    const today = c === getTodayIdx();
    const p = progress(c);
    const tag = week ? 'button' : 'div';
    const attr = week ? ' type="button" data-week-open="' + c + '"' : '';
    const sug = t('Suggérer des plages de concentration',
      'Suggest focus blocks');
    const add = t('Ajouter une plage', 'Add a block');
    let h = '<div class="pl-day-head">' +
      '<' + tag + ' class="pl-day-id"' + attr + '>' +
      '<span class="pl-day-name">' + esc(daysList()[c]) + '</span>' +
      '<span class="pl-day-date">' + esc(fmtDate(c)) + '</span>' +
      '</' + tag + '>' +
      (today ? '<span class="pl-today">' + t("Aujourd'hui", 'Today') +
        '</span>' : '') +
      (p.d ? '<span class="pl-day-prog">' + p.d + '/' + p.n + '</span>'
        : '') +
      '<div class="pl-day-actions">' +
      '<button type="button" class="pl-mini pl-suggest" ' +
      'data-suggest-day="' + c + '" title="' + esc(sug) +
      '" aria-label="' + esc(sug) + '">' + SPARK + '<span>' +
      t('Suggérer', 'Suggest') + '</span></button>' +
      '<button type="button" class="pl-mini pl-add" data-add-day="' + c +
      '" title="' + esc(add) + '" aria-label="' + esc(add) + '">' +
      BD_ICO.plus + '</button></div></div>';
    const slots = bdSort(visibleSlots(c).slice());
    h += '<div class="pl-day-body" style="position:relative" ' +
      'data-sig="' + bdSig(c) + '">';
    if (!slots.length) {
      h += '<div class="pl-empty">' +
        t('Rien de prévu. Ajoute une plage avec +.',
          'Nothing planned. Add a block with +.') + '</div>';
    } else {
      slots.forEach((sl) => { h += bdSlotHtml(sl, c); });
    }
    return h + bdSkipped(c) + '</div>';
  };

  const bdDeckHtml = () => {
    const names = daysList();
    let h = '<div class="pl-deck-stage" id="pl-deck-stage" data-noswipe>' +
      '<div class="pl-deck">';
    for (let c = 0; c < 7; c++) {
      /* position finale des le rendu : evite que les 7 cartes partent
         toutes du centre et s'animent en meme temps a chaque ouverture */
      h += '<article class="pl-day-col" data-day-col="' + c +
        '" data-pos="' + calcDeckPos(c, state.activeDay) +
        '" aria-label="' + esc(names[c]) + '">' +
        bdDayInner(c, false) + '</article>';
    }
    return h + '</div></div>';
  };

  const bdWeekHtml = () => {
    let h = '<div class="pl-week-grid" id="pl-week-grid">';
    for (let c = 0; c < 7; c++) {
      h += '<article class="pl-week-col' +
        (c === getTodayIdx() ? ' is-today' : '') + '" data-week-col="' +
        c + '">' + bdDayInner(c, true) + '</article>';
    }
    return h + '</div>';
  };

  const bdNavHtml = () => {
    const sd = shortDays();
    let tabs = '';
    for (let c = 0; c < 7; c++) {
      tabs += '<button type="button" class="pl-day-tab' +
        (c === state.activeDay ? ' active' : '') + '" data-day-tab="' +
        c + '"' + (c === getTodayIdx() ? ' data-today="1"' : '') + '>' +
        esc(sd[c]) + '</button>';
    }
    return '<div class="pl-day-nav">' +
      '<button type="button" class="pl-arrow-btn" id="pl-prev-day" ' +
      'aria-label="' + esc(t('Jour précédent', 'Previous day')) + '">' +
      BD_ICO.prev + '</button>' +
      '<div class="pl-day-tabs">' + tabs + '</div>' +
      '<button type="button" class="pl-arrow-btn" id="pl-next-day" ' +
      'aria-label="' + esc(t('Jour suivant', 'Next day')) + '">' +
      BD_ICO.next + '</button></div>';
  };

  /* ---------- rafraichissements partiels ---------- */

  function bdRefreshDay(c, root) {
    const sel = '[data-day-col="' + c + '"],[data-week-col="' + c + '"]';
    const col = root.querySelector(sel);
    if (!col) return;
    const old = col.querySelector('.pl-day-body');
    const keep = old ? old.scrollTop : 0;
    col.innerHTML = bdDayInner(c, col.hasAttribute('data-week-col'));
    const nb = col.querySelector('.pl-day-body');
    if (nb) nb.scrollTop = keep;
    bdRefreshStats(root);
    updatePill(root);
  }

  function bdScrollNow(root, smooth) {
    const c = getTodayIdx();
    const sel = '[data-day-col="' + c + '"],[data-week-col="' + c + '"]';
    const col = root.querySelector(sel);
    if (!col) return;
    const body = col.querySelector('.pl-day-body');
    const tgt = col.querySelector('.pl-slot.is-now') ||
      col.querySelector('.pl-slot:not(.is-past)');
    if (!body || !tgt) return;
    const top = Math.max(0, tgt.offsetTop - 56);
    if (smooth && !bdCalm() && body.scrollTo) {
      body.scrollTo({ top, behavior: 'smooth' });
    } else {
      body.scrollTop = top;
    }
  }

  /* Page visible ? (sans offsetParent, qui force une mise en page) */
  const bdVisible = (root) => !document.hidden &&
    !root.classList.contains('hidden') && root.style.display !== 'none';

  function bdTickNow() {
    const root = bdRoot();
    if (!root || state.mode !== 'board' || !bdVisible(root)) return;
    if (state.editing) return;
    const c = getTodayIdx();
    const sel = '[data-day-col="' + c + '"],[data-week-col="' + c + '"]';
    const col = root.querySelector(sel);
    const body = col && col.querySelector('.pl-day-body');
    if (!body) return;
    if (body.getAttribute('data-sig') !== bdSig(c)) {
      bdRefreshDay(c, root);
      return;
    }
    const nowEl = body.querySelector('.pl-slot.is-now');
    const bar = body.querySelector('.pl-now-bar i');
    if (nowEl && bar) {
      const s = Number(nowEl.getAttribute('data-start'));
      const e = Number(nowEl.getAttribute('data-end'));
      bar.style.transform = 'scaleX(' + bdRatio(s, e) + ')';
    }
  }

  /* ---------- actions ---------- */

  function bdToggle(el, root) {
    if (el.disabled) return;
    const c = Number(el.getAttribute('data-day'));
    const key = el.getAttribute('data-check');
    const k = dateKeyOf(c);
    const on = !isDone(k, key);
    setDone(k, key, on);
    saveState();
    el.classList.toggle('on', on);
    el.setAttribute('aria-pressed', String(on));
    if (on) {
      /* relance de l'animation sans lecture de layout forcee
         (avant : void el.offsetWidth sur tout le deck) */
      el.classList.remove('pop');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.classList.add('pop');
        clearTimeout(el._popT);
        el._popT = setTimeout(() => el.classList.remove('pop'), 600);
      }));
      if (navigator.vibrate) navigator.vibrate(8);
    }
    const slot = el.closest('.pl-slot');
    if (slot) {
      const all = slot.querySelectorAll('[data-check]');
      let ok = all.length > 0;
      all.forEach((b) => { if (!b.classList.contains('on')) ok = false; });
      slot.classList.toggle('is-done', ok);
    }
    const col = el.closest('[data-day-col],[data-week-col]');
    const pr = col && col.querySelector('.pl-day-prog');
    const p = progress(c);
    if (pr) pr.textContent = p.d + '/' + p.n;
    updatePill(root);
  }

  function bdSuggest(c, root) {
    const cfg = state.config;
    const cur = visibleSlots(c);
    const have = cur.filter((s) => s.type === 'prod').length;
    const maxNew = Math.max(0, (Number(cfg.focusMax) || 4) - have);
    if (!maxNew) {
      toast(t('Nombre maximum de plages atteint pour ce jour.',
        'Maximum number of blocks reached for this day.'));
      return;
    }
    const props = proposeBlocks(cur, cfg, maxNew) || [];
    if (!props.length) {
      toast(t('Aucune plage libre à proposer ce jour.',
        'No free block to suggest on this day.'));
      return;
    }
    const added = props.map((p) => ({
      id: uid(),
      type: 'prod',
      title: focusTitle(),
      start: p.start,
      end: p.end,
      items: [],
      auto: true
    }));
    const arr = bdSlots(c);
    added.forEach((s) => arr.push(s));
    bdSort(arr);
    saveState();
    bdRefreshDay(c, root);
    const n = added.length;
    const msg = t(n > 1 ? n + ' plages ajoutées' : '1 plage ajoutée',
      n > 1 ? n + ' blocks added' : '1 block added');
    toast(msg, t('Annuler', 'Undo'), () => {
      const ids = added.map((s) => s.id);
      state.schedule[c] = bdSlots(c).filter((s) => ids.indexOf(s.id) < 0);
      saveState();
      const r = bdRoot();
      if (r) bdRefreshDay(c, r);
    });
  }

  function bdOpenEditor(c, id, root) {
    bdFocusBack = document.activeElement;
    state.editing = { day: c, id: id || null };
    openModalOnly(root);
  }

  function bdOnClick(e, root) {
    const q = (s) => e.target.closest(s);
    let el = q('[data-check]');
    if (el) { bdToggle(el, root); return; }
    el = q('[data-restore]');
    if (el) {
      const c = Number(el.getAttribute('data-day'));
      removeSkip(dateKeyOf(c), el.getAttribute('data-restore'));
      saveState();
      bdRefreshDay(c, root);
      return;
    }
    el = q('[data-suggest-day]');
    if (el) { bdSuggest(Number(el.getAttribute('data-suggest-day')), root); return; }
    el = q('[data-add-day]');
    if (el) {
      bdOpenEditor(Number(el.getAttribute('data-add-day')), null, root);
      return;
    }
    el = q('[data-edit]');
    if (el) {
      bdOpenEditor(Number(el.getAttribute('data-day')),
        el.getAttribute('data-edit'), root);
      return;
    }
    el = q('[data-week-open]');
    if (el) {
      state.activeDay = Number(el.getAttribute('data-week-open'));
      state.viewMode = 'day';
      saveState();
      renderBoard(root, true);
      return;
    }
    el = q('[data-day-tab]');
    if (el) {
      state.activeDay = Number(el.getAttribute('data-day-tab'));
      updateDeckPositions(root);
      return;
    }
    el = q('.pl-day-col');
    if (el) {
      const p = Number(el.getAttribute('data-pos'));
      if (p && Math.abs(p) <= 2) stepDay(p, root);
    }
  }

  /* ---------- gestes sur la pile de cartes ---------- */

  function bdBindDeck(root) {
    const stage = root.querySelector('#pl-deck-stage');
    if (!stage) return;
    stage.setAttribute('data-noswipe', '');
    stage.style.touchAction = 'pan-y';
    let sx = 0;
    let sy = 0;
    let st = 0;
    let dx = 0;
    let dir = '';
    let down = false;
    let card = null;
    let wheelAt = 0;
    let dragRaf = 0;

    /* une seule ecriture de transform par image, meme si le doigt
       envoie plusieurs touchmove entre deux images (ecran 120 Hz) */
    const paintDrag = () => {
      dragRaf = 0;
      if (!card || dir !== 'h') return;
      card.style.transform = 'perspective(1200px) translate3d(' + dx +
        'px,0,0) scale(1) rotateY(0deg) rotate(' +
        (dx / 40).toFixed(2) + 'deg)';
    };

    const begin = (x, y) => {
      sx = x; sy = y; st = Date.now(); dx = 0; dir = ''; down = true;
      bdMoved = false;
      card = stage.querySelector('.pl-day-col[data-pos="0"]');
    };
    const move = (x, y) => {
      if (!down) return;
      const mx = x - sx;
      const my = y - sy;
      if (!dir) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        dir = Math.abs(mx) > Math.abs(my) * 1.2 ? 'h' : 'v';
        if (dir === 'h' && card) {
          card.style.transition = 'none';
          /* calque prepare seulement pendant le glissement */
          card.style.willChange = 'transform';
        }
      }
      if (dir !== 'h') return;
      dx = mx;
      bdMoved = true;
      if (card && !dragRaf) dragRaf = requestAnimationFrame(paintDrag);
    };
    const end = () => {
      if (!down) return;
      down = false;
      if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = 0; }
      if (card) {
        card.style.transition = '';
        card.style.transform = '';
        card.style.willChange = '';
      }
      if (dir === 'h') {
        const fast = Date.now() - st < 300 && Math.abs(dx) > 28;
        if (Math.abs(dx) > 64 || fast) stepDay(dx < 0 ? 1 : -1, root);
      }
      dir = '';
      dx = 0;
      setTimeout(() => { bdMoved = false; }, 60);
    };

    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      begin(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    stage.addEventListener('touchmove', (e) => {
      if (e.touches.length !== 1) return;
      move(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    stage.addEventListener('touchend', end, { passive: true });
    stage.addEventListener('touchcancel', end, { passive: true });

    stage.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('input,textarea,select')) return;
      begin(e.clientX, e.clientY);
      const mv = (ev) => move(ev.clientX, ev.clientY);
      const up = () => {
        window.removeEventListener('mousemove', mv);
        window.removeEventListener('mouseup', up);
        end();
      };
      window.addEventListener('mousemove', mv);
      window.addEventListener('mouseup', up);
    });

    stage.addEventListener('click', (e) => {
      if (bdMoved) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, true);

    stage.addEventListener('wheel', (e) => {
      const ax = Math.abs(e.deltaX);
      const ay = Math.abs(e.deltaY);
      if (ax < 24 || ax < ay * 1.4) return;
      e.preventDefault();
      const now = Date.now();
      if (now - wheelAt < 380) return;
      wheelAt = now;
      stepDay(e.deltaX > 0 ? 1 : -1, root);
    }, { passive: false });
  }

  /* ---------- tableau ---------- */

  function bdBindBoard(root) {
    const board = root.querySelector('#pl-board');
    if (!board) return;
    board.addEventListener('click', (e) => bdOnClick(e, root));
    const on = (sel, fn) => {
      const b = root.querySelector(sel);
      if (b) b.addEventListener('click', fn);
    };
    on('#pl-prev-day', () => stepDay(-1, root));
    on('#pl-next-day', () => stepDay(1, root));
    on('#pl-toggle-view', () => {
      state.viewMode = state.viewMode === 'week' ? 'day' : 'week';
      saveState();
      renderBoard(root, true);
    });
    on('#pl-reconfig-btn', () => {
      state.mode = 'wizard';
      renderWizard(root, true);
    });
    const regen = root.querySelector('#pl-regen-btn');
    if (regen) {
      armed(regen, t('Tout régénérer ?', 'Regenerate everything?'), () => {
        const r = generateSchedule(state.config);
        if (Array.isArray(r)) state.schedule = r;
        state.skips = {};
        state.done = {};
        saveState();
        renderBoard(root, true);
      });
    }
  }

  function renderBoard(root, anim) {
    root.classList.toggle('pl-enter', !!anim);
    state.mode = 'board';
    if (!(state.activeDay >= 0 && state.activeDay <= 6)) {
      state.activeDay = getTodayIdx();
    }
    const week = state.viewMode === 'week';
    const tvLabel = week ? t('Vue jour', 'Day view')
      : t('Vue semaine', 'Week view');
    root.innerHTML = '<div class="pl-board" id="pl-board">' +
      '<header class="pl-board-head"><div class="pl-board-ttl">' +
      '<h2>' + t('Planifier la discipline', 'Plan your discipline') +
      '</h2><p>' +
      t('Ta semaine type. Écris tes tâches, ajuste, retire pour un jour.',
        'Your typical week. Write your tasks, adjust, remove for a day.') +
      '</p></div><span class="pl-prog"><i></i>' +
      '<span id="pl-prog-tx">' + esc(progText(progress(getTodayIdx()))) +
      '</span></span></header>' +
      '<div class="pl-stats" id="pl-stats">' + bdStatsHtml() + '</div>' +
      '<div class="pl-toolbar">' +
      '<button type="button" class="ghost pl-tool" id="pl-toggle-view">' +
      (week ? BD_ICO.day : BD_ICO.week) + '<span>' + tvLabel +
      '</span></button>' +
      '<button type="button" class="ghost pl-tool" id="pl-reconfig-btn">' +
      BD_ICO.cog + '<span>' + t('Modifier mon rythme', 'Edit my rhythm') +
      '</span></button>' +
      '<button type="button" class="ghost pl-tool" id="pl-regen-btn">' +
      BD_ICO.redo + '<span>' + t('Régénérer', 'Regenerate') +
      '</span></button></div>' +
      (week ? '' : bdNavHtml()) +
      (week ? bdWeekHtml() : bdDeckHtml()) +
      '<div id="pl-modal-host"></div></div>';

    const cols = Array.from(root.querySelectorAll('.pl-day-col'));
    const tabs = Array.from(root.querySelectorAll('.pl-day-tab'));
    if (Array.isArray(cachedCols)) {
      cachedCols.length = 0;
      cols.forEach((x) => cachedCols.push(x));
    } else {
      cachedCols = cols;
    }
    if (Array.isArray(cachedTabs)) {
      cachedTabs.length = 0;
      tabs.forEach((x) => cachedTabs.push(x));
    } else {
      cachedTabs = tabs;
    }

    bdBindBoard(root);
    if (!week) {
      bdBindDeck(root);
      updateDeckPositions(root);
    }
    updatePill(root);
    if (state.editing) openModalOnly(root);
    bdBuiltKey = bdBuildKey();
    requestAnimationFrame(() => bdScrollNow(root, false));
    if (anim) {
      setTimeout(() => {
        if (root.isConnected) root.classList.remove('pl-enter');
      }, 1500);
    }
  }

  /* ---------- fenetre d'edition ---------- */

  const bdItemRow = (v) =>
    '<div class="pl-m-item"><input type="text" maxlength="80" value="' +
    esc(v) + '" placeholder="' +
    esc(t('Ex. : exercices de maths p. 42', 'E.g. maths exercises p. 42')) +
    '" aria-label="' + esc(t('Tâche', 'Task')) + '">' +
    '<button type="button" class="pl-m-x" data-rm-item aria-label="' +
    esc(t('Retirer', 'Remove')) + '">' + BD_ICO.close + '</button></div>';

  function renderModalHtml() {
    const ed = state.editing;
    if (!ed) return '';
    const c = ed.day;
    const sl = ed.id ? bdSlots(c).find((s) => s.id === ed.id) : null;
    if (ed.id && !sl) {
      state.editing = null;
      return '';
    }
    const prop = sl ? null :
      (proposeBlocks(visibleSlots(c), state.config, 1) || [])[0];
    const b = sl || {
      type: 'prod',
      title: '',
      items: [],
      start: prop ? prop.start : 540,
      end: prop ? prop.end : 600
    };
    const items = Array.isArray(b.items) && b.items.length ? b.items : [''];
    const once = !!(sl && sl.once);
    const hm = (m) => toHHMM(Math.min(m, 1439));
    const cats = BD_CATS.map((k) =>
      '<button type="button" role="radio" class="pl-opt' +
      (b.type === k ? ' on' : '') + '" aria-checked="' + (b.type === k) +
      '" data-pick-cat="' + k + '">' + esc(bdCatLabel(k)) + '</button>'
    ).join('');
    const scope = (k, label) =>
      '<button type="button" role="radio" class="pl-opt' +
      ((k === 'once') === once ? ' on' : '') + '" aria-checked="' +
      ((k === 'once') === once) + '" data-pick-scope="' + k + '">' +
      label + '</button>';
    let foot = '';
    if (sl && sl.once) {
      foot = '<button type="button" class="pl-danger" id="pl-m-del-all">' +
        BD_ICO.trash + '<span>' + t('Supprimer', 'Delete') + '</span>' +
        '</button>';
    } else if (sl) {
      foot = '<button type="button" class="pl-danger" ' +
        'id="pl-m-del-toggle">' + BD_ICO.trash + '<span>' +
        t('Supprimer', 'Delete') + '</span></button>';
    }
    const panel = sl && !sl.once
      ? '<div class="pl-del" id="pl-m-del" hidden><p>' +
        t('Que veux-tu supprimer ?', 'What do you want to delete?') +
        '</p><button type="button" class="ghost" id="pl-m-del-day">' +
        t('Supprimer pour ' + bdDayWord(c) + ' seulement',
          'Remove for ' + bdDayWord(c) + ' only') + '</button>' +
        '<button type="button" class="ghost pl-danger" ' +
        'id="pl-m-del-all">' + t('Supprimer partout', 'Delete everywhere') +
        '</button></div>' : '';
    return '<div class="pl-dlg-back"><div class="pl-dlg" role="dialog" ' +
      'aria-modal="true" aria-labelledby="pl-dlg-t" data-type="' +
      esc(b.type) + '">' +
      '<div class="pl-dlg-head"><div><h3 id="pl-dlg-t">' +
      (sl ? t('Modifier la plage', 'Edit block')
        : t('Nouvelle plage', 'New block')) + '</h3><span>' +
      esc(daysList()[c] + ' · ' + fmtDate(c)) + '</span></div>' +
      '<button type="button" class="pl-m-x" id="pl-m-close" aria-label="' +
      esc(t('Fermer', 'Close')) + '">' + BD_ICO.close + '</button></div>' +
      '<div class="pl-dlg-body">' +
      '<label class="pl-f"><span>' + t('Titre', 'Title') + '</span>' +
      '<input id="pl-m-title" type="text" maxlength="40" value="' +
      esc(b.title || '') + '" placeholder="' +
      esc(t('Ex. : Révisions', 'E.g. Revision')) + '"></label>' +
      '<div class="pl-f"><span>' + t('Catégorie', 'Category') + '</span>' +
      '<div class="pl-opts" role="radiogroup">' + cats + '</div></div>' +
      '<div class="pl-f2"><label class="pl-f"><span>' +
      t('Début', 'Start') + '</span><input id="pl-m-start" type="time" ' +
      'value="' + hm(b.start) + '"></label>' +
      '<label class="pl-f"><span>' + t('Fin', 'End') + '</span>' +
      '<input id="pl-m-end" type="time" value="' + hm(b.end) +
      '"></label></div>' +
      '<div class="pl-f"><span>' + t('Répétition', 'Repeat') + '</span>' +
      '<div class="pl-opts" role="radiogroup">' +
      scope('week', t('Chaque semaine', 'Every week')) +
      scope('once', t('Ce jour seulement', 'This day only')) +
      '</div></div>' +
      '<div class="pl-f"><span>' + t('Tes tâches', 'Your tasks') + '</span>' +
      '<div id="pl-m-items">' + items.map((x) => bdItemRow(String(x)))
        .join('') + '</div>' +
      '<button type="button" class="pl-mini" id="pl-m-add-item">' +
      BD_ICO.plus + '<span>' + t('Ajouter une tâche', 'Add a task') +
      '</span></button></div>' +
      '<p class="pl-err" id="pl-m-err" role="alert"></p>' + panel +
      '</div><div class="pl-dlg-foot">' + foot +
      '<span class="pl-sp"></span>' +
      '<button type="button" class="ghost" id="pl-m-cancel">' +
      t('Annuler', 'Cancel') + '</button>' +
      '<button type="button" class="primary" id="pl-m-save">' +
      t('Enregistrer', 'Save') + '</button></div></div></div>';
  }

  function openModalOnly(root) {
    const host = root.querySelector('#pl-modal-host');
    if (!host) return;
    const h = renderModalHtml();
    host.innerHTML = h;
    if (!h) return;
    document.documentElement.classList.add('pl-lock');
    bindModalEvents(root);
    const first = host.querySelector('#pl-m-title');
    const touch = window.matchMedia &&
      window.matchMedia('(pointer: coarse)').matches;
    if (first && state.editing && !state.editing.id && !touch) {
      setTimeout(() => first.focus({ preventScroll: true }), 60);
    }
  }

  function closeModalOnly(root) {
    const r = root || bdRoot();
    const host = r && r.querySelector('#pl-modal-host');
    state.editing = null;
    document.documentElement.classList.remove('pl-lock');
    if (host) {
      const dlg = host.querySelector('.pl-dlg-back');
      if (dlg && !bdCalm()) {
        dlg.classList.add('out');
        setTimeout(() => {
          if (dlg.parentNode === host) host.removeChild(dlg);
        }, 200);
      } else {
        host.innerHTML = '';
      }
    }
    if (bdFocusBack && bdFocusBack.isConnected && bdFocusBack.focus) {
      bdFocusBack.focus({ preventScroll: true });
    }
    bdFocusBack = null;
  }

  function bindModalEvents(root) {
    const host = root.querySelector('#pl-modal-host');
    const dlg = host && host.querySelector('.pl-dlg');
    const back = host && host.querySelector('.pl-dlg-back');
    const ed = state.editing;
    if (!dlg || !back || !ed) return;
    const c = ed.day;
    const err = dlg.querySelector('#pl-m-err');
    const list = dlg.querySelector('#pl-m-items');
    const pickedScope = dlg.querySelector('[data-pick-scope].on');
    let cat = dlg.getAttribute('data-type') || 'prod';
    let scope = pickedScope ? pickedScope.getAttribute('data-pick-scope')
      : 'week';
    const close = () => closeModalOnly(root);

    back.addEventListener('mousedown', (e) => {
      if (e.target === back) close();
    });
    dlg.querySelector('#pl-m-close').addEventListener('click', close);
    dlg.querySelector('#pl-m-cancel').addEventListener('click', close);

    const pick = (attr, cb) => {
      dlg.querySelectorAll('[' + attr + ']').forEach((b) => {
        b.addEventListener('click', () => {
          dlg.querySelectorAll('[' + attr + ']').forEach((o) => {
            o.classList.remove('on');
            o.setAttribute('aria-checked', 'false');
          });
          b.classList.add('on');
          b.setAttribute('aria-checked', 'true');
          cb(b.getAttribute(attr));
        });
      });
    };
    pick('data-pick-cat', (v) => { cat = v; });
    pick('data-pick-scope', (v) => { scope = v; });

    const addRow = () => {
      if (list.children.length >= 12) return;
      list.insertAdjacentHTML('beforeend', bdItemRow(''));
      list.lastElementChild.querySelector('input').focus();
    };
    dlg.querySelector('#pl-m-add-item').addEventListener('click', addRow);
    list.addEventListener('click', (e) => {
      const x = e.target.closest('[data-rm-item]');
      if (!x) return;
      const row = x.closest('.pl-m-item');
      if (list.children.length > 1) row.remove();
      else row.querySelector('input').value = '';
    });
    list.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (e.target.value.trim()) addRow();
    });

    dlg.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = Array.from(dlg.querySelectorAll(
        'button:not([disabled]),input')).filter((x) => x.offsetParent);
      if (!f.length) return;
      const a = f[0];
      const z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    });

    const resetDone = (sl, n) => {
      const k = dateKeyOf(c);
      for (let i = 0; i < n; i++) setDone(k, sl.id + '#' + i, false);
      setDone(k, sl.id, false);
    };

    const save = () => {
      const title = dlg.querySelector('#pl-m-title').value.trim()
        .slice(0, 40);
      let s = bdParse(dlg.querySelector('#pl-m-start').value);
      let e2 = bdParse(dlg.querySelector('#pl-m-end').value);
      if (s === null) {
        err.textContent = t('Choisis une heure de début.',
          'Pick a start time.');
        return;
      }
      s = Math.min(s, 1395);
      if (e2 === null || e2 <= s) e2 = s + 45;
      e2 = Math.min(e2, 1440);
      const items = Array.from(list.querySelectorAll('input'))
        .map((i) => i.value.trim().slice(0, 80)).filter(Boolean);
      const day = bdSlots(c);
      const cur = ed.id ? day.find((x) => x.id === ed.id) : null;
      const me = cur ? cur.id : null;
      const clash = visibleSlots(c).find((o) =>
        o.id !== me && s < o.end && o.start < e2);
      if (clash) {
        err.textContent = t('Cette plage chevauche « ', 'This block overlaps "') +
          (clash.title || '') + t(' » (', '" (') + toHHMM(clash.start) +
          '-' + toHHMM(clash.end) + ').';
        return;
      }
      const ttl = title || (cat === 'prod' ? focusTitle() : bdCatLabel(cat));
      const key = dateKeyOf(c);
      const wantOnce = scope === 'once';
      const make = () => ({
        id: uid(), type: cat, title: ttl, start: s, end: e2,
        items: items.slice()
      });
      const apply = (sl) => {
        const oldItems = Array.isArray(sl.items) ? sl.items : [];
        const itemsChanged =
          JSON.stringify(oldItems) !== JSON.stringify(items);
        const changed = itemsChanged || sl.type !== cat ||
          sl.title !== ttl || sl.start !== s || sl.end !== e2;
        if (itemsChanged) {
          resetDone(sl, Math.max(oldItems.length, items.length, 1));
        }
        sl.type = cat;
        sl.title = ttl;
        sl.start = s;
        sl.end = e2;
        sl.items = items.slice();
        if (changed) delete sl.auto;
      };
      if (!cur) {
        const ns = make();
        if (wantOnce) ns.once = key;
        day.push(ns);
      } else if (cur.once) {
        if (!wantOnce) delete cur.once;
        apply(cur);
      } else if (wantOnce) {
        const ns = make();
        ns.once = key;
        day.push(ns);
        addSkip(key, cur.id);
      } else {
        apply(cur);
      }
      bdSort(day);
      saveState();
      close();
      bdRefreshDay(c, root);
    };
    dlg.querySelector('#pl-m-save').addEventListener('click', save);

    const toggle = dlg.querySelector('#pl-m-del-toggle');
    const panel = dlg.querySelector('#pl-m-del');
    if (toggle && panel) {
      toggle.addEventListener('click', () => {
        panel.hidden = !panel.hidden;
      });
    }
    const delDay = dlg.querySelector('#pl-m-del-day');
    if (delDay) {
      delDay.addEventListener('click', () => {
        const id = ed.id;
        const key = dateKeyOf(c);
        addSkip(key, id);
        saveState();
        close();
        bdRefreshDay(c, root);
        toast(t('Retiré pour ' + bdDayWord(c),
          'Removed for ' + bdDayWord(c)), t('Annuler', 'Undo'), () => {
          removeSkip(key, id);
          saveState();
          const r = bdRoot();
          if (r) bdRefreshDay(c, r);
        });
      });
    }
    const delAll = dlg.querySelector('#pl-m-del-all');
    if (delAll) {
      delAll.addEventListener('click', () => {
        const arr = bdSlots(c);
        const i = arr.findIndex((x) => x.id === ed.id);
        if (i < 0) { close(); return; }
        const gone = arr.splice(i, 1)[0];
        saveState();
        close();
        bdRefreshDay(c, root);
        toast(t('Plage supprimée', 'Block deleted'), t('Annuler', 'Undo'),
          () => {
            const a = bdSlots(c);
            if (!a.some((x) => x.id === gone.id)) a.push(gone);
            bdSort(a);
            saveState();
            const r = bdRoot();
            if (r) bdRefreshDay(c, r);
          });
      });
    }
  }

  /* ---------- ouverture, menu, demarrage ---------- */

  function bdShow() {
    bdLast = Date.now();
    const r = bdRoot();
    if (r) r.style.display = '';
    if (r && state.mode === 'board' && state.schedule && !state.editing &&
        bdBuiltKey === bdBuildKey() && r.querySelector('#pl-board')) {
      /* deja construit aujourd'hui : on met juste a jour le jour courant */
      bdTickNow();
      updatePill(r);
      requestAnimationFrame(() => bdScrollNow(r, false));
      return;
    }
    render();
  }

  function openPlanView() {
    const drawer = document.getElementById('drawer');
    if (drawer) drawer.classList.remove('open');
    document.querySelectorAll('#scrim,.scrim').forEach((s) => {
      s.classList.remove('show', 'open', 'on');
    });
    const root = bdRoot();
    if (root) root.style.display = '';
    if (typeof window.setView === 'function') {
      window.setView('plan');
      if (Date.now() - bdLast > 400) bdShow();
    } else {
      document.querySelectorAll('main > [id$="-view"]').forEach((v) => {
        v.style.display = v.id === 'plan-view' ? '' : 'none';
      });
      bdShow();
    }
  }

  function bdEnsureNav() {
    let btn = document.getElementById('nav-plan');
    if (!btn) {
      const drawer = document.getElementById('drawer');
      if (!drawer) return;
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-item';
      btn.id = 'nav-plan';
      btn.innerHTML = BD_NAV_ICO + '<span class="nav-tx"></span>';
      const ref = document.getElementById('nav-settings');
      if (ref && ref.parentNode) ref.parentNode.insertBefore(btn, ref);
      else drawer.appendChild(btn);
    }
    const tx = btn.querySelector('.nav-tx');
    if (tx && !tx.textContent) {
      tx.textContent = t('Planifier la discipline', 'Plan your discipline');
    }
    btn.onclick = openPlanView;
  }

  function initPlan() {
    let root = bdRoot();
    if (!root) {
      const main = document.querySelector('main');
      if (main) {
        root = document.createElement('section');
        root.id = 'plan-view';
        root.style.display = 'none';
        main.appendChild(root);
      }
    }
    window.planShow = bdShow;
    bdEnsureNav();

    const drawer = document.getElementById('drawer');
    if (drawer && 'MutationObserver' in window) {
      new MutationObserver(() => {
        const b = document.getElementById('nav-plan');
        if (!b || b.onclick !== openPlanView) bdEnsureNav();
      }).observe(drawer, { childList: true, subtree: true });
    }

    document.addEventListener('click', (e) => {
      const it = e.target.closest && e.target.closest('.nav-item');
      const r = bdRoot();
      if (it && it.id !== 'nav-plan' && r) r.style.display = 'none';
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.editing) closeModalOnly(bdRoot());
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) bdTickNow();
    });
    if (!bdTimer) bdTimer = setInterval(bdTickNow, 30000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPlan);
  } else {
    initPlan();
  }
})();
/* fin de planning.js */