/* ==========================================================================
   Just do - Sonneries du Pomodoro (v1.7.0)
   Deux moments : fin du focus (« pause ! ») et fin de la pause (« au travail »).
   Sons fabriqués par le code (aucun fichier, marchent hors ligne) ou
   musique importée par l'utilisateur : gardée sur l'appareil (IndexedDB),
   jamais envoyée sur internet. On n'en garde que ~16 s, sans le silence du début.
   ========================================================================== */
(function () {
  'use strict';

  var CLIP = 16;            // secondes gardées d'une musique importée
  var PLAY = 15;            // durée de lecture, fondu sur les 3 dernières
  var MAX_MB = 25;          // fichier importé trop gros = refusé

  var ctx = null;
  function audio() {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    if (!ctx || ctx.state === 'closed') ctx = new C();
    if (ctx.state === 'suspended' && ctx.resume) {
      try { ctx.resume().catch(function () {}); } catch (e) {}
    }
    return ctx;
  }

  /* ---------- sons fabriqués ---------- */
  function tone(c, out, t, f, dur, vol, type) {
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function bell(c, out, t, f, dur, vol) {     // partiels inharmoniques d'une cloche
    [[1, 1], [2.76, 0.45], [5.4, 0.22], [8.93, 0.1]].forEach(function (p) {
      tone(c, out, t, f * p[0], dur / (0.6 + p[0] * 0.25), vol * p[1]);
    });
  }

  var SYN = {
    classique: { fr: 'Classique', en: 'Classic', len: 0.7, play: function (c, o, t) {
      tone(c, o, t, 587.33, 0.18, 0.16); tone(c, o, t + 0.22, 587.33, 0.18, 0.16); tone(c, o, t + 0.44, 784, 0.18, 0.16);
    } },
    cloche: { fr: 'Cloche', en: 'Bell', len: 3, play: function (c, o, t) {
      bell(c, o, t, 523.25, 3, 0.16); bell(c, o, t + 0.9, 392, 3, 0.12);
    } },
    carillon: { fr: 'Carillon', en: 'Chimes', len: 2.6, play: function (c, o, t) {
      [1318.5, 1568, 1760, 2093, 1568, 2349.3, 1760].forEach(function (f, i) {
        bell(c, o, t + i * 0.13 + (i % 3) * 0.02, f, 1.6, 0.06);
      });
    } },
    bol: { fr: 'Bol tibétain', en: 'Singing bowl', len: 5, play: function (c, o, t) {
      tone(c, o, t, 220, 5, 0.14); tone(c, o, t, 221.8, 5, 0.1);      // léger battement
      tone(c, o, t, 586, 3.6, 0.05); tone(c, o, t, 1017, 2.4, 0.025);
    } },
    marimba: { fr: 'Marimba', en: 'Marimba', len: 1.4, play: function (c, o, t) {
      [659.25, 783.99, 987.77].forEach(function (f, i) {
        tone(c, o, t + i * 0.16, f, 0.5, 0.2); tone(c, o, t + i * 0.16, f * 4, 0.12, 0.04);
      });
    } },
    reveil: { fr: 'Réveil', en: 'Alarm', len: 1.9, play: function (c, o, t) {
      for (var k = 0; k < 2; k++) for (var i = 0; i < 4; i++)
        tone(c, o, t + k * 0.9 + i * 0.13, 2093, 0.08, 0.06, 'square');
    } },
    levelup: { fr: 'Niveau suivant', en: 'Level up', len: 1.2, play: function (c, o, t) {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
        tone(c, o, t + i * 0.09, f, 0.22, 0.09, 'triangle');
      });
      tone(c, o, t + 0.4, 1046.5, 0.8, 0.1, 'triangle'); tone(c, o, t + 0.4, 1318.5, 0.8, 0.06, 'triangle');
    } },
    go: { fr: 'C\'est reparti', en: 'Let\'s go', len: 1.1, play: function (c, o, t) {
      tone(c, o, t, 392, 0.12, 0.12, 'sawtooth'); tone(c, o, t + 0.14, 392, 0.12, 0.12, 'sawtooth');
      tone(c, o, t + 0.3, 784, 0.7, 0.12, 'sawtooth'); tone(c, o, t + 0.3, 587.33, 0.7, 0.07, 'sawtooth');
    } }
  };
  var ORDER = ['classique', 'cloche', 'carillon', 'bol', 'marimba', 'reveil', 'levelup', 'go'];
  var DEF = { focus: 'cloche', brk: 'levelup' };   // fin du focus / fin de la pause

  /* ---------- musique importée : IndexedDB, sur l'appareil seulement ---------- */
  var DB = 'justdo-sons', ST = 'f';
  function db() {
    return new Promise(function (ok, ko) {
      if (!window.indexedDB) return ko(new Error('idb'));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(ST); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { ko(r.error); };
    });
  }
  function idb(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, ko) {
        var tx = d.transaction(ST, mode), s = tx.objectStore(ST), req = fn(s);
        tx.oncomplete = function () { ok(req && req.result); d.close(); };
        tx.onerror = function () { ko(tx.error); d.close(); };
      });
    });
  }
  var names = {};             // slot -> nom du fichier (pour l'affichage)
  function loadNames() {
    return Promise.all(['focus', 'brk'].map(function (k) {
      return idb('readonly', function (s) { return s.get(k); })
        .then(function (v) { names[k] = v && v.name ? v.name : ''; })
        .catch(function () { names[k] = ''; });
    }));
  }

  function wav(buf, from, n) {               // AudioBuffer -> WAV 16 bits
    var ch = Math.min(2, buf.numberOfChannels), sr = buf.sampleRate;
    var out = new DataView(new ArrayBuffer(44 + n * ch * 2));
    function str(o, s) { for (var i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); }
    str(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
    out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true);
    out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * ch * 2, true);
    var data = [];
    for (var c = 0; c < ch; c++) data.push(buf.getChannelData(c));
    var p = 44;
    for (var i = 0; i < n; i++) for (c = 0; c < ch; c++) {
      var v = Math.max(-1, Math.min(1, data[c][from + i]));
      out.setInt16(p, v < 0 ? v * 0x8000 : v * 0x7fff, true); p += 2;
    }
    return new Blob([out.buffer], { type: 'audio/wav' });
  }

  function importFile(slot, file) {
    if (!file) return Promise.reject(new Error('none'));
    if (file.size > MAX_MB * 1024 * 1024) return Promise.reject(new Error('big'));
    var c = audio();
    if (!c) return Promise.reject(new Error('audio'));
    return file.arrayBuffer().then(function (ab) {
      return new Promise(function (ok, ko) { c.decodeAudioData(ab, ok, ko); });
    }).then(function (buf) {
      var d = buf.getChannelData(0), sr = buf.sampleRate, start = 0;
      var lim = Math.min(d.length, sr * 10);           // on saute au plus 10 s de silence
      while (start < lim && Math.abs(d[start]) < 0.02) start++;
      start = Math.max(0, start - Math.round(sr * 0.05));
      var n = Math.min(buf.length - start, Math.round(sr * CLIP));
      if (n < sr * 0.3) throw new Error('short');
      var rec = { name: String(file.name || '').slice(0, 80), wav: wav(buf, start, n) };
      return idb('readwrite', function (s) { return s.put(rec, slot); }).then(function () {
        names[slot] = rec.name;
        return rec.name;
      });
    });
  }

  /* ---------- lecture ---------- */
  var cur = null;              // { stop: fn } du son en cours
  function stop() {
    if (cur) { try { cur.stop(); } catch (e) {} cur = null; }
    pill(false);
  }

  function pill(on, label) {
    var el = document.getElementById('snd-stop');
    if (!on) {
      if (el) { try { if (el.hidePopover) el.hidePopover(); } catch (e) {} el.remove(); }
      return;
    }
    if (!el) {
      el = document.createElement('button');
      el.id = 'snd-stop'; el.type = 'button';
      el.onclick = stop;
      document.body.appendChild(el);
      /* au premier plan, même au-dessus d'une fenêtre de réglages ouverte */
      if (el.showPopover) { el.setAttribute('popover', 'manual'); try { el.showPopover(); } catch (e) {} }
    }
    el.innerHTML = '<span class="snd-stop-ic" aria-hidden="true"></span>' + label;
  }

  function playSyn(id) {
    var c = audio(); if (!c) return;
    var s = SYN[id] || SYN.classique;
    var g = c.createGain(); g.gain.value = 1; g.connect(c.destination);
    s.play(c, g, c.currentTime + 0.02);
    var to = setTimeout(function () { if (cur && cur.g === g) cur = null; }, s.len * 1000 + 200);
    cur = { g: g, stop: function () {
      clearTimeout(to);
      g.gain.setTargetAtTime(0, c.currentTime, 0.03);
      setTimeout(function () { try { g.disconnect(); } catch (e) {} }, 300);
    } };
  }

  function playMine(slot, fallback, stopLabel) {
    var c = audio(); if (!c) return Promise.resolve();
    return idb('readonly', function (s) { return s.get(slot); }).then(function (rec) {
      if (!rec || !rec.wav) { playSyn(fallback); return; }
      return rec.wav.arrayBuffer().then(function (ab) {
        return new Promise(function (ok, ko) { c.decodeAudioData(ab, ok, ko); });
      }).then(function (buf) {
        stop();
        var src = c.createBufferSource(), g = c.createGain(), t = c.currentTime + 0.02;
        var len = Math.min(PLAY, buf.duration);
        src.buffer = buf; src.connect(g); g.connect(c.destination);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.9, t + 0.06);
        g.gain.setValueAtTime(0.9, t + Math.max(0.1, len - 3));
        g.gain.linearRampToValueAtTime(0, t + len);
        src.start(t); src.stop(t + len + 0.05);
        var me = { stop: function () {
          g.gain.cancelScheduledValues(c.currentTime);
          g.gain.setTargetAtTime(0, c.currentTime, 0.04);
          setTimeout(function () { try { src.stop(); } catch (e) {} }, 250);
        } };
        cur = me;
        pill(true, stopLabel);
        src.onended = function () { if (cur === me) { cur = null; pill(false); } };
      });
    }).catch(function () { playSyn(fallback); });
  }

  /* choice : id d'un son fabriqué ou 'mine' ; slot : 'focus' | 'brk' */
  function play(slot, choice, stopLabel) {
    stop();
    if (choice === 'mine') return playMine(slot, DEF[slot], stopLabel || 'Stop');
    playSyn(SYN[choice] ? choice : DEF[slot]);
    return Promise.resolve();
  }

  window.JustDoSons = {
    ORDER: ORDER, DEF: DEF,
    label: function (id, lang) { var s = SYN[id]; return s ? (s[lang] || s.fr) : id; },
    valid: function (v, slot) { return v === 'mine' || SYN[v] ? v : DEF[slot]; },
    name: function (slot) { return names[slot] || ''; },
    loadNames: loadNames,
    importFile: importFile,
    play: play,
    stop: stop,
    unlock: function () { audio(); }      // à appeler sur un geste (bouton Démarrer)
  };
  loadNames();
})();
