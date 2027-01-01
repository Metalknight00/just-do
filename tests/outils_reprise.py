# Une mise a jour comme sur le vrai site (t_reprise_1110.py, t_reprise_1120.py,
# t_reprise_1130.py) : une seule adresse, et derriere elle l'ancienne version,
# puis l'actuelle, puis plus de reseau.
import hashlib
import http.server
import threading
import time
import urllib.error
import urllib.request
from outils import AVANCE, BASE, J, horloge_le, mock_supabase
from outils_cartes import ALERTES, Page


def dossier(url):
    """Ou se trouve cette version. Par son numero : sous Windows,
    « localhost » fait attendre chaque fichier."""
    return url.rsplit('/', 1)[0].replace('localhost', '127.0.0.1') + '/'


ACTUELLE = dossier(BASE)


class Relais:
    """Une seule adresse, comme celle du vrai site. cible : la version servie ;
    None : plus de reseau. vus : [(fichier demande, reponse)].
    GitHub laisse les navigateurs garder un fichier 10 minutes sans rien
    redemander ; ici 5 secondes, car des jours passent entre deux versions."""

    def __init__(self, cible):
        self.cible, self.vus, self.dernier = cible, [], 0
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
                relais.dernier = time.time()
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

    def passe_a(self, cible):
        """Une autre version arrive a la meme adresse (ou plus de reseau), des
        jours plus tard : le navigateur a oublie tout ce qu'il gardait. Sans
        attendre, il pouvait rouvrir l'ancienne page avec les nouveaux fichiers."""
        fin = time.time() + 40
        while time.time() < fin and time.time() - self.dernier < 5.5:
            time.sleep(0.2)
        self.cible, self.vus = cible, []


class Onglet(Page):
    """Un onglet du navigateur de cette personne."""

    def __init__(self, b, relais):
        self.b, self.relais = b, relais
        mock_supabase(b)
        for src in (horloge_le('2027-01-04'), AVANCE, ALERTES):
            b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})

    def ouvre(self):
        """Ouvre l'app normalement (reload() sauterait le service worker), dans
        l'onglet de devant : cache, le navigateur retient ses animations."""
        self.b.call('Page.bringToFront')
        self.b.goto(self.relais.url)
        self.pret()

    def memoire(self):
        return self.b.ev('Object.assign({},localStorage)')

    def lit(self, k):
        return self.b.ev("JSON.parse(localStorage.getItem(%s)||'null')" % J('justdo-' + k))

    def version(self):
        return self.b.ev('APP_VERSION')
