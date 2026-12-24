# Synchro des cartes : un vrai PostgreSQL (outils_pg.py) a la place de Supabase,
# et de vrais navigateurs. Le pont fait ce que fait le serveur web de Supabase :
# il reconnait le compte grace au jeton et appelle fc_synchro avec ses droits,
# et rien d'autre. Il sait aussi tomber en panne au pire moment.
import http.server
import json
import os
import threading
import time
import urllib.request
from cdp import WS, Browser
from outils import BASE, J, ROOT, SB_URL, URL, lire, mock_supabase
from outils_cartes import FC, SANS_INTERNET, Page
from outils_pg import Base, Pg, PgErreur, lit

# erreurs de PostgreSQL -> reponse web, comme PostgREST
STATUTS = {'P0001': 400, '23503': 409, '23505': 409, '42501': 403, '57014': 500, '40P01': 500}


def change(txt, *L):
    """txt modifie ; (avant, apres, combien de fois on doit le trouver)."""
    for a, b, n in L:
        if txt.count(a) != n:
            raise RuntimeError('%d fois au lieu de %d : %s' % (txt.count(a), n, a))
        txt = txt.replace(a, b)
    return txt


class Pont:
    """petit : le serveur repond par minuscules morceaux (4 lignes), pour
    essayer les gros comptes avec peu de cartes.
    panne(n, corps) -> None, ou :
    'avant' (coupure : rien n'arrive), 'apres' (tout est enregistre, mais la
    reponse se perd), un nombre (statut d'erreur), ('lent', s)."""

    def __init__(self, petit=False):
        self.base = Base(os.path.join(ROOT, 'supabase', 'cartes.sql'))
        self.adm = self.base.pg
        self.adm.q('set extra_float_digits = 1')
        if petit:
            self.adm.q(change(lire('supabase/cartes.sql'), ('limit 1000', 'limit 4', 3),
                              ('w.total <= 1000000', 'w.total <= 1500', 1)))
        self.appels = []          # [compte, corps, statut, reponse]
        self.panne = None
        self.ecart = 0            # erreur d'horloge des appareils (ms) : leur
        #                           date, elle, est inventee par les tests
        self.verrou = threading.Lock()
        self.libres = []
        pont = self

        class H(http.server.BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def log_message(self, *a):
                pass

            def tetes(self):
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Headers', '*, authorization')
                self.send_header('Access-Control-Max-Age', '600')

            def do_OPTIONS(self):
                self.send_response(204)
                self.tetes()
                self.end_headers()

            def do_POST(self):
                corps = self.rfile.read(int(self.headers['Content-Length']))
                r = pont.repond(self.headers.get('Authorization', ''), corps)
                if r is None:                 # coupure
                    self.close_connection = True
                    self.connection.close()
                    return
                d = json.dumps(r[1]).encode()
                self.send_response(r[0])
                self.tetes()
                self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(d)))
                self.end_headers()
                self.wfile.write(d)

        class S(http.server.ThreadingHTTPServer):
            request_queue_size = 64

            def handle_error(self, *a):
                pass

        self.http = S(('127.0.0.1', 0), H)
        self.url = 'http://127.0.0.1:%d' % self.http.server_address[1]
        threading.Thread(target=self.http.serve_forever, daemon=True).start()

    def repond(self, jeton, corps):
        uid = jeton.replace('Bearer AT-', '')
        try:
            p = json.loads(corps)
        except ValueError:
            return 400, {'code': 'PGRST102', 'message': 'Empty or invalid json'}
        appel = [uid, p['p'], None, None]
        with self.verrou:
            n = len(self.appels)
            self.appels.append(appel)
        panne = self.panne(n, p['p']) if self.panne else None
        if isinstance(panne, tuple):
            time.sleep(panne[1])
            panne = panne[2] if len(panne) > 2 else None
        if panne == 'avant':
            return None
        if isinstance(panne, int):
            appel[2] = panne
            return panne, {'message': 'panne de test'}
        q = dict(p['p'], heure=int(time.time() * 1000) + self.ecart)
        r = self.sql(uid, q)
        appel[2:] = r
        return None if panne == 'apres' else r

    def sql(self, uid, q):
        with self.verrou:
            pg = self.libres.pop() if self.libres else None
        pg = pg or Pg(self.base.port, 'authenticator')
        try:
            try:
                pg.q("begin; set local role authenticated; set local statement_timeout = '8s'; select "
                     "set_config('request.jwt.claims', %s, true)" % lit({'sub': uid, 'role': 'authenticated'}))
                # tel quel : c'est PostgreSQL qui lit le JSON, comme en vrai
                v = pg.json('select public.fc_synchro(%s::jsonb)' % lit(json.dumps(q)))
                pg.q('commit')
                return 200, v
            except PgErreur as e:
                pg.q('rollback')
                return STATUTS.get(e.code, 400), {'code': e.code, 'message': e.message}
        finally:
            with self.verrou:
                self.libres.append(pg)

    def compte(self, nom):
        return self.base.compte(nom)

    def lignes(self, uid, table):
        """Ce que le serveur garde pour ce compte, sans son numero interne."""
        return {x['id']: x for x in self.adm.json(
            "select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'rev'), '[]') from public.%s t where user_id=%s"
            % (table, lit(uid)))}

    def moi(self, uid):
        return self.adm.json("select to_jsonb(t) - 'user_id' from public.fc_comptes t where user_id=%s" % lit(uid))

    def vide(self, uid):
        self.adm.q('; '.join('delete from public.%s where user_id=%s' % (t, lit(uid))
                             for t in ('fc_cartes', 'fc_paquets', 'fc_comptes')))

    def close(self):
        self.http.shutdown()
        self.base.close()


def branche(pont):
    """Dans la page, avant ses scripts : la synchro des cartes va au pont, tout
    le reste au faux Supabase habituel (outils.py), a installer avant."""
    return ("(function(){var f=window.fetch,u=%s;window.fetch=function(i,o){return i===%s?f(u,o):"
            "f.apply(window,arguments);};window.__fc=f;})();" % (J(pont.url + FC), J(SB_URL + FC)))


def session(pont, nom):
    """Connecte a ce compte (a executer dans la page, puis recharger)."""
    u = pont.compte(nom)
    return ("localStorage.setItem('justdo-auth-session',%s);" % J(J({
        'access_token': 'AT-' + u, 'refresh_token': 'RT-' + u, 'pseudo': nom, 'is_premium': False,
        'user': {'id': u, 'email': nom + '@example.invalid'}, 'sb': SB_URL})))


class Onglet(Browser):
    """Un onglet de plus dans un navigateur deja ouvert."""

    def __init__(self, nav, url):
        self.ws, self.mid, self.errors, self.sw_regs, self.ferme = WS(url), 0, nav.errors, [], True
        for m in ('Runtime.enable', 'Page.enable'):
            self.call(m)


def nouvel_onglet(nav):
    t = json.load(urllib.request.urlopen(urllib.request.Request(
        'http://127.0.0.1:%d/json/new?about:blank' % nav.port, method='PUT')))
    return Onglet(nav, t['webSocketDebuggerUrl'])


class App(Page):
    """L'app complete, comme une personne la voit, synchronisee avec le pont.
    tel=True : un telephone."""

    def __init__(self, pont, nom=None, **k):
        self.pont = pont
        k['extra'] = (session(pont, nom) if nom else '') + k.get('extra', '')
        super().__init__(avant=(branche(pont),), **k)
        if nom:
            self.calme()

    def onglet(self):
        """Un deuxieme onglet de la meme app, sur le meme appareil."""
        o = object.__new__(App)
        o.pont, o.b = self.pont, nouvel_onglet(self.b)
        mock_supabase(o.b)
        for src in self.scripts:
            o.b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})
        o.b.goto(URL)
        o.pret()
        o.va('cartes')
        o.calme()
        return o

    def etat(self):
        return self.b.ev('JustDoCartesSynchro.etat()')

    def calme(self, s=15):
        """Attend la fin de la synchro : plus rien a envoyer. True si oui."""
        return self.b.until("(()=>{const e=JustDoCartesSynchro.etat();return !!e&&e.s==='ok'&&!e.n;})()", s)

    def passe(self, ms):
        """Du temps passe (pour la synchro, qui ne demande pas trop souvent)."""
        self.b.ev("(()=>{const p=performance;if(!p.__f){p.__f=p.now;p.__n=0;p.now=()=>p.__f.call(p)+p.__n;}"
                  "p.__n+=%d;})();true" % ms)

    def minute(self):
        self.passe(60000)

    def revient(self):
        """Ce que le navigateur dit quand la personne revient : deux signaux."""
        self.b.ev("document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));true")

    def retour(self):
        """La personne revient sur l'app une minute plus tard."""
        self.minute()
        self.b.ev("window.dispatchEvent(new Event('focus'));true")
        self.b.wait(0.2)
        return self.calme()

    def ligne(self):
        """Ce que dit la petite ligne sous les cartes ('' : rien)."""
        return self.b.ev("(()=>{const x=document.querySelector('#cartes-view .fc-sync');"
                         "return x&&!x.hidden?x.textContent:'';})()")

    def reseau(self, on):
        self.b.call('Network.emulateNetworkConditions', {
            'offline': not on, 'latency': 0, 'downloadThroughput': -1, 'uploadThroughput': -1})
        self.b.wait(0.2)

    def js(self, code):
        """code : corps d'une fonction async, avec e = les cartes lues."""
        return self.b.ev('(async()=>{const D=JustDoCartes,e=await D.lire(),t=Date.now(),'
                         'par=q=>[...e.cards.values()].find(c=>c.q===q);%s})()' % code)

    def cartes(self):
        """Ce que la personne voit : { paquet: { question: reponse } }."""
        return self.js("const r={};e.decks.forEach(p=>{if(!p.del)r[p.name]={};});e.cards.forEach(c=>{const p="
                       "e.decks.get(c.k);if(!c.del&&p&&!p.del)r[p.name][c.q]=c.a;});return r;")


def tri(b):
    """base() sans ce qui reste propre a l'appareil, pour comparer."""
    r = {k: {x['id']: {c: v for c, v in x.items() if c not in ('o', 'vus', 'av') and not (
        k == 'logs' and c in ('s', 'd'))} for x in b[k]} for k in ('decks', 'cards', 'logs')}
    r['opts'] = [{c: v for c, v in x.items() if c != 'o'} for x in b['meta'] if x['k'] == 'opts']
    return r


# ---------- Appareils legers ----------
# Une page vide avec seulement les fichiers des cartes. Chaque appareil a son
# adresse (a.localhost, b.localhost...), donc son propre stockage, et son
# horloge (__h = l'heure qu'il croit etre). Rien ne part tout seul : c'est le
# test qui decide quand un appareil se synchronise.
LEGER = """
(function () {
  if (location.pathname.indexOf('manifest.json') < 0) return;
  var RD = Date, st = window.setTimeout, S = sessionStorage;
  class D1 extends RD {
    constructor(...a) { if (a.length) super(...a); else super(D1.now()); }
    static now() { return +S.getItem('__h') || RD.now(); }
  }
  window.Date = D1;
  /* vieux navigateur : rien n'empeche deux onglets de se synchroniser ensemble */
  if (S.getItem('__vieux')) Object.defineProperty(navigator, 'locks', { value: undefined });
  window.setTimeout = function (f, ms) { return ms >= 300 && ms < 45000 ? 0 : st(f, ms); };
  window.JustDoAuth = { url: '%PONT',
    user: function () { var u = S.getItem('__u'); return u ? { id: u, pseudo: '' } : null; },
    fetch: function (u, o) {
      o.headers.Authorization = 'Bearer AT-' + S.getItem('__u');
      return fetch(u, o).catch(function () { var e = new Error('net'); e.code = 'net'; throw e; });
    } };
  %CODE
  window.D = window.JustDoCartes; window.F = window.JustDoFSRS;
  /* un echange complet ; renvoie l'etat final */
  window.synchro = function () {
    return new Promise(function (ok) {
      function f(e) {
        if (!e.detail.fini) return;
        document.removeEventListener('justdo:cartes-synchro', f);
        ok(window.JustDoCartesSynchro.etat());
      }
      document.addEventListener('justdo:cartes-synchro', f);
      document.dispatchEvent(new CustomEvent('justdo:synced'));
    });
  };
  /* tout ce que l'appareil garde pour son compte */
  window.etatBase = function (brut) {
    return new Promise(function (ok, ko) {
      var q = indexedDB.open('justdo-cartes');
      q.onupgradeneeded = function () { q.transaction.abort(); };
      q.onerror = function (e) { e.preventDefault(); ok({ decks: [], cards: [], logs: [], meta: [] }); };
      q.onsuccess = function () {
        var d = q.result, o = {}, e = window.D.espace(), n = Array.from(d.objectStoreNames), t = d.transaction(n);
        n.forEach(function (s) {
          t.objectStore(s).getAll(IDBKeyRange.bound([e], [e, []])).onsuccess = function (x) {
            o[s] = x.target.result.map(function (y) {
              y = Object.assign({}, y); delete y.o; if (!brut) delete y.env; return y; }); };
        });
        t.oncomplete = function () { d.close(); ok(o); };
        t.onabort = ko;
      };
    });
  };
})();
"""


class Navigateur(Browser):
    """Un Chrome dont chaque onglet est un appareil."""

    def __init__(self):
        super().__init__(800, 600, extra=(
            SANS_INTERNET + ' , EXCLUDE *.localhost', '--disable-background-timer-throttling',
            '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'))

    def __enter__(self):
        return self

    def __exit__(self, *a):
        self.close()

    def onglet(self):
        return nouvel_onglet(self)


class Appareil:
    """petit : il envoie 3 lignes a la fois. plus : du code en plus."""

    def __init__(self, nav, pont, hote, uid=None, h=None, petit=False, plus=''):
        self.b = nav.onglet()
        self.url = BASE.replace('localhost', hote + '.localhost') + 'manifest.json'
        code = '\n'.join(lire(f) for f in ('cartes-memoire.js', 'cartes-donnees.js', 'cartes-synchro.js'))
        if petit:
            code = change(code, ('LIGNES = 500, POIDS = 300000', 'LIGNES = 3, POIDS = 1500', 1))
        self.b.call('Page.addScriptToEvaluateOnNewDocument', {'source': LEGER.replace(
            '%PONT', pont.url).replace('%CODE', code) + plus})
        self.b.call('Page.navigate', {'url': self.url})
        self.pret()
        if uid:
            self.compte(uid)
        if h:
            self.heure(h)

    def pret(self):
        if not self.b.until('!!window.JustDoCartesSynchro', 10):
            raise RuntimeError('appareil pas pret')

    def compte(self, uid):
        self.b.ev("sessionStorage.setItem('__u',%s);true" % J(uid or ''))

    def heure(self, h):
        self.b.ev("sessionStorage.setItem('__h',%s);true" % J(str(h)))

    def js(self, code):
        """code : corps d'une fonction async, avec e = les cartes lues."""
        return self.b.ev('(async()=>{const e=await D.lire(),par=q=>[...e.cards.values()].find(c=>c.q===q),'
                         't=Date.now();%s})()' % code)

    def synchro(self):
        return self.b.ev('synchro()')

    def base(self, brut=False):
        return self.b.ev('etatBase(%s)' % J(brut))

    def relance(self):
        self.b.call('Page.reload')
        self.b.until("document.readyState==='complete'", 10)
        self.pret()
