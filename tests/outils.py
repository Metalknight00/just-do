# Outils communs aux scenarios de test (voir README.md).
import json
import os
import re

J = json.dumps
# dossier du site (au-dessus de tests/)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Adresse du site teste : le serveur local du lanceur (run.py) ou une autre
# adresse donnee dans JUSTDO_URL.
BASE = os.environ.get('JUSTDO_URL', 'http://localhost:8765/')
if not BASE.endswith('/'):
    BASE += '/'
URL = BASE + 'index.html'
# Copie de l'ancienne version 1.3.0 (reprise d'un ancien planning)
OLD_BASE = os.environ.get('JUSTDO_OLD_URL', 'http://127.0.0.1:8767/')
if not OLD_BASE.endswith('/'):
    OLD_BASE += '/'
OLD_URL = OLD_BASE + 'index.html'
# Copie de la version 1.7.0 (mise a jour d'un planning deja au format 2)
V170_URL = os.environ.get('JUSTDO_V170_URL',
                          'http://127.0.0.1:8770/').rstrip('/') + '/index.html'
# Copie de la version 1.9.0 (un seul tableau perso, sans « En nombre »)
V190_URL = os.environ.get('JUSTDO_V190_URL',
                          'http://127.0.0.1:8771/').rstrip('/') + '/index.html'
# Copie de la version 1.10.0 (controles sans chapitres, pas de succes)
V1100_URL = os.environ.get('JUSTDO_V1100_URL',
                           'http://127.0.0.1:8772/').rstrip('/') + '/index.html'
# Copie de la version 1.11.0 (sans cartes de revision)
V1110_URL = os.environ.get('JUSTDO_V1110_URL',
                           'http://127.0.0.1:8773/').rstrip('/') + '/index.html'
# Copie de la version 1.12.0 (emploi du temps : ni PDF, ni bouton unique)
V1120_URL = os.environ.get('JUSTDO_V1120_URL',
                           'http://127.0.0.1:8774/').rstrip('/') + '/index.html'
# Copie de la version 1.13.0 (planning sans idees, pause longue mal comptee)
V1130_URL = os.environ.get('JUSTDO_V1130_URL',
                           'http://127.0.0.1:8775/').rstrip('/') + '/index.html'
# Copie de la version 1.15.0 (planning sans taches importantes du jour)
V1150_URL = os.environ.get('JUSTDO_V1150_URL',
                           'http://127.0.0.1:8776/').rstrip('/') + '/index.html'
# Site publie (test apres publication)
LIVE_URL = os.environ.get('JUSTDO_LIVE_URL',
                          'https://metalknight00.github.io/just-do/index.html')

SB_URL = 'https://eluxmkhubmxrczeqllqd.supabase.co'


def partie(n):
    """Cette partie du fichier est-elle a faire ? run.py lance en meme temps
    les parties d'un test marque « @parties-N ». Lance seul, il fait tout."""
    return os.environ.get('JUSTDO_PARTIE', str(n)) == str(n)


def lire(nom):
    with open(os.path.join(ROOT, nom), encoding='utf-8') as f:
        return f.read()


# Versions annoncees par la fenetre des nouveautes (maj.js), la plus recente
# d'abord : les tests suivent la version du site sans etre modifies.
_MAJ = lire('maj.js')
NOTE_VERSIONS = re.findall(r"^\s*v: '(\d+\.\d+\.\d+)',", _MAJ, re.M)
VERSION = NOTE_VERSIONS[0]
MAX_SHOWN = int(re.search(r'MAX_SHOWN\s*=\s*(\d+)', _MAJ).group(1))
CACHE_NAME = re.search(r"CACHE_NAME\s*=\s*'([^']+)'", lire('sw.js')).group(1)


def vkey(v):
    return tuple(int(x) for x in v.split('.'))


def annonces(vu):
    """Versions montrees a quelqu'un qui a deja vu la version « vu »."""
    return ['v' + v for v in NOTE_VERSIONS if vkey(v) > vkey(vu)][:MAX_SHOWN]


def block_supabase(b):
    """Aucune requete ne part vers un vrai serveur : ni Supabase, ni le
    calendrier des vacances de l'Education nationale."""
    b.call('Network.enable')
    b.call('Network.setBlockedURLs', {'urls': [
        '*supabase.co*', '*data.education.gouv.fr*']})


# Cle publique VAPID de test (87 caracteres, comme une vraie)
VAPID_TEST = 'B' + 'Tst0' * 21 + 'xy'

# Faux Supabase, installe dans la page avant ses scripts : il repond aux
# appels de compte.js et note chaque appel dans sessionStorage.__sb.
# Le scenario se regle dans localStorage.__sbmock (recover, put, del).
MOCK_JS = r"""
(function () {
  var SB = '%s';
  var VAPID_TEST = '%s';
  var realFetch = window.fetch.bind(window);
  var user = { id: 'u-test', email: 'test@example.invalid',
    user_metadata: { pseudo: 'Testeur' } };
  function rec(o) {
    var l = JSON.parse(sessionStorage.getItem('__sb') || '[]');
    l.push(o);
    sessionStorage.setItem('__sb', JSON.stringify(l));
  }
  function sc() { return JSON.parse(localStorage.getItem('__sbmock') || '{}'); }
  function J(status, body) {
    return Promise.resolve(new Response(JSON.stringify(body), {
      status: status, headers: { 'Content-Type': 'application/json' } }));
  }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input.url;
    if (url.indexOf(SB) !== 0) return realFetch(input, init);
    init = init || {};
    var m = (init.method || 'GET').toUpperCase();
    var path = url.slice(SB.length);
    var h = init.headers || {};
    rec({ t: Date.now(), m: m, path: path, body: init.body || null,
      auth: h.Authorization || h.authorization || null });
    var s = sc();
    if (s.down) return Promise.reject(new TypeError('Failed to fetch'));
    // inscription : compte ouvert tout de suite (reglage du vrai serveur)
    if (path === '/auth/v1/signup')
      return J(200, { access_token: 'AT1', refresh_token: 'RT1', user: user });
    if (path.indexOf('/auth/v1/token?grant_type=password') === 0)
      return J(200, { access_token: 'AT1', refresh_token: 'RT1', user: user });
    if (path.indexOf('/auth/v1/token?grant_type=refresh_token') === 0)
      return J(200, { access_token: 'AT2', refresh_token: 'RT2', user: user });
    if (path.indexOf('/auth/v1/recover') === 0) {
      if (s.recover === 429) return J(429, { code: 429,
        error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' });
      if (s.recover === 500) return J(500, { code: 500,
        msg: 'Error sending recovery email' });
      return J(200, {});
    }
    if (path === '/auth/v1/user' && m === 'GET') return J(200, user);
    if (path === '/auth/v1/user' && m === 'PUT') {
      if (s.put === 'same') {
        s.put = 'ok';
        localStorage.setItem('__sbmock', JSON.stringify(s));
        return J(422, { code: 422, error_code: 'same_password',
          msg: 'New password should be different from the old password.' });
      }
      return J(200, user);
    }
    // __sbmock.cloud = donnees du Cloud, .slow = attente en ms, .pseudo
    if (path.indexOf('/rest/v1/profiles?id=eq.') === 0) {
      var prof = [{ id: user.id, pseudo: s.pseudo == null ? 'Testeur' : s.pseudo, app_data: s.cloud || {},
        is_premium: false }];
      // version deja connue de l'appareil : le vrai serveur repond []
      var kn = /app_data->>_rev\.neq\.([^)&]+)\)/.exec(decodeURIComponent(path));
      if (kn && s.cloud && s.cloud._rev === kn[1]) prof = [];
      if (s.slow) return new Promise(function (ok) {
        setTimeout(function () { ok(J(200, prof)); }, s.slow); });
      return J(200, prof);
    }
    // envoi : __sbmock.keep = '1' garde la copie envoyee dans le faux Cloud
    if (path.indexOf('/rest/v1/profiles?on_conflict=id') === 0) {
      if (s.keep) {
        s.cloud = JSON.parse(init.body || '{}').app_data;
        localStorage.setItem('__sbmock', JSON.stringify(s));
      }
      return Promise.resolve(new Response(null, { status: 201 }));
    }
    if (path === '/rest/v1/rpc/delete_my_account') {
      if (s.del === 500) return J(500, { message: 'erreur de test' });
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    // Classement (classement.js) : liste dans localStorage.__board,
    // __sbmock.owner = compte Owner, __sbmock.post = 400 / 409
    if (path.indexOf('/rest/v1/lb_owners') === 0)
      return J(200, s.owner ? [{ user_id: user.id }] : []);
    if (path === '/rest/v1/rpc/lb_flagged') return J(200, s.flagged || []);
    if (path === '/rest/v1/rpc/lb_post') {
      if (s.post === 400) return J(400, { code: '23514', message: 'no_pseudo' });
      if (s.post === 409) return J(409, { code: '23505', message: 'pseudo_reserved' });
      var pb = JSON.parse(init.body || '{}');
      var bd = JSON.parse(localStorage.getItem('__board') || '[]')
        .filter(function (x) { return x.user_id !== user.id; });
      bd.push({ user_id: user.id, pseudo: 'Testeur', rank_id: pb.p_rank,
        points: pb.p_points, streak: pb.p_streak,
        updated_at: new Date().toISOString() });
      localStorage.setItem('__board', JSON.stringify(bd));
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path.indexOf('/rest/v1/leaderboard') === 0) {
      var rows = JSON.parse(localStorage.getItem('__board') || '[]');
      var mid = path.match(/user_id=eq\.([^&]+)/);
      if (m === 'DELETE') {
        var did = mid ? decodeURIComponent(mid[1]) : '';
        localStorage.setItem('__board', JSON.stringify(rows.filter(
          function (x) { return x.user_id !== did; })));
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (mid) rows = rows.filter(function (x) {
        return x.user_id === decodeURIComponent(mid[1]); });
      var gt = path.match(/points=gt\.(\d+)/);
      if (gt) rows = rows.filter(function (x) { return x.points > +gt[1]; });
      rows.sort(function (p, q) { return q.points - p.points; });
      return Promise.resolve(new Response(m === 'HEAD' ? null : JSON.stringify(rows), {
        status: 200, headers: { 'Content-Type': 'application/json',
          'Content-Range': '0-' + Math.max(0, rows.length - 1) + '/' + rows.length } }));
    }
    // Amis (classement.js, onglet Amis) : amis dans localStorage.__friends,
    // codes connus : LNA2RT7K (Lina, avec score), MAX4PQ9Z (Max, sans score)
    // Semaine entre amis (amis.js) : localStorage.__weeks = { 'u-lina': {
    // days, week (sinon celle demandee), since, seen } } ; dernier envoi dans
    // __frweek ; __sbmock.week = 'off' : fonction absente du serveur, weekms :
    // temps de reponse. Journees reussies (journees-amis.sql) : absentes du
    // serveur, sauf __sbmock.wins = 'on' (ou 'down' : en panne) ; celles des
    // amis dans __weeks (wins, null : ne les montre pas), mon reglage dans
    // __winson ('0' : non), les miennes dans __winsmoi
    if (path.indexOf('/rest/v1/rpc/fr_') === 0) {
      var fb = JSON.parse(init.body || '{}');
      var fl = JSON.parse(localStorage.getItem('__friends') || '[]');
      var mycode = localStorage.getItem('__frcode') || 'K7PMQ2XD';
      var known = {
        LNA2RT7K: { user_id: 'u-lina', pseudo: 'Lina', rank_id: 2, points: 1800,
          streak: 12, updated_at: new Date(Date.now() - 7200000).toISOString() },
        MAX4PQ9Z: { user_id: 'u-max', pseudo: 'Max', rank_id: null, points: null,
          streak: null, updated_at: null }
      };
      if (path === '/rest/v1/rpc/fr_code') {
        localStorage.setItem('__frcode', mycode);
        return J(200, mycode);
      }
      if (path === '/rest/v1/rpc/fr_code_new') {
        localStorage.setItem('__frcode', 'W8RT3HQZ');
        return J(200, 'W8RT3HQZ');
      }
      if (path === '/rest/v1/rpc/fr_add') {
        var fc = String(fb.p_code || '');
        if (fc === mycode) return J(400, { code: 'P0001', message: 'own_code' });
        var kf = known[fc];
        if (!kf) return J(400, { code: 'P0001', message: 'code_unknown' });
        if (!fl.some(function (x) { return x.user_id === kf.user_id; }))
          fl.push(Object.assign({ since: new Date().toISOString() }, kf));
        localStorage.setItem('__friends', JSON.stringify(fl));
        return J(200, { user_id: kf.user_id, pseudo: kf.pseudo });
      }
      if (path === '/rest/v1/rpc/fr_remove') {
        localStorage.setItem('__friends', JSON.stringify(fl.filter(
          function (x) { return x.user_id !== fb.p_user; })));
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (path === '/rest/v1/rpc/fr_post') {
        localStorage.setItem('__frme', JSON.stringify(fb));
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      // Motiver (motiver.js) : localStorage.__nudge = { 'u-max': 'off' },
      // sinon « sent » ; __sbmock.nudge = 'off' : fonction absente, 'down' : panne
      if (path === '/rest/v1/rpc/fr_nudge' || path === '/rest/v1/rpc/fr_nudge_on') {
        if (s.nudge === 'off') return J(404, { code: 'PGRST202', message: 'fonction absente' });
        if (s.nudge === 'down') return J(500, { message: 'erreur de test' });
        if (path === '/rest/v1/rpc/fr_nudge_on') {
          if (fb.p_on !== null) localStorage.setItem('__nudgeon', fb.p_on ? '1' : '0');
          return J(200, localStorage.getItem('__nudgeon') !== '0');
        }
        var nu = JSON.parse(localStorage.getItem('__nudge') || '{}');
        return J(200, fb.p_to.filter(function (x) { return nu[x] !== 'gone'; }).map(function (x) {
          return { user_id: x, status: nu[x] || 'sent', kind: nu[x] ? null : 'go' }; }));
      }
      if (path === '/rest/v1/rpc/fr_wins_on' && s.wins === 'on') {
        if (fb.p_on !== null) localStorage.setItem('__winson', fb.p_on ? '1' : '0');
        if (fb.p_on === false) localStorage.removeItem('__winsmoi');
        return J(200, localStorage.getItem('__winson') !== '0');
      }
      if (path.indexOf('/rest/v1/rpc/fr_w') === 0 && s.wins === 'down' && path !== '/rest/v1/rpc/fr_week')
        return J(500, { message: 'erreur de test' });
      var avecW = path === '/rest/v1/rpc/fr_week_wins' && s.wins === 'on';
      if (path === '/rest/v1/rpc/fr_week' || avecW) {
        if (s.week === 'off')
          return J(404, { code: 'PGRST202', message: 'fonction absente' });
        localStorage.setItem('__frweek', JSON.stringify(fb));
        var wk = JSON.parse(localStorage.getItem('__weeks') || '{}');
        var rep = [{ user_id: user.id, pseudo: 'Testeur', is_me: true,
          since: null, seen_at: new Date().toISOString(), streak: null,
          week_start: fb.p_start, days: fb.p_days | (wk.moi || 0) }].concat(fl.map(function (x) {
          var w = wk[x.user_id] || {};
          return { user_id: x.user_id, pseudo: x.pseudo, is_me: false,
            since: w.since || x.since || '2026-01-05T10:00:00Z',
            seen_at: w.seen || x.updated_at,
            streak: x.streak, week_start: w.days == null ? null : (w.week || fb.p_start),
            days: w.days == null ? null : w.days, wins: w.wins === undefined ? 0 : w.wins };
        }));
        if (avecW) {
          var montre = localStorage.getItem('__winson') !== '0';
          if (montre && fb.p_wins != null) localStorage.setItem('__winsmoi', String(fb.p_wins & rep[0].days));
          rep[0].wins = montre ? +(localStorage.getItem('__winsmoi') || 0) : null;
        } else rep.forEach(function (x) { delete x.wins; });
        return new Promise(function (ok) {
          setTimeout(function () { ok(J(200, rep)); }, s.weekms || 0); });
      }
      if (path === '/rest/v1/rpc/fr_list') {
        var fm = JSON.parse(localStorage.getItem('__frme') || 'null');
        var fr = [{ user_id: user.id, pseudo: 'Testeur', is_me: true,
          rank_id: fm ? fm.p_rank : null, points: fm ? fm.p_points : null,
          streak: fm ? fm.p_streak : null, updated_at: fm ? new Date().toISOString() : null }]
          .concat(fl.map(function (x) { return Object.assign({ is_me: false }, x); }));
        fr.sort(function (p, q) {
          return (q.points == null ? -1 : q.points) - (p.points == null ? -1 : p.points); });
        return J(200, fr);
      }
    }
    // Rappels (notif.js) : cle publique du serveur, abonnement et reglages,
    // minuteur, test, liste du planning (__sbmock.push = 'down' : en panne,
    // __sbmock.plan = 'off' : aucun appareil ne veut des rappels du planning)
    if (path.indexOf('/rest/v1/rpc/push_') === 0 && s.push === 'down')
      return J(500, { message: 'erreur de test' });
    if (path === '/rest/v1/rpc/push_vapid_public')
      return J(200, s.vapid || VAPID_TEST);
    if (path === '/rest/v1/rpc/push_setup' || path === '/rest/v1/rpc/push_timer' ||
        path === '/rest/v1/rpc/push_delete')
      return Promise.resolve(new Response(null, { status: 204 }));
    if (path === '/rest/v1/rpc/push_test') return J(200, true);
    // Cartes de revision (cartes-synchro.js) : un compte sans aucune carte.
    // Le vrai echange est teste avec PostgreSQL (t_cartes_synchro.py).
    if (path === '/rest/v1/rpc/fc_synchro')
      return J(200, { heure: Date.now(), rev: 0, suite: false, paquets: [], cartes: [] });
    if (path === '/rest/v1/rpc/push_plan_set')
      return J(200, s.plan === 'off' ? 'off'
        : String(JSON.parse(init.body || '{}').p_events.length));
    return J(404, { msg: 'pas simule : ' + path });
  };
})();
""" % (SB_URL, VAPID_TEST)


def mock_supabase(b):
    block_supabase(b)
    b.call('Page.addScriptToEvaluateOnNewDocument', {'source': MOCK_JS})


def sb_calls(b):
    return b.ev("JSON.parse(sessionStorage.getItem('__sb') || '[]')") or []


def vis(b, sel):
    return b.ev("(function(){var e=document.querySelector(%s);"
                "return !!e && !e.classList.contains('hidden') && "
                "getComputedStyle(e).display!=='none';})()" % J(sel))


def click(b, sel):
    return b.ev("(function(){var e=document.querySelector(%s);"
                "if(!e) return false; e.click(); return true;})()" % J(sel))


def has(b, sel):
    return b.ev("!!document.querySelector(%s)" % J(sel))


def text(b, sel):
    return b.ev("(function(){var e=document.querySelector(%s);"
                "return e ? e.innerText : '';})()" % J(sel)) or ''


def fill(b, sel, value):
    """Remplit un champ comme une saisie (evenements input et change)."""
    return b.ev("(function(){var e=document.querySelector(%s);if(!e) "
                "return false;e.value=%s;e.dispatchEvent(new Event('input',"
                "{bubbles:true}));e.dispatchEvent(new Event('change',"
                "{bubbles:true}));return true;})()" % (J(sel), J(value)))


def regle(b, question=None):
    """« Régler ma semaine » (1.14.0), puis la ligne d'un reglage : heures,
    sport, loisirs, revisions, vacances, ab, cours."""
    click(b, '#plan-view [data-act="rhythm"]')
    b.wait(0.4)
    if question:
        click(b, '#rg-l-' + question)
        b.wait(0.4)


def regle_fini(b):
    """« Terminé », puis retour au planning."""
    click(b, '.rg-acts [data-act="rgDone"]')
    b.wait(0.3)
    click(b, '#plan-view [data-act="back"]')
    b.wait(0.4)


def plan(b):
    """Planning enregistre sur l'appareil."""
    return b.ev("JSON.parse(localStorage.getItem('justdo-discipline-plan')"
                "||'null')")


# Premier lancement guide (depart.js) deja fait : un habitue de l'appli
DEPART_FAIT = ("localStorage.setItem('justdo-depart',JSON.stringify({done:true,goal:null,old:true}));"
               "localStorage.setItem('justdo-voeu-later',String(Date.now()));")
# Fetes de la serie (serie.js) et de la journee reussie (recompense.js) deja
# vues aujourd'hui : elles ont leurs propres tests
FETE_VUE = ("(function(){var d=new Date(),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+"
            "String(d.getDate()).padStart(2,'0');localStorage.setItem('justdo-fete',k);"
            "localStorage.setItem('justdo-jour-fete',k);})();")


def start(b, lang='fr', seen='9.9.9', extra='', url=None, depart=True):
    """Ouvre le site avec une langue choisie, sans pop-up de mise a jour
    (ni premier lancement guide, sauf depart=False)."""
    b.goto(url or URL)
    b.ev("localStorage.setItem('justdo-lang',%s);"
         "localStorage.setItem('justdo-seen-version',%s);%s%s;true"
         % (J(lang), J(seen), (DEPART_FAIT if depart else '') + FETE_VUE,
            extra or '0'))
    b.reload()
    # la puce du rang est posee par un des derniers scripts : tout est pret,
    # meme quand l'ordinateur est occupe
    b.until("!!document.getElementById('rk-chip')", 10)
    b.wait(1.0)


# Avant les scripts de la page : horloge a 15:00 (aujourd'hui) a chaque
# chargement et fausses notifications.
# localStorage.__perm = permission ('default', 'granted', 'denied'),
# __permAnswer = reponse a la demande, __blur = '1' pour une page en
# arriere-plan. Les notifications sont notees dans sessionStorage.__notifs.
HORLOGE = r"""
(function () {
  var RD = Date;
  var n0 = new RD();
  var off = new RD(n0.getFullYear(), n0.getMonth(), n0.getDate(), 15, 0, 0)
    .getTime() - RD.now();
  class FD extends RD {
    constructor(...a) { if (a.length) super(...a); else super(RD.now() + off); }
    static now() { return RD.now() + off; }
  }
  window.Date = FD;
  function rec(kind, title, opt) {
    opt = opt || {};
    var l = JSON.parse(sessionStorage.getItem('__notifs') || '[]');
    l.push({ kind: kind, title: title, body: opt.body || '', tag: opt.tag || '',
      data: opt.data || null,
      actions: (opt.actions || []).map(function (x) { return x.action; }) });
    sessionStorage.setItem('__notifs', JSON.stringify(l));
  }
  function FN(title, opt) { rec('page', title, opt); this.close = function () {}; }
  Object.defineProperty(FN, 'permission', {
    get: function () { return localStorage.getItem('__perm') || 'default'; } });
  FN.requestPermission = function (cb) {
    var a = localStorage.getItem('__permAnswer') || 'denied';
    localStorage.setItem('__perm', a);
    localStorage.setItem('__asked', String(1 + (+localStorage.getItem('__asked') || 0)));
    if (cb) cb(a);
    return Promise.resolve(a);
  };
  window.Notification = FN;
  if (window.ServiceWorkerRegistration) {
    ServiceWorkerRegistration.prototype.showNotification = function (t, o) {
      rec('sw', t, o);
      return Promise.resolve();
    };
  }
  Document.prototype.hasFocus = function () {
    return localStorage.getItem('__blur') !== '1';
  };
  // localStorage.__hidden = '1' : onglet cache
  var hid = function () { return localStorage.getItem('__hidden') === '1'; };
  Object.defineProperty(Document.prototype, 'visibilityState', {
    configurable: true, get: function () { return hid() ? 'hidden' : 'visible'; } });
  Object.defineProperty(Document.prototype, 'hidden', {
    configurable: true, get: hid });
})();
"""


def horloge_le(jour):
    """HORLOGE a une autre date (« 2027-03-01 »), toujours a 15:00."""
    a, m, d = (int(x) for x in jour.split('-'))
    ici = 'new RD(n0.getFullYear(), n0.getMonth(), n0.getDate(), 15, 0, 0)'
    assert HORLOGE.count(ici) == 1
    return HORLOGE.replace(ici, 'new RD(%d, %d, %d, 15, 0, 0)' % (a, m - 1, d))


# A installer apres HORLOGE : avance(b, 300) fait passer 5 minutes d'un coup
# (l'heure avancee reste apres un rechargement de la page).
AVANCE = r"""
(function () {
  var D0 = window.Date;
  var plus = function () { return +(sessionStorage.getItem('__plus') || 0); };
  class D1 extends D0 {
    constructor(...a) { if (a.length) super(...a); else super(D0.now() + plus()); }
    static now() { return D0.now() + plus(); }
  }
  window.Date = D1;
})();
"""


def avance(b, sec):
    b.ev("sessionStorage.setItem('__plus',String(%d+ +(sessionStorage.getItem("
         "'__plus')||0)));true" % round(sec * 1000))


# Faux abonnement aux notifications push (localStorage.__sub), note la cle du
# serveur dans sessionStorage.__subKey. __subfail = '1' : le service de
# notifications du navigateur ne repond pas (certaines versions d'Opera).
ENDPOINT = 'https://fcm.googleapis.com/fcm/send/essai-123'
PUSH_ABO = r"""
(function () {
  var sub = null;
  function mk() {
    return { endpoint: '%s',
      toJSON: function () { return { endpoint: this.endpoint,
        keys: { p256dh: 'BP' + new Array(86).join('k'), auth: 'abcdefghijklmnopqrstuv' } }; },
      unsubscribe: function () { localStorage.removeItem('__sub'); sub = null;
        return Promise.resolve(true); } };
  }
  if (!window.PushManager) return;
  PushManager.prototype.subscribe = function (o) {
    if (localStorage.getItem('__subfail') === '1') return Promise.reject(
      new DOMException('Registration failed - push service error', 'AbortError'));
    var k = new Uint8Array(o.applicationServerKey), s = '';
    for (var i = 0; i < k.length; i++) s += String.fromCharCode(k[i]);
    sessionStorage.setItem('__subKey', btoa(s));
    localStorage.setItem('__sub', '1');
    sub = mk();
    return Promise.resolve(sub);
  };
  PushManager.prototype.getSubscription = function () {
    if (!sub && localStorage.getItem('__sub')) sub = mk();
    return Promise.resolve(sub);
  };
})();
""" % ENDPOINT
