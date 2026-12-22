/* ==========================================================================
   Just do - Courbe d'un tableau « En nombre » (v1.10.0)
   Un point par score (ou par jour note pour une quantite), dans l'ordre, et
   la ligne de l'objectif. SVG fait a la main, sans bibliotheque.
   On glisse le doigt ou la souris (ou les fleches du clavier) pour lire
   chaque valeur ; « Voir les notes » les donne toutes en liste.
   ========================================================================== */
(function () {
  'use strict';

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
  const f1 = (n) => n.toFixed(1);
  const r1 = (n) => Math.round(n * 10) / 10;
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

  /* ---------- Echelle : graduations rondes ---------- */
  function scale(vals, goal, max) {
    const all = vals.concat(goal);
    const whole = all.every(Number.isInteger);
    const most = 5;                             /* intervalles */
    let lo = 0;
    let hi = max || Math.max(...all) * 1.02;
    if (max) {
      /* un score : on se rapproche des valeurs, sans jamais montrer moins
         du quart de l'echelle ; pres de zero, on part de zero */
      lo = Math.min(Math.min(...all) - max * 0.08, max * 0.75);
      if (lo < max * 0.2) lo = 0;
    }
    if (!(hi > lo)) { lo = 0; hi = 1; }         /* jamais, sauf donnees abimees */
    const down = (s) => Math.floor(lo / s + 1e-9) * s;
    let step = 0;
    for (let p = Math.floor(Math.log10((hi - lo) / most)); !step; p++) {
      step = [1, 2, 2.5, 5].map((m) => m * Math.pow(10, p)).find((s) =>
        (!whole || s % 1 === 0) && (hi - down(s)) / s <= most + 1e-9) || 0;
    }
    lo = down(step);
    if (!max) hi = Math.ceil(hi / step - 1e-9) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 1e6; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
    /* le maximum est toujours ecrit (« sur 36 »), sans toucher son voisin */
    if (hi - ticks[ticks.length - 1] > step / 1e6) {
      if (hi - ticks[ticks.length - 1] < step * 0.6) ticks.pop();
      ticks.push(hi);
    }
    return { lo: lo, hi: hi, ticks: ticks };
  }

  /* ---------- Phrase sous le titre ---------- */
  function trend(pts, o) {
    const n = pts.length;
    const k = Math.min(5, Math.floor(n / 2));
    const qty = !o.max;
    if (k < 3) {
      return o.en
        ? n + (qty ? ' days logged' : ' scores') + ' in this period.'
        : n + (qty ? ' jours notés' : ' scores') + ' sur cette période.';
    }
    const a = o.text(r1(mean(pts.slice(-k).map((p) => p.v))));
    const b = o.text(r1(mean(pts.slice(-2 * k, -k).map((p) => p.v))));
    const same = a === b;
    return o.en
      ? 'Your last ' + k + (qty ? ' logged days' : ' scores') + ': ' + a + ' on average, ' +
        (same ? 'like the ' + k + ' before.' : 'against ' + b + ' for the ' + k + ' before.')
      : 'Tes ' + k + (qty ? ' derniers jours notés' : ' derniers scores') + ' : ' + a + ' en moyenne, ' +
        (same ? 'comme les ' + k + ' d\'avant.' : 'contre ' + b + ' pour les ' + k + ' d\'avant.');
  }

  /* ---------- Dessin ---------- */
  function svgOf(W, H, o, g) {
    const pts = o.pts, S = g.S;
    const lab = (v) => o.num(v);
    let h = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H +
      '" aria-hidden="true">';
    /* graduations ; celle de l'objectif passe avant ses voisines */
    const gy = g.y(o.goal);
    S.ticks.forEach((v) => {
      const y = g.y(v);
      h += '<line class="cv-grid" x1="' + g.l + '" x2="' + g.r + '" y1="' + f1(y) + '" y2="' + f1(y) + '"/>';
      if (Math.abs(y - gy) < 12) return;
      h += '<text class="cv-tk" x="' + (g.l - 7) + '" y="' + f1(y + 3.5) + '">' + esc(lab(v)) + '</text>';
    });
    h += '<line class="cv-gl" x1="' + g.l + '" x2="' + g.r + '" y1="' + f1(gy) + '" y2="' + f1(gy) + '"/>' +
      '<text class="cv-tk goal" x="' + (g.l - 7) + '" y="' + f1(gy + 3.5) + '">' + esc(lab(o.goal)) + '</text>';
    /* dates : premiere, milieu, derniere */
    const n = pts.length;
    const at = [0];
    if (n > 4 && g.r - g.l > 200) at.push(Math.floor((n - 1) / 2));
    at.push(n - 1);
    let seen = '';
    at.forEach((i) => {
      const txt = o.day(pts[i].k);
      if (txt === seen) return;
      seen = txt;
      h += '<text class="cv-dt" x="' + f1(g.x(i)) + '" y="' + (H - 5) + '" text-anchor="' +
        (i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle') + '">' + esc(txt) + '</text>';
    });
    /* la ligne, les points, la derniere valeur */
    h += '<polyline class="cv-ln" points="' + pts.map((p, i) => f1(g.x(i)) + ',' + f1(g.y(p.v))).join(' ') + '"/>';
    /* points serres : sans liseré, puis seulement le dernier */
    const gap = (g.r - g.l - 6) / (n - 1);
    pts.forEach((p, i) => {
      if (gap < 11 && i < n - 1) return;
      h += '<circle class="cv-pt' + (gap < 18 && i < n - 1 ? ' near' : '') + '" cx="' + f1(g.x(i)) +
        '" cy="' + f1(g.y(p.v)) + '" r="' + (i < n - 1 ? 4 : 5) + '"/>';
    });
    const last = pts[n - 1], ly = g.y(last.v);
    let up = last.v >= pts[n - 2].v;
    if (up && ly - 24 < 0) up = false;
    if (!up && ly + 20 > g.b) up = true;
    h += '<text class="cv-v" x="' + f1(g.r + 5) + '" y="' + f1(up ? ly - 11 : ly + 20) + '" text-anchor="end">' +
      esc(lab(last.v)) + '</text>' +
      '<g class="cv-cur" visibility="hidden"><line y1="' + g.t + '" y2="' + g.b + '"/><circle r="5.5"/></g>';
    return h + '</svg>';
  }

  let live = null;      /* dernier dessin : { el, o, w } */

  function plot(el, o) {
    const box = el.querySelector('.cv-box');
    if (!box) return;
    const W = Math.round(box.clientWidth);
    if (W < 120) return;                       /* page cachee : dessine plus tard */
    const H = W < 560 ? 168 : 210;
    const S = scale(o.pts.map((p) => p.v), o.goal, o.max);
    const chars = Math.max(...S.ticks.concat(o.goal).map((v) => o.num(v).length));
    const g = { S: S, l: Math.round(12 + chars * 6.8), r: W - 12, t: 14, b: H - 24 };
    const n = o.pts.length;
    g.x = (i) => g.l + 6 + (n > 1 ? i / (n - 1) : 0) * (g.r - g.l - 6);
    g.y = (v) => g.b - (v - S.lo) / (S.hi - S.lo) * (g.b - g.t);
    box.innerHTML = svgOf(W, H, o, g) + '<div class="cv-tip" role="status" hidden></div>';
    live = { el: el, o: o, w: W };

    const tip = box.querySelector('.cv-tip'), cur = box.querySelector('.cv-cur');
    let at = -1, wait = 0;
    const hide = () => {
      at = -1;
      tip.hidden = true;
      cur.setAttribute('visibility', 'hidden');
    };
    const show = (i) => {
      clearTimeout(wait);
      i = Math.max(0, Math.min(n - 1, i));
      if (i === at) return;
      at = i;
      const p = o.pts[i], x = g.x(i);
      cur.setAttribute('visibility', 'visible');
      cur.firstChild.setAttribute('x1', f1(x));
      cur.firstChild.setAttribute('x2', f1(x));
      cur.lastChild.setAttribute('cx', f1(x));
      cur.lastChild.setAttribute('cy', f1(g.y(p.v)));
      tip.textContent = '';
      const b = document.createElement('b');
      b.textContent = o.text(p.v);
      tip.appendChild(b);
      tip.appendChild(document.createTextNode(o.day(p.k, true) +
        (p.n ? ' · score ' + p.n : '')));
      tip.hidden = false;
      const w = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(W - w, x - w / 2)) + 'px';
    };
    const near = (e) => {
      const x = e.clientX - box.getBoundingClientRect().left;
      return Math.round((x - g.l - 6) / Math.max(1, g.r - g.l - 6) * (n - 1));
    };
    box.onpointermove = (e) => show(near(e));
    box.onpointerdown = (e) => show(near(e));
    box.onpointerleave = (e) => { if (e.pointerType === 'mouse') hide(); };
    /* au doigt, la valeur reste lisible un moment apres le toucher */
    box.onpointerup = box.onpointercancel = (e) => {
      if (e.pointerType !== 'mouse') { clearTimeout(wait); wait = setTimeout(hide, 2200); }
    };
    box.onblur = hide;
    box.onkeydown = (e) => {
      const k = { ArrowLeft: at < 0 ? n - 1 : at - 1, ArrowRight: at < 0 ? 0 : at + 1, Home: 0, End: n - 1 }[e.key];
      if (e.key === 'Escape' && at >= 0) { hide(); return; }
      if (k === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      show(k);
    };
  }

  /* o : { pts: [{ k: date, v, n: numero du score ce jour-la ou 0 }], total,
     goal, max, color, en, text(v), num(v), day(k, long), open, onOpen, onPick } */
  function draw(el, o) {
    const T = (fr, en) => (o.en ? en : fr);
    const n = o.pts.length;
    el.style.setProperty('--tc', o.color);
    const head = '<div class="cv-h"><b>' + T('Ta progression', 'Your progress') + '</b>' +
      '<span class="cv-goal"><i></i>' + T('Objectif : ', 'Goal: ') + esc(o.text(o.goal)) + '</span></div>';
    if (n < 2) {
      live = null;
      const some = (o.total || 0) > n;
      el.innerHTML = head + '<p class="cv-sub">' + esc(some
        ? T('Pas assez de notes sur cette période pour dessiner la courbe.',
          'Not enough entries in this period to draw the curve.')
        : o.max
          ? T(n ? 'Encore un score et ta courbe apparaît.' : 'Ta courbe apparaîtra après deux scores.',
            n ? 'One more score and your curve appears.' : 'Your curve will appear after two scores.')
          : T(n ? 'Encore un jour noté et ta courbe apparaît.' : 'Ta courbe apparaîtra après deux jours notés.',
            n ? 'One more logged day and your curve appears.' : 'Your curve will appear after two logged days.')) + '</p>';
      return;
    }
    /* liste : un jour par ligne, le plus recent d'abord */
    const days = [];
    o.pts.forEach((p) => {
      const d = days[days.length - 1];
      if (d && d.k === p.k) d.v.push(p.v); else days.push({ k: p.k, v: [p.v] });
    });
    const rows = days.reverse().map((d) => '<li><button type="button" data-k="' + d.k + '"><span>' +
      esc(o.day(d.k, true)) + '</span><b>' + esc(d.v.length > 1
      ? d.v.map(o.num).join(' · ') + (o.max ? ' /' + o.num(o.max) : '') : o.text(d.v[0])) + '</b></button></li>').join('');
    el.innerHTML = head + '<p class="cv-sub">' + esc(trend(o.pts, o)) + '</p>' +
      '<div class="cv-box" data-noswipe tabindex="0" role="group" aria-label="' +
      esc(T('Courbe : flèches gauche et droite pour lire chaque valeur',
        'Curve: left and right arrows to read each value')) + '"></div>' +
      '<details class="cv-list"' + (o.open ? ' open' : '') + '><summary>' +
      T('Voir les notes', 'See the entries') + '</summary><ul>' + rows + '</ul></details>';
    const list = el.querySelector('.cv-list');
    list.ontoggle = () => { if (o.onOpen) o.onOpen(list.open); };
    list.querySelector('ul').onclick = (e) => {
      const b = e.target.closest('[data-k]');
      if (b && o.onPick) o.onPick(b.dataset.k);
    };
    plot(el, o);
  }

  /* largeur changee (rotation du telephone, fenetre) : on redessine */
  let raf = 0;
  window.addEventListener('resize', () => {
    if (raf || !live) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const box = live && live.el.querySelector('.cv-box');
      if (box && Math.abs(box.clientWidth - live.w) > 1) plot(live.el, live.o);
    });
  });

  window.JustDoCourbe = { draw: draw };
})();
