# Lance les tests de Just do (voir README.md).
#
#   python tests/run.py                 tous les tests locaux (sans Internet)
#   python tests/run.py compte rappels  seulement t_compte.py et t_rappels.py
#   python tests/run.py --reseau        ajoute les tests qui utilisent Internet
#   python tests/run.py --en-ligne      verifie le site publie (apres un push)
#   python tests/run.py -j 1            un test a la fois (6 au plus par defaut)
#
# La synchro des cartes se teste avec un vrai PostgreSQL : la variable
# JUSTDO_PG dit ou il est (voir README.md). Sans lui, ces tests sont sautes.
#
# Le lanceur sert lui-meme le site sur un port libre, et d'anciennes
# versions (tirees de l'historique git) pour les tests de reprise d'un
# ancien planning. Il renvoie 0 si tout passe, 1 sinon.
import argparse
import concurrent.futures
import functools
import glob
import http.server
import io
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import threading
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
# anciennes versions : etiquette du test -> (version, commit, variable)
ANCIENNES = {
    'version-1.3.0': ('1.3.0', 'ec6cd49', 'JUSTDO_OLD_URL'),
    'version-1.7.0': ('1.7.0', 'e5c41d1', 'JUSTDO_V170_URL'),
    'version-1.9.0': ('1.9.0', 'f71e1d0', 'JUSTDO_V190_URL'),
    'version-1.10.0': ('1.10.0', 'ceea769', 'JUSTDO_V1100_URL'),
    'version-1.11.0': ('1.11.0', 'c102a5f', 'JUSTDO_V1110_URL'),
    'version-1.12.0': ('1.12.0', '636a669', 'JUSTDO_V1120_URL'),
    'version-1.13.0': ('1.13.0', '6bc64ac', 'JUSTDO_V1130_URL'),
    'version-1.15.0': ('1.15.0', 'ee47882', 'JUSTDO_V1150_URL'),
}


class Handler(http.server.SimpleHTTPRequestHandler):
    # types fixes : sous Windows, le registre peut annoncer les .js comme du
    # texte, et le service worker refuserait alors de s'installer
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map,
                          **{'.js': 'text/javascript', '.css': 'text/css',
                             '.json': 'application/json',
                             '.svg': 'image/svg+xml', '.wasm': 'application/wasm',
                             '.webmanifest': 'application/manifest+json'})

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass


class Serveur(http.server.ThreadingHTTPServer):
    request_queue_size = 128   # plusieurs Chrome a la fois

    def handle_error(self, request, client_address):
        pass   # page quittee pendant un telechargement : normal


def serve(folder):
    srv = Serveur(
        ('127.0.0.1', 0), functools.partial(Handler, directory=folder))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def old_copy(version, commit):
    """Copie d'une version tiree de l'historique git (None si impossible)."""
    try:
        tar = subprocess.run(
            ['git', '-C', ROOT, 'archive', '--format=tar', commit],
            capture_output=True, check=True, timeout=120).stdout
    except (OSError, subprocess.SubprocessError):
        return None
    d = tempfile.mkdtemp(prefix='justdo-v%s-' % version.replace('.', ''))
    kw = {'filter': 'data'} if hasattr(tarfile, 'data_filter') else {}
    with tarfile.open(fileobj=io.BytesIO(tar)) as t:
        # a la date d'aujourd'hui : Windows efface du dossier temporaire ce
        # qui a plus de 7 jours, meme au milieu des tests
        for m in t.getmembers():
            m.mtime = time.time()
        t.extractall(d, **kw)
    return d


def tags(path):
    with open(path, encoding='utf-8') as f:
        head = f.readline()
    return set(re.findall(r'@([\w.-]+)', head)) if head.startswith('#') else set()


def parties(path):
    """Un test « @parties-N » est lance N fois, chaque fois pour une partie
    (voir outils.partie) : la suite finit plus vite."""
    for t in tags(path):
        if t.startswith('parties-'):
            return [(path, k + 1) for k in range(int(t[8:]))]
    return [(path, 0)]


def main():
    debut = time.time()
    for f in (sys.stdout, sys.stderr):
        if hasattr(f, 'reconfigure'):
            f.reconfigure(encoding='utf-8', errors='replace')
    ap = argparse.ArgumentParser(description='Tests de Just do')
    ap.add_argument('noms', nargs='*', help='tests a lancer (ex. : compte)')
    ap.add_argument('--reseau', action='store_true',
                    help='ajoute les tests qui utilisent Internet')
    ap.add_argument('--en-ligne', action='store_true',
                    help='verifie le site publie (apres publication)')
    ap.add_argument('-v', action='store_true', help='affiche tout le detail')
    ap.add_argument('-j', type=int, metavar='N',
                    default=max(1, min(6, (os.cpu_count() or 2) // 2)),
                    help='tests lances en meme temps (6 au plus par defaut)')
    a = ap.parse_args()

    tous = sorted(glob.glob(os.path.join(HERE, 't_*.py')))
    if a.noms:
        voulus = []
        for n in a.noms:
            n = os.path.basename(n)
            n = n if n.startswith('t_') else 't_' + n
            n = n if n.endswith('.py') else n + '.py'
            p = os.path.join(HERE, n)
            if not os.path.exists(p):
                sys.exit('Test introuvable : ' + n)
            voulus.append(p)
    elif a.en_ligne:
        voulus = [p for p in tous if 'apres-publication' in tags(p)]
    else:
        voulus = [p for p in tous if 'apres-publication' not in tags(p) and
                  (a.reseau or 'reseau' not in tags(p))]

    srv, port = serve(ROOT)
    env = dict(os.environ, PYTHONIOENCODING='utf-8',
               JUSTDO_URL='http://localhost:%d/' % port)
    vieux = {}
    for tag, (version, commit, var) in ANCIENNES.items():
        if any(tag in tags(p) for p in voulus):
            d = old_copy(version, commit)
            if d:
                vieux[tag] = d
                _, vport = serve(d)
                env[var] = 'http://127.0.0.1:%d/' % vport

    print('Site servi sur http://localhost:%d/  (%d test%s)\n'
          % (port, len(voulus), 's' if len(voulus) > 1 else ''))
    rates = []
    controles = []

    def lance(job):
        """Un test, dans son propre programme et son propre Chrome."""
        p, k = job
        ici = dict(env, JUSTDO_PARTIE=str(k)) if k else env
        t0 = time.time()
        try:
            res = subprocess.run([sys.executable, '-u', p], cwd=HERE,
                                 env=ici, capture_output=True,
                                 text=True, encoding='utf-8',
                                 errors='replace', timeout=900)
            out, code = res.stdout + res.stderr, res.returncode
        except subprocess.TimeoutExpired as e:
            out = e.stdout or ''
            if isinstance(out, bytes):
                out = out.decode('utf-8', 'replace')
            out, code = out + '\nTEMPS DEPASSE', 1
        return job, out, code, time.time() - t0

    def montre(job, out, code, duree):
        p, k = job
        nom = os.path.basename(p)[:-3] + (' (%d)' % k if k else '')
        m = re.search(r'(\d+) OK, (\d+) FAIL', out)
        controles.append(int(m.group(1)) if m else 0)
        if code == 0:
            print('OK     %-18s %s, %ds' % (
                nom, ('%s controles' % m.group(1)) if m else 'pas de bilan', duree))
            if a.v:
                print(out)
        else:
            rates.append(nom)
            print('ECHEC  %-18s %ds' % (nom, duree))
            lignes = [l for l in out.splitlines() if l.startswith(
                ('  FAIL', 'Page errors', '  EXCEPTION', '  CONSOLE',
                 '  LOG', 'Traceback', '  File', 'RuntimeError',
                 'TEMPS'))] if not a.v else out.splitlines()
            for l in (lignes or out.splitlines()[-15:]):
                print('       ' + l)
        sys.stdout.flush()

    def groupe(jobs, n):
        with concurrent.futures.ThreadPoolExecutor(max(1, n)) as ex:
            for f in concurrent.futures.as_completed(
                    [ex.submit(lance, j) for j in jobs]):
                montre(*f.result())

    try:
        prets = []
        for p in voulus:
            manque = [t for t in ANCIENNES if t in tags(p) and t not in vieux]
            if manque:
                print('SAUTE  %s : %s introuvable (git ou historique absent)'
                      % (os.path.basename(p)[:-3], manque[0]))
            elif 'postgres' in tags(p) and not os.environ.get('JUSTDO_PG'):
                print('SAUTE  %s : PostgreSQL absent (JUSTDO_PG, voir README.md)'
                      % os.path.basename(p)[:-3])
            else:
                prets.append(p)
        # les plus gros morceaux d'abord : a peu pres les plus longs
        ensemble = [j for p in prets if 'seul' not in tags(p) for j in parties(p)]
        ensemble.sort(key=lambda j: -os.path.getsize(j[0]) / len(parties(j[0])))
        groupe(ensemble, a.j)
        # @seul : ce test mesure des durees, il passe apres les autres (ses
        # parties, deux a la fois : l'ordinateur reste au calme)
        for p in prets:
            if 'seul' in tags(p):
                groupe(parties(p), min(2, a.j))
    finally:
        srv.shutdown()
        for d in vieux.values():
            shutil.rmtree(d, ignore_errors=True)

    print('\nCaptures d\'ecran : ' + os.path.join(HERE, 'captures'))
    if rates:
        print('A corriger : ' + ', '.join(sorted(rates)))
        return 1
    print('Tout est bon : %d controles en %d s.'
          % (sum(controles), time.time() - debut))
    return 0


if __name__ == '__main__':
    sys.exit(main())
