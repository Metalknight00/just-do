/* Just do - edt.js v1.5.0 : lire un emploi du temps
   - fromImage(file, onProgress, lang) : photo ou capture -> cours
     (Tesseract.js, charge depuis un CDN gratuit seulement a ce moment-la ;
     l'image reste sur le telephone)
   - fromICS(text) : fichier calendrier (Pronote, ENT...) -> cours
   Lecture d'une image en 3 temps :
   1. lecture de toute la page : on repere les jours et l'axe des heures ;
   2. relecture de la ligne des jours et de la colonne des heures, agrandies
      (les heures ne sont pas proportionnelles chez Pronote : chaque ligne
      de la grille a la meme hauteur, 12h25-13h00 comme 08h15-09h15) ;
   3. les cases sont trouvees par leur couleur et leurs bords, puis chaque
      case est lue a part (bandeaux « Cours annulé », profs, groupes et
      salles mis de cote).
   Si la grille ne se voit pas (photo de papier sans traits...), on garde
   l'ancienne methode : blocs de texte ranges sous les jours.
   Charge a la demande par planning.js. Rien ici ne touche au DOM de l'app. */
(function () {
  'use strict';

  const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';

  /* ---------- outils ---------- */
  const norm = (s) => String(s || '').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9:]/g, '');
  /* minuscules sans accents, espaces et ponctuation gardes */
  const flat = (s) => String(s || '').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
  const median = (a) => {
    if (!a.length) return 0;
    const b = a.slice().sort((x, y) => x - y);
    return b[Math.floor(b.length / 2)];
  };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const r5 = (m) => Math.round(m / 5) * 5;
  function titleCase(s) {
    const letters = s.replace(/[^A-Za-zÀ-ÿ]/g, '');
    if (letters.length > 2 && letters === letters.toUpperCase()) {
      /* sigles gardes : NSI, SVT, EPS, LV1, SES... */
      return s.split(/(\s+)/).map((w) => (/^[A-Z]{2,3}\d?$|^[A-Z]+\d+$/.test(w)
        ? w : w.toLowerCase().replace(/(^|[\-/'.])([a-zà-ÿ])/g,
          (m, a, b) => a + b.toUpperCase()))).join('');
    }
    return s;
  }

  /* Noms propres des matieres courantes (l'OCR perd les accents et
     Pronote ecrit tout en capitales) */
  const SUBJECTS = [
    [/^math\w*\s*exp/, 'Maths expertes'],
    [/^math\w*\s*comp/, 'Maths complémentaires'],
    [/^math/, 'Mathématiques'],
    [/^phys\w*\W*chim|^sciences?\W*phys/, 'Physique-Chimie'],
    [/^hggsp|^hist\w*\W*geo\w*\W*geopol/, 'HGGSP'],
    [/^hist\w*\W*geo/, 'Histoire-Géographie'],
    [/^hlp|^hum\w*\W*lit/, 'HLP'],
    [/^philo/, 'Philosophie'],
    [/^anglais|^angl\b/, 'Anglais'],
    [/^espagnol|^esp\b/, 'Espagnol'],
    [/^allemand|^all\b/, 'Allemand'],
    [/^italien/, 'Italien'],
    [/^latin/, 'Latin'],
    [/^grec/, 'Grec'],
    [/^chinois/, 'Chinois'],
    [/^portugais/, 'Portugais'],
    [/^arabe/, 'Arabe'],
    [/^llcer/, 'LLCER'],
    [/^francais|^franc\b/, 'Français'],
    [/^(ed|educ\w*)\W*phys|^eps\b/, 'EPS'],
    [/^ens\w*\W*sci/, 'Enseignement scientifique'],
    [/^ens\w*\W*moral|^emc\b|^educ\w*\W*mor/, 'EMC'],
    [/^svt\b|^sciences? de la vie/, 'SVT'],
    [/^ses\b|^sciences? eco/, 'SES'],
    [/^nsi\b|^num\w*\W*sci\w*\W*inf/, 'NSI'],
    [/^snt\b|^sciences? num/, 'SNT'],
    [/^techno/, 'Technologie'],
    [/^musique|^educ\w*\W*mus/, 'Musique'],
    [/^arts? plast/, 'Arts plastiques'],
    [/^vie de classe/, 'Vie de classe'],
    [/^accomp\w*\W*perso/, 'Accompagnement personnalisé'],
    [/^accomp\w*\W*choix\w*\W*orient/, 'Accompagnement orientation'],
    [/^ap\b/, 'AP']
  ];
  const FUZZY = [
    ['mathematiques', (r) => (/^exp/.test(r) ? 'Maths expertes'
      : /^comp/.test(r) ? 'Maths complémentaires' : 'Mathématiques')],
    ['philosophie', () => 'Philosophie'],
    ['physiquechimie', () => 'Physique-Chimie'],
    ['histoiregeographie', () => 'Histoire-Géographie'],
    ['enseignementscientifique', () => 'Enseignement scientifique'],
    ['anglais', () => 'Anglais'],
    ['espagnol', () => 'Espagnol'],
    ['allemand', () => 'Allemand'],
    ['italien', () => 'Italien'],
    ['francais', () => 'Français'],
    ['technologie', () => 'Technologie'],
    ['musique', () => 'Musique']
  ];
  function niceSubject(raw) {
    let s = String(raw || '').replace(/^[^A-Za-zÀ-ÿ0-9]+|[^A-Za-zÀ-ÿ0-9.)]+$/g, '')
      .replace(/\s{2,}/g, ' ').trim();
    if (!s) return { name: '', known: false };
    const f = flat(s);
    const lv = f.match(/\blv\s*([123il|t!])(?![a-z0-9])/);
    for (let i = 0; i < SUBJECTS.length; i++) {
      if (SUBJECTS[i][0].test(f)) {
        let n = SUBJECTS[i][1];
        if (lv && /^(Anglais|Espagnol|Allemand|Italien|Chinois|Portugais|Arabe)$/.test(n)) {
          n += ' LV' + (/[il|t!]/.test(lv[1]) ? '1' : lv[1]);
        }
        return { name: n, known: true };
      }
    }
    /* lettres mal lues (« ANCLAISLVI », « MATHEMATIOUES ») : debut proche
       d'un nom de matiere, a une ou deux lettres pres */
    const L = f.replace(/[^a-z0-9]/g, '');
    for (let i = 0; i < FUZZY.length; i++) {
      const k = FUZZY[i][0];
      const tol = Math.floor(k.length / 5);
      for (let n = k.length - 1; n <= k.length + 1; n++) {
        if (n > L.length) break;
        if (lev(L.slice(0, n), k) <= tol) {
          const rest = L.slice(n);
          const r = FUZZY[i][1](rest);
          const lv2 = rest.match(/^l?v([123il])/);
          return { name: lv2 && /^(Anglais|Espagnol|Allemand|Italien)$/.test(r)
            ? r + ' LV' + (/[il]/.test(lv2[1]) ? '1' : lv2[1]) : r, known: true };
        }
      }
    }
    return { name: titleCase(s).slice(0, 50), known: false };
  }
  function lev(a, b) {
    const m = a.length;
    const n = b.length;
    let prev = [];
    for (let j = 0; j <= n; j++) prev.push(j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1,
          prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
      }
      prev = cur;
    }
    return prev[n];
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
  /* le jour en tete du mot : « lun. », « Mardi 12 », « jeu.17déc »...
     mais pas « mars » ni « samedis » pris dans une phrase */
  const DAY_RE = new RegExp('^(' + Object.keys(DAY_WORDS)
    .sort((a, b) => b.length - a.length).join('|') + ')(?![a-z])');
  /* abreviations anglaises (« Mon », « Sat »...) seulement en anglais :
     en francais, « Mon emploi du temps » n'est pas un lundi */
  const EN_SHORT = { mon: 1, tue: 1, tues: 1, wed: 1, thu: 1, thur: 1, thurs: 1,
    fri: 1, sat: 1, sun: 1 };
  let dayEN = false;
  function dayOf(text) {
    const f = flat(text).replace(/^[^a-z]+/, '');
    const m = f.match(DAY_RE);
    if (m) return !dayEN && EN_SHORT[m[1]] ? null : DAY_WORDS[m[1]];
    const n = norm(text).replace(/[0-9:]/g, '');
    /* tolere une lettre lue de travers en fin de nom long : « lundl » */
    for (const k in DAY_WORDS) {
      if (k.length >= 5 && n.length >= 5 && n.indexOf(k.slice(0, -1)) === 0 &&
          n.length <= k.length + 1) return DAY_WORDS[k];
    }
    return null;
  }
  /* "8h", "08h30", "8:00", "8.30" -> minutes */
  function timeOf(text) {
    const m = String(text).trim().replace(/^[^0-9]+|[^0-9hH]+$/g, '')
      .match(/^(\d{1,2})\s*[hH:.]\s*(\d{2})?$/);
    if (!m) return null;
    const h = +m[1];
    const mi = m[2] ? +m[2] : 0;
    if (h < 5 || h > 22 || mi > 59) return null;
    return h * 60 + mi;
  }
  /* dans la colonne des heures seulement : formes abimees par une photo
     floue, le « h » lu comme 1, 4 ou oublie (« 15100 », « 12425 », « 1500 ») */
  function axisTime(text) {
    const v = timeOf(text);
    if (v != null) return v;
    const t = String(text).replace(/[^0-9hH:.]/g, '');
    let m = t.match(/^(\d{2})[14:.hH](\d{2})$/) || t.match(/^(\d{1,2})(\d{2})$/);
    if (!m) return null;
    const h = +m[1];
    const mi = +m[2];
    if (h < 6 || h > 21 || mi > 59) return null;
    return h * 60 + mi;
  }
  const RANGE = /(\d{1,2})\s*[hH:]\s*(\d{2})?\s*(?:-|–|—|à|a|to|>)\s*(\d{1,2})\s*[hH:]\s*(\d{2})?/;

  /* ---------- lignes d'une case : matiere, salle, le reste ecarte ---------- */
  /* bandeaux de Pronote et des ENT : la case reste un cours de la semaine */
  const STATUS = /cours\s*(annul|d[ée]plac|modifi|maintenu|supprim|exceptionnel)|annul[ée]|d[ée]plac[ée]|prof\.?\s*absent|\babsent|changement\s*de\s*salle|remplac|exceptionnel|report[ée]|devoir\s*surveill|^\s*ds\s*$|^\s*ce\s*$/i;
  const TEACHER_START = /^(m\.|mme\b|mr\b|mrs\b|ms\b|mlle\b|m\s+[A-ZÀ-Ý]|prof\b)/i;
  /* « LUCAS G. », « LE GALL A. », « Dupont J. » */
  const TEACHER_NAME = /^[A-ZÀ-Ýa-zà-ÿ' \-]{2,30}\s+[A-ZÀ-Ý]\.?$/;
  const ROOM_RE = /^(salle\s*)?[A-Za-z]{0,3}[\s.\-]?\d{1,4}[A-Za-z]?$|^(gymnase|gym|cdi|labo\w*|amphi\w*|stade|piscine|salle\b.*)(\s*\d{1,4})?$/i;
  function cleanLine(l) {
    let s = String(l || '').replace(/[|_~=«»“”"]+/g, ' ')
      .replace(/^[^A-Za-zÀ-ÿ0-9\[(]+|[^A-Za-zÀ-ÿ0-9.)\]]+$/g, '')
      .replace(/\s{2,}/g, ' ').trim();
    /* numero de sous-groupe (« 1 », « 2 ») ou lettre isolee devant */
    s = s.replace(/^(?:[0-9][).]*\s+|(?![Mm][.\s])[A-Za-zÀ-ÿ][).,:]*\s+(?=[A-Za-zÀ-ÿ]{3}))+/, '');
    /* badge en bout de ligne : « PHILOSOPHIE (ps) », « ... DS » */
    s = s.replace(/\s+\(?[A-Za-z]{1,2}\)?$/, (m) => (/^\s+(LV|lv)$/.test(m) ? m : ''));
    return s.trim();
  }
  const isTeacher = (l) => TEACHER_START.test(l) ||
    (TEACHER_NAME.test(l) && !/\blv\s*\d/i.test(l) && l.split(/\s+/).length <= 4);
  /* groupe de Pronote : « [TG2 ANGL1] », « (TEPS7) » */
  const isGroup = (l) => /^[\[({]/.test(l);
  /* lines : [{ text, conf }] du haut vers le bas */
  function parseCell(lines) {
    let subject = null;
    let room = '';
    let status = false;
    lines.forEach((ln) => {
      const l = cleanLine(ln.text);
      if (!l) return;
      if (!/[A-Za-zÀ-ÿ]{2}/.test(l) && !ROOM_RE.test(l)) return;
      if (STATUS.test(l)) { status = true; return; }
      if (isGroup(l)) return;
      if (isTeacher(l)) return;
      if (!subject) {
        if (ROOM_RE.test(l.split(' ')[0]) && !/[A-Za-zÀ-ÿ]{4}/.test(l)) {
          if (!room) room = l;
          return;
        }
        /* deux lettres seules, une ligne de bruit : pas une matiere */
        if (l.replace(/[^A-Za-zÀ-ÿ]/g, '').length < 3) return;
        subject = { text: l, conf: ln.conf };
        return;
      }
      /* « Histoire- » / « Géographie » : colonne etroite, nom coupe */
      if (!subject.joined && !room) {
        const one = niceSubject(subject.text);
        const both = niceSubject(subject.text.replace(/-$/, '') +
          (/-$/.test(subject.text) ? '-' : ' ') + l);
        if (/-$/.test(subject.text) || (both.known && both.name !== one.name)) {
          subject = { text: subject.text.replace(/-$/, '') +
            (/-$/.test(subject.text) ? '-' : ' ') + l, conf: subject.conf, joined: true };
          return;
        }
      }
      /* « GIROSS. » : nom du prof colle a son initiale */
      if (!room && l.length <= 30 && !/[A-ZÀ-Ý]{2}\.$/.test(l)) {
        /* « A107 es » : on garde la salle, pas le bruit qui suit ; une
           salle sans chiffre (« SCIENCES-PHYSIQUES ») doit etre bien lue */
        const first = l.split(' ')[0];
        if (ROOM_RE.test(l)) room = l;
        else if (ROOM_RE.test(first) && /\d/.test(first)) room = first;
        else if ((ln.conf || 0) >= 75 && /^[A-Za-zÀ-ÿ' \-]{3,}$/.test(l)) room = l;
      }
    });
    return { subject: subject, room: room, status: status };
  }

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

  /* ---------- image ---------- */
  /* l'image en couleur, plus grand cote 2400 px au plus */
  function loadImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        const max = 3200;
        const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
        const w = Math.max(1, Math.round(im.naturalWidth * k));
        const h = Math.max(1, Math.round(im.naturalHeight * k));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(url);
        let px = null;
        try {
          px = { d: x.getImageData(0, 0, w, h).data, w: w, h: h };
        } catch (e) { /* image protegee : pas de mesure des cases */ }
        res({ c: c, px: px, w: w, h: h });
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
      im.src = url;
    });
  }

  /* morceau de l'image agrandi k fois, en gris. Chaque pixel est divise
     par la moyenne de son voisinage (rayon r) : l'eclairage inegal d'une
     photo (coin sombre, reflet) disparait, le texte reste noir. */
  function grayCrop(src, sx, sy, sw, sh, k, r) {
    sx = Math.max(0, Math.floor(sx));
    sy = Math.max(0, Math.floor(sy));
    sw = Math.max(1, Math.min(src.width - sx, Math.ceil(sw)));
    sh = Math.max(1, Math.min(src.height - sy, Math.ceil(sh)));
    const w = Math.max(1, Math.round(sw * k));
    const h = Math.max(1, Math.round(sh * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
    try {
      const d = x.getImageData(0, 0, w, h);
      const p = d.data;
      const n = w * h;
      const g = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        g[i] = (p[i * 4] * 299 + p[i * 4 + 1] * 587 + p[i * 4 + 2] * 114) / 1000;
      }
      const R = Math.max(4, Math.round(r || 20));
      const W1 = w + 1;
      const I = new Float64Array(W1 * (h + 1));
      for (let y = 0; y < h; y++) {
        let acc = 0;
        for (let xx = 0; xx < w; xx++) {
          acc += g[y * w + xx];
          I[(y + 1) * W1 + xx + 1] = I[y * W1 + xx + 1] + acc;
        }
      }
      for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - R);
        const y1 = Math.min(h, y + R + 1);
        for (let xx = 0; xx < w; xx++) {
          const x0 = Math.max(0, xx - R);
          const x1 = Math.min(w, xx + R + 1);
          const m = (I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0]) /
            ((x1 - x0) * (y1 - y0));
          /* fond ~ blanc ; l'ecart au fond est renforce : texte gris pale
             d'une photo floue -> noir */
          let v = 255 - (255 - 242 * g[y * w + xx] / (m + 1)) * 1.4;
          v = v < 0 ? 0 : v > 255 ? 255 : v;
          const i = (y * w + xx) * 4;
          p[i] = p[i + 1] = p[i + 2] = v;
        }
      }
      x.putImageData(d, 0, 0);
    } catch (e) { /* image protegee */ }
    return { c: c, sx: sx, sy: sy, k: k };
  }

  /* photo penchee : on redresse l'image entiere (rotation autour du
     centre) et les mots deja lus avec elle */
  function deskew(src, words, skew) {
    const th = Math.atan(skew);
    const co = Math.cos(th);
    const si = Math.sin(th);
    const w = src.w;
    const h = src.h;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff';
    x.fillRect(0, 0, w, h);
    x.translate(w / 2, h / 2);
    x.rotate(-th);
    x.drawImage(src.c, -w / 2, -h / 2);
    let px = null;
    try { px = { d: x.getImageData(0, 0, w, h).data, w: w, h: h }; } catch (e) { /* */ }
    const rot = (wd) => {
      const dx = wd.cx - w / 2;
      const dy = wd.cy - h / 2;
      const cx = w / 2 + dx * co + dy * si;
      const cy = h / 2 - dx * si + dy * co;
      const hw = (wd.x1 - wd.x0) / 2;
      const hh = (wd.y1 - wd.y0) / 2;
      return Object.assign({}, wd, { cx: cx, cy: cy, x0: cx - hw, x1: cx + hw,
        y0: cy - hh, y1: cy + hh });
    };
    return { src: { c: c, px: px, w: w, h: h }, words: words.map(rot) };
  }

  /* mots de Tesseract -> coordonnees de l'image d'origine */
  function wordsOf(r, crop) {
    const ws = (r && r.data && r.data.words) || [];
    return ws.map((w) => {
      const b = w.bbox;
      const x0 = crop.sx + b.x0 / crop.k;
      const x1 = crop.sx + b.x1 / crop.k;
      const y0 = crop.sy + b.y0 / crop.k;
      const y1 = crop.sy + b.y1 / crop.k;
      return {
        t: String(w.text || '').trim(), c: w.confidence || 0,
        x0: x0, y0: y0, x1: x1, y1: y1,
        cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, h: y1 - y0
      };
    }).filter((w) => w.t && /[A-Za-z0-9À-ÿ]/.test(w.t));
  }

  /* ---------- axe des heures ----------
     points (y, minutes) -> fonction y -> minutes, morceau par morceau
     entre deux heures lues. On garde la plus longue suite croissante :
     une heure mal lue (« 66H00 ») est ecartee. */
  function axisOf(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0]);
    /* doublons (meme heure lue deux fois) */
    const u = [];
    p.forEach((q) => {
      const o = u.find((x) => x[1] === q[1]);
      if (o) { if (Math.abs(o[0] - q[0]) < 4) return; }
      u.push(q);
    });
    const n = u.length;
    if (n < 2) return null;
    const len = new Array(n).fill(1);
    const prev = new Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < i; j++) {
        if (u[j][1] < u[i][1] && u[i][0] - u[j][0] > 3 && len[j] + 1 > len[i]) {
          len[i] = len[j] + 1;
          prev[i] = j;
        }
      }
    }
    let bi = 0;
    for (let i = 1; i < n; i++) if (len[i] > len[bi]) bi = i;
    const keep = [];
    for (let i = bi; i >= 0; i = prev[i]) keep.unshift(u[i]);
    if (keep.length < 2) return null;
    const K = keep;
    const at = (y) => {
      let i = 0;
      while (i < K.length - 2 && y > K[i + 1][0]) i++;
      const a = K[i];
      const b = K[i + 1];
      return a[1] + (y - a[0]) * (b[1] - a[1]) / (b[0] - a[0]);
    };
    /* minutes par ligne autour d'une heure : sert a l'aimantation */
    const stepAt = (m) => {
      let best = 60;
      for (let i = 1; i < K.length; i++) {
        if (m >= K[i - 1][1] - 30 && m <= K[i][1] + 30) {
          best = Math.min(best, K[i][1] - K[i - 1][1]);
        }
      }
      return best;
    };
    const labels = K.map((q) => q[1]);
    const snap = (m) => {
      const tol = Math.max(6, stepAt(m) * .3);
      let v = r5(m);
      let bd = tol;
      labels.forEach((g) => {
        const d = Math.abs(g - m);
        if (d <= bd) { bd = d; v = g; }
      });
      if (bd === tol) {
        /* entre deux heures lues : quart d'heure le plus proche */
        const q = Math.round(m / 15) * 15;
        if (Math.abs(q - m) <= 6) v = q;
      }
      return v;
    };
    const ys = K.map((q) => q[0]);
    const gaps = [];
    for (let i = 1; i < ys.length; i++) gaps.push(ys[i] - ys[i - 1]);
    return { at: at, snap: snap, pts: K, rowPx: median(gaps), top: ys[0], bottom: ys[ys.length - 1] };
  }

  /* ---------- structure : jours et heures ---------- */
  function structure(ws0, W, skewHint) {
    const ws = ws0.map((w) => Object.assign({}, w));
    const mh = median(ws.map((w) => w.h)) || 12;
    /* photo penchee : la pente des en-tetes de jours donne l'angle ;
       on redresse les positions (y corrige = y - pente * x) */
    const dws = ws.filter((w) => dayOf(w.t) != null);
    let skew = 0;
    if (dws.length >= 3) {
      const ref = median(dws.map((w) => w.cy));
      const row = dws.filter((w) => Math.abs(w.cy - ref) < mh * 6);
      if (row.length >= 3) {
        /* mediane des pentes entre jours differents : un mot isole mal
           place ne fausse pas l'angle */
        const sl = [];
        for (let i = 0; i < row.length; i++) {
          for (let j = i + 1; j < row.length; j++) {
            const dx = row[j].cx - row[i].cx;
            if (Math.abs(dx) > mh * 4 && dayOf(row[i].t) !== dayOf(row[j].t)) {
              sl.push((row[j].cy - row[i].cy) / dx);
            }
          }
        }
        skew = sl.length ? median(sl) : 0;
        if (!(Math.abs(skew) > .004 && Math.abs(skew) < .2)) skew = 0;
      }
    }
    if (!skew && skewHint) skew = skewHint;
    if (skew) {
      ws.forEach((w) => {
        const dy = skew * w.cx;
        w.y0 -= dy; w.y1 -= dy; w.cy -= dy;
      });
    }

    /* en-tetes de jours : la bande horizontale qui en contient le plus */
    const cands = ws.map((w) => ({ w: w, d: dayOf(w.t) })).filter((x) => x.d != null);
    let best = null;
    cands.forEach((c) => {
      const band = cands.filter((o) => Math.abs(o.w.cy - c.w.cy) < mh * 1.5);
      const distinct = new Set(band.map((o) => o.d)).size;
      if (!best || distinct > best.n) best = { n: distinct, band: band, cy: c.w.cy };
    });
    if (!best || best.n < 2) return null;
    const bandCy = median(best.band.map((o) => o.w.cy));
    const line = ws.filter((w) => Math.abs(w.cy - bandCy) < mh * .9);
    /* un en-tete = le mot du jour et ce qui le suit (« 14 », « déc. ») */
    const heads = [];
    best.band.slice().sort((a, b) => a.w.x0 - b.w.x0).forEach((o) => {
      if (heads.find((h) => h.d === o.d)) return;
      let x1 = o.w.x1;
      line.slice().sort((a, b) => a.x0 - b.x0).forEach((w) => {
        if (w.x0 >= x1 - 1 && w.x0 - x1 < mh * 1.6 && dayOf(w.t) == null) x1 = Math.max(x1, w.x1);
      });
      heads.push({ d: o.d, x0: o.w.x0, x1: x1, cx: (o.w.x0 + x1) / 2, y1: o.w.y1 });
    });
    heads.sort((a, b) => a.cx - b.cx);
    const ordered = [];
    heads.forEach((h) => {
      if (!ordered.length || h.d > ordered[ordered.length - 1].d) ordered.push(h);
    });
    if (ordered.length < 2) return null;
    const steps = [];
    for (let i = 1; i < ordered.length; i++) {
      steps.push((ordered[i].cx - ordered[i - 1].cx) / (ordered[i].d - ordered[i - 1].d));
    }
    const colW = median(steps);
    if (!(colW > mh * 2)) return null;
    const headY = Math.max.apply(null, line.map((w) => w.y1).concat(ordered.map((h) => h.y1)));
    return { mh: mh, skew: skew, ordered: ordered, colW: colW, headY: headY,
      bandCy: bandCy, line: line };
  }

  /* colonnes : jours lus + jours manquants (en-tete mal lu) quand il y a
     bien quelque chose ecrit a leur place sur la ligne des jours */
  function columnsOf(st, axisRight, W) {
    const o = st.ordered;
    const cw = st.colW;
    const off = median(o.map((h) => h.cx - h.d * cw));
    const have = {};
    o.forEach((h) => { have[h.d] = h.cx; });
    const cols = [];
    const dMin = o[0].d;
    const dMax = o[o.length - 1].d;
    for (let d = 0; d < 7; d++) {
      let cx = have[d];
      if (cx == null) {
        cx = off + d * cw;
        const inside = d > dMin && d < dMax;
        const near = d === dMin - 1 || d === dMax + 1;
        if (!inside && !near) continue;
        if (cx - cw / 2 < axisRight - cw * .3 || cx + cw * .4 > W) continue;
        const ink = st.line.some((w) => w.cx > cx - cw * .45 && w.cx < cx + cw * .45);
        if (!ink) continue;
      }
      cols.push({ d: d, x0: cx - cw / 2, x1: cx + cw / 2, cx: cx });
    }
    return cols;
  }

  /* ---------- cases d'une colonne (couleur et traits) ---------- */
  function cellsOf(px, col, y0, y1, skew, minH) {
    const W = px.w;
    const H = px.h;
    const d = px.d;
    const cw = col.x1 - col.x0;
    const xs = [];
    const xa = col.x0 + cw * .2;
    const xb = col.x1 - cw * .2;
    const stepX = Math.max(1, (xb - xa) / 40);
    for (let x = xa; x <= xb; x += stepX) {
      const xi = Math.round(x);
      if (xi >= 0 && xi < W) xs.push(xi);
    }
    if (xs.length < 6) return [];
    const at = (x, y) => {
      const yy = Math.round(y + skew * x);
      if (yy < 0 || yy >= H) return -1;
      return (yy * W + x) * 4;
    };
    const ya = Math.max(1, Math.floor(y0));
    const yb = Math.min(H - 1, Math.ceil(y1));
    /* ligne de separation : presque toute la largeur change d'un coup */
    const edge = [];
    for (let y = ya; y <= yb; y++) {
      let n = 0;
      let hit = 0;
      for (let i = 0; i < xs.length; i++) {
        const p = at(xs[i], y);
        const q = at(xs[i], y - 2);
        if (p < 0 || q < 0) continue;
        n++;
        if (Math.abs(d[p] - d[q]) + Math.abs(d[p + 1] - d[q + 1]) +
            Math.abs(d[p + 2] - d[q + 2]) > 48) hit++;
      }
      edge.push(n && hit / n >= .8);
    }
    const cuts = [ya];
    for (let i = 0; i < edge.length; i++) {
      if (!edge[i]) continue;
      const y = ya + i;
      if (y - cuts[cuts.length - 1] > 2) cuts.push(y);
      else cuts[cuts.length - 1] = y;
    }
    cuts.push(yb);
    const segs = [];
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1] + 1;
      const b = cuts[i] - 2;
      if (b - a < minH) continue;
      /* couleur de fond, part de pixels de cette couleur, encre */
      const pts = [];
      for (let y = a; y <= b; y += Math.max(1, (b - a) / 24)) {
        for (let k = 0; k < xs.length; k += 2) {
          const p = at(xs[k], y);
          if (p >= 0) pts.push([d[p], d[p + 1], d[p + 2]]);
        }
      }
      if (pts.length < 20) continue;
      const fill = [0, 1, 2].map((c) => median(pts.map((q) => q[c])));
      const dist = (q) => Math.abs(q[0] - fill[0]) + Math.abs(q[1] - fill[1]) +
        Math.abs(q[2] - fill[2]);
      const uni = pts.filter((q) => dist(q) < 60).length / pts.length;
      /* rangs ou il y a de l'encre (texte) */
      const lumF = (fill[0] * 299 + fill[1] * 587 + fill[2] * 114) / 1000;
      let inkRows = 0;
      for (let y = a; y <= b; y++) {
        let ink = 0;
        for (let k = 0; k < xs.length; k++) {
          const p = at(xs[k], y);
          if (p < 0) continue;
          const l = (d[p] * 299 + d[p + 1] * 587 + d[p + 2] * 114) / 1000;
          if (Math.abs(l - lumF) > 70) ink++;
        }
        if (ink >= 2 && ink < xs.length * .9) inkRows++;
      }
      segs.push({ a: a, b: b, fill: fill, uni: uni, inkRows: inkRows });
    }
    return segs;
  }

  /* ---------- lecture d'une image ---------- */
  function fromImage(file, onProgress, lang) {
    const en = lang === 'en';
    dayEN = en;
    const say = (p, fr, eng) => { try { onProgress(p, en ? eng : fr); } catch (e) { /* */ } };
    say(.03, 'Préparation de la photo...', 'Preparing the photo...');
    let worker = null;
    let stage = 0;
    return loadImage(file).then((src) => {
      say(.08, 'Chargement du lecteur de texte...', 'Loading the text reader...');
      return loadTess().then((T) => {
        const msgs = {
          'loading tesseract core': ['Chargement du lecteur...', 'Loading the reader...'],
          'initializing tesseract': ['Démarrage...', 'Starting...'],
          'loading language traineddata': ['Chargement du français...', 'Loading language data...'],
          'initializing api': ['Presque prêt...', 'Almost ready...'],
          'recognizing text': ['Lecture de la page...', 'Reading the page...']
        };
        return T.createWorker(en ? 'eng+fra' : 'fra', 1, {
          logger: (m) => {
            if (stage > 0) return;
            const mm = msgs[m.status];
            if (!mm) return;
            const base = m.status === 'recognizing text' ? .3 : .1;
            const span = m.status === 'recognizing text' ? .25 : .2;
            say(base + span * (m.progress || 0), mm[0], mm[1]);
          }
        }).then((wk) => {
          worker = wk;
          return readGrid(src, wk, say);
        });
      });
    }).then((res) => {
      if (worker) worker.terminate();
      return res;
    }, (e) => {
      if (worker) worker.terminate();
      throw e;
    });

    async function readGrid(src0, wk, say2) {
      let src = src0;
      const W = src.w;
      const H = src.h;
      const ocr = async (crop, psm, white) => {
        await wk.setParameters({ tessedit_pageseg_mode: String(psm),
          tessedit_char_whitelist: white || '' });
        return wordsOf(await wk.recognize(crop.c), crop);
      };
      /* 1. toute la page, agrandie si elle est petite (capture d'ordi) */
      const k1 = clamp(2600 / Math.max(W, H), 1, 2.2);
      let words = await ocr(grayCrop(src.c, 0, 0, W, H, k1, 20 * k1), 11);
      stage = 1;
      say2(.58, 'Repérage des jours et des heures...', 'Finding days and times...');
      const nWords = words.length;
      const fallback = () => ({ classes: analyse(words, W, H, src.px), words: nWords });
      let st = structure(words, W);
      if (st && st.skew && src.px) {
        const ds = deskew(src, words, st.skew);
        src = ds.src;
        words = ds.words;
        st = structure(words, W);
      }
      if (window.JUSTDO_EDT_DEBUG) {
        window.JUSTDO_EDT_DEBUG.push({ step: 'page', st: !!st,
          days: words.filter((w) => dayOf(w.t) != null).map((w) => w.t + '@' + Math.round(w.cx) + ',' + Math.round(w.cy)) });
      }
      if (!st) return fallback();

      /* 2a. la ligne des jours, relue agrandie (coordonnees brutes : la
         ligne penche comme la photo) */
      const bandTop = st.bandCy - st.mh * 2.2 + Math.min(0, st.skew * W);
      const bandH = st.mh * 4.4 + Math.abs(st.skew) * W;
      const hw = await ocr(grayCrop(src.c, 0, bandTop, W, bandH, 3, st.mh * 7.5), 11);
      {
        /* on ajoute ce que la relecture a vu en plus (un jour, « 14 »,
           « déc. »), sans retirer ce que la page avait deja lu */
        const inBand = (w) => Math.abs(w.cy - st.skew * w.cx - st.bandCy) < st.mh * 2.2;
        const old = words.filter(inBand);
        const add = hw.filter((w) => inBand(w) && !old.some((o) =>
          Math.abs(o.cx - w.cx) < Math.max(o.x1 - o.x0, w.x1 - w.x0) * .6 &&
          Math.abs(o.cy - w.cy) < st.mh));
        /* un mot du jour relu remplace le mot illisible au meme endroit */
        const keep = words.filter((o) => !(inBand(o) && dayOf(o.t) == null &&
          add.some((w) => dayOf(w.t) != null && Math.abs(o.cx - w.cx) < st.mh * 2 &&
            Math.abs(o.cy - w.cy) < st.mh)));
        words = keep.concat(add);
        st = structure(words, W, st.skew) || st;
      }
      const cyOf = (w) => w.cy - st.skew * w.cx;

      /* 2b. la colonne des heures, chiffres seulement */
      const left0 = median(st.ordered.map((h) => h.cx - h.d * st.colW)) - st.colW / 2;
      const tw = words.filter((w) => timeOf(w.t) != null && cyOf(w) > st.headY &&
        w.cx < st.ordered[0].cx - st.colW * .3);
      let ax0 = 0;
      /* sans heure lue sur la page : la bande va jusqu'un peu dans la
         premiere colonne (le centre des en-tetes est approximatif) */
      let ax1 = Math.max(st.mh * 4, left0 + st.colW * .35);
      if (tw.length) {
        const mx = median(tw.map((w) => w.x0));
        const near = tw.filter((w) => Math.abs(w.x0 - mx) < st.mh * 4);
        ax0 = Math.max(0, Math.min.apply(null, near.map((w) => w.x0)) - st.mh * 1.5);
        ax1 = Math.max.apply(null, near.map((w) => w.x1)) + st.mh * 1.5;
      }
      let axisWords = [];
      if (ax1 - ax0 > st.mh * 2) {
        const aTop = Math.max(0, st.headY - st.mh * 1.2 + Math.min(0, st.skew * ax1));
        axisWords = await ocr(grayCrop(src.c, ax0, aTop, ax1 - ax0, H - aTop, 3, st.mh * 7.5), 11,
          '0123456789hH:.');
      }
      /* chaque etiquette relue seule, sur sa ligne (photo floue) */
      const digits = axisWords.concat(tw).filter((w) => /\d{2}/.test(w.t));
      if (digits.length) {
        const cxL = median(digits.map((w) => w.cx));
        const lx0 = Math.max(0, cxL - st.mh * 4);
        const lw = st.mh * 7;
        const aTop2 = Math.max(0, st.headY - st.mh * 1.2 + Math.min(0, st.skew * cxL));
        const g = grayCrop(src.c, lx0, aTop2, lw, H - aTop2, 1, st.mh * 2.5);
        const gw = g.c.width;
        const gd = g.c.getContext('2d').getImageData(0, 0, gw, g.c.height).data;
        const gh = g.c.height;
        /* colonnes encrees presque partout (bord de la grille, barre de
           couleur) : ignorees */
        const colOn = [];
        for (let x = 0; x < gw; x++) {
          let n = 0;
          for (let y = 0; y < gh; y++) if (gd[(y * gw + x) * 4] < 200) n++;
          colOn.push(n / gh < .35);
        }
        const nCol = Math.max(1, colOn.filter(Boolean).length);
        const rows = [];
        for (let y = 0; y < gh; y++) {
          let n = 0;
          for (let x = 0; x < gw; x++) if (colOn[x] && gd[(y * gw + x) * 4] < 200) n++;
          rows.push(n / nCol);
        }
        const runs = [];
        let r0 = -1;
        for (let y = 0; y <= rows.length; y++) {
          const on = y < rows.length && rows[y] > .02 && rows[y] < .9;
          if (on && r0 < 0) r0 = y;
          if (!on && r0 >= 0) {
            if (y - r0 >= st.mh * .45 && y - r0 <= st.mh * 2.2) runs.push([r0, y]);
            r0 = -1;
          }
        }
        await wk.setParameters({ tessedit_pageseg_mode: '7',
          tessedit_char_whitelist: '0123456789hH:.' });
        const kl = clamp(36 / st.mh, 2, 4);
        for (let i = 0; i < runs.length && i < 30; i++) {
          const ly0 = aTop2 + runs[i][0] - st.mh * .4;
          const lc = grayCrop(src.c, lx0, ly0, lw, runs[i][1] - runs[i][0] + st.mh * .8, kl,
            st.mh * kl * 2.5);
          const r = await wk.recognize(lc.c);
          const txt = ((r && r.data && r.data.text) || '').trim();
          if (txt) {
            axisWords.push({ t: txt, c: (r.data.confidence || 0), x0: lx0, x1: lx0 + lw,
              cx: cxL, cy: aTop2 + (runs[i][0] + runs[i][1]) / 2, y0: 0, y1: 0, h: 0 });
          }
        }
      }
      const pts = [];
      axisWords.concat(tw).forEach((w) => {
        const m = axisTime(w.t);
        if (m == null || w.cx > ax1 + st.mh) return;
        const y = cyOf(w);
        if (y <= st.headY - st.mh * .5) return;
        if (!pts.some((p) => p[1] === m && Math.abs(p[0] - y) < st.mh)) pts.push([y, m]);
      });
      const ax = axisOf(pts);
      if (window.JUSTDO_EDT_DEBUG) {
        window.JUSTDO_EDT_DEBUG.push({ step: 'axe', skew: st.skew, mh: st.mh, headY: st.headY,
          heads: st.ordered.map((h) => h.d + '@' + Math.round(h.cx)), axisRange: [ax0, ax1],
          pts: pts.map((q) => [Math.round(q[0]), q[1]]),
          axisWords: axisWords.map((w) => w.t + '@' + Math.round(w.cx) + ',' + Math.round(w.cy)) });
      }
      if (!ax || !src.px) return fallback();
      const cols = columnsOf(st, ax1, W);

      /* 3. cases de chaque colonne, puis lecture case par case */
      const gy0 = st.headY + 1;
      const gy1 = Math.min(H - 1, ax.bottom + Math.max(st.mh, ax.rowPx));
      /* assez bas pour garder un bandeau « Cours annulé » seul */
      const minH = Math.max(5, Math.min(st.mh * .8, ax.rowPx * .3));
      const todo = [];
      const dbg = window.JUSTDO_EDT_DEBUG ? { st: st, ax: ax.pts, cols: cols, segs: [] } : null;
      cols.forEach((col) => {
        cellsOf(src.px, col, gy0, gy1, st.skew, minH).forEach((sg) => {
          if (dbg) dbg.segs.push({ d: col.d, a: sg.a, b: sg.b, uni: +sg.uni.toFixed(2), ink: sg.inkRows });
          if (sg.uni < .5) return;           /* hachures, photo */
          if (sg.inkRows < Math.max(3, st.mh * .4)) return; /* vide ou un trait */
          todo.push({ col: col, sg: sg });
        });
      });
      await wk.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '' });
      const found = [];
      const k = clamp(30 / st.mh, 1.5, 4);
      for (let i = 0; i < todo.length; i++) {
        say2(.62 + .34 * i / Math.max(1, todo.length),
          'Lecture des cours... ' + (i + 1) + '/' + todo.length,
          'Reading classes... ' + (i + 1) + '/' + todo.length);
        const c = todo[i].col;
        const sg = todo[i].sg;
        const pad = 2;
        const cw = c.x1 - c.x0;
        const crop = grayCrop(src.c, c.x0 + pad, sg.a + Math.min(0, st.skew * cw) +
          st.skew * c.x0 - pad, cw - pad * 2, sg.b - sg.a + pad * 2 +
          Math.abs(st.skew) * cw, k, st.mh * k * 2.5);
        const r = await wk.recognize(crop.c);
        const lines = ((r && r.data && r.data.lines) || []).map((l) => ({
          text: l.text, conf: l.confidence, y: l.bbox ? l.bbox.y0 : 0
        })).sort((a, b) => a.y - b.y);
        found.push({ day: c.d, a: sg.a, b: sg.b, cell: parseCell(lines) });
        if (dbg) dbg.segs.filter((x) => x.d === c.d && x.a === sg.a)
          .forEach((x) => { x.lines = lines.map((l) => l.text.trim() + ' (' + Math.round(l.conf) + ')'); });
      }
      if (dbg) window.JUSTDO_EDT_DEBUG.push(dbg);
      say2(.97, 'Analyse de la grille...', 'Analysing the grid...');
      const classes = gridClasses(found, ax);
      if (!classes.length) return fallback();
      return { classes: classes, words: nWords, mode: 'grid' };
    }
  }

  /* cases lues -> cours : un bandeau seul (« Cours annulé ») se colle a la
     case du dessous, les heures viennent de l'axe */
  function gridClasses(found, ax) {
    found.sort((a, b) => a.day - b.day || a.a - b.a);
    const out = [];
    for (let i = 0; i < found.length; i++) {
      const f = found[i];
      const nx = found[i + 1];
      if (!f.cell.subject && f.cell.status && nx && nx.day === f.day && nx.a - f.b < 8) {
        nx.a = f.a;
        if (!nx.cell.room && f.cell.room) nx.cell.room = f.cell.room;
        continue;
      }
      if (!f.cell.subject) {
        /* une salle seule se rattache au cours du dessus */
        const last = out[out.length - 1];
        if (f.cell.room && last && last.day === f.day && !last.room) last.room = f.cell.room;
        continue;
      }
      const sj = niceSubject(f.cell.subject.text);
      if (!sj.name || sj.name.replace(/[^A-Za-zÀ-ÿ]/g, '').length < 2) continue;
      const start = ax.snap(ax.at(f.a));
      const conf = f.cell.subject.conf || 0;
      if (!sj.known) {
        /* sous la derniere heure : seulement une vraie matiere */
        if (start >= ax.pts[ax.pts.length - 1][1]) continue;
        /* bouillie de lettres : pas un cours */
        const letters = sj.name.replace(/[^A-Za-zÀ-ÿ]/g, '').length;
        if (conf < 45 || letters / sj.name.replace(/\s/g, '').length < .7 ||
            !/[A-Za-zÀ-ÿ]{4}/.test(sj.name)) continue;
      }
      let end = ax.snap(ax.at(f.b + 2));
      if (end - start < 20) end = start + 55;
      out.push({
        day: f.day, start: start, end: end, subject: sj.name,
        room: String(f.cell.room || '').replace(/^[s$](?=\d{2,3}$)/, 'S').slice(0, 30),
        week: null,
        guess: !sj.known && conf < 70 || end - start > 300
      });
    }
    /* fusion : meme matiere collee dans la meme colonne (case coupee en deux) */
    const merged = [];
    out.forEach((c) => {
      const p = merged[merged.length - 1];
      if (p && p.day === c.day && norm(p.subject) === norm(c.subject) &&
          c.start - p.end <= 5 && c.start >= p.start) {
        p.end = Math.max(p.end, c.end);
        p.room = p.room || c.room;
        p.guess = p.guess || c.guess;
      } else merged.push(c);
    });
    return merged.filter((c) => c.end > c.start && c.start >= 300 && c.end <= 1380);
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

  /* Ancienne methode, gardee quand la grille ne se voit pas : blocs de
     texte ranges sous les jours. words : mots de Tesseract (bbox) ou deja
     convertis par wordsOf. */
  function analyse(words, W, H, img) {
    const ws = words.map((w) => {
      if (!w.bbox) return Object.assign({}, w);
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
        /* mediane des pentes entre jours differents : un mot isole mal
           place ne fausse pas l'angle */
        const sl = [];
        for (let i = 0; i < row.length; i++) {
          for (let j = i + 1; j < row.length; j++) {
            const dx = row[j].cx - row[i].cx;
            if (Math.abs(dx) > mh * 4 && dayOf(row[i].t) !== dayOf(row[j].t)) {
              sl.push((row[j].cy - row[i].cy) / dx);
            }
          }
        }
        skew = sl.length ? median(sl) : 0;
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
    /* heures lues : de l'une a l'autre, morceau par morceau (les lignes
       d'une grille Pronote n'ont pas toutes la meme duree) */
    const fit = axisOf(axis.map((x) => [x.w.cy, x.m]));
    const axisWords = new Set(axis.map((x) => x.w));
    let yToMin;
    let guessAll = false;
    if (fit) {
      yToMin = fit.at;
    } else {
      /* pas d'axe lisible : 8h en haut de la grille, 18h en bas */
      guessAll = true;
      const top = headY + mh;
      const bottom = Math.max.apply(null, ws.map((w) => w.y1));
      yToMin = (y) => 480 + (y - top) / Math.max(1, bottom - top) * 600;
    }
    const snap = (m) => {
      if (fit) return fit.snap(m);
      const g = Math.round(m / 30) * 30;
      return Math.abs(g - m) < 8 ? g : r5(m);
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
        const pc = parseCell(b.lines.map((l) => ({
          text: l.text.replace(RANGE, '').trim(), conf: l.conf
        })));
        const sj = niceSubject(pc.subject ? pc.subject.text : '');
        const subject = sj.name;
        const room = pc.room;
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
          room: room.replace(/^[s$](?=\d{2,3}$)/, 'S').slice(0, 30), week: null,
          guess: guess || (conf < 60 && !sj.known)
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
    return niceSubject(v).name || titleCase(v).slice(0, 50);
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

  window.JustDoEDT = { fromImage: fromImage, fromICS: fromICS, _analyse: analyse,
    _parseCell: parseCell, _niceSubject: niceSubject, _dayOf: dayOf };
})();

/* fin de edt.js */
