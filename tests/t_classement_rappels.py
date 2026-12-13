# Classement et rappels push (v1.6.0), avec un faux serveur Supabase
# (outils.MOCK_JS) et de faux abonnements push : rien ne part vers le vrai
# serveur, rien ne s'affiche vraiment.
import base64
import json
import sys
from cdp import Browser, Report
from outils import (URL, J, SB_URL, VAPID_TEST, mock_supabase, sb_calls,
                    click, has, text, start)

SESSION = {'access_token': 'AT1', 'refresh_token': 'RT1',
           'user': {'id': 'u-test', 'email': 'test@example.invalid'},
           'pseudo': 'Testeur', 'is_premium': False, 'sb': SB_URL}
BOARD = [
    {'user_id': 'u-a', 'pseudo': 'Alpha', 'rank_id': 4, 'points': 5200,
     'streak': 30, 'updated_at': '2026-12-12T10:00:00Z'},
    {'user_id': 'u-b', 'pseudo': 'Bravo', 'rank_id': 2, 'points': 900,
     'streak': 4, 'updated_at': '2026-12-12T11:00:00Z'},
]

# Faux abonnement push et permission accordee (avant les scripts de la page)
PUSH = r"""
(function () {
  var sub = null;
  function mk() {
    return { endpoint: 'https://fcm.googleapis.com/fcm/send/essai-123',
      toJSON: function () { return { endpoint: this.endpoint,
        keys: { p256dh: 'BP' + new Array(86).join('k'), auth: 'abcdefghijklmnopqrstuv' } }; },
      unsubscribe: function () { localStorage.removeItem('__sub'); sub = null;
        return Promise.resolve(true); } };
  }
  if (window.PushManager) {
    PushManager.prototype.subscribe = function (o) {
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
  }
  Object.defineProperty(Notification, 'permission', { configurable: true,
    get: function () { return localStorage.getItem('__perm') || 'default'; } });
  Notification.requestPermission = function () {
    localStorage.setItem('__perm', 'granted');
    return Promise.resolve('granted');
  };
})();
"""

r = Report()
b = Browser(1280, 900)


def calls(path):
    return [c for c in sb_calls(b) if c['path'].startswith(path)]


def names():
    return b.ev("[...document.querySelectorAll('#board-view .lb-list .lb-name')]"
                ".map(function(e){return e.textContent;})")


try:
    mock_supabase(b)
    b.call('Page.addScriptToEvaluateOnNewDocument', {'source': PUSH})
    start(b, extra="localStorage.setItem('justdo-auth-session',%s);"
          "localStorage.setItem('__board',%s);"
          "localStorage.setItem('__sbmock',%s)"
          % (J(J(SESSION)), J(J(BOARD)), J(J({'owner': True}))))
    b.wait(0.8)

    print('[Classement]')
    b.ev("setView('board');true")
    ok = b.until("!!document.querySelector('#board-view .lb-list')", 8)
    r.check('classement charge', ok)
    r.check('du plus de points au moins', names() == ['Alpha', 'Bravo'], names())
    r.check('nombre de joueurs', '2' in text(b, '#board-view .lb-count'),
            text(b, '#board-view .lb-count'))
    lb = calls('/rest/v1/leaderboard')
    r.check('lecture des seules colonnes publiques', lb and
            'select=user_id,pseudo,rank_id,points,streak,updated_at' in lb[0]['path'],
            lb and lb[0]['path'])
    b.shot('cr-01-classement')

    click(b, '#board-view [data-lb="post"]')
    b.wait(0.5)
    r.check('fenetre de publication', has(b, 'dialog[open] [data-go]'))
    r.check('publie avec le pseudo du compte', 'Testeur' in text(b, 'dialog[open]'))
    click(b, 'dialog[open] [data-go]')
    ok = b.until("!!document.querySelector('#board-view .lb-row.me')", 8)
    r.check('ma ligne apparait', ok)
    post = calls('/rest/v1/rpc/lb_post')
    r.check('envoi par lb_post, avec la session', post and
            post[-1]['auth'] == 'Bearer AT1', post and post[-1]['auth'])
    body = json.loads(post[-1]['body']) if post else {}
    r.check('envoi : rang, points, serie, doutes (le serveur prend le pseudo)',
            sorted(body) == ['p_doubts', 'p_points', 'p_rank', 'p_streak'], body)
    r.check('badge Owner sur ma ligne',
            text(b, '#board-view .lb-row.me .lb-owner').lower() == 'owner',
            text(b, '#board-view .lb-row.me'))
    r.check('pas de badge Owner pour les autres', not has(
        b, '#board-view .lb-row:not(.me) .lb-owner'))
    b.shot('cr-02-publie')

    click(b, '#board-view [data-lb="remove"]')
    b.wait(0.5)
    click(b, 'dialog[open] [data-go]')
    ok = b.until("!document.querySelector('#board-view .lb-row.me')", 8)
    r.check('retirer ma ligne', ok)
    dels = [c for c in sb_calls(b) if c['m'] == 'DELETE']
    r.check('retrait : seulement ma ligne', dels and
            dels[-1]['path'].endswith('user_id=eq.u-test'), dels and dels[-1]['path'])

    b.ev("localStorage.setItem('__sbmock', JSON.stringify({owner: true, post: 409}));true")
    click(b, '#board-view [data-lb="post"]')
    b.wait(0.5)
    click(b, 'dialog[open] [data-go]')
    b.until("(function(){var e=document.querySelector('dialog[open] .lb-err');"
            "return !!e && !e.hidden;})()", 6)
    r.check('pseudo reserve : message clair',
            bool(text(b, 'dialog[open] .lb-err')), text(b, 'dialog[open] .lb-err'))
    b.ev("(function(){var d=document.querySelector('dialog[open]');"
         "if(d) d.close();return true;})()")

    print('[Rappels push]')
    b.ev("setView('settings');true")
    b.wait(0.6)
    r.check('bouton Activer', has(b, '#settings-view #nt-btn'))
    n0 = len(sb_calls(b))
    click(b, '#settings-view #nt-btn')
    ok = b.until("JSON.parse(localStorage.getItem('justdo-notif')||'{}').on === true", 10)
    r.check('rappels actives', ok)
    paths = [c['path'] for c in sb_calls(b)[n0:]]
    r.check('cle publique demandee au serveur du site',
            '/rest/v1/rpc/push_vapid_public' in paths, paths)
    key = b.ev("sessionStorage.getItem('__subKey')") or ''
    want = base64.urlsafe_b64decode(VAPID_TEST + '=' * (-len(VAPID_TEST) % 4))
    r.check('abonnement avec la cle du serveur', base64.b64decode(key) == want)
    save = calls('/rest/v1/rpc/push_save')
    sv = json.loads(save[-1]['body']) if save else {}
    r.check('abonnement enregistre (push_save)', sv.get('p_endpoint', '')
            .startswith('https://fcm.googleapis.com/'), sv.get('p_endpoint'))
    r.check('heure par defaut 20 h, fuseau et langue envoyes',
            sv.get('p_hour') == 20 and sv.get('p_lang') == 'fr' and
            bool(sv.get('p_tz')), sv)
    b.wait(0.4)
    b.shot('cr-03-rappels')
    b.ev("(function(){var s=document.querySelector('#nt-hour');s.value='21';"
         "s.dispatchEvent(new Event('change',{bubbles:true}));return true;})()")
    b.wait(1.0)
    save = calls('/rest/v1/rpc/push_save')
    r.check('changer l\'heure : 21 h envoye', save and
            json.loads(save[-1]['body']).get('p_hour') == 21)
    click(b, '#settings-view #nt-off')
    ok = b.until("JSON.parse(localStorage.getItem('justdo-notif')||'{}').on === false", 8)
    r.check('desactiver', ok)
    r.check('desactiver : abonnement efface du serveur (push_delete)',
            bool(calls('/rest/v1/rpc/push_delete')))
    b.ev("setView('home');location.hash='prog';true")
    b.wait(0.6)
    r.check('notification touchee, appli ouverte (./#prog) : Progres s\'affiche',
            b.ev("!document.getElementById('prog-view').classList.contains('hidden')"
                 " && !location.hash"))
    r.check('aucune cle de l\'auteur dans l\'appli',
            not b.ev("(async function(){var t=await (await fetch('notif.js',"
                     "{cache:'no-store'})).text();return t.indexOf('BE215c')>=0;})()"))
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
