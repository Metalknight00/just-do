# @version-1.13.0 @parties-2
# Mise a jour depuis la 1.13.0, comme sur le vrai site : une seule adresse, le
# meme navigateur, son service worker et les consignes de cache de GitHub Pages.
# Partie 1 : une vraie journee en 1.13.0 (emploi du temps importe, semaine creee,
# taches, controle, sommeil, cartes, 3 pomodoros), puis la nouvelle version le
# lendemain. Rien n'est perdu, la pause longue n'arrive plus trop tot, un onglet
# reste en 1.13.0 marche encore, l'app s'ouvre hors connexion, et revenir a la
# 1.13.0 reste possible.
# Partie 2 : un focus etait en cours pendant la mise a jour.
# Le lanceur (run.py) sert la 1.13.0 a part, tiree de l'historique git.
# La page croit etre le lundi 4 janvier 2027 a 15:00.
import base64
import sys
from cdp import Report
from outils import (CACHE_NAME, J, V1130_URL, VERSION, annonces, fill, partie,
                    regle)
from outils_appli import Appli, errs, nb
from outils_reprise import ACTUELLE, Relais, dossier
from outils_semaine import COURS

r = Report()
P = '#plan-view '
VUE = "localStorage.setItem('justdo-seen-version','1.13.0');"


def site():
    return Relais(dossier(V1130_URL))


def version(b):
    return b.ev('APP_VERSION')


def memoire(a):
    """Tout ce que l'appli a garde, a la lettre (sans les reperes des tests)."""
    return {k: v for k, v in a.ici.ev('Object.assign({},localStorage)').items() if k.startswith('justdo-')}


def nouvelle(a, relais):
    """Le site passe a la version actuelle, puis l'appli est ouverte."""
    relais.passe_a(ACTUELLE)
    a.ouvre()
    return a.b


def importe(a):
    """Un .ics par le bouton unique de la 1.13.0, puis « Créer ma semaine »."""
    ev = ''
    for d in COURS:
        for i, (de, fin, m, salle, _) in enumerate(COURS[d]):
            ev += ('BEGIN:VEVENT\r\nUID:%d%d@test\r\nDTSTART:2027010%dT%s00\r\nDTEND:2027010%dT%s00\r\n'
                   'RRULE:FREQ=WEEKLY\r\nSUMMARY:%s\r\nLOCATION:%s\r\nEND:VEVENT\r\n' % (
                       d, i, 4 + d, de.replace(':', ''), 4 + d, fin.replace(':', ''), m, salle))
    ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n' + ev + 'END:VCALENDAR\r\n'
    a.va('plan')
    a.clic(P + '[data-act="mode"][data-v="plan"]', 0.6)
    a.b.ev("(function(){var e=document.querySelector('#plan-view input[data-in=\"file\"]'),t=atob(%s),"
           "u=Uint8Array.from(t,function(c){return c.charCodeAt(0);}),dt=new DataTransfer();"
           "dt.items.add(new File([u],'edt.ics',{type:'text/calendar'}));e.files=dt.files;"
           "e.dispatchEvent(new Event('change',{bubbles:true}));return true;})()"
           % J(base64.b64encode(ics.encode()).decode()))
    a.b.until("!!document.querySelector('#plan-view [data-act=\"saveReview\"]')", 10)
    a.b.wait(0.4)
    a.clic(P + '[data-act="saveReview"]', 0.8)
    a.clic(P + '[data-act="generate"]', 0.8)


def pomodoro(a):
    """Un pomodoro en entier, avec le bouton de l'ecran."""
    n = a.stats.get('sessions') or 0
    a.clic('#p-toggle')
    a.passe(1502)
    a.b.until("(JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}').sessions||0)>%d" % n, 8)
    a.b.wait(0.4)


def pause(a):
    a.clic('#p-toggle')
    a.passe(302)
    a.b.until("JSON.parse(localStorage.getItem('justdo-pomo-state')).mode==='focus'", 8)
    a.b.wait(0.4)


def cartes(b, ajoute=False):
    """Les paquets, les cartes et les reponses, lus directement dans la base."""
    if ajoute:
        b.ev("(async()=>{const D=window.JustDoCartes,e=await D.lire();const p=await D.paquet(e,{name:'Capitales'});"
             "await D.ajouter(e,p.id,[{q:'Japon ?',a:'Tokyo'},{q:'Italie ?',a:'Rome'}]);return true;})()")
        b.wait(0.4)
    return b.ev("new Promise((ok,ko)=>{const q=indexedDB.open('justdo-cartes');q.onerror=ko;q.onsuccess=()=>{"
                "const d=q.result,n=Array.from(d.objectStoreNames),o={},t=d.transaction(n);n.forEach(s=>{t.objectStore(s)"
                ".getAll().onsuccess=e=>{o[s]=e.target.result;};});t.oncomplete=()=>{d.close();ok(o);};};})")


if partie(1):
    relais = site()
    with Appli(url=relais.url, extra=VUE, w=1366, h=900) as a:
        print('[Lundi, avec la vraie 1.13.0]')
        r.check('c\'est bien la 1.13.0', version(a.b) == '1.13.0', version(a.b))
        a.b.until("navigator.serviceWorker.getRegistration().then(function(x){return !!(x&&x.active);})", 20)
        a.b.goto(relais.url)
        a.pret()
        r.check('son service worker est en place', a.b.until('!!navigator.serviceWorker.controller', 10) and
                a.b.ev('caches.keys()') == ['justdo-cache-v1.13.0-r1'], a.b.ev('caches.keys()'))
        importe(a)
        fill(a.b, P + '.pl-quick input[name="q"]', 'DM de maths')
        a.b.ev("document.querySelector('#plan-view .pl-quick').requestSubmit();true")
        a.b.wait(0.5)
        a.clic(P + '[data-act="exAdd"]')
        a.clic('dialog[open] [data-sub]')
        fill(a.b, 'dialog[open] [name="date"]', '2027-01-13')
        a.b.ev("document.querySelector('dialog[open] form').requestSubmit();true")
        a.b.wait(0.6)
        a.b.ev("""(function(){var t=Date.now();[0,1,2,3].forEach(function(n){
          data.sleep[iso(addDays(today0(),-n))]={value:n%2?8.25:6.5,cat:null,ts:t};});saveData();return true;})()""")
        fiches = cartes(a.b, ajoute=True)
        a.va('pomo')
        for _ in range(3):
            pomodoro(a)
            pause(a)
        plan0 = a.lit('discipline-plan')
        r.check('une semaine creee, une tache, un controle, 75 minutes de focus, des cartes',
                sum(len(j) for j in plan0['routine']) > 30 and len(plan0['exams']) == 1 and
                'DM de maths' in str(plan0['agenda']) and a.stats['totalMinutes'] == 75 and a.etat['doneCount'] == 3 and
                len(fiches['cards']) == 2, [sum(len(j) for j in plan0['routine']), plan0['agenda'], a.stats])
        vieux = a.fenetre()          # un onglet oublie, encore ouvert demain
        vieux.goto(relais.url)
        vieux.until("!!document.getElementById('rk-chip') && !document.getElementById('boot')", 15)
        avant = memoire(a)
        r.check('aucune erreur avant la mise a jour', not a.b.errors and not vieux.errors, a.b.errors + vieux.errors)
        a.croix()
        a.passe(26 * 3600)

        print('[Mardi, le site est passe a la version actuelle]')
        b = nouvelle(a, relais)
        r.check('nouvelle version des la premiere ouverture', version(b) == VERSION, version(b))
        rates = [x for x in relais.vus if x[1] not in (200, 304)]
        r.check('tous les fichiers demandes existent (%d)' % len(relais.vus), len(relais.vus) > 45 and not rates, rates)
        r.check('la fenetre des nouveautes montre ce qui est sorti depuis, et rien d\'autre', b.until(
            "!!document.getElementById('maj-ov')", 8) and a.tous('.maj-sec .maj-v') == annonces('1.13.0'),
            a.tous('.maj-sec .maj-v'))
        b.wait(1.0)
        b.shot('reprise-1130-1-nouveautes')
        a.clic('#maj-ok', 0.8)
        apres = memoire(a)
        change = sorted(k for k in set(avant) | set(apres) if avant.get(k) != apres.get(k))
        r.check('tout ce qui etait note est intact, a la lettre pres', set(change) <= {
            'justdo-seen-version', 'justdo-last-view', 'justdo-visits', 'justdo-pomo-state'}, change)
        r.check('les cartes aussi', cartes(b) == fiches)
        r.check('l\'ancien cache est remplace par le nouveau', b.until(
            "caches.keys().then(function(l){return l.join()===%s;})" % J(CACHE_NAME), 20), b.ev('caches.keys()'))

        print('[Le Pomodoro]')
        a.va('pomo')
        r.check('3 faits hier : aujourd\'hui, on repart du premier', 'Pomodoro 1 sur 4' in a.t('.pomo-round'),
                a.t('.pomo-round'))
        pomodoro(a)
        r.check('et sa pause est une pause courte (avant : 15 minutes)', a.etat['mode'] == 'short' and
                a.etat['rem'] == 300, a.etat)
        r.check('les minutes d\'hier sont toujours la', a.stats['totalMinutes'] == 100 and
                a.stats['minByDay'].get('2027-01-04') == 75, a.stats['minByDay'])

        print('[Le planning]')
        a.va('plan')
        r.check('sa semaine est la meme, et trop chargee : « Alléger » est propose',
                a.lit('discipline-plan')['routine'] == plan0['routine'] and 'plages de concentration' in a.t('.pl-light'),
                a.t('.pl-light'))
        r.check('une seule question a la fois', not a.t('.pl-holi-ask'), a.t('.pl-holi-ask'))
        b.shot('reprise-1130-2-planning')
        a.clic(P + '[data-act="lightNo"]', 0.5)
        r.check('... la zone des vacances vient ensuite', 'Zone A' in a.t('.pl-holi-ask'), a.t('.pl-holi-ask'))
        regle(b)
        lignes = {k: a.t('#rg-l-' + k) for k in ('heures', 'sport', 'revisions')}
        r.check('« Régler ma semaine » montre ses reglages de la 1.13.0', '06:30' in lignes['heures'] and
                '22:30' in lignes['heures'] and '3' in lignes['sport'], lignes)
        plan1 = a.lit('discipline-plan')
        r.check('regarder ne change rien', plan1['routine'] == plan0['routine'] and plan1['exams'] == plan0['exams'] and
                plan1['agenda'] == plan0['agenda'] and plan1['timetable'] == plan0['timetable'])

        print('[L\'onglet oublie, encore en 1.13.0]')
        vieux.call('Page.bringToFront')
        r.check('il tourne toujours avec son ancienne version', version(vieux) == '1.13.0')
        for vue in ('home', 'pomo', 'prog', 'settings', 'sleep', 'plan'):
            vieux.ev("setView(%s);true" % J(vue))
            vieux.wait(0.4)
        vieux.ev("data.sleep[iso(addDays(today0(),-6))]={value:7,cat:null,ts:Date.now()};saveData();true")
        r.check('il s\'utilise sans erreur', not vieux.errors, vieux.errors)
        b.call('Page.bringToFront')
        b.goto(relais.url)
        a.pret()
        r.check('ce qu\'il a note arrive dans l\'autre, rien d\'autre n\'a bouge', '2026-12-30' in a.lit('data')['sleep'] and
                a.lit('discipline-plan')['routine'] == plan0['routine'] and a.stats['totalMinutes'] == 100,
                [sorted(a.lit('data')['sleep']), a.stats])

        print('[Hors connexion]')
        relais.passe_a(None)
        b.goto(relais.url)
        a.pret()
        r.check('l\'app s\'ouvre, dans sa nouvelle version', version(b) == VERSION, version(b))
        a.va('plan')
        a.clic(P + '[data-act="view"][data-v="week"]', 0.6)
        r.check('la semaine en grille aussi', b.ev("document.querySelectorAll('#plan-view .pl-wev').length") > 30)
        b.shot('reprise-1130-3-hors-connexion')
        reste = b.ev("""(async function(){var c=await caches.open(%s), o=[];
          for (var q of await c.keys()) { var x=await (await c.match(q)).text();
            if (/v=1\\.13\\.0|cache-v1\\.13|APP_VERSION = '1\\.13/.test(x)) o.push(q.url); }
          return o;})()""" % J(CACHE_NAME))
        r.check('rien de l\'ancienne version ne reste pour le mode hors connexion', not reste, reste)
        autres = [e for e in b.errors if 'ERR_' not in e and 'Failed to fetch' not in e]
        r.check('aucune autre erreur que l\'absence de reseau', not autres, autres)
        b.errors[:] = []

        print('[Si la 1.13.0 devait revenir en ligne]')
        relais.passe_a(dossier(V1130_URL))
        b.goto(relais.url)
        a.pret()
        p = a.lit('discipline-plan')
        a.va('plan')
        a.va('pomo')
        r.check('elle s\'ouvre avec tout ce qui etait note', version(b) == '1.13.0' and p['routine'] == plan0['routine'] and
                p['exams'] == plan0['exams'] and a.stats['totalMinutes'] == 100 and cartes(b) == fiches,
                [version(b), a.stats.get('totalMinutes')])
        errs.extend(b.errors + vieux.errors)
    relais.http.shutdown()

if partie(2):
    def pendant(tel, fermee):
        """Un focus lance en 1.13.0 tourne depuis 10 minutes, l'appli est fermee
        « fermee » secondes, puis rouverte dans la nouvelle version."""
        relais = site()
        a = Appli(tel=tel, url=relais.url, extra=VUE)
        a.va('pomo')
        a.clic('#p-toggle')
        a.passe(600)
        a.b.wait(1.2)
        avant = a.b.errors[:]
        a.croix(fermee)
        nouvelle(a, relais)
        a.b.until("!!document.getElementById('maj-ov')", 8)
        a.b.wait(0.8)
        a.clic('#maj-ok', 0.8)
        return relais, a, avant

    for nom, tel in (('ordinateur', False), ('telephone', True)):
        print('[Un focus en cours pendant la mise a jour : %s]' % nom)
        relais, a, e0 = pendant(tel, 300)
        with a:
            e = a.etat
            r.check('il continue, avec le bon temps restant', version(a.b) == VERSION and e['run'] and
                    e['mode'] == 'focus' and 560 < e['rem'] < 601, e)
            a.passe(602)
            r.check('il se termine et compte une seule fois', a.b.until(
                "(JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}').totalMinutes||0)>0", 8) and
                a.stats['totalMinutes'] == 25 and a.stats['sessions'] == 1, a.stats)
            r.check('aucune erreur', not (e0 + a.b.errors), e0 + a.b.errors)
        relais.http.shutdown()

    print('[Fini pendant que l\'appli etait fermee]')
    relais, a, e0 = pendant(False, 7200)
    with a:
        r.check('ses 25 minutes sont gardees, et la pause est courte', a.stats.get('totalMinutes') == 25 and
                a.etat['mode'] == 'short' and not a.etat['run'], [a.stats, a.etat])
        r.check('le compteur commence a un', nb(a.b.ev(
            "(setView('pomo'),document.querySelector('.pomo-round').innerText)")) ==
            'Encore 3 pomodoros avant la pause longue', a.t('.pomo-round'))
        r.check('aucune erreur', not (e0 + a.b.errors), e0 + a.b.errors)
    relais.http.shutdown()


class F:
    errors = errs


sys.exit(1 if r.end(F) else 0)
