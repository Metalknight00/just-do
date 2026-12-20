/* ==========================================================================
   Just do - Exporter mes résultats (v1.7.1)
   Une image 1080x1440 (format photo 3:4) d'un suivi (sommeil, sport,
   travail, suivis perso) ou d'une journée du Planifier. Sur téléphone :
   menu Partager (TikTok, Insta, WhatsApp…) ; sinon : téléchargement.
   ========================================================================== */
(function () {
  'use strict';

  const W = 1080, H = 1440;
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const en = () => (typeof lang === 'string' ? lang : localStorage.getItem('justdo-lang')) === 'en';
  const tx = (fr, e) => (en() ? e : fr);

  const logo = new Image();
  logo.src = 'logo-square.png';

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function fit(c, s, max) {               /* coupe un texte trop long avec « … » */
    s = String(s || '');
    if (c.measureText(s).width <= max) return s;
    while (s.length > 1 && c.measureText(s + '…').width > max) s = s.slice(0, -1);
    return s + '…';
  }
  function hexA(col, a) {                 /* #rrggbb -> rgba(…, a) ; sinon couleur telle quelle */
    const m = /^#([0-9a-f]{6})$/i.exec(String(col || '').trim());
    if (!m) return col || '#9aa4ff';
    const n = parseInt(m[1], 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }


  /* couleur d'une case de la grille [fond, contour] (mêmes teintes que l'app) */
  const CELL = {
    'c-gd': ['rgba(10,118,62,0.9)', '#1ee883'], 'c-g': ['rgba(78,222,146,0.5)', '#9effc8'],
    'c-y': ['rgba(218,156,36,0.6)', '#ffd86b'], 'c-r': ['rgba(206,56,62,0.6)', '#ff7b80'],
    'c-x': ['rgba(92,92,110,0.55)', '#9696aa']
  };
  function mix(hex, p) {                  /* hex mélangé à #08080e (p = part de la couleur) */
    const m = /^#([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return hex;
    const n = parseInt(m[1], 16), f = (v, b) => Math.round(v * p + b * (1 - p));
    return 'rgb(' + f(n >> 16, 8) + ',' + f((n >> 8) & 255, 8) + ',' + f(n & 255, 14) + ')';
  }
  function cellColor(el) {
    const cl = el.classList;
    for (const k in CELL) if (cl.contains(k)) return CELL[k];
    if (cl.contains('c-s')) {
      const cc = el.style.getPropertyValue('--cc').trim() || '#8c8c96';
      return [mix(cc, 0.6), cc];
    }
    if (cl.contains('fut')) return ['rgba(255,255,255,0.02)', null];
    return ['#13131d', 'rgba(255,255,255,0.06)'];
  }

  /* fond, en-tête et pied communs */
  function frame(title, sub, accent) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.fillStyle = '#010103';
    c.fillRect(0, 0, W, H);
    let g = c.createRadialGradient(W * 0.85, 90, 0, W * 0.85, 90, 820);
    g.addColorStop(0, hexA(accent, 0.33));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(60, H - 120, 0, 60, H - 120, 700);
    g.addColorStop(0, 'rgba(154,164,255,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);

    c.textBaseline = 'alphabetic';
    c.fillStyle = '#868696';
    c.font = '700 28px ' + SANS;
    c.letterSpacing = '6px';
    c.fillText('JUST DO', 90, 130);
    c.letterSpacing = '0px';
    c.fillStyle = accent;
    rr(c, 90, 168, 18, 18, 9); c.fill();
    c.fillStyle = '#f4f4f8';
    c.font = '800 70px ' + SANS;
    c.fillText(fit(c, title, W - 220), 128, 210);
    c.fillStyle = '#a4a4b4';
    c.font = '500 36px ' + SANS;
    c.fillText(fit(c, sub, W - 180), 90, 268);

    /* pied : icône + nom + adresse */
    const fy = H - 92;
    if (logo.complete && logo.naturalWidth) {
      c.save(); rr(c, 90, fy - 46, 64, 64, 16); c.clip();
      c.drawImage(logo, 90, fy - 46, 64, 64); c.restore();
    }
    c.fillStyle = '#f4f4f8';
    c.font = '800 34px ' + SANS;
    c.fillText('Just do.', 172, fy - 6);
    c.fillStyle = '#868696';
    c.font = '500 26px ' + SANS;
    c.fillText('road-to-x.github.io/just-do', 172, fy + 28);
    return { cv: cv, c: c };
  }

  /* ---------- partage ou téléchargement ---------- */
  function deliver(cv, name, track) {
    cv.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], name, { type: 'image/png' });
      if (window.jdTrack) window.jdTrack(track);
      if (navigator.canShare && navigator.canShare({ files: [file] }) &&
          /android|iphone|ipad|ipod/i.test(navigator.userAgent)) {
        navigator.share({ files: [file] }).catch(() => {});
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }, 'image/png');
  }
  const stamp = () => {
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  const slug = (s) => String(s || 'suivi').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'suivi';

  /* ---------- 1. un suivi : 4 chiffres + la grille telle qu'à l'écran ---------- */
  function tracker(info) {
    /* info : { title, color, range, stats: [{ val, lab }], heat: élément #heat } */
    const f = frame(info.title, info.range, info.color || '#9aa4ff');
    const c = f.c;
    const cw = 435, ch = 190;
    info.stats.slice(0, 4).forEach((s, i) => {
      const x = 90 + (i % 2) * (cw + 30);
      const y = 330 + Math.floor(i / 2) * (ch + 26);
      rr(c, x, y, cw, ch, 34);
      c.fillStyle = '#0b0b12'; c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#ffffff';
      c.font = '800 66px ' + SANS;
      c.fillText(fit(c, s.val, cw - 64), x + 34, y + 100);
      c.fillStyle = '#a4a4b4';
      c.font = '600 30px ' + SANS;
      c.fillText(fit(c, s.lab, cw - 64), x + 34, y + 150);
    });

    /* la grille : on recopie les cases affichées (mêmes couleurs) */
    const box = info.heat;
    const cells = box ? Array.from(box.querySelectorAll('.cell')) : [];
    if (cells.length) {
      const top = 330 + 2 * ch + 26 + 40, bottom = H - 170;
      const area = { x: 90, y: top, w: W - 180, h: bottom - top };
      rr(c, area.x, area.y, area.w, area.h, 34);
      c.fillStyle = '#07070c'; c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.06)'; c.stroke();
      const r0 = box.getBoundingClientRect();
      const rs = cells.map((el) => el.getBoundingClientRect());
      const minX = Math.min(...rs.map((r) => r.left)), minY = Math.min(...rs.map((r) => r.top));
      const maxX = Math.max(...rs.map((r) => r.right)), maxY = Math.max(...rs.map((r) => r.bottom));
      const mons = Array.from(box.querySelectorAll('.hm-mon'));
      const labH = mons.length ? 44 : 0;
      const pad = 34;
      const k = Math.min((area.w - 2 * pad) / (maxX - minX), (area.h - 2 * pad - labH) / (maxY - minY));
      const ox = area.x + (area.w - (maxX - minX) * k) / 2;
      const oy = area.y + pad + labH + (area.h - 2 * pad - labH - (maxY - minY) * k) / 2;
      c.fillStyle = '#868696';
      c.font = '600 ' + Math.round(Math.max(20, Math.min(28, 13 * k))) + 'px ' + SANS;
      mons.forEach((m) => {
        const r = m.getBoundingClientRect();
        if (r.left < minX - 2) return;
        c.fillText(m.textContent.trim(), ox + (r.left - minX) * k, oy - 14);
      });
      cells.forEach((el, i) => {
        const r = rs[i], col = cellColor(el);
        const x = ox + (r.left - minX) * k, y = oy + (r.top - minY) * k;
        const w = r.width * k, h = r.height * k;
        rr(c, x + 1, y + 1, w - 2, h - 2, Math.min(w, h) * 0.24);
        c.fillStyle = col[0];
        c.fill();
        if (col[1]) { c.strokeStyle = col[1]; c.lineWidth = Math.max(1.5, k * 1.2); c.stroke(); }
      });
      void r0;
    }
    deliver(f.cv, 'just-do-' + slug(info.title) + '-' + stamp() + '.png', 'export-suivi');
  }

  /* ---------- 2. une journée du Planifier ---------- */
  function day(info) {
    /* info : { title, date, done, total, items: [{ time, title, sub, color, done, top }] } */
    if (!info) return;
    const pct = info.total ? Math.round(info.done / info.total * 100) : 0;
    const f = frame(info.title, info.date, '#d4af5a');
    const c = f.c;
    /* progression */
    const py = 320;
    rr(c, 90, py, W - 180, 22, 11); c.fillStyle = '#15151f'; c.fill();
    if (pct) { rr(c, 90, py, Math.max(22, (W - 180) * pct / 100), 22, 11); c.fillStyle = '#2dd47b'; c.fill(); }
    c.fillStyle = '#f4f4f8';
    c.font = '800 40px ' + SANS;
    c.fillText(pct + ' %', 90, py + 82);
    c.fillStyle = '#a4a4b4';
    c.font = '500 32px ' + SANS;
    c.fillText(info.done + '/' + info.total + ' ' + tx('validés', 'done'), 90 + c.measureText(pct + ' %   ').width + 34, py + 82);

    const items = info.items || [];
    const y0 = py + 130, y1 = H - 170;
    let rh = Math.max(64, Math.min(96, (y1 - y0) / Math.max(1, items.length)));
    const maxRows = Math.floor((y1 - y0) / rh);
    const shown = items.length > maxRows ? items.slice(0, maxRows - 1) : items;
    shown.forEach((it, i) => {
      const y = y0 + i * rh;
      const big = rh >= 84;
      rr(c, 90, y + 6, W - 180, rh - 12, 22);
      c.fillStyle = it.done ? 'rgba(45,212,123,0.08)' : '#0b0b12'; c.fill();
      c.fillStyle = it.color || '#9aa4ff';
      rr(c, 90, y + 6, 10, rh - 12, 5); c.fill();
      let x = 124;
      if (it.time) {
        c.fillStyle = '#a4a4b4';
        c.font = '600 ' + (big ? 28 : 24) + 'px ' + SANS;
        c.fillText(it.time, x, y + rh / 2 + 10);
        x += big ? 210 : 180;
      }
      const tw = W - 90 - 90 - (x - 90) - 90;
      c.fillStyle = it.done ? '#868696' : '#f4f4f8';
      c.font = '700 ' + (big ? 34 : 29) + 'px ' + SANS;
      const label = (it.top ? '★ ' : '') + it.title;
      if (it.sub && big) {
        c.fillText(fit(c, label, tw), x, y + rh / 2 - 4);
        c.fillStyle = '#868696';
        c.font = '500 24px ' + SANS;
        c.fillText(fit(c, it.sub, tw), x, y + rh / 2 + 28);
      } else {
        c.fillText(fit(c, label, tw), x, y + rh / 2 + 11);
      }
      /* case : cochée, à faire, ou rien (repas, trajet…) */
      if (it.done != null) {
        const cx = W - 90 - 48, cy = y + rh / 2, r = big ? 22 : 18;
        c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2);
        if (it.done) {
          c.fillStyle = '#2dd47b'; c.fill();
          c.strokeStyle = '#04140b'; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(cx - r * 0.45, cy + 1); c.lineTo(cx - r * 0.1, cy + r * 0.38); c.lineTo(cx + r * 0.5, cy - r * 0.35); c.stroke();
        } else {
          c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 3; c.stroke();
        }
      }
    });
    if (shown.length < items.length) {
      c.fillStyle = '#868696';
      c.font = '600 30px ' + SANS;
      c.fillText('+ ' + (items.length - shown.length) + ' ' + tx('autres', 'more'), 124, y0 + shown.length * rh + rh / 2 + 10);
    }
    if (!items.length) {
      c.fillStyle = '#868696';
      c.font = '500 34px ' + SANS;
      c.fillText(tx('Rien de prévu ce jour-là.', 'Nothing planned that day.'), 90, y0 + 60);
    }
    deliver(f.cv, 'just-do-journee-' + (info.key || stamp()) + '.png', 'export-journee');
  }

  window.JustDoExport = { tracker: tracker, day: day };
})();
