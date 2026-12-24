# @version-1.10.0
# Mise a jour depuis la 1.10.0. Quelqu'un s'en est vraiment servi : habitudes,
# tableau de scores, emploi du temps, controle et revisions, voeu, Pomodoro.
# 1. Le meme appareil passe a la version actuelle : rien n'est perdu.
# 2. Un autre appareil reste en 1.10.0 : il lit les nouvelles donnees sans
#    erreur, et ses changements reviennent sans abimer ce qu'il ne connait pas
#    (chapitres, oral, comptes a rebours, succes).
# Le lanceur (run.py) sert la 1.10.0 a part, tiree de l'historique git.
# Les pages croient etre le lundi 4 janvier 2027 a 15:00.
import json
import sys
from cdp import Browser, Report
from outils import (AVANCE, URL, V1100_URL, J, DEPART_FAIT, FETE_VUE, VERSION,
                    annonces, avance, block_supabase, click, fill, horloge_le, text)

r = Report()
P = '#plan-view '
READY = ("localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-seen-version','99.9.9');" + DEPART_FAIT +
         FETE_VUE)


def nb(s):
    return (s or '').replace('\u00a0', ' ').replace('\u202f', ' ')


def mn(h):
    return int(h[:-3]) * 60 + int(h[-2:])


def planning():
    """Emploi du temps deja enregistre, au format de l'appli."""
    cours = [(0, '08:00', '10:00', 'Mathématiques'), (1, '09:00', '11:00', 'Physique'),
             (2, '10:15', '12:15', 'Mathématiques'), (4, '08:00', '10:00', 'Mathématiques')]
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


class Appareil:
    """Un navigateur, avec sa version du site et sa propre memoire."""

    def __init__(self, url, memoire=None):
        self.b = b = Browser(1280, 900)
        block_supabase(b)
        for src in (horloge_le('2027-01-04'), AVANCE):
            b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})
        b.goto(url)
        if memoire is None:
            b.ev(READY + "localStorage.setItem('justdo-discipline-plan',%s);true"
                 % J(J(planning())))
        else:
            b.ev("(function(m){localStorage.clear();Object.keys(m).forEach(function(k){"
                 "localStorage.setItem(k,m[k]);});return true;})(%s)" % J(memoire))
        b.reload()
        b.wait(0.8)

    def memoire(self):
        return self.b.ev("Object.assign({},localStorage)")

    def lit(self, k):
        return self.b.ev("JSON.parse(localStorage.getItem(%s)||'null')" % J('justdo-' + k))

    def _compte(self, fin):
        """Execute compte.js (celui de sa version) avec ses fonctions internes."""
        return self.b.ev("""(async function(){
          var src=(await (await fetch('compte.js',{cache:'no-store'})).text())
            .replace(/\\r\\n/g,'\\n');
          var h='window.JustDoAuth = {\\n    pushCloud: function () { schedulePush(); },';
          if (src.indexOf(h)<0) throw new Error('hook');
          (new Function(src.replace(h,'window.__merge = mergeSnapshot;'+
            'window.__copie = collectSnapshot; return;\\n  '+h)))();
          %s
        })()""" % fin)

    def copie(self):
        """Ce que cet appareil enverrait dans le Cloud."""
        return self._compte('return JSON.parse(JSON.stringify(window.__copie()));')

    def recoit(self, snap):
        """Fusionne la copie du Cloud avec le code de sa propre version."""
        self._compte('window.__merge(%s); return true;' % J(snap))
        self.b.reload()
        self.b.wait(0.8)

    def va(self, v):
        self.b.ev("setView(%s);true" % J(v))
        self.b.wait(0.7)

    def clic(self, sel, t=0.4):
        if not click(self.b, sel):
            raise RuntimeError('introuvable : ' + sel)
        self.b.wait(t)

    def valide(self):
        self.b.ev("document.querySelector('dialog[open] form').requestSubmit();true")
        self.b.wait(0.4)

    def revisions(self):
        """{jours avant: (date, debut, faite)} des revisions enregistrees."""
        return {int(x['id'].rsplit('_', 1)[1]): (k, x['start'], bool(x['done']))
                for k, l in self.lit('discipline-plan')['agenda'].items() for x in l
                if x['id'].startswith('rv_')}


vieux = Appareil(V1100_URL)
neuf = None
try:
    print('[Des semaines d\'usage, avec la vraie 1.10.0]')
    a = vieux
    r.check('c\'est bien la 1.10.0', a.b.ev('APP_VERSION') == '1.10.0')
    a.b.ev("""(function(){
      var j=function(n){return iso(addDays(today0(),-n));}, t=Date.now();
      [0,1,2,3,4,5,8,9].forEach(function(n){
        data.sleep[j(n)]={value:n%2?8.25:6.5,cat:null,ts:t};});
      data.gym[j(1)]={value:1,cat:'push',cats:['push','cardio'],ts:t};
      data.gym[j(4)]={value:1,cat:'legs',ts:t};
      data.prod[j(2)]={value:2.5,cat:null,ts:t};
      saveData();return true;})()""")
    a.b.ev("openCustom('');true")
    a.b.wait(0.3)
    fill(a.b, '#cfg-body .cfg-in', 'Code de la route')
    a.clic('#cfg-body [data-type="number"]')
    a.clic('#cfg-body [data-act="save"]', 0.6)
    a.clic('#fab')
    fill(a.b, '#e-num', '31')
    a.clic('#e-save')
    a.va('plan')
    a.clic(P + '[data-act="exAdd"]')
    a.clic('dialog[open] [data-sub="Mathématiques"]')
    fill(a.b, 'dialog[open] [name="topic"]', 'Suites, Probabilités')
    fill(a.b, 'dialog[open] [name="date"]', '2027-01-13')
    a.b.wait(0.2)
    a.valide()
    rev = a.revisions()
    r.check('un controle dans 9 jours, 3 revisions', len(rev) == 3 and
            [x['topic'] for x in a.lit('discipline-plan')['exams']] ==
            ['Suites, Probabilités'], rev)
    a.b.ev("JustDoVoeu.ask();true")
    a.b.wait(0.8)
    fill(a.b, '#voeu-ov .voeu-in', 'Avoir mon bac avec mention')
    a.clic('#voeu-ov [data-save]', 0.8)
    a.b.ev("window.pomoStartFocus();true")
    a.b.wait(0.5)
    avance(a.b, 1501)
    r.check('un Pomodoro de 25 minutes', a.b.until(
        "JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}').totalMinutes===25", 8))
    a.b.ev("localStorage.setItem('justdo-seen-version','1.10.0');true")
    # au lancement, la grille part de la plus ancienne note
    a.b.reload()
    a.b.wait(1.5)
    serie = a.b.ev("JustDoSerie.get().count")
    avant = a.memoire()

    print('[Mise a jour du meme appareil]')
    neuf = n = Appareil(URL, avant)
    b = n.b
    r.check('version actuelle', b.ev('APP_VERSION') == VERSION)
    r.check('la fenetre des nouveautes montre la 1.11.0, et elle seule', b.until(
        "!!document.getElementById('maj-ov')", 8) and b.ev(
        "Array.from(document.querySelectorAll('.maj-sec .maj-v')).map(function(e){"
        "return e.textContent;})") == annonces('1.10.0'), annonces('1.10.0'))
    b.wait(0.6)
    b.shot('reprise-1100-1-nouveautes')
    n.clic('#maj-ok', 1.0)
    apres = n.memoire()
    for nom, k in (('notes et scores', 'data'), ('activites et tableaux', 'cfg'),
                   ('voeu', 'voeu'), ('temps de focus', 'pomo-stats'),
                   ('premier jour', 'start')):
        r.check('intact : ' + nom, avant.get('justdo-' + k) and
                apres.get('justdo-' + k) == avant['justdo-' + k], apres.get('justdo-' + k))
    r.check('intacte : la serie de %d jours' % serie, serie >= 6 and
            b.ev("JustDoSerie.get().count") == serie, b.ev("JustDoSerie.get().count"))
    p0, p1 = json.loads(avant['justdo-discipline-plan']), n.lit('discipline-plan')
    r.check('intact : emploi du temps, semaine type, reglages, revisions', all(
        p1[k] == p0[k] for k in ('timetable', 'routine', 'config', 'agenda')),
        [k for k in p0 if p0[k] != p1.get(k)])
    r.check('intact : le controle', len(p1['exams']) == 1 and all(
        p1['exams'][0].get(k) == v for k, v in p0['exams'][0].items()), p1['exams'])
    b.wait(4.0)
    s = n.lit('succes')
    r.check('succes deja gagnes : ranges sans une pluie de messages', b.ev(
        "!document.querySelector('.sc-pop')") and {'s1', 's3', 'p1', 'v'} <= set(s or {}), s)
    n.va('home')
    c = nb(text(b, '#hm-cd-slot'))
    r.check('accueil : le controle, avec ses revisions', 'J-9' in c and
            'Contrôle de Mathématiques' in c and 'Révisions 0/3' in c, c)
    b.shot('reprise-1100-2-accueil')
    n.va(n.lit('cfg')['trackers'][0]['id'])
    t = nb(text(b, '#stats'))
    r.check('le tableau de scores : 31/40', '31/40' in t, t)

    print('[Il se sert des nouveautes]')
    avance(b, 7200)
    n.va('plan')
    b.ev("document.querySelector('#plan-view .pl-exc').click();true")
    b.wait(0.3)
    r.check('la fiche : ses deux chapitres sont repris', all(
        x in nb(text(b, 'dialog[open]')) for x in ('Suites', 'Probabilités')),
        text(b, 'dialog[open]'))
    n.clic('dialog[open] [data-x="edit"]')
    b.until("!!document.querySelector('dialog[open] [name=subject]')", 3)
    n.clic('dialog[open] [name="kind"][value="oral"]')
    n.valide()
    e1 = n.lit('discipline-plan')['exams'][0]
    r.check('le controle devient un oral', e1.get('form') == 'oral' and
            len(e1.get('chap') or []) == 2, e1)
    n.va('home')
    n.clic('#hm-cd-slot .cd-add.sm')
    fill(b, 'dialog[open] [name="name"]', 'Vacances')
    fill(b, 'dialog[open] [name="date"]', '2027-02-06')
    n.valide()
    b.wait(2.0)
    c1 = n.copie()
    r.check('la copie du Cloud emporte aussi les nouveautes', c1['justdo-countdown'][
        'list'][0]['name'] == 'Vacances' and c1['justdo-succes'] == n.lit('succes'),
        sorted(c1))

    print('[L\'autre appareil, encore en 1.10.0, recoit tout ca]')
    a.b.errors = []
    a.recoit(c1)
    a.b.wait(0.5)
    a.va('plan')
    t = nb(text(a.b, P + '.pl-exs'))
    r.check('le controle s\'affiche, sans erreur', 'Mathématiques' in t and
            'Suites' in t and not a.b.errors, [t, a.b.errors])
    a.va('home')
    r.check('l\'accueil aussi', 'Mathématiques' in text(a.b, '#home-view') and
            not a.b.errors, a.b.errors)
    r.check('ses notes n\'ont pas bouge', a.lit('data') == n.lit('data') and
            a.lit('cfg') == n.lit('cfg'))

    print('[Il change la date, coche une revision ; la 1.11.0 recoit sa copie]')
    avance(a.b, 14400)
    a.va('plan')
    a.clic(P + '[data-act="exEdit"]')
    fill(a.b, 'dialog[open] [name="date"]', '2027-01-15')
    a.b.wait(0.2)
    a.valide()
    prem = max(a.revisions())
    a.b.ev("(function(){var v=document.querySelector('#plan-view "
           "[data-act=\"view\"][data-v=\"month\"]');v.click();return true;})()")
    a.b.wait(0.3)
    a.clic(P + '.pl-mcell[data-k="%s"]' % a.revisions()[prem][0])
    a.clic(P + '[data-act="taskDone"]')
    ra = a.revisions()
    r.check('fait, avec la 1.10.0', ra[prem][2] and
            a.lit('discipline-plan')['exams'][0]['date'] == '2027-01-15', ra)
    c2 = a.copie()
    r.check('sa copie ne connait pas les nouveautes', 'justdo-countdown' not in c2 and
            'justdo-succes' not in c2, sorted(c2))
    s1 = n.lit('succes')
    n.recoit(c2)
    e2 = n.lit('discipline-plan')['exams'][0]
    r.check('sa nouvelle date est prise', e2['date'] == '2027-01-15', e2)
    r.check('l\'oral et les chapitres sont toujours la', e2.get('form') == 'oral' and
            e2.get('chap') == e1['chap'], e2)
    r.check('la revision cochee l\'est ici aussi', n.revisions()[prem][2], n.revisions())
    r.check('compte a rebours et succes : intacts', [x['name'] for x in n.lit(
        'countdown')['list']] == ['Vacances'] and set(s1) <= set(n.lit('succes')))
    n.va('home')
    c = nb(text(b, '#hm-cd-slot'))
    r.check('accueil a jour : J-11, 1 revision sur 3', 'J-11' in c and
            'Oral de Mathématiques' in c and '1/3' in c and 'Vacances' in c, c)
    r.check('notes, tableaux, voeu : toujours intacts', all(
        n.lit(k) == json.loads(avant['justdo-' + k]) for k in ('data', 'cfg', 'voeu')))
finally:
    if neuf:
        neuf.b.errors += vieux.b.errors
    z = r.end((neuf or vieux).b)
    vieux.b.close()
    if neuf:
        neuf.b.close()
sys.exit(1 if z else 0)
