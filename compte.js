/* ==========================================================================
   Just do - Comptes Cloud (Supabase) & Sauvegarde Locale (v1.0.3)
   ========================================================================== */
(function () {
  'use strict';

  var SB_URL = 'https://ydkjxejhfwfxqjyxxfey.supabase.co';
  var SB_KEY = 'sb_publishable_RfZupKG9Or_q_rNKnS9Luw_gBqeCxHI';

  var K_AUTH = 'justdo-auth-session';
  var K_LOCAL = 'justdo-local-profile';
  /* { rev, hash } : version du cloud et empreinte du local au dernier
     envoi. Permet de ne rien telecharger quand rien n'a bouge. */
  var K_META = 'justdo-sync-meta';

  var SYNC_KEYS = [
    'justdo-data',
    'justdo-data-log',
    'justdo-cfg',
    'justdo-cats',
    'justdo-custom-trackers',
    'justdo-visits',
    'justdo-voeu',
    'justdo-pomo-settings',
    'justdo-pomo-tasks',
    'justdo-pomo-deleted',
    'justdo-pomo-state',
    'justdo-pomo-stats',
    'justdo-rank-max',
    'justdo-discipline-plan',
    'justdo-serie',
    'justdo-lang',
    'justdo-countdown',
    'justdo-focus-parfait',
    'justdo-succes'
  ];

  var TX = {
    fr: {
      btnAcc: 'Compte',
      dlgTitle: 'Mon Compte',
      tabCloud: 'Compte Cloud',
      tabLocal: 'Mode Local',
      cloudSub: 'Synchronise ta progression entre ton PC et ton ' +
        'téléphone et débloque tes accès Premium.',
      modeSignup: 'Créer un compte',
      modeLogin: 'Se connecter',
      pseudoLab: 'Pseudo',
      pseudoPh: 'Ex : Sisyphus',
      emailLab: 'Adresse e-mail',
      emailPh: 'ton@email.com',
      passLab: 'Mot de passe (6 caractères min.)',
      passPh: '••••••••',
      signupBtn: 'Créer mon compte Cloud',
      loginBtn: 'Me connecter',
      statusLab: 'Statut du compte',
      planStd: 'Standard',
      planPro: 'Premium PRO',
      syncNow: 'Synchroniser maintenant',
      logout: 'Se déconnecter',
      savePseudo: 'Mettre à jour le pseudo',
      localSub: 'Utilise Just do sans e-mail sur cet appareil et ' +
        'sauvegarde tes données dans un fichier.',
      localPseudoLab: 'Pseudo sur cet appareil',
      localSave: 'Enregistrer le pseudo local',
      backupTitle: 'Sauvegarde & Transfert (.json)',
      backupSub: 'Exporte ta progression en un fichier pour la ' +
        'restaurer sur un autre appareil.',
      exportBtn: 'Exporter mes données',
      importBtn: 'Importer une sauvegarde',
      errFields: 'Remplis bien ton e-mail et un mot de passe ' +
        '(6 caractères minimum).',
      errAuth: 'Identifiants incorrects ou compte existant.',
      errNet: 'Impossible de joindre le serveur Cloud.',
      errExpired: 'Ta session a expiré. Reconnecte-toi : tes données ' +
        'sur cet appareil sont intactes.',
      errSrv: 'Le serveur Cloud a refusé la demande. Réessaie plus tard.',
      okSignup: 'Compte créé et synchronisé avec succès !',
      okLogin: 'Connexion réussie, données synchronisées !',
      okSync: 'Synchronisation Cloud terminée.',
      okLocal: 'Profil local enregistré.',
      okImport: 'Sauvegarde importée avec succès !',
      errImport: 'Fichier de sauvegarde invalide.'
    },
    en: {
      btnAcc: 'Account',
      dlgTitle: 'My Account',
      tabCloud: 'Cloud Account',
      tabLocal: 'Local Mode',
      cloudSub: 'Sync your progress across PC and phone and ' +
        'unlock your Premium access.',
      modeSignup: 'Sign up',
      modeLogin: 'Log in',
      pseudoLab: 'Username',
      pseudoPh: 'E.g. Sisyphus',
      emailLab: 'Email address',
      emailPh: 'you@email.com',
      passLab: 'Password (min. 6 chars)',
      passPh: '••••••••',
      signupBtn: 'Create Cloud account',
      loginBtn: 'Log in',
      statusLab: 'Account status',
      planStd: 'Standard',
      planPro: 'Premium PRO',
      syncNow: 'Sync now',
      logout: 'Log out',
      savePseudo: 'Update username',
      localSub: 'Use Just do without email on this device and ' +
        'back up your data to a file.',
      localPseudoLab: 'Username on this device',
      localSave: 'Save local username',
      backupTitle: 'Backup & Transfer (.json)',
      backupSub: 'Export your progress to a file to restore it ' +
        'on another device.',
      exportBtn: 'Export my data',
      importBtn: 'Import a backup',
      errFields: 'Please enter a valid email and password ' +
        '(at least 6 characters).',
      errAuth: 'Invalid credentials or account already exists.',
      errNet: 'Could not reach Cloud server.',
      errExpired: 'Your session expired. Log in again: your data on ' +
        'this device is intact.',
      errSrv: 'The Cloud server rejected the request. Try again later.',
      okSignup: 'Account created and synced!',
      okLogin: 'Logged in and synced!',
      okSync: 'Cloud sync complete.',
      okLocal: 'Local profile saved.',
      okImport: 'Backup imported successfully!',
      errImport: 'Invalid backup file.'
    }
  };

  /* Langue lue une seule fois (choix definitif) */
  var langCache = null;
  function lg() {
    if (langCache === null) {
      var l = localStorage.getItem('justdo-lang');
      if (l === 'fr' || l === 'en') langCache = l;
      return l === 'en' ? 'en' : 'fr';
    }
    return langCache;
  }
  function t(k) { return TX[lg()][k] || TX.fr[k] || k; }

  function readJSON(k, fb) {
    try {
      var r = localStorage.getItem(k);
      return r ? JSON.parse(r) : fb;
    } catch (e) { return fb; }
  }
  function writeJSON(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  var session = readJSON(K_AUTH, null);
  var localProf = readJSON(K_LOCAL, { pseudo: '' });
  var uiTab = 'cloud';
  var authMode = 'signup';
  var msgState = null;
  var busy = false;
  var syncedOnce = false;
  var lostNotice = false;
  var refreshing = null;

  function mkErr(code, status) {
    var e = new Error(code);
    e.code = code;
    if (status) e.status = status;
    return e;
  }

  function errText(e) {
    var c = e && e.code;
    if (c === 'net') return t('errNet');
    if (c === 'expired') return t('errExpired');
    return t('errSrv') + (e && e.status ? ' (' + e.status + ')' : '');
  }

  function collectSnapshot() {
    var snap = {};
    SYNC_KEYS.forEach(function (k) {
      var raw = localStorage.getItem(k);
      if (raw !== null) {
        try { snap[k] = JSON.parse(raw); }
        catch (e) { snap[k] = raw; }
      }
    });
    return snap;
  }

  function mergeById(a, b) {
    var map = {};
    var out = [];
    (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : [])
      .forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        var id = item.id || JSON.stringify(item);
        if (!map[id]) {
          map[id] = true;
          out.push(item);
        }
      });
    return out;
  }

  function asMap(m) {
    return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
  }
  function stamp(m, id) { return Number(m[id]) || 0; }

  /* La meme saisie faite des deux cotes avant de se synchroniser : les deux
     appareils doivent garder LA MEME, sinon points et serie different.
     Sport : toutes les activites ; le reste : la plus grande valeur. */
  function sameEntry(x, y) {
    if (x === undefined) return y;
    if (y === undefined) return x;
    var sx = JSON.stringify(x);
    var sy = JSON.stringify(y);
    if (sx === sy) return x;
    var cats = function (e) { return e && Array.isArray(e.cats) ? e.cats : e && e.cat ? [e.cat] : []; };
    var all = cats(x).concat(cats(y)).filter(function (c, i, l) { return l.indexOf(c) === i; }).sort();
    var vx = Number(x && x.value) || 0;
    var vy = Number(y && y.value) || 0;
    if (all.length > 1) return { value: Math.max(vx, vy), cat: all[0], cats: all };
    return vx !== vy ? (vx > vy ? x : y) : (sx > sy ? x : y);
  }
  /* Reunit deux listes { cle: valeur }. Les journaux la et lb { cle: quand }
     disent qui a corrige ou supprime en dernier : celui-la gagne. L'ordre
     des cles d'ici est garde (sinon la page se rechargeait pour rien). */
  function mergeLogged(a, b, la, lb, pre) {
    var out = {};
    Object.keys(Object.assign({}, a, b)).forEach(function (k) {
      var ta = stamp(la, pre + k);
      var tb = stamp(lb, pre + k);
      var v = ta > tb ? a[k] : tb > ta ? b[k] : sameEntry(a[k], b[k]);
      if (v !== undefined) out[k] = v;
    });
    return out;
  }
  function mergeLogs(la, lb, oldest) {
    var out = {};
    Object.keys(Object.assign({}, la, lb)).forEach(function (id) {
      var t = Math.max(stamp(la, id), stamp(lb, id));
      if (t > oldest) out[id] = t;
    });
    return out;
  }

  /* Activites sportives et tableau perso (justdo-cfg, app.js). Le reglage le
     plus recent decide des noms et des couleurs ; une activite creee sur
     l'autre appareil est gardee, une activite retiree ne revient pas. */
  function mergeCfg(l, c) {
    var ids = function (x) { return x.sessions.map(function (s) { return s.id; }).sort().join(); };
    var fresh = function (x) { return !Number(x.at) && ids(x) === 'cardio,legs,other,pull,push'; };
    var la = Number(l.at) || 0;
    var ca = Number(c.at) || 0;
    var base = ca > la || (ca === la && fresh(l) && !fresh(c)) ? c : l;
    var other = base === c ? l : c;
    var out = Object.assign({}, base);
    var gone = Object.assign({}, asMap(other.gone), asMap(base.gone));
    out.sessions = base.sessions.concat(fresh(other) ? [] : other.sessions.filter(function (s) {
      return s && !base.sessions.some(function (b) { return b.id === s.id; });
    })).filter(function (s) { return s && !gone[s.id]; });
    if (Object.keys(gone).length) out.gone = gone;
    var cdel = Math.max(Number(l.cdel) || 0, Number(c.cdel) || 0);
    if (cdel) out.cdel = cdel;
    var cu = [base.custom, other.custom].filter(function (x) {
      return x && x.name && (Number(x.at) || 0) >= cdel;
    });
    out.custom = cu.length > 1 && (Number(cu[1].at) || 0) > (Number(cu[0].at) || 0)
      ? cu[1] : cu[0] || null;
    return out;
  }

  /* Fusionne le cloud dans le local. Renvoie true si le local a change. */
  function mergeSnapshot(cloudSnap) {
    if (!cloudSnap || typeof cloudSnap !== 'object') return false;
    var before = JSON.stringify(collectSnapshot());
    var localSnap = collectSnapshot();

    var lData = asMap(localSnap['justdo-data']);
    var cData = asMap(cloudSnap['justdo-data']);
    var lLog = asMap(localSnap['justdo-data-log']);
    var cLog = asMap(cloudSnap['justdo-data-log']);
    /* tableau perso supprime : ses anciennes saisies ne reviennent pas */
    var lWipe = stamp(lLog, 'custom|*');
    var cWipe = stamp(cLog, 'custom|*');
    var mData = {};
    Object.keys(Object.assign({}, lData, cData)).forEach(function (tk) {
      var cu = tk === 'custom';
      mData[tk] = mergeLogged(cu && lWipe < cWipe ? {} : asMap(lData[tk]),
        cu && cWipe < lWipe ? {} : asMap(cData[tk]), lLog, cLog, tk + '|');
    });
    writeJSON('justdo-data', mData);
    var mLog = mergeLogs(lLog, cLog, Date.now() - 365 * 864e5);
    if (Object.keys(mLog).length) writeJSON('justdo-data-log', mLog);

    var lG = localSnap['justdo-cfg'];
    var cG = cloudSnap['justdo-cfg'];
    var okG = function (x) { return !!x && typeof x === 'object' && Array.isArray(x.sessions); };
    if (okG(cG)) writeJSON('justdo-cfg', okG(lG) ? mergeCfg(lG, cG) : cG);

    /* justdo-visits vaut { count, last } (app.js) : on garde le plus
       grand compteur et la date la plus recente. L'ancien format
       (tableau de dates) reste gere pour les vieilles sauvegardes. */
    var lV = localSnap['justdo-visits'];
    var cV = cloudSnap['justdo-visits'];
    var isVisObj = function (v) {
      return !!v && typeof v === 'object' && !Array.isArray(v) &&
        typeof v.count === 'number';
    };
    if (isVisObj(lV) || isVisObj(cV)) {
      var la = isVisObj(lV) && typeof lV.last === 'string' ? lV.last : '';
      var lb = isVisObj(cV) && typeof cV.last === 'string' ? cV.last : '';
      writeJSON('justdo-visits', {
        count: Math.max(isVisObj(lV) ? lV.count : 0,
          isVisObj(cV) ? cV.count : 0),
        last: la > lb ? la : lb
      });
    } else if (Array.isArray(lV) || Array.isArray(cV)) {
      var vSet = {};
      (Array.isArray(lV) ? lV : []).concat(Array.isArray(cV) ? cV : [])
        .forEach(function (d) {
          if (typeof d === 'string') vSet[d] = true;
        });
      writeJSON('justdo-visits', Object.keys(vSet).sort());
    }

    var lMax = parseInt(localSnap['justdo-rank-max'], 10) || 0;
    var cMax = parseInt(cloudSnap['justdo-rank-max'], 10) || 0;
    localStorage.setItem('justdo-rank-max', String(Math.max(lMax, cMax)));

    if (cloudSnap['justdo-cats'] || localSnap['justdo-cats']) {
      writeJSON('justdo-cats',
        mergeById(localSnap['justdo-cats'], cloudSnap['justdo-cats']));
    }
    if (cloudSnap['justdo-custom-trackers'] ||
        localSnap['justdo-custom-trackers']) {
      writeJSON('justdo-custom-trackers',
        mergeById(localSnap['justdo-custom-trackers'],
          cloudSnap['justdo-custom-trackers']));
    }
    /* Taches supprimees (pomodoro.js) : on reunit les deux listes,
       puis on retire ces ids de la fusion, sinon elles reviennent. */
    var isMap = function (m) {
      return !!m && typeof m === 'object' && !Array.isArray(m);
    };
    var lDel = isMap(localSnap['justdo-pomo-deleted'])
      ? localSnap['justdo-pomo-deleted'] : {};
    var cDel = isMap(cloudSnap['justdo-pomo-deleted'])
      ? cloudSnap['justdo-pomo-deleted'] : {};
    var pDel = {};
    var oldest = Date.now() - 365 * 864e5;
    Object.keys(cDel).concat(Object.keys(lDel)).forEach(function (id) {
      var t = Math.max(Number(lDel[id]) || 0, Number(cDel[id]) || 0);
      if (t > oldest) pDel[id] = t;
    });
    if (Object.keys(pDel).length ||
        localSnap['justdo-pomo-deleted'] !== undefined) {
      writeJSON('justdo-pomo-deleted', pDel);
    }
    if (cloudSnap['justdo-pomo-tasks'] ||
        localSnap['justdo-pomo-tasks']) {
      writeJSON('justdo-pomo-tasks',
        mergeById(localSnap['justdo-pomo-tasks'],
          cloudSnap['justdo-pomo-tasks']).filter(function (x) {
          return !pDel[String(x.id)];
        }));
    }

    /* Pomodoros : chaque appareil a son compte, on additionne
       (pomodoro.js, JustDoPomoStats). */
    var lPomo = localSnap['justdo-pomo-stats'];
    var cPomo = cloudSnap['justdo-pomo-stats'];
    if ((lPomo || cPomo) && window.JustDoPomoStats) {
      writeJSON('justdo-pomo-stats',
        window.JustDoPomoStats.merge(lPomo || {}, cPomo || {}));
    }

    /* La serie (serie.js) : seul son point de depart est stocke ; s'il
       n'est pas le meme sur les deux appareils, les points different
       (multiplicateur). On garde celui qui part le plus tot. */
    var lSe = localSnap['justdo-serie'];
    var cSe = cloudSnap['justdo-serie'];
    var okSe = function (x) { return !!x && typeof x === 'object' && x.v === 1; };
    var seedStart = function (x) {
      var sd = x && x.seed;
      if (!sd || typeof sd.date !== 'string' || typeof sd.count !== 'number') {
        return Infinity;
      }
      var d = new Date(sd.date + 'T00:00:00').getTime();
      return isNaN(d) ? Infinity : d - (sd.count - 1) * 864e5;
    };
    if (okSe(cSe) || okSe(lSe)) {
      var se1 = okSe(lSe) ? lSe : null;
      var se2 = okSe(cSe) ? cSe : null;
      var keep = !se1 ? se2 : !se2 ? se1
        : (seedStart(se2) < seedStart(se1) ? se2 : se1);
      writeJSON('justdo-serie', {
        v: 1,
        seed: keep.seed || null,
        best: Math.max((se1 && se1.best) || 0, (se2 && se2.best) || 0)
      });
    }

    /* Planning (format 2) : la version la plus recente sert de base,
       puis on reunit les taches et les coches des deux cotes. */
    var lP = localSnap['justdo-discipline-plan'];
    var cP = cloudSnap['justdo-discipline-plan'];
    if (cP && typeof cP === 'object' && cP.version === 2) {
      if (!lP || typeof lP !== 'object' || lP.version !== 2) {
        writeJSON('justdo-discipline-plan', cP);
      } else {
        var base = (cP.updated || 0) > (lP.updated || 0) ? cP : lP;
        var other = base === cP ? lP : cP;
        var plan = JSON.parse(JSON.stringify(base));
        plan.agenda = plan.agenda || {};
        /* taches supprimees des deux cotes (planning.js) */
        var gone = {};
        [lP.deleted, cP.deleted].forEach(function (m) {
          if (!m || typeof m !== 'object') return;
          Object.keys(m).forEach(function (id) {
            gone[id] = Math.max(gone[id] || 0, Number(m[id]) || 0);
          });
        });
        plan.deleted = gone;
        /* ids deja presents n'importe ou dans l'agenda : une tache
           deplacee a une autre date ne revient pas a l'ancienne */
        var seen = {};
        Object.keys(plan.agenda).forEach(function (k) {
          plan.agenda[k] = (plan.agenda[k] || []).filter(function (x) {
            return x && !gone[x.id];
          });
          plan.agenda[k].forEach(function (x) { seen[x.id] = true; });
          if (!plan.agenda[k].length) delete plan.agenda[k];
        });
        Object.keys(other.agenda || {}).forEach(function (k) {
          (other.agenda[k] || []).forEach(function (x) {
            if (x && !seen[x.id] && !gone[x.id]) {
              seen[x.id] = true;
              (plan.agenda[k] || (plan.agenda[k] = [])).push(x);
            }
          });
        });
        /* taches « plus tard » : reunies, sauf celles deja datees */
        var sd = [];
        [base.someday, other.someday].forEach(function (l) {
          (Array.isArray(l) ? l : []).forEach(function (x) {
            if (x && x.id && !seen[x.id] && !gone[x.id]) {
              seen[x.id] = true;
              sd.push(x);
            }
          });
        });
        plan.someday = sd;
        /* examens (examen.js) : reunis ; le resultat note reste */
        var exs = [], exBy = {};
        [base.exams, other.exams].forEach(function (l) {
          (Array.isArray(l) ? l : []).forEach(function (x) {
            if (!x || !x.id || gone[x.id]) return;
            if (!exBy[x.id]) { exBy[x.id] = x; exs.push(x); }
            else if (!exBy[x.id].res && x.res) exBy[x.id].res = x.res;
          });
        });
        plan.exams = exs;
        /* coches : reunies ; une coche retiree en dernier reste retiree */
        plan.done = plan.done || {};
        Object.keys(other.done || {}).concat(Object.keys(plan.done)).forEach(function (k) {
          plan.done[k] = mergeLogged(asMap(plan.done[k]), asMap(asMap(other.done)[k]),
            asMap(base.ticks), asMap(other.ticks), k + '|');
          if (!Object.keys(plan.done[k]).length) delete plan.done[k];
        });
        plan.ticks = mergeLogs(asMap(base.ticks), asMap(other.ticks), 0);
        writeJSON('justdo-discipline-plan', plan);
      }
    }

    /* Le voeu (voeu.js) : { text, at } ; le plus recent gagne */
    var lW = localSnap['justdo-voeu'];
    var cW = cloudSnap['justdo-voeu'];
    var okW = function (w) {
      return !!w && typeof w === 'object' && typeof w.text === 'string' &&
        w.text.trim() !== '';
    };
    if (okW(cW) && (!okW(lW) || (cW.at || 0) > (lW.at || 0))) {
      writeJSON('justdo-voeu', cW);
    }

    /* Comptes a rebours (rebours.js) : { list, at } ; le plus recent gagne */
    var lC = localSnap['justdo-countdown'];
    var cC = cloudSnap['justdo-countdown'];
    if (cC && typeof cC === 'object' && Array.isArray(cC.list) &&
      (!lC || !Array.isArray(lC.list) || (cC.at || 0) > (lC.at || 0))) {
      writeJSON('justdo-countdown', cC);
    }

    /* Focus parfaits (focus.js) : un compteur, on garde le plus grand */
    var lP = Number(localSnap['justdo-focus-parfait']) || 0;
    var cP = Number(cloudSnap['justdo-focus-parfait']) || 0;
    if (cP > lP) writeJSON('justdo-focus-parfait', cP);

    /* Succes (succes.js) : { id: date } ; on reunit, la date la plus ancienne reste */
    var lS = localSnap['justdo-succes'];
    var cS = cloudSnap['justdo-succes'];
    if (cS && typeof cS === 'object' && !Array.isArray(cS)) {
      var mS = Object.assign({}, lS && typeof lS === 'object' ? lS : {});
      Object.keys(cS).forEach(function (k) {
        if (typeof cS[k] === 'string' && (!mS[k] || cS[k] < mS[k])) mS[k] = cS[k];
      });
      writeJSON('justdo-succes', mS);
    }

    return JSON.stringify(collectSnapshot()) !== before;
  }

  function refreshAppUI() {
    if (typeof window.jdReload === 'function') window.jdReload();
    if (typeof window.rangsRefresh === 'function') window.rangsRefresh();
    if (typeof window.planReload === 'function') window.planReload();
    if (typeof window.pomoReload === 'function') window.pomoReload();
    paintChip();
  }

  /* ---------- Reseau : connexion, renouvellement du jeton ---------- */

  function sbAuth(path, body) {
    return fetch(SB_URL + path, {
      method: 'POST',
      headers: {
        'apikey': SB_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().then(function (d) {
        if (!r.ok) throw new Error(d.msg || d.error_description || 'err');
        return d;
      });
    }, function () { throw mkErr('net'); });
  }

  function refreshSession() {
    if (refreshing) return refreshing;
    if (!session || !session.refresh_token) {
      return Promise.reject(mkErr('expired'));
    }
    refreshing = fetch(SB_URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: {
        'apikey': SB_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) {
          var gone = r.status === 400 || r.status === 401 ||
            r.status === 403;
          throw mkErr(gone ? 'expired' : 'srv', r.status);
        }
        session.access_token = d.access_token;
        session.refresh_token = d.refresh_token || session.refresh_token;
        if (d.user) session.user = d.user;
        writeJSON(K_AUTH, session);
        return session;
      });
    }, function () { throw mkErr('net'); })
      .then(function (s) {
        refreshing = null;
        return s;
      }, function (e) {
        refreshing = null;
        throw e;
      });
    return refreshing;
  }

  function authFetch(url, opts) {
    if (!session || !session.access_token) {
      return Promise.reject(mkErr('expired'));
    }
    function go() {
      var o = Object.assign({}, opts);
      o.headers = Object.assign({}, opts.headers || {}, {
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + session.access_token
      });
      return fetch(url, o).catch(function () { throw mkErr('net'); });
    }
    return go().then(function (r) {
      if (r.status !== 401) return r;
      return refreshSession().then(go);
    });
  }

  function dropSession() {
    session = null;
    syncedOnce = false;
    lostNotice = true;
    authMode = 'login';
    localStorage.removeItem(K_AUTH);
    paintChip();
  }

  function fetchProfile() {
    if (!session || !session.access_token || !session.user) {
      return Promise.resolve(null);
    }
    var uid = encodeURIComponent(session.user.id);
    return authFetch(
      SB_URL + '/rest/v1/profiles?id=eq.' + uid + '&select=*',
      { method: 'GET' }
    ).then(function (r) {
      if (!r.ok) throw mkErr('srv', r.status);
      return r.json();
    }).then(function (rows) {
      return Array.isArray(rows) && rows[0] ? rows[0] : null;
    });
  }

  function pushProfile(pseudoOverride) {
    if (!session || !session.access_token || !session.user) {
      return Promise.resolve(null);
    }
    var pseudo = (pseudoOverride !== undefined
      ? pseudoOverride
      : (session.pseudo || localProf.pseudo || '')).trim().slice(0, 40);
    var snap = collectSnapshot();
    var hash = hashSnap(snap);
    var rev = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var appData = Object.assign({}, snap, { _rev: rev });
    var payload = {
      id: session.user.id,
      email: session.user.email || '',
      pseudo: pseudo,
      app_data: appData
    };
    /* return=minimal : le serveur ne renvoie pas toute la ligne
       (moins de trafic sortant, c'est ce que Supabase compte) */
    return authFetch(SB_URL + '/rest/v1/profiles?on_conflict=id', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw mkErr('srv', r.status);
      writeJSON(K_META, { rev: rev, hash: hash });
      if (session && pseudo && session.pseudo !== pseudo) {
        session.pseudo = pseudo;
        writeJSON(K_AUTH, session);
      }
      return true;
    });
  }

  function hashSnap(snap) {
    var str = JSON.stringify(snap);
    var h = 5381;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    }
    return (h >>> 0).toString(36) + '.' + str.length;
  }

  /* Version du cloud seulement (quelques octets au lieu de toutes les
     donnees). undefined si on ne sait pas : on fera une synchro complete. */
  function fetchRev() {
    var uid = encodeURIComponent(session.user.id);
    return authFetch(
      SB_URL + '/rest/v1/profiles?id=eq.' + uid + '&select=rev:app_data->>_rev',
      { method: 'GET' }
    ).then(function (r) {
      if (!r.ok) return undefined;
      return r.json().then(function (rows) {
        return Array.isArray(rows) && rows[0] ? (rows[0].rev || null) : null;
      });
    });
  }

  /* Lit le cloud, fusionne, puis envoie. Renvoie true si le local a change */
  function syncWithCloud(pseudoOverride) {
    if (!session || !session.access_token) return Promise.resolve(false);
    var changed = false;
    return fetchProfile().then(function (prof) {
      if (prof && prof.app_data) {
        changed = mergeSnapshot(prof.app_data);
      }
      if (prof && session) session.is_premium = !!prof.is_premium;
      var pName = pseudoOverride !== undefined
        ? pseudoOverride
        : (prof && prof.pseudo) || session.pseudo ||
          localProf.pseudo || '';
      return pushProfile(pName);
    }).then(function () {
      syncedOnce = true;
      if (changed) refreshAppUI();
      else paintChip();
      return changed;
    }).catch(function (e) {
      if (e && e.code === 'expired') dropSession();
      throw e;
    });
  }

  function runSync(pseudoOverride) {
    if (busy) return;
    busy = true;
    syncWithCloud(pseudoOverride).then(function () {
      busy = false;
      msgState = { type: 'ok', text: t('okSync') };
      paintChip();
      renderDialog();
    }).catch(function (e) {
      busy = false;
      lostNotice = false;
      msgState = { type: 'err', text: errText(e) };
      renderDialog();
    });
  }

  /* ---------- Synchro automatique ----------
     Avant, un pomodoro fini (ou une tache cochee) restait sur
     l'appareil tant que l'app n'etait pas relancee : synchroniser sur
     l'autre appareil ne le recevait donc pas. Maintenant :
     - apres une action (pomodoro, saisie, tache), envoi quelques
       secondes plus tard ;
     - quand on quitte l'app, envoi de ce qui reste ;
     - quand on revient dans l'app, on recupere ce que l'autre appareil
       a envoye. L'ecran se met a jour sur place (refreshAppUI) : avant,
       toute la page se rechargeait, ecran de demarrage compris.
     Chaque fois, on demande d'abord la version du cloud (minuscule) :
     on ne telecharge tout que si elle a change. */
  var autoBusy = null;
  var autoTimer = 0;
  var lastAuto = 0;

  function quickSync() {
    if (!session || !session.access_token || !session.user || busy) {
      return Promise.resolve(false);
    }
    if (autoBusy) return autoBusy;
    lastAuto = Date.now();
    var meta = readJSON(K_META, {}) || {};
    autoBusy = fetchRev().then(function (rev) {
      if (meta.rev && rev === meta.rev) {
        if (hashSnap(collectSnapshot()) === meta.hash) return false;
        return pushProfile().then(function () { return false; });
      }
      return syncWithCloud();
    }).then(function (changed) {
      autoBusy = null;
      syncedOnce = true;
      return changed;
    }, function (e) {
      autoBusy = null;
      if (e && e.code === 'expired') dropSession();
      return false;
    });
    return autoBusy;
  }

  function scheduleSync(ms) {
    if (!session || !session.access_token) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(function () {
      autoTimer = 0;
      quickSync();
    }, ms);
  }

  function onReturn() {
    if (!session || !session.access_token) return;
    if (Date.now() - lastAuto < 30000) return;
    quickSync();
  }

  function bindAutoSync() {
    document.addEventListener('justdo:action', function () { scheduleSync(4000); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        if (autoTimer) { clearTimeout(autoTimer); autoTimer = 0; }
        var meta = readJSON(K_META, {}) || {};
        if (session && session.access_token &&
            hashSnap(collectSnapshot()) !== meta.hash) {
          quickSync();
        }
      } else {
        onReturn();
      }
    });
    window.addEventListener('focus', onReturn);
  }

  /* ---------- Interface ---------- */

  function displayName() {
    if (session && session.pseudo) return session.pseudo;
    if (session && session.user && session.user.email) {
      return session.user.email.split('@')[0];
    }
    if (localProf && localProf.pseudo) return localProf.pseudo;
    return t('btnAcc');
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return {
        '&': '&amp;', '<': '&lt;', '>': '&gt;',
        '"': '&quot;', "'": '&#39;'
      }[c];
    });
  }

  function paintChip() {
    var topbar = document.querySelector('.topbar');
    if (!topbar) return;
    var chip = document.getElementById('acc-chip');
    if (!chip) {
      chip = document.createElement('button');
      chip.id = 'acc-chip';
      chip.type = 'button';
      chip.className = 'acc-chip';
      chip.onclick = openDialog;
      topbar.appendChild(chip);
    }
    var isOnline = !!(session && session.access_token);
    var isPro = !!(session && session.is_premium);
    chip.className = 'acc-chip' + (isOnline ? ' online' : '');
    chip.innerHTML =
      '<svg class="acc-chip-ico" viewBox="0 0 24 24" aria-hidden="true">' +
      '<circle cx="12" cy="8" r="4"/>' +
      '<path d="M4 20c1.8-4 14.2-4 16 0"/>' +
      '</svg>' +
      '<span class="acc-chip-txt">' + esc(displayName()) + '</span>' +
      (isPro ? '<span class="acc-chip-pro">PRO</span>' : '') +
      '<span class="acc-chip-dot"></span>';
  }

  function ensureDialog() {
    var dlg = document.getElementById('acc-dlg');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'acc-dlg';
    dlg.onclick = function (e) { if (e.target === dlg) dlg.close(); };
    document.body.appendChild(dlg);
    return dlg;
  }

  function openDialog() {
    msgState = lostNotice
      ? { type: 'err', text: t('errExpired') }
      : null;
    lostNotice = false;
    var dlg = ensureDialog();
    renderDialog();
    if (!dlg.open) dlg.showModal();
  }

  function renderDialog() {
    var dlg = ensureDialog();
    var isLogged = !!(session && session.access_token && session.user);
    var isPro = !!(session && session.is_premium);
    var pName = displayName();
    var initLetter = (pName.charAt(0) || 'J').toUpperCase();

    var msgHtml = msgState
      ? '<div class="acc-msg ' + msgState.type + '">' +
        esc(msgState.text) + '</div>'
      : '';

    var cloudHtml = '';
    if (isLogged) {
      cloudHtml =
        '<div class="acc-box">' +
        '<div class="acc-prof-head">' +
        '<div class="acc-avatar">' + esc(initLetter) + '</div>' +
        '<div class="acc-prof-info">' +
        '<div class="acc-prof-name">' + esc(pName) + '</div>' +
        '<div class="acc-prof-mail">' +
        esc(session.user.email || '') + '</div>' +
        '</div>' +
        '</div>' +
        '<div class="acc-status-row">' +
        '<span>' + t('statusLab') + '</span>' +
        '<span class="acc-plan' + (isPro ? ' pro' : '') + '">' +
        (isPro ? t('planPro') : t('planStd')) + '</span>' +
        '</div>' +
        '<div class="acc-field">' +
        '<label>' + t('pseudoLab') + '</label>' +
        '<input type="text" class="acc-in" id="acc-up-pseudo" ' +
        'maxlength="40" value="' + esc(session.pseudo || '') + '">' +
        '</div>' +
        msgHtml +
        '<div class="acc-btn-row">' +
        '<button type="button" class="ghost" id="acc-save-p">' +
        t('savePseudo') + '</button>' +
        '<button type="button" class="primary" id="acc-sync">' +
        t('syncNow') + '</button>' +
        '</div>' +
        '<div class="acc-btn-row">' +
        '<button type="button" class="ghost danger" id="acc-out">' +
        t('logout') + '</button>' +
        '</div>' +
        '</div>';
    } else {
      cloudHtml =
        '<div class="acc-box">' +
        '<p class="acc-sub">' + t('cloudSub') + '</p>' +
        '<div class="acc-switch">' +
        '<button type="button" class="' +
        (authMode === 'signup' ? 'on' : '') +
        '" data-amode="signup">' + t('modeSignup') + '</button>' +
        '<button type="button" class="' +
        (authMode === 'login' ? 'on' : '') +
        '" data-amode="login">' + t('modeLogin') + '</button>' +
        '</div>' +
        (authMode === 'signup'
          ? '<div class="acc-field">' +
            '<label>' + t('pseudoLab') + '</label>' +
            '<input type="text" class="acc-in" id="acc-pseudo" ' +
            'maxlength="40" placeholder="' + t('pseudoPh') + '" ' +
            'value="' + esc(localProf.pseudo || '') + '">' +
            '</div>'
          : '') +
        '<div class="acc-field">' +
        '<label>' + t('emailLab') + '</label>' +
        '<input type="email" class="acc-in" id="acc-email" ' +
        'placeholder="' + t('emailPh') + '">' +
        '</div>' +
        '<div class="acc-field">' +
        '<label>' + t('passLab') + '</label>' +
        '<input type="password" class="acc-in" id="acc-pass" ' +
        'placeholder="' + t('passPh') + '">' +
        '</div>' +
        msgHtml +
        '<div class="acc-btn-row">' +
        '<button type="button" class="primary" id="acc-submit">' +
        (authMode === 'signup' ? t('signupBtn') : t('loginBtn')) +
        '</button>' +
        '</div>' +
        '</div>';
    }

    var localHtml =
      '<div class="acc-box">' +
      '<p class="acc-sub">' + t('localSub') + '</p>' +
      '<div class="acc-field">' +
      '<label>' + t('localPseudoLab') + '</label>' +
      '<input type="text" class="acc-in" id="acc-loc-pseudo" ' +
      'maxlength="40" placeholder="' + t('pseudoPh') + '" ' +
      'value="' + esc(localProf.pseudo || '') + '">' +
      '</div>' +
      '<div class="acc-btn-row">' +
      '<button type="button" class="primary" id="acc-loc-save">' +
      t('localSave') + '</button>' +
      '</div>' +
      '</div>' +
      '<div class="acc-box">' +
      '<div class="acc-field"><label>' + t('backupTitle') +
      '</label></div>' +
      '<p class="acc-sub">' + t('backupSub') + '</p>' +
      msgHtml +
      '<div class="acc-btn-row">' +
      '<button type="button" class="ghost" id="acc-exp">' +
      t('exportBtn') + '</button>' +
      '<button type="button" class="ghost" id="acc-imp">' +
      t('importBtn') + '</button>' +
      '<input type="file" id="acc-file" accept=".json" class="hidden">' +
      '</div>' +
      '</div>';

    dlg.innerHTML =
      '<div class="dlg-in">' +
      '<div class="dlg-head">' +
      '<h3>' + t('dlgTitle') + '</h3>' +
      '<button type="button" class="ghost sq" id="acc-x">&times;</button>' +
      '</div>' +
      '<div class="acc-tabs">' +
      '<button type="button" class="' +
      (uiTab === 'cloud' ? 'on' : '') + '" data-atab="cloud">' +
      t('tabCloud') + '</button>' +
      '<button type="button" class="' +
      (uiTab === 'local' ? 'on' : '') + '" data-atab="local">' +
      t('tabLocal') + '</button>' +
      '</div>' +
      (uiTab === 'cloud' ? cloudHtml : localHtml) +
      '</div>';

    bindDialog(dlg);
  }

  function bindDialog(dlg) {
    var xBtn = dlg.querySelector('#acc-x');
    if (xBtn) xBtn.onclick = function () { dlg.close(); };

    dlg.querySelectorAll('[data-atab]').forEach(function (b) {
      b.onclick = function () {
        uiTab = b.dataset.atab;
        msgState = null;
        renderDialog();
      };
    });

    dlg.querySelectorAll('[data-amode]').forEach(function (b) {
      b.onclick = function () {
        authMode = b.dataset.amode;
        msgState = null;
        renderDialog();
      };
    });

    var subBtn = dlg.querySelector('#acc-submit');
    if (subBtn) {
      subBtn.onclick = function () {
        if (busy) return;
        var email = (dlg.querySelector('#acc-email').value || '').trim();
        var pass = dlg.querySelector('#acc-pass').value || '';
        var pInp = dlg.querySelector('#acc-pseudo');
        var pseudo = pInp ? pInp.value.trim().slice(0, 40) : '';
        if (!email || pass.length < 6) {
          msgState = { type: 'err', text: t('errFields') };
          renderDialog();
          return;
        }
        busy = true;
        var path = authMode === 'signup'
          ? '/auth/v1/signup'
          : '/auth/v1/token?grant_type=password';
        var body = authMode === 'signup'
          ? { email: email, password: pass, data: { pseudo: pseudo } }
          : { email: email, password: pass };

        sbAuth(path, body).then(function (res) {
          session = {
            access_token: res.access_token,
            refresh_token: res.refresh_token,
            user: res.user,
            pseudo: pseudo ||
              (res.user && res.user.user_metadata &&
                res.user.user_metadata.pseudo) || '',
            is_premium: false
          };
          writeJSON(K_AUTH, session);
          return syncWithCloud();
        }).then(function () {
          busy = false;
          msgState = {
            type: 'ok',
            text: authMode === 'signup' ? t('okSignup') : t('okLogin')
          };
          renderDialog();
          setTimeout(function () { window.location.reload(); }, 900);
        }).catch(function (e) {
          busy = false;
          lostNotice = false;
          msgState = {
            type: 'err',
            text: e && e.code ? errText(e) : t('errAuth')
          };
          renderDialog();
        });
      };
    }

    var syncBtn = dlg.querySelector('#acc-sync');
    if (syncBtn) {
      syncBtn.onclick = function () { runSync(); };
    }

    var saveP = dlg.querySelector('#acc-save-p');
    if (saveP) {
      saveP.onclick = function () {
        var val = (dlg.querySelector('#acc-up-pseudo').value || '').trim();
        runSync(val);
      };
    }

    var outBtn = dlg.querySelector('#acc-out');
    if (outBtn) {
      outBtn.onclick = function () {
        session = null;
        syncedOnce = false;
        localStorage.removeItem(K_AUTH);
        msgState = null;
        paintChip();
        renderDialog();
      };
    }

    var locSave = dlg.querySelector('#acc-loc-save');
    if (locSave) {
      locSave.onclick = function () {
        var v = (dlg.querySelector('#acc-loc-pseudo').value || '').trim();
        localProf.pseudo = v.slice(0, 40);
        writeJSON(K_LOCAL, localProf);
        msgState = { type: 'ok', text: t('okLocal') };
        paintChip();
        renderDialog();
      };
    }

    var expBtn = dlg.querySelector('#acc-exp');
    if (expBtn) {
      expBtn.onclick = function () {
        var blob = new Blob([JSON.stringify({
          version: '1.0.0',
          exportedAt: new Date().toISOString(),
          pseudo: displayName(),
          data: collectSnapshot()
        }, null, 2)], { type: 'application/json' });
        var a = document.createElement('a');
        var url = URL.createObjectURL(blob);
        a.href = url;
        a.download = 'justdo-backup-' +
          new Date().toISOString().slice(0, 10) + '.json';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      };
    }

    var impBtn = dlg.querySelector('#acc-imp');
    var fileInp = dlg.querySelector('#acc-file');
    if (impBtn && fileInp) {
      impBtn.onclick = function () { fileInp.click(); };
      fileInp.onchange = function () {
        var f = fileInp.files && fileInp.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(reader.result);
            var snap = parsed.data || parsed;
            mergeSnapshot(snap);
            msgState = { type: 'ok', text: t('okImport') };
            renderDialog();
            setTimeout(function () { window.location.reload(); }, 800);
          } catch (e) {
            msgState = { type: 'err', text: t('errImport') };
            renderDialog();
          }
        };
        reader.readAsText(f);
      };
    }
  }

  function init() {
    paintChip();
    if (session && session.access_token) {
      /* la fenetre des nouveautes (maj.js) attend la fin de la synchro */
      window.JustDoSyncPending = true;
      var done = function () { window.JustDoSyncPending = false; };
      setTimeout(done, 15000);
      quickSync().then(done);
    }
    bindAutoSync();
    document.addEventListener('click', function (e) {
      var tEl = e.target && e.target.closest &&
        e.target.closest('#e-save, #e-del, #p-toggle');
      if (tEl && session && session.access_token && syncedOnce) {
        scheduleSync(1500);
      }
    });
  }

  window.justdoIsPremium = function () {
    return !!(session && session.is_premium);
  };
  window.justdoOpenAccount = openDialog;

  /* Pour le classement (classement.js) : qui est connecte, et des
     requetes signees avec sa session */
  window.JustDoAuth = {
    url: SB_URL,
    key: SB_KEY,
    user: function () {
      if (!session || !session.access_token || !session.user) return null;
      return { id: session.user.id, pseudo: session.pseudo || '' };
    },
    fetch: function (url, opts) {
      return authFetch(url, opts || {}).catch(function (e) {
        if (e && e.code === 'expired') dropSession();
        throw e;
      });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();