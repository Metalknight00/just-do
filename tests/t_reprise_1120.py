# @version-1.12.0
# Mise a jour depuis la 1.12.0, comme sur le vrai site : une seule adresse, le
# meme navigateur, son service worker et les consignes de cache de GitHub Pages.
# Rien n'est perdu (notes, emploi du temps, cartes), un onglet reste en 1.12.0
# importe encore un .ics, le nouvel import marche, l'app s'ouvre hors connexion.
# Le lanceur (run.py) sert la 1.12.0 a part, tiree de l'historique git.
# La page croit etre le lundi 4 janvier 2027 a 15:00.
import base64
import hashlib
import http.server
import json
import sys
import threading
import urllib.error
import urllib.request
from cdp import Browser, Report
from outils import (AVANCE, BASE, CACHE_NAME, DEPART_FAIT, FETE_VUE, J, V1120_URL,
                    VERSION, annonces, horloge_le, mock_supabase)
from outils_cartes import ALERTES, SANS_INTERNET, Page, note
from outils_synchro import nouvel_onglet

r = Report()
P = '#plan-view '
# par son numero : sous Windows, « localhost » fait attendre chaque fichier
ANCIENNE = V1120_URL.rsplit('/', 1)[0].replace('localhost', '127.0.0.1') + '/'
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


ICS = ('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1@test\r\n'
       'DTSTART:20270104T083000\r\nDTEND:20270104T102500\r\nRRULE:FREQ=WEEKLY\r\n'
       'SUMMARY:ALLEMAND LV2\r\nLOCATION:22\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n')


def envoie(b, entree):
    b.ev("(function(){var e=document.querySelector('#plan-view input[data-in=\"%s\"]');"
         "var dt=new DataTransfer();dt.items.add(new File([atob(%s)],'edt.ics',{type:'text/calendar'}));"
         "e.files=dt.files;e.dispatchEvent(new Event('change',{bubbles:true}));return true;})()"
         % (entree, J(base64.b64encode(ICS.encode()).decode())))


def matieres(pg):
    return [c['subject'] for c in pg.lit('discipline-plan')['timetable']['classes']]


SEULE = "document.querySelectorAll('#plan-view .gr-b').length===1"
relais = Relais(ANCIENNE)
b = Browser(1280, 900, extra=(SANS_INTERNET,))
try:
    print('[Des jours d\'usage, avec la vraie 1.12.0]')
    pg = Onglet(b)
    b.goto(relais.url)
    b.ev("localStorage.setItem('justdo-lang','fr');localStorage.setItem('justdo-seen-version','1.12.0');"
         + DEPART_FAIT + FETE_VUE + "localStorage.setItem('justdo-discipline-plan',%s);true" % J(J(planning())))
    pg.ouvre()
    r.check('c\'est bien la 1.12.0', pg.version() == '1.12.0', pg.version())
    b.until("navigator.serviceWorker.getRegistration().then(function(x){return !!(x&&x.active);})", 20)
    pg.ouvre()
    r.check('son service worker est en place', b.until('!!navigator.serviceWorker.controller', 10) and
            b.ev('caches.keys()') == ['justdo-cache-v1.12.0-r1'], b.ev('caches.keys()'))
    b.ev("""(function(){var j=function(n){return iso(addDays(today0(),-n));}, t=Date.now();
      [0,1,2,3,4,5].forEach(function(n){data.sleep[j(n)]={value:n%2?8.25:6.5,cat:null,ts:t};});
      saveData();return true;})()""")
    pg.va('cartes')
    pg.paquet('Capitales', [('Japon ?', 'Tokyo'), ('Italie ?', 'Rome'), ('Pérou ?', 'Lima')])
    pg.va('home')
    pg.clic('#hm-fc-slot [data-fcx-a="tout"]', 0.6)
    for _ in range(3):
        note(pg, 4)
    pg.ferme()
    b.wait(4.0)
    # un onglet oublie, toujours ouvert pendant la mise a jour
    vieux = Onglet(nouvel_onglet(b))
    vieux.ouvre()
    vieux.va('plan')
    pg.ouvre()
    b.wait(1.5)
    avant, cartes = pg.memoire(), pg.base()
    r.check('un emploi du temps, un sommeil note, des cartes revisees', len(matieres(pg)) == 3 and
            '6.5' in avant['justdo-data'] and len(cartes['logs']) == 3)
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
        == annonces('1.12.0'), annonces('1.12.0'))
    b.wait(1.0)
    b.shot('reprise-1120-1-nouveautes')
    pg.clic('#maj-ok', 0.8)
    apres = pg.memoire()
    change = sorted(k for k in set(avant) | set(apres) if avant.get(k) != apres.get(k))
    r.check('tout ce qu\'il avait note est intact, a la lettre pres', change == ['justdo-seen-version'], change)
    r.check('les cartes et les reponses aussi', pg.base() == cartes)
    r.check('l\'ancien cache est remplace par le nouveau', b.until(
        "caches.keys().then(function(l){return l.join()===%s;})" % J(CACHE_NAME), 20), b.ev('caches.keys()'))

    print('[L\'onglet oublie, encore en 1.12.0]')
    v = vieux.b
    v.call('Page.bringToFront')
    r.check('il tourne toujours avec son ancienne version', vieux.version() == '1.12.0')
    vieux.clic(P + '[data-act="editTT"]', 0.8)
    envoie(v, 'ics')
    r.check('il lit encore un .ics, avec le nouveau lecteur', v.until(SEULE, 10))
    vieux.clic(P + '[data-act="cancelReview"]')
    r.check('Annuler : rien n\'a change', len(matieres(vieux)) == 3)

    print('[Nouvel import]')
    pg.ouvre()
    pg.va('plan')
    plan0 = pg.lit('discipline-plan')
    pg.clic(P + '[data-act="rhythm"]', 0.4)
    pg.clic('#rg-l-cours', 0.8)
    envoie(b, 'file')
    r.check('le bouton unique lit le .ics', b.until(SEULE, 10))
    pg.clic(P + '[data-act="saveReview"]', 0.8)
    plan1 = pg.lit('discipline-plan')
    r.check('le nouvel emploi du temps remplace l\'ancien', matieres(pg) == ['Allemand LV2'], matieres(pg))
    r.check('les reglages, les taches et les controles n\'ont pas bouge', plan1['agenda'] == plan0['agenda'] and
            (plan1.get('exams') or []) == (plan0.get('exams') or []) and all(plan1['config'][k] == plan0['config'][k] for k in
            ('wake', 'sleep', 'dinner', 'travel', 'holiZone')), {k: (plan0.get(k), plan1.get(k)) for k in ('agenda', 'exams', 'config') if plan0.get(k) != plan1.get(k)})

    print('[Hors connexion]')
    relais.cible = None
    pg.ouvre()
    r.check('l\'app s\'ouvre, dans sa nouvelle version', pg.version() == VERSION, pg.version())
    pg.va('plan')
    pg.clic(P + '[data-act="rhythm"]', 0.4)
    pg.clic('#rg-l-cours', 0.8)
    envoie(b, 'file')
    r.check('un .ics se lit sans Internet', b.until(SEULE, 10))
    pg.clic(P + '[data-act="cancelReview"]')
    autres = [e for e in b.errors if 'ERR_' not in e and 'Failed to fetch' not in e]
    r.check('aucune autre erreur que l\'absence de reseau', not autres, autres)
    b.errors = []

    print('[Si la 1.12.0 devait revenir en ligne]')
    relais.cible = ANCIENNE
    pg.ouvre()
    r.check('elle s\'ouvre avec le nouvel emploi du temps et les cartes', pg.version() == '1.12.0' and
            matieres(pg) == ['Allemand LV2'] and pg.base() == cartes)
finally:
    z = r.end(b)
    b.close()
    relais.http.shutdown()
sys.exit(1 if z else 0)
