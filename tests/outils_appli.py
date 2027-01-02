# L'appli comme une vraie fenetre : on la ferme avec la croix (l'onglet est
# ferme pour de vrai), du temps passe, on la rouvre dans une fenetre neuve.
# La page croit etre le lundi 4 janvier 2027 a 15:00 au premier chargement ;
# ensuite l'heure avance normalement, meme d'une fenetre a l'autre.
import json
import re
from cdp import Browser
from outils import (DEPART_FAIT, FETE_VUE, J, PUSH_ABO, URL, click,
                    mock_supabase, text)
from outils_cartes import SANS_INTERNET
from outils_synchro import nouvel_onglet

# L'heure est la meme dans toutes les fenetres (localStorage), et passe(sec)
# la fait avancer d'un coup.
HEURE = r"""
(function () {
  var L;
  try { L = window.localStorage; L.getItem('x'); } catch (e) { return; }
  var RD = Date;
  if (L.getItem('__off') === null) {
    L.setItem('__off', String(new RD(__DEPART__).getTime() - RD.now()));
  }
  var ici = function () {
    return RD.now() + Number(L.getItem('__off')) + Number(L.getItem('__plus') || 0);
  };
  class FD extends RD {
    constructor(...a) { if (a.length) super(...a); else super(ici()); }
    static now() { return ici(); }
  }
  window.Date = FD;
  function FN(t, o) {
    var l = JSON.parse(L.getItem('__notifs') || '[]');
    l.push({ t: t, b: (o || {}).body || '' });
    L.setItem('__notifs', JSON.stringify(l));
    this.close = function () {};
  }
  Object.defineProperty(FN, 'permission', {
    get: function () { return L.getItem('__perm') || 'default'; } });
  FN.requestPermission = function (cb) {
    if (cb) cb(FN.permission);
    return Promise.resolve(FN.permission);
  };
  window.Notification = FN;
  if (window.ServiceWorkerRegistration) {
    ServiceWorkerRegistration.prototype.showNotification = function (t, o) {
      new FN(t, o);
      return Promise.resolve();
    };
  }
})();
"""

# Chaque sonnerie de fin demandee est notee (sonneries.js)
SONNE = r"""
window.addEventListener('DOMContentLoaded', function () {
  var S = window.JustDoSons;
  if (!S) return;
  var vrai = S.play;
  S.play = function (quoi) {
    localStorage.setItem('__sonne', String(1 + Number(localStorage.getItem('__sonne') || 0)));
    return vrai.apply(S, arguments);
  };
});
"""

errs = []


def nb(s):
    return re.sub(r'\s+', ' ', (s or '').replace('\u00a0', ' ').replace('\u202f', ' ')).strip()


def met(**k):
    """localStorage['justdo-…'] = …, a donner dans extra."""
    return ''.join("localStorage.setItem('justdo-%s',%s);" % (
        n.replace('_', '-'), J(J(v))) for n, v in k.items())


class Appli:
    """nav : le navigateur, dont le premier onglet reste sur une page du site
    sans l'appli (il sert a lire et ecrire quand elle est fermee)."""

    def __init__(self, tel=False, extra='', lang='fr', vue=None, w=1280, h=900,
                 depart=(2027, 1, 4, 15, 0), avant=(), url=None):
        self.tel = tel
        self.url = url or URL
        self.nav = Browser(w, h, extra=(SANS_INTERNET,))
        d = '%d,%d,%d,%d,%d' % (depart[0], depart[1] - 1, depart[2], depart[3], depart[4])
        self.scripts = (HEURE.replace('__DEPART__', d), SONNE, PUSH_ABO) + tuple(avant)
        self.nav.call('Page.addScriptToEvaluateOnNewDocument', {'source': self.scripts[0]})
        self.nav.goto(self.url.split('?')[0].rsplit('/', 1)[0] + '/confidentialite.html')
        self.nav.ev("localStorage.setItem('justdo-lang',%s);localStorage.setItem("
                    "'justdo-seen-version','9.9.9');%s%s;true" % (
                        J(lang), DEPART_FAIT + FETE_VUE, extra or '0'))
        self.b = None
        self.ouvre(vue=vue)

    def __enter__(self):
        return self

    def __exit__(self, *a):
        errs.extend(self.nav.errors)
        self.nav.close()

    # ---------- la fenetre ----------
    def fenetre(self):
        """Une fenetre de plus, encore vide."""
        b = nouvel_onglet(self.nav)
        mock_supabase(b)
        for src in self.scripts:
            b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})
        if self.tel:
            b.mobile(*(self.tel if isinstance(self.tel, tuple) else (390, 844)))
        return b

    def ouvre(self, url=None, vue=None):
        self.b = self.fenetre()
        self.b.goto(url or self.url)
        self.pret()
        if vue:
            self.va(vue)
        return self.b

    def croix(self, sec=0):
        """La croix rouge : la fenetre est fermee pour de vrai, puis « sec »
        secondes passent."""
        self.ferme_fenetre(self.b)
        self.b = None
        self.nav.wait(0.4)
        if sec:
            self.passe(sec)

    def ferme_fenetre(self, b):
        try:
            b.call('Page.close')
        except (EOFError, OSError):
            pass

    def pret(self):
        self.b.until("!!document.getElementById('rk-chip') && "
                     "!document.getElementById('boot')", 15)
        self.b.wait(0.3)

    def recharge(self):
        self.b.reload()
        self.pret()

    # ---------- le temps et la memoire ----------
    @property
    def ici(self):
        """Ou lire et ecrire : l'onglet de l'appli s'il est ouvert. D'un
        onglet a l'autre, le navigateur peut prendre du retard quand le PC
        est charge : on lisait alors l'etat d'avant."""
        return self.b or self.nav

    def pose(self, sec=5):
        """Attend la fin des mouvements d'arrivee (pas ceux qui bouclent) : sur un
        PC charge, une mesure prise trop tot voit un element encore en route."""
        return self.b.until("document.getAnimations().every(x=>x.playState!=='running'||"
                            "x.effect.getTiming().iterations===Infinity)", sec)

    def passe(self, sec):
        self.ici.ev("localStorage.setItem('__plus',String(%d+Number(localStorage.getItem("
                    "'__plus')||0)));true" % round(sec * 1000))

    def lit(self, k):
        return self.ici.ev("JSON.parse(localStorage.getItem(%s)||'null')" % J('justdo-' + k))

    def ecrit(self, **k):
        self.ici.ev(met(**k) + 'true')

    @property
    def etat(self):
        """Le minuteur enregistre."""
        return self.lit('pomo-state') or {}

    @property
    def stats(self):
        return self.lit('pomo-stats') or {}

    def sonneries(self):
        return int(self.ici.ev("Number(localStorage.getItem('__sonne')||0)"))

    # ---------- l'ecran ----------
    def va(self, v):
        self.b.ev("setView(%s);true" % J(v))
        self.b.wait(0.45)

    def clic(self, sel, t=0.35):
        if not click(self.b, sel):
            raise RuntimeError('introuvable : ' + sel)
        self.b.wait(t)

    def t(self, sel):
        return nb(text(self.b, sel))

    def tous(self, sel):
        return [nb(x) for x in self.b.ev(
            "Array.from(document.querySelectorAll(%s)).map(e=>e.innerText)" % J(sel))]

    def message(self, dedans='', s=6):
        """Le petit message en bas de l'ecran (attend « dedans »)."""
        self.b.until("(document.querySelector('.jd-toast')||{innerText:''}).innerText"
                     ".indexOf(%s)>=0" % J(dedans), s)
        return nb(text(self.b, '.jd-toast'))


def lignes(b, chemin):
    """Corps des appels d'une fonction du faux serveur dans cette fenetre."""
    return [json.loads(c['body'] or '{}') for c in (b.ev(
        "JSON.parse(sessionStorage.getItem('__sb')||'[]')") or [])
        if c['path'] == '/rest/v1/rpc/' + chemin]
