'use strict';

/* ==========================================================================
   Just do - Bilan de la semaine
   Recapitulatif plein ecran, carte par carte (on touche pour avancer),
   puis une image 1080 x 1920 a partager (story, message...).
   Lecture seule : rien n'est ecrit sauf la semaine deja vue.
   ========================================================================== */
(function () {
  const KSEEN = 'justdo-bilan-seen';

  const TX = {
    fr: {
      title: 'Bilan de la semaine', yours: 'Ta semaine',
      tap: 'Touche pour continuer',
      pts: 'points gagnés', vsPrev: 'vs semaine précédente',
      first: 'Première semaine mesurée', same: 'Comme la semaine dernière',
      up: 'Tu progresses.', down: 'Tu as ralenti. On repart.',
      flat: 'Tu tiens le rythme.',
      work: 'Travail', workSub: 'd\'heures de travail notées',
      pomo: 'en Pomodoro', daysGood: 'jours à 2 h ou plus',
      sleep: 'Sommeil', sleepSub: 'de sommeil en moyenne',
      nightsGood: 'nuits entre 7 et 9 h', nights: 'nuits notées',
      gym: 'Sport', sess: 'séances', sess1: 'séance',
      gymNone: 'Aucune séance cette semaine.',
      trk: 'Tes tableaux',
      plan: 'Planifier', planSub: 'de ta semaine validée',
      subj: 'Où est passé ton focus',
      rank: 'Ton rang', streak: 'Série', days: 'jours', day1: 'jour',
      toNext: 'avant',
      share: 'Partager l\'image', save: 'Enregistrer', close: 'Fermer',
      dl: 'Télécharger', voeuK: 'Ton vœu',
      votesSub: 'votes cette semaine pour la personne que tu veux devenir',
      vote1Sub: 'vote cette semaine pour la personne que tu veux devenir',
      empty: 'Rien de noté cette semaine.',
      emptySub: 'Note ton sommeil, ton travail et ton sport chaque jour : ' +
        'ton bilan t\'attendra dimanche soir.',
      prev: 'Semaine précédente', next: 'Semaine suivante',
      shareTxt: 'Mon bilan de la semaine sur Just do',
      saved: 'Image enregistrée',
      mon: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
      hrs: 'h', min: 'min', focus: 'Focus',
      verdictT: 'Verdict'
    },
    en: {
      title: 'Weekly recap', yours: 'Your week',
      tap: 'Tap to continue',
      pts: 'points earned', vsPrev: 'vs last week',
      first: 'First week measured', same: 'Same as last week',
      up: 'You are moving up.', down: 'You slowed down. Go again.',
      flat: 'You are holding the pace.',
      work: 'Work', workSub: 'of work logged',
      pomo: 'in Pomodoro', daysGood: 'days at 2 h or more',
      sleep: 'Sleep', sleepSub: 'of sleep on average',
      nightsGood: 'nights between 7 and 9 h', nights: 'nights logged',
      gym: 'Workout', sess: 'sessions', sess1: 'session',
      gymNone: 'No workout this week.',
      trk: 'Your trackers',
      plan: 'Planner', planSub: 'of your week checked off',
      subj: 'Where your focus went',
      rank: 'Your rank', streak: 'Streak', days: 'days', day1: 'day',
      toNext: 'to',
      share: 'Share image', save: 'Save', close: 'Close',
      dl: 'Download', voeuK: 'Your vow',
      votesSub: 'votes this week for the person you want to become',
      vote1Sub: 'vote this week for the person you want to become',
      empty: 'Nothing logged this week.',
      emptySub: 'Log your sleep, work and workouts every day: ' +
        'your recap will be waiting on Sunday evening.',
      prev: 'Previous week', next: 'Next week',
      shareTxt: 'My weekly recap on Just do',
      saved: 'Image saved',
      mon: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
      hrs: 'h', min: 'min', focus: 'Focus',
      verdictT: 'Verdict'
    }
  };

  const lg = () => (localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr');
  const T = () => TX[lg()];
  const loc = () => (lg() === 'en' ? 'en-GB' : 'fr-FR');
  const p2 = (n) => String(n).padStart(2, '0');
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
  const read = (k, d) => {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }
    catch (e) { return d; }
  };
  const calm = () => document.documentElement.classList.contains('perf-mode') ||
    !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- Dates ---------- */
  const day0 = (d) => { const x = d ? new Date(d) : new Date(); x.setHours(0, 0, 0, 0); return x; };
  const addD = (d, n) => { const x = day0(d); x.setDate(x.getDate() + n); return x; };
  const key = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const dow = (d) => (d.getDay() + 6) % 7;
  const monday = (d) => addD(d, -dow(d));

  /* Semaine proposee : le dimanche, la semaine en cours ;
     sinon la derniere semaine complete */
  function defaultMonday() {
    const t = day0();
    return dow(t) === 6 ? monday(t) : addD(monday(t), -7);
  }
  /* Le bilan "est pret" le dimanche a partir de 17 h et le lundi */
  function readyWeek() {
    const n = new Date();
    const d = dow(n);
    if (d === 6 && n.getHours() >= 17) return key(monday(n));
    if (d === 0) return key(addD(monday(n), -7));
    return null;
  }

  function fmtHours(h) {
    const H = Math.floor(h + 1e-9);
    const m = Math.round((h - H) * 60);
    if (!H) return m + ' min';
    return m ? H + ' h ' + p2(m) : H + ' h';
  }
  function range(a) {
    const b = addD(a, 6);
    const o = { day: 'numeric', month: 'long' };
    const sa = a.toLocaleDateString(loc(), a.getMonth() === b.getMonth()
      ? { day: 'numeric' } : o);
    return (lg() === 'en' ? '' : 'du ') + sa + (lg() === 'en' ? ' – ' : ' au ') +
      b.toLocaleDateString(loc(), o);
  }

  /* ---------- Calcul ---------- */
  const val = (e) => {
    if (typeof e === 'number') return e;
    if (e && typeof e === 'object') return parseFloat(e.value) || 0;
    return parseFloat(e) || 0;
  };

  function weekData(mon) {
    const data = read('justdo-data', {}) || {};
    const prodM = data.prod || {};
    const sleepM = data.sleep || {};
    const gymM = data.gym || {};
    const ps = read('justdo-pomo-stats', {}) || {};
    const cfg = read('justdo-cfg', {}) || {};
    const sess = Array.isArray(cfg.sessions) ? cfg.sessions : [];
    const today = key(day0());
    const keys = [];
    for (let i = 0; i < 7; i++) keys.push(key(addD(mon, i)));

    const prod = keys.map((k) => val(prodM[k]));
    const sleep = keys.map((k) => (sleepM[k] ? val(sleepM[k]) : null));
    const gym = keys.map((k) => {
      const e = gymM[k];
      if (!e) return null;
      /* plusieurs activites possibles le meme jour (cats) */
      const ids = Array.isArray(e.cats) && e.cats.length ? e.cats : [e.cat];
      const s = sess.find((x) => x.id === ids[0]);
      return { name: s ? s.name : '', n: ids.length, color: s && /^#[0-9a-f]{6}$/i.test(s.color)
        ? s.color : '#ff6b6b' };
    });
    /* minutes par jour : minByDay sur ce site (byDay = sessions, 25 min
       chacune pour les jours d'avant minByDay) */
    const focusMin = keys.reduce((a, k) => a + (ps.minByDay && ps.minByDay[k] != null
      ? (Number(ps.minByDay[k]) || 0) : ((ps.byDay && Number(ps.byDay[k])) || 0) * 25), 0);
    const subj = {};
    keys.forEach((k) => {
      const d = ps.bySubj && ps.bySubj[k];
      if (d) Object.keys(d).forEach((n) => { subj[n] = (subj[n] || 0) + d[n]; });
    });
    const subjects = Object.keys(subj).map((n) => ({ name: n, min: subj[n] }))
      .sort((a, b) => b.min - a.min).slice(0, 4);

    let pDone = 0;
    let pTot = 0;
    if (window.JustDoPlan && window.JustDoPlan.dayProgress) {
      keys.forEach((k) => {
        if (k > today) return;
        const p = window.JustDoPlan.dayProgress(k);
        if (p) { pDone += p.done; pTot += p.total; }
      });
    }

    /* tableaux perso notes cette semaine-la : { name, color, days, text } */
    const app = window.justdoApp;
    const trk = app && app.trkWeek ? app.trkWeek(keys) : [];

    const slept = sleep.filter((v) => v != null);
    const prodH = prod.reduce((a, b) => a + b, 0);
    return {
      mon: mon, keys: keys, prod: prod, sleep: sleep, gym: gym,
      prodH: prodH,
      prodDays: prod.filter((v) => v >= 2).length,
      sleepAvg: slept.length ? slept.reduce((a, b) => a + b, 0) / slept.length : 0,
      sleepN: slept.length,
      sleepGood: slept.filter((v) => v >= 7 && v <= 9).length,
      gymN: gym.reduce((a, g) => a + (g ? g.n || 1 : 0), 0),
      focusMin: focusMin, subjects: subjects, trk: trk,
      plan: pTot ? Math.round(pDone / pTot * 100) : null,
      points: window.rangsWeekPoints ? window.rangsWeekPoints(keys) : 0,
      empty: !prodH && !slept.length && !gym.some(Boolean) && !focusMin && !pDone &&
        !trk.length
    };
  }

  function pctDelta(a, b) {
    if (!b) return null;
    return Math.round((a - b) / b * 100);
  }

  /* ---------- Rendu des cartes ---------- */
  function bars(list, max, colorOf, labelOf) {
    const L = T();
    return '<div class="bl-bars7">' + list.map((v, i) => {
      const h = v ? Math.max(4, Math.min(100, v / max * 100)) : 0;
      return '<div class="bl-b"><span class="bl-bv">' + (v ? esc(labelOf(v)) : '') +
        '</span><i style="--h:' + h.toFixed(1) + '%;--c:' + colorOf(v) +
        ';--d:' + (i * 55) + 'ms"></i><b>' + L.mon[i] + '</b></div>';
    }).join('') + '</div>';
  }
  const sleepCol = (v) => (v >= 8 && v <= 9 ? '#2dd47b' : (v >= 7 && v <= 10) ? '#7ee0a8'
    : (v >= 6 && v <= 11) ? '#f0b438' : '#ef4b50');

  function deltaChip(d) {
    const L = T();
    if (d == null) return '';
    const cls = d > 0 ? 'up' : d < 0 ? 'down' : '';
    return '<span class="bl-delta ' + cls + '">' + (d > 0 ? '+' : '') + d +
      ' % <small>' + esc(L.vsPrev) + '</small></span>';
  }
  const num = (v, txt) => '<b class="bl-num" data-to="' + v + '">' + esc(txt) + '</b>';

  function slides(w, pw, rk) {
    const L = T();
    const out = [];
    const dPts = pw.points ? pctDelta(w.points, pw.points) : null;
    const verdict = !pw.points ? L.first : dPts > 4 ? L.up : dPts < -4 ? L.down : L.flat;

    out.push({
      c: '#9aa4ff', cls: 'intro',
      h: '<p class="bl-kick">' + esc(L.yours) + '</p>' +
        '<div class="bl-week"><button type="button" class="bl-wk" data-wk="-1" aria-label="' +
        esc(L.prev) + '">‹</button><span>' + esc(range(w.mon)) + '</span>' +
        '<button type="button" class="bl-wk" data-wk="1" aria-label="' + esc(L.next) +
        '"' + (key(w.mon) >= key(monday(day0())) ? ' disabled' : '') + '>›</button></div>' +
        (w.empty
          ? '<h2 class="bl-big">' + esc(L.empty) + '</h2><p class="bl-sub">' +
            esc(L.emptySub) + '</p>'
          : '<div class="bl-hero">+' + num(w.points, String(w.points)) + '</div>' +
            '<p class="bl-sub">' + esc(L.pts) + '</p>' + deltaChip(dPts) +
            '<p class="bl-verdict">' + esc(verdict) + '</p>')
    });
    if (w.empty) return out;

    if (w.prodH || w.focusMin) {
      const max = Math.max(4, ...w.prod);
      out.push({
        c: '#2dd47b',
        h: '<p class="bl-kick">' + esc(L.work) + '</p>' +
          '<div class="bl-hero">' + esc(fmtHours(w.prodH)) + '</div>' +
          '<p class="bl-sub">' + esc(L.workSub) + '</p>' +
          deltaChip(pw.prodH ? pctDelta(w.prodH, pw.prodH) : null) +
          bars(w.prod, max, (v) => (v >= 2 ? '#2dd47b' : v >= 1 ? '#f0b438' : '#ef4b50'),
            (v) => fmtHours(v).replace(' h ', 'h').replace(' min', 'm')) +
          '<div class="bl-facts"><span><b>' + w.prodDays + '/7</b> ' + esc(L.daysGood) +
          '</span>' + (w.focusMin ? '<span><b>' + esc(fmtHours(w.focusMin / 60)) +
          '</b> ' + esc(L.pomo) + '</span>' : '') + '</div>'
      });
    }

    if (w.sleepN) {
      out.push({
        c: '#7891ff',
        h: '<p class="bl-kick">' + esc(L.sleep) + '</p>' +
          '<div class="bl-hero">' + esc(fmtHours(Math.round(w.sleepAvg * 4) / 4)) + '</div>' +
          '<p class="bl-sub">' + esc(L.sleepSub) + '</p>' +
          bars(w.sleep.map((v) => v || 0), 11, sleepCol,
            (v) => fmtHours(v).replace(' h ', 'h').replace(' min', 'm')) +
          '<div class="bl-facts"><span><b>' + w.sleepGood + '/' + w.sleepN + '</b> ' +
          esc(L.nightsGood) + '</span></div>'
      });
    }

    out.push({
      c: '#ff6b6b',
      h: '<p class="bl-kick">' + esc(L.gym) + '</p>' +
        '<div class="bl-hero">' + num(w.gymN, String(w.gymN)) + '</div>' +
        '<p class="bl-sub">' + esc(w.gymN === 1 ? L.sess1 : L.sess) + '</p>' +
        '<div class="bl-dots">' + w.gym.map((g, i) => '<span class="' + (g ? 'on' : '') +
          '" style="--c:' + (g ? g.color : '#2a2a38') + ';--d:' + (i * 60) + 'ms"><i></i><b>' +
          L.mon[i] + '</b></span>').join('') + '</div>' +
        (w.gymN ? '' : '<p class="bl-sub2">' + esc(L.gymNone) + '</p>')
    });

    if (w.trk.length) {
      out.push({
        c: w.trk[0].color,
        h: '<p class="bl-kick">' + esc(L.trk) + '</p><ul class="bl-subj bl-trk">' +
          w.trk.map((x, i) => '<li style="--c:' + x.color + ';--w:' + (x.days / 7 * 100).toFixed(1) +
            '%;--d:' + (i * 80) + 'ms"><span>' + esc(x.name) + '<small>' + x.days + '/7 ' +
            esc(L.days) + '</small></span>' + (x.text ? '<b>' + esc(x.text) + '</b>' : '') +
            '<i></i></li>').join('') + '</ul>'
      });
    }

    if (w.plan || w.subjects.length) {
      const maxS = w.subjects.length ? w.subjects[0].min : 1;
      out.push({
        c: '#d4af5a',
        h: '<p class="bl-kick">' + esc(L.plan) + '</p>' +
          (w.plan ? '<div class="bl-ring" style="--p:' + w.plan + '"><b>' +
            num(w.plan, w.plan + ' %') + '</b></div><p class="bl-sub">' +
            esc(L.planSub) + '</p>' : '') +
          (w.subjects.length ? '<p class="bl-h4">' + esc(L.subj) + '</p><ul class="bl-subj">' +
            w.subjects.map((s, i) => '<li style="--w:' + (s.min / maxS * 100).toFixed(1) +
              '%;--d:' + (i * 80) + 'ms"><span>' + esc(s.name) + '</span><b>' +
              esc(fmtHours(s.min / 60)) + '</b><i></i></li>').join('') + '</ul>' : '')
      });
    }

    /* le voeu : chaque action de la semaine a ete un vote pour lui */
    const V = window.JustDoVoeu;
    const vo = V && V.get ? V.get() : null;
    if (vo) {
      const n = V.votes(mon);
      out.push({
        c: '#9aa4ff',
        h: '<p class="bl-kick">' + esc(L.voeuK) + '</p>' +
          '<div class="bl-hero">' + num(n, String(n)) + '</div>' +
          '<p class="bl-sub">' + esc(n === 1 ? L.vote1Sub : L.votesSub) + '</p>' +
          '<blockquote class="bl-voeu">« ' + esc(vo.text) + ' »</blockquote>'
      });
    }

    out.push({ c: rk ? rk.color : '#9aa4ff', cls: 'final', h: '' });
    return out;
  }

  /* ---------- Image a partager (canvas) ---------- */
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawImage(w, pw, rk) {
    const L = T();
    const W = 1080;
    const H = 1920;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d');
    const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const acc = rk ? rk.color : '#9aa4ff';

    c.fillStyle = '#010103';
    c.fillRect(0, 0, W, H);
    let g = c.createRadialGradient(W * 0.8, 120, 0, W * 0.8, 120, 900);
    g.addColorStop(0, acc + '55');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(80, H - 200, 0, 80, H - 200, 800);
    g.addColorStop(0, 'rgba(154,164,255,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    c.textBaseline = 'alphabetic';
    c.fillStyle = '#868696';
    c.font = '700 30px ' + sans;
    c.letterSpacing = '6px';
    c.fillText('JUST DO', 90, 150);
    c.letterSpacing = '0px';
    c.fillStyle = '#f4f4f8';
    c.font = '800 76px ' + sans;
    c.fillText(L.title, 90, 250);
    c.fillStyle = '#a4a4b4';
    c.font = '500 38px ' + sans;
    c.fillText(range(w.mon).replace(/^du /, ''), 90, 312);

    /* points */
    c.fillStyle = '#ffffff';
    c.font = '850 190px ' + sans;
    const pts = '+' + w.points;
    c.fillText(pts, 82, 530);
    const pw2 = c.measureText(pts).width;
    c.fillStyle = '#868696';
    c.font = '600 38px ' + sans;
    c.fillText('pts', 100 + pw2, 530);
    const d = pw.points ? pctDelta(w.points, pw.points) : null;
    if (d != null) {
      const txt = (d > 0 ? '+' : '') + d + ' % ' + L.vsPrev;
      c.font = '700 34px ' + sans;
      const tw = c.measureText(txt).width;
      rr(c, 90, 570, tw + 48, 64, 32);
      c.fillStyle = d >= 0 ? 'rgba(45,212,123,0.16)' : 'rgba(239,75,80,0.16)';
      c.fill();
      c.fillStyle = d >= 0 ? '#2dd47b' : '#ef4b50';
      c.fillText(txt, 114, 614);
    }

    /* 4 cartes */
    const cards = [
      [L.work, fmtHours(w.prodH), '#2dd47b'],
      [L.sleep, w.sleepN ? fmtHours(Math.round(w.sleepAvg * 4) / 4) : '—', '#7891ff'],
      [L.gym, w.gymN + ' ' + (w.gymN === 1 ? L.sess1 : L.sess), '#ff6b6b'],
      w.plan ? [L.plan, w.plan + ' %', '#d4af5a']
        : [L.focus, fmtHours(w.focusMin / 60), '#9aa4ff']
    ];
    const cw = 435;
    const ch = 220;
    cards.forEach((cd, i) => {
      const x = 90 + (i % 2) * (cw + 30);
      const y = 700 + Math.floor(i / 2) * (ch + 30);
      rr(c, x, y, cw, ch, 36);
      c.fillStyle = '#0b0b12';
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.08)';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = cd[2];
      rr(c, x + 34, y + 38, 14, 14, 7);
      c.fill();
      c.fillStyle = '#a4a4b4';
      c.font = '600 32px ' + sans;
      c.fillText(cd[0], x + 62, y + 56);
      c.fillStyle = '#ffffff';
      c.font = '800 64px ' + sans;
      c.fillText(cd[1], x + 34, y + 160, cw - 60);
    });

    /* barres de travail */
    const by = 1490;
    const bh = 190;
    const max = Math.max(4, ...w.prod);
    c.fillStyle = '#868696';
    c.font = '700 26px ' + sans;
    c.letterSpacing = '4px';
    c.fillText(L.work.toUpperCase(), 90, by - bh - 30);
    c.letterSpacing = '0px';
    w.prod.forEach((v, i) => {
      const x = 90 + i * 132;
      const h = v ? Math.max(10, v / max * bh) : 6;
      rr(c, x, by - h, 96, h, 16);
      c.fillStyle = !v ? '#1a1a26' : v >= 2 ? '#2dd47b' : v >= 1 ? '#f0b438' : '#ef4b50';
      c.fill();
      c.fillStyle = '#868696';
      c.font = '700 30px ' + sans;
      c.textAlign = 'center';
      c.fillText(L.mon[i], x + 48, by + 48);
      c.textAlign = 'left';
    });

    /* rang */
    if (rk) {
      c.fillStyle = acc;
      c.font = '800 54px ' + sans;
      c.fillText(rk.name, 90, 1660);
      c.fillStyle = '#a4a4b4';
      c.font = '600 34px ' + sans;
      c.fillText(rk.points + ' pts · ' + L.streak + ' ' + rk.streak + ' ' +
        (rk.streak === 1 ? L.day1 : L.days), 90, 1712);
    }

    /* pied */
    c.fillStyle = '#e5383b';
    c.font = '700 46px Georgia, "Times New Roman", serif';
    c.textAlign = 'right';
    c.fillText('Break the cycle', W - 90, 1830);
    c.fillStyle = '#5c5c6c';
    c.font = '500 28px ' + sans;
    c.textAlign = 'left';
    c.fillText('metalknight00.github.io/just-do', 90, 1830);
    return cv;
  }

  /* ---------- Ecran ---------- */
  let el = null;
  let idx = 0;
  let list = [];
  let mon = null;
  let cur = null;
  let img = null;

  function build() {
    const w = weekData(mon);
    const pw = weekData(addD(mon, -7));
    let rk = null;
    try { rk = window.rangsInfo ? window.rangsInfo() : null; } catch (e) { rk = null; }
    cur = { w: w, pw: pw, rk: rk };
    img = null;
    list = slides(w, pw, rk);
    const L = T();
    el.querySelector('.bl-prog').innerHTML = list.map(() => '<i><b></b></i>').join('');
    el.querySelector('.bl-stage').innerHTML = list.map((s, i) =>
      '<section class="bl-s ' + (s.cls || '') + '" data-i="' + i + '" style="--c:' + s.c +
      '" aria-hidden="true">' + (s.cls === 'final' ? finalHtml(rk) : s.h) +
      (i < list.length - 1 ? '<p class="bl-hint">' + esc(L.tap) + '</p>' : '') +
      '</section>').join('');
  }

  function finalHtml(rk) {
    const L = T();
    return '<p class="bl-kick">' + esc(L.rank) + '</p>' +
      (rk ? '<div class="bl-rk" style="--c:' + rk.color + '">' +
        '<div class="bl-rk-art">' + rk.art() + '</div>' +
        '<h2>' + esc(rk.name) + '</h2><p class="bl-sub">' + esc(rk.quote) + '</p>' +
        '<div class="bl-facts"><span><b>' + rk.points + '</b> pts</span><span><b>' +
        rk.streak + '</b> ' + esc(rk.streak === 1 ? L.day1 : L.days) + ' · ' +
        esc(L.streak.toLowerCase()) + '</span>' + (rk.next ? '<span><b>' +
        Math.max(0, rk.next.min - rk.points) + '</b> pts ' + esc(L.toNext) + ' ' +
        esc(rk.next.name) + '</span>' : '') + '</div></div>' : '') +
      '<div class="bl-shot"><img alt="" decoding="async"></div>' +
      '<div class="bl-acts"><button type="button" class="primary" data-bl="share">' +
      esc(L.share) + '</button><button type="button" class="ghost" data-bl="save">' +
      esc(L.dl) + '</button><button type="button" class="ghost" data-bl="close">' +
      esc(L.close) + '</button></div>';
  }

  function paintImg() {
    if (img || !cur) return;
    img = drawImage(cur.w, cur.pw, cur.rk);
    const im = el.querySelector('.bl-shot img');
    if (im) im.src = img.toDataURL('image/png');
  }

  function go(i) {
    if (i < 0) i = 0;
    if (i >= list.length) { close(); return; }
    idx = i;
    const secs = el.querySelectorAll('.bl-s');
    secs.forEach((s, j) => {
      s.classList.toggle('on', j === i);
      s.classList.toggle('past', j < i);
      s.setAttribute('aria-hidden', j === i ? 'false' : 'true');
    });
    el.querySelectorAll('.bl-prog i').forEach((b, j) => {
      b.classList.toggle('full', j < i);
      b.classList.toggle('on', j === i);
    });
    el.style.setProperty('--c', list[i].c);
    const s = secs[i];
    if (s) countUp(s);
    if (list[i].cls === 'final') paintImg();
  }

  function countUp(s) {
    if (calm()) return;
    s.querySelectorAll('.bl-num').forEach((n) => {
      const to = +n.getAttribute('data-to') || 0;
      const txt = n.textContent;
      if (!to) return;
      const suf = txt.replace(/^\d+/, '');
      const t0 = performance.now();
      const dur = 900;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        n.textContent = Math.round(to * e) + suf;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* nom du fichier : just-do-bilan-2026-12-07.png (lundi de la semaine) */
  const fileName = () => 'just-do-bilan-' + (mon ? key(mon) : key(day0())) + '.png';
  function download(blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function save() {
    paintImg();
    if (!img) return;
    img.toBlob((blob) => { if (blob) download(blob); }, 'image/png');
  }
  function share() {
    paintImg();
    if (!img) return;
    const L = T();
    img.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], fileName(), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], text: L.shareTxt }).catch(() => {});
        return;
      }
      download(blob);
    }, 'image/png');
  }

  function onKey(e) {
    if (!el || el.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(idx + 1); }
    else if (e.key === 'ArrowLeft') go(idx - 1);
  }

  function mount() {
    el = document.createElement('div');
    el.id = 'bilan';
    el.className = 'bl';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', T().title);
    el.innerHTML = '<div class="bl-glow" aria-hidden="true"></div>' +
      '<div class="bl-top"><div class="bl-prog"></div>' +
      '<button type="button" class="bl-x" data-bl="close" aria-label="' +
      esc(T().close) + '">×</button></div><div class="bl-stage"></div>';
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-bl]');
      if (b) {
        const act = b.getAttribute('data-bl');
        if (act === 'close') close();
        else if (act === 'save') save();
        else share();
        return;
      }
      const wk = e.target.closest('[data-wk]');
      if (wk) {
        if (wk.disabled) return;
        mon = addD(mon, 7 * +wk.getAttribute('data-wk'));
        build();
        go(0);
        return;
      }
      if (list[idx] && list[idx].cls === 'final') return;
      const r = el.getBoundingClientRect();
      go(e.clientX < r.left + r.width * 0.3 ? idx - 1 : idx + 1);
    });
    document.addEventListener('keydown', onKey);
  }

  function open(monKey) {
    if (!el) mount();
    mon = monKey ? day0(new Date(monKey + 'T00:00:00')) : defaultMonday();
    build();
    el.hidden = false;
    document.documentElement.classList.add('bl-open');
    try { localStorage.setItem(KSEEN, key(mon)); } catch (e) { /* */ }
    requestAnimationFrame(() => {
      el.classList.add('in');
      go(0);
    });
    if (window.homeShow) setTimeout(window.homeShow, 400);
  }

  function close() {
    if (!el) return;
    el.classList.remove('in');
    document.documentElement.classList.remove('bl-open');
    setTimeout(() => { el.hidden = true; }, calm() ? 0 : 260);
  }

  window.JustDoBilan = {
    open: open,
    /* semaine a mettre en avant sur l'accueil (null si rien de neuf) */
    pending: function () {
      const w = readyWeek();
      if (!w) return null;
      return localStorage.getItem(KSEEN) === w ? null : w;
    }
  };
})();
