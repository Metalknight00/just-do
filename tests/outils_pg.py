# Un vrai PostgreSQL sur ce PC, prepare comme Supabase : il sert a essayer le
# SQL et la synchro des cartes sans jamais toucher a la vraie base.
# JUSTDO_PG = dossier d'un PostgreSQL 17 portable (bin, lib, share), voir
# README.md. Sans lui, le lanceur saute les tests marques « @postgres ».
import atexit
import http.server
import json
import os
import re
import shutil
import socket
import struct
import subprocess
import tempfile
import threading
import time
import uuid

DOSSIER = os.environ.get('JUSTDO_PG', '')

# Ce que Supabase fournit : roles, table des comptes, auth.uid(). Les tables
# neuves y donnent d'office quelques droits a tout le monde : pareil ici, pour
# verifier que notre SQL les retire. Les nombres y sont arrondis par defaut.
COMME_SUPABASE = """
create role anon nologin; create role authenticated nologin;
create role service_role nologin bypassrls;
create role authenticator login noinherit;
grant anon, authenticated, service_role to authenticator;
create schema auth; create schema extensions;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as
  $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant usage on schema public, auth, extensions to anon, authenticated, service_role;
alter default privileges in schema public
  grant truncate, references, trigger, maintain on tables to anon, authenticated, service_role;
alter default privileges revoke execute on functions from public;
alter database postgres set extra_float_digits = 0;
alter role authenticated set statement_timeout = '8s';
"""


class PgErreur(Exception):
    def __init__(self, champs):
        self.code = champs.get('C', '')
        self.message = champs.get('M', '')
        super().__init__('%s %s' % (self.code, self.message))


def lit(v):
    """Une valeur Python, ecrite dans une requete."""
    if v is None:
        return 'null'
    if isinstance(v, (int, float)):
        return repr(v)
    if not isinstance(v, str):
        v = json.dumps(v)
    return "'" + v.replace("'", "''") + "'"


class Pg:
    """Une connexion : juste ce qu'il faut du protocole de PostgreSQL."""

    def __init__(self, port, role='postgres'):
        self.s = socket.create_connection(('127.0.0.1', port), timeout=60)
        self.s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        self.r = b''
        p = b'user\0' + role.encode() + b'\0database\0postgres\0client_encoding\0UTF8\0\0'
        self.s.sendall(struct.pack('!ii', len(p) + 8, 196608) + p)
        self._reponse()

    def _pris(self, n):
        while len(self.r) < n:
            x = self.s.recv(1 << 16)
            if not x:
                raise ConnectionError('PostgreSQL a coupe')
            self.r += x
        d, self.r = self.r[:n], self.r[n:]
        return d

    def _reponse(self):
        noms, L, pb = [], [], None
        while True:
            t = self._pris(1)
            d = self._pris(struct.unpack('!i', self._pris(4))[0] - 4)
            if t == b'T':
                noms, L, i = [], [], 2
                for _ in range(struct.unpack('!h', d[:2])[0]):
                    f = d.index(b'\0', i)
                    noms.append(d[i:f].decode())
                    i = f + 19
            elif t == b'D':
                v, i = [], 2
                for _ in range(struct.unpack('!h', d[:2])[0]):
                    n = struct.unpack('!i', d[i:i + 4])[0]
                    i += 4
                    v.append(None if n < 0 else d[i:i + n].decode())
                    i += max(n, 0)
                L.append(dict(zip(noms, v)))
            elif t == b'E':
                pb = PgErreur({x[:1].decode(): x[1:].decode('utf-8', 'replace')
                               for x in d.split(b'\0') if x})
            elif t == b'Z':
                if pb:
                    raise pb
                return L

    def q(self, sql):
        """Execute, et renvoie les lignes du dernier resultat (en texte)."""
        d = sql.encode() + b'\0'
        self.s.sendall(b'Q' + struct.pack('!i', len(d) + 4) + d)
        return self._reponse()

    def un(self, sql):
        """La premiere valeur."""
        L = self.q(sql)
        return next(iter(L[0].values())) if L else None

    def json(self, sql):
        v = self.un(sql)
        return None if v is None else json.loads(v)

    def close(self):
        try:
            self.s.close()
        except OSError:
            pass


class Base:
    """Demarre un PostgreSQL vide, puis execute les fichiers SQL donnes."""

    def __init__(self, *fichiers):
        self.d = tempfile.mkdtemp(prefix='justdo-pg-')
        self.data = os.path.join(self.d, 'data')
        ex = lambda n: os.path.join(DOSSIER, 'bin', n)
        subprocess.run([ex('initdb.exe'), '-D', self.data, '-U', 'postgres', '-A', 'trust',
                        '-E', 'UTF8', '--locale=C', '--no-sync'], check=True,
                       capture_output=True, stdin=subprocess.DEVNULL)
        with socket.socket() as s:
            s.bind(('127.0.0.1', 0))
            self.port = s.getsockname()[1]
        reglages = {'listen_addresses': '127.0.0.1', 'port': self.port, 'fsync': 'off',
                    'full_page_writes': 'off', 'synchronous_commit': 'off',
                    'shared_buffers': '32MB', 'max_connections': 40,
                    'logging_collector': 'off', 'log_min_messages': 'fatal'}
        self.p = subprocess.Popen(
            [ex('postgres.exe'), '-D', self.data] +
            [y for k, v in reglages.items() for y in ('-c', '%s=%s' % (k, v))],
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        atexit.register(self.close)
        fin = time.time() + 30
        while True:
            try:
                self.pg = Pg(self.port)
                break
            except (OSError, PgErreur):
                if time.time() > fin or self.p.poll() is not None:
                    raise RuntimeError('PostgreSQL ne demarre pas')
                time.sleep(0.1)
        self.pg.q(COMME_SUPABASE)
        self.pg.close()
        self.pg = Pg(self.port)          # avec les reglages de la base
        for f in fichiers:
            self.fichier(f)

    def fichier(self, chemin):
        with open(chemin, encoding='utf-8') as f:
            self.pg.q(f.read())

    def compte(self, nom):
        """Cree (une fois) le compte « nom » et renvoie son identifiant."""
        u = str(uuid.uuid5(uuid.NAMESPACE_DNS, nom))
        self.pg.q("insert into auth.users values (%s, %s) on conflict do nothing"
                  % (lit(u), lit(nom + '@example.invalid')))
        return u

    def close(self):
        if not self.p:
            return
        p, self.p = self.p, None
        try:
            self.pg.close()
            subprocess.run([os.path.join(DOSSIER, 'bin', 'pg_ctl.exe'), '-D', self.data,
                            'stop', '-m', 'immediate', '-w'], capture_output=True,
                           stdin=subprocess.DEVNULL, timeout=30)
            p.wait(10)
        except (OSError, subprocess.SubprocessError):
            p.kill()
        shutil.rmtree(self.d, ignore_errors=True)
