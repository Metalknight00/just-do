# @version-1.11.0
# Mise a jour depuis la 1.11.0, comme sur le vrai site : une seule adresse, le
# meme navigateur, son service worker et les consignes de cache de GitHub Pages.
# Quelqu'un se sert vraiment de la 1.11.0, puis l'adresse passe a la version
# actuelle, comme apres une publication : rien n'est perdu, les cartes de
# revision arrivent, un onglet reste ouvert ne casse pas, l'app s'ouvre hors
# connexion. Et si la 1.11.0 devait revenir en ligne, rien ne serait perdu.
# Le lanceur (run.py) sert la 1.11.0 a part, tiree de l'historique git.
# La page croit etre le lundi 4 janvier 2027 a 15:00.
import hashlib
import http.server
import json
import sys
import threading
import urllib.error
import urllib.request
from cdp import Browser, Report
from outils import (AVANCE, BASE, CACHE_NAME, DEPART_FAIT, FETE_VUE, J, V1110_URL,
                    VERSION, annonces, avance, fill, has, horloge_le, mock_supabase)
from outils_cartes import ALERTES, SANS_INTERNET, Page, note
from outils_synchro import nouvel_onglet

r = Report()
P = '#plan-view '
# par son numero : sous Windows, « localhost » fait attendre chaque fichier
ANCIENNE = V1110_URL.rsplit('/', 1)[0].replace('localhost', '127.0.0.1') + '/'
ACTUELLE = BASE.replace('localhost', '127.0.0.1')


class Relais:
    """Une seule adresse, comme celle du vrai site. cible : la version servie ;
    None : plus de reseau. vus : [(fichier demande, reponse)].
    GitHub laisse les navigateurs garder un fichier 10 minutes sans rien
    redemander ; ici 5 secondes, car des jours passent entre deux versions."""

    def __init__(self, cible):
        self.cible, self.vus = cible, []
        relais = self

        class H(http.server.BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def log_message(self, *a):
                pass

            def do_GET(self):
                if not relais.cible:
                    self.close_connection = True
                    self.connection.close()
                    return
                try:
                    with urllib.request.urlopen(relais.cible + self.path[1:], timeout=20) as q:
                        code, genre, corps = 200, q.headers['Content-Type'], q.read()
                except urllib.error.HTTPError as e:
                    code, genre, corps = e.code, 'text/plain', b''
                sceau = '"%s"' % hashlib.md5(corps).hexdigest()
                if code == 200 and self.headers.get('If-None-Match') == sceau:
                    code, corps = 304, b''
                relais.vus.append((self.path, code))
                self.send_response(code)
                self.send_header('Content-Type', genre)
                self.send_header('Cache-Control', 'max-age=5')
                self.send_header('ETag', sceau)
                self.send_header('Content-Length', str(len(corps)))
                self.end_headers()
                self.wfile.write(corps)

        class S(http.server.ThreadingHTTPServer):
            request_queue_size = 128

            def handle_error(self, *a):
                pass

        self.http = S(('127.0.0.1', 0), H)
        self.url = 'http://localhost:%d/' % self.http.server_address[1]
        threading.Thread(target=self.http.serve_forever, daemon=True).start()


class Onglet(Page):
    """Un onglet du navigateur de cette personne."""

    def __init__(self, b):
        self.b = b
        mock_supabase(b)
        for src in (horloge_le('2027-01-04'), AVANCE, ALERTES):
            b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})

    def ouvre(self):
        """Ouvre l'app normalement (reload() sauterait le service worker), dans
        l'onglet de devant : cache, le navigateur retient ses animations."""
        self.b.call('Page.bringToFront')
        self.b.goto(relais.url)
        self.pret()

    def memoire(self):
        return self.b.ev('Object.assign({},localStorage)')

    def lit(self, k):
        return self.b.ev("JSON.parse(localStorage.getItem(%s)||'null')" % J('justdo-' + k))

    def version(self):
        return self.b.ev('APP_VERSION')


def mn(h):
    return int(h[:-3]) * 60 + int(h[-2:])


def planning():
    """Emploi du temps deja enregistre, au format de l'appli."""
    cours = [(0, '08:00', '10:00', 'Géographie'), (1, '09:00', '11:00', 'Physique'),
             (3, '10:15', '12:15', 'Géographie')]
    week = [[{'id': 's%d' % d, 'type': 'prod', 'title': 'Plage de concentration',
              'start': mn('17:30'), 'end': mn('19:00'), 'gen': True, 'auto': True}]
            for d in range(7)]
    return {'version': 2, 'wk': 1, 'mode': 'plan', 'updated': 1, 'agenda': {},
            'config': {'wake': '06:45', 'sleep': '23:00', 'dinner': '19:30', 'travel': 20,
                       'sportCount': 3, 'focusMax': 2, 'holiZone': 'Zone C', 'hobbies': []},
            'timetable': {'source': 'manual', 'updated': 1, 'classes': [
                {'id': 'k%d' % i, 'day': d, 'start': mn(s), 'end': mn(e), 'subject': m,
                 'room': 'B12', 'color': ''} for i, (d, s, e, m) in enumerate(cours)]},
            'routine': week}


relais = Relais(ANCIENNE)
b = Browser(1280, 900, extra=(SANS_INTERNET,))
try:
    print('[Des jours d\'usage, avec la vraie 1.11.0]')
    pg = Onglet(b)
    b.goto(relais.url)
    b.ev("localStorage.setItem('justdo-lang','fr');localStorage.setItem('justdo-seen-version','1.11.0');"
         + DEPART_FAIT + FETE_VUE + "localStorage.setItem('justdo-discipline-plan',%s);true" % J(J(planning())))
    pg.ouvre()
    r.check('c\'est bien la 1.11.0', pg.version() == '1.11.0', pg.version())
    b.until("navigator.serviceWorker.getRegistration().then(function(x){return !!(x&&x.active);})", 20)
    pg.ouvre()
    r.check('son service worker est en place', b.until('!!navigator.serviceWorker.controller', 10) and
            b.ev('caches.keys()') == ['justdo-cache-v1.11.0-r1'], b.ev('caches.keys()'))
    b.ev("""(function(){
      var j=function(n){return iso(addDays(today0(),-n));}, t=Date.now();
      [0,1,2,3,4,5,8,9].forEach(function(n){
        data.sleep[j(n)]={value:n%2?8.25:6.5,cat:null,ts:t};});
      data.gym[j(1)]={value:1,cat:'push',cats:['push','cardio'],ts:t};
      data.prod[j(2)]={value:2.5,cat:null,ts:t};
      saveData();openCustom('');return true;})()""")
    b.wait(0.3)
    fill(b, '#cfg-body .cfg-in', 'Code de la route')
    pg.clic('#cfg-body [data-type="number"]')
    pg.clic('#cfg-body [data-act="save"]', 0.6)
    pg.clic('#fab')
    fill(b, '#e-num', '31')
    pg.clic('#e-save')
    pg.va('plan')
    pg.clic(P + '[data-act="exAdd"]')
    pg.clic('dialog[open] [data-sub="Géographie"]')
    fill(b, 'dialog[open] [name="topic"]', 'Les capitales')
    fill(b, 'dialog[open] [name="date"]', '2027-01-13')
    b.wait(0.2)
    pg.valide()
    b.ev("JustDoVoeu.ask();true")
    b.wait(0.8)
    fill(b, '#voeu-ov .voeu-in', 'Avoir mon bac avec mention')
    pg.clic('#voeu-ov [data-save]', 0.8)
    pg.va('home')
    pg.clic('#hm-cd-slot .cd-add.sm')
    fill(b, 'dialog[open] [name="name"]', 'Vacances')
    fill(b, 'dialog[open] [name="date"]', '2027-02-06')
    pg.valide()
    b.ev("window.pomoStartFocus();true")
    b.wait(0.5)
    avance(b, 1501)
    r.check('un Pomodoro de 25 minutes', b.until(
        "JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}').totalMinutes===25", 8))
    b.wait(4.0)
    # un onglet oublie, toujours ouvert pendant la mise a jour
    vieux = Onglet(nouvel_onglet(b))
    vieux.ouvre()
    vieux.va('plan')
    pg.va('home')
    pg.ouvre()
    b.wait(1.5)
    serie = b.ev('JustDoSerie.get().count')
    avant = pg.memoire()
    r.check('un controle et ses revisions, un score, un voeu, un compte a rebours, des succes, une serie',
            len(pg.lit('discipline-plan')['exams']) == 1 and len(pg.lit('discipline-plan')['agenda']) >= 2 and
            '31' in avant['justdo-data'] and 'bac' in avant['justdo-voeu'] and 'Vacances' in avant['justdo-countdown']
            and len(pg.lit('succes')) >= 3 and serie >= 6, [len(avant), serie])
    r.check('aucune erreur avant la mise a jour', not b.errors, b.errors)

    print('[Le site passe a la version actuelle]')
    relais.cible, relais.vus = ACTUELLE, []
    pg.ouvre()
    r.check('nouvelle version des la premiere ouverture', pg.version() == VERSION, pg.version())
    rates = [x for x in relais.vus if x[1] not in (200, 304)]
    r.check('tous les fichiers demandes existent (%d)' % len(relais.vus), len(relais.vus) > 40 and not rates, rates)
    r.check('la fenetre des nouveautes montre ce qui est sorti depuis, et rien d\'autre', b.until(
        "!!document.getElementById('maj-ov')", 8) and b.ev(
        "Array.from(document.querySelectorAll('.maj-sec .maj-v')).map(function(e){return e.textContent;})")
        == annonces('1.11.0'), annonces('1.11.0'))
    b.wait(1.0)
    b.shot('reprise-1110-1-nouveautes')
    pg.clic('#maj-ok', 0.8)
    apres = pg.memoire()
    change = sorted(k for k in set(avant) | set(apres) if avant.get(k) != apres.get(k))
    r.check('tout ce qu\'il avait note est intact, a la lettre pres', change == ['justdo-seen-version'], change)
    r.check('la serie de %d jours aussi' % serie, b.ev('JustDoSerie.get().count') == serie)
    r.check('l\'ancien cache est remplace par le nouveau', b.until(
        "caches.keys().then(function(l){return l.join()===%s;})" % J(CACHE_NAME), 20), b.ev('caches.keys()'))
    r.check('succes deja gagnes : pas de nouvelle pluie de messages', not has(b, '.sc-pop'))

    print('[Il se met aux cartes]')
    pg.va('cartes')
    r.check('l\'onglet Cartes est la, vide', 'Apprends une fois' in pg.t('.fc-start'), pg.t('#cartes-view')[:90])
    b.shot('reprise-1110-2-cartes')
    pg.paquet('Capitales', [('Japon ?', 'Tokyo'), ('Italie ?', 'Rome'), ('Pérou ?', 'Lima')])
    pg.va('plan')
    b.ev("document.querySelector('#plan-view .pl-exc').click();true")
    b.wait(0.4)
    pg.clic('[data-fcx-a="lier"]', 0.5)
    b.ev("document.querySelector('dialog[open] [name=\"k\"]').checked=true;true")
    pg.valide(0.6)
    r.check('son paquet est relie au controle note en 1.11.0', '0 vue sur 3' in pg.t('.fcx'), pg.t('.fcx'))
    pg.ferme()
    pg.va('home')
    r.check('l\'accueil les annonce', 'à réviser' in pg.t('#hm-fc-slot'), pg.t('#hm-fc-slot'))
    pg.clic('#hm-fc-slot [data-fcx-a="tout"]', 0.6)
    for _ in range(3):
        note(pg, 4)
    pg.ferme()
    n = len(pg.base()['logs'])
    r.check('il revise, ses reponses sont gardees', n == 3, n)
    plan0, plan1 = json.loads(avant['justdo-discipline-plan']), pg.lit('discipline-plan')
    r.check('le planning et les autres notes n\'ont pas bouge', plan1 == plan0 and all(
        pg.memoire().get('justdo-' + k) == avant['justdo-' + k] for k in ('data', 'cfg', 'voeu', 'pomo-stats',
                                                                         'countdown', 'succes')))

    print('[L\'onglet oublie, encore en 1.11.0]')
    v = vieux.b
    v.call('Page.bringToFront')
    r.check('il tourne toujours avec son ancienne version', vieux.version() == '1.11.0')
    for vue in ('home', 'pomo', 'meth', 'settings', 'sleep', 'plan'):
        vieux.va(vue)
    v.ev("data.sleep[iso(addDays(today0(),-6))]={value:7,cat:null,ts:Date.now()};saveData();true")
    vieux.clic(P + '[data-act="editTT"]')
    r.check('la grille de l\'emploi du temps, chargee a la demande, s\'ouvre', v.until(
        "!!document.querySelector('.gr-pal button')", 8))
    r.check('il s\'utilise sans erreur', not b.errors, b.errors)
    pg.ouvre()
    r.check('ce qu\'il a note arrive dans l\'autre, les cartes n\'ont pas bouge',
            '2026-12-29' in pg.lit('data')['sleep'] and len(pg.base()['logs']) == n, list(pg.lit('data')['sleep']))

    print('[Hors connexion]')
    relais.cible = None
    pg.ouvre()
    r.check('l\'app s\'ouvre, dans sa nouvelle version', pg.version() == VERSION, pg.version())
    pg.va('cartes')
    r.check('ses cartes sont la', 'Capitales' in pg.t('.fc-deck') and len(pg.base()['logs']) == n, pg.t('#cartes-view')[:120])
    vieille = b.ev("""(async function(){
      var c=await caches.open(%s), o=[];
      for (var q of await c.keys()) {
        var x=await (await c.match(q)).text();
        o.push([q.url.replace(location.origin,''), x.length, x.indexOf('1.11.0')>=0 && /v=1\\.11\\.0|cache-v1\\.11|APP_VERSION = '1\\.11/.test(x)]);
      }
      return o;})()""" % J(CACHE_NAME))
    r.check('rien de l\'ancienne version ne reste pour le mode hors connexion',
            len(vieille) > 40 and not [x[0] for x in vieille if x[2]], [x[0] for x in vieille if x[2]])
    autres = [e for e in b.errors if 'ERR_' not in e and 'Failed to fetch' not in e]
    r.check('aucune autre erreur que l\'absence de reseau', not autres, autres)
    b.errors = []

    print('[Si la 1.11.0 devait revenir en ligne]')
    relais.cible = ANCIENNE
    pg.ouvre()
    r.check('elle s\'ouvre avec toutes les notes', pg.version() == '1.11.0' and
            pg.lit('discipline-plan')['exams'] == plan0['exams'] and pg.lit('voeu') == json.loads(avant['justdo-voeu']))
    relais.cible = ACTUELLE
    pg.ouvre()
    pg.va('cartes')
    r.check('puis la version actuelle retrouve les cartes et les reponses', pg.version() == VERSION and
            'Capitales' in pg.t('.fc-deck') and len(pg.base()['logs']) == n)
finally:
    z = r.end(b)
    b.close()
    relais.http.shutdown()
sys.exit(1 if z else 0)
