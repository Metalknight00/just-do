# @parties-4
# Rappels du planning envoyes par le serveur (v1.8.0), meme appli fermee :
# activation (bandeau, fenetre, Parametres), liste des 14 prochains jours,
# avec et sans compte, mode Liste, pannes, puis la notification elle-meme
# (sw.js) et le clic dessus. Faux serveur (outils.MOCK_JS) et faux
# abonnement (outils.PUSH_ABO) : rien ne part vers le vrai serveur.
import json
import sys
import time
from cdp import Browser, Report
from outils import (BASE, URL, J, SB_URL, HORLOGE, PUSH_ABO, ENDPOINT,
                    mock_supabase, sb_calls, click, has, text, fill, start,
                    partie)

SESSION = {'access_token': 'AT1', 'refresh_token': 'RT1',
           'user': {'id': 'u-test', 'email': 'test@example.invalid'},
           'pseudo': 'Testeur', 'is_premium': False, 'sb': SB_URL}

# Planning (l'heure de la page est 15:00), chaque jour de la semaine :
# 08:00-12:00 Maths, salle B12 (cours)   17:30-18:30 Physique (travail)
# 19:00-20:00 Footing (sport)            20:00-20:45 Diner (repas)
# Aujourd'hui : tache « Exposé » a 16:00 et « Acheter un cahier » sans heure.
PLAN = r"""(function (mode) {
  var d = new Date();
  var p2 = function (n) { return String(n).padStart(2, '0'); };
  var k = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  var R = [], C = [];
  for (var i = 0; i < 7; i++) {
    R.push([
      { id: 's-phys' + i, type: 'prod', title: 'Physique', start: 1050, end: 1110, user: true },
      { id: 's-foot' + i, type: 'sport', title: 'Footing', start: 1140, end: 1200, user: true },
      { id: 's-din' + i, type: 'meal', title: 'Dîner', start: 1200, end: 1245, user: true }
    ]);
    C.push({ id: 'c' + i, day: i, start: 480, end: 720, subject: 'Maths', room: 'B12' });
  }
  var ag = {};
  ag[k] = [
    { id: 't-expo', title: 'Exposé', start: 960, end: 990, cat: 'task', done: false, struck: false },
    { id: 't-cahier', title: 'Acheter un cahier', start: null, end: null, cat: 'prod',
      done: false, struck: false, top: true }
  ];
  localStorage.setItem('justdo-discipline-plan', JSON.stringify({ version: 2,
    updated: Date.now(), config: {}, timetable: { classes: C }, routine: R, agenda: ag,
    overrides: {}, done: {}, view: 'day', mode: mode || 'plan' }));
  return k;
})"""

r = Report()


def J2(o):
    return J(J(o))


class Page:
    """Un navigateur neuf avec le faux serveur."""

    def __init__(self, horloge=True):
        self.b = b = Browser(1280, 900)
        mock_supabase(b)
        if horloge:
            b.call('Page.addScriptToEvaluateOnNewDocument', {'source': HORLOGE})
        b.call('Page.addScriptToEvaluateOnNewDocument', {'source': PUSH_ABO})

    def rpc(self, name):
        """Appels d'une fonction du serveur (corps lus)."""
        return [json.loads(c['body'] or '{}') for c in sb_calls(self.b)
                if c['path'] == '/rest/v1/rpc/' + name]

    def wait_rpc(self, name, n, timeout=8):
        end = time.time() + timeout
        while time.time() < end:
            if len(self.rpc(name)) >= n:
                break
            self.b.wait(0.2)
        return self.rpc(name)

    def ls(self, key):
        return self.b.ev("JSON.parse(localStorage.getItem(%s)||'null')" % J(key))

    def view(self, v):
        self.b.ev("setView(%s);true" % J(v))
        self.b.wait(0.6)

    def toast(self):
        return text(self.b, '.jd-toast')

    def idb(self, key):
        """Memoire partagee avec le service worker (justdo-sw)."""
        return self.b.ev(
            "new Promise(function(ok){var q=indexedDB.open('justdo-sw',1);"
            "q.onupgradeneeded=function(){q.result.createObjectStore('kv');};"
            "q.onsuccess=function(){var g=q.result.transaction('kv').objectStore('kv')"
            ".get(%s);g.onsuccess=function(){q.result.close();ok(g.result||null);};};})"
            % J(key))


def dlg(sel=''):
    return 'dialog.pl-dlg[open] ' + sel


def par_type(evs):
    n = {}
    for e in evs:
        n[e['t']] = n.get(e['t'], 0) + 1
    return n


def heure(sec):
    return time.strftime('%Y-%m-%d %H:%M', time.localtime(sec))


errs = []

# ---------------------------------------------------------------------------
if partie(1):
    print('[Sans compte : le bandeau du planning]')
    p = Page()
    b = p.b
    try:
        start(b, extra="localStorage.setItem('__permAnswer','granted');" + PLAN + "();0")
        day = b.ev(PLAN + "('plan')")
        b.reload()
        b.wait(1.0)
        p.view('plan')
        r.check('bandeau « Etre prevenu au bon moment »', 'Être prévenu au bon moment'
                in text(b, '#plan-view .pl-rem-ban'), text(b, '#plan-view .pl-rem-ban'))
        r.check('rien n\'est envoye tant que les rappels sont eteints',
                not p.rpc('push_setup') and not p.rpc('push_plan_set'))
        b.ev('window.scrollTo(0,0);true')
        b.shot('push-01-bandeau')
        click(b, '#plan-view [data-act="remOn"]')
        r.check('message « meme quand Just do est ferme »', b.until(
            "(document.querySelector('.jd-toast')||{innerText:''}).innerText"
            ".indexOf('même quand Just do est fermé')>=0", 8), p.toast())
        r.check('autorisation demandee une seule fois',
                b.ev("localStorage.getItem('__asked')") == '1')
        r.check('le bandeau disparait', not has(b, '#plan-view .pl-rem-ban'))
        r.check('bouton « Rappels » allume', b.ev(
            "document.querySelector('#plan-view [data-act=\"remind\"]')"
            ".classList.contains('on')"))
        su = p.wait_rpc('push_setup', 1)
        s = su[-1] if su else {}
        r.check('serveur : rappels du planning au debut des creneaux',
                s.get('p_plan') is True and s.get('p_lead') == 0 and
                s.get('p_kinds') == ['prod', 'sport', 'task'], s)
        r.check('serveur : programme a 8 h, pas de rappel du soir non demande',
                s.get('p_goal') == 8 and s.get('p_hour', 0) is None, s)
        r.check('serveur : fuseau, langue et abonnement', bool(s.get('p_tz')) and
                s.get('p_lang') == 'fr' and s.get('p_endpoint') == ENDPOINT)
        pl = p.wait_rpc('push_plan_set', 1, 10)
        ev = pl[-1]['p_events'] if pl else []
        types = par_type(ev)
        r.check('liste envoyee : 14 jours de travail et de sport, 1 tache',
                types == {'prod': 14, 'sport': 14, 'task': 1}, types)
        r.check('sans compte : aucun titre ni salle ne part', ev and
                all(sorted(e) == ['a', 'e', 'k', 't'] for e in ev), ev[:1])
        first = [e for e in ev if e['k'] == day + '|t-expo|960']
        r.check('heures exactes (« Exposé » aujourd\'hui de 16:00 a 16:30)', first and
                heure(first[0]['a']) == day + ' 16:00' and
                heure(first[0]['e']) == day + ' 16:30', first)
        m = p.idb('plan') or {}
        r.check('les titres restent sur l\'appareil, pour le service worker',
                m.get('ev', {}).get(day + '|t-expo|960', {}).get('n') == 'Exposé', len(m.get('ev', {})))
        jour = m.get('days', {}).get(day, '')
        r.check('programme du matin pret (cours, creneaux, taches)', jour ==
                'Cours 08:00–12:00 · 16:00 Exposé · 17:30 Physique · 19:00 Footing\n'
                'À faire : Acheter un cahier', repr(jour))

        print('[La liste suit le planning]')
        n0 = len(pl)
        b.ev("document.dispatchEvent(new Event('visibilitychange'));true")
        b.wait(3.6)
        r.check('rien de change : rien n\'est renvoye', len(p.rpc('push_plan_set')) == n0)
        dw = b.ev("(new Date().getDay()+6)%7")
        phys = 's-phys%d' % dw
        ok = b.ev("(function(){var e=document.querySelector('#plan-view [data-act=\"tick\"]"
                  "[data-u=\"%s\"], #plan-view [data-id=\"%s\"] .pl-chk, #plan-view "
                  "[data-act=\"tick\"][data-id=\"%s\"]');if(!e) return false;e.click();"
                  "return true;})()" % (phys, phys, phys))
        r.check('case de « Physique » trouvee', ok)
        pl = p.wait_rpc('push_plan_set', n0 + 1, 8)
        ev = pl[-1]['p_events']
        r.check('creneau coche : son rappel disparait', len(pl) == n0 + 1 and not [
            e for e in ev if e['k'] == day + '|' + phys + '|1050'] and
            par_type(ev)['prod'] == 13, par_type(ev))

        print('[Fenetre « Rappels »]')
        click(b, '#plan-view [data-act="remind"]')
        b.wait(0.5)
        r.check('reglage affiche : allume, 8 h', b.ev(
            "(function(){var f=document.querySelector('dialog.pl-dlg[open] form');"
            "return f.elements.on.checked && f.elements.goal.value==='8';})()"))
        b.shot('push-02-fenetre')
        fill(b, dlg('select[name="lead"]'), '10')
        fill(b, dlg('select[name="goal"]'), '7')
        click(b, dlg('input[name="k-school"]'))
        n0, n1 = len(p.rpc('push_setup')), len(p.rpc('push_plan_set'))
        click(b, dlg('button[type="submit"]'))
        b.wait(2.0)
        su = p.wait_rpc('push_setup', n0 + 1)
        s = su[-1]
        r.check('10 min avant, cours compris, programme a 7 h', s['p_lead'] == 10 and
                s['p_goal'] == 7 and s['p_kinds'] == ['prod', 'sport', 'task', 'school'], s)
        ev = p.wait_rpc('push_plan_set', n1 + 1, 8)[-1]['p_events']
        r.check('la liste repart avec les cours (hors vacances)',
                par_type(ev).get('school') == 14, par_type(ev))
        r.check('... et les rappels du planning, le soir et le matin restent justes',
                p.ls('justdo-plan-remind') == {'on': True, 'lead': 10, 'kinds': {
                    'prod': True, 'sport': True, 'task': True, 'school': True,
                    'other': False}} and p.ls('justdo-notif')['goal'] == 7 and
                p.ls('justdo-notif')['hour'] is None, p.ls('justdo-notif'))
        click(b, '#plan-view [data-act="remind"]')
        b.wait(0.4)
        click(b, dlg('[data-x="test"]'))
        ok = b.until("document.querySelector('dialog.pl-dlg[open] .pl-rem-test')"
                     ".innerText.indexOf('parti')>=0", 6)
        t = p.rpc('push_test')
        r.check('« Essayer » : vraie notification demandee au serveur', ok and t and
                t[-1] == {'p_endpoint': ENDPOINT}, text(b, dlg('.pl-rem-test')))
        r.check('... avec quoi faire si rien n\'arrive (Windows, Mac...)',
                'Rien reçu' in text(b, dlg('.pl-rem-test')))
        b.ev("localStorage.setItem('__sbmock',JSON.stringify({push:'down'}));true")
        click(b, dlg('[data-x="test"]'))
        ok = b.until("document.querySelector('dialog.pl-dlg[open] .pl-rem-test')"
                     ".innerText.indexOf('Impossible')>=0", 6)
        r.check('serveur en panne : c\'est dit', ok, text(b, dlg('.pl-rem-test')))
        b.ev("localStorage.removeItem('__sbmock');true")
        b.key('Escape', 'Escape', 27)
        b.wait(0.3)

        print('[Parametres]')
        p.view('settings')
        card = text(b, '#settings-view .nt-card')
        r.check('carte « Rappels » : etat et 3 reglages', 'Activés' in card and
                '10 min avant' in card and has(b, '#nt-goal') and has(b, '#nt-hour'))
        r.check('programme a 7 h, rappel du soir desactive',
                b.ev("document.querySelector('#nt-goal').value") == '7' and
                b.ev("document.querySelector('#nt-hour').value") == 'off')
        b.ev("document.querySelector('.nt-card').scrollIntoView({block:'center'});true")
        b.wait(0.3)
        b.shot('push-03-parametres')
        click(b, '#nt-plan')
        b.wait(0.5)
        r.check('« Regler » ouvre la fenetre, sans quitter Parametres',
                has(b, dlg('input[name="on"]')) and b.ev(
                    "!document.getElementById('settings-view').classList.contains('hidden')"))
        fill(b, dlg('select[name="lead"]'), '0')
        click(b, dlg('button[type="submit"]'))
        b.wait(1.0)
        r.check('la carte se met a jour', 'Quand ça commence' in text(b, '#settings-view .nt-card')
                and b.ev("document.getElementById('plan-view').classList.contains('hidden')"),
                text(b, '#settings-view .nt-card .nt-line'))
        n0 = len(p.rpc('push_setup'))
        fill(b, '#nt-hour', '21')
        s = p.wait_rpc('push_setup', n0 + 1)[-1]
        r.check('rappel du soir a 21 h', s['p_hour'] == 21 and s['p_plan'] is True, s)
        n0 = len(p.rpc('push_delete'))
        click(b, '#nt-off')
        b.wait(1.0)
        r.check('« Tout desactiver » : abonnement efface du serveur',
                len(p.rpc('push_delete')) == n0 + 1 and has(b, '#nt-btn'))
        r.check('... et les rappels du planning sont eteints',
                p.ls('justdo-plan-remind')['on'] is False and
                p.ls('justdo-notif')['on'] is False)
        n0 = len(p.rpc('push_setup'))
        click(b, '#nt-btn')
        s = p.wait_rpc('push_setup', n0 + 1)[-1]
        b.wait(1.5)
        s = p.rpc('push_setup')[-1]
        r.check('« Activer » : tout revient comme avant', s['p_plan'] is True and
                s['p_goal'] == 7 and s['p_hour'] == 21 and 'school' in s['p_kinds'], s)
        b.shot('push-04-parametres-actifs')

        print('[Mode Liste]')
        n0 = len(p.rpc('push_plan_set'))
        p.view('plan')
        click(b, '#plan-view [data-act="mode"][data-v="list"]')
        for _ in range(3):       # un envoi d'avant peut arriver en retard
            ev = p.wait_rpc('push_plan_set', n0 + 1, 8)[-1]['p_events']
            if len(ev) == 1:
                break
            n0 = len(p.rpc('push_plan_set'))
        r.check('seules les taches a heure fixe previennent', [e['k'] for e in ev] ==
                [day + '|t-expo|960'], ev)
        m = p.idb('plan') or {}
        r.check('programme du matin : les importantes d\'abord',
                m.get('days', {}).get(day) == '16:00 Exposé\nÀ faire : Acheter un cahier',
                m.get('days', {}).get(day))
        r.check('ce qui n\'est pas fait est rappele le lendemain', b.ev(
            "(function(){var d=new Date();d.setDate(d.getDate()+1);var p=function(n){"
            "return String(n).padStart(2,'0');};return d.getFullYear()+'-'+"
            "p(d.getMonth()+1)+'-'+p(d.getDate());})()") in m.get('days', {}))
        r.check('bouton « Rappels » aussi dans la liste',
                has(b, '#plan-view .dj-menu [data-act="remind"]'))

        print('[Appli ouverte : elle prend le relais si rien n\'arrive]')
        b.ev("localStorage.removeItem('justdo-plan-remind-log');"
             "sessionStorage.removeItem('__notifs');"
             "localStorage.setItem('__blur','1');"
             "var q=JSON.parse(localStorage.getItem('justdo-discipline-plan'));"
             "q.agenda[%s].push({id:'t-frais',title:'Tout juste',start:900,end:930,"
             "cat:'task',done:false,struck:false},{id:'t-vieux',title:'Sans nouvelles',"
             "start:897,end:930,cat:'task',done:false,struck:false});"
             "localStorage.setItem('justdo-discipline-plan',JSON.stringify(q));true" % J(day))
        b.reload()
        b.wait(3.0)
        ns = b.ev("JSON.parse(sessionStorage.getItem('__notifs')||'[]')") or []
        r.check('le serveur a 90 s pour prevenir, sinon l\'appli s\'en charge',
                [x['title'] for x in ns] == ['Sans nouvelles'], ns)
        b.ev("localStorage.removeItem('__blur');"
             "document.dispatchEvent(new Event('visibilitychange'));true")
        b.wait(1.0)
        r.check('appli sous les yeux : message tout de suite',
                'Tout juste' in text(b, '.jd-toast.pl-toast-rem'), p.toast())
    finally:
        errs += b.errors
        b.close()

# ---------------------------------------------------------------------------
if partie(2):
    print('[Avec un compte]')
    p = Page()
    b = p.b
    try:
        start(b, extra="localStorage.setItem('justdo-auth-session',%s);"
              "localStorage.setItem('__permAnswer','granted');" % J2(SESSION) +
              PLAN + "('plan');0")
        b.wait(1.0)
        pl = p.wait_rpc('push_plan_set', 1, 10)
        ev = pl[-1]['p_events'] if pl else []
        r.check('la liste part meme si cet appareil n\'a pas de rappels (elle sert '
                'aux autres)', bool(ev) and pl[-1]['p_endpoint'] is None)
        types = par_type(ev)
        r.check('tous les types et un programme par jour', types == {'day': 14,
                'school': 14, 'prod': 14, 'sport': 14, 'other': 14, 'task': 1}, types)
        m = [e for e in ev if e['t'] == 'school'][:1]
        r.check('titres et salles compris', m and m[0].get('n') == 'Maths' and
                m[0].get('i') == 'B12', m)
        d0 = [e for e in ev if e['t'] == 'day'][:1]
        r.check('programme du jour ecrit', d0 and d0[0]['n'].startswith(
            'Cours 08:00–12:00 · 16:00 Exposé'), d0)
        r.check('pas de courrier electronique ni de pseudo dans l\'envoi',
                'example' not in json.dumps(pl) and 'Testeur' not in json.dumps(pl))
        auths = [c['auth'] for c in sb_calls(b) if 'push_plan_set' in c['path']]
        r.check('envoi signe par la session', auths[-1] == 'Bearer AT1', auths[-1])

        print('[Aucun appareil n\'en veut]')
        b.ev("localStorage.setItem('__sbmock',JSON.stringify({plan:'off'}));true")
        n0 = len(p.rpc('push_plan_set'))
        p.view('plan')
        dw = b.ev("(new Date().getDay()+6)%7")
        day = b.ev("(function(){var d=new Date();var p=function(n){return String(n)"
                   ".padStart(2,'0');};return d.getFullYear()+'-'+p(d.getMonth()+1)+"
                   "'-'+p(d.getDate());})()")

        def ajoute(titre, start):
            b.ev("(function(){var q=JSON.parse(localStorage.getItem("
                 "'justdo-discipline-plan'));q.agenda[%s].push({id:'x'+Date.now(),"
                 "title:%s,start:%d,end:null,cat:'task',done:false,struck:false});"
                 "q.updated=Date.now();localStorage.setItem('justdo-discipline-plan',"
                 "JSON.stringify(q));planReload();})();true" % (J(day), J(titre), start))

        ajoute('Un', 1000)
        p.wait_rpc('push_plan_set', n0 + 1, 8)
        ajoute('Deux', 1010)
        b.wait(3.8)
        r.check('le serveur a dit non : plus d\'envoi pendant 10 min',
                len(p.rpc('push_plan_set')) == n0 + 1, len(p.rpc('push_plan_set')) - n0)
        b.ev("localStorage.removeItem('__sbmock');true")
        n0 = len(p.rpc('push_plan_set'))
        b.ev("window.scrollTo(0,0);true")
        click(b, '#plan-view [data-act="remOn"]')
        pl = p.wait_rpc('push_plan_set', n0 + 1, 10)
        r.check('activer ici : la liste repart aussitot, avec cet appareil',
                len(pl) > n0 and pl[-1]['p_endpoint'] == ENDPOINT and any(
                    e.get('n') == 'Deux' for e in pl[-1]['p_events']))

        print('[Deconnexion]')
        n0 = len(p.rpc('push_plan_set'))
        b.ev("document.querySelectorAll('.jd-toast').forEach(function(e){e.remove();});"
             "justdoOpenAccount();true")
        b.wait(0.6)
        b.ev("window.confirm=function(){return true;};true")
        ok = b.ev("(function(){var l=[...document.querySelectorAll('dialog[open] button')];"
                  "var e=l.find(function(x){return /déconnecter/i.test(x.innerText);});"
                  "if(!e) return l.map(function(x){return x.innerText;}).join('|');"
                  "e.click();return true;})()")
        r.check('bouton « Se deconnecter »', ok is True, ok)
        b.wait(1.0)
        pl = p.wait_rpc('push_plan_set', n0 + 1, 10)
        last = pl[-1]['p_events'] if pl else []
        r.check('les rappels continuent sans compte, sans les titres', len(pl) > n0 and
                last and not any('n' in e or 'i' in e for e in last) and
                pl[-1]['p_endpoint'] == ENDPOINT, last[:1])
    finally:
        errs += b.errors
        b.close()

# ---------------------------------------------------------------------------
if partie(3):
    print('[Refus et pannes]')
    p = Page()
    b = p.b
    try:
        start(b, extra="localStorage.setItem('__permAnswer','denied');" + PLAN +
              "('plan');0")
        b.ev(PLAN + "('plan')")
        b.reload()
        b.wait(0.8)
        p.view('plan')
        click(b, '#plan-view [data-act="remOn"]')
        b.wait(0.8)
        g = text(b, '#nt-dlg[open]')
        r.check('notifications refusees : le guide explique quoi faire',
                'Autoriser' in g and has(b, '#nt-dlg[open] [data-retry]'), g[:80])
        b.shot('push-05-guide')
        b.ev("localStorage.setItem('__perm','granted');"
             "localStorage.setItem('__permAnswer','granted');true")
        click(b, '#nt-dlg[open] [data-retry]')
        ok = b.until("(document.querySelector('.jd-toast')||{innerText:''}).innerText"
                     ".indexOf('même quand Just do est fermé')>=0", 8)
        r.check('« Reessayer » apres avoir autorise : ca marche', ok, p.toast())
        p.view('settings')
        click(b, '#nt-off')
        b.wait(0.8)

        b.ev("localStorage.setItem('__subfail','1');localStorage.removeItem('__sub');"
             "Object.defineProperty(navigator,'userAgent',{configurable:true,value:"
             "navigator.userAgent.replace('Headless','')+' OPR/129.0.0.0'});true")
        p.view('plan')
        click(b, '#plan-view [data-act="remind"]')
        b.wait(0.4)
        b.ev("(function(){var f=document.querySelector('dialog.pl-dlg[open] form');"
             "if(!f.elements.on.checked) f.elements.on.click();return true;})()")
        click(b, dlg('button[type="submit"]'))
        ok = b.until("(document.querySelector('.jd-toast')||{innerText:''}).innerText"
                     ".indexOf('seulement quand Just do est ouvert')>=0", 8)
        r.check('service de notifications en panne : rappels appli ouverte, c\'est dit',
                ok, p.toast())
        b.ev("document.querySelector('.jd-toast button').click();true")
        b.wait(0.5)
        r.check('« Pourquoi ? » dans Opera : mettre a jour, sinon Chrome ou Edge',
                'Opera' in text(b, '#nt-dlg[open]') and 'Edge' in text(b, '#nt-dlg[open]'),
                text(b, '#nt-dlg[open]')[:80])
        b.shot('push-06-opera')
        click(b, '#nt-dlg[open] [data-x]')
        b.wait(0.3)
        r.check('le bandeau le rappelle', 'seulement quand Just do est ouvert' in
                text(b, '#plan-view .pl-rem-ban'), text(b, '#plan-view .pl-rem-ban'))
        click(b, '#plan-view [data-act="remLater"]')
        b.wait(0.4)
        r.check('« Plus tard » le cache', not has(b, '#plan-view .pl-rem-ban'))
        b.reload()
        b.wait(0.6)
        p.view('plan')
        r.check('... et il reste cache', not has(b, '#plan-view .pl-rem-ban'))
    finally:
        errs += b.errors
        b.close()

# ---------------------------------------------------------------------------
if partie(4):
    print('[La notification : service worker]')
    p = Page(horloge=False)
    b = p.b
    ORIGIN = BASE.rstrip('/')
    try:
        b.call('Browser.grantPermissions', {'origin': ORIGIN,
                                            'permissions': ['notifications']})
        start(b, extra="localStorage.setItem('justdo-voeu',JSON.stringify({text:"
              "'Je deviens quelqu\\'un qui finit',at:Date.now()}));0")
        # planning : un creneau qui commence maintenant, un autre plus tard
        b.ev(r"""(function () {
          var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
          var k = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
          var m = d.getHours() * 60 + d.getMinutes(), dw = (d.getDay() + 6) % 7;
          var R = [[], [], [], [], [], [], []];
          R[dw] = [{ id: 's-now', type: 'prod', title: 'Révisions maths', start: m,
            end: Math.min(1439, m + 60), user: true }];
          localStorage.setItem('justdo-discipline-plan', JSON.stringify({ version: 2,
            updated: Date.now(), config: {}, timetable: null, routine: R, agenda: {},
            overrides: {}, done: {}, view: 'day', mode: 'plan' }));
          localStorage.setItem('__key', k + '|s-now|' + m);
          localStorage.setItem('__m', String(m));
          return true; })()""")
        b.reload()
        b.wait(0.8)
        b.ev("JustDoPlan.setRemind({on:true,lead:0,kinds:{prod:true,sport:true,"
             "task:true,school:false,other:false}});true")
        r.check('rappels actives (vraie permission, faux abonnement)', b.ev(
            "JustDoNotif.activate({hour:null}).then(function(x){return x.ok;})") is True)
        b.wait(3.4)
        key = b.ev("localStorage.getItem('__key')")
        debut = int(b.ev("localStorage.getItem('__m')"))
        hhmm = '%02d:%02d' % divmod(debut, 60)
        fin = '%02d:%02d' % divmod(min(1439, debut + 60), 60)
        r.check('titre garde sur l\'appareil', (p.idb('plan') or {}).get('ev', {}).get(
            key, {}).get('n') == 'Révisions maths')
        b.call('ServiceWorker.enable')
        b.wait(0.5)
        regs = [x for x in b.sw_regs if x['scopeURL'].startswith(ORIGIN)]
        r.check('service worker installe', bool(regs), len(b.sw_regs))
        rid = regs[-1]['registrationId']
        w = b.worker('/sw.js')
        # on note les notifications demandees, et on simule une page au premier plan
        w.ev(r"""(function () {
          self.__n = [];
          var real = self.registration.showNotification.bind(self.registration);
          self.registration.showNotification = function (t, o) {
            self.__n.push({ t: t, o: JSON.parse(JSON.stringify(o)) }); return real(t, o); };
          var all = self.clients.matchAll.bind(self.clients);
          self.clients.matchAll = function (o) { return all(o).then(function (l) {
            return self.__front ? l.map(function (c) { return { url: c.url, focused: true,
              visibilityState: 'visible', postMessage: function (m) { c.postMessage(m); },
              focus: function () { return Promise.resolve(); } }; }) : l; }); };
          self.clients.openWindow = function (u) { self.__opened = u; return Promise.resolve(null); };
          return true; })()""")

        def push(data):
            w.ev("self.__n=[];true")
            b.call('ServiceWorker.deliverPushMessage', {
                'origin': ORIGIN, 'registrationId': rid, 'data': json.dumps(data)})
            for _ in range(30):
                n = w.ev("self.__n")
                if n:
                    return n[-1]
                b.wait(0.1)
            return {'t': '', 'o': {}}

        def tap(data, action=''):
            """Clic sur la notification (ou sur son bouton)."""
            return w.ev("(function(){self.__opened='';self.__closed=0;var e=new "
                        "ExtendableEvent('notificationclick');Object.defineProperty(e,"
                        "'notification',{value:{data:%s,close:function(){self.__closed=1;}}});"
                        "Object.defineProperty(e,'action',{value:%s});var p;"
                        "Object.defineProperty(e,'waitUntil',{value:function(x){p=x;}});"
                        "self.dispatchEvent(e);return Promise.resolve(p).then(function(){"
                        "return self.__opened;},function(){return self.__opened;});})()"
                        % (J(data), J(action)))

        now = b.ev("(function(){var d=new Date(),m=+localStorage.getItem('__m');"
                   "return new Date(d.getFullYear(),d.getMonth(),d.getDate(),0,m).getTime();})()")
        base = {'kind': 'plan', 'lang': 'fr', 'key': key, 'at': now, 'end': now + 3600000,
                'focus': True, 'title': 'Just do', 'body': '', 'url': './#plan',
                'tag': 'justdo-plan-' + key}
        b.ev("document.querySelectorAll('.jd-toast').forEach(function(e){e.remove();});"
             "localStorage.removeItem('justdo-plan-remind-log');true")
        n = push(base)
        r.check('sans compte : le titre vient de l\'appareil', n['t'] == 'Révisions maths', n)
        r.check('texte : quand, et de quand a quand', n['o'].get('body', '').endswith(
            hhmm + ' → %02d:%02d' % divmod((debut + 60) % 1440, 60)) or 'Depuis' in n['o'].get('body', ''), n['o'].get('body'))
        r.check('bouton « Lancer un Pomodoro »', [a['title'] for a in n['o'].get(
            'actions', [])] == ['Lancer un Pomodoro'])
        r.check('elle sonne, avec l\'icone de la barre d\'etat',
                n['o'].get('silent') is False and n['o'].get('badge') == 'badge.png')
        b.wait(0.6)
        r.check('notee, pour ne pas la donner deux fois', key in (p.idb('planlog') or {}))
        b.ev("localStorage.setItem('justdo-lang','fr');true")
        n = push(dict(base, key='x|y|1', name='Contrôle d\'histoire', room='B12', focus=False,
                      at=now + 600000 + 86400000, end=None, tag='justdo-plan-x'))
        r.check('avec un compte : titre et salle du serveur', n['t'] ==
                'Contrôle d\'histoire' and n['o']['body'].endswith('· B12'), n['o'].get('body'))
        r.check('pas de bouton Pomodoro hors travail', not n['o'].get('actions'))
        w.ev("self.__front=true")
        n = push(base)
        r.check('appli sous les yeux : notification muette', n['o'].get('silent') is True)
        w.ev("self.__front=false")
        n = push({'kind': 'voeu', 'lang': 'fr', 'day': 'Cours 08:00–12:00 · 17:30 Physique',
                  'title': 'Bonjour', 'body': 'C\'est parti.', 'tag': 'justdo-voeu',
                  'url': './#home'})
        r.check('programme du matin, avec le voeu ajoute par l\'appareil',
                n['t'] == 'Ton programme du jour' and n['o']['body'] ==
                'Cours 08:00–12:00 · 17:30 Physique\n« Je deviens quelqu\'un qui finit »',
                n['o'].get('body'))
        n = push({'kind': 'voeu', 'lang': 'fr', 'title': 'Bonjour', 'body': 'C\'est parti.',
                  'tag': 'justdo-voeu', 'url': './#home'})
        r.check('sans compte : programme lu sur l\'appareil', n['t'] ==
                'Ton programme du jour' and hhmm + ' Révisions maths' in n['o']['body'],
                n['o'].get('body'))

        print('[Clic sur la notification]')
        data = {'justdo': 'plan', 'focus': True, 'key': key, 'url': './#plan'}
        b.ev("setView('home');true")
        b.wait(0.4)
        tap(data)
        b.wait(0.8)
        r.check('appli ouverte : le planning s\'affiche', b.ev(
            "!document.getElementById('plan-view').classList.contains('hidden')"))
        tap(data, 'pomo')
        b.wait(1.0)
        st = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-state')||'{}')")
        r.check('« Lancer un Pomodoro » : minuteur lance', b.ev(
            "!document.getElementById('pomo-view').classList.contains('hidden')") and
            st.get('run') is True and st.get('mode') == 'focus', st)
        r.check('... sur ce creneau', 'Révisions maths' in text(b, '#pomo-view'))
        b.ev("localStorage.removeItem('justdo-pomo-state');"
             "localStorage.removeItem('justdo-pomo-tasks');true")
        b.goto('about:blank')
        op = tap(data)
        r.check('appli fermee : elle s\'ouvre sur le planning', op == BASE + '#plan', op)
        op2 = tap(data, 'pomo')
        r.check('... ou sur le Pomodoro de ce creneau', op2.startswith(BASE + '#focus='), op2)
        b.goto(op2)
        b.wait(1.6)
        st = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-state')||'{}')")
        r.check('Pomodoro lance des l\'ouverture', b.ev(
            "!document.getElementById('pomo-view').classList.contains('hidden')") and
            st.get('run') is True and 'Révisions maths' in text(b, '#pomo-view'), st)
        r.check('adresse nettoyee (pas de relance en rechargeant)',
                '#focus' not in b.ev('location.href'), b.ev('location.href'))
        b.goto(op)
        b.wait(1.0)
        r.check('ouverture directe sur le planning (./#plan)', b.ev(
            "!document.getElementById('plan-view').classList.contains('hidden')"))
    finally:
        errs += b.errors
        b.close()

b.errors = errs
n = r.end(b)
sys.exit(1 if n else 0)
