# @seul @parties-2 (mesure des durees : passe apres les autres tests)
# Lancement de l'appli (pas en arriere-plan) avec un compte : l'ecran de
# demarrage (le serpent) ne doit passer qu'une fois. Avant, l'appli
# s'affichait, puis la synchro du compte rechargeait la page quand le Cloud
# apportait du nouveau (l'autre appareil), et le serpent revenait.
# Faux serveur Supabase de outils.MOCK_JS : __sbmock.cloud = copie du Cloud,
# __sbmock.slow = reponse lente (ms).
import copy
import json
import sys
from cdp import Browser, Report
from outils import (URL, J, SB_URL, mock_supabase, sb_calls, start, vis, click,
                    partie)

SESSION = {'access_token': 'AT1', 'refresh_token': 'RT1',
           'user': {'id': 'u-test', 'email': 'test@example.invalid'},
           'pseudo': 'Testeur', 'is_premium': False, 'sb': SB_URL}

# Journal de l'ecran de demarrage, garde d'une page a l'autre :
# load = page ouverte, again = serpent garde du chargement d'avant,
# out = serpent qui s'en va, none = page sans serpent, unload = page quittee
WATCH = r"""
(function () {
  try {
    if (localStorage.getItem('__cold') === '1') {
      localStorage.removeItem('__cold');
      sessionStorage.clear();
    }
  } catch (x) { return; }
  function log(e, d) {
    try {
      var l = JSON.parse(sessionStorage.getItem('__boot') || '[]');
      l.push({ e: e, t: Date.now(), d: d || '' });
      sessionStorage.setItem('__boot', JSON.stringify(l));
    } catch (x) { /* ignore */ }
  }
  log('load');
  var again = false;
  var iv = setInterval(function () {
    var b = document.getElementById('boot');
    if (!b && document.readyState === 'loading') return;
    if (b && !again && b.classList.contains('again')) {
      again = true;
      log('again', b.firstElementChild.style.animationDelay);
    }
    if (!b || b.classList.contains('out')) {
      clearInterval(iv);
      log(b ? 'out' : 'none');
    }
  }, 15);
  addEventListener('pagehide', function () { log('unload'); });
})();
"""

r = Report()
b = Browser(1000, 800)


def journal():
    return b.ev("JSON.parse(sessionStorage.getItem('__boot')||'[]')") or []


def events():
    return [x['e'] for x in journal()]


def profile_gets():
    return [c for c in sb_calls(b)
            if c['m'] == 'GET' and c['path'].startswith('/rest/v1/profiles')]


def pushes():
    return [c for c in sb_calls(b)
            if c['m'] == 'POST' and 'on_conflict=id' in c['path']]


def launch(cloud=None, slow=0, logged=True, down=False, settle=4.5):
    """Lancement a froid : nouvel onglet de l'appli, rien en memoire."""
    mock = {'down': True} if down else {}
    if cloud is not None:
        mock['cloud'] = cloud
    if slow:
        mock['slow'] = slow
    b.ev("localStorage.setItem('__cold','1');"
         "localStorage.setItem('__sbmock',%s);"
         "%s;true" % (J(J(mock)),
                      "localStorage.setItem('justdo-auth-session',%s)" % J(J(SESSION))
                      if logged else "localStorage.removeItem('justdo-auth-session')"))
    b.goto(URL)
    b.wait(settle)


def last_push_data():
    p = pushes()
    if not p:
        return None
    return json.loads(p[-1]['body']).get('app_data')


try:
    mock_supabase(b)
    b.call('Page.addScriptToEvaluateOnNewDocument', {'source': WATCH})
    start(b)

    if partie(1):
        print('[Sans compte]')
        launch(logged=False, settle=2.0)
        ev = events()
        r.check('un seul serpent, sans attendre de synchro', ev == ['load', 'out'], ev)
        r.check('aucune requete au serveur', not profile_gets(), len(sb_calls(b)))
        j = journal()
        r.check('le serpent part vite (moins de 2 s)',
                len(j) == 2 and j[1]['t'] - j[0]['t'] < 2000,
                j and j[-1]['t'] - j[0]['t'])

    print('[Donnees de l\'appareil : habitude, Pomodoro, planning, voeu]')
    b.ev("data.sleep[(function(){var d=new Date(Date.now()-864e5);"
         "return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+"
         "String(d.getDate()).padStart(2,'0');})()]={value:7.5,cat:null,ts:Date.now()};"
         "saveData();rangsLogPomo(25,'Maths');"
         "store.set('justdo-voeu',{text:'Avoir mon bac',at:Date.now()});true")
    # planning : emploi du temps saisi a la main (vide), puis une tache
    click(b, '#nav-plan')
    b.wait(0.7)
    click(b, '#plan-view [data-act="mode"][data-v="plan"]')
    b.wait(0.5)
    click(b, '#plan-view [data-act="manual"]')
    b.wait(0.6)
    click(b, '#plan-view [data-act="saveReview"]')
    b.wait(0.7)
    click(b, '#plan-view [data-act="addTask"]')
    b.wait(0.5)
    b.ev("(function(){var d=document.querySelector('dialog[open]');if(!d) return false;"
         "var t=d.querySelector('input[name=\"title\"]');t.value='Devoir de maths';"
         "t.dispatchEvent(new Event('input',{bubbles:true}));"
         "d.querySelector('button[type=\"submit\"][value=\"ok\"]').click();"
         "return true;})()")
    b.wait(0.5)
    snap = b.ev("Object.keys(localStorage).filter(function(k){return /^justdo-/.test(k);})")
    r.check('donnees creees par l\'appli', all(k in (snap or []) for k in (
        'justdo-data', 'justdo-pomo-stats', 'justdo-discipline-plan', 'justdo-voeu')),
        snap)

    print('[Compte : premier lancement, copie envoyee au Cloud]')
    launch(cloud={}, settle=3.0)
    own = last_push_data()
    r.check('la copie de l\'appareil part vers le Cloud', isinstance(own, dict) and
            all(k in own for k in ('justdo-visits', 'justdo-data',
                                   'justdo-pomo-stats', 'justdo-discipline-plan')),
            own and sorted(own))

    today = b.ev("(function(){var d=new Date();return d.getFullYear()+'-'+"
                 "String(d.getMonth()+1).padStart(2,'0')+'-'+"
                 "String(d.getDate()).padStart(2,'0');})()")

    def pomo(n):
        """Copie envoyee par un telephone qui a fait n Pomodoros aujourd'hui
        (en plus de celui de cet appareil)."""
        o = copy.deepcopy(own or {})
        o['_rev'] = 'tel-%d' % n
        st = o['justdo-pomo-stats']
        st['dev']['telephone1'] = {'h': {today: n}, 'm': {today: 25 * n}, 's': {}}
        st['sessions'] = 1 + n
        st['totalMinutes'] = 25 * (1 + n)
        for f, v in (('byDay', 1 + n), ('history', 1 + n), ('minByDay', 25 * (1 + n))):
            st[f] = {today: v}
        return o

    def sessions():
        return (b.ev("JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}')")
                or {}).get('sessions')

    if partie(1):
        print('[Compte : rien de nouveau sur le Cloud]')
        launch(cloud=own, slow=700, settle=3.0)
        ev = events()
        # (la fusion de sa propre copie ne doit rien changer)
        r.check('un seul serpent, pas de rechargement', ev == ['load', 'out'], ev)
        g = profile_gets()
        j = journal()
        r.check('la synchro se fait une fois', len(g) == 1, len(g))
        r.check('le serpent attend la reponse du Cloud (700 ms)',
                len(j) == 2 and g and j[1]['t'] >= g[0]['t'] + 650,
                g and j and (j[-1]['t'] - g[0]['t']))
        r.check('appli affichee ensuite', vis(b, '#app'))

        print('[Compte : du nouveau sur le Cloud (l\'autre appareil)]')
        r.check('statistiques : un compte par appareil (format 2)',
                (own or {}).get('justdo-pomo-stats', {}).get('v') == 2 and
                len(own['justdo-pomo-stats']['dev']) == 1 and own.get('_rev'),
                (own or {}).get('justdo-pomo-stats'))
        launch(cloud=pomo(2), slow=300, settle=5.0)
        ev = events()
        r.check('un seul serpent : rechargement pendant qu\'il est la',
                ev == ['load', 'unload', 'load', 'again', 'out'], ev)
        r.check('le serpent ne disparait pas avant le rechargement',
                'out' not in ev[:ev.index('unload')] if 'unload' in ev else False, ev)
        r.check('pas de second rechargement', ev.count('unload') == 1, ev)
        ag = [x for x in journal() if x['e'] == 'again']
        spin = ag[0]['d'] if ag else ''
        r.check('le serpent garde son angle (pas de saut)',
                spin.startswith('-') and spin.endswith('s') and
                0 < -float(spin[:-1]) < 3.6, spin)
        stats = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}')")
        r.check('les Pomodoros des deux appareils s\'additionnent (1 + 2)',
                (stats or {}).get('sessions') == 3 and
                (stats.get('byDay') or {}).get(today) == 3, stats)
        r.check('appli affichee ensuite', vis(b, '#app'))
        r.check('drapeau de rechargement efface',
                b.ev("sessionStorage.getItem('justdo-sync-reload')") is None)

    if partie(2):
        print('[Compte : Cloud tres lent (plus de 3 s), avec du nouveau]')
        launch(cloud=pomo(5), slow=3600, settle=7.0)
        ev = events()
        j = journal()
        r.check('le serpent n\'attend pas plus de 3 s',
                len(j) > 1 and j[1]['e'] == 'out' and j[1]['t'] - j[0]['t'] < 4200,
                ev)
        r.check('rechargement ensuite, sans faire revenir le serpent',
                ev == ['load', 'out', 'unload', 'load', 'none'], ev)
        r.check('donnees fusionnees', sessions() == 6, sessions())

        print('[Compte : serveur injoignable]')
        launch(cloud=pomo(9), down=True, settle=2.5)
        ev = events()
        r.check('un seul serpent, il ne reste pas bloque', ev == ['load', 'out'], ev)
        j = journal()
        r.check('le serpent part vite (moins de 2 s)',
                len(j) == 2 and j[1]['t'] - j[0]['t'] < 2000,
                j and j[-1]['t'] - j[0]['t'])
        r.check('appli affichee', vis(b, '#app'))

        print('[Synchro depuis la fenetre du compte, avec du nouveau]')
        launch(cloud=pomo(5), settle=2.5)
        b.ev("localStorage.setItem('__sbmock',%s);sessionStorage.setItem('__boot','[]');true"
             % J(J({'cloud': pomo(7)})))
        b.ev("window.justdoOpenAccount();true")
        b.wait(0.4)
        b.ev("document.getElementById('acc-sync').click();true")
        b.wait(4.0)
        ev = events()
        r.check('la page se met a jour sans se recharger', ev == [] and
                b.ev("document.querySelector('#acc-sync').isConnected"), ev)
        r.check('donnees fusionnees', sessions() == 8, sessions())

        print('[Copie envoyee par un appareil encore en v1.7.0]')
        old = pomo(1)
        del old['_rev']
        old['justdo-pomo-stats'] = {
            'sessions': 12, 'totalMinutes': 300, 'byDay': {today: 12},
            'minByDay': {today: 300}, 'history': {today: 12}, 'bySubj': {}}
        launch(cloud=old, settle=4.0)
        ev = events()
        r.check('lue quand meme (pas de version)', ev.count('unload') == 1 and
                'out' in ev, ev)
        r.check('le total ne descend pas sous ce qu\'elle montre (12)',
                sessions() == 12, sessions())
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
