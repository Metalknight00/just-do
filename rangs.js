/* ==================================================================
   Just do - Ranks, Points & Stickman Art
   (v1.0.2 Obsidian Stickman Edition)
   ================================================================== */
(function () {
  "use strict";

  var K_PTS = "justdo-points";
  var K_MAX = "justdo-rank-max";
  var K_WARN = "justdo-honesty-warn-ts";
  var K_POMO = "justdo-pomo-stats";
  var K_POMO2 = "justdo-pomo-v2";

  var RANKS = [
    {
      id: 0,
      min: 0,
      color: "#8c8c96",
      fr: "Sans vie",
      en: "Lifeless",
      dFr: "« Tu ne vis pas, t'existes seulement. »",
      dEn: "“You don't live, you merely exist.”"
    },
    {
      id: 1,
      min: 100,
      color: "#7d8aa6",
      fr: "Procrastination",
      en: "Procrastination",
      dFr: "« Dans 5 min je le ferai. »",
      dEn: "“I'll do it in 5 minutes.”"
    },
    {
      id: 2,
      min: 400,
      color: "#f2c14e",
      fr: "Motivation",
      en: "Motivation",
      dFr: "« J'ai eu ma dose, je refais dans 2 semaines. »",
      dEn: "“I got my fix, I'll do it again in 2 weeks.”"
    },
    {
      id: 3,
      min: 1200,
      color: "#ff5a5f",
      fr: "Rage",
      en: "Rage",
      dFr: "« Je donne TOUT, le reste on verra plus tard. »",
      dEn: "“I give EVERYTHING, the rest can wait.”"
    },
    {
      id: 4,
      min: 3000,
      color: "#4cc3e8",
      fr: "Confiance",
      en: "Confidence",
      dFr: "« La chose la plus rassurante au monde est le fruit " +
        "de ses efforts. »",
      dEn: "“The most reassuring thing in the world is the fruit " +
        "of your own efforts.”"
    },
    {
      id: 5,
      min: 6500,
      color: "#4fd1a1",
      fr: "Discipline",
      en: "Discipline",
      dFr: "« J'ai planifié, je fais, point. »",
      dEn: "“I planned it, I do it, period.”"
    },
    {
      id: 6,
      min: 12000,
      color: "#b07cff",
      fr: "Signes d'obsession",
      en: "Signs of obsession",
      dFr: "« Je la veux, j'ai envie, j'ai besoin, je dois, " +
        "JE VAIS... »",
      dEn: "“I want it, I crave it, I need it, I must, " +
        "I WILL...”"
    },
    {
      id: 7,
      min: 25000,
      color: "#ffd479",
      fr: "Obsession",
      en: "Obsession",
      dFr: "<s>« Il faut imaginer Sisyphe heureux » — " +
        "Albert Camus</s> <b>Sisyphe EST heureux !</b>",
      dEn: "<s>“One must imagine Sisyphus happy” — " +
        "Albert Camus</s> <b>Sisyphus IS happy!</b>"
    }
  ];

  var TXT = {
    fr: {
      title: "Rangs & Progression",
      current: "Rang atteint",
      next: "Prochain palier",
      maxed: "Rang suprême atteint",
      pts: "Points totaux",
      mult: "Multiplicateur série",
      strk: "Série active",
      days: "jours",
      day1: "jour",
      scale: "Échelle des 8 Rangs",
      unlocked: "Débloqué",
      locked: "Verrouillé",
      active: "Actuel",
      howTitle: "Barème & Règles d'Honneur",
      how1: "Productivité : +40 pts par heure enregistrée " +
        "(sans plafond).",
      how2: "Pomodoro : +18 pts par session complétée " +
        "(sans plafond).",
      how3: "Sommeil sain (7 h à 9 h) : +35 pts. Presque " +
        "(6 à 7 h ou 9 à 10 h) : +15 pts. Moins de 6 h : rien.",
      how4: "Musculation / Sport : +45 pts par séance validée.",
      how5: "Série régulière : les points de chaque jour sont " +
        "multipliés par ton bonus de série de ce jour-là (+5 % par " +
        "jour d'affilée, jusqu'à x2). Quand la série s'arrête, les " +
        "points déjà gagnés restent acquis.",
      quote: "« Chaque action est un vote pour la personne que tu veux " +
        "devenir. » — James Clear",
      noDrop: "Un rang débloqué est acquis à vie : " +
        "tu ne redescends jamais.",
      warnTitle: "Hmm…",
      warnBody: "Tellement fort que ça devient douteux. " +
        "Tu ne tricherais pas par hasard ?",
      warnOk: "Non, c'est vrai",
      warnFix: "Corriger"
    },
    en: {
      title: "Ranks & Progression",
      current: "Achieved Rank",
      next: "Next tier",
      maxed: "Supreme rank reached",
      pts: "Total points",
      mult: "Streak multiplier",
      strk: "Active streak",
      days: "days",
      day1: "day",
      scale: "The 8 Ranks Ladder",
      unlocked: "Unlocked",
      locked: "Locked",
      active: "Current",
      howTitle: "Scoring & Honor Code",
      how1: "Productivity: +40 pts per logged hour " +
        "(no hour cap).",
      how2: "Pomodoro: +18 pts per completed session (no cap).",
      how3: "Healthy sleep (7 to 9 h): +35 pts. Close " +
        "(6 to 7 h or 9 to 10 h): +15 pts. Under 6 h: nothing.",
      how4: "Workout / Gym: +45 pts per logged session.",
      how5: "Consistency streak: each day's points are multiplied " +
        "by that day's streak bonus (+5% per day in a row, up to x2). " +
        "When a streak ends, the points you already earned stay yours.",
      quote: "\"Every action is a vote for the person you want to " +
        "become.\" — James Clear",
      noDrop: "Once unlocked, a rank is yours forever: " +
        "you never drop down.",
      warnTitle: "Hmm…",
      warnBody: "So strong it is getting suspicious. " +
        "You would not be cheating by any chance?",
      warnOk: "No, it's real",
      warnFix: "Fix it"
    }
  };

  /* Langue lue une seule fois (choix definitif) */
  var langCache = null;
  function getLang() {
    if (langCache === null) {
      var l = localStorage.getItem("justdo-lang");
      if (l === "fr" || l === "en") langCache = l;
      return l === "en" ? "en" : "fr";
    }
    return langCache;
  }

  function safeParse(k, fallback) {
    try {
      var raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function fmtDate(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function readHabitMap(keys) {
    for (var i = 0; i < keys.length; i++) {
      var obj = safeParse(keys[i], null);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        return obj;
      }
    }
    var main = safeParse("justdo-data", null) ||
      safeParse("justdo-state", null);
    if (main && typeof main === "object") {
      for (var j = 0; j < keys.length; j++) {
        var sub = keys[j].replace("justdo-", "");
        if (main[sub] && typeof main[sub] === "object") {
          return main[sub];
        }
      }
    }
    return {};
  }

  function numVal(entry) {
    if (typeof entry === "number") return entry;
    if (typeof entry === "string") return parseFloat(entry) || 0;
    if (entry && typeof entry === "object") {
      return parseFloat(
        entry.val || entry.value || entry.hours || 0
      ) || 0;
    }
    return 0;
  }

  function computeStats() {
    var prod = readHabitMap(["justdo-prod", "justdo-productivity"]);
    var sleep = readHabitMap(["justdo-sleep"]);
    var gym = readHabitMap(["justdo-gym", "justdo-workout"]);
    var pomo = safeParse(K_POMO, { sessions: 0, minutes: 0 });
    var pomo2 = safeParse(K_POMO2, { doneCount: 0 });

    // Points gagnes chaque jour, avant le bonus de serie
    var dayPts = {};
    function add(d, p) {
      if (p > 0) dayPts[d] = (dayPts[d] || 0) + p;
    }

    Object.keys(prod).forEach(function (d) {
      var h = numVal(prod[d]);
      if (h > 0) add(d, h * 40);
    });

    Object.keys(sleep).forEach(function (d) {
      var h = numVal(sleep[d]);
      if (h >= 7 && h <= 9) {
        add(d, 35);
      } else if ((h >= 6 && h < 7) || (h > 9 && h <= 10)) {
        add(d, 15);
      }
    });

    Object.keys(gym).forEach(function (d) {
      var v = gym[d];
      var ok = (typeof v === "string" && v !== "" &&
          v !== "none") ||
        (typeof v === "number" && v > 0) ||
        (v && typeof v === "object" &&
          (v.cat || v.type || v.value));
      if (ok) add(d, 45);
    });

    // Pomodoros termines, jour par jour
    var dated = 0;
    var hist = pomo.byDay || pomo.history;
    if (hist && typeof hist === "object") {
      Object.keys(hist).forEach(function (d) {
        var c = parseInt(hist[d], 10) || 0;
        if (c > 0) {
          add(d, c * 18);
          dated += c;
        }
      });
    }
    // Pomodoros sans date (anciennes versions) : 18 pts chacun, sans bonus
    var c1 = parseInt(pomo.sessions || pomo.count || 0, 10) || 0;
    var c2 = parseInt(pomo2.doneCount || 0, 10) || 0;
    var undated = Math.max(0, Math.max(c1, c2) - dated);

    // Bonus de serie applique jour par jour : les points d'un jour sont
    // multiplies par la serie de ce jour-la (+5 % par jour d'affilee,
    // x2 maximum) et le restent. Avant, le bonus du moment multipliait
    // tous les points depuis le debut : le total chutait d'un coup des
    // que la serie s'arretait.
    var run = {};
    var total = undated * 18;
    Object.keys(dayPts).sort().forEach(function (d) {
      var p = d.split("-");
      if (p.length === 3) {
        var prev = fmtDate(new Date(+p[0], p[1] - 1, p[2] - 1));
        run[d] = (run[prev] || 0) + 1;
      } else {
        run[d] = 0;
      }
      total += dayPts[d] * Math.min(2, 1 + run[d] * 0.05);
    });
    total = Math.round(total);

    /* La serie affichee est celle de serie.js (une action par jour,
       jokers) : la meme partout. Ancien calcul garde en secours. */
    var streak = 0;
    if (window.JustDoSerie) {
      try { streak = window.JustDoSerie.get().count | 0; } catch (e) { streak = 0; }
    } else {
      var cur = new Date();
      for (var i = 0; i < 365; i++) {
        var ds = fmtDate(cur);
        if (dayPts[ds]) {
          streak++;
        } else if (i > 0) {
          break;
        }
        cur.setDate(cur.getDate() - 1);
      }
    }

    var mult = Math.min(2, +(1 + streak * 0.05).toFixed(2));

    /* N'ecrit sur le disque que si le total a change */
    if (localStorage.getItem(K_PTS) !== String(total)) {
      localStorage.setItem(K_PTS, String(total));
    }

    var calcId = 0;
    for (var r = 0; r < RANKS.length; r++) {
      if (total >= RANKS[r].min) calcId = RANKS[r].id;
    }
    var savedMax =
      parseInt(localStorage.getItem(K_MAX) || "0", 10) || 0;
    var finalId = Math.max(calcId, savedMax);
    if (finalId > savedMax) {
      localStorage.setItem(K_MAX, String(finalId));
    }

    return {
      points: total,
      streak: streak,
      mult: mult,
      rankId: finalId,
      rank: RANKS[finalId]
    };
  }

  /* Points de base (sans le multiplicateur de serie) gagnes sur une
     liste de jours "AAAA-MM-JJ" : memes regles que computeStats */
  function basePointsOn(days) {
    var prod = readHabitMap(["justdo-prod", "justdo-productivity"]);
    var sleep = readHabitMap(["justdo-sleep"]);
    var gym = readHabitMap(["justdo-gym", "justdo-workout"]);
    var pomo = safeParse(K_POMO, {});
    /* sur ce site, byDay compte aussi les sessions par jour */
    var hist = Object.assign({}, (pomo && pomo.byDay) || {},
      (pomo && pomo.history) || {});
    var pts = 0;
    days.forEach(function (d) {
      var h = numVal(prod[d]);
      if (h > 0) pts += h * 40;
      var sh = numVal(sleep[d]);
      if (sh >= 7 && sh <= 9) pts += 35;
      else if ((sh >= 6 && sh < 7) || (sh > 9 && sh <= 10)) pts += 15;
      var v = gym[d];
      if ((typeof v === "string" && v !== "" && v !== "none") ||
          (typeof v === "number" && v > 0) ||
          (v && typeof v === "object" && (v.cat || v.type || v.value))) {
        pts += 45;
      }
      pts += (parseInt(hist[d], 10) || 0) * 18;
    });
    return Math.round(pts);
  }

  function art(id, c) {
    var head =
      '<svg class="rk-svg rk-s' + id + '" viewBox="0 0 140 140" ' +
      'style="--c:' + c + '" aria-hidden="true">' +
      '<defs>' +
      '<radialGradient id="rg' + id + '" cx="50%" cy="50%" ' +
      'r="55%">' +
      '<stop offset="0%" stop-color="' + c + '" ' +
      'stop-opacity="0.28"/>' +
      '<stop offset="65%" stop-color="' + c + '" ' +
      'stop-opacity="0.05"/>' +
      '<stop offset="100%" stop-color="' + c + '" ' +
      'stop-opacity="0"/>' +
      '</radialGradient>' +
      '</defs>' +
      '<circle cx="70" cy="70" r="62" fill="url(#rg' + id + ')"/>' +
      '<circle class="rk-orbit" cx="70" cy="70" r="56" ' +
      'stroke="' + c + '" ' +
      'stroke-opacity="0.2" stroke-dasharray="3 7"/>';

    var body = "";

    if (id === 0) {
      body =
        '<path d="M22 68 V106 H82 V92 H34 V68 Z" fill="#07070c" ' +
        'stroke="' + c + '" stroke-width="2.2" ' +
        'stroke-linejoin="round"/>' +
        '<rect class="s0-tv" x="104" y="48" width="12" ' +
        'height="34" rx="2" ' +
        'fill="#07070c" stroke="' + c + '" stroke-width="2"/>' +
        '<polygon class="s0-beam" ' +
        'points="104,52 64,40 64,90 104,78" ' +
        'fill="' + c + '" opacity="0.18"/>' +
        '<g class="s0-chain" stroke="' + c + '" ' +
        'stroke-width="2.2" fill="none">' +
        '<ellipse cx="36" cy="96" rx="4" ry="2.5"/>' +
        '<ellipse cx="43" cy="100" rx="4" ry="2.5"/>' +
        '<ellipse cx="50" cy="104" rx="4" ry="2.5"/>' +
        '<circle cx="58" cy="108" r="6" fill="#07070c"/>' +
        '</g>' +
        '<g class="s0-stick" stroke="' + c + '" stroke-width="3" ' +
        'stroke-linecap="round" stroke-linejoin="round" ' +
        'fill="none">' +
        '<circle cx="44" cy="56" r="8" fill="#07070c"/>' +
        '<path d="M46 64 C48 78 54 86 64 88"/>' +
        '<path d="M64 88 L78 86 L84 106"/>' +
        '<path d="M50 74 L66 72 L74 66"/>' +
        '</g>' +
        '<rect class="s0-pad" x="71" y="61" width="11" ' +
        'height="7" rx="3" fill="' + c + '"/>';
    } else if (id === 1) {
      body =
        '<path d="M20 92 V112 M120 98 V112 M20 104 H120" ' +
        'stroke="' + c + '" ' +
        'stroke-width="2.6" stroke-linecap="round"/>' +
        '<rect x="24" y="96" width="18" height="7" rx="3.5" ' +
        'fill="#07070c" stroke="' + c + '" stroke-width="1.8"/>' +
        '<g class="s1-stick" stroke="' + c + '" ' +
        'stroke-width="3" stroke-linecap="round" fill="none">' +
        '<circle cx="35" cy="88" r="7.5" fill="#07070c"/>' +
        '<line x1="43" y1="92" x2="82" y2="94"/>' +
        '<path d="M56 93 L64 84 L74 93"/>' +
        '<path d="M82 94 L106 90 L114 96"/>' +
        '</g>' +
        '<g class="s1-dream">' +
        '<circle cx="42" cy="70" r="2.2" fill="' + c + '"/>' +
        '<circle cx="48" cy="58" r="3.5" fill="' + c + '"/>' +
        '<ellipse cx="66" cy="36" rx="22" ry="15" ' +
        'fill="#07070c" stroke="' + c + '" stroke-width="2"/>' +
        '<path d="M56 40 H76 M60 32 H72 M63 26 L67 30 L74 23" ' +
        'stroke="' + c + '" stroke-width="2" ' +
        'stroke-linecap="round" fill="none"/>' +
        '</g>' +
        '<g class="s1-clock" transform="translate(106 44)">' +
        '<circle cx="0" cy="0" r="14" fill="#07070c" ' +
        'stroke="' + c + '" stroke-width="2"/>' +
        '<line class="s1-h1" x1="0" y1="0" x2="0" y2="-9" ' +
        'stroke="' + c + '" stroke-width="2" ' +
        'stroke-linecap="round"/>' +
        '<line class="s1-h2" x1="0" y1="0" x2="7" y2="0" ' +
        'stroke="' + c + '" stroke-width="1.8" ' +
        'stroke-linecap="round"/>' +
        '</g>';
    } else if (id === 2) {
      body =
        '<g class="s2-run">' +
        '<path class="s2-aura" d="M36 98 C28 70 46 30 78 26 ' +
        'C104 30 114 66 98 98" fill="none" stroke="' + c + '" ' +
        'stroke-width="2" stroke-dasharray="6 4"/>' +
        '<line class="s2-spd" x1="18" y1="52" x2="42" y2="52" ' +
        'stroke="' + c + '" stroke-width="2" ' +
        'stroke-linecap="round"/>' +
        '<line class="s2-spd" x1="14" y1="74" x2="36" y2="74" ' +
        'stroke="' + c + '" stroke-width="2" ' +
        'stroke-linecap="round"/>' +
        '<g stroke="' + c + '" stroke-width="3.2" ' +
        'stroke-linecap="round" ' +
        'stroke-linejoin="round" fill="none">' +
        '<circle cx="84" cy="44" r="8" fill="#07070c"/>' +
        '<line x1="80" y1="52" x2="64" y2="80"/>' +
        '<path d="M74 62 L94 56 L102 46"/>' +
        '<path d="M74 62 L54 60 L46 70"/>' +
        '<path d="M64 80 L88 86 L96 106"/>' +
        '<path d="M64 80 L44 96 L32 92"/>' +
        '</g>' +
        '</g>' +
        '<g class="s2-tired">' +
        '<g stroke="' + c + '" stroke-width="3.2" ' +
        'stroke-linecap="round" ' +
        'stroke-linejoin="round" fill="none">' +
        '<circle cx="78" cy="64" r="8" fill="#07070c"/>' +
        '<path d="M72 68 C58 70 52 80 54 92"/>' +
        '<path d="M64 76 L68 92"/>' +
        '<path d="M54 92 L48 112"/>' +
        '<path d="M54 92 L68 112"/>' +
        '</g>' +
        '<circle class="s2-drop" cx="90" cy="56" r="2" ' +
        'fill="' + c + '"/>' +
        '<circle class="s2-drop" cx="94" cy="66" r="1.6" ' +
        'fill="' + c + '"/>' +
        '</g>';
    } else if (id === 3) {
      body =
        '<g class="s3-box">' +
        '<line x1="98" y1="16" x2="98" y2="34" stroke="' + c + '" ' +
        'stroke-width="2"/>' +
        '<rect class="s3-bag" x="86" y="34" width="24" ' +
        'height="54" rx="10" ' +
        'fill="#07070c" stroke="' + c + '" stroke-width="2.6"/>' +
        '<path class="s3-hit" ' +
        'd="M78 52 L84 46 M76 60 L83 60 M78 68 L84 74" ' +
        'stroke="' + c + '" stroke-width="2.2" ' +
        'stroke-linecap="round"/>' +
        '<g class="s3-fighter" stroke="' + c + '" ' +
        'stroke-width="3.2" ' +
        'stroke-linecap="round" stroke-linejoin="round" ' +
        'fill="none">' +
        '<circle cx="46" cy="48" r="8" fill="#07070c"/>' +
        '<line x1="48" y1="56" x2="44" y2="86"/>' +
        '<line x1="47" y1="62" x2="82" y2="58"/>' +
        '<path d="M47 64 L62 72 L70 64"/>' +
        '<path d="M44 86 L30 112"/>' +
        '<path d="M44 86 L62 112"/>' +
        '</g>' +
        '</g>' +
        '<g class="s3-study">' +
        '<line x1="28" y1="92" x2="112" y2="92" stroke="' + c + '" ' +
        'stroke-width="2.8" stroke-linecap="round"/>' +
        '<line x1="38" y1="92" x2="38" y2="114" stroke="' + c + '" ' +
        'stroke-width="2.4"/>' +
        '<line x1="102" y1="92" x2="102" y2="114" ' +
        'stroke="' + c + '" stroke-width="2.4"/>' +
        '<g stroke="' + c + '" stroke-width="3.2" ' +
        'stroke-linecap="round" ' +
        'stroke-linejoin="round" fill="none">' +
        '<circle cx="56" cy="54" r="8" fill="#07070c"/>' +
        '<path d="M54 62 L46 88"/>' +
        '<path class="s3-arm" d="M52 70 L74 86 L88 82"/>' +
        '<path d="M46 88 L64 98 L64 114"/>' +
        '</g>' +
        '<line class="s3-pen" x1="88" y1="82" x2="95" y2="72" ' +
        'stroke="' + c + '" stroke-width="2.4" ' +
        'stroke-linecap="round"/>' +
        '<polyline class="s3-bolt" ' +
        'points="70,28 62,44 72,46 64,60" ' +
        'fill="none" stroke="' + c + '" stroke-width="2"/>' +
        '</g>';
    } else if (id === 4) {
      body =
        '<path class="s4-wave w1" d="M46 36 A28 28 0 0 1 94 36" ' +
        'fill="none" stroke="' + c + '" stroke-width="1.8" ' +
        'stroke-linecap="round"/>' +
        '<path class="s4-wave w2" d="M36 28 A40 40 0 0 1 104 28" ' +
        'fill="none" stroke="' + c + '" stroke-width="1.4" ' +
        'stroke-linecap="round"/>' +
        '<g class="s4-stick" stroke="' + c + '" ' +
        'stroke-width="3" ' +
        'stroke-linecap="round" stroke-linejoin="round" ' +
        'fill="none">' +
        '<circle cx="70" cy="42" r="8" fill="#07070c"/>' +
        '<line x1="70" y1="50" x2="70" y2="72"/>' +
        '<path class="s4-arm" d="M70 58 L90 46 L98 36"/>' +
        '<path d="M70 58 L54 68"/>' +
        '</g>' +
        '<polygon points="52,72 88,72 82,98 58,98" ' +
        'fill="#07070c" ' +
        'stroke="' + c + '" stroke-width="2.2" ' +
        'stroke-linejoin="round"/>' +
        '<g class="s4-crowd" fill="#07070c" stroke="' + c + '" ' +
        'stroke-width="2">' +
        '<circle cx="32" cy="108" r="6"/>' +
        '<path d="M22 122 C22 114 42 114 42 122"/>' +
        '<circle cx="56" cy="110" r="6"/>' +
        '<path d="M46 124 C46 116 66 116 66 124"/>' +
        '<circle cx="84" cy="110" r="6"/>' +
        '<path d="M74 124 C74 116 94 116 94 124"/>' +
        '<circle cx="108" cy="108" r="6"/>' +
        '<path d="M98 122 C98 114 118 114 118 122"/>' +
        '</g>';
    } else if (id === 5) {
      body =
        '<polygon class="s5-aura" ' +
        'points="70,14 114,42 114,98 70,126 26,98 26,42" ' +
        'fill="none" stroke="' + c + '" stroke-width="1.8" ' +
        'stroke-dasharray="8 4"/>' +
        '<polygon class="s5-ice" ' +
        'points="70,22 104,70 70,118 36,70" ' +
        'fill="#07070c" fill-opacity="0.75" stroke="' + c + '" ' +
        'stroke-width="1.6"/>' +
        '<g class="s5-soldier" stroke="' + c + '" ' +
        'stroke-width="3.2" ' +
        'stroke-linecap="round" stroke-linejoin="round" ' +
        'fill="none">' +
        '<circle cx="70" cy="44" r="8.5" fill="#07070c"/>' +
        '<path d="M60 39 L82 36 L78 32 L62 34 Z" ' +
        'fill="' + c + '"/>' +
        '<line x1="70" y1="53" x2="70" y2="86"/>' +
        '<line x1="58" y1="60" x2="82" y2="60"/>' +
        '<path d="M58 60 L56 84"/>' +
        '<path d="M82 60 L92 48 L80 42"/>' +
        '<line x1="65" y1="86" x2="65" y2="114"/>' +
        '<line x1="75" y1="86" x2="75" y2="114"/>' +
        '</g>' +
        '<circle class="s5-frost f1" cx="42" cy="52" r="2" ' +
        'fill="' + c + '"/>' +
        '<circle class="s5-frost f2" cx="98" cy="84" r="2.2" ' +
        'fill="' + c + '"/>' +
        '<circle class="s5-frost f3" cx="46" cy="92" r="1.6" ' +
        'fill="' + c + '"/>';
    } else if (id === 6) {
      body =
        '<line x1="18" y1="112" x2="122" y2="88" ' +
        'stroke="' + c + '" ' +
        'stroke-width="2" stroke-opacity="0.4" ' +
        'stroke-linecap="round"/>' +
        '<polygon class="s6-star" ' +
        'points="106,20 109,28 117,30 109,33 106,41 ' +
        '103,33 95,30 103,28" ' +
        'fill="' + c + '"/>' +
        '<g class="s6-run" stroke="' + c + '" stroke-width="3.2" ' +
        'stroke-linecap="round" stroke-linejoin="round" ' +
        'fill="none">' +
        '<circle cx="64" cy="54" r="7.5" fill="#07070c"/>' +
        '<line x1="62" y1="62" x2="48" y2="86"/>' +
        '<path d="M58 68 L82 52 L96 40"/>' +
        '<path d="M56 72 L40 78"/>' +
        '<path d="M48 86 L68 92 L74 104"/>' +
        '<path d="M48 86 L30 102"/>' +
        '</g>' +
        '<g class="s6-fall" stroke="' + c + '" ' +
        'stroke-width="3.2" ' +
        'stroke-linecap="round" stroke-linejoin="round" ' +
        'fill="none">' +
        '<circle cx="76" cy="78" r="7.5" fill="#07070c"/>' +
        '<line x1="68" y1="82" x2="42" y2="96"/>' +
        '<path d="M66 83 L88 64 L100 48"/>' +
        '<path d="M58 88 L66 98"/>' +
        '<path d="M42 96 L28 92"/>' +
        '<path d="M42 96 L32 104"/>' +
        '</g>';
    } else {
      body =
        '<line x1="18" y1="116" x2="122" y2="62" ' +
        'stroke="' + c + '" ' +
        'stroke-width="3" stroke-linecap="round"/>' +
        '<circle class="s7-aura" cx="86" cy="46" r="27"/>' +
        '<g class="s7-rock">' +
        '<circle cx="86" cy="46" r="21" fill="#0b0905" ' +
        'stroke="' + c + '" stroke-width="2.8"/>' +
        '<path d="M74 36 L86 46 L98 38 M86 46 L82 60" ' +
        'stroke="' + c + '" stroke-width="1.8" fill="none"/>' +
        '</g>' +
        '<g class="s7-body" stroke="' + c + '" ' +
        'stroke-width="3.4" ' +
        'stroke-linecap="round" stroke-linejoin="round" ' +
        'fill="none">' +
        '<circle cx="52" cy="66" r="7.5" fill="#07070c"/>' +
        '<line x1="52" y1="74" x2="40" y2="94"/>' +
        '<path d="M48 78 L66 64 L72 56"/>' +
        '<path d="M46 82 L68 72 L76 62"/>' +
        '<path d="M40 94 L56 90 L58 100"/>' +
        '<path d="M40 94 L26 112"/>' +
        '</g>' +
        '<circle class="s7-sp p1" cx="64" cy="30" r="2"/>' +
        '<circle class="s7-sp p2" cx="110" cy="28" r="2.3"/>' +
        '<circle class="s7-sp p3" cx="98" cy="72" r="1.8"/>';
    }

    return head + body + "</svg>";
  }

  function renderRanksView() {
    var sec = document.getElementById("ranks-view");
    if (!sec) return;
    var l = getLang();
    var t = TXT[l];
    var st = computeStats();
    var rk = st.rank;
    var next = RANKS[st.rankId + 1] || null;

    var pct = 100;
    var nextLabel = t.maxed;
    if (next) {
      var span = next.min - rk.min;
      var done = Math.max(0, st.points - rk.min);
      pct = Math.min(100, Math.round((done / span) * 100));
      nextLabel = t.next + " : " +
        (l === "en" ? next.en : next.fr) +
        " (" + st.points + " / " + next.min + " pts)";
    }

    var cards = "";
    for (var i = 0; i < RANKS.length; i++) {
      var item = RANKS[i];
      var isUnl = i <= st.rankId;
      var isCur = i === st.rankId;
      var cls = "rk-item" + (isCur ? " cur" : "") +
        (isUnl ? " unl" : " lck");
      var badge = isCur ? t.active : (isUnl ? t.unlocked : t.locked);
      var rName = l === "en" ? item.en : item.fr;
      var rDesc = l === "en" ? item.dEn : item.dFr;

      cards +=
        '<article class="' + cls + '" style="--rc:' +
        item.color + '">' +
        '<div class="rk-art">' + art(item.id, item.color) +
        '</div>' +
        '<div class="rk-meta">' +
        '<div class="rk-row">' +
        '<span class="rk-tier">#' + (i + 1) + '</span>' +
        '<span class="rk-state">' + badge + '</span>' +
        '</div>' +
        '<h4 class="rk-name">' + rName + '</h4>' +
        '<p class="rk-desc">' + rDesc + '</p>' +
        '<div class="rk-req">' + item.min + ' pts</div>' +
        '</div>' +
        '</article>';
    }

    var curName = l === "en" ? rk.en : rk.fr;
    var curDesc = l === "en" ? rk.dEn : rk.dFr;

    sec.innerHTML =
      '<div class="rk-wrap">' +
      '<div class="rk-hero" style="--rc:' + rk.color + '">' +
      '<div class="rk-hero-art">' + art(rk.id, rk.color) +
      '</div>' +
      '<div class="rk-hero-info">' +
      '<span class="rk-kicker">' + t.current + '</span>' +
      '<h3 class="rk-title">' + curName + '</h3>' +
      '<p class="rk-sub">' + curDesc + '</p>' +
      '<div class="rk-bar-wrap">' +
      '<div class="rk-bar-head">' +
      '<span class="rk-pts"><b>' + st.points + '</b> pts</span>' +
      '<span class="rk-next">' + nextLabel + '</span>' +
      '</div>' +
      '<div class="rk-bar"><i style="width:' + pct +
      '%"></i></div>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="rk-stats">' +
      '<div class="rk-stat">' +
      '<span>' + t.pts + '</span>' +
      '<b>' + st.points + '</b>' +
      '</div>' +
      '<div class="rk-stat">' +
      '<span>' + t.strk + '</span>' +
      '<b>' + st.streak + ' ' +
      (st.streak === 1 || (l === "fr" && st.streak === 0) ? t.day1 : t.days) +
      '</b>' +
      '</div>' +
      '<div class="rk-stat">' +
      '<span>' + t.mult + '</span>' +
      '<b>x' + st.mult + '</b>' +
      '</div>' +
      '<div class="rk-stat">' +
      '<span>' + t.current + '</span>' +
      '<b style="color:' + rk.color + '">' +
      (st.rankId + 1) + ' / ' + RANKS.length +
      '</b>' +
      '</div>' +
      '</div>' +
      '<h3 class="rk-sec-t">' + t.scale + '</h3>' +
      '<div class="rk-grid">' + cards + '</div>' +
      '<div class="rk-rules">' +
      '<h4>' + t.howTitle + '</h4>' +
      '<ul class="rk-ul">' +
      '<li>' + t.how1 + '</li>' +
      '<li>' + t.how2 + '</li>' +
      '<li>' + t.how3 + '</li>' +
      '<li>' + t.how4 + '</li>' +
      '<li>' + t.how5 + '</li>' +
      '</ul>' +
      '<blockquote class="rk-quote">' + t.quote + '</blockquote>' +
      '<p class="rk-note">' + t.noDrop + '</p>' +
      '</div>' +
      '</div>';
    watchArts(sec);
  }

  /* Cles lues par computeStats : si aucune ne change (et que le jour
     ne change pas), le calcul et le rendu de la puce sont inutiles. */
  var SIG_KEYS = [
    "justdo-data", "justdo-state", "justdo-prod", "justdo-productivity",
    "justdo-sleep", "justdo-gym", "justdo-workout",
    K_POMO, K_POMO2, K_MAX, "justdo-lang"
  ];
  var lastSig = null;
  var lastChipColor = "";
  var lastChipHtml = "";

  function readSig() {
    var sig = [fmtDate(new Date())];
    for (var i = 0; i < SIG_KEYS.length; i++) {
      sig.push(localStorage.getItem(SIG_KEYS[i]));
    }
    return sig;
  }

  function sameSig(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  function updateTopChip() {
    if (document.hidden) return;
    var sig = readSig();
    if (sameSig(sig, lastSig)) return;
    lastSig = sig;
    var st = computeStats();
    var l = getLang();
    var rName = l === "en" ? st.rank.en : st.rank.fr;
    var chip = document.getElementById("rk-chip");
    if (chip) {
      if (lastChipColor !== st.rank.color) {
        lastChipColor = st.rank.color;
        chip.style.setProperty("--rc", st.rank.color);
      }
      var html =
        '<span class="rk-dot"></span>' +
        '<span class="rk-chip-n">' + rName + '</span>' +
        '<span class="rk-chip-p">' + st.points + ' pts</span>';
      if (html !== lastChipHtml || !chip.firstChild) {
        lastChipHtml = html;
        chip.innerHTML = html;
      }
    }
  }

  /* Les illustrations (SVG animes en boucle) ne tournent que lorsqu'elles
     sont a l'ecran : les animations SVG passent par le processeur
     principal, 9 scenes en meme temps coutaient en continu. */
  var artIO = null;
  function watchArts(sec) {
    if (!("IntersectionObserver" in window)) return;
    if (!artIO) {
      artIO = new IntersectionObserver(function (ents) {
        for (var i = 0; i < ents.length; i++) {
          ents[i].target.classList.toggle("rk-still", !ents[i].isIntersecting);
        }
      }, { rootMargin: "80px 0px" });
    }
    artIO.disconnect();
    var arts = sec.querySelectorAll(".rk-art, .rk-hero-art");
    for (var j = 0; j < arts.length; j++) {
      arts[j].classList.add("rk-still");
      artIO.observe(arts[j]);
    }
  }

  function hideRanksView() {
    var sec = document.getElementById("ranks-view");
    if (sec && !sec.classList.contains("hidden")) {
      sec.classList.add("hidden");
    }
  }

  /* Toutes les pages (sections *-view), où qu'elles soient. */
  function allViews() {
    return document.querySelectorAll("section[id$='-view']");
  }

  function showRanks() {
    allViews().forEach(function (el) {
      if (el.id !== "ranks-view") el.classList.add("hidden");
    });
    var rv = document.getElementById("ranks-view");
    if (rv) rv.classList.remove("hidden");

    var fab = document.getElementById("fab");
    if (fab) fab.classList.add("hidden");

    document
      .querySelectorAll(".nav-item, #tabbar button")
      .forEach(function (b) {
        b.classList.remove("active");
      });
    /* les rangs vivent dans l'onglet Progres */
    var tp = document.querySelector('#tabbar [data-go="prog"]');
    if (tp) tp.classList.add("active");
    var fsw = document.getElementById("focus-sw");
    if (fsw) fsw.classList.add("hidden");

    var app = window.justdoApp;
    if (app && app.enterAside) {
      app.enterAside("rank", TXT[getLang()].title);
    } else {
      var pt = document.getElementById("page-title");
      if (pt) pt.textContent = TXT[getLang()].title;
    }

    var drw = document.getElementById("drawer");
    var scr = document.getElementById("scrim");
    if (drw) drw.classList.remove("open");
    if (scr) scr.classList.remove("show");

    renderRanksView();
    updateTopChip();
    window.scrollTo(0, 0);
  }

  /* Detecteur de doute : apres chaque saisie, on regarde la journee
     notee et les deux d'avant. Des journees hors norme deux fois sur
     trois (ou une journee impossible) declenchent un message.
     Chaque alerte est gardee 30 jours (justdo-doubts) et envoyee avec
     le rang au classement. */
  var K_DOUBTS = "justdo-doubts";
  function dayPts(k, prod, sleep, gym, hist) {
    var p = numVal(prod[k]) * 40;
    var sh = numVal(sleep[k]);
    if (sh >= 7 && sh <= 9) p += 35;
    else if ((sh >= 6 && sh < 7) || (sh > 9 && sh <= 10)) p += 15;
    if (gym[k]) p += 45;
    return p + (parseInt(hist[k], 10) || 0) * 18;
  }
  function doubtCheck(dateKey) {
    var prod = readHabitMap(["justdo-prod", "justdo-productivity"]);
    var sleep = readHabitMap(["justdo-sleep"]);
    var gym = readHabitMap(["justdo-gym", "justdo-workout"]);
    var pomo = safeParse(K_POMO, {});
    /* sur ce site, byDay compte aussi les sessions par jour */
    var hist = Object.assign({}, (pomo && pomo.byDay) || {},
      (pomo && pomo.history) || {});
    var base = dateKey ? new Date(dateKey + "T12:00:00") : new Date();
    var crazy = 0;
    var extreme = false;
    for (var i = 0; i < 3; i++) {
      var d = new Date(base);
      d.setDate(d.getDate() - i);
      var k = fmtDate(d);
      var h = numVal(prod[k]);
      var pts = dayPts(k, prod, sleep, gym, hist);
      if (h >= 10 || pts >= 520) crazy++;
      if (h >= 14 || (parseInt(hist[k], 10) || 0) >= 24) extreme = true;
    }
    /* saut brutal : grosse journee alors que la moyenne recente est basse */
    var jump = false;
    var hd = numVal(prod[dateKey]);
    if (hd >= 8) {
      var sum = 0;
      var cnt = 0;
      for (var j = 1; j <= 14; j++) {
        var dj = new Date(base);
        dj.setDate(dj.getDate() - j);
        var v = numVal(prod[fmtDate(dj)]);
        if (v > 0) { sum += v; cnt++; }
      }
      jump = cnt >= 3 && sum / cnt < 2;
    }
    return extreme || crazy >= 2 || jump;
  }
  function logDoubt() {
    var now = Date.now();
    var list = safeParse(K_DOUBTS, []);
    if (!Array.isArray(list)) list = [];
    list = list.filter(function (x) { return now - x < 30 * 86400000; });
    list.push(now);
    localStorage.setItem(K_DOUBTS, JSON.stringify(list));
  }
  function maybeWarnHonesty(dateKey, tracker) {
    if (!doubtCheck(dateKey)) return;
    var lastTs = parseInt(localStorage.getItem(K_WARN) || "0", 10) || 0;
    if (Date.now() - lastTs < 86400000 * 2) return;
    localStorage.setItem(K_WARN, String(Date.now()));
    logDoubt();
    openWarnModal(tracker);
  }
  window.rangsDoubts = function () {
    var now = Date.now();
    var list = safeParse(K_DOUBTS, []);
    return Array.isArray(list)
      ? list.filter(function (x) { return now - x < 30 * 86400000; }).length : 0;
  };

  function openWarnModal(tracker) {
    var l = getLang();
    var t = TXT[l];
    var dlg = document.getElementById("rk-warn-dlg");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "rk-warn-dlg";
      document.body.appendChild(dlg);
    }
    dlg.innerHTML =
      '<div class="dlg-in">' +
      '<div class="dlg-head"><h3>' + t.warnTitle + '</h3></div>' +
      '<p class="rk-warn-p">' + t.warnBody + '</p>' +
      '<div class="dlg-actions">' +
      '<button type="button" id="rk-warn-fix" class="ghost">' +
      t.warnFix + '</button>' +
      '<span class="sp"></span>' +
      '<button type="button" id="rk-warn-ok" class="primary">' +
      t.warnOk +
      '</button>' +
      '</div>' +
      '</div>';
    if (typeof dlg.showModal === "function") {
      dlg.showModal();
    }
    var ok = document.getElementById("rk-warn-ok");
    if (ok) {
      ok.onclick = function () { dlg.close(); };
    }
    var fix = document.getElementById("rk-warn-fix");
    if (fix) {
      fix.onclick = function () {
        dlg.close();
        if (tracker && window.setView) window.setView(tracker);
      };
    }
  }

  function mountUI() {
    var main = document.querySelector("main");
    if (main && !document.getElementById("ranks-view")) {
      var sec = document.createElement("section");
      sec.id = "ranks-view";
      sec.className = "hidden";
      main.appendChild(sec);
    }

    if (main && typeof MutationObserver !== "undefined") {
      var obs = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var t = mutations[i].target;
          if (
            t &&
            t.tagName === "SECTION" &&
            t.id !== "ranks-view" &&
            !t.classList.contains("hidden")
          ) {
            hideRanksView();
            break;
          }
        }
      });
      /* On ne surveille que la classe des sections (enfants directs de
         main), pas tout le sous-arbre : les coches, onglets et cartes du
         planning ne declenchent plus l'observateur. */
      var watchSec = function (el) {
        if (el && el.tagName === "SECTION" && !el._rkObs) {
          el._rkObs = true;
          obs.observe(el, { attributes: true, attributeFilter: ["class"] });
        }
      };
      Array.prototype.forEach.call(main.children, watchSec);
      new MutationObserver(function (muts) {
        for (var m = 0; m < muts.length; m++) {
          Array.prototype.forEach.call(muts[m].addedNodes, watchSec);
        }
      }).observe(main, { childList: true });
    }

    var oldBtn = document.getElementById("nav-ranks");
    if (oldBtn && oldBtn.parentNode) {
      oldBtn.parentNode.removeChild(oldBtn);
    }

    var topbar = document.querySelector(".topbar");
    if (topbar && !document.getElementById("rk-chip")) {
      var chip = document.createElement("button");
      chip.type = "button";
      chip.id = "rk-chip";
      chip.className = "rk-chip";
      chip.addEventListener("click", showRanks);
      topbar.appendChild(chip);
    }

    document.addEventListener("click", function (e) {
      var btn = e.target.closest(".nav-item, #tabbar button");
      if (!btn) return;
      hideRanksView();
      setTimeout(updateTopChip, 80);
    }, true);

    var saveBtn = document.getElementById("e-save");
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        setTimeout(updateTopChip, 120);
      });
    }

    document.addEventListener("justdo:entry", function (e) {
      var d = e.detail || {};
      setTimeout(function () { maybeWarnHonesty(d.date, d.tracker); }, 350);
    });
    window.addEventListener("storage", updateTopChip);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) updateTopChip();
    });
    /* apres chaque action ; le minuteur n'est qu'un filet (minuit) */
    document.addEventListener("justdo:action", function () { setTimeout(updateTopChip, 60); });
    setInterval(function () {
      if (!document.hidden) updateTopChip();
    }, 60000);
    updateTopChip();
  }

  /* ===== Statistiques du Pomodoro (justdo-pomo-stats) =====
     Champs lus par le reste de l'appli : sessions, totalMinutes, byDay et
     history = sessions par jour (history est lu par la serie, le voeu et le
     classement), minByDay = minutes par jour, bySubj = minutes par jour et
     par matiere (bilan de la semaine), restByDay = minutes de pause par jour
     (v1.14.0, a part : ni points, ni serie).
     v2 (v1.8.0) : avant, la synchro gardait le plus grand nombre de sessions
     de chaque jour, donc 3 Pomodoros sur le telephone et 2 sur l'ordinateur
     le meme jour donnaient 3 au lieu de 5. Maintenant chaque appareil a son
     propre compte (dev[id] : h = sessions, m = minutes, s = matieres,
     p = pauses, absent tant qu'il n'y en a pas), et les
     champs ci-dessus sont la somme : base (avant la v2) + appareils.
     Une copie ecrite par une ancienne version sert de plancher : le total ne
     descend jamais en dessous de ce qu'elle montre. */
  var PS = (function () {
    var K_DEV = "justdo-device";
    function obj(x) {
      return x && typeof x === "object" && !Array.isArray(x) ? x : {};
    }
    function int(x) { return Math.max(0, parseInt(x, 10) || 0); }
    function devId() {
      var d = "";
      try { d = localStorage.getItem(K_DEV) || ""; } catch (e) { d = ""; }
      if (!/^[a-z0-9]{6,20}$/.test(d)) {
        d = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        try { localStorage.setItem(K_DEV, d); } catch (e) { /* plein */ }
      }
      return d;
    }
    function nums(m) {
      var o = {};
      Object.keys(obj(m)).forEach(function (k) {
        var v = int(m[k]);
        if (v) o[k] = v;
      });
      return o;
    }
    function subjs(m) {
      var o = {};
      Object.keys(obj(m)).forEach(function (k) {
        var d = nums(m[k]);
        if (Object.keys(d).length) o[k] = d;
      });
      return o;
    }
    function maxMap(a, b) {
      var o = nums(b);
      Object.keys(obj(a)).forEach(function (k) {
        var v = Math.max(o[k] || 0, int(a[k]));
        if (v) o[k] = v;
      });
      return o;
    }
    function maxSubj(a, b) {
      var o = subjs(b);
      Object.keys(obj(a)).forEach(function (k) { o[k] = maxMap(a[k], o[k]); });
      return o;
    }
    function withRest(d, p) {
      if (Object.keys(p).length) d.p = p;
      return d;
    }
    function isV2(s) {
      return !!s && s.v === 2 && !!s.base && typeof s.base === "object";
    }
    /* champs visibles d'une copie -> { sessions, totalMinutes, n, m, s }.
       Jours d'avant les minutes (v1.1.0) : 25 min par session. */
    function flat(s) {
      s = obj(s);
      var n = maxMap(s.byDay, s.history);
      var m = nums(s.minByDay);
      Object.keys(n).forEach(function (k) {
        if (m[k] == null) m[k] = n[k] * 25;
      });
      return {
        sessions: int(s.sessions), totalMinutes: int(s.totalMinutes),
        n: n, m: m, s: subjs(s.bySubj)
      };
    }
    function core(s) {
      if (!isV2(s)) return { base: flat(s), dev: {} };
      var dev = {};
      Object.keys(obj(s.dev)).forEach(function (id) {
        var d = obj(s.dev[id]);
        dev[id] = withRest({ h: nums(d.h), m: nums(d.m), s: subjs(d.s) }, nums(d.p));
      });
      return {
        base: {
          sessions: int(s.base.sessions), totalMinutes: int(s.base.totalMinutes),
          n: nums(s.base.n), m: nums(s.base.m), s: subjs(s.base.s)
        },
        dev: dev
      };
    }
    function derive(c) {
      var b = c.base;
      var out = {
        v: 2, base: b, dev: c.dev,
        sessions: b.sessions, totalMinutes: b.totalMinutes,
        byDay: Object.assign({}, b.n), minByDay: Object.assign({}, b.m),
        bySubj: subjs(b.s)
      };
      var brk = {};
      Object.keys(c.dev).forEach(function (id) {
        var d = c.dev[id];
        Object.keys(d.h).forEach(function (k) {
          out.byDay[k] = (out.byDay[k] || 0) + d.h[k];
          out.sessions += d.h[k];
        });
        Object.keys(d.m).forEach(function (k) {
          out.minByDay[k] = (out.minByDay[k] || 0) + d.m[k];
          out.totalMinutes += d.m[k];
        });
        Object.keys(d.s).forEach(function (k) {
          var day = out.bySubj[k] || (out.bySubj[k] = {});
          Object.keys(d.s[k]).forEach(function (n) {
            day[n] = (day[n] || 0) + d.s[k][n];
          });
        });
        Object.keys(obj(d.p)).forEach(function (k) {
          brk[k] = (brk[k] || 0) + d.p[k];
        });
      });
      if (Object.keys(brk).length) out.restByDay = brk;
      out.history = Object.assign({}, out.byDay);
      return out;
    }
    /* releve la base pour que le total ne soit jamais sous « old » */
    function floor(c, old) {
      var L = flat(old);
      var d = derive(c);
      var b = c.base;
      [["n", "byDay"], ["m", "minByDay"]].forEach(function (f) {
        Object.keys(L[f[0]]).forEach(function (k) {
          var diff = L[f[0]][k] - (d[f[1]][k] || 0);
          if (diff > 0) b[f[0]][k] = (b[f[0]][k] || 0) + diff;
        });
      });
      Object.keys(L.s).forEach(function (k) {
        Object.keys(L.s[k]).forEach(function (n) {
          var diff = L.s[k][n] - ((d.bySubj[k] || {})[n] || 0);
          if (diff > 0) {
            var day = b.s[k] || (b.s[k] = {});
            day[n] = (day[n] || 0) + diff;
          }
        });
      });
      d = derive(c);
      if (L.sessions > d.sessions) b.sessions += L.sessions - d.sessions;
      if (L.totalMinutes > d.totalMinutes) {
        b.totalMinutes += L.totalMinutes - d.totalMinutes;
      }
      return c;
    }
    /* une ancienne version a pu ajouter des sessions aux champs visibles
       sans toucher a base et dev : ils comptent aussi */
    function open(s) {
      var c = core(s);
      return isV2(s) ? floor(c, s) : c;
    }
    /* n = pomodoros entiers ; 0 : seulement des minutes (focus arrete en
       route, « juste 5 minutes »), sans point de rang */
    function add(s, day, min, sub, n) {
      var c = open(s);
      var id = devId();
      var d = c.dev[id] || (c.dev[id] = { h: {}, m: {}, s: {} });
      if (n) d.h[day] = (d.h[day] || 0) + n;
      d.m[day] = (d.m[day] || 0) + min;
      if (sub) {
        var x = d.s[day] || (d.s[day] = {});
        x[sub] = (x[sub] || 0) + min;
      }
      return derive(c);
    }
    function rest(s, day, min) {
      var c = open(s);
      var id = devId();
      var d = c.dev[id] || (c.dev[id] = { h: {}, m: {}, s: {} });
      if (!d.p) d.p = {};
      d.p[day] = (d.p[day] || 0) + min;
      return derive(c);
    }
    function merge(a, b) {
      var A = isV2(a), B = isV2(b);
      var c;
      if (A && B) {
        var ca = core(a), cb = core(b);
        var dev = {};
        Object.keys(ca.dev).concat(Object.keys(cb.dev)).forEach(function (id) {
          var x = ca.dev[id] || { h: {}, m: {}, s: {} };
          var y = cb.dev[id] || { h: {}, m: {}, s: {} };
          dev[id] = withRest({
            h: maxMap(x.h, y.h), m: maxMap(x.m, y.m), s: maxSubj(x.s, y.s)
          }, maxMap(x.p, y.p));
        });
        c = {
          base: {
            sessions: Math.max(ca.base.sessions, cb.base.sessions),
            totalMinutes: Math.max(ca.base.totalMinutes, cb.base.totalMinutes),
            n: maxMap(ca.base.n, cb.base.n),
            m: maxMap(ca.base.m, cb.base.m),
            s: maxSubj(ca.base.s, cb.base.s)
          },
          dev: dev
        };
      } else {
        c = core(A ? a : B ? b : a);
      }
      floor(c, a);
      floor(c, b);
      return derive(c);
    }
    return { add: add, rest: rest, merge: merge };
  })();
  /* lu par compte.js (fusion des appareils) */
  window.JustDoPomoStats = PS;

  /* Appele par le Pomodoro (pomodoro.js) a la fin de chaque session de
     concentration, ou quand elle est arretee en route : seul endroit qui
     ecrit les statistiques. n : pomodoros entiers (0 ou 1, 1 par defaut) ;
     day : le jour ou la session s'est vraiment finie. */
  window.rangsLogPomo = function (minutes, subj, n, day) {
    var min = Math.max(1, parseInt(minutes, 10) || 0);
    savePomo(PS.add(safeParse(K_POMO, null), dayOr(day), min,
      subj ? String(subj).slice(0, 80) : "", n === undefined ? 1 : n ? 1 : 0));
    updateTopChip();
  };
  /* minutes de pause : gardees a part, ni points ni serie */
  window.rangsLogRest = function (minutes, day) {
    var min = parseInt(minutes, 10) || 0;
    if (min > 0) savePomo(PS.rest(safeParse(K_POMO, null), dayOr(day), min));
  };
  function dayOr(day) {
    return /^\d{4}-\d\d-\d\d$/.test(day || "") ? day : fmtDate(new Date());
  }
  function savePomo(rec) {
    if (typeof store === "object" && store && store.set) {
      store.set(K_POMO, rec); // passe par la synchro Cloud
    } else {
      localStorage.setItem(K_POMO, JSON.stringify(rec));
    }
  }

  /* Appele apres une synchro Cloud (compte.js) */
  window.rangsRefresh = function () {
    updateTopChip();
    var rv = document.getElementById("ranks-view");
    if (rv && !rv.classList.contains("hidden")) renderRanksView();
  };

  /* Lecture seule pour le bilan de la semaine */
  window.rangsInfo = function () {
    var st = computeStats();
    var l = getLang();
    var nx = RANKS[st.rankId + 1] || null;
    return {
      points: st.points, streak: st.streak, mult: st.mult, min: st.rank.min,
      name: l === "en" ? st.rank.en : st.rank.fr, color: st.rank.color,
      quote: l === "en" ? st.rank.dEn : st.rank.dFr,
      next: nx ? { name: l === "en" ? nx.en : nx.fr, min: nx.min } : null,
      art: function () { return art(st.rankId, st.rank.color); }
    };
  };
  window.rangsWeekPoints = basePointsOn;
  window.rangsList = function () {
    var l = getLang();
    return RANKS.map(function (r) {
      return { id: r.id, color: r.color, name: l === "en" ? r.en : r.fr };
    });
  };
  window.rangsStats = function () { return computeStats(); };
  window.rangsArt = art;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountUI);
  } else {
    mountUI();
  }
})();