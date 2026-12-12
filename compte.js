/* ==========================================================================
   Just do - Comptes Cloud (Supabase) & Sauvegarde Locale (v1.1.0)
   ========================================================================== */
(function () {
  'use strict';

  /* Serveur Cloud (Supabase). Les deux valeurs se trouvent dans le
     projet Supabase : Project URL (bouton "Connect") et cle
     "publishable" (Settings > API Keys). Cette cle est faite pour etre
     publique : la securite vient des regles de supabase/schema.sql. */
  var SB_URL = 'https://eluxmkhubmxrczeqllqd.supabase.co';
  var SB_KEY = 'sb_publishable_OljYeUQtKNusIFqoiE9bzA_tgIVpqvO';
  // Serveur de l'auteur d'origine du site : les sessions ouvertes avant
  // l'ajout de l'adresse du serveur dans la session venaient de lui.
  var SB_URL_ORIGIN = 'https://ydkjxejhfwfxqjyxxfey.supabase.co';

  var K_AUTH = 'justdo-auth-session';
  var K_LOCAL = 'justdo-local-profile';
  var K_RELOAD = 'justdo-sync-reload';

  var SYNC_KEYS = [
    'justdo-data',
    'justdo-data-deleted',
    'justdo-cfg',
    'justdo-start',
    'justdo-visits',
    'justdo-pomo-settings',
    'justdo-pomo-tasks',
    'justdo-pomo-deleted',
    'justdo-pomo-state',
    'justdo-pomo-stats',
    'justdo-rank-max',
    'justdo-discipline-plan',
    'justdo-lang'
  ];
  // Cles dont un changement local doit partir vers le Cloud (l'etat du
  // minuteur change toutes les secondes : inutile de l'envoyer a chaque fois)
  var PUSH_KEYS = SYNC_KEYS.filter(function (k) {
    return k !== 'justdo-pomo-state' && k !== 'justdo-lang';
  });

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
      errImport: 'Fichier de sauvegarde invalide.',
      needConfirm: 'Compte créé ! Ouvre le lien de confirmation reçu ' +
        'par e-mail, puis connecte-toi ici.',
      errConfirm: 'Adresse e-mail pas encore confirmée : ouvre le lien ' +
        'reçu par e-mail, puis réessaie.',
      newServer: 'Just do a changé de serveur Cloud : crée un nouveau ' +
        'compte ici. Tes données de cet appareil sont gardées et seront ' +
        'envoyées sur ton nouveau compte.',
      okConfirmed: 'Adresse e-mail confirmée : tu es connecté !',
      errLink: 'Ce lien de confirmation est invalide ou a expiré. ' +
        'Connecte-toi, ou recrée ton compte.'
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
      errImport: 'Invalid backup file.',
      needConfirm: 'Account created! Open the confirmation link sent ' +
        'to your email, then log in here.',
      errConfirm: 'Email not confirmed yet: open the link sent to ' +
        'your email, then try again.',
      newServer: 'Just do moved to a new Cloud server: create a new ' +
        'account here. Your data on this device is kept and will be ' +
        'sent to your new account.',
      okConfirmed: 'Email confirmed: you are logged in!',
      errLink: 'This confirmation link is invalid or has expired. ' +
        'Log in, or create your account again.'
    }
  };

  /* Langue lue une seule fois (changer de langue recharge la page) */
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
  // Session ouverte sur un autre serveur Cloud (par exemple celui de
  // l'auteur d'origine, avant le passage a ton propre serveur) : elle n'est
  // pas valable ici. On l'oublie et on explique qu'il faut creer un compte
  // sur le nouveau serveur ; les donnees de l'appareil ne bougent pas.
  var serverMoved = false;
  if (session && (session.sb || SB_URL_ORIGIN) !== SB_URL) {
    session = null;
    serverMoved = true;
    try { localStorage.removeItem(K_AUTH); } catch (e) {}
  }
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

  function isObj(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }
  function tsOf(v) { return isObj(v) ? (Number(v.ts) || 0) : 0; }

  /* JSON avec les cles triees : deux copies identiques donnent toujours
     le meme texte, quel que soit l'ordre des cles (evite de croire a un
     changement, et donc un rechargement de page, pour rien). */
  function stableStr(v) {
    if (Array.isArray(v)) return '[' + v.map(stableStr).join(',') + ']';
    if (isObj(v)) {
      return '{' + Object.keys(v).sort().map(function (k) {
        return JSON.stringify(k) + ':' + stableStr(v[k]);
      }).join(',') + '}';
    }
    return JSON.stringify(v === undefined ? null : v);
  }

  function union(a, b) {
    var seen = {};
    return Object.keys(a).concat(Object.keys(b)).filter(function (k) {
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    });
  }

  var RE_DAY = /^\d{4}-\d{2}-\d{2}$/;
  var DEL_KEEP_MS = 400 * 86400000;

  /* Fusionne une copie (Cloud ou sauvegarde) dans le local.
     opts.restore : import d'une sauvegarde, ses saisies l'emportent sur
     une suppression locale. Renvoie true si le local a change. */
  function mergeSnapshot(cloudSnap, opts) {
    if (!isObj(cloudSnap)) return false;
    opts = opts || {};
    var localSnap = collectSnapshot();
    var before = stableStr(localSnap);
    var has = function (k) {
      return localSnap[k] !== undefined || cloudSnap[k] !== undefined;
    };

    // 1. Habitudes. Chaque saisie porte l'heure de sa derniere
    //    modification (ts) : la plus recente gagne. Une suppression laisse
    //    une trace datee (justdo-data-deleted) pour ne pas revenir depuis
    //    l'autre appareil. Les anciennes saisies sans ts valent 0.
    var lData = isObj(localSnap['justdo-data']) ? localSnap['justdo-data'] : {};
    var cData = isObj(cloudSnap['justdo-data']) ? cloudSnap['justdo-data'] : {};
    var dels = {};
    [localSnap['justdo-data-deleted'], cloudSnap['justdo-data-deleted']]
      .forEach(function (src) {
        if (!isObj(src)) return;
        Object.keys(src).forEach(function (k) {
          var v = Number(src[k]) || 0;
          if (v > (dels[k] || 0)) dels[k] = v;
        });
      });
    var mData = {};
    union(cData, lData).forEach(function (tk) {
      var l = isObj(lData[tk]) ? lData[tk] : {};
      var c = isObj(cData[tk]) ? cData[tk] : {};
      var out = {};
      union(c, l).forEach(function (d) {
        var a = l[d], b = c[d];
        var pick = a && b ? (tsOf(b) > tsOf(a) ? b : a) : (a || b);
        if (!pick) return;
        var key = tk + '|' + d;
        var del = dels[key] || 0;
        if (del && del >= tsOf(pick)) {
          if (!(opts.restore && b)) return;
          pick = Object.assign({}, b, { ts: Date.now() });
          delete dels[key];
        }
        out[d] = pick;
      });
      mData[tk] = out;
    });
    if (has('justdo-data')) writeJSON('justdo-data', mData);
    var keepDel = {};
    var oldest = Date.now() - DEL_KEEP_MS;
    Object.keys(dels).forEach(function (k) {
      var i = k.indexOf('|');
      var e = mData[k.slice(0, i)];
      if (dels[k] > oldest && !(e && e[k.slice(i + 1)])) keepDel[k] = dels[k];
    });
    if (has('justdo-data-deleted')) writeJSON('justdo-data-deleted', keepDel);

    // 2. Reglages (habitudes, Pomodoro, planning) : la version modifiee
    //    le plus recemment gagne. Sans date des deux cotes, on garde le local.
    ['justdo-cfg', 'justdo-pomo-settings', 'justdo-discipline-plan']
      .forEach(function (k) {
        var lv = localSnap[k], cv = cloudSnap[k];
        // Planning au nouveau format (version 2) : fusionne plus bas. Une
        // ancienne copie (appareil encore en v1.3.0) ne doit pas l'ecraser.
        if (k === 'justdo-discipline-plan' &&
            ((isObj(lv) && lv.version === 2) ||
             (isObj(cv) && cv.version === 2))) return;
        if (isObj(cv) && (!isObj(lv) || tsOf(cv) > tsOf(lv))) writeJSON(k, cv);
      });

    // 3. Debut du suivi : la date la plus ancienne (local, Cloud ou
    //    premiere saisie), sinon la grille masquait l'historique du Cloud.
    var starts = [localSnap['justdo-start'], cloudSnap['justdo-start']]
      .map(function (s) {
        return typeof s === 'string' ? s.replace(/"/g, '') : '';
      });
    Object.keys(mData).forEach(function (tk) {
      Object.keys(mData[tk]).forEach(function (d) { starts.push(d); });
    });
    starts = starts.filter(function (s) { return RE_DAY.test(s); }).sort();
    if (starts.length && starts[0] !== localSnap['justdo-start']) {
      localStorage.setItem('justdo-start', starts[0]);
    }

    // 4. Compteur "Jour X" : { count: jours d'utilisation, last: date }.
    //    Avant, ce bloc attendait une liste et remplacait l'objet par [] :
    //    le compteur revenait a 1 et la page se rechargeait a chaque
    //    lancement. Les anciennes listes du Cloud sont ignorees.
    var lv = isObj(localSnap['justdo-visits']) ? localSnap['justdo-visits'] : {};
    var cv = isObj(cloudSnap['justdo-visits']) ? cloudSnap['justdo-visits'] : {};
    var lc = Number(lv.count) || 0, cc = Number(cv.count) || 0;
    var lLast = typeof lv.last === 'string' ? lv.last : '';
    var cLast = typeof cv.last === 'string' ? cv.last : '';
    if (lc || cc) {
      // Le jour le plus recent d'un cote n'est pas encore compte de l'autre
      writeJSON('justdo-visits', {
        count: Math.max(lc + (cLast > lLast ? 1 : 0),
          cc + (lLast > cLast ? 1 : 0)),
        last: lLast > cLast ? lLast : cLast
      });
    } else if (Array.isArray(localSnap['justdo-visits'])) {
      localStorage.removeItem('justdo-visits');
    }

    if (has('justdo-rank-max')) {
      var lMax = parseInt(localSnap['justdo-rank-max'], 10) || 0;
      var cMax = parseInt(cloudSnap['justdo-rank-max'], 10) || 0;
      localStorage.setItem('justdo-rank-max', String(Math.max(lMax, cMax)));
    }

    // Taches Pomodoro supprimees (sur cet appareil ou un autre) : on
    // reunit les deux listes et on retire ces taches de la fusion, sinon
    // la copie Cloud les faisait revenir a chaque lancement.
    var delSet = {};
    [localSnap['justdo-pomo-deleted'], cloudSnap['justdo-pomo-deleted']]
      .forEach(function (arr) {
        (Array.isArray(arr) ? arr : []).forEach(function (id) {
          if (typeof id === 'string') delSet[id] = true;
        });
      });
    var delIds = Object.keys(delSet);
    if (delIds.length) writeJSON('justdo-pomo-deleted', delIds.slice(-500));

    if (cloudSnap['justdo-pomo-tasks'] ||
        localSnap['justdo-pomo-tasks']) {
      writeJSON('justdo-pomo-tasks',
        mergeById(localSnap['justdo-pomo-tasks'],
          cloudSnap['justdo-pomo-tasks']).filter(function (x) {
          return !delSet[x.id];
        }));
    }

    // Pomodoros termines (points des rangs) : on garde le maximum de
    // chaque jour, pour ne jamais compter deux fois la meme session.
    var lPomo = isObj(localSnap['justdo-pomo-stats'])
      ? localSnap['justdo-pomo-stats'] : {};
    var cPomo = isObj(cloudSnap['justdo-pomo-stats'])
      ? cloudSnap['justdo-pomo-stats'] : {};
    if (lPomo.sessions || cPomo.sessions ||
        lPomo.totalMinutes || cPomo.totalMinutes) {
      var lDays = isObj(lPomo.byDay) ? lPomo.byDay : {};
      var cDays = isObj(cPomo.byDay) ? cPomo.byDay : {};
      var byDay = {};
      var daySum = 0;
      union(cDays, lDays).forEach(function (d) {
        byDay[d] = Math.max(Number(cDays[d]) || 0, Number(lDays[d]) || 0);
        daySum += byDay[d];
      });
      // Minutes de concentration par jour (statistiques) : meme regle
      var lMin = isObj(lPomo.minByDay) ? lPomo.minByDay : {};
      var cMin = isObj(cPomo.minByDay) ? cPomo.minByDay : {};
      var minByDay = {};
      union(cMin, lMin).forEach(function (d) {
        minByDay[d] = Math.max(Number(cMin[d]) || 0, Number(lMin[d]) || 0);
      });
      writeJSON('justdo-pomo-stats', {
        totalMinutes: Math.max(Number(lPomo.totalMinutes) || 0,
          Number(cPomo.totalMinutes) || 0),
        sessions: Math.max(Number(lPomo.sessions) || 0,
          Number(cPomo.sessions) || 0, daySum),
        byDay: byDay,
        minByDay: minByDay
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
        Object.keys(other.agenda || {}).forEach(function (k) {
          var list = plan.agenda[k] || (plan.agenda[k] = []);
          (other.agenda[k] || []).forEach(function (x) {
            if (x && !list.some(function (y) { return y.id === x.id; })) {
              list.push(x);
            }
          });
        });
        plan.done = plan.done || {};
        Object.keys(other.done || {}).forEach(function (k) {
          plan.done[k] = Object.assign({}, other.done[k], plan.done[k]);
        });
        writeJSON('justdo-discipline-plan', plan);
      }
    }

    return stableStr(collectSnapshot()) !== before;
  }

  function refreshAppUI() {
    if (typeof window.rangsRefresh === 'function') window.rangsRefresh();
    if (typeof window.planReload === 'function') window.planReload();
    var pv = document.getElementById('pomo-view');
    if (typeof window.pomoShow === 'function' && pv &&
        !pv.classList.contains('hidden')) {
      window.pomoShow();
    }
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
    var payload = {
      id: session.user.id,
      email: session.user.email || '',
      pseudo: pseudo,
      app_data: collectSnapshot()
    };
    return authFetch(SB_URL + '/rest/v1/profiles?on_conflict=id', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw mkErr('srv', r.status);
      return r.json();
    }).then(function (rows) {
      var row = Array.isArray(rows) && rows[0] ? rows[0] : null;
      if (row && session) {
        session.pseudo = row.pseudo || pseudo;
        session.is_premium = !!row.is_premium;
        writeJSON(K_AUTH, session);
      }
      return row;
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
      var pName = pseudoOverride !== undefined
        ? pseudoOverride
        : (prof && prof.pseudo) || session.pseudo ||
          localProf.pseudo || '';
      return pushProfile(pName);
    }).then(function () {
      syncedOnce = true;
      refreshAppUI();
      return changed;
    }).catch(function (e) {
      if (e && e.code === 'expired') dropSession();
      throw e;
    });
  }

  /* Envoi differe : on attend que l'utilisateur ait fini ses changements
     (1,5 s) avant d'envoyer une seule copie au Cloud. Jamais avant la
     premiere fusion, sinon une copie locale incomplete ecraserait le Cloud. */
  var pushTimer = null;
  function schedulePush(delay) {
    if (!session || !session.access_token || !syncedOnce) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(flushPush, delay === undefined ? 1500 : delay);
  }
  function flushPush() {
    if (!pushTimer) return;
    clearTimeout(pushTimer);
    pushTimer = null;
    pushProfile().catch(function (err) {
      if (err && err.code === 'expired') dropSession();
    });
  }

  function reloadOnce() {
    try { sessionStorage.setItem(K_RELOAD, '1'); } catch (e) {}
    window.location.reload();
  }

  function justReloaded() {
    try {
      var v = sessionStorage.getItem(K_RELOAD);
      sessionStorage.removeItem(K_RELOAD);
      return v === '1';
    } catch (e) { return false; }
  }

  function runSync(pseudoOverride) {
    if (busy) return;
    busy = true;
    syncWithCloud(pseudoOverride).then(function (changed) {
      busy = false;
      msgState = { type: 'ok', text: t('okSync') };
      paintChip();
      renderDialog();
      if (changed) setTimeout(reloadOnce, 900);
    }).catch(function (e) {
      busy = false;
      lostNotice = false;
      msgState = { type: 'err', text: errText(e) };
      renderDialog();
    });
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
          // Si le serveur demande de confirmer l'e-mail, l'inscription ne
          // renvoie pas de jeton : on ne fait pas croire a une connexion.
          if (!res || !res.access_token) throw mkErr('confirm');
          session = {
            access_token: res.access_token,
            refresh_token: res.refresh_token,
            user: res.user,
            pseudo: pseudo ||
              (res.user && res.user.user_metadata &&
                res.user.user_metadata.pseudo) || '',
            is_premium: false,
            sb: SB_URL // serveur sur lequel cette session est valable
          };
          serverMoved = false;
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
          if (e && e.code === 'confirm') {
            authMode = 'login';
            msgState = { type: 'ok', text: t('needConfirm') };
          } else if (e && !e.code && /confirm/i.test(e.message || '')) {
            msgState = { type: 'err', text: t('errConfirm') };
          } else {
            msgState = {
              type: 'err',
              text: e && e.code ? errText(e) : t('errAuth')
            };
          }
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
            var snap = parsed && isObj(parsed.data) ? parsed.data : parsed;
            if (!isObj(snap)) throw new Error('bad');
            // La synchro du rechargement enverra ensuite le tout au Cloud
            mergeSnapshot(snap, { restore: true });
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

  /* Lien recu par e-mail (confirmation d'inscription) : Supabase renvoie
     vers le site avec la session dans l'adresse (#access_token=...), ou
     une erreur (#error=...) si le lien a expire. On la lit, puis on
     l'efface de l'adresse pour ne pas laisser le jeton visible. */
  function readLinkHash() {
    var h = window.location.hash || '';
    if (h.indexOf('access_token=') === -1 && h.indexOf('error') === -1) {
      return null;
    }
    var p = {};
    h.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i <= 0) return;
      try {
        p[decodeURIComponent(kv.slice(0, i))] =
          decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      } catch (e) {}
    });
    if (!p.access_token && !p.error && !p.error_code) return null;
    try {
      history.replaceState(null, '',
        window.location.pathname + window.location.search);
    } catch (e) {}
    return p;
  }

  function sessionFromLink(p) {
    if (!p || !p.access_token || !p.refresh_token) {
      return Promise.resolve(false);
    }
    return fetch(SB_URL + '/auth/v1/user', {
      headers: {
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + p.access_token
      }
    }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (user) {
      if (!user || !user.id) return false;
      var meta = user.user_metadata || {};
      session = {
        access_token: p.access_token,
        refresh_token: p.refresh_token,
        user: user,
        pseudo: meta.pseudo || localProf.pseudo || '',
        is_premium: false,
        sb: SB_URL
      };
      serverMoved = false;
      writeJSON(K_AUTH, session);
      return true;
    }).catch(function () { return false; });
  }

  // Ouvre la fenetre du compte avec un message
  function notice(type, key) {
    openDialog();
    msgState = { type: type, text: t(key) };
    renderDialog();
  }

  function init() {
    paintChip();
    var already = justReloaded();
    var link = readLinkHash();
    var linkStep = link && link.access_token
      ? sessionFromLink(link)
      : Promise.resolve(false);
    linkStep.then(function (fromLink) {
      if (link && !fromLink) {
        authMode = 'login';
        notice('err', 'errLink');
      } else if (serverMoved) {
        authMode = 'signup';
        notice('ok', 'newServer');
      }
      if (!session || !session.access_token) return;
      paintChip();
      syncWithCloud().then(function (changed) {
        if (changed && !already) reloadOnce();
        else if (fromLink) notice('ok', 'okConfirmed');
      }).catch(function () {});
    });
    // Toute donnee synchronisee enregistree par l'appli (saisie, reglage,
    // tache, Pomodoro termine...) part vers le Cloud peu apres. Avant,
    // seuls quelques boutons declenchaient l'envoi : les reglages et les
    // Pomodoros termines restaient sur l'appareil jusqu'au lancement suivant.
    if (typeof store === 'object' && store && store.set) {
      var baseSet = store.set;
      store.set = function (k, v) {
        baseSet.call(store, k, v);
        if (PUSH_KEYS.indexOf(k) !== -1) schedulePush();
      };
    }
    // En quittant l'appli (onglet cache, appli en arriere-plan), on envoie
    // tout de suite ce qui attend encore.
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushPush();
    });
  }

  window.justdoIsPremium = function () {
    return !!(session && session.is_premium);
  };
  window.justdoOpenAccount = openDialog;
  // Utilise par le planning (planning.js) apres chaque modification
  window.JustDoAuth = { pushCloud: function () { schedulePush(); } };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
