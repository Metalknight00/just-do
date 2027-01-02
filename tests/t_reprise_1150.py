# @version-1.15.0 @parties-2
# Mise a jour depuis la 1.15.0, comme sur le vrai site : une seule adresse, le
# meme navigateur, son service worker et les consignes de cache de GitHub Pages.
# Partie 1 : une journee faite avec la 1.15.0 (taches, une etoile, une tache
# barree, un controle, un pomodoro, des cartes), puis la nouvelle version le
# lendemain. Rien n'est perdu, l'app propose les importantes du jour, un onglet
# reste en 1.15.0 marche encore, l'app s'ouvre hors connexion, et revenir a la
# 1.15.0 reste possible.
# Partie 2 : la meme chose au telephone, en mode Liste, puis en mode minimal.
# Le lanceur (run.py) sert la 1.15.0 a part, tiree de l'historique git.
# La page croit etre le lundi 4 janvier 2027 a 16:20.
import sys
from cdp import Report
from outils import CACHE_NAME, J, V1150_URL, VERSION, annonces, fill, has, partie
from outils_appli import Appli, errs, met
from outils_reprise import ACTUELLE, Relais, dossier
from outils_semaine import LUNDI, controle, semaine, tache

r = Report()
P = '#plan-view '
VUE = "localStorage.setItem('justdo-seen-version','1.15.0');"
MARDI = '2027-01-05'
PERMIS = {'justdo-seen-version', 'justdo-last-view', 'justdo-visits', 'justdo-pomo-state'}


def version(b):
    return b.ev('APP_VERSION')


def memoire(a):
    return {k: v for k, v in a.ici.ev('Object.assign({},localStorage)').items() if k.startswith('justdo-')}


def ajoute(a, titre):
    fill(a.b, P + '.pl-quick input[name="q"]', titre)
    a.b.ev("document.querySelector('#plan-view .pl-quick').requestSubmit();true")
    a.b.wait(0.4)


def ligne(a, titre, sel):
    a.b.ev("[...document.querySelectorAll('#plan-view .pl-task')].find(x=>x.querySelector('.pl-task-t').innerText"
           "===%s).querySelector(%s).click();true" % (J(titre), J(sel)))
    a.b.wait(0.5)


def cartes(b, ajoute=False):
    if ajoute:
        b.ev("(async()=>{const D=window.JustDoCartes,e=await D.lire();const p=await D.paquet(e,{name:'Capitales'});"
             "await D.ajouter(e,p.id,[{q:'Japon ?',a:'Tokyo'},{q:'Italie ?',a:'Rome'}]);return true;})()")
        b.wait(0.4)
    return b.ev("new Promise((ok,ko)=>{const q=indexedDB.open('justdo-cartes');q.onerror=ko;q.onsuccess=()=>{"
                "const d=q.result,n=Array.from(d.objectStoreNames),o={},t=d.transaction(n);n.forEach(s=>{t.objectStore(s)"
                ".getAll().onsuccess=e=>{o[s]=e.target.result;};});t.oncomplete=()=>{d.close();ok(o);};};})")


def nouvelle(a, relais):
    """Le lendemain matin, le site est passe a la version actuelle."""
    a.croix()
    a.passe(15 * 3600 + 2400)          # mardi, 8 h 00
    relais.passe_a(ACTUELLE)
    a.ouvre()
    r.check('nouvelle version des la premiere ouverture', version(a.b) == VERSION, version(a.b))
    rates = [x for x in relais.vus if x[1] not in (200, 304)]
    r.check('tous les fichiers demandes existent (%d)' % len(relais.vus), len(relais.vus) > 45 and not rates, rates)
    r.check('la fenetre des nouveautes montre ce qui est sorti depuis, et rien d\'autre', a.b.until(
        "!!document.getElementById('maj-ov')", 8) and a.tous('.maj-sec .maj-v') == annonces('1.15.0'),
        a.tous('.maj-sec .maj-v'))


def intact(a, avant, en_plus=()):
    apres = memoire(a)
    change = sorted(k for k in set(avant) | set(apres) if avant.get(k) != apres.get(k))
    r.check('tout ce qui etait note est intact, a la lettre pres', set(change) <= PERMIS | set(en_plus), change)


if partie(1):
    relais = Relais(dossier(V1150_URL))
    with Appli(url=relais.url, w=1366, h=900, depart=(2027, 1, 4, 16, 20), vue='plan', extra=VUE + met(
            discipline_plan=semaine(exams=[controle('2027-01-07')]))) as a:
        print('[Lundi, avec la vraie 1.15.0]')
        r.check('c\'est bien la 1.15.0, sans les importantes du jour', version(a.b) == '1.15.0' and
                not has(a.b, P + '.dj-jour'), version(a.b))
        a.b.until("navigator.serviceWorker.getRegistration().then(function(x){return !!(x&&x.active);})", 20)
        a.b.goto(relais.url)
        a.pret()
        r.check('son service worker est en place', a.b.until('!!navigator.serviceWorker.controller', 10) and
                a.b.ev('caches.keys()') == ['justdo-cache-v1.15.0-r1'], a.b.ev('caches.keys()'))
        a.va('plan')
        for x in ('DM de maths', 'Ranger mon sac', 'Lire 10 pages', 'Trier mes photos'):
            ajoute(a, x)
        ligne(a, 'Ranger mon sac', '.pl-chk')
        ligne(a, 'Trier mes photos', '.pl-strike')
        a.clic(P + '[data-act="mode"][data-v="list"]', 0.5)
        ligne(a, 'Lire 10 pages', '.pl-star')
        a.clic(P + '[data-act="mode"][data-v="plan"]', 0.5)
        fiches = cartes(a.b, ajoute=True)
        a.va('pomo')
        a.clic('#p-toggle')
        a.passe(1502)
        a.b.until("(JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}').sessions||0)>0", 8)
        plan0 = a.lit('discipline-plan')
        lundi = {x['title']: x for x in plan0['agenda'][LUNDI]}
        r.check('quatre taches : une faite, une barree, une etoilee, et un pomodoro', len(lundi) == 4 and
                lundi['Ranger mon sac']['done'] and lundi['Trier mes photos']['struck'] and
                lundi['Lire 10 pages'].get('top') and a.stats['totalMinutes'] == 25, [lundi, a.stats])
        vieux = a.fenetre()          # un onglet oublie, encore ouvert demain
        vieux.goto(relais.url)
        vieux.until("!!document.getElementById('rk-chip') && !document.getElementById('boot')", 15)
        avant = memoire(a)
        r.check('aucune erreur avant la mise a jour', not a.b.errors and not vieux.errors, a.b.errors + vieux.errors)

        print('[Mardi, la nouvelle version]')
        nouvelle(a, relais)
        b = a.b
        b.wait(0.8)
        b.shot('reprise-1150-1-nouveautes')
        a.clic('#maj-ok', 0.8)
        intact(a, avant)
        r.check('les cartes aussi', cartes(b) == fiches)
        r.check('l\'app reste complete : ni mode minimal, ni question du debut', a.lit('minimal') is None and
                not has(b, '#dp-ov') and has(b, '#home-view #hm-log-slot') and not has(b, '#home-view .mn'))
        r.check('l\'ancien cache est remplace par le nouveau', b.until(
            "caches.keys().then(function(l){return l.join()===%s;})" % J(CACHE_NAME), 20), b.ev('caches.keys()'))
        a.va('plan')
        imp = a.tous(P + '.dj-jour .dj-imp b')
        r.check('les importantes : ce qui n\'a pas ete fait hier, l\'etoile d\'abord, jamais la tache barree',
                'Lire 10 pages' in imp and 'DM de maths' in imp and len(imp) == 3 and 'Trier mes photos' not in imp, imp)
        r.check('regarder ne change rien', a.lit('discipline-plan')['agenda'] == plan0['agenda'] and a.lit('jours') is None)
        b.shot('reprise-1150-2-planning')
        a.clic(P + '[data-act="jrOui"]', 0.5)
        auj = {x['title']: x for x in a.lit('discipline-plan')['agenda'].get(MARDI, [])}
        r.check('« Ça me va » : elles sont a aujourd\'hui', {'Lire 10 pages', 'DM de maths'} <= set(auj) and
                a.lit('jours')['d'][MARDI]['n'] == 3, auj)

        print('[L\'onglet oublie, encore en 1.15.0]')
        vieux.call('Page.bringToFront')
        r.check('il tourne toujours avec son ancienne version', version(vieux) == '1.15.0')
        for vue in ('home', 'pomo', 'prog', 'settings', 'plan', 'sleep'):
            vieux.ev("setView(%s);true" % J(vue))
            vieux.wait(0.4)
        vieux.ev("data.sleep[iso(addDays(today0(),-3))]={value:7,cat:null,ts:Date.now()};saveData();true")
        r.check('il s\'utilise sans erreur', not vieux.errors, vieux.errors)
        b.call('Page.bringToFront')
        b.goto(relais.url)
        a.pret()
        a.va('plan')
        r.check('ce qu\'il a note arrive ici, et le choix du jour est intact', '2027-01-02' in a.lit('data')['sleep'] and
                a.t(P + '.dj-ring b') == '0/3', [sorted(a.lit('data')['sleep']), a.t(P + '.dj-jour')])
        a.b.ev("[...document.querySelectorAll('#plan-view .dj-imp li')].find(x=>/DM de maths/.test(x.innerText))"
               ".querySelector('.pl-chk').click();true")
        b.wait(0.5)
        r.check('une de faite', a.t(P + '.dj-jour h4') == 'Encore 2 pour réussir ta journée', a.t(P + '.dj-jour'))

        print('[Hors connexion]')
        relais.passe_a(None)
        b.goto(relais.url)
        a.pret()
        a.va('plan')
        r.check('l\'app s\'ouvre, dans sa nouvelle version, avec sa nouvelle page', version(b) == VERSION and
                a.t(P + '.dj-ring b') == '1/3' and b.ev(
                    "getComputedStyle(document.querySelector('#plan-view .dj-hero')).display") == 'grid', a.t(P + '.dj-hero'))
        reste = b.ev("""(async function(){var c=await caches.open(%s), o=[];
          for (var q of await c.keys()) { var x=await (await c.match(q)).text();
            if (/v=1\\.15\\.0|cache-v1\\.15|APP_VERSION = '1\\.15/.test(x)) o.push(q.url); }
          return o;})()""" % J(CACHE_NAME))
        r.check('rien de l\'ancienne version ne reste pour le mode hors connexion', not reste, reste)
        autres = [e for e in b.errors if 'ERR_' not in e and 'Failed to fetch' not in e]
        r.check('aucune autre erreur que l\'absence de reseau', not autres, autres)
        b.errors[:] = []

        print('[Si la 1.15.0 devait revenir en ligne]')
        relais.passe_a(dossier(V1150_URL))
        b.goto(relais.url)
        a.pret()
        a.va('plan')
        p = a.lit('discipline-plan')
        r.check('elle s\'ouvre avec tout ce qui etait note', version(b) == '1.15.0' and p['routine'] == plan0['routine'] and
                {'Lire 10 pages', 'DM de maths'} <= {x['title'] for x in p['agenda'][MARDI]} and
                a.stats['totalMinutes'] == 25 and cartes(b) == fiches, [version(b), p['agenda']])
        errs.extend(b.errors + vieux.errors)
    relais.http.shutdown()

if partie(2):
    relais = Relais(dossier(V1150_URL))
    LISTE = {'version': 2, 'mode': 'list', 'config': {}, 'exams': [], 'agenda': {LUNDI: [
        tache(), tache('a2', 'Exposé', top=True), tache('a3', 'Lire 10 pages', cat='hobby', done=True)]}}
    with Appli(tel=True, url=relais.url, depart=(2027, 1, 4, 16, 20), vue='plan', extra=VUE + met(
            discipline_plan=LISTE)) as a:
        print('[Au telephone, en mode Liste]')
        r.check('la liste de la 1.15.0', version(a.b) == '1.15.0' and a.tous(P + '.pl-ltop .pl-task-t') == ['Exposé'])
        avant = memoire(a)
        nouvelle(a, relais)
        a.clic('#maj-ok', 0.8)
        # la Liste reporte d'elle-meme ce qui n'etait pas fait, comme avant
        intact(a, avant, ('justdo-discipline-plan', 'justdo-jours'))
        a.va('plan')
        ag = a.lit('discipline-plan')['agenda']
        r.check('ce qui n\'etait pas fait passe a aujourd\'hui, comme avant', a.tous(P + '.pl-ltop .pl-task-t') ==
                ['Exposé'] and a.tous(P + '.pl-ltoday .pl-task-t') == ['DM de maths'] and
                [x['title'] for x in ag[LUNDI]] == ['Lire 10 pages'], ag)
        r.check('rien ne deborde', a.b.ev('document.documentElement.scrollWidth<=innerWidth'))
        ligne(a, 'DM de maths', '.pl-star')
        ligne(a, 'DM de maths', '.pl-chk')
        ligne(a, 'Exposé', '.pl-chk')
        a.b.wait(0.6)
        r.check('les importantes faites : journee reussie', a.lit('jours')['d'][MARDI]['w'] == 1 and
                'Journée réussie' in a.t(P + '.pl-ltop'), [a.lit('jours'), a.t(P + '.pl-ltop')])

        print('[En mode minimal, puis si la 1.15.0 devait revenir]')
        plan = a.lit('discipline-plan')
        a.va('settings')
        a.clic('[data-mn="bascule"]', 0.8)
        r.check('le mode minimal montre la meme journee, sans rien changer', 'Journée réussie' in a.t('#home-view .mn-une') and
                a.lit('discipline-plan') == plan, a.t('#home-view .mn-une'))
        relais.passe_a(dossier(V1150_URL))
        a.b.goto(relais.url)
        a.pret()
        r.check('l\'ancienne version ignore ce mode : toute l\'app est la', version(a.b) == '1.15.0' and a.b.ev(
            "getComputedStyle(document.querySelector('#tabbar')).display") != 'none' and has(a.b, '#home-view #hm-log-slot') and
            a.lit('discipline-plan')['agenda'] == plan['agenda'], version(a.b))
        errs.extend(a.b.errors)
    relais.http.shutdown()


class F:
    errors = errs


sys.exit(1 if r.end(F) else 0)
