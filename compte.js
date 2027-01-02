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
  /* { rev, hash, at } : version du Cloud et empreinte du local au dernier
     echange, date de la derniere lecture complete. Permet de ne rien
     telecharger quand rien n'a bouge. */
  var K_META = 'justdo-sync-meta';

  var SYNC_KEYS = [
    'justdo-data',
    'justdo-data-deleted',
    'justdo-cfg',
    'justdo-start',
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
    'justdo-succes',
    'justdo-jours'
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
      cloudSub: 'Gratuit : ta progression te suit entre ton PC et ton ' +
        'téléphone, et tu partages un objectif avec tes amis.',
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
        'restaurer sur un autre appareil. Tes cartes de révision n\'y ' +
        'sont pas : pour elles, va dans Paramètres > Sauvegarde.',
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
      errCartes: 'Rien n\'a été importé : ce fichier contient des cartes ' +
        'de révision. Importe-le dans Paramètres > Sauvegarde pour tout ' +
        'retrouver.',
      needConfirm: 'Compte créé ! Ouvre le lien de confirmation reçu ' +
        'par e-mail, puis connecte-toi ici.',
      errConfirm: 'Adresse e-mail pas encore confirmée : ouvre le lien ' +
        'reçu par e-mail, puis réessaie.',
      newServer: 'Just do a changé de serveur Cloud : crée un nouveau ' +
        'compte ici. Tes données de cet appareil sont gardées et seront ' +
        'envoyées sur ton nouveau compte.',
      okConfirmed: 'Adresse e-mail confirmée : tu es connecté !',
      errLink: 'Ce lien est invalide ou a expiré. Redemande un e-mail ' +
        'avec « Mot de passe oublié ? », ou connecte-toi.',
      forgotLink: 'Mot de passe oublié ?',
      resetSub: "Indique l'adresse e-mail de ton compte : tu recevras un " +
        'lien pour choisir un nouveau mot de passe.',
      resetBtn: 'Recevoir le lien',
      backLogin: '← Retour à la connexion',
      okReset: 'Si un compte existe avec cette adresse, un e-mail vient ' +
        "de partir. Ouvre le lien qu'il contient (regarde aussi dans " +
        'les indésirables).',
      errResetLimit: "Trop de demandes d'e-mail pour le moment. " +
        'Réessaie dans une heure.',
      errResetSend: "L'e-mail n'a pas pu être envoyé pour le moment. " +
        'Réessaie plus tard.',
      errEmail: 'Indique une adresse e-mail valide.',
      newPassSub: 'Choisis ton nouveau mot de passe (6 caractères ' +
        'minimum).',
      newPassLab: 'Nouveau mot de passe',
      newPass2Lab: 'Confirme le mot de passe',
      newPassBtn: 'Enregistrer le mot de passe',
      errPassShort: 'Le mot de passe doit faire au moins 6 caractères.',
      errPassMatch: 'Les deux mots de passe ne sont pas identiques.',
      errPassSame: "C'est déjà ton mot de passe : choisis-en un autre.",
      okNewPass: 'Mot de passe changé : tu es connecté !',
      delBtn: 'Supprimer mon compte',
      delWarn: 'Ton compte et sa copie dans le cloud seront supprimés ' +
        'définitivement. Les données enregistrées sur cet appareil ' +
        'restent ici. Pour confirmer, tape SUPPRIMER.',
      delWord: 'SUPPRIMER',
      delYes: 'Supprimer définitivement',
      delNo: 'Annuler',
      okDeleted: 'Ton compte a été supprimé. Tes données restent sur ' +
        'cet appareil.',
      koCartes: 'Ton compte a été supprimé, mais tes cartes de révision ' +
        'n\'ont pas encore pu en être sorties. Relance l\'app : elle ' +
        'réessaiera toute seule.'
    },
    en: {
      btnAcc: 'Account',
      dlgTitle: 'My Account',
      tabCloud: 'Cloud Account',
      tabLocal: 'Local Mode',
      cloudSub: 'Free: your progress follows you between your PC and ' +
        'your phone, and you share a goal with your friends.',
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
        'on another device. Your flashcards are not in it: for them, ' +
        'go to Settings > Backup.',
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
      errCartes: 'Nothing was imported: this file contains flashcards. ' +
        'Import it in Settings > Backup to get everything back.',
      needConfirm: 'Account created! Open the confirmation link sent ' +
        'to your email, then log in here.',
      errConfirm: 'Email not confirmed yet: open the link sent to ' +
        'your email, then try again.',
      newServer: 'Just do moved to a new Cloud server: create a new ' +
        'account here. Your data on this device is kept and will be ' +
        'sent to your new account.',
      okConfirmed: 'Email confirmed: you are logged in!',
      errLink: 'This link is invalid or has expired. Request a new ' +
        'email with “Forgot your password?”, or log in.',
      forgotLink: 'Forgot your password?',
      resetSub: "Enter your account's email address: you will receive " +
        'a link to choose a new password.',
      resetBtn: 'Send me the link',
      backLogin: '← Back to log in',
      okReset: 'If an account exists for this address, an email is on ' +
        'its way. Open the link inside (check your spam folder too).',
      errResetLimit: 'Too many email requests right now. Try again in ' +
        'an hour.',
      errResetSend: 'The email could not be sent right now. Try again ' +
        'later.',
      errEmail: 'Enter a valid email address.',
      newPassSub: 'Choose your new password (at least 6 characters).',
      newPassLab: 'New password',
      newPass2Lab: 'Confirm the password',
      newPassBtn: 'Save password',
      errPassShort: 'The password must be at least 6 characters.',
      errPassMatch: 'The two passwords do not match.',
      errPassSame: 'That is already your password: pick another one.',
      okNewPass: 'Password changed: you are logged in!',
      delBtn: 'Delete my account',
      delWarn: 'Your account and its cloud copy will be permanently ' +
        'deleted. The data saved on this device stays here. To ' +
        'confirm, type DELETE.',
      delWord: 'DELETE',
      delYes: 'Delete permanently',
      delNo: 'Cancel',
      okDeleted: 'Your account was deleted. Your data stays on this ' +
        'device.',
      koCartes: 'Your account was deleted, but your flashcards could not ' +
        'be taken out of it yet. Restart the app: it will try again.'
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
  // Retour du lien « mot de passe oublie » : la personne est connectee et
  // doit choisir un nouveau mot de passe. Garde dans sessionStorage pour
  // survivre a un rechargement de la page.
  var K_PWRESET = 'justdo-pw-reset';
  var pwReset = false;
  var delAsk = false;     // confirmation de suppression du compte affichee
  var resetEmail = '';    // adresse reprise du formulaire de connexion

  function setPwReset(on) {
    pwReset = !!on;
    try {
      if (on) sessionStorage.setItem(K_PWRESET, '1');
      else sessionStorage.removeItem(K_PWRESET);
    } catch (e) {}
  }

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

  /* activites de sport changees par l'utilisateur (pas celles par defaut) */
  function customSess(c) {
    var s = isObj(c) && Array.isArray(c.sessions) ? c.sessions : null;
    if (!s) return false;
    return s.map(function (x) { return x && x.id; }).join() !==
      'push,pull,legs,cardio,other';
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

  /* { cle: nombre } : le plus grand de chaque cote */
  function maxMap(a, b) {
    var out = {};
    [a, b].forEach(function (m) {
      if (!isObj(m)) return;
      Object.keys(m).forEach(function (k) {
        var v = Number(m[k]) || 0;
        if (v > (out[k] || 0)) out[k] = v;
      });
    });
    return out;
  }

  /* meme date de modification mais pas le meme contenu : les deux appareils
     doivent garder LE MEME, sinon points et serie different */
  function sameTs(a, b) {
    var va = Number(a.value) || 0, vb = Number(b.value) || 0;
    if (va !== vb) return va > vb ? a : b;
    return stableStr(a) >= stableStr(b) ? a : b;
  }
  function newest(a, b) {
    if (!a || !b) return a || b;
    return tsOf(a) === tsOf(b) ? sameTs(a, b) : tsOf(b) > tsOf(a) ? b : a;
  }
  // Tache du planning trouvee deux fois : > 0 si x (au jour k) remplace o.
  // Meme date de modification : la plus avancee (reportee, puis jour et heure)
  function moved(x, k, o) {
    var d = tsOf(x) - tsOf(o.x) ||
      (Number(x.late) || 0) - (Number(o.x.late) || 0);
    if (d || k === 'someday' || o.k === 'someday') return d;
    if (k !== o.k) return k > o.k ? 1 : -1;
    return (Number(x.start) || 0) - (Number(o.x.start) || 0);
  }
  // Controle : le plus recent. Change avec une version d'avant la v1.11.0
  // (sans « form »), il garde ce qu'elle ne connait pas : oral ou partiel,
  // resultat, et chapitres s'ils sont restes les memes.
  function newerExam(a, b) {
    var n = newest(a, b);
    var o = n === a ? b : a;
    if (!o || n.form !== undefined) return n;
    var out = Object.assign({}, n);
    if (o.form && n.kind === 'exam') out.form = o.form;
    if (o.res) out.res = o.res;
    if (Array.isArray(o.chap) && (o.topic || '') === (n.topic || '')) {
      out.chap = o.chap;
    }
    return out;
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
        var pick = newest(a, b);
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
        if (k === 'justdo-cfg' && isObj(cv) && isObj(lv)) {
          var win = tsOf(cv) > tsOf(lv) ? cv : lv;
          var oth = win === cv ? lv : cv;
          if (!tsOf(cv) && !tsOf(lv) && customSess(cv) && !customSess(lv)) {
            // Reglages d'avant la date de changement (aucune date des deux
            // cotes) : des activites de sport personnalisees l'emportent
            // sur celles par defaut, sinon chaque appareil gardait les siennes.
            win = Object.assign({}, lv, { sessions: cv.sessions,
              ts: Date.now() });
          }
          // Tableaux perso (app.js) : reunis un par un, chacun dans sa
          // version la plus recente. Deux tableaux crees sur deux appareils
          // sont donc gardes tous les deux.
          writeJSON(k, window.JustDoTrackers
            ? window.JustDoTrackers.merge(win, oth,
              { data: mData, back: opts.restore ? cv : null })
            : win);
          return;
        }
        if (isObj(cv) && (!isObj(lv) || tsOf(cv) > tsOf(lv))) {
          writeJSON(k, cv);
        }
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
      // Meme tache des deux cotes : la plus recemment modifiee gagne
      // (cochee, pomodoros faits, texte...). Avant, le local gagnait
      // toujours et les changements de l'autre appareil se perdaient.
      var newer = {};
      [localSnap['justdo-pomo-tasks'], cloudSnap['justdo-pomo-tasks']]
        .forEach(function (arr) {
          (Array.isArray(arr) ? arr : []).forEach(function (x) {
            if (!x || !x.id) return;
            var o = newer[x.id];
            if (!o || tsOf(x) > tsOf(o)) newer[x.id] = x;
          });
        });
      writeJSON('justdo-pomo-tasks',
        mergeById(localSnap['justdo-pomo-tasks'],
          cloudSnap['justdo-pomo-tasks']).map(function (x) {
          return (x && newer[x.id]) || x;
        }).filter(function (x) {
          return !delSet[x.id];
        }));
    }

    /* Pomodoros termines (points des rangs, serie, bilan) : chaque
       appareil a son compte, on additionne sans jamais compter deux fois
       la meme session (JustDoPomoStats, rangs.js). */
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
        // Taches : pour chaque tache, la version modifiee le plus
        // recemment gagne (cochee, barree, titre, jour) ; une tache
        // supprimee apres sa derniere modification ne revient pas. Les
        // taches « plus tard » (someday) comptent comme un jour a part.
        // Avant la v1.8.0, « removed » gardait les taches supprimees ;
        // depuis, elles sont dans « deleted », et « removed » (cles avec
        // un « | ») garde les propositions retirees de la semaine.
        var keysOf = function (m, gen) {
          var out = {};
          Object.keys(isObj(m) ? m : {}).forEach(function (k) {
            if ((k.indexOf('|') >= 0) === gen) out[k] = m[k];
          });
          return out;
        };
        var rem = maxMap(maxMap(lP.deleted, cP.deleted),
          maxMap(keysOf(lP.removed, false), keysOf(cP.removed, false)));
        var best = {};
        var eachTask = function (fn) {
          [plan, other].forEach(function (p) {
            Object.keys(p.agenda || {}).forEach(function (k) {
              (p.agenda[k] || []).forEach(function (x) {
                if (x && x.id) fn(x, k);
              });
            });
            (Array.isArray(p.someday) ? p.someday : []).forEach(function (x) {
              if (x && x.id) fn(x, 'someday');
            });
          });
        };
        // meme date de modification : la tache deja reportee au lendemain
        // (late) ou la seance de revision deja replacee plus tard gagne,
        // sinon elle ferait des allers-retours
        eachTask(function (x, k) {
          var o = best[x.id];
          if (!o || moved(x, k, o) > 0) best[x.id] = { x: x, k: k };
        });
        var ag = {};
        var sd = [];
        eachTask(function (x) {
          var b = best[x.id];
          if (!b || b.used) return;
          b.used = true;
          if ((rem[x.id] || 0) >= tsOf(b.x) && rem[x.id]) return;
          if (b.k === 'someday') sd.push(b.x);
          else (ag[b.k] || (ag[b.k] = [])).push(b.x);
        });
        plan.agenda = ag;
        plan.someday = sd;
        // Controles : pour chacun, la version modifiee le plus recemment
        // gagne ; supprime apres sa derniere modification, il ne revient
        // pas. Une copie sans « exams » (version d'avant la v1.9.0) n'en
        // supprime aucun.
        var exs = {};
        [plan, other].forEach(function (p) {
          (Array.isArray(p.exams) ? p.exams : []).forEach(function (x) {
            if (x && x.id) exs[x.id] = newerExam(exs[x.id], x);
          });
        });
        plan.exams = Object.keys(exs).map(function (id) { return exs[id]; })
          .filter(function (x) { return !(rem[x.id] && rem[x.id] >= tsOf(x)); });
        plan.deleted = rem;
        plan.removed = keysOf(base.removed, true);
        // liste ou planning : choix garde si la copie la plus recente vient
        // d'une version qui ne le connait pas
        if (plan.mode === undefined && other.mode !== undefined) {
          plan.mode = other.mode;
        }
        // Coches des creneaux : le changement le plus recent gagne (un
        // creneau decoche sur un appareil ne se recoche plus tout seul).
        var lTs = isObj(lP.doneTs) ? lP.doneTs : {};
        var cTs = isObj(cP.doneTs) ? cP.doneTs : {};
        var lD = isObj(lP.done) ? lP.done : {};
        var cD = isObj(cP.done) ? cP.done : {};
        var keys = {};
        [lD, cD].forEach(function (m) {
          Object.keys(m).forEach(function (k) {
            Object.keys(isObj(m[k]) ? m[k] : {}).forEach(function (u) {
              keys[k + '|' + u] = [k, u];
            });
          });
        });
        var done = {};
        Object.keys(keys).forEach(function (kk) {
          var k = keys[kk][0], u = keys[kk][1];
          var lv = !!(lD[k] && lD[k][u]), cv = !!(cD[k] && cD[k][u]);
          var lt = Number(lTs[kk]) || 0, ct = Number(cTs[kk]) || 0;
          var v = lt === ct ? (lv || cv) : (lt > ct ? lv : cv);
          if (v) (done[k] || (done[k] = {}))[u] = true;
        });
        plan.done = done;
        plan.doneTs = maxMap(lTs, cTs);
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

    /* Comptes a rebours (rebours.js) : { list, del, at } ; date par date, la
       version la plus recente gagne, et une date supprimee ne revient pas */
    var lC = localSnap['justdo-countdown'];
    var cC = cloudSnap['justdo-countdown'];
    var okC = function (x) { return isObj(x) && Array.isArray(x.list); };
    if (okC(lC) || okC(cC)) {
      var cdDel = maxMap(okC(lC) ? lC.del : null, okC(cC) ? cC.del : null);
      var cd = {};
      [lC, cC].forEach(function (x) {
        (okC(x) ? x.list : []).forEach(function (y) {
          if (isObj(y) && y.id) cd[y.id] = newest(cd[y.id], y);
        });
      });
      writeJSON('justdo-countdown', {
        list: Object.keys(cd).filter(function (id) {
          return !(cdDel[id] && cdDel[id] >= tsOf(cd[id]));
        }).map(function (id) { return cd[id]; }).sort(function (a, b) {
          var x = a.date + '|' + a.id, y = b.date + '|' + b.id;
          return x < y ? -1 : x > y ? 1 : 0;
        }),
        del: cdDel,
        at: Math.max((okC(lC) && Number(lC.at)) || 0, (okC(cC) && Number(cC.at)) || 0)
      });
    }

    /* Focus parfaits (focus.js) : un compteur, on garde le plus grand */
    var lF = Number(localSnap['justdo-focus-parfait']) || 0;
    var cF = Number(cloudSnap['justdo-focus-parfait']) || 0;
    if (cF > lF) writeJSON('justdo-focus-parfait', cF);

    /* Succes (succes.js) : { id: date } ; reunis, avec la premiere date */
    var cS = cloudSnap['justdo-succes'];
    if (isObj(cS)) {
      var mS = Object.assign({}, isObj(localSnap['justdo-succes'])
        ? localSnap['justdo-succes'] : {});
      Object.keys(cS).forEach(function (k) {
        if (typeof cS[k] === 'string' && (!mS[k] || cS[k] < mS[k])) mS[k] = cS[k];
      });
      writeJSON('justdo-succes', mS);
    }

    /* Journees reussies (jours.js) : jour par jour, la plus recente gagne */
    if (window.JustDoJours && isObj(cloudSnap['justdo-jours'])) {
      writeJSON('justdo-jours', window.JustDoJours.merge(localSnap['justdo-jours'],
        cloudSnap['justdo-jours']));
    }

    return stableStr(collectSnapshot()) !== before;
  }

  /* Chaque page relit les donnees fusionnees, sans recharger l'appli */
  function refreshAppUI() {
    if (typeof window.planReload === 'function') window.planReload();
    if (typeof window.pomoReload === 'function') window.pomoReload();
    if (typeof window.rangsRefresh === 'function') window.rangsRefresh();
    if (window.justdoApp && window.justdoApp.reload) window.justdoApp.reload();
    if (window.JustDoRebours) window.JustDoRebours.paint();
    if (window.JustDoSucces) window.JustDoSucces.paint();
    if (window.JustDoRecompense) window.JustDoRecompense.paint();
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

  /* Plus de compte sur cet appareil (deconnexion, session expiree, compte
     supprime) : on oublie la session et l'etat de la synchro, et le serveur
     n'envoie plus ici les rappels du planning de ce compte (notif.js). */
  function forgetSession() {
    session = null;
    syncedOnce = false;
    clearTimeout(pushTimer);
    clearTimeout(gentleT);
    pushTimer = gentleT = null;
    localStorage.removeItem(K_AUTH);
    localStorage.removeItem(K_META);
    if (window.JustDoNotif && window.JustDoNotif.unlink) {
      try { window.JustDoNotif.unlink(); } catch (e) {}
    }
    if (window.JustDoAmis) {
      try { window.JustDoAmis.forget(); } catch (e) {}
    }
  }

  function dropSession() {
    forgetSession();
    lostNotice = true;
    authMode = 'login';
    paintChip();
  }

  /* Mot de passe oublie : Supabase envoie un e-mail avec un lien qui
     ramene sur le site (#access_token=...&type=recovery). Reponse 200
     meme si l'adresse n'a pas de compte (on ne revele rien). */
  function sbRecover(email) {
    var back = window.location.origin + window.location.pathname;
    return fetch(SB_URL + '/auth/v1/recover?redirect_to=' +
      encodeURIComponent(back), {
      method: 'POST',
      headers: {
        'apikey': SB_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email: email })
    }).then(function (r) {
      if (r.ok) return true;
      throw mkErr(r.status === 429 ? 'limit' : 'send', r.status);
    }, function () { throw mkErr('net'); });
  }

  function updatePassword(pass) {
    return authFetch(SB_URL + '/auth/v1/user', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pass })
    }).then(function (r) {
      if (r.ok) return r.json().catch(function () { return {}; });
      return r.json().catch(function () { return {}; }).then(function (d) {
        var code = String(d.error_code || d.code || '');
        var txt = String(d.msg || d.message || d.error_description || '');
        if (code === 'same_password' || /different from the old/i.test(txt)) {
          throw mkErr('same', r.status);
        }
        if (code === 'weak_password' || /password should/i.test(txt)) {
          throw mkErr('weak', r.status);
        }
        throw mkErr(r.status === 401 ? 'expired' : 'srv', r.status);
      });
    }).then(function (user) {
      if (user && user.id && session) {
        session.user = user;
        writeJSON(K_AUTH, session);
      }
      return user;
    });
  }

  /* Supprime le compte connecte et sa copie dans le cloud (fonction
     delete_my_account de supabase/schema.sql). Aucun envoi ne doit
     partir avant : il recreerait la copie. */
  function deleteAccount() {
    clearTimeout(pushTimer);
    clearTimeout(gentleT);
    pushTimer = gentleT = null;
    return authFetch(SB_URL + '/rest/v1/rpc/delete_my_account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    }).then(function (r) {
      if (!r.ok) throw mkErr(r.status === 401 ? 'expired' : 'srv', r.status);
    });
  }

  /* Lit le profil du Cloud. known : version deja connue de cet appareil ;
     si le Cloud a toujours la meme, le serveur repond une liste vide
     (quelques octets au lieu de toutes les donnees) et on renvoie
     undefined. Une copie sans version (envoyee avant la v1.8.0) est
     toujours lue. */
  function fetchProfile(known) {
    if (!session || !session.access_token || !session.user) {
      return Promise.resolve(null);
    }
    var url = SB_URL + '/rest/v1/profiles?id=eq.' +
      encodeURIComponent(session.user.id) + '&select=*' +
      (known ? '&or=(app_data->>_rev.is.null,app_data->>_rev.neq.' +
        encodeURIComponent(known) + ')' : '');
    return authFetch(url, { method: 'GET' }).then(function (r) {
      if (!r.ok) throw mkErr('srv', r.status);
      return r.json();
    }).then(function (rows) {
      if (Array.isArray(rows) && rows[0]) return rows[0];
      return known ? undefined : null;
    });
  }

  /* Empreinte des donnees synchronisees (sans l'etat du minuteur, qui
     change chaque seconde, ni la langue, propre a l'appareil) */
  function hashSnap(snap) {
    var o = {};
    PUSH_KEYS.forEach(function (k) {
      if (snap[k] !== undefined) o[k] = snap[k];
    });
    var str = stableStr(o);
    var h = 5381;
    for (var i = 0; i < str.length; i++) {
      h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    }
    return (h >>> 0).toString(36) + '.' + str.length;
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
    var rev = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    var payload = {
      id: session.user.id,
      email: session.user.email || '',
      pseudo: pseudo,
      app_data: Object.assign({}, snap, { _rev: rev })
    };
    /* return=minimal : le serveur ne renvoie pas toute la copie */
    return authFetch(SB_URL + '/rest/v1/profiles?on_conflict=id', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw mkErr('srv', r.status);
      var m = readJSON(K_META, null) || {};
      writeJSON(K_META, { rev: rev, hash: hash, at: m.at || 0 });
      if (session && session.pseudo !== pseudo) {
        session.pseudo = pseudo;
        writeJSON(K_AUTH, session);
      }
      return true;
    });
  }

  /* Une fenetre ouverte ou un texte en cours de saisie : on ne touche pas
     aux donnees affichees pendant ce temps. */
  function uiBusy() {
    if (document.querySelector('dialog[open]')) return true;
    var a = document.activeElement;
    if (!a || !a.tagName) return false;
    if (a.tagName === 'SELECT' || a.isContentEditable) return true;
    return (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' &&
      !/^(checkbox|radio|button|range|file)$/.test(a.type))) && !!a.value;
  }

  /* Lit le cloud, fusionne, puis envoie si l'appareil a quelque chose de
     plus. Renvoie true si le local a change.
     onMerged(changed) : appele des la fusion, avant l'envoi.
     quick : si le Cloud n'a pas bouge depuis le dernier echange, rien
     n'est telecharge (une fois par jour, on relit tout quand meme).
     gentle : synchro pendant l'utilisation ; si une fenetre est ouverte,
     la fusion attend (nouvel essai 5 s plus tard). */
  var lastSync = 0;
  var gentleT = null;
  function doSync(o) {
    if (!session || !session.access_token) return Promise.resolve(false);
    var changed = false;
    var waiting = false;
    var meta = readJSON(K_META, null) || {};
    var known = o.quick && meta.rev && Date.now() - (meta.at || 0) < 864e5
      ? meta.rev : '';
    lastSync = Date.now();
    return fetchProfile(known).then(function (prof) {
      if (prof && o.gentle && uiBusy()) {
        waiting = true;
        clearTimeout(gentleT);
        gentleT = setTimeout(quickSync, 5000);
        return null;
      }
      var cloud = prof && isObj(prof.app_data) ? prof.app_data : null;
      if (cloud) changed = mergeSnapshot(cloud);
      if (prof && session) {
        session.is_premium = !!prof.is_premium;
        writeJSON(K_AUTH, session);
      }
      if (o.onMerged) o.onMerged(changed);
      /* pendant l'utilisation, la page suit tout de suite : une saisie
         faite juste apres partirait sinon de l'ancienne copie */
      if (changed && o.gentle) refreshAppUI();
      var pName = o.pseudo !== undefined
        ? o.pseudo
        : (prof && prof.pseudo) || session.pseudo ||
          localProf.pseudo || '';
      var hash = hashSnap(collectSnapshot());
      if (prof === undefined && hash === meta.hash) return null;
      /* rien de plus que le Cloud : inutile de renvoyer la meme copie (et
         de faire croire a l'autre appareil qu'il y a du nouveau) */
      if (cloud && cloud._rev && hashSnap(cloud) === hash &&
          (prof.pseudo || '') === pName.trim().slice(0, 40)) {
        writeJSON(K_META, { rev: cloud._rev, hash: hash, at: Date.now() });
        if (session.pseudo !== prof.pseudo) {
          session.pseudo = prof.pseudo;
          writeJSON(K_AUTH, session);
        }
        return null;
      }
      return pushProfile(pName).then(function () {
        if (prof === undefined) return;
        var m = readJSON(K_META, null) || {};
        m.at = Date.now();
        writeJSON(K_META, m);
      });
    }).then(function () {
      if (!waiting) syncedOnce = true;
      if (changed && !o.gentle) refreshAppUI();
      else paintChip();
      return changed;
    }).catch(function (e) {
      if (e && e.code === 'expired') dropSession();
      throw e;
    });
  }
  function syncWithCloud(pseudoOverride, onMerged) {
    return doSync({ pseudo: pseudoOverride, onMerged: onMerged });
  }

  /* ---------- Synchro pendant l'utilisation ----------
     - apres un changement : envoi 1,5 s plus tard, quand la personne a
       fini (schedulePush). Jamais avant la premiere fusion, sinon une copie
       locale incomplete ecraserait le Cloud ;
     - en revenant sur l'appli : on recupere ce que l'autre appareil a
       envoye entre-temps, sans recharger la page ;
     - en la quittant : ce qui attend encore part tout de suite. */
  var pushTimer = null;
  var quickP = null;
  var launched = false;   // premiere synchro terminee (reussie ou non)
  function quickSync() {
    if (!session || !session.access_token || pwReset) {
      return Promise.resolve(false);
    }
    if (quickP) return quickP;
    clearTimeout(gentleT);
    gentleT = null;
    quickP = doSync({ quick: true, gentle: true }).then(function (c) {
      quickP = null;
      return c;
    }, function () {
      quickP = null;
      return false;
    });
    return quickP;
  }
  function schedulePush(delay) {
    if (!session || !session.access_token || !syncedOnce) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(flushPush, delay === undefined ? 1500 : delay);
  }
  function flushPush() {
    if (!pushTimer) return;
    clearTimeout(pushTimer);
    pushTimer = null;
    if (document.visibilityState === 'hidden') {
      /* l'appli se ferme peut-etre : un seul envoi, sans relire le Cloud
         (l'autre appareil garde ses changements et les refusionnera) */
      pushProfile().catch(function (err) {
        if (err && err.code === 'expired') dropSession();
      });
      return;
    }
    if (quickP) { schedulePush(); return; }   // une synchro est en cours
    quickSync();
  }
  function onReturn() {
    if (!launched || document.visibilityState === 'hidden') return;
    if (Date.now() - lastSync < 30000) return;
    quickSync();
  }

  /* Recharge la page apres une synchro qui a change les donnees.
     Ecran de demarrage (le serpent) encore affiche : la page suivante le
     garde tel quel, sans rejouer son entree et au meme angle (index.html),
     on ne voit qu'un seul chargement. Appli deja affichee : la page
     suivante s'ouvre sans ecran de demarrage. */
  function reloadOnce() {
    var v = 'app';
    var b = document.getElementById('boot');
    if (b && !b.classList.contains('out')) {
      v = 'boot';
      try {
        var sp = b.querySelector('.o-spin');
        var a = sp && sp.getAnimations ? sp.getAnimations()[0] : null;
        // debut du tour en cours du serpent (un tour = 3,6 s)
        if (a && typeof a.currentTime === 'number') {
          v += ':' + Math.round(Date.now() - a.currentTime % 3600);
        }
      } catch (e) {}
    }
    try { sessionStorage.setItem(K_RELOAD, v); } catch (e) {}
    // Lancement depuis une notification (./#plan) : on revient a cette page
    var vw = !launched && window.justdoApp && window.justdoApp.opened;
    if (vw && !window.location.hash) {
      try {
        history.replaceState(null, '', window.location.pathname +
          window.location.search + '#' + vw);
      } catch (e) {}
    }
    window.location.reload();
  }

  function justReloaded() {
    try {
      var v = sessionStorage.getItem(K_RELOAD);
      sessionStorage.removeItem(K_RELOAD);
      return !!v;
    } catch (e) { return false; }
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
    dlg.addEventListener('close', function () {
      delAsk = false;
      // Fenetre du nouveau mot de passe fermee sans le changer : la
      // personne reste connectee (le lien l'a identifiee), on synchronise.
      if (pwReset && session && session.access_token) {
        setPwReset(false);
        syncWithCloud().then(function (changed) {
          if (changed) reloadOnce();
        }).catch(function () {});
      }
    });
    document.body.appendChild(dlg);
    return dlg;
  }

  function openDialog() {
    msgState = lostNotice
      ? { type: 'err', text: t('errExpired') }
      : null;
    lostNotice = false;
    delAsk = false;
    if (pwReset) uiTab = 'cloud';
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
    if (isLogged && pwReset) {
      cloudHtml =
        '<div class="acc-box">' +
        '<p class="acc-sub">' + t('newPassSub') + '</p>' +
        '<div class="acc-field">' +
        '<label>' + t('newPassLab') + '</label>' +
        '<input type="password" class="acc-in" id="acc-np1" ' +
        'autocomplete="new-password" placeholder="' + t('passPh') + '">' +
        '</div>' +
        '<div class="acc-field">' +
        '<label>' + t('newPass2Lab') + '</label>' +
        '<input type="password" class="acc-in" id="acc-np2" ' +
        'autocomplete="new-password" placeholder="' + t('passPh') + '">' +
        '</div>' +
        msgHtml +
        '<div class="acc-btn-row">' +
        '<button type="button" class="primary" id="acc-np-save">' +
        t('newPassBtn') + '</button>' +
        '</div>' +
        '</div>';
    } else if (isLogged) {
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
        (delAsk ? '' : msgHtml) +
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
        '</div>' +
        (delAsk
          ? '<div class="acc-box acc-del-box">' +
            '<p class="acc-sub">' + t('delWarn') + '</p>' +
            '<div class="acc-field">' +
            '<input type="text" class="acc-in" id="acc-del-in" ' +
            'autocomplete="off" spellcheck="false" ' +
            'placeholder="' + t('delWord') + '">' +
            '</div>' +
            msgHtml +
            '<div class="acc-btn-row">' +
            '<button type="button" class="ghost" id="acc-del-no">' +
            t('delNo') + '</button>' +
            '<button type="button" class="ghost danger" id="acc-del-yes" ' +
            'disabled>' + t('delYes') + '</button>' +
            '</div>' +
            '</div>'
          : '<div class="acc-del-row">' +
            '<button type="button" class="acc-link danger" id="acc-del">' +
            t('delBtn') + '</button>' +
            '</div>');
    } else if (authMode === 'reset') {
      cloudHtml =
        '<div class="acc-box">' +
        '<p class="acc-sub">' + t('resetSub') + '</p>' +
        '<div class="acc-field">' +
        '<label>' + t('emailLab') + '</label>' +
        '<input type="email" class="acc-in" id="acc-reset-email" ' +
        'autocomplete="email" placeholder="' + t('emailPh') + '" ' +
        'value="' + esc(resetEmail) + '">' +
        '</div>' +
        msgHtml +
        '<div class="acc-btn-row">' +
        '<button type="button" class="primary" id="acc-reset-send">' +
        t('resetBtn') + '</button>' +
        '</div>' +
        '<button type="button" class="acc-link" id="acc-reset-back">' +
        t('backLogin') + '</button>' +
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
        'autocomplete="email" placeholder="' + t('emailPh') + '">' +
        '</div>' +
        '<div class="acc-field">' +
        '<label>' + t('passLab') + '</label>' +
        '<input type="password" class="acc-in" id="acc-pass" ' +
        'autocomplete="' + (authMode === 'signup'
          ? 'new-password' : 'current-password') + '" ' +
        'placeholder="' + t('passPh') + '">' +
        '</div>' +
        msgHtml +
        '<div class="acc-btn-row">' +
        '<button type="button" class="primary" id="acc-submit">' +
        (authMode === 'signup' ? t('signupBtn') : t('loginBtn')) +
        '</button>' +
        '</div>' +
        (authMode === 'login'
          ? '<button type="button" class="acc-link" id="acc-forgot">' +
            t('forgotLink') + '</button>'
          : '') +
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

    var forgot = dlg.querySelector('#acc-forgot');
    if (forgot) {
      forgot.onclick = function () {
        var em = dlg.querySelector('#acc-email');
        if (em && em.value.trim()) resetEmail = em.value.trim();
        authMode = 'reset';
        msgState = null;
        renderDialog();
      };
    }

    var rBack = dlg.querySelector('#acc-reset-back');
    if (rBack) {
      rBack.onclick = function () {
        authMode = 'login';
        msgState = null;
        renderDialog();
      };
    }

    var rSend = dlg.querySelector('#acc-reset-send');
    if (rSend) {
      rSend.onclick = function () {
        if (busy) return;
        var email = (dlg.querySelector('#acc-reset-email').value || '')
          .trim();
        resetEmail = email;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          msgState = { type: 'err', text: t('errEmail') };
          renderDialog();
          return;
        }
        busy = true;
        rSend.disabled = true;
        sbRecover(email).then(function () {
          busy = false;
          msgState = { type: 'ok', text: t('okReset') };
          renderDialog();
        }, function (e) {
          busy = false;
          var c = e && e.code;
          msgState = {
            type: 'err',
            text: c === 'limit' ? t('errResetLimit')
              : c === 'net' ? t('errNet') : t('errResetSend')
          };
          renderDialog();
        });
      };
    }

    var npSave = dlg.querySelector('#acc-np-save');
    if (npSave) {
      npSave.onclick = function () {
        if (busy) return;
        var p1 = dlg.querySelector('#acc-np1').value || '';
        var p2 = dlg.querySelector('#acc-np2').value || '';
        if (p1.length < 6) {
          msgState = { type: 'err', text: t('errPassShort') };
          renderDialog();
          return;
        }
        if (p1 !== p2) {
          msgState = { type: 'err', text: t('errPassMatch') };
          renderDialog();
          return;
        }
        busy = true;
        npSave.disabled = true;
        updatePassword(p1).then(function () {
          busy = false;
          setPwReset(false);
          msgState = { type: 'ok', text: t('okNewPass') };
          renderDialog();
          syncWithCloud().then(function (changed) {
            if (changed) setTimeout(reloadOnce, 1200);
          }).catch(function () {});
        }, function (e) {
          busy = false;
          var c = e && e.code;
          if (c === 'expired') {
            // lien trop ancien : on repart sur une nouvelle demande
            setPwReset(false);
            dropSession();
            lostNotice = false;
            authMode = 'reset';
            msgState = { type: 'err', text: t('errLink') };
          } else {
            msgState = {
              type: 'err',
              text: c === 'same' ? t('errPassSame')
                : c === 'weak' ? t('errPassShort') : errText(e)
            };
          }
          renderDialog();
        });
      };
    }

    var delBtn = dlg.querySelector('#acc-del');
    if (delBtn) {
      delBtn.onclick = function () {
        delAsk = true;
        msgState = null;
        renderDialog();
        var i = dlg.querySelector('#acc-del-in');
        if (i) i.focus();
      };
    }

    var delNo = dlg.querySelector('#acc-del-no');
    if (delNo) {
      delNo.onclick = function () {
        delAsk = false;
        msgState = null;
        renderDialog();
      };
    }

    var delIn = dlg.querySelector('#acc-del-in');
    var delYes = dlg.querySelector('#acc-del-yes');
    if (delIn && delYes) {
      var wordOk = function () {
        return (delIn.value || '').trim().toUpperCase() === t('delWord');
      };
      delIn.oninput = function () { delYes.disabled = !wordOk(); };
      delYes.onclick = function () {
        if (busy || !wordOk()) return;
        busy = true;
        delYes.disabled = true;
        // l'espace de ses cartes de revision, a relever avant la deconnexion
        var C = window.JustDoCartes;
        var esp = C && C.espace();
        deleteAccount().then(function () {
          busy = false;
          delAsk = false;
          forgetSession();
          authMode = 'signup';
          msgState = { type: 'ok', text: t('okDeleted') };
          paintChip();
          renderDialog();
          // elles restent sur l'appareil, sans compte
          if (C) C.rendre(esp).catch(function () { notice('err', 'koCartes'); });
        }, function (e) {
          busy = false;
          msgState = { type: 'err', text: errText(e) };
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
        forgetSession();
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
            // sauvegarde de Parametres : ici, ses cartes seraient perdues
            if (parsed && parsed.app === 'justdo' && parsed.cartes) {
              msgState = { type: 'err', text: t('errCartes') };
              renderDialog();
              return;
            }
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
    /* Lancement avec un compte : l'ecran de demarrage attend la synchro
       (3 s au plus, loader.js). Si le Cloud apporte des changements, la
       page se recharge pendant qu'il est encore la : un seul serpent.
       Avant, l'appli s'affichait, puis le rechargement le faisait revenir. */
    var release = function () {};
    if (session && session.access_token && !already) {
      window.JustDoBootHold = new Promise(function (res) { release = res; });
    }
    /* la fenetre des nouveautes (maj.js) et l'envoi des rappels du planning
       (planning.js) attendent la fin de cette premiere synchro */
    window.JustDoSyncPending = !!(session && session.access_token);
    var finished = function () {
      if (launched) return;
      launched = true;
      window.JustDoSyncPending = false;
      document.dispatchEvent(new CustomEvent('justdo:synced'));
    };
    setTimeout(finished, 15000);
    var link = readLinkHash();
    var linkStep = link && link.access_token
      ? sessionFromLink(link)
      : Promise.resolve(false);
    linkStep.then(function (fromLink) {
      if (fromLink && link.type === 'recovery') {
        setPwReset(true);
      } else if (!link) {
        try {
          pwReset = sessionStorage.getItem(K_PWRESET) === '1';
        } catch (e) {}
      }
      if (link && !fromLink) {
        authMode = 'login';
        notice('err', 'errLink');
      } else if (serverMoved) {
        authMode = 'signup';
        notice('ok', 'newServer');
      }
      if (!session || !session.access_token) {
        setPwReset(false);
        release();
        finished();
        return;
      }
      paintChip();
      // Lien « mot de passe oublie » : d'abord le nouveau mot de passe, la
      // synchro suit (elle peut recharger la page).
      if (pwReset) {
        release();
        finished();
        openDialog();
        return;
      }
      var merged = false;
      doSync({ quick: true, onMerged: function (changed) {
        merged = changed;
        // Rien de nouveau : l'appli s'affiche sans attendre l'envoi
        if (!changed) release();
      } }).then(function (changed) {
        if (changed && !already) {
          reloadOnce();
          return;
        }
        release();
        finished();
        if (fromLink) notice('ok', 'okConfirmed');
      }).catch(function () {
        // Envoi rate apres une fusion qui a change les donnees : on
        // recharge quand meme, pour afficher les donnees fusionnees.
        if (merged && !already) {
          reloadOnce();
          return;
        }
        release();
        finished();
      });
    }).catch(function () { release(); finished(); });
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
    // tout de suite ce qui attend encore ; en y revenant, on recupere ce que
    // l'autre appareil a change.
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushPush();
      else onReturn();
    });
    window.addEventListener('focus', onReturn);
    window.addEventListener('online', function () {
      if (launched) quickSync();
    });
  }

  window.justdoIsPremium = function () {
    return !!(session && session.is_premium);
  };
  window.justdoOpenAccount = openDialog;
  /* pushCloud : utilise par le planning (planning.js) apres chaque
     modification. Le reste, pour le classement (classement.js) et les
     rappels (notif.js) : qui est connecte, et des requetes signees avec
     sa session. */
  window.JustDoAuth = {
    pushCloud: function () { schedulePush(); },
    /* relit le Cloud s'il a change (rappels du planning) */
    refresh: function () { return launched ? quickSync() : Promise.resolve(false); },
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
