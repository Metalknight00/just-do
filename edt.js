/* Just do - edt.js v1.2.0 : lire un emploi du temps
   - fromImage(file, onProgress, lang) : photo -> cours (Tesseract.js,
     charge depuis un CDN gratuit seulement a ce moment-la ; l'image
     reste sur le telephone)
   - fromICS(text) : fichier calendrier (Pronote, ENT...) -> cours
   Charge a la demande par planning.js. Rien ici ne touche au DOM de l'app. */
(function () {
  'use strict';

  const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';

  /* ---------- outils ---------- */
  const norm = (s) => String(s || '').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9:]/g, '');
  const median = (a) => {
    if (!a.length) return 0;
    const b = a.slice().sort((x, y) => x - y);
    return b[Math.floor(b.length / 2)];
  };
  const r5 = (m) => Math.round(m / 5) * 5;
  function titleCase(s) {
    const letters = s.replace(/[^A-Za-zÀ-ÿ]/g, '');
    if (letters.length > 2 && letters === letters.toUpperCase()) {
      /* sigles gardes : NSI, SVT, EPS, LV1, SES... */
      return s.split(/(\s+)/).map((w) => (/^[A-Z]{2,3}\d?$|^[A-Z]+\d+$/.test(w)
        ? w : w.toLowerCase().replace(/(^|[\-/'])([a-zà-ÿ])/g,
          (m, a, b) => a + b.toUpperCase()))).join('');
    }
    return s;
  }

  const DAY_WORDS = {
    lundi: 0, lun: 0, monday: 0, mon: 0,
    mardi: 1, mar: 1, tuesday: 1, tue: 1, tues: 1,
    mercredi: 2, mer: 2, wednesday: 2, wed: 2,
    jeudi: 3, jeu: 3, thursday: 3, thu: 3, thur: 3, thurs: 3,
    vendredi: 4, ven: 4, friday: 4, fri: 4,
    samedi: 5, sam: 5, saturday: 5, sat: 5,
    dimanche: 6, dim: 6, sunday: 6, sun: 6
  };
  function dayOf(text) {
    const n = norm(text).replace(/[0-9:]/g, '');
    if (DAY_WORDS[n] != null) return DAY_WORDS[n];
    /* "Lundi12" / "lun." deja nettoyes ; tolere une lettre en trop */
    for (const k in DAY_WORDS) {
      if (k.length >= 5 && n.length >= 5 && n.indexOf(k) === 0) return DAY_WORDS[k];
    }
    return null;
  }
  /* "8h", "08h30", "8:00", "8.30" -> minutes */
  function timeOf(text) {
    const m = String(text).trim().match(/^(\d{1,2})\s*[hH:.]\s*(\d{2})?$/);
    if (!m) return null;
    const h = +m[1];
    const mi = m[2] ? +m[2] : 0;
    if (h < 5 || h > 22 || mi > 59) return null;
    return h * 60 + mi;
  }
  const RANGE = /(\d{1,2})\s*[hH:]\s*(\d{2})?\s*(?:-|–|—|à|a|to|>)\s*(\d{1,2})\s*[hH:]\s*(\d{2})?/;
  const TEACHER = /^(m\.?|mme\.?|mr\.?|mrs\.?|ms\.?|mlle\.?|prof\.?|mmes)$/i;
  const ROOM = /^(salle|s\.|room|rm\.?|bat\.?|bât\.?)$/i;
  const ROOM_TOKEN = /^[A-Za-z]?\d{1,3}[A-Za-z]?$|^[A-Z]{1,2}\d{1,3}$/;

  /* ---------- chargement de Tesseract ---------- */
  let tessP = null;
  function loadTess() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (tessP) return tessP;
    tessP = new Promise((res, rej) => {
      if (navigator.onLine === false) { tessP = null; rej(new Error('offline')); return; }
      const s = document.createElement('script');
      s.src = TESS;
      s.async = true;
      s.onload = () => (window.Tesseract ? res(window.Tesseract) : rej(new Error('offline')));
      s.onerror = () => { tessP = null; rej(new Error('offline')); };
      document.head.appendChild(s);
    });
    return tessP;
  }

  /* ---------- image : reduite, en gris, contraste renforce ---------- */
  function prepImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 2000;
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * k));
        const h = Math.max(1, Math.round(img.naturalHeight * k));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        let color = null;
        try {
          const d = x.getImageData(0, 0, w, h);
          const p = d.data;
          /* copie en couleur : sert a mesurer la hauteur des cases */
          color = { d: new Uint8ClampedArray(p), w: w, h: h };
          const hist = new Uint32Array(256);
          for (let i = 0; i < p.length; i += 4) {
            const g = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000 | 0;
            p[i] = g;
            hist[g]++;
          }
          /* etirement entre les percentiles 2 % et 98 % */
          const n = w * h;
          let lo = 0;
          let hi = 255;
          let acc = 0;
          for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * .02) { lo = i; break; } }
          acc = 0;
          for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * .02) { hi = i; break; } }
          const span = Math.max(1, hi - lo);
          for (let i = 0; i < p.length; i += 4) {
            let g = (p[i] - lo) * 255 / span;
            g = g < 0 ? 0 : g > 255 ? 255 : g;
            p[i] = p[i + 1] = p[i + 2] = g;
          }
          x.putImageData(d, 0, 0);
        } catch (e) { /* image protegee : on garde la couleur */ }
        c._color = color;
        res(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
      img.src = url;
    });
  }

  /* ---------- analyse des mots reconnus ---------- */
  /* Hauteur reelle d'une case : on part du texte et on suit la couleur de
     fond de la case vers le haut et vers le bas, jusqu'a un trait ou un
     changement de couleur. Renvoie null si la case ne se distingue pas. */
  function boxExtent(img, b, x0, x1, yMin, yMax, mh) {
    if (!img) return null;
    const sk = img.skew || 0;
    const rx = img.refX || 0;
    const ry = (y, x) => Math.min(img.h - 1, Math.max(0, Math.round(y + sk * (x - rx))));
    const W = img.w;
    const d = img.d;
    const xa = Math.max(0, Math.round(x0));
    const xb = Math.min(W - 1, Math.round(x1));
    if (xb - xa < 6) return null;
    const lum = (i) => (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    /* couleur de fond : les pixels clairs de la zone du texte */
    const px = [];
    for (let y = Math.round(b.y0); y <= Math.round(b.y1); y += 2) {
      for (let x = xa; x <= xb; x += 2) {
        const i = (ry(y, x) * W + x) * 4;
        px.push([lum(i), d[i], d[i + 1], d[i + 2]]);
      }
    }
    if (px.length < 20) return null;
    px.sort((a, c) => a[0] - c[0]);
    const top = px.slice(Math.floor(px.length * .5));
    const fill = [0, 1, 2].map((k) => top.reduce((s2, q) => s2 + q[k + 1], 0) / top.length);
    const near = (i) => Math.abs(d[i] - fill[0]) + Math.abs(d[i + 1] - fill[1]) +
      Math.abs(d[i + 2] - fill[2]) < 40;
    const rowOk = (y) => {
      let ok = 0;
      let n = 0;
      for (let x = xa; x <= xb; x += 2) {
        n++;
        if (near((ry(y, x) * W + x) * 4)) ok++;
      }
      return ok / n;
    };
    const walk = (y, dir, lim) => {
      let last = y;
      let miss = 0;
      for (let yy = y; dir > 0 ? yy <= lim : yy >= lim; yy += dir) {
        if (yy < 0 || yy >= img.h) break;
        if (rowOk(yy) < .3) {
          if (++miss >= 2) return { y: last, hit: true };
        } else {
          miss = 0;
          last = yy;
        }
      }
      return { y: last, hit: false };
    };
    const down = walk(Math.round(b.y1), 1, Math.min(img.h - 1, Math.round(yMax)));
    const up = walk(Math.round(b.y0), -1, Math.max(0, Math.round(yMin)));
    /* il faut une vraie limite en bas, sinon la case n'est pas mesurable */
    if (!down.hit || down.y - b.y1 < -1) return null;
    if (down.y - up.y < mh * 1.5) return null;
    return { y0: up.hit ? up.y : null, y1: down.y };
  }

  function analyse(words, W, H, img) {
    const ws = words.map((w) => {
      const b = w.bbox;
      return {
        t: String(w.text || '').trim(), c: w.confidence || 0,
        x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1,
        cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, h: b.y1 - b.y0
      };
    }).filter((w) => w.t && w.c > 25 && /[A-Za-z0-9À-ÿ]/.test(w.t));
    if (!ws.length) return [];
    const mh = median(ws.map((w) => w.h)) || 12;

    /* 0. photo penchee : la pente des en-tetes de jours donne l'angle ;
       on redresse les positions (y corrige = y - pente * x) */
    const dws = ws.filter((w) => dayOf(w.t) != null);
    let skew = 0;
    if (dws.length >= 3) {
      const ref = median(dws.map((w) => w.cy));
      const row = dws.filter((w) => Math.abs(w.cy - ref) < mh * 6);
      if (row.length >= 3) {
        const n = row.length;
        let sx = 0, sy = 0, sxx = 0, sxy = 0;
        row.forEach((w) => { sx += w.cx; sy += w.cy; sxx += w.cx * w.cx; sxy += w.cx * w.cy; });
        const den = n * sxx - sx * sx;
        if (den) skew = (n * sxy - sx * sy) / den;
        if (!(Math.abs(skew) > .004 && Math.abs(skew) < .2)) skew = 0;
      }
    }
    if (skew) {
      ws.forEach((w) => {
        const dy = skew * w.cx;
        w.y0 -= dy; w.y1 -= dy; w.cy -= dy;
      });
    }
    if (img) { img.skew = skew; img.refX = 0; }

    /* 1. en-tetes de jours : la bande horizontale qui en contient le plus */
    const cands = ws.map((w) => ({ w: w, d: dayOf(w.t) })).filter((x) => x.d != null);
    let best = null;
    cands.forEach((c) => {
      const band = cands.filter((o) => Math.abs(o.w.cy - c.w.cy) < mh * 2);
      const distinct = new Set(band.map((o) => o.d)).size;
      if (!best || distinct > best.n) best = { n: distinct, band: band };
    });
    if (!best || best.n < 2) return [];
    const heads = [];
    best.band.forEach((o) => {
      const prev = heads.find((h) => h.d === o.d);
      if (!prev) heads.push({ d: o.d, cx: o.w.cx, y1: o.w.y1, w: o.w });
    });
    heads.sort((a, b) => a.cx - b.cx);
    /* les jours doivent aller de gauche a droite */
    const ordered = [];
    heads.forEach((h) => {
      if (!ordered.length || h.d > ordered[ordered.length - 1].d) ordered.push(h);
    });
    if (ordered.length < 2) return [];
    const headY = Math.max.apply(null, ordered.map((h) => h.y1));
    const steps = [];
    for (let i = 1; i < ordered.length; i++) {
      steps.push((ordered[i].cx - ordered[i - 1].cx) / (ordered[i].d - ordered[i - 1].d));
    }
    const colW = median(steps);
    const bounds = ordered.map((h) => [h.cx - colW / 2, h.cx + colW / 2, h.d]);
    const gridLeft = bounds[0][0];
    const headWords = new Set(best.band.map((o) => o.w));

    /* 2. axe des heures : les heures a gauche de la grille */
    const axis = ws.filter((w) => w.cy > headY - mh && w.cx < gridLeft + colW * .15)
      .map((w) => ({ w: w, m: timeOf(w.t) })).filter((x) => x.m != null);
    let fit = null;
    const fitOf = (pts) => {
      const n = pts.length;
      if (n < 2) return null;
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      pts.forEach((p) => { sx += p[0]; sy += p[1]; sxx += p[0] * p[0]; sxy += p[0] * p[1]; });
      const den = n * sxx - sx * sx;
      if (!den) return null;
      const a = (n * sxy - sx * sy) / den;
      const b = (sy - a * sx) / n;
      return a > 0 ? { a: a, b: b } : null;
    };
    if (axis.length >= 2) {
      let pts = axis.map((x) => [x.w.cy, x.m]);
      fit = fitOf(pts);
      if (fit) {
        pts = pts.filter((p) => Math.abs(fit.a * p[0] + fit.b - p[1]) < 25);
        fit = fitOf(pts) || fit;
      }
    }
    const axisWords = new Set(axis.map((x) => x.w));
    const grid = axis.map((x) => x.m).sort((a, b) => a - b);
    let yToMin;
    let guessAll = false;
    if (fit) {
      yToMin = (y) => fit.a * y + fit.b;
    } else {
      /* pas d'axe lisible : 8h en haut de la grille, 18h en bas */
      guessAll = true;
      const top = headY + mh;
      const bottom = Math.max.apply(null, ws.map((w) => w.y1));
      yToMin = (y) => 480 + (y - top) / Math.max(1, bottom - top) * 600;
    }
    const snap = (m) => {
      let v = r5(m);
      let bestD = 13;
      grid.forEach((g) => {
        const dd = Math.abs(g - m);
        if (dd < bestD) { bestD = dd; v = g; }
      });
      [0, 30].forEach((q) => {
        const g = Math.round((m - q) / 60) * 60 + q;
        if (Math.abs(g - m) < Math.min(bestD, 8)) { bestD = Math.abs(g - m); v = g; }
      });
      return v;
    };

    /* 3. contenu : mots ranges par colonne, puis en lignes, puis en blocs */
    const content = ws.filter((w) => !headWords.has(w) && !axisWords.has(w) &&
      w.cy > headY + mh * .3 && w.cx >= gridLeft);
    const out = [];
    bounds.forEach((bd) => {
      const col = content.filter((w) => w.cx >= bd[0] && w.cx < bd[1])
        .sort((a, b) => a.cy - b.cy || a.cx - b.cx);
      const lines = [];
      col.forEach((w) => {
        const l = lines.find((x) => Math.abs(x.cy - w.cy) < mh * .6);
        if (l) {
          l.ws.push(w);
          l.y0 = Math.min(l.y0, w.y0);
          l.y1 = Math.max(l.y1, w.y1);
          l.cy = (l.y0 + l.y1) / 2;
        } else lines.push({ ws: [w], y0: w.y0, y1: w.y1, cy: w.cy });
      });
      lines.sort((a, b) => a.y0 - b.y0);
      const blocks = [];
      lines.forEach((l) => {
        l.ws.sort((a, b) => a.x0 - b.x0);
        l.text = l.ws.map((w) => w.t).join(' ');
        l.conf = l.ws.reduce((s, w) => s + w.c, 0) / l.ws.length;
        const b = blocks[blocks.length - 1];
        if (b && l.y0 - b.y1 < mh * 1.0) {
          b.lines.push(l);
          b.y1 = Math.max(b.y1, l.y1);
        } else blocks.push({ lines: [l], y0: l.y0, y1: l.y1 });
      });

      /* deux blocs dans la meme case (couleur continue entre eux) : un seul cours */
      const cw0 = bd[1] - bd[0];
      const ext0 = (b) => boxExtent(img, b, bd[0] + cw0 * .35, bd[1] - cw0 * .35,
        headY, b.y1 + mh * 40, mh);
      for (let i = 0; i < blocks.length - 1; i++) {
        const b = blocks[i];
        const nb = blocks[i + 1];
        const e = b.ext !== undefined ? b.ext : (b.ext = ext0(b));
        if (e && e.y1 > nb.y0 + mh * .5 && !RANGE.test(nb.lines.map((l) => l.text).join(' '))) {
          b.lines = b.lines.concat(nb.lines);
          b.y1 = Math.max(b.y1, nb.y1);
          blocks.splice(i + 1, 1);
          b.ext = undefined;
          i--;
        }
      }

      blocks.forEach((b, i) => {
        const text = b.lines.map((l) => l.text).join(' ');
        let start = null;
        let end = null;
        let guess = guessAll;
        const rg = text.match(RANGE);
        if (rg) {
          start = +rg[1] * 60 + (rg[2] ? +rg[2] : 0);
          end = +rg[3] * 60 + (rg[4] ? +rg[4] : 0);
          guess = false;
        }
        if (!rg && fit) {
          /* mesure de la case dans l'image (couleur ou trait du bord) */
          const prev = blocks[i - 1];
          const next = blocks[i + 1];
          const cw = bd[1] - bd[0];
          const ext = boxExtent(img, b, bd[0] + cw * .35, bd[1] - cw * .35,
            prev ? prev.y1 : headY, next ? next.y0 - 2 : b.y1 + mh * 40, mh);
          if (ext) {
            const s0 = snap(yToMin(ext.y0 != null ? ext.y0 : b.y0 - mh * .8));
            const e0 = snap(yToMin(ext.y1));
            if (e0 - s0 >= 20) { start = s0; end = e0; }
          }
        }
        if (start == null || end <= start) {
          /* la case s'etend jusqu'a mi-chemin des blocs voisins */
          const prev = blocks[i - 1];
          const next = blocks[i + 1];
          const top = prev ? Math.max((prev.y1 + b.y0) / 2, b.y0 - mh * 2.2)
            : b.y0 - mh * 1.2;
          const bot = next ? Math.min((b.y1 + next.y0) / 2, b.y1 + mh * 2.2)
            : b.y1 + mh * 1.2;
          start = snap(yToMin(top));
          end = snap(yToMin(bot));
          if (!rg) guess = guess || !fit;
        }
        if (end - start < 20) { end = start + 55; guess = true; }
        if (end - start > 300) guess = true;
        let subject = '';
        let room = '';
        b.lines.forEach((l) => {
          const raw = l.text.replace(RANGE, '').trim();
          const first = raw.split(/\s+/)[0] || '';
          if (!raw || !/[A-Za-zÀ-ÿ]{2}/.test(raw) && !ROOM_TOKEN.test(raw)) {
            return;
          }
          if (TEACHER.test(first) || /^(m|mme|mr|mlle)\.[A-Za-zÀ-ÿ]/i.test(first)) return;
          if (ROOM.test(first) || (ROOM_TOKEN.test(raw) && !subject)) {
            if (!room) room = raw;
            return;
          }
          if (ROOM_TOKEN.test(raw)) { if (!room) room = raw; return; }
          if (!subject) subject = raw;
        });
        subject = titleCase(subject.replace(/^[^A-Za-zÀ-ÿ0-9]+|[^A-Za-zÀ-ÿ0-9.)]+$/g, ''))
          .slice(0, 50);
        const conf = b.lines.reduce((s, l) => s + l.conf, 0) / b.lines.length;
        if (!subject) {
          /* une salle seule se rattache au cours au-dessus */
          const last = out[out.length - 1];
          if (room && last && last.day === bd[2] && !last.room &&
              start - last.end < 30) last.room = room;
          return;
        }
        if (subject.replace(/[^A-Za-zÀ-ÿ]/g, '').length < 2) return;
        out.push({
          day: bd[2], start: start, end: end, subject: subject,
          room: room.replace(/^[s$](?=\d{2,3}$)/, 'S').slice(0, 30), week: null, guess: guess || conf < 60
        });
      });
    });

    /* fusion : meme matiere collee dans la meme colonne */
    out.sort((a, b) => a.day - b.day || a.start - b.start);
    const merged = [];
    out.forEach((c) => {
      const p = merged[merged.length - 1];
      if (p && p.day === c.day && norm(p.subject) === norm(c.subject) &&
          c.start - p.end <= 10) {
        p.end = Math.max(p.end, c.end);
        p.room = p.room || c.room;
        p.guess = p.guess || c.guess;
      } else merged.push(c);
    });
    /* chevauchements dans une colonne : on coupe au debut du suivant */
    for (let i = 1; i < merged.length; i++) {
      const p = merged[i - 1];
      const c = merged[i];
      if (p.day === c.day && p.end > c.start) {
        p.end = c.start;
        p.guess = true;
      }
    }
    return merged.filter((c) => c.end > c.start && c.start >= 300 && c.end <= 1380);
  }

  function fromImage(file, onProgress, lang) {
    const en = lang === 'en';
    const say = (p, fr, eng) => { try { onProgress(p, en ? eng : fr); } catch (e) { /* */ } };
    say(.03, 'Préparation de la photo...', 'Preparing the photo...');
    return prepImage(file).then((canvas) => {
      say(.08, 'Chargement du lecteur de texte...', 'Loading the text reader...');
      return loadTess().then((T) => {
        const msgs = {
          'loading tesseract core': ['Chargement du lecteur...', 'Loading the reader...'],
          'initializing tesseract': ['Démarrage...', 'Starting...'],
          'loading language traineddata': ['Chargement du français...', 'Loading language data...'],
          'initializing api': ['Presque prêt...', 'Almost ready...'],
          'recognizing text': ['Lecture de tes cours...', 'Reading your classes...']
        };
        return T.createWorker(en ? 'eng+fra' : 'fra', 1, {
          logger: (m) => {
            const mm = msgs[m.status];
            if (!mm) return;
            const base = m.status === 'recognizing text' ? .35 : .1;
            const span = m.status === 'recognizing text' ? .6 : .25;
            say(base + span * (m.progress || 0), mm[0], mm[1]);
          }
        }).then((worker) => worker.recognize(canvas).then((r) => {
          worker.terminate();
          say(.97, 'Analyse de la grille...', 'Analysing the grid...');
          const words = (r && r.data && r.data.words) || [];
          return { classes: analyse(words, canvas.width, canvas.height, canvas._color),
            words: words.length };
        }, (e) => { worker.terminate(); throw e; }));
      });
    });
  }



  /* ---------- fichier .ics ---------- */
  function unfold(text) {
    return String(text).replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
  }
  function unescapeIcs(s) {
    return String(s || '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
  }
  /* DTSTART;TZID=Europe/Paris:20261208T080000 ou ...Z (UTC) */
  function icsDate(val) {
    const m = String(val).match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
    if (!m) return null;
    if (!m[4]) return null; /* journee entiere : pas un cours */
    if (m[7]) {
      return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)));
    }
    return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  }
  /* numero de semaine continu (pas de saut en fin d'annee, contrairement
     au numero ISO : 2026 a 53 semaines, la semaine 53 et la 1 seraient
     toutes deux impaires) -> sert a l'alternance semaine A / B */
  function weekNo(d) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
    x.setDate(x.getDate() - (x.getDay() + 6) % 7);
    return Math.round((x - new Date(2024, 0, 1, 12)) / 6048e5);
  }
  function cleanSummary(s) {
    let v = unescapeIcs(s);
    /* Pronote : "MATHEMATIQUES - M. DUPONT" -> on garde la matiere */
    v = v.split(/\s+-\s+(?=(?:M\.|MME\b|Mme\b|MR\b|Mr\b|Mrs\b|Ms\b))/)[0];
    return titleCase(v).slice(0, 50);
  }

  const BYDAY = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 0 };
  function occurrences(st, rule, body) {
    if (!/FREQ=WEEKLY/i.test(rule || '')) return [st];
    const opt = {};
    rule.split(';').forEach((kv) => {
      const i = kv.indexOf('=');
      if (i > 0) opt[kv.slice(0, i).toUpperCase()] = kv.slice(i + 1);
    });
    const step = Math.max(1, parseInt(opt.INTERVAL, 10) || 1);
    const count = parseInt(opt.COUNT, 10) || 0;
    const until = opt.UNTIL
      ? (icsDate(opt.UNTIL) || icsDate(opt.UNTIL.slice(0, 8) + 'T235959'))
      : null;
    const limit = Date.now() + 120 * 864e5;
    const days = opt.BYDAY
      ? opt.BYDAY.split(',').map((x) => BYDAY[x.slice(-2).toUpperCase()])
        .filter((x) => x != null)
      : [st.getDay()];
    const ex = new Set();
    (body.match(/\nEXDATE[^:\n]*:([^\n]*)/g) || []).forEach((l) => {
      l.slice(l.indexOf(':') + 1).split(',').forEach((v) => {
        const d = icsDate(v.trim());
        if (d) ex.add(d.toDateString());
      });
    });
    /* lundi de la semaine de depart */
    const mon = new Date(st);
    mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const out = [];
    let n = 0;
    for (let w = 0; w < 200 && out.length < 120; w += step) {
      for (let j = 0; j < 7; j++) {
        const d = new Date(mon);
        d.setDate(mon.getDate() + w * 7 + j);
        if (days.indexOf(d.getDay()) < 0 || d < st) continue;
        if ((until && d > until) || d.getTime() > limit) return out;
        if (count && n >= count) return out;
        n++;
        if (!ex.has(d.toDateString())) out.push(d);
      }
    }
    return out;
  }

  function fromICS(text) {
    const evs = [];
    const src = unfold(text);
    const re = /BEGIN:VEVENT([\s\S]*?)END:VEVENT/g;
    let m;
    while ((m = re.exec(src))) {
      const body = m[1];
      const get = (k) => {
        const r = body.match(new RegExp('\\n' + k + '(?:;[^:\\n]*)?:([^\\n]*)'));
        return r ? r[1] : '';
      };
      if (/STATUS:CANCELLED/i.test(body)) continue;
      const st = icsDate(get('DTSTART'));
      let en = icsDate(get('DTEND'));
      if (!st) continue;
      if (!en) {
        const dur = get('DURATION').match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
        en = new Date(st.getTime() + ((dur ? (+(dur[1] || 0) * 60 + +(dur[2] || 0)) : 60) * 6e4));
      }
      const s = st.getHours() * 60 + st.getMinutes();
      const e = en.getHours() * 60 + en.getMinutes();
      if (e <= s || e - s > 360) continue;
      const subject = cleanSummary(get('SUMMARY')) || 'Cours';
      const room = unescapeIcs(get('LOCATION')).slice(0, 30);
      /* cours repete (RRULE WEEKLY) : on deplie chaque occurrence, pour que
         la fenetre de dates et les semaines A/B se calculent pareil */
      occurrences(st, get('RRULE'), body).forEach((d) => {
        evs.push({ date: d, day: (d.getDay() + 6) % 7, start: s, end: e,
          subject: subject, room: room });
      });
    }
    if (!evs.length) return { classes: [] };

    /* fenetre : 8 semaines a partir d'aujourd'hui, sinon les 8 dernieres */
    const now = Date.now();
    let win = evs.filter((e) => e.date.getTime() >= now - 864e5 &&
      e.date.getTime() < now + 56 * 864e5);
    if (win.length < 3) {
      const last = Math.max.apply(null, evs.map((e) => e.date.getTime()));
      win = evs.filter((e) => e.date.getTime() > last - 56 * 864e5);
    }
    const weeks = new Set(win.map((e) => weekNo(e.date)));
    const nEven = Array.from(weeks).filter((w) => w % 2 === 0).length;
    const nOdd = weeks.size - nEven;
    const groups = {};
    win.forEach((e) => {
      const k = e.day + '|' + e.start + '|' + e.end + '|' + norm(e.subject);
      const g = groups[k] || (groups[k] = { ev: e, even: new Set(), odd: new Set() });
      const w = weekNo(e.date);
      (w % 2 === 0 ? g.even : g.odd).add(w);
    });
    const classes = [];
    let usedAB = false;
    Object.keys(groups).forEach((k) => {
      const g = groups[k];
      if (weeks.size <= 1) {
        classes.push({ day: g.ev.day, start: g.ev.start, end: g.ev.end,
          subject: g.ev.subject, room: g.ev.room, week: null });
        return;
      }
      const re2 = nEven ? g.even.size / nEven : 0;
      const ro = nOdd ? g.odd.size / nOdd : 0;
      let week = null;
      if (re2 >= .5 && ro >= .5) week = null;
      else if (re2 >= .5 && ro < .25 && nOdd) { week = 'A'; usedAB = true; }
      else if (ro >= .5 && re2 < .25 && nEven) { week = 'B'; usedAB = true; }
      else if (re2 + ro < .5) return; /* evenement ponctuel */
      classes.push({ day: g.ev.day, start: g.ev.start, end: g.ev.end,
        subject: g.ev.subject, room: g.ev.room, week: week });
    });
    classes.sort((a, b) => a.day - b.day || a.start - b.start);
    /* A = semaines paires (convention interne, l'eleve peut inverser) */
    return { classes: classes, abEven: usedAB ? 'A' : null };
  }

  window.JustDoEDT = { fromImage: fromImage, fromICS: fromICS, _analyse: analyse };
})();

/* fin de edt.js */
