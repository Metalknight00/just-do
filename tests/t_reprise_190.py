# @version-1.9.0
# Mise a jour depuis la 1.9.0 : un tableau perso fait avec la vraie 1.9.0 est
# repris sans rien perdre, puis devient un score. Pendant ce temps, un autre
# appareil reste en 1.9.0 : il lit les nouvelles donnees sans erreur, et ses
# changements reviennent sans abimer les tableaux de la version actuelle.
# Le lanceur (run.py) sert la 1.9.0 a part, tiree de l'historique git.
import datetime
import sys
from cdp import Browser, Report
from outils import (URL, V190_URL, J, DEPART_FAIT, FETE_VUE, VERSION,
                    block_supabase, click, fill, has, text, vis)

r = Report()
AUJ = datetime.date.today()
READY = ("localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-seen-version','99.9.9');" + DEPART_FAIT +
         FETE_VUE)
CLES = ['justdo-cfg', 'justdo-data', 'justdo-data-deleted']


def jr(n):
    return (AUJ - datetime.timedelta(days=n)).isoformat()


def nb(s):
    return (s or '').replace('\u00a0', ' ').replace('\u202f', ' ')


class Appareil:
    """Un navigateur, avec sa version du site et son propre stockage."""

    def __init__(self, url):
        self.b = Browser(1280, 900)
        block_supabase(self.b)
        self.b.goto(url)
        self.b.ev(READY + 'true')
        self.b.reload()
        self.b.wait(0.8)

    def lit(self, k):
        return self.b.ev("JSON.parse(localStorage.getItem(%s))" % J(k)) or {}

    def copie(self):
        """Ce que cet appareil enverrait dans le Cloud."""
        return {k: self.lit(k) for k in CLES}

    def recoit(self, snap):
        """Fusionne la copie du Cloud avec le code de sa propre version."""
        self.b.ev("""(async function(snap){
          var src=(await (await fetch('compte.js',{cache:'no-store'})).text())
            .replace(/\\r\\n/g,'\\n');
          var h='window.JustDoAuth = {\\n    pushCloud: function () { schedulePush(); },';
          if (src.indexOf(h)<0) throw new Error('hook');
          (new Function(src.replace(h,'window.__merge = mergeSnapshot; return;\\n  '+h)))();
          window.__merge(snap); return true;
        })(%s)""" % J(snap))
        self.b.reload()
        self.b.wait(0.8)

    def va(self, v):
        self.b.ev("setView(%s);true" % J(v))
        self.b.wait(0.7)

    def clic(self, sel, t=0.4):
        if not click(self.b, sel):
            raise RuntimeError('introuvable : ' + sel)
        self.b.wait(t)

    def stats(self):
        self.b.wait(0.5)
        return [nb(x) for x in self.b.ev(
            "Array.from(document.querySelectorAll('#stats .stat')).map(function(e)"
            "{return e.children[0].textContent+' '+e.children[1].textContent;})")]


vieux = Appareil(V190_URL)
neuf = Appareil(URL)
try:
    print('[Le tableau, fait avec la vraie 1.9.0]')
    a = vieux
    r.check('versions', a.b.ev('APP_VERSION') == '1.9.0' and
            neuf.b.ev('APP_VERSION') == VERSION)
    a.b.ev("openCustom(true);true")
    a.b.wait(0.3)
    fill(a.b, '#cfg-body .cfg-in', 'Code de la route')
    a.clic('#cfg-body [data-act="save"]', 0.6)
    a.clic('#fab')
    a.clic('#e-save')
    a.b.ev("(function(){var v={%s:1,%s:0.5,%s:3};Object.keys(v).forEach(function(d){"
           "data.custom[d]={value:v[d],cat:null,ts:Date.now()};});saveData();"
           "renderTracker();return true;})()" % (J(jr(2)), J(jr(4)), J(jr(6))))
    a.b.wait(0.6)
    avant, st = a.copie(), a.stats()
    r.check('4 jours notes', len(avant['justdo-data']['custom']) == 4 and
            st[2].startswith('4 '), st)

    print('[Mise a jour : version actuelle]')
    neuf.recoit(avant)
    r.check('les memes notes', neuf.lit('justdo-data')['custom'] ==
            avant['justdo-data']['custom'])
    neuf.va('custom')
    r.check('les memes chiffres', neuf.stats() == st, neuf.stats())
    r.check('le meme nom, la meme couleur',
            neuf.lit('justdo-cfg')['custom'] == avant['justdo-cfg']['custom'] and
            text(neuf.b, '#page-title') == 'Code de la route')

    print('[Il devient un score, et un autre tableau s\'ajoute]')
    neuf.clic('#filters [data-act="custom"]')
    neuf.clic('#cfg-body [data-type="number"]')
    neuf.clic('#cfg-body [data-act="save"]')
    neuf.clic('.cell[data-k="%s"]' % jr(1))
    fill(neuf.b, '#e-num', '33')
    neuf.clic('#e-save')
    neuf.b.ev("openCustom('');document.querySelector('[data-idea]').click();true")
    neuf.clic('#cfg-body [data-act="save"]', 0.6)
    neuf.clic('#fab')
    neuf.clic('#e-save')
    n2 = neuf.copie()
    LEC = n2['justdo-cfg']['trackers'][1]['id']
    r.check('pret a partir dans le Cloud', len(n2['justdo-cfg']['trackers']) == 2
            and n2['justdo-data']['custom'][jr(1)]['value'] == 33 and
            len(n2['justdo-data'][LEC]) == 1)

    print('[L\'autre appareil, encore en 1.9.0, recoit tout ca]')
    a.b.errors = []
    a.recoit(n2)
    r.check('il garde toutes les notes', a.lit('justdo-data')['custom'] ==
            n2['justdo-data']['custom'] and
            a.lit('justdo-data').get(LEC) == n2['justdo-data'][LEC])
    a.va('custom')
    r.check('le tableau s\'ouvre, en oui / non, sans erreur',
            text(a.b, '#page-title') == 'Code de la route' and
            a.b.ev("TRACKERS.custom.kind") == 'binary' and not a.b.errors,
            a.b.errors)
    r.check('les 5 jours sont coches', a.b.ev(
        "document.querySelectorAll('#heat .cell.c-s').length") == 5, a.stats())
    a.va('home')
    r.check('l\'accueil aussi', has(a.b, '#home-view .home-app') and
            not a.b.errors, a.b.errors)

    print('[Il change des choses, puis la version actuelle recoit sa copie]')
    a.va('custom')
    a.clic('.cell[data-k="%s"]' % jr(3))
    a.clic('#e-save')
    a.va('gym')
    a.b.ev("openSessions();true")
    a.b.wait(0.3)
    fill(a.b, '#cfg-body .cfg-in', 'Dos')
    a.clic('#cfg-body [data-act="save"]')
    v2 = a.copie()
    r.check('ses reglages sont plus recents', v2['justdo-cfg']['ts'] >
            n2['justdo-cfg']['ts'])
    neuf.recoit(v2)
    c, d = neuf.lit('justdo-cfg'), neuf.lit('justdo-data')
    r.check('les deux tableaux sont la, le score reste un score',
            [[x['name'], x['type'], x['max']] for x in c['trackers']] ==
            [['Code de la route', 'number', 40], ['Lecture', 'hours', None]],
            c['trackers'])
    r.check('son activite de sport est prise', c['sessions'][0]['name'] == 'Dos')
    r.check('le score et les anciennes notes sont intacts',
            all(d['custom'][k] == v for k, v in n2['justdo-data']['custom'].items())
            and d[LEC] == n2['justdo-data'][LEC])
    neuf.va('custom')
    r.check('le jour coche la-bas : note, sans changer la moyenne',
            neuf.stats()[2:] == ['33/40 Meilleur score', '33/40 Moyenne'] and
            'c-s' in neuf.b.ev("document.querySelector('.cell[data-k=\"%s\"]')"
                               ".className" % jr(3)), neuf.stats())
    neuf.clic('.cell[data-k="%s"]' % jr(3))
    r.check('... « Fait »', 'Déjà noté ce jour-là : Fait' in
            nb(text(neuf.b, '#e-note')), text(neuf.b, '#e-note'))
    neuf.b.ev("document.querySelector('#entry-dlg').close();true")

    print('[Il supprime le tableau]')
    a.va('custom')
    a.clic('#filters [data-act="custom"]')
    a.clic('#cfg-body [data-act="cdel"]')
    a.clic('#cfg-body [data-act="cdel"]', 0.6)
    neuf.recoit(a.copie())
    c = neuf.lit('justdo-cfg')
    r.check('supprime ici aussi, l\'autre tableau reste',
            [x['name'] for x in c['trackers']] == ['Lecture'] and
            not neuf.lit('justdo-data').get('custom') and
            len(neuf.lit('justdo-data')[LEC]) == 1, c['trackers'])
    r.check('un seul tableau dans le menu', neuf.b.ev(
        "document.querySelectorAll('#custom-nav .nav-item').length") == 1)
finally:
    neuf.b.errors += vieux.b.errors
    n = r.end(neuf.b)
    vieux.b.close()
    neuf.b.close()
sys.exit(1 if n else 0)
