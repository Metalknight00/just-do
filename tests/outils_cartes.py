# Outils des tests des cartes de revision (t_cartes.py, t_cartes_etudes.py).
# La page croit etre le lundi 4 janvier 2027 a 15:00.
from cdp import Browser
from outils import (AVANCE, DEPART_FAIT, FETE_VUE, J, SB_URL, URL, avance, click,
                    horloge_le, mock_supabase, text)

errs = []        # erreurs de page de tous les navigateurs ouverts
JOUR = 86400


def nb(s):
    return (s or '').replace('\u00a0', ' ').replace('\u202f', ' ')


FC = '/rest/v1/rpc/fc_synchro'          # la seule porte des cartes vers le compte


def session(n):
    return ("localStorage.setItem('justdo-auth-session',%s);" % J(J({
        'access_token': 'AT' + n, 'refresh_token': 'RT' + n,
        'user': {'id': 'u-' + n, 'email': n + '@example.invalid'},
        'pseudo': n, 'is_premium': False, 'sb': SB_URL})))


# faux navigateur sans boite de dialogue bloquante, messages notes
ALERTES = ("window.__dit=[];window.alert=function(x){window.__dit.push(x);};"
           "window.confirm=function(x){window.__dit.push(x);return true;};")
C = 'window.JustDoCartes'


# Aucun acces a Internet, dans tout le navigateur : block_supabase ne couvre que
# l'onglet principal, pas une fenetre ouverte en plus.
SANS_INTERNET = ('--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , '
                 'EXCLUDE 127.0.0.1')


class Page:
    def __init__(self, lang='fr', extra='', tel=False, vue='cartes', w=1280, h=900, avant=()):
        self.b = b = Browser(w, h, extra=(SANS_INTERNET,))
        mock_supabase(b)
        self.scripts = (horloge_le('2027-01-04'), AVANCE, ALERTES) + tuple(avant)
        for src in self.scripts:
            b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})
        if tel:
            b.mobile(*(tel if isinstance(tel, tuple) else (390, 844)))
        b.goto(URL)
        b.ev("localStorage.setItem('justdo-lang',%s);localStorage.setItem("
             "'justdo-seen-version','9.9.9');%s%s;true" % (
                 J(lang), DEPART_FAIT + FETE_VUE, extra or '0'))
        self.recharge()
        if vue:
            self.va(vue)

    def __enter__(self):
        return self

    def __exit__(self, *a):
        errs.extend(self.b.errors)
        self.b.close()

    def recharge(self):
        self.b.reload()
        self.pret()

    def pret(self):
        self.b.until("!!document.getElementById('rk-chip') && "
                     "!document.getElementById('boot')", 15)
        self.b.wait(0.3)

    def va(self, v):
        self.b.ev("setView(%s);true" % J(v))
        self.b.until("!!document.querySelector('#cartes-view .fc') || %s!=='cartes'" % J(v), 8)
        self.b.wait(0.4)

    def clic(self, sel, t=0.35):
        if not click(self.b, sel):
            raise RuntimeError('introuvable : ' + sel)
        self.b.wait(t)

    def valide(self, t=0.4):
        self.b.ev("Array.from(document.querySelectorAll('dialog[open] form')).pop()"
                  ".requestSubmit();true")
        self.b.wait(t)

    def ferme(self):
        self.b.ev("Array.from(document.querySelectorAll('dialog[open]')).reverse()"
                  ".forEach(function(d){d.close();});true")
        self.b.wait(0.3)

    def t(self, sel):
        return nb(text(self.b, sel))

    def paquet(self, nom, cartes, vrac=None):
        """Cree un paquet et ses cartes directement dans la base."""
        id_ = self.b.ev(
            "(async()=>{const D=%s,e=await D.lire();const p=await D.paquet(e,{name:%s});"
            "const L=%s;await D.ajouter(e,p.id,L);return p.id;})()" % (
                C, J(nom), vrac or J([{'q': q, 'a': a} for q, a in cartes])))
        self.va('home')
        self.va('cartes')
        return id_

    def base(self, espace=None, brut=False):
        """Tout ce que contient la base, par magasin. Sans l'etat de la synchro
        (marques « a envoyer », ou en est l'appareil), sauf si brut."""
        d = self.b.ev(
            "new Promise((ok,ko)=>{const q=indexedDB.open('justdo-cartes');q.onupgradeneeded="
            "()=>q.transaction.abort();q.onerror=e=>{e.preventDefault();ok({});};q.onsuccess=()=>{const d=q.result,o={},n=Array.from(d.objectStoreNames);"
            "if(!n.length){d.close();ok({});return;}const t=d.transaction(n);n.forEach(s=>{t"
            ".objectStore(s).getAll().onsuccess=e=>{o[s]=e.target.result;};});t.oncomplete="
            "()=>{d.close();ok(o);};};})")
        if espace:
            d = {k: [x for x in v if x['o'] == espace] for k, v in d.items()}
        if not brut:
            d = {k: [{c: y for c, y in x.items() if c != 'env'} for x in v if x.get('k') != 'synchro']
                 for k, v in d.items()}
        return d


def note(pg, g, attend=0.4):
    """Montre la reponse puis note de 1 a 4, au clavier."""
    b = pg.b
    b.key(' ', 'Space', 32)
    b.wait(0.35)
    avance(b, 1)
    b.key(str(g), 'Digit%d' % g, 48 + g)
    b.wait(attend)
