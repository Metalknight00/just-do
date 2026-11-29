/* ==========================================================================
   PLANIFIER LA DISCIPLINE — Logique & Générateur v1.0.0
   ========================================================================== */
(function () {
  'use strict';

  var STORAGE_KEY = 'justdo-discipline-plan';

  var DAYS_FR = [
    'Lundi', 'Mardi', 'Mercredi', 'Jeudi',
    'Vendredi', 'Samedi', 'Dimanche'
  ];
  var DAYS_EN = [
    'Monday', 'Tuesday', 'Wednesday', 'Thursday',
    'Friday', 'Saturday', 'Sunday'
  ];
  var SHORT_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  var SHORT_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function isEN() {
    return localStorage.getItem('justdo-lang') === 'en';
  }

  function t(fr, en) {
    return isEN() ? en : fr;
  }

  function daysList() {
    return isEN() ? DAYS_EN : DAYS_FR;
  }

  function shortDays() {
    return isEN() ? SHORT_EN : SHORT_FR;
  }

  function getTodayIdx() {
    var d = new Date().getDay();
    return d === 0 ? 6 : d - 1;
  }

  function defaultConfig() {
    var days = [];
    for (var i = 0; i < 7; i++) {
      var isWk = i >= 5;
      days.push({
        freeDay: isWk,
        freeAfternoon: i === 2,
        mStart: '08:00',
        mEnd: '12:00',
        aStart: '13:30',
        aEnd: '17:30'
      });
    }
    var fixedSport = [];
    for (var j = 0; j < 7; j++) {
      fixedSport.push({
        enabled: j === 1 || j === 3 || j === 5,
        start: j >= 5 ? '10:30' : '18:00',
        duration: 90
      });
    }
    return {
      wake: '06:30',
      sleep: '22:30',
      dinner: '19:30',
      dinnerDur: 45,
      days: days,
      sportMode: 'auto',
      sportCount: 4,
      sportDur: 90,
      fixedSport: fixedSport,
      hobbies: [
        {
          day: 5,
          title: 'Sortie / Détente',
          start: '16:00',
          end: '19:00'
        },
        {
          day: 6,
          title: 'Temps libre / Famille',
          start: '14:00',
          end: '17:30'
        }
      ]
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.config && parsed.config.days) {
        while (parsed.config.days.length < 7) {
          parsed.config.days.push({
            freeDay: true,
            freeAfternoon: false,
            mStart: '08:00',
            mEnd: '12:00',
            aStart: '13:30',
            aEnd: '17:30'
          });
        }
        if (!parsed.config.fixedSport) parsed.config.fixedSport = [];
        while (parsed.config.fixedSport.length < 7) {
          parsed.config.fixedSport.push({
            enabled: false,
            start: '18:00',
            duration: 90
          });
        }
        if (!Array.isArray(parsed.config.hobbies)) {
          parsed.config.hobbies = [];
        }
      }
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        config: state.config,
        schedule: state.schedule,
        viewMode: state.viewMode
      }));
      if (window.JustDoAuth && window.JustDoAuth.pushCloud) {
        window.JustDoAuth.pushCloud();
      }
    } catch (e) {}
  }

  var saved = loadState();
  var state = {
    config: saved && saved.config ? saved.config : defaultConfig(),
    schedule: saved && saved.schedule ? saved.schedule : null,
    mode: saved && saved.schedule ? 'board' : 'wizard',
    viewMode: saved && saved.viewMode ? saved.viewMode : 'day',
    activeDay: getTodayIdx(),
    editing: null
  };

  function toMin(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return 0;
    var p = hhmm.split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }

  function toHHMM(min) {
    var m = ((min % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60);
    var s = m % 60;
    return (h < 10 ? '0' + h : '' + h) + ':' +
      (s < 10 ? '0' + s : '' + s);
  }

  function overlaps(aStart, aEnd, bStart, bEnd) {
    return Math.max(aStart, bStart) < Math.min(aEnd, bEnd);
  }

  function isFreeRange(slots, start, end) {
    for (var i = 0; i < slots.length; i++) {
      if (overlaps(start, end, slots[i].start, slots[i].end)) {
        return false;
      }
    }
    return true;
  }

  function uid() {
    return 'sl_' + Math.random().toString(36).slice(2, 9);
  }

  function generateSchedule(cfg) {
    var week = [[], [], [], [], [], [], []];
    var wakeM = toMin(cfg.wake);
    var sleepM = toMin(cfg.sleep);
    var dinM = toMin(cfg.dinner);
    var dinEnd = dinM + (parseInt(cfg.dinnerDur, 10) || 45);

    for (var d = 0; d < 7; d++) {
      var dc = cfg.days[d];
      var daySlots = week[d];

      daySlots.push({
        id: uid(),
        type: 'sleep',
        title: t('Réveil & Routine matinale', 'Wake up & Morning routine'),
        start: wakeM,
        end: wakeM + 30
      });

      if (!dc.freeDay) {
        var ms = toMin(dc.mStart);
        var me = toMin(dc.mEnd);
        if (me > ms) {
          daySlots.push({
            id: uid(),
            type: 'school',
            title: t('Cours / Travail (Matin)', 'Classes / Work (Morning)'),
            start: ms,
            end: me
          });
        }
        var lunchS = Math.max(me, 720);
        var lunchE = lunchS + 60;
        if (!dc.freeAfternoon) {
          var as = toMin(dc.aStart);
          var ae = toMin(dc.aEnd);
          lunchE = Math.min(lunchE, as);
          if (lunchE > lunchS + 20) {
            daySlots.push({
              id: uid(),
              type: 'meal',
              title: t('Pause déjeuner', 'Lunch break'),
              start: lunchS,
              end: lunchE
            });
          }
          if (ae > as) {
            daySlots.push({
              id: uid(),
              type: 'school',
              title: t(
                'Cours / Travail (Après-midi)',
                'Classes / Work (Afternoon)'
              ),
              start: as,
              end: ae
            });
          }
        } else {
          daySlots.push({
            id: uid(),
            type: 'meal',
            title: t('Pause déjeuner', 'Lunch break'),
            start: 720,
            end: 780
          });
        }
      } else {
        daySlots.push({
          id: uid(),
          type: 'meal',
          title: t('Déjeuner', 'Lunch'),
          start: 750,
          end: 810
        });
      }

      if (dinEnd > dinM) {
        daySlots.push({
          id: uid(),
          type: 'meal',
          title: t('Dîner & Déconnexion', 'Dinner & Unwind'),
          start: dinM,
          end: dinEnd
        });
      }

      daySlots.push({
        id: uid(),
        type: 'sleep',
        title: t('Sommeil réparateur', 'Deep Sleep'),
        start: sleepM,
        end: sleepM + 60
      });
    }

    if (Array.isArray(cfg.hobbies)) {
      for (var h = 0; h < cfg.hobbies.length; h++) {
        var hb = cfg.hobbies[h];
        var hd = parseInt(hb.day, 10);
        if (hd >= 0 && hd < 7) {
          var hs = toMin(hb.start);
          var he = toMin(hb.end);
          if (he > hs) {
            week[hd].push({
              id: uid(),
              type: 'hobby',
              title: hb.title || t('Loisir / Temps perso', 'Hobby / Free time'),
              start: hs,
              end: he
            });
          }
        }
      }
    }

    var sDur = parseInt(cfg.sportDur, 10) || 90;
    if (cfg.sportMode === 'fixed') {
      for (var fd = 0; fd < 7; fd++) {
        var fs = cfg.fixedSport[fd];
        if (fs && fs.enabled) {
          var st = toMin(fs.start);
          var dr = parseInt(fs.duration, 10) || 90;
          week[fd].push({
            id: uid(),
            type: 'sport',
            title: t('Séance Sport & Physique', 'Workout & Training'),
            start: st,
            end: st + dr
          });
        }
      }
    } else {
      var target = Math.min(7, Math.max(0, parseInt(cfg.sportCount, 10) || 0));
      var ranked = [0, 1, 2, 3, 4, 5, 6].sort(function (a, b) {
        var scoreA = (cfg.days[a].freeDay ? 30 : 0) +
          (cfg.days[a].freeAfternoon ? 15 : 0) + (a >= 5 ? 10 : 0);
        var scoreB = (cfg.days[b].freeDay ? 30 : 0) +
          (cfg.days[b].freeAfternoon ? 15 : 0) + (b >= 5 ? 10 : 0);
        return scoreB - scoreA;
      });

      var placed = 0;
      for (var r = 0; r < ranked.length && placed < target; r++) {
        var dayIdx = ranked[r];
        var dc2 = cfg.days[dayIdx];
        var cands = dc2.freeDay
          ? [630, 960, 1020, 540]
          : dc2.freeAfternoon
            ? [900, 990, 1050]
            : [toMin(dc2.aEnd) + 30, 1050, wakeM + 30];

        for (var c = 0; c < cands.length; c++) {
          var cs = cands[c];
          var ce = cs + sDur;
          if (
            cs >= wakeM + 30 &&
            ce <= sleepM - 30 &&
            isFreeRange(week[dayIdx], cs, ce)
          ) {
            week[dayIdx].push({
              id: uid(),
              type: 'sport',
              title: t('Séance Sport (Optimal)', 'Optimal Workout'),
              start: cs,
              end: ce
            });
            placed++;
            break;
          }
        }
      }
    }

    for (var pd = 0; pd < 7; pd++) {
      var slots = week[pd];
      slots.sort(function (a, b) { return a.start - b.start; });
      var dayStart = wakeM + 30;
      var dayEnd = sleepM - 15;
      var cursor = dayStart;
      var gaps = [];

      for (var s = 0; s < slots.length; s++) {
        if (slots[s].start > cursor + 15) {
          gaps.push({ start: cursor, end: slots[s].start });
        }
        cursor = Math.max(cursor, slots[s].end + 15);
      }
      if (dayEnd > cursor + 15) {
        gaps.push({ start: cursor, end: dayEnd });
      }

      var prodCount = 0;
      for (var g = 0; g < gaps.length; g++) {
        var gs = gaps[g].start;
        var ge = gaps[g].end;
        var pointer = gs;

        while (ge - pointer >= 45 && prodCount < 4) {
          var dur = ge - pointer >= 95 ? 90 : 60;
          if (pointer + dur > ge) dur = ge - pointer;
          var label = prodCount === 0
            ? t('Deep Work — Priorité #1', 'Deep Work — Priority #1')
            : prodCount === 1
              ? t('Session Productivité Intense', 'Intense Productivity')
              : t('Révision & Consolidation', 'Review & Synthesis');

          slots.push({
            id: uid(),
            type: 'prod',
            title: label,
            start: pointer,
            end: pointer + dur
          });
          prodCount++;
          pointer += dur + 25;
        }
      }

      slots.sort(function (a, b) { return a.start - b.start; });
    }

    return week;
  }

  function slotClass(type) {
    if (type === 'prod') return 'pl-slot-prod';
    if (type === 'sport') return 'pl-slot-sport';
    if (type === 'hobby') return 'pl-slot-hobby';
    if (type === 'school') return 'pl-slot-school';
    if (type === 'meal') return 'pl-slot-meal';
    return 'pl-slot-sleep';
  }

  function slotTag(type) {
    if (type === 'prod') return t('Pic Productivité', 'Peak Focus');
    if (type === 'sport') return t('Discipline Physique', 'Workout');
    if (type === 'hobby') return t('Loisir / Temps perso', 'Leisure');
    if (type === 'school') return t('Obligation', 'Commitment');
    if (type === 'meal') return t('Énergie', 'Refuel');
    return t('Récupération', 'Recovery');
  }

  function calcDeckPos(dayIdx, activeIdx) {
    var diff = dayIdx - activeIdx;
    if (diff === 0) return '0';
    if (diff === 1) return '1';
    if (diff === -1) return '-1';
    if (diff === 2) return '2';
    if (diff === -2) return '-2';
    return diff > 2 ? 'far-right' : 'far-left';
  }

  function updateDeckPositions(root) {
    var cols = root.querySelectorAll('.pl-deck .pl-day-col');
    for (var i = 0; i < cols.length; i++) {
      var idx = parseInt(cols[i].getAttribute('data-day-col'), 10);
      cols[i].setAttribute('data-pos', calcDeckPos(idx, state.activeDay));
    }
    var tabs = root.querySelectorAll('.pl-day-tab');
    for (var j = 0; j < tabs.length; j++) {
      var tidx = parseInt(tabs[j].getAttribute('data-day-tab'), 10);
      if (tidx === state.activeDay) {
        tabs[j].classList.add('active');
      } else {
        tabs[j].classList.remove('active');
      }
    }
  }

  function stepDay(delta, root) {
    var next = state.activeDay + delta;
    if (next < 0) next = 0;
    if (next > 6) next = 6;
    if (next !== state.activeDay) {
      state.activeDay = next;
      updateDeckPositions(root);
    }
  }

  function render() {
    var root = document.getElementById('plan-view');
    if (!root) return;
    if (state.mode === 'wizard' || !state.schedule) {
      renderWizard(root);
    } else {
      renderBoard(root);
    }
  }

  function renderWizard(root) {
    var cfg = state.config;
    var dNames = daysList();
    var daysHtml = '';

    for (var i = 0; i < 7; i++) {
      var d = cfg.days[i];
      var isWk = i >= 5;
      daysHtml +=
        '<div class="pl-day-row' + (isWk ? ' is-weekend' : '') + '">' +
          '<div class="pl-day-top">' +
            '<span class="pl-day-name">' + dNames[i] +
              (isWk
                ? '<span class="pl-wk-badge">Week-end</span>'
                : '') +
            '</span>' +
            '<div class="pl-day-toggles">' +
              '<label class="pl-chip-check">' +
                '<input type="checkbox" data-day="' + i + '" ' +
                  'data-field="freeAfternoon" ' +
                  (d.freeAfternoon ? 'checked' : '') + ' ' +
                  (d.freeDay ? 'disabled' : '') + '>' +
                '<span>' + t('Après-midi libre', 'Free afternoon') + '</span>' +
              '</label>' +
              '<label class="pl-chip-check">' +
                '<input type="checkbox" data-day="' + i + '" ' +
                  'data-field="freeDay" ' +
                  (d.freeDay ? 'checked' : '') + '>' +
                '<span>' + t('Journée libre', 'Free day') + '</span>' +
              '</label>' +
            '</div>' +
          '</div>' +
          (!d.freeDay
            ? '<div class="pl-day-times">' +
                '<div class="pl-time-grp">' +
                  '<span>' + t('Matin (Début - Fin)', 'Morning') + '</span>' +
                  '<div class="pl-time-pair">' +
                    '<input type="time" class="pl-input" data-day="' + i +
                      '" data-field="mStart" value="' + d.mStart + '">' +
                    '<input type="time" class="pl-input" data-day="' + i +
                      '" data-field="mEnd" value="' + d.mEnd + '">' +
                  '</div>' +
                '</div>' +
                (!d.freeAfternoon
                  ? '<div class="pl-time-grp">' +
                      '<span>' +
                        t('Après-midi (Début - Fin)', 'Afternoon') +
                      '</span>' +
                      '<div class="pl-time-pair">' +
                        '<input type="time" class="pl-input" data-day="' + i +
                          '" data-field="aStart" value="' + d.aStart + '">' +
                        '<input type="time" class="pl-input" data-day="' + i +
                          '" data-field="aEnd" value="' + d.aEnd + '">' +
                      '</div>' +
                    '</div>'
                  : '') +
              '</div>'
            : '') +
        '</div>';
    }

    var sportHtml = '';
    if (cfg.sportMode === 'auto') {
      sportHtml =
        '<div class="pl-field-row">' +
          '<label>' +
            t('Séances par semaine', 'Workouts per week') +
          '</label>' +
          '<select class="pl-select" id="pl-sport-count">' +
            [0, 1, 2, 3, 4, 5, 6, 7].map(function (n) {
              return '<option value="' + n + '" ' +
                (Number(cfg.sportCount) === n ? 'selected' : '') + '>' +
                n + ' ' + t('séances', 'sessions') + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="pl-field-row">' +
          '<label>' +
            t('Durée d\'une séance', 'Workout duration') +
          '</label>' +
          '<select class="pl-select" id="pl-sport-dur">' +
            [45, 60, 90, 120].map(function (m) {
              return '<option value="' + m + '" ' +
                (Number(cfg.sportDur) === m ? 'selected' : '') + '>' +
                m + ' min</option>';
            }).join('') +
          '</select>' +
        '</div>';
    } else {
      sportHtml = '<div class="pl-fixed-sport-list">';
      for (var s = 0; s < 7; s++) {
        var fs = cfg.fixedSport[s];
        sportHtml +=
          '<div class="pl-fixed-sport-row">' +
            '<label class="pl-chip-check">' +
              '<input type="checkbox" data-fs-day="' + s + '" ' +
                'data-fs-field="enabled" ' +
                (fs.enabled ? 'checked' : '') + '>' +
              '<span>' + dNames[s] + '</span>' +
            '</label>' +
            (fs.enabled
              ? '<div class="pl-time-pair">' +
                  '<input type="time" class="pl-input" data-fs-day="' + s +
                    '" data-fs-field="start" value="' + fs.start + '">' +
                  '<select class="pl-select" data-fs-day="' + s +
                    '" data-fs-field="duration">' +
                    [45, 60, 90, 120].map(function (m) {
                      return '<option value="' + m + '" ' +
                        (Number(fs.duration) === m ? 'selected' : '') +
                        '>' + m + 'm</option>';
                    }).join('') +
                  '</select>' +
                '</div>'
              : '<span style="font-size:.76rem;color:#787886">' +
                  t('Repos', 'Rest') +
                '</span>') +
          '</div>';
      }
      sportHtml += '</div>';
    }

    var hobbiesHtml = '';
    for (var h = 0; h < cfg.hobbies.length; h++) {
      var hb = cfg.hobbies[h];
      hobbiesHtml +=
        '<div class="pl-hobby-row">' +
          '<select class="pl-select" data-hb-idx="' + h +
            '" data-hb-field="day">' +
            dNames.map(function (nm, idx) {
              return '<option value="' + idx + '" ' +
                (Number(hb.day) === idx ? 'selected' : '') + '>' +
                nm.slice(0, 3) + '</option>';
            }).join('') +
          '</select>' +
          '<input type="text" class="pl-input" style="flex:1;min-width:90px" ' +
            'data-hb-idx="' + h + '" data-hb-field="title" value="' +
            (hb.title || '').replace(/"/g, '&quot;') + '">' +
          '<input type="time" class="pl-input" data-hb-idx="' + h +
            '" data-hb-field="start" value="' + hb.start + '">' +
          '<input type="time" class="pl-input" data-hb-idx="' + h +
            '" data-hb-field="end" value="' + hb.end + '">' +
          '<button type="button" class="pl-btn pl-btn-danger" ' +
            'style="padding:6px 10px" data-hb-del="' + h + '">×</button>' +
        '</div>';
    }

    root.innerHTML =
      '<div class="pl-head">' +
        '<div class="pl-title-wrap">' +
          '<h2>' + t('Planifier la discipline', 'Plan Discipline') + '</h2>' +
          '<p>' +
            t(
              'Configure tes 7 jours (cours, sport, loisirs) : l\'algorithme' +
              ' place tes pics de Deep Work aux moments optimaux.',
              'Configure all 7 days: the algorithm schedules your peak Deep ' +
              'Work sessions at the optimal times.'
            ) +
          '</p>' +
        '</div>' +
        '<div class="pl-head-actions">' +
          (state.schedule
            ? '<button class="pl-btn" id="pl-cancel-wiz">' +
                t('Retour au planning', 'Back to schedule') +
              '</button>'
            : '') +
          '<button class="pl-btn pl-btn-primary" id="pl-generate-btn">' +
            t('Générer mon emploi du temps', 'Generate my schedule') +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="pl-wiz-grid">' +
        '<div class="pl-card">' +
          '<h3 class="pl-card-title">' +
            '<span class="pl-step-num">1</span>' +
            t('Rythme biologique & Repas', 'Bio Rhythm & Meals') +
          '</h3>' +
          '<p class="pl-card-sub">' +
            t(
              'Fixe tes ancres quotidiennes pour protéger ton sommeil.',
              'Set your daily anchors to protect your sleep.'
            ) +
          '</p>' +
          '<div class="pl-field-row">' +
            '<label>' + t('Heure de réveil', 'Wake-up time') + '</label>' +
            '<input type="time" class="pl-input" id="pl-wake" value="' +
              cfg.wake + '">' +
          '</div>' +
          '<div class="pl-field-row">' +
            '<label>' + t('Heure du dîner', 'Dinner time') + '</label>' +
            '<input type="time" class="pl-input" id="pl-dinner" value="' +
              cfg.dinner + '">' +
          '</div>' +
          '<div class="pl-field-row">' +
            '<label>' + t('Heure de coucher', 'Bedtime') + '</label>' +
            '<input type="time" class="pl-input" id="pl-sleep" value="' +
              cfg.sleep + '">' +
          '</div>' +
        '</div>' +
        '<div class="pl-card">' +
          '<h3 class="pl-card-title">' +
            '<span class="pl-step-num">2</span>' +
            t('Sport & Entraînement', 'Workouts & Training') +
          '</h3>' +
          '<p class="pl-card-sub">' +
            t(
              'Placement intelligent ou horaires fixes sur les 7 jours.',
              'Smart placement or fixed times across all 7 days.'
            ) +
          '</p>' +
          '<div class="pl-seg">' +
            '<button type="button" data-sport-mode="auto" class="' +
              (cfg.sportMode === 'auto' ? 'active' : '') + '">' +
              t('Placement Optimal', 'Optimal Auto') +
            '</button>' +
            '<button type="button" data-sport-mode="fixed" class="' +
              (cfg.sportMode === 'fixed' ? 'active' : '') + '">' +
              t('Horaires Fixes', 'Fixed Times') +
            '</button>' +
          '</div>' +
          sportHtml +
        '</div>' +
        '<div class="pl-card">' +
          '<h3 class="pl-card-title">' +
            '<span class="pl-step-num">3</span>' +
            t('Cours / Travail (Lundi au Dimanche)', 'Classes / Work (7 days)') +
          '</h3>' +
          '<p class="pl-card-sub">' +
            t(
              'Le week-end est en Journée libre par défaut pour maximiser ' +
              'ton temps disponible.',
              'Weekends default to Free day to maximize your available time.'
            ) +
          '</p>' +
          '<div class="pl-days-cfg">' + daysHtml + '</div>' +
        '</div>' +
        '<div class="pl-card">' +
          '<h3 class="pl-card-title">' +
            '<span class="pl-step-num">4</span>' +
            t(
              'Loisirs & Temps perso (Week-end & Semaine)',
              'Hobbies & Personal Time'
            ) +
          '</h3>' +
          '<p class="pl-card-sub">' +
            t(
              'Bloque tes créneaux de détente : tes sessions de Deep Work ' +
              'se placeront autour sans jamais les écraser.',
              'Lock in your leisure blocks: Deep Work sessions will ' +
              'schedule around them.'
            ) +
          '</p>' +
          '<div class="pl-hobby-presets">' +
            '<button type="button" class="pl-preset-chip" ' +
              'data-preset="Gaming / Détente|5|16:00|18:30">' +
              '+ Gaming (Sam)' +
            '</button>' +
            '<button type="button" class="pl-preset-chip" ' +
              'data-preset="Sortie Amis|5|20:30|22:30">' +
              '+ Sortie (Sam soir)' +
            '</button>' +
            '<button type="button" class="pl-preset-chip" ' +
              'data-preset="Temps libre / Famille|6|14:00|17:00">' +
              '+ Famille (Dim)' +
            '</button>' +
            '<button type="button" class="pl-preset-chip" ' +
              'data-preset="Lecture / Passion|6|17:30|19:00">' +
              '+ Passion (Dim)' +
            '</button>' +
          '</div>' +
          '<div class="pl-hobby-list">' + hobbiesHtml + '</div>' +
          '<button type="button" class="pl-btn" id="pl-add-hobby" ' +
            'style="margin-top:10px;width:100%">' +
            '+ ' + t('Ajouter un créneau loisir', 'Add a leisure slot') +
          '</button>' +
        '</div>' +
      '</div>';

    bindWizardEvents(root);
  }

  function syncTopInputs(root) {
    var w = root.querySelector('#pl-wake');
    var d = root.querySelector('#pl-dinner');
    var s = root.querySelector('#pl-sleep');
    if (w) state.config.wake = w.value;
    if (d) state.config.dinner = d.value;
    if (s) state.config.sleep = s.value;
  }

  function bindWizardEvents(root) {
    var wakeEl = root.querySelector('#pl-wake');
    var dinEl = root.querySelector('#pl-dinner');
    var slpEl = root.querySelector('#pl-sleep');
    if (wakeEl) wakeEl.onchange = function () {
      state.config.wake = wakeEl.value;
    };
    if (dinEl) dinEl.onchange = function () {
      state.config.dinner = dinEl.value;
    };
    if (slpEl) slpEl.onchange = function () {
      state.config.sleep = slpEl.value;
    };

    var modeBtns = root.querySelectorAll('[data-sport-mode]');
    for (var i = 0; i < modeBtns.length; i++) {
      modeBtns[i].onclick = function () {
        syncTopInputs(root);
        state.config.sportMode = this.getAttribute('data-sport-mode');
        renderWizard(root);
      };
    }

    var scEl = root.querySelector('#pl-sport-count');
    var sdEl = root.querySelector('#pl-sport-dur');
    if (scEl) scEl.onchange = function () {
      state.config.sportCount = parseInt(scEl.value, 10);
    };
    if (sdEl) sdEl.onchange = function () {
      state.config.sportDur = parseInt(sdEl.value, 10);
    };

    var dayInputs = root.querySelectorAll('[data-day]');
    for (var j = 0; j < dayInputs.length; j++) {
      dayInputs[j].onchange = function () {
        syncTopInputs(root);
        var idx = parseInt(this.getAttribute('data-day'), 10);
        var field = this.getAttribute('data-field');
        if (this.type === 'checkbox') {
          state.config.days[idx][field] = this.checked;
          renderWizard(root);
        } else {
          state.config.days[idx][field] = this.value;
        }
      };
    }

    var fsInputs = root.querySelectorAll('[data-fs-day]');
    for (var k = 0; k < fsInputs.length; k++) {
      fsInputs[k].onchange = function () {
        syncTopInputs(root);
        var idx = parseInt(this.getAttribute('data-fs-day'), 10);
        var field = this.getAttribute('data-fs-field');
        if (this.type === 'checkbox') {
          state.config.fixedSport[idx][field] = this.checked;
          renderWizard(root);
        } else {
          state.config.fixedSport[idx][field] = this.value;
        }
      };
    }

    var hbInputs = root.querySelectorAll('[data-hb-idx]');
    for (var h = 0; h < hbInputs.length; h++) {
      hbInputs[h].onchange = function () {
        var idx = parseInt(this.getAttribute('data-hb-idx'), 10);
        var field = this.getAttribute('data-hb-field');
        state.config.hobbies[idx][field] = field === 'day'
          ? parseInt(this.value, 10)
          : this.value;
      };
    }

    var hbDels = root.querySelectorAll('[data-hb-del]');
    for (var d = 0; d < hbDels.length; d++) {
      hbDels[d].onclick = function () {
        syncTopInputs(root);
        var idx = parseInt(this.getAttribute('data-hb-del'), 10);
        state.config.hobbies.splice(idx, 1);
        renderWizard(root);
      };
    }

    var presets = root.querySelectorAll('[data-preset]');
    for (var p = 0; p < presets.length; p++) {
      presets[p].onclick = function () {
        syncTopInputs(root);
        var parts = this.getAttribute('data-preset').split('|');
        state.config.hobbies.push({
          title: parts[0],
          day: parseInt(parts[1], 10),
          start: parts[2],
          end: parts[3]
        });
        renderWizard(root);
      };
    }

    var addHb = root.querySelector('#pl-add-hobby');
    if (addHb) {
      addHb.onclick = function () {
        syncTopInputs(root);
        state.config.hobbies.push({
          day: 5,
          title: t('Loisir / Détente', 'Hobby / Chill'),
          start: '15:00',
          end: '17:00'
        });
        renderWizard(root);
      };
    }

    var cancelBtn = root.querySelector('#pl-cancel-wiz');
    if (cancelBtn) {
      cancelBtn.onclick = function () {
        state.mode = 'board';
        renderBoard(root);
      };
    }

    var genBtn = root.querySelector('#pl-generate-btn');
    if (genBtn) {
      genBtn.onclick = function () {
        syncTopInputs(root);
        state.schedule = generateSchedule(state.config);
        state.mode = 'board';
        state.viewMode = 'day';
        state.activeDay = getTodayIdx();
        saveState();
        renderBoard(root);
      };
    }
  }

  function renderBoard(root) {
    var dNames = daysList();
    var sNames = shortDays();
    var todayIdx = getTodayIdx();
    var prodMins = 0;
    var sportCount = 0;
    var hobbyMins = 0;

    for (var d = 0; d < 7; d++) {
      var list = state.schedule[d] || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].type === 'prod') {
          prodMins += (list[i].end - list[i].start);
        }
        if (list[i].type === 'sport') sportCount++;
        if (list[i].type === 'hobby') {
          hobbyMins += (list[i].end - list[i].start);
        }
      }
    }

    var prodHours = (prodMins / 60).toFixed(1).replace('.0', '');
    var hobbyHours = (hobbyMins / 60).toFixed(1).replace('.0', '');

    var colsHtml = '';
    for (var c = 0; c < 7; c++) {
      var slots = state.schedule[c] || [];
      var isToday = c === todayIdx;
      var pos = calcDeckPos(c, state.activeDay);
      var slotsHtml = '';

      for (var s = 0; s < slots.length; s++) {
        var sl = slots[s];
        slotsHtml +=
          '<div class="pl-slot ' + slotClass(sl.type) + '" ' +
            'data-day-idx="' + c + '" data-slot-id="' + sl.id + '">' +
            '<div class="pl-slot-time">' +
              toHHMM(sl.start) + ' — ' + toHHMM(sl.end) +
            '</div>' +
            '<div class="pl-slot-title">' + sl.title + '</div>' +
            '<span class="pl-slot-tag">' + slotTag(sl.type) + '</span>' +
          '</div>';
      }

      colsHtml +=
        '<div class="pl-day-col' + (isToday ? ' is-today' : '') +
          '" data-day-col="' + c + '" data-pos="' + pos + '">' +
          '<div class="pl-day-head">' +
            '<h4>' +
              dNames[c] +
              (isToday
                ? '<span class="pl-today-pill">' +
                    t('Aujourd\'hui', 'Today') +
                  '</span>'
                : '') +
            '</h4>' +
            '<button class="pl-add-slot-btn" data-add-day="' + c + '" ' +
              'title="' + t('Ajouter un créneau', 'Add a slot') + '">' +
              '+' +
            '</button>' +
          '</div>' +
          '<div class="pl-day-list">' + slotsHtml + '</div>' +
        '</div>';
    }

    var navHtml = '';
    if (state.viewMode === 'day') {
      var tabsHtml = '';
      for (var tb = 0; tb < 7; tb++) {
        tabsHtml +=
          '<button type="button" class="pl-day-tab' +
            (tb === state.activeDay ? ' active' : '') +
            (tb === todayIdx ? ' is-today' : '') +
            '" data-day-tab="' + tb + '">' +
            sNames[tb] + (tb === todayIdx ? ' •' : '') +
          '</button>';
      }
      navHtml =
        '<div class="pl-day-nav">' +
          '<button type="button" class="pl-arrow-btn" id="pl-prev-day">' +
            '&#8592;' +
          '</button>' +
          '<div class="pl-day-tabs">' + tabsHtml + '</div>' +
          '<button type="button" class="pl-arrow-btn" id="pl-next-day">' +
            '&#8594;' +
          '</button>' +
        '</div>';
    }

    var stageHtml = state.viewMode === 'day'
      ? '<div class="pl-deck-stage" id="pl-deck-stage">' +
          '<div class="pl-deck">' + colsHtml + '</div>' +
        '</div>'
      : '<div class="pl-week-grid">' + colsHtml + '</div>';

    root.innerHTML =
      '<div class="pl-head">' +
        '<div class="pl-title-wrap">' +
          '<h2>' + t('Planifier la discipline', 'Plan Discipline') + '</h2>' +
          '<p>' +
            t(
              'Clique sur n\'importe quel bloc horaire pour l\'ajuster.',
              'Click on any time block to customize it.'
            ) +
          '</p>' +
        '</div>' +
        '<div class="pl-head-actions">' +
          '<button class="pl-btn pl-btn-accent" id="pl-toggle-view">' +
            (state.viewMode === 'day'
              ? t('Afficher toute la semaine', 'Show full week')
              : t('Vue par jour', 'Day view')) +
          '</button>' +
          '<button class="pl-btn" id="pl-reconfig-btn">' +
            t('Reconfigurer', 'Reconfigure') +
          '</button>' +
          '<button class="pl-btn pl-btn-primary" id="pl-regen-btn">' +
            t('Régénérer', 'Regenerate') +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="pl-stats-bar">' +
        '<div class="pl-stat-pill">' +
          '<span class="pl-dot" style="background:#6bffb0"></span>' +
          '<span>' + prodHours + 'h ' +
            t('de Deep Work / semaine', 'Deep Work / week') +
          '</span>' +
        '</div>' +
        '<div class="pl-stat-pill">' +
          '<span class="pl-dot" style="background:#ff856b"></span>' +
          '<span>' + sportCount + ' ' +
            t('séances de sport', 'workouts') +
          '</span>' +
        '</div>' +
        '<div class="pl-stat-pill">' +
          '<span class="pl-dot" style="background:#ffd86b"></span>' +
          '<span>' + hobbyHours + 'h ' +
            t('de loisirs & temps perso', 'leisure & free time') +
          '</span>' +
        '</div>' +
      '</div>' +
      navHtml +
      stageHtml +
      (state.editing ? renderModalHtml() : '');

    bindBoardEvents(root);
  }

  function renderModalHtml() {
    var ed = state.editing;
    return (
      '<div class="pl-modal-backdrop" id="pl-modal-bg">' +
        '<div class="pl-modal">' +
          '<h3>' +
            (ed.isNew
              ? t('Ajouter un créneau', 'Add a time slot')
              : t('Modifier le créneau', 'Edit time slot')) +
          '</h3>' +
          '<div class="pl-field-row">' +
            '<label>' + t('Titre', 'Title') + '</label>' +
            '<input type="text" class="pl-input" id="pl-ed-title" ' +
              'value="' + (ed.title || '').replace(/"/g, '&quot;') + '">' +
          '</div>' +
          '<div class="pl-field-row">' +
            '<label>' + t('Catégorie', 'Category') + '</label>' +
            '<select class="pl-select" id="pl-ed-type">' +
              '<option value="prod" ' +
                (ed.type === 'prod' ? 'selected' : '') + '>' +
                t('Productivité / Deep Work', 'Productivity / Deep Work') +
              '</option>' +
              '<option value="sport" ' +
                (ed.type === 'sport' ? 'selected' : '') + '>' +
                t('Sport & Entraînement', 'Workout & Sport') +
              '</option>' +
              '<option value="hobby" ' +
                (ed.type === 'hobby' ? 'selected' : '') + '>' +
                t('Loisir & Temps perso', 'Leisure & Hobby') +
              '</option>' +
              '<option value="school" ' +
                (ed.type === 'school' ? 'selected' : '') + '>' +
                t('Cours / Travail', 'Classes / Work') +
              '</option>' +
              '<option value="meal" ' +
                (ed.type === 'meal' ? 'selected' : '') + '>' +
                t('Repas / Pause', 'Meal / Break') +
              '</option>' +
              '<option value="sleep" ' +
                (ed.type === 'sleep' ? 'selected' : '') + '>' +
                t('Sommeil / Routine', 'Sleep / Routine') +
              '</option>' +
            '</select>' +
          '</div>' +
          '<div class="pl-field-row">' +
            '<label>' + t('Début', 'Start') + '</label>' +
            '<input type="time" class="pl-input" id="pl-ed-start" ' +
              'value="' + toHHMM(ed.start) + '">' +
          '</div>' +
          '<div class="pl-field-row">' +
            '<label>' + t('Fin', 'End') + '</label>' +
            '<input type="time" class="pl-input" id="pl-ed-end" ' +
              'value="' + toHHMM(ed.end) + '">' +
          '</div>' +
          '<div class="pl-modal-actions">' +
            (!ed.isNew
              ? '<button class="pl-btn pl-btn-danger" id="pl-ed-del">' +
                  t('Supprimer', 'Delete') +
                '</button>'
              : '<span></span>') +
            '<div style="display:flex;gap:8px">' +
              '<button class="pl-btn" id="pl-ed-cancel">' +
                t('Annuler', 'Cancel') +
              '</button>' +
              '<button class="pl-btn pl-btn-primary" id="pl-ed-save">' +
                t('Enregistrer', 'Save') +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function bindBoardEvents(root) {
    var toggleBtn = root.querySelector('#pl-toggle-view');
    if (toggleBtn) {
      toggleBtn.onclick = function () {
        state.viewMode = state.viewMode === 'day' ? 'week' : 'day';
        if (state.viewMode === 'day') {
          state.activeDay = getTodayIdx();
        }
        saveState();
        renderBoard(root);
      };
    }

    var reconf = root.querySelector('#pl-reconfig-btn');
    if (reconf) {
      reconf.onclick = function () {
        state.mode = 'wizard';
        renderWizard(root);
      };
    }

    var regen = root.querySelector('#pl-regen-btn');
    if (regen) {
      regen.onclick = function () {
        state.schedule = generateSchedule(state.config);
        saveState();
        renderBoard(root);
      };
    }

    if (state.viewMode === 'day') {
      var prevBtn = root.querySelector('#pl-prev-day');
      var nextBtn = root.querySelector('#pl-next-day');
      if (prevBtn) {
        prevBtn.onclick = function () {
          stepDay(-1, root);
        };
      }
      if (nextBtn) {
        nextBtn.onclick = function () {
          stepDay(1, root);
        };
      }

      var tabs = root.querySelectorAll('[data-day-tab]');
      for (var tb = 0; tb < tabs.length; tb++) {
        tabs[tb].onclick = function () {
          var target = parseInt(this.getAttribute('data-day-tab'), 10);
          state.activeDay = target;
          updateDeckPositions(root);
        };
      }

      /* Clic sur une journée cachée derrière (gauche ou droite) */
      var deckCols = root.querySelectorAll('.pl-deck .pl-day-col');
      for (var dc = 0; dc < deckCols.length; dc++) {
        deckCols[dc].onclick = function (e) {
          var pos = this.getAttribute('data-pos');
          if (pos && pos !== '0') {
            e.stopPropagation();
            var idx = parseInt(this.getAttribute('data-day-col'), 10);
            state.activeDay = idx;
            updateDeckPositions(root);
          }
        };
      }

      /* Glisser / Swiper / Scroller vers la gauche ou la droite */
      var stage = root.querySelector('#pl-deck-stage');
      if (stage) {
        var startX = null;
        var startY = null;

        stage.addEventListener('touchstart', function (e) {
          if (e.touches && e.touches.length === 1) {
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
          }
        }, { passive: true });

        stage.addEventListener('touchend', function (e) {
          if (startX === null) return;
          var endX = e.changedTouches[0].clientX;
          var endY = e.changedTouches[0].clientY;
          var dx = endX - startX;
          var dy = endY - startY;
          startX = null;
          startY = null;
          if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0) {
              stepDay(1, root);
            } else {
              stepDay(-1, root);
            }
          }
        }, { passive: true });

        var mouseDownX = null;
        stage.addEventListener('mousedown', function (e) {
          mouseDownX = e.clientX;
        });
        stage.addEventListener('mouseup', function (e) {
          if (mouseDownX === null) return;
          var dx = e.clientX - mouseDownX;
          mouseDownX = null;
          if (Math.abs(dx) > 55) {
            if (dx < 0) {
              stepDay(1, root);
            } else {
              stepDay(-1, root);
            }
          }
        });

        var wheelLock = false;
        stage.addEventListener('wheel', function (e) {
          if (Math.abs(e.deltaX) > Math.abs(e.deltaY) &&
              Math.abs(e.deltaX) > 18) {
            e.preventDefault();
            if (wheelLock) return;
            wheelLock = true;
            if (e.deltaX > 0) {
              stepDay(1, root);
            } else {
              stepDay(-1, root);
            }
            setTimeout(function () { wheelLock = false; }, 380);
          }
        }, { passive: false });
      }
    }

    var slotEls = root.querySelectorAll('.pl-slot');
    for (var i = 0; i < slotEls.length; i++) {
      slotEls[i].onclick = function (e) {
        var parentCol = this.closest('.pl-day-col');
        if (state.viewMode === 'day' &&
            parentCol &&
            parentCol.getAttribute('data-pos') !== '0') {
          return;
        }
        e.stopPropagation();
        var dIdx = parseInt(this.getAttribute('data-day-idx'), 10);
        var sId = this.getAttribute('data-slot-id');
        var list = state.schedule[dIdx] || [];
        for (var j = 0; j < list.length; j++) {
          if (list[j].id === sId) {
            state.editing = {
              dayIdx: dIdx,
              id: list[j].id,
              title: list[j].title,
              type: list[j].type,
              start: list[j].start,
              end: list[j].end,
              isNew: false
            };
            renderBoard(root);
            break;
          }
        }
      };
    }

    var addBtns = root.querySelectorAll('[data-add-day]');
    for (var k = 0; k < addBtns.length; k++) {
      addBtns[k].onclick = function (e) {
        e.stopPropagation();
        var dIdx = parseInt(this.getAttribute('data-add-day'), 10);
        state.editing = {
          dayIdx: dIdx,
          id: uid(),
          title: t('Session Deep Work', 'Deep Work Session'),
          type: 'prod',
          start: 960,
          end: 1050,
          isNew: true
        };
        renderBoard(root);
      };
    }

    if (state.editing) {
      var bg = root.querySelector('#pl-modal-bg');
      var cancel = root.querySelector('#pl-ed-cancel');
      var save = root.querySelector('#pl-ed-save');
      var del = root.querySelector('#pl-ed-del');

      if (cancel) {
        cancel.onclick = function () {
          state.editing = null;
          renderBoard(root);
        };
      }
      if (bg) {
        bg.onclick = function (e) {
          if (e.target === bg) {
            state.editing = null;
            renderBoard(root);
          }
        };
      }
      if (del) {
        del.onclick = function () {
          var ed = state.editing;
          state.schedule[ed.dayIdx] = state.schedule[ed.dayIdx].filter(
            function (x) { return x.id !== ed.id; }
          );
          state.editing = null;
          saveState();
          renderBoard(root);
        };
      }
      if (save) {
        save.onclick = function () {
          var ed = state.editing;
          var titleV = root.querySelector('#pl-ed-title').value.trim() ||
            t('Créneau', 'Slot');
          var typeV = root.querySelector('#pl-ed-type').value;
          var startV = toMin(root.querySelector('#pl-ed-start').value);
          var endV = toMin(root.querySelector('#pl-ed-end').value);
          if (endV <= startV) endV = startV + 45;

          var dayList = state.schedule[ed.dayIdx];
          if (ed.isNew) {
            dayList.push({
              id: ed.id,
              title: titleV,
              type: typeV,
              start: startV,
              end: endV
            });
          } else {
            for (var m = 0; m < dayList.length; m++) {
              if (dayList[m].id === ed.id) {
                dayList[m].title = titleV;
                dayList[m].type = typeV;
                dayList[m].start = startV;
                dayList[m].end = endV;
                break;
              }
            }
          }
          dayList.sort(function (a, b) { return a.start - b.start; });
          state.editing = null;
          saveState();
          renderBoard(root);
        };
      }
    }
  }

  function openPlanView() {
    var ids = [
      'cal-view', 'stats-view', 'pomo-view',
      'meth-view', 'ranks-view'
    ];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) el.classList.add('hidden');
    }
    var pv = document.getElementById('plan-view');
    if (pv) pv.classList.remove('hidden');

    var navs = document.querySelectorAll('.nav-item');
    for (var j = 0; j < navs.length; j++) {
      navs[j].classList.remove('active');
    }
    var navBtn = document.getElementById('nav-plan');
    if (navBtn) navBtn.classList.add('active');

    var drawer = document.getElementById('drawer');
    var veil = document.getElementById('drawer-veil');
    if (drawer) drawer.classList.remove('open');
    if (veil) veil.classList.remove('show');

    render();
  }

  function initPlan() {
    var mainEl = document.querySelector('main');
    if (mainEl && !document.getElementById('plan-view')) {
      var sec = document.createElement('section');
      sec.id = 'plan-view';
      sec.className = 'hidden';
      mainEl.appendChild(sec);
    }

    var workGrp = document.querySelector('#drawer .grp[data-g="work"] .grp-in');
    var navBtn = document.getElementById('nav-plan');
    var iconSvg =
      '<span class="ico"><svg viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
      'stroke-linejoin="round">' +
      '<rect x="3" y="4" width="18" height="18" rx="3"/>' +
      '<line x1="16" y1="2" x2="16" y2="6"/>' +
      '<line x1="8" y1="2" x2="8" y2="6"/>' +
      '<line x1="3" y1="10" x2="21" y2="10"/>' +
      '<path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>' +
      '</svg></span>' +
      '<span>' + t('Planifier la discipline', 'Plan Discipline') + '</span>';

    if (!navBtn && workGrp) {
      navBtn = document.createElement('button');
      navBtn.className = 'nav-item';
      navBtn.id = 'nav-plan';
      workGrp.appendChild(navBtn);
    }
    if (navBtn) {
      navBtn.innerHTML = iconSvg;
      navBtn.addEventListener('click', function (e) {
        e.preventDefault();
        openPlanView();
      });
    }

    document.addEventListener('click', function (e) {
      var item = e.target.closest('.nav-item');
      if (item && item.id !== 'nav-plan') {
        var pv = document.getElementById('plan-view');
        if (pv) pv.classList.add('hidden');
        if (navBtn) navBtn.classList.remove('active');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPlan);
  } else {
    initPlan();
  }
})();