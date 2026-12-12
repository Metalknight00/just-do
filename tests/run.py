# Lance les tests de Just do (voir README.md).
#
#   python tests/run.py                 tous les tests locaux (sans Internet)
#   python tests/run.py compte rappels  seulement t_compte.py et t_rappels.py
#   python tests/run.py --reseau        ajoute les tests qui utilisent Internet
#   python tests/run.py --en-ligne      verifie le site publie (apres un push)
#
# Le lanceur sert lui-meme le site sur un port libre, et l'ancienne
# version 1.3.0 (tiree de l'historique git) pour le test de reprise d'un
# ancien planning. Il renvoie 0 si tout passe, 1 sinon.
import argparse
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
OLD_COMMIT = 'ec6cd49'  # version 1.3.0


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


def serve(folder):
    srv = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(Handler, directory=folder))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def old_copy():
    """Copie de la 1.3.0 tiree de l'historique git (None si impossible)."""
    try:
        tar = subprocess.run(
            ['git', '-C', ROOT, 'archive', '--format=tar', OLD_COMMIT],
            capture_output=True, check=True, timeout=120).stdout
    except (OSError, subprocess.SubprocessError):
        return None
    d = tempfile.mkdtemp(prefix='justdo-v130-')
    kw = {'filter': 'data'} if hasattr(tarfile, 'data_filter') else {}
    with tarfile.open(fileobj=io.BytesIO(tar)) as t:
        t.extractall(d, **kw)
    return d


def tags(path):
    with open(path, encoding='utf-8') as f:
        head = f.readline()
    return set(re.findall(r'@([\w-]+)', head)) if head.startswith('#') else set()


def main():
    ap = argparse.ArgumentParser(description='Tests de Just do')
    ap.add_argument('noms', nargs='*', help='tests a lancer (ex. : compte)')
    ap.add_argument('--reseau', action='store_true',
                    help='ajoute les tests qui utilisent Internet')
    ap.add_argument('--en-ligne', action='store_true',
                    help='verifie le site publie (apres publication)')
    ap.add_argument('-v', action='store_true', help='affiche tout le detail')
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
    vieux = None
    if any('ancienne-version' in tags(p) for p in voulus):
        vieux = old_copy()
        if vieux:
            _, vport = serve(vieux)
            env['JUSTDO_OLD_URL'] = 'http://127.0.0.1:%d/' % vport

    print('Site servi sur http://localhost:%d/  (%d test%s)\n'
          % (port, len(voulus), 's' if len(voulus) > 1 else ''))
    rates = []
    try:
        for p in voulus:
            nom = os.path.basename(p)[:-3]
            if 'ancienne-version' in tags(p) and not vieux:
                print('SAUTE  %s : version 1.3.0 introuvable (git ou '
                      'historique absent)' % nom)
                continue
            t0 = time.time()
            try:
                res = subprocess.run([sys.executable, '-u', p], cwd=HERE,
                                     env=env, capture_output=True,
                                     text=True, encoding='utf-8',
                                     errors='replace', timeout=900)
                out, code = res.stdout + res.stderr, res.returncode
            except subprocess.TimeoutExpired as e:
                out, code = (e.stdout or '') + '\nTEMPS DEPASSE', 1
                if isinstance(out, bytes):
                    out = out.decode('utf-8', 'replace')
            m = re.search(r'(\d+) OK, (\d+) FAIL', out)
            bilan = ('%s controles' % m.group(1)) if m else 'pas de bilan'
            if code == 0:
                print('OK     %-18s %s, %ds' % (nom, bilan, time.time() - t0))
                if a.v:
                    print(out)
            else:
                rates.append(nom)
                print('ECHEC  %-18s %ds' % (nom, time.time() - t0))
                lignes = [l for l in out.splitlines() if l.startswith(
                    ('  FAIL', 'Page errors', '  EXCEPTION', '  CONSOLE',
                     '  LOG', 'Traceback', '  File', 'RuntimeError',
                     'TEMPS'))] if not a.v else out.splitlines()
                for l in (lignes or out.splitlines()[-15:]):
                    print('       ' + l)
    finally:
        srv.shutdown()
        if vieux:
            shutil.rmtree(vieux, ignore_errors=True)

    print('\nCaptures d\'ecran : ' + os.path.join(HERE, 'captures'))
    if rates:
        print('A corriger : ' + ', '.join(rates))
        return 1
    print('Tout est bon.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
