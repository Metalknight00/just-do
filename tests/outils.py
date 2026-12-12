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
# Site publie (test apres publication)
LIVE_URL = os.environ.get('JUSTDO_LIVE_URL',
                          'https://metalknight00.github.io/just-do/index.html')

SB_URL = 'https://eluxmkhubmxrczeqllqd.supabase.co'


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
    """Aucune requete ne part vers un vrai serveur Supabase."""
    b.call('Network.enable')
    b.call('Network.setBlockedURLs', {'urls': ['*supabase.co*']})


# Faux Supabase, installe dans la page avant ses scripts : il repond aux
# appels de compte.js et note chaque appel dans sessionStorage.__sb.
# Le scenario se regle dans localStorage.__sbmock (recover, put, del).
MOCK_JS = r"""
(function () {
  var SB = '%s';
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
    if (path.indexOf('/rest/v1/profiles?id=eq.') === 0)
      return J(200, [{ id: user.id, pseudo: 'Testeur', app_data: {},
        is_premium: false }]);
    if (path.indexOf('/rest/v1/profiles?on_conflict=id') === 0)
      return J(201, [{ id: user.id, pseudo: 'Testeur', is_premium: false }]);
    if (path === '/rest/v1/rpc/delete_my_account') {
      if (s.del === 500) return J(500, { message: 'erreur de test' });
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return J(404, { msg: 'pas simule : ' + path });
  };
})();
""" % SB_URL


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


def plan(b):
    """Planning enregistre sur l'appareil."""
    return b.ev("JSON.parse(localStorage.getItem('justdo-discipline-plan')"
                "||'null')")


def start(b, lang='fr', seen='9.9.9', extra='', url=None):
    """Ouvre le site avec une langue choisie, sans pop-up de mise a jour."""
    b.goto(url or URL)
    b.ev("localStorage.setItem('justdo-lang',%s);"
         "localStorage.setItem('justdo-seen-version',%s);%s;true"
         % (J(lang), J(seen), extra or '0'))
    b.reload()
    b.wait(1.0)
